import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { CoffeeGuideSection } from './components/CoffeeGuideSection';
import { CoffeePhilosophySection } from './components/CoffeePhilosophySection';
import { FeaturedCoffeesSection } from './components/FeaturedCoffeesSection';
import { HeroSection } from './components/HeroSection';
import { PhaseNotice } from './components/PhaseNotice';
import { RoastingProcessSection } from './components/RoastingProcessSection';
import { RouteFallback } from './components/RouteFallback';
import { SearchOverlay } from './components/SearchOverlay';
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
import { JOURNAL_ROUTE_META } from './data/journalRoutes';
import type { NavItem } from './data/navigation';
import {
  getBagItemKey,
  SHOP_PRODUCTS,
  type BagItem,
  type CoffeeWeightLabel,
  type CoffeeWeightOption,
  type ShopProduct,
} from './data/shopCoffees';

const ShopPage = lazy(() =>
  import('./components/ShopPage').then((m) => ({ default: m.ShopPage }))
);
const JournalPage = lazy(() =>
  import('./components/JournalPage').then((m) => ({ default: m.JournalPage }))
);
const AccountPage = lazy(() =>
  import('./components/AccountPage').then((m) => ({ default: m.AccountPage }))
);
const OurStoryPage = lazy(() =>
  import('./components/OurStoryPage').then((m) => ({ default: m.OurStoryPage }))
);
const ContactPage = lazy(() =>
  import('./components/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const ShoppingBagPage = lazy(() =>
  import('./components/ShoppingBagPage').then((m) => ({
    default: m.ShoppingBagPage,
  }))
);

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

/** رمزگشایی ایمن بخش اسلاگ URL بدون کرش‌کردن در برابر کاراکترهای نامعتبر درصددار */
function safeDecodeHashSegment(raw: string): string | null {
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return null;
  }
}

/** نرمال‌سازی اسلاگ استخراج‌شده (حذف کوئری احتمالی و اسلش پایانی) */
function normalizeSlugSegment(raw: string): string | null {
  const decoded = safeDecodeHashSegment(raw);
  if (!decoded) {
    return null;
  }
  const cleaned = decoded.split('?')[0].replace(/\/+$/, '').trim();
  return cleaned ? cleaned.toLowerCase() : null;
}

/** استخراج وضعیت صفحه (اصلی، بخش داخلی خانه، فروشگاه، جزئیات محصول، داستان ما، ژورنال، مقاله، سبد خرید، حساب یا تماس) از هش URL */
function parseLocationHash(hash: string): {
  view: ActiveView;
  productId: string | null;
  articleId: string | null;
  homeSectionId: string | null;
  fallbackNotice: PreviewNoticePayload | null;
} {
  const trimmedHash = hash.trim();
  const normalizedHash = trimmedHash.toLowerCase();

  if (
    !trimmedHash ||
    normalizedHash === '#' ||
    normalizedHash === '#top' ||
    normalizedHash === '#main-content'
  ) {
    return {
      view: 'home',
      productId: null,
      articleId: null,
      homeSectionId: null,
      fallbackNotice: null,
    };
  }

  if (normalizedHash === '#our-story') {
    return {
      view: 'our-story',
      productId: null,
      articleId: null,
      homeSectionId: null,
      fallbackNotice: null,
    };
  }

  if (normalizedHash === '#contact') {
    return {
      view: 'contact',
      productId: null,
      articleId: null,
      homeSectionId: null,
      fallbackNotice: null,
    };
  }

  if (normalizedHash === '#account') {
    return {
      view: 'account',
      productId: null,
      articleId: null,
      homeSectionId: null,
      fallbackNotice: null,
    };
  }

  if (normalizedHash === '#bag') {
    return {
      view: 'bag',
      productId: null,
      articleId: null,
      homeSectionId: null,
      fallbackNotice: null,
    };
  }

  if (normalizedHash === '#journal' || normalizedHash === '#journal/') {
    return {
      view: 'journal',
      productId: null,
      articleId: null,
      homeSectionId: null,
      fallbackNotice: null,
    };
  }

  if (normalizedHash.startsWith('#journal/')) {
    const rawSlug = trimmedHash.slice('#journal/'.length);
    const slug = normalizeSlugSegment(rawSlug);
    const matched = slug
      ? JOURNAL_ROUTE_META.find(
          (article) =>
            article.slug.toLowerCase() === slug ||
            article.id.toLowerCase() === slug
        )
      : undefined;

    return {
      view: 'journal',
      productId: null,
      articleId: matched ? matched.id : null,
      homeSectionId: null,
      fallbackNotice: matched
        ? null
        : {
            title: 'Article Not Found',
            message:
              'The requested journal link was invalid or unavailable. Showing The Journal instead.',
          },
    };
  }

  if (normalizedHash === '#shop' || normalizedHash === '#shop/') {
    return {
      view: 'shop',
      productId: null,
      articleId: null,
      homeSectionId: null,
      fallbackNotice: null,
    };
  }

  if (normalizedHash.startsWith('#shop/')) {
    const rawSlug = trimmedHash.slice('#shop/'.length);
    const slug = normalizeSlugSegment(rawSlug);
    const matched = slug
      ? SHOP_PRODUCTS.find(
          (product) =>
            product.slug.toLowerCase() === slug ||
            product.id.toLowerCase() === slug
        )
      : undefined;

    return {
      view: 'shop',
      productId: matched ? matched.id : null,
      articleId: null,
      homeSectionId: null,
      fallbackNotice: matched
        ? null
        : {
            title: 'Coffee Not Found',
            message:
              'The requested product link was invalid or unavailable. Showing our full coffee collection instead.',
          },
    };
  }

  const matchedHomeSection = HOME_SECTION_HASH_MAP[normalizedHash] ?? null;
  if (matchedHomeSection) {
    return {
      view: 'home',
      productId: null,
      articleId: null,
      homeSectionId: matchedHomeSection,
      fallbackNotice: null,
    };
  }

  return {
    view: 'home',
    productId: null,
    articleId: null,
    homeSectionId: null,
    fallbackNotice: {
      title: 'Page Not Found',
      message:
        'That link could not be matched to a page. Returned to the NOKAM home page.',
    },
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

  // پیام اطلاع‌رسانی موقت برای اعلان مسیرهای پیش‌نمایش یا بازگشت ایمن از مسیر نامعتبر
  const [notice, setNotice] = useState<PreviewNoticePayload | null>(
    () => initialLocation.fallbackNotice
  );
  // نگهداری وضعیت کشوی موبایل و لایه جستجو در ریشه برای حبس دسترسی فوکوس
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchTriggerRef = useRef<HTMLElement | null>(null);

  const bagItemCount = bagItems.reduce((sum, item) => sum + item.quantity, 0);

  // همگام‌سازی مسیر و بخش‌های صفحه اصلی با دکمه‌های Back/Forward مرورگر
  useEffect(() => {
    const handleHashNavigation = () => {
      if (window.location.hash.trim().toLowerCase() === '#main-content') {
        return;
      }

      const parsed = parseLocationHash(window.location.hash);
      setActiveView(parsed.view);
      setSelectedProductId(parsed.productId);
      setSelectedArticleId(parsed.articleId);
      setPendingHomeSectionId(parsed.homeSectionId);
      setNotice(parsed.fallbackNotice);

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

  // همگام‌سازی عنوان تب مرورگر، توضیحات متا و تگ‌های اشتراک‌گذاری با مسیر فعال
  useEffect(() => {
    let nextTitle = 'NOKAM Coffee Roasters — Specialty Coffee';
    let nextDescription =
      'NOKAM Coffee Roasters is a specialty coffee brand concept dedicated to thoughtfully selected coffee, careful roasting, and the everyday brewing ritual.';

    if (activeView === 'shop') {
      const product = selectedProductId
        ? SHOP_PRODUCTS.find((item) => item.id === selectedProductId)
        : null;
      if (product) {
        nextTitle = `${product.name} — NOKAM Coffee Roasters`;
        nextDescription = `${product.name} (${product.roastLevel}) from ${product.origin}. Notes of ${product.tastingNotes.join(', ')}. ${product.shortDescription}`;
      } else {
        nextTitle = 'Shop — NOKAM Coffee Roasters';
        nextDescription =
          'Browse small-batch espresso, filter, and single-origin coffees from NOKAM Coffee Roasters, roasted for sweetness, clarity, and balanced extraction.';
      }
    } else if (activeView === 'journal') {
      const article = selectedArticleId
        ? JOURNAL_ROUTE_META.find((item) => item.id === selectedArticleId)
        : null;
      if (article) {
        nextTitle = `${article.title} — NOKAM Journal`;
        nextDescription = article.description;
      } else {
        nextTitle = 'The Journal — NOKAM Coffee Roasters';
        nextDescription =
          'Read editorial essays, water chemistry studies, harvest field notes, and quiet brewing guides from NOKAM Coffee Roasters.';
      }
    } else if (activeView === 'our-story') {
      nextTitle = 'Our Story — NOKAM Coffee Roasters';
      nextDescription =
        'Discover the roasting philosophy, green coffee sourcing discipline, and quiet craft behind the NOKAM Coffee Roasters specialty coffee concept.';
    } else if (activeView === 'bag') {
      nextTitle = 'Shopping Bag — NOKAM Coffee Roasters';
      nextDescription =
        'Review your selected small-batch coffees, adjust bag weights and quantities, and preview your order summary at NOKAM Coffee Roasters.';
    } else if (activeView === 'account') {
      nextTitle = 'Account — NOKAM Coffee Roasters';
      nextDescription =
        'Manage your simulated NOKAM Coffee Roasters member profile, preferred roast level, brewing method, and saved cup preferences in your browser.';
    } else if (activeView === 'contact') {
      nextTitle = 'Contact — NOKAM Coffee Roasters';
      nextDescription =
        'Reach out with order inquiries, wholesale coffee questions, or brewing guidance, and explore common roasting FAQs at NOKAM Coffee Roasters.';
      }

    document.title = nextTitle;

    const updateMetaTag = (
      selector: string,
      value: string
    ) => {
      const tag = document.querySelector<HTMLMetaElement>(selector);
      if (tag) {
        tag.setAttribute('content', value);
      }
    };

    updateMetaTag('meta[name="description"]', nextDescription);
    updateMetaTag('meta[property="og:title"]', nextTitle);
    updateMetaTag('meta[property="og:description"]', nextDescription);
    updateMetaTag('meta[name="twitter:title"]', nextTitle);
    updateMetaTag('meta[name="twitter:description"]', nextDescription);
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
      ? JOURNAL_ROUTE_META.find((item) => item.id === articleId)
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
    searchTriggerRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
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
      <main id="main-content" tabIndex={-1} inert={isOverlayOpen || undefined}>
        {activeView === 'home' ? (
          <>
            <HeroSection onTriggerPreviewNotice={setNotice} />
            <FeaturedCoffeesSection onOpenShop={() => openShopPage(null)} />
            <CoffeePhilosophySection onOpenStory={openStoryPage} />
            <CoffeeGuideSection />
            <RoastingProcessSection />
          </>
        ) : (
          <Suspense
            fallback={
              <RouteFallback
                label={
                  activeView === 'shop'
                    ? selectedProductId
                      ? 'Loading coffee details'
                      : 'Loading shop'
                    : activeView === 'journal'
                      ? selectedArticleId
                        ? 'Loading article'
                        : 'Loading The Journal'
                      : activeView === 'our-story'
                        ? 'Loading Our Story'
                        : activeView === 'contact'
                          ? 'Loading Contact'
                          : activeView === 'account'
                            ? 'Loading Account'
                            : 'Loading Shopping Bag'
                }
              />
            }
          >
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
            ) : (
              <ContactPage onGoHome={() => navigateToHomeSection(null)} />
            )}
          </Suspense>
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
        returnFocusRef={searchTriggerRef}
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
