import { useEffect, useState } from 'react';
import { AccountPage } from './components/AccountPage';
import { CoffeeGuideSection } from './components/CoffeeGuideSection';
import { CoffeePhilosophySection } from './components/CoffeePhilosophySection';
import { ContactPage } from './components/ContactPage';
import { FeaturedCoffeesSection } from './components/FeaturedCoffeesSection';
import { HeroSection } from './components/HeroSection';
import { JournalPage } from './components/JournalPage';
import { OurStoryPage } from './components/OurStoryPage';
import { PhaseNotice } from './components/PhaseNotice';
import { RoastingProcessSection } from './components/RoastingProcessSection';
import { SearchOverlay } from './components/SearchOverlay';
import { ShopPage } from './components/ShopPage';
import { ShoppingBagPage } from './components/ShoppingBagPage';
import { SiteFooter } from './components/SiteFooter';
import { SiteHeader, type PreviewNoticePayload } from './components/SiteHeader';
import {
  loadDemoAccounts,
  loadDemoSession,
  registerDemoAccount,
  signInDemoAccount,
  signOutDemoAccount,
  updateDemoAccountProfile,
  type DemoAccountRecord,
  type DemoAccountSession,
  type PreferredBrewMethod,
  type PreferredRoast,
  type RegisterFormValues,
  type SignInFormValues,
} from './data/demoAccount';
import { JOURNAL_ARTICLES } from './data/journalArticles';
import type { NavItem } from './data/navigation';
import {
  getBagItemKey,
  SHOP_PRODUCTS,
  type BagItem,
  type CoffeeWeightLabel,
  type CoffeeWeightOption,
  type ShopProduct,
} from './data/shopCoffees';

type ActiveView =
  | 'home'
  | 'shop'
  | 'our-story'
  | 'bag'
  | 'account'
  | 'journal'
  | 'contact';

const BAG_STORAGE_KEY = 'nokam_shopping_bag_v1';

const HOME_SECTION_HASH_MAP: Record<string, string> = {
  '#featured-coffees': 'featured-coffees',
  '#coffee-philosophy': 'coffee-philosophy',
  '#coffee-guide': 'coffee-guide',
  '#roasting-process': 'roasting-process',
};

/** استخراج وضعیت صفحه (اصلی، بخش داخلی خانه، فروشگاه، جزئیات محصول، داستان ما، ژورنال، مقاله، سبد خرید، حساب یا تماس) از هش URL */
function parseLocationHash(hash: string): {
  view: ActiveView;
  productId: string | null;
  articleId: string | null;
  homeSectionId: string | null;
} {
  if (hash === '#our-story') {
    return {
      view: 'our-story',
      productId: null,
      articleId: null,
      homeSectionId: null,
    };
  }

  if (hash === '#contact') {
    return {
      view: 'contact',
      productId: null,
      articleId: null,
      homeSectionId: null,
    };
  }

  if (hash === '#account') {
    return {
      view: 'account',
      productId: null,
      articleId: null,
      homeSectionId: null,
    };
  }

  if (hash === '#bag') {
    return {
      view: 'bag',
      productId: null,
      articleId: null,
      homeSectionId: null,
    };
  }

  if (hash === '#journal') {
    return {
      view: 'journal',
      productId: null,
      articleId: null,
      homeSectionId: null,
    };
  }

  if (hash.startsWith('#journal/')) {
    const slug = decodeURIComponent(hash.slice('#journal/'.length)).trim();
    const matched = JOURNAL_ARTICLES.find(
      (article) => article.slug === slug || article.id === slug
    );
    return {
      view: 'journal',
      productId: null,
      articleId: matched ? matched.id : null,
      homeSectionId: null,
    };
  }

  if (hash === '#shop') {
    return {
      view: 'shop',
      productId: null,
      articleId: null,
      homeSectionId: null,
    };
  }

  if (hash.startsWith('#shop/')) {
    const slug = decodeURIComponent(hash.slice('#shop/'.length)).trim();
    const matched = SHOP_PRODUCTS.find(
      (product) => product.slug === slug || product.id === slug
    );
    return {
      view: 'shop',
      productId: matched ? matched.id : null,
      articleId: null,
      homeSectionId: null,
    };
  }

  return {
    view: 'home',
    productId: null,
    articleId: null,
    homeSectionId: HOME_SECTION_HASH_MAP[hash] ?? null,
  };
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
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(
    initialLocation.articleId
  );
  const [pendingHomeSectionId, setPendingHomeSectionId] = useState<
    string | null
  >(initialLocation.homeSectionId);
  const [bagItems, setBagItems] = useState<BagItem[]>(loadInitialBagItems);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountRecord[]>(() =>
    loadDemoAccounts()
  );
  const [activeSession, setActiveSession] = useState<DemoAccountSession | null>(
    () => {
      const initialAccounts = loadDemoAccounts();
      return loadDemoSession(initialAccounts)?.session ?? null;
    }
  );

  const currentAccount = activeSession
    ? demoAccounts.find(
        (account) => account.id === activeSession.accountId
      ) ?? null
    : null;

  // پیام اطلاع‌رسانی موقت هنگام کلیک روی مسیرهای آینده (Contact)
  const [notice, setNotice] = useState<PreviewNoticePayload | null>(null);
  // نگهداری وضعیت کشوی موبایل و لایه جستجو در ریشه برای حبس دسترسی فوکوس
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const bagItemCount = bagItems.reduce((sum, item) => sum + item.quantity, 0);

  // همگام‌سازی مسیر و بخش‌های صفحه اصلی با دکمه‌های Back/Forward مرورگر
  useEffect(() => {
    const handleHashNavigation = () => {
      const parsed = parseLocationHash(window.location.hash);
      setActiveView(parsed.view);
      setSelectedProductId(parsed.productId);
      setSelectedArticleId(parsed.articleId);
      setPendingHomeSectionId(parsed.homeSectionId);

      if (parsed.view === 'home' && !parsed.homeSectionId) {
        const prefersReducedMotion = window.matchMedia(
          '(prefers-reduced-motion: reduce)'
        ).matches;
        window.scrollTo({
          top: 0,
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
        });
      }
    };

    window.addEventListener('popstate', handleHashNavigation);
    window.addEventListener('hashchange', handleHashNavigation);
    return () => {
      window.removeEventListener('popstate', handleHashNavigation);
      window.removeEventListener('hashchange', handleHashNavigation);
    };
  }, []);

  // همگام‌سازی عنوان تب مرورگر با مسیر فعال برای شفافیت ناوبری و دسترسی‌پذیری
  useEffect(() => {
    let nextTitle = 'NOKAM Coffee Roasters — Specialty Coffee';

    if (activeView === 'shop') {
      const product = selectedProductId
        ? SHOP_PRODUCTS.find((item) => item.id === selectedProductId)
        : null;
      nextTitle = product
        ? `${product.name} — NOKAM Coffee Roasters`
        : 'Shop — NOKAM Coffee Roasters';
    } else if (activeView === 'journal') {
      const article = selectedArticleId
        ? JOURNAL_ARTICLES.find((item) => item.id === selectedArticleId)
        : null;
      nextTitle = article
        ? `${article.title} — NOKAM Journal`
        : 'The Journal — NOKAM Coffee Roasters';
    } else if (activeView === 'our-story') {
      nextTitle = 'Our Story — NOKAM Coffee Roasters';
    } else if (activeView === 'bag') {
      nextTitle = 'Shopping Bag — NOKAM Coffee Roasters';
    } else if (activeView === 'account') {
      nextTitle = 'Account — NOKAM Coffee Roasters';
    } else if (activeView === 'contact') {
      nextTitle = 'Contact — NOKAM Coffee Roasters';
    }

    document.title = nextTitle;
  }, [activeView, selectedProductId, selectedArticleId]);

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
    setSelectedArticleId(null);
    setPendingHomeSectionId(null);
    setNotice(null);
    syncShopHash(productId);
    scrollToTop();
  };

  const syncJournalHash = (articleId: string | null) => {
    const article = articleId
      ? JOURNAL_ARTICLES.find((item) => item.id === articleId)
      : null;
    const nextHash = article ? `#journal/${article.slug}` : '#journal';
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash);
    }
  };

  const handleSelectArticleId = (articleId: string | null) => {
    setSelectedArticleId(articleId);
    syncJournalHash(articleId);
  };

  const openJournalPage = (articleId: string | null = null) => {
    setIsMobileMenuOpen(false);
    setIsSearchOpen(false);
    setActiveView('journal');
    setSelectedProductId(null);
    setSelectedArticleId(articleId);
    setPendingHomeSectionId(null);
    setNotice(null);
    syncJournalHash(articleId);
    scrollToTop();
  };

  const openBagPage = () => {
    setIsMobileMenuOpen(false);
    setActiveView('bag');
    setSelectedProductId(null);
    setSelectedArticleId(null);
    setPendingHomeSectionId(null);
    setNotice(null);
    if (window.location.hash !== '#bag') {
      window.history.pushState(null, '', '#bag');
    }
    scrollToTop();
  };

  const openAccountPage = () => {
    setIsMobileMenuOpen(false);
    setIsSearchOpen(false);
    setActiveView('account');
    setSelectedProductId(null);
    setSelectedArticleId(null);
    setPendingHomeSectionId(null);
    setNotice(null);
    if (window.location.hash !== '#account') {
      window.history.pushState(null, '', '#account');
    }
    scrollToTop();
  };

  const openStoryPage = () => {
    setIsMobileMenuOpen(false);
    setIsSearchOpen(false);
    setActiveView('our-story');
    setSelectedProductId(null);
    setSelectedArticleId(null);
    setPendingHomeSectionId(null);
    setNotice(null);
    if (window.location.hash !== '#our-story') {
      window.history.pushState(null, '', '#our-story');
    }
    scrollToTop();
  };

  const openContactPage = () => {
    setIsMobileMenuOpen(false);
    setIsSearchOpen(false);
    setActiveView('contact');
    setSelectedProductId(null);
    setSelectedArticleId(null);
    setPendingHomeSectionId(null);
    setNotice(null);
    if (window.location.hash !== '#contact') {
      window.history.pushState(null, '', '#contact');
    }
    scrollToTop();
  };

  const handleDemoSignIn = (values: SignInFormValues) => {
    const result = signInDemoAccount(values);
    if (!result.ok) {
      return result;
    }
    setDemoAccounts(loadDemoAccounts());
    setActiveSession(result.session);
    return { ok: true };
  };

  const handleDemoRegister = (values: RegisterFormValues) => {
    const result = registerDemoAccount(values);
    if (!result.ok) {
      return result;
    }
    setDemoAccounts(result.accounts);
    setActiveSession(result.session);
    return { ok: true };
  };

  const handleDemoSignOut = () => {
    signOutDemoAccount();
    setActiveSession(null);
  };

  const handleUpdateAccountProfile = (updates: {
    fullName: string;
    preferredRoast: PreferredRoast;
    preferredBrewMethod: PreferredBrewMethod;
    tastingNotePreference: string;
  }) => {
    if (!currentAccount) {
      return;
    }
    const updated = updateDemoAccountProfile(currentAccount.id, updates);
    if (updated) {
      setDemoAccounts(loadDemoAccounts());
    }
  };

  const navigateToHomeSection = (sectionId: string | null) => {
    setNotice(null);
    const nextHash = sectionId ? `#${sectionId}` : '#top';
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash);
    }

    if (activeView !== 'home') {
      setSelectedProductId(null);
      setSelectedArticleId(null);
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

    if (item.id === 'our-story') {
      openStoryPage();
      return;
    }

    if (item.id === 'journal') {
      openJournalPage(null);
      return;
    }

    if (item.id === 'contact') {
      openContactPage();
      return;
    }

    const sectionMap: Record<string, string> = {
      'coffee-guide': 'coffee-guide',
    };

    const targetId = sectionMap[item.id];
    if (targetId) {
      navigateToHomeSection(targetId);
      return;
    }

    setNotice({
      title: `${item.label} — Upcoming Page`,
      message: `The ${item.label} route is planned for a later phase.`,
    });
  };

  const handleFooterNavigate = (
    targetId:
      | 'top'
      | 'shop'
      | 'our-story'
      | 'journal'
      | 'contact'
      | 'account'
      | 'bag'
      | 'coffee-guide'
      | 'coffee-philosophy'
  ) => {
    if (targetId === 'shop') {
      openShopPage(null);
      return;
    }
    if (targetId === 'our-story') {
      openStoryPage();
      return;
    }
    if (targetId === 'journal') {
      openJournalPage(null);
      return;
    }
    if (targetId === 'contact') {
      openContactPage();
      return;
    }
    if (targetId === 'account') {
      openAccountPage();
      return;
    }
    if (targetId === 'bag') {
      openBagPage();
      return;
    }
    if (targetId === 'top') {
      navigateToHomeSection(null);
      return;
    }
    navigateToHomeSection(targetId);
  };

  const openSearchOverlay = () => {
    setIsMobileMenuOpen(false);
    setNotice(null);
    setIsSearchOpen(true);
  };

  const isOverlayOpen = isMobileMenuOpen || isSearchOpen;

  const footerActiveTargetId:
    | 'top'
    | 'shop'
    | 'our-story'
    | 'journal'
    | 'contact'
    | 'account'
    | 'bag' =
    activeView === 'home' ? 'top' : activeView;

  return (
    <>
      <SiteHeader
        activeNavId={
          activeView === 'shop'
            ? 'shop'
            : activeView === 'our-story'
              ? 'our-story'
              : activeView === 'journal'
                ? 'journal'
                : activeView === 'contact'
                  ? 'contact'
                  : activeView === 'bag'
                    ? 'bag'
                    : activeView === 'account'
                      ? 'account'
                      : 'home'
        }
        isMobileMenuOpen={isMobileMenuOpen}
        isSearchOpen={isSearchOpen}
        isAccountActive={activeView === 'account'}
        isSignedIn={Boolean(currentAccount)}
        isBagActive={activeView === 'bag'}
        bagItemCount={bagItemCount}
        onMobileMenuOpenChange={(open) => {
          if (open) {
            setIsSearchOpen(false);
          }
          setIsMobileMenuOpen(open);
        }}
        onOpenSearch={openSearchOverlay}
        onOpenAccount={openAccountPage}
        onOpenBag={openBagPage}
        onSelectNav={handleSelectNav}
      />

      {/* غیرفعال‌سازی موقت بخش اصلی هنگام باز بودن منوی موبایل یا جستجو برای حبس فوکوس */}
      <main id="main-content" inert={isOverlayOpen || undefined}>
        {activeView === 'shop' ? (
          <ShopPage
            selectedProductId={selectedProductId}
            bagItemCount={bagItemCount}
            onSelectProductId={handleSelectProductId}
            onAddToBag={handleAddToBag}
            onOpenBag={openBagPage}
          />
        ) : activeView === 'journal' ? (
          <JournalPage
            selectedArticleId={selectedArticleId}
            onSelectArticleId={handleSelectArticleId}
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
        ) : activeView === 'account' ? (
          <AccountPage
            currentAccount={currentAccount}
            currentSession={activeSession}
            bagItems={bagItems}
            onSignIn={handleDemoSignIn}
            onRegister={handleDemoRegister}
            onSignOut={handleDemoSignOut}
            onUpdateProfile={handleUpdateAccountProfile}
            onGoHome={() => navigateToHomeSection(null)}
            onExploreShop={() => openShopPage(null)}
            onOpenBag={openBagPage}
          />
        ) : activeView === 'our-story' ? (
          <OurStoryPage
            onGoHome={() => navigateToHomeSection(null)}
            onOpenShop={() => openShopPage(null)}
            onOpenJournal={() => openJournalPage(null)}
          />
        ) : activeView === 'contact' ? (
          <ContactPage onGoHome={() => navigateToHomeSection(null)} />
        ) : (
          <>
            <HeroSection onTriggerPreviewNotice={setNotice} />
            <FeaturedCoffeesSection onOpenShop={() => openShopPage(null)} />
            <CoffeePhilosophySection onOpenStory={openStoryPage} />
            <CoffeeGuideSection />
            <RoastingProcessSection />
          </>
        )}
      </main>

      {/* فوتر ادیتوریال و نوار اعلان وضعیت پیش‌نمایش */}
      <SiteFooter
        isInert={isOverlayOpen}
        activeTargetId={footerActiveTargetId}
        onNavigateTarget={handleFooterNavigate}
      />
      <SearchOverlay
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectProduct={(product) => {
          setIsSearchOpen(false);
          openShopPage(product.id);
        }}
        onAddToBag={(product) => handleAddToBag(product, 1, product.weightOptions[0])}
        onExploreShop={() => {
          setIsSearchOpen(false);
          openShopPage(null);
        }}
      />
      <PhaseNotice notice={notice} onDismiss={() => setNotice(null)} />
    </>
  );
}
