import { useEffect, useState } from 'react';
import { CoffeeGuideSection } from './components/CoffeeGuideSection';
import { CoffeePhilosophySection } from './components/CoffeePhilosophySection';
import { FeaturedCoffeesSection } from './components/FeaturedCoffeesSection';
import { HeroSection } from './components/HeroSection';
import { PhaseNotice } from './components/PhaseNotice';
import { RoastingProcessSection } from './components/RoastingProcessSection';
import { ShopPage } from './components/ShopPage';
import { ShoppingBagPage } from './components/ShoppingBagPage';
import { SiteFooter } from './components/SiteFooter';
import { SiteHeader, type PreviewNoticePayload } from './components/SiteHeader';
import type { NavItem } from './data/navigation';
import {
  getBagItemKey,
  SHOP_PRODUCTS,
  type BagItem,
  type CoffeeWeightLabel,
  type CoffeeWeightOption,
  type ShopProduct,
} from './data/shopCoffees';

type ActiveView = 'home' | 'shop' | 'bag';

const BAG_STORAGE_KEY = 'nokam_shopping_bag_v1';

/** استخراج وضعیت صفحه (صفحه اصلی، فروشگاه، جزئیات محصول یا سبد خرید) از هش URL */
function parseLocationHash(hash: string): {
  view: ActiveView;
  productId: string | null;
} {
  if (hash === '#bag') {
    return { view: 'bag', productId: null };
  }

  if (hash === '#shop') {
    return { view: 'shop', productId: null };
  }

  if (hash.startsWith('#shop/')) {
    const slug = decodeURIComponent(hash.slice('#shop/'.length)).trim();
    const matched = SHOP_PRODUCTS.find(
      (product) => product.slug === slug || product.id === slug
    );
    return {
      view: 'shop',
      productId: matched ? matched.id : null,
    };
  }

  return { view: 'home', productId: null };
}

/** بارگذاری ایمن سبد خرید ذخیره‌شده در مرورگر در صورت وجود */
function loadInitialBagItems(): BagItem[] {
  try {
    const raw = window.localStorage.getItem(BAG_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    const validItems: BagItem[] = [];
    for (const entry of parsed) {
      if (
        typeof entry === 'object' &&
        entry !== null &&
        'productId' in entry &&
        'quantity' in entry &&
        typeof entry.productId === 'string' &&
        typeof entry.quantity === 'number' &&
        Number.isInteger(entry.quantity) &&
        entry.quantity > 0
      ) {
        const product = SHOP_PRODUCTS.find((p) => p.id === entry.productId);
        if (product) {
          const rawWeight =
            'weightLabel' in entry && typeof entry.weightLabel === 'string'
              ? entry.weightLabel
              : null;
          const weightOption =
            product.weightOptions.find((opt) => opt.label === rawWeight) ??
            product.weightOptions[0];

          validItems.push({
            product,
            weightOption,
            quantity: Math.min(20, entry.quantity),
          });
        }
      }
    }
    return validItems;
  } catch {
    return [];
  }
}

/**
 * پوسته اصلی اپلیکیشن NOKAM Coffee Roasters (صفحه اصلی، صفحه فروشگاه، جزئیات محصول و صفحه سبد خرید).
 */
export default function App() {
  const [initialLocation] = useState(() =>
    parseLocationHash(window.location.hash)
  );
  const [activeView, setActiveView] = useState<ActiveView>(
    initialLocation.view
  );
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    initialLocation.productId
  );
  const [pendingHomeSectionId, setPendingHomeSectionId] = useState<
    string | null
  >(null);
  const [bagItems, setBagItems] = useState<BagItem[]>(loadInitialBagItems);

  // پیام اطلاع‌رسانی موقت هنگام کلیک روی مسیرهای آینده (Journal، Contact، Search، Account)
  const [notice, setNotice] = useState<PreviewNoticePayload | null>(null);
  // نگهداری وضعیت کشوی موبایل در ریشه تا بتوانیم <header> و <main> را هنگام باز بودن منو inert کنیم
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const bagItemCount = bagItems.reduce((sum, item) => sum + item.quantity, 0);

  // همگام‌سازی مسیر با دکمه‌های Back/Forward مرورگر
  useEffect(() => {
    const handleHashNavigation = () => {
      const parsed = parseLocationHash(window.location.hash);
      setActiveView(parsed.view);
      setSelectedProductId(parsed.productId);
    };

    window.addEventListener('popstate', handleHashNavigation);
    window.addEventListener('hashchange', handleHashNavigation);
    return () => {
      window.removeEventListener('popstate', handleHashNavigation);
      window.removeEventListener('hashchange', handleHashNavigation);
    };
  }, []);

  // همگام‌سازی سبد خرید با localStorage برای حفظ اقلام حین جابه‌جایی یا رفرش
  useEffect(() => {
    try {
      const serialized = bagItems.map((item) => ({
        productId: item.product.id,
        weightLabel: item.weightOption.label,
        quantity: item.quantity,
      }));
      window.localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(serialized));
    } catch {
      // در محیط‌های محدودکننده حافظه، وضعیت داخل React state فعال می‌ماند
    }
  }, [bagItems]);

  // بستن خودکار پیام اعلان پس از ۶ ثانیه برای جلوگیری از شلوغی صفحه
  useEffect(() => {
    if (!notice) {
      return;
    }

    const timer = window.setTimeout(() => {
      setNotice(null);
    }, 6000);

    return () => window.clearTimeout(timer);
  }, [notice]);

  // اسکرول به بخش مقصد پس از بازگشت از صفحات Shop یا Bag به Home
  useEffect(() => {
    if (activeView !== 'home' || !pendingHomeSectionId) {
      return;
    }

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const behavior: ScrollBehavior = prefersReducedMotion ? 'auto' : 'smooth';

    const frameId = window.requestAnimationFrame(() => {
      const targetElement = document.getElementById(pendingHomeSectionId);
      targetElement?.scrollIntoView({ behavior, block: 'start' });
      setPendingHomeSectionId(null);
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [activeView, pendingHomeSectionId]);

  const scrollToTop = () => {
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  const syncShopHash = (productId: string | null) => {
    const product = productId
      ? SHOP_PRODUCTS.find((item) => item.id === productId)
      : null;
    const nextHash = product ? `#shop/${product.slug}` : '#shop';
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash);
    }
  };

  const handleSelectProductId = (productId: string | null) => {
    setSelectedProductId(productId);
    syncShopHash(productId);
  };

  const openShopPage = (productId: string | null = null) => {
    setActiveView('shop');
    setSelectedProductId(productId);
    setPendingHomeSectionId(null);
    setNotice(null);
    syncShopHash(productId);
    scrollToTop();
  };

  const openBagPage = () => {
    setIsMobileMenuOpen(false);
    setActiveView('bag');
    setSelectedProductId(null);
    setPendingHomeSectionId(null);
    setNotice(null);
    if (window.location.hash !== '#bag') {
      window.history.pushState(null, '', '#bag');
    }
    scrollToTop();
  };

  const navigateToHomeSection = (sectionId: string | null) => {
    setNotice(null);
    if (
      window.location.hash === '#shop' ||
      window.location.hash.startsWith('#shop/') ||
      window.location.hash === '#bag'
    ) {
      window.history.pushState(null, '', '#top');
    }

    if (activeView !== 'home') {
      setSelectedProductId(null);
      setActiveView('home');
      if (sectionId) {
        setPendingHomeSectionId(sectionId);
      } else {
        window.requestAnimationFrame(scrollToTop);
      }
      return;
    }

    if (!sectionId) {
      scrollToTop();
      return;
    }

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const targetElement = document.getElementById(sectionId);
    targetElement?.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  const handleAddToBag = (
    product: ShopProduct,
    quantity = 1,
    weightOption: CoffeeWeightOption = product.weightOptions[0]
  ) => {
    const targetKey = getBagItemKey(product.id, weightOption.label);
    setBagItems((prev) => {
      const existing = prev.find(
        (item) =>
          getBagItemKey(item.product.id, item.weightOption.label) === targetKey
      );
      if (existing) {
        return prev.map((item) =>
          getBagItemKey(item.product.id, item.weightOption.label) === targetKey
            ? { ...item, quantity: Math.min(20, item.quantity + quantity) }
            : item
        );
      }
      return [
        ...prev,
        {
          product,
          weightOption,
          quantity: Math.min(20, Math.max(1, quantity)),
        },
      ];
    });
  };

  const handleUpdateBagQuantity = (
    productId: string,
    weightLabel: CoffeeWeightLabel,
    nextQuantity: number
  ) => {
    const targetKey = getBagItemKey(productId, weightLabel);
    if (nextQuantity <= 0) {
      setBagItems((prev) =>
        prev.filter(
          (item) =>
            getBagItemKey(item.product.id, item.weightOption.label) !==
            targetKey
        )
      );
      return;
    }
    setBagItems((prev) =>
      prev.map((item) =>
        getBagItemKey(item.product.id, item.weightOption.label) === targetKey
          ? { ...item, quantity: Math.min(20, nextQuantity) }
          : item
      )
    );
  };

  const handleRemoveBagItem = (
    productId: string,
    weightLabel: CoffeeWeightLabel
  ) => {
    const targetKey = getBagItemKey(productId, weightLabel);
    setBagItems((prev) =>
      prev.filter(
        (item) =>
          getBagItemKey(item.product.id, item.weightOption.label) !== targetKey
      )
    );
  };

  const handleClearBag = () => {
    setBagItems([]);
  };

  /**
   * مدیریت کلیک روی لینک‌های هدر و منوی موبایل.
   */
  const handleSelectNav = (item: NavItem) => {
    if (item.id === 'home') {
      navigateToHomeSection(null);
      return;
    }

    if (item.id === 'shop') {
      openShopPage(null);
      return;
    }

    const sectionMap: Record<string, string> = {
      'coffee-guide': 'coffee-guide',
      'our-story': 'coffee-philosophy',
    };

    const targetId = sectionMap[item.id];
    if (targetId) {
      navigateToHomeSection(targetId);
      return;
    }

    // برای صفحاتی که هنوز پیاده‌سازی نشده‌اند (مانند Journal و Contact) اعلان پیش‌نمایش نمایش داده می‌شود
    setNotice({
      title: `${item.label} — Upcoming Page`,
      message: `The ${item.label} route is planned for a later phase. You can currently explore the Homepage, Shop, Shopping Bag, Coffee Guide, and Our Story sections.`,
    });
  };

  const handleFooterNavigate = (
    targetId: 'top' | 'shop' | 'coffee-guide' | 'coffee-philosophy'
  ) => {
    if (targetId === 'shop') {
      openShopPage(null);
      return;
    }
    if (targetId === 'top') {
      navigateToHomeSection(null);
      return;
    }
    navigateToHomeSection(targetId);
  };

  return (
    <>
      <SiteHeader
        activeNavId={
          activeView === 'shop' ? 'shop' : activeView === 'bag' ? 'bag' : 'home'
        }
        isMobileMenuOpen={isMobileMenuOpen}
        isBagActive={activeView === 'bag'}
        bagItemCount={bagItemCount}
        onMobileMenuOpenChange={setIsMobileMenuOpen}
        onOpenBag={openBagPage}
        onSelectNav={handleSelectNav}
        onTriggerPreviewNotice={setNotice}
      />

      {/* غیرفعال‌سازی موقت بخش اصلی هنگام باز بودن منوی موبایل برای حبس فوکوس */}
      <main id="main-content" inert={isMobileMenuOpen || undefined}>
        {activeView === 'shop' ? (
          <ShopPage
            selectedProductId={selectedProductId}
            bagItemCount={bagItemCount}
            onSelectProductId={handleSelectProductId}
            onAddToBag={handleAddToBag}
            onOpenBag={openBagPage}
          />
        ) : activeView === 'bag' ? (
          <ShoppingBagPage
            items={bagItems}
            onUpdateQuantity={handleUpdateBagQuantity}
            onRemoveItem={handleRemoveBagItem}
            onClearBag={handleClearBag}
            onContinueShopping={() => openShopPage(null)}
            onSelectProduct={(product) => openShopPage(product.id)}
          />
        ) : (
          <>
            <HeroSection onTriggerPreviewNotice={setNotice} />
            <FeaturedCoffeesSection onOpenShop={() => openShopPage(null)} />
            <CoffeePhilosophySection onTriggerPreviewNotice={setNotice} />
            <CoffeeGuideSection />
            <RoastingProcessSection />
          </>
        )}
      </main>

      {/* فوتر ادیتوریال و نوار اعلان وضعیت پیش‌نمایش */}
      <SiteFooter
        isInert={isMobileMenuOpen}
        onNavigateTarget={handleFooterNavigate}
      />
      <PhaseNotice notice={notice} onDismiss={() => setNotice(null)} />
    </>
  );
}
