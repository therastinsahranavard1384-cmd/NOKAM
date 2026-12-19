import { useEffect, useRef } from 'react';
import { Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import {
  NAV_ITEMS,
  UTILITY_ACTIONS,
  type NavItem,
  type UtilityAction,
} from '../data/navigation';

/** ساختار داده پیام اعلان پیش‌نمایش در گوشه صفحه */
export interface PreviewNoticePayload {
  title: string;
  message: string;
}

/** مشخصات ورودی کامپوننت هدر و کشوی منوی موبایل */
interface SiteHeaderProps {
  activeNavId: string;
  isMobileMenuOpen: boolean;
  isSearchOpen?: boolean;
  isAccountActive?: boolean;
  isSignedIn?: boolean;
  isAuthLoading?: boolean;
  isBagActive?: boolean;
  bagItemCount: number;
  onMobileMenuOpenChange: (open: boolean) => void;
  onOpenSearch: () => void;
  onOpenAccount: () => void;
  onOpenBag: () => void;
  onSelectNav: (item: NavItem) => void;
}

/** نگاشت شناسه هر دکمه کاربردی به آیکون مربوطه (برچسب متنی روی خود دکمه قرار دارد) */
function renderUtilityIcon(id: UtilityAction['id']) {
  switch (id) {
    case 'search':
      return <Search size={19} strokeWidth={1.6} aria-hidden="true" />;
    case 'account':
      return <User size={19} strokeWidth={1.6} aria-hidden="true" />;
    case 'bag':
      return <ShoppingBag size={19} strokeWidth={1.6} aria-hidden="true" />;
  }
}

/**
 * کامپوننت هدر سایت و کشوی ناوبری موبایل.
 * شامل لوگوی تایپوگرافیک NOKAM، لینک پرش به محتوا، منوی ۶گانه دسکتاپ و ابزارک‌های جستجو، حساب کاربری و سبد خرید است.
 */
export function SiteHeader({
  activeNavId,
  isMobileMenuOpen,
  isSearchOpen = false,
  isAccountActive = false,
  isSignedIn = false,
  isAuthLoading = false,
  isBagActive = false,
  bagItemCount,
  onMobileMenuOpenChange,
  onOpenSearch,
  onOpenAccount,
  onOpenBag,
  onSelectNav,
}: SiteHeaderProps) {
  // ارجاع‌های DOM برای حبس فوکوس داخل کشو و مدیریت بازگشت فوکوس به دکمه منو
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const toggleBtnRef = useRef<HTMLButtonElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);
  const shouldRestoreFocusRef = useRef(false);

  // مدیریت قفل اسکرول، فوکوس اولیه، بستن با Escape، حبس فوکوس Tab و بازگرداندن فوکوس پس از رفع inert هدر
  useEffect(() => {
    if (!isMobileMenuOpen) {
      if (wasOpenRef.current && shouldRestoreFocusRef.current) {
        shouldRestoreFocusRef.current = false;
        toggleBtnRef.current?.focus({ preventScroll: true });
      }
      wasOpenRef.current = false;
      return;
    }

    wasOpenRef.current = true;
    shouldRestoreFocusRef.current = false;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // انتقال فوکوس کیبورد به دکمه بستن پس از باز شدن کشو بدون اسکرول ناخواسته
    closeBtnRef.current?.focus({ preventScroll: true });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        shouldRestoreFocusRef.current = true;
        onMobileMenuOpenChange(false);
        return;
      }

      // چرخش فوکوس Tab و Shift+Tab فقط داخل دیالوگ منوی موبایل
      if (event.key === 'Tab' && drawerRef.current) {
        const focusable = drawerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) {
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileMenuOpen, onMobileMenuOpenChange]);

  /** بستن منوی موبایل از طریق دکمه بستن یا پس‌زمینه و نشانه‌گذاری برای بازگرداندن فوکوس به دکمه همبرگر */
  const closeMobileMenu = () => {
    shouldRestoreFocusRef.current = true;
    onMobileMenuOpenChange(false);
  };

  /** مدیریت کلیک روی لینک‌های منو در دسکتاپ و موبایل بدون بازگرداندن فوکوس مزاحم هنگام اسکرول به بخش‌ها */
  const handleNavClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    item: NavItem,
    fromMobile = false
  ) => {
    event.preventDefault();
    onSelectNav(item);
    if (fromMobile) {
      shouldRestoreFocusRef.current = false;
      onMobileMenuOpenChange(false);
    }
  };

  /** مدیریت کلیک روی ابزارک‌های هدر: جستجو، حساب کاربری و سبد خرید */
  const handleUtilityClick = (action: UtilityAction, fromMobile = false) => {
    if (fromMobile) {
      shouldRestoreFocusRef.current = false;
      onMobileMenuOpenChange(false);
    }

    if (action.id === 'search') {
      onOpenSearch();
      return;
    }

    if (action.id === 'account') {
      onOpenAccount();
      return;
    }

    onOpenBag();
  };

  return (
    <>
      <header
        className="nokam-header"
        id="top"
        inert={isMobileMenuOpen || isSearchOpen || undefined}
      >
        {/* لینک دسترسی‌پذیری برای پرش سریع کاربران کیبورد به محتوای اصلی */}
        <a href="#main-content" className="nokam-skip-link">
          Skip to content
        </a>

        <div className="nokam-container nokam-header__inner">
          {/* لوگوی تایپوگرافیک برند با بازگشت به ابتدای صفحه */}
          <a
            href="#top"
            className="nokam-brand"
            aria-label="NOKAM Coffee Roasters — Home"
            onClick={(e) => handleNavClick(e, NAV_ITEMS[0])}
          >
            <span className="nokam-brand__title">NOKAM</span>
            <span className="nokam-brand__subtitle">COFFEE ROASTERS</span>
          </a>

          {/* منوی اصلی دسکتاپ */}
          <nav className="nokam-nav" aria-label="Primary navigation">
            <ul className="nokam-nav__list">
              {NAV_ITEMS.map((item) => {
                const isActive = activeNavId === item.id;
                return (
                  <li key={item.id}>
                    <a
                      href={item.href}
                      className={`nokam-nav__link ${
                        isActive ? 'nokam-nav__link--active' : ''
                      }`}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={(e) => handleNavClick(e, item)}
                    >
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* بخش ابزارهای هدر (جستجو، حساب، سبد) و دکمه باز کردن منوی موبایل */}
          <div className="nokam-header__actions">
            <div
              className="nokam-utilities"
              role="group"
              aria-label="Storefront utilities"
            >
              {UTILITY_ACTIONS.map((action) => {
                const isBag = action.id === 'bag';
                const isSearch = action.id === 'search';
                const isAccount = action.id === 'account';
                const commonClassName = `nokam-icon-btn ${
                  isBag ? 'nokam-bag-btn' : ''
                } ${isBag && isBagActive ? 'nokam-bag-btn--active' : ''} ${
                  isAccount && isAccountActive
                    ? 'nokam-account-btn--active'
                    : ''
                }`;
                const commonAriaLabel = isBag
                  ? `Shopping bag (${bagItemCount} ${
                      bagItemCount === 1 ? 'item' : 'items'
                    })`
                  : isSearch
                    ? 'Search coffees'
                    : isAuthLoading
                      ? 'Account'
                      : isSignedIn
                        ? 'Account (Signed in)'
                        : 'Account — Sign In or Create Account';
                const commonTitle = isBag
                  ? `Shopping bag (${bagItemCount})`
                  : isSearch
                    ? 'Search coffees'
                    : isAuthLoading
                      ? 'Account'
                      : isSignedIn
                        ? 'Member Account (Signed in)'
                        : 'Account';

                if (isSearch) {
                  return (
                    <button
                      key={action.id}
                      type="button"
                      className={commonClassName}
                      aria-label={commonAriaLabel}
                      title={commonTitle}
                      aria-haspopup="dialog"
                      aria-expanded={isSearchOpen}
                      aria-controls={
                        isSearchOpen ? 'nokam-search-overlay' : undefined
                      }
                      onClick={() => handleUtilityClick(action)}
                    >
                      {renderUtilityIcon(action.id)}
                    </button>
                  );
                }

                return (
                  <a
                    key={action.id}
                    href={isAccount ? '#account' : '#bag'}
                    className={commonClassName}
                    aria-label={commonAriaLabel}
                    title={commonTitle}
                    aria-current={
                      (isBag && isBagActive) || (isAccount && isAccountActive)
                        ? 'page'
                        : undefined
                    }
                    onClick={(event) => {
                      event.preventDefault();
                      handleUtilityClick(action);
                    }}
                  >
                    {renderUtilityIcon(action.id)}
                    {isAccount && !isAuthLoading && isSignedIn && (
                      <span
                        className="nokam-account-btn__dot"
                        aria-hidden="true"
                      />
                    )}
                    {isBag && bagItemCount > 0 && (
                      <span className="nokam-bag-btn__count" aria-hidden="true">
                        {bagItemCount > 99 ? '99+' : bagItemCount}
                      </span>
                    )}
                  </a>
                );
              })}
            </div>

            {/* لینک مستقیم سبد خرید در موبایل زیر ۶۴۰px */}
            <a
              href="#bag"
              className={`nokam-icon-btn nokam-bag-btn nokam-bag-btn--mobile ${
                isBagActive ? 'nokam-bag-btn--active' : ''
              }`}
              aria-label={`Shopping bag (${bagItemCount} ${
                bagItemCount === 1 ? 'item' : 'items'
              })`}
              aria-current={isBagActive ? 'page' : undefined}
              onClick={(event) => {
                event.preventDefault();
                onOpenBag();
              }}
            >
              {renderUtilityIcon('bag')}
              {bagItemCount > 0 && (
                <span className="nokam-bag-btn__count" aria-hidden="true">
                  {bagItemCount > 99 ? '99+' : bagItemCount}
                </span>
              )}
            </a>

            <button
              ref={toggleBtnRef}
              type="button"
              className="nokam-menu-toggle"
              aria-haspopup="dialog"
              aria-expanded={isMobileMenuOpen}
              aria-controls={isMobileMenuOpen ? 'nokam-mobile-drawer' : undefined}
              aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={() => onMobileMenuOpenChange(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? (
                <X size={20} strokeWidth={1.6} aria-hidden="true" />
              ) : (
                <Menu size={20} strokeWidth={1.6} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* کشوی موبایل بیرون از <header> رندر می‌شود تا backdrop-filter جلوی تمام‌صفحه شدن position: fixed را نگیرد */}
      {isMobileMenuOpen && (
        <div
          className="nokam-drawer-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              closeMobileMenu();
            }
          }}
        >
          <div
            ref={drawerRef}
            id="nokam-mobile-drawer"
            className="nokam-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
          >
            <div>
              {/* سرصفحه کشوی موبایل شامل لوگو و دکمه بستن */}
              <div className="nokam-drawer__top">
                <span className="nokam-brand">
                  <span className="nokam-brand__title">NOKAM</span>
                  <span className="nokam-brand__subtitle">COFFEE ROASTERS</span>
                </span>
                <button
                  ref={closeBtnRef}
                  type="button"
                  className="nokam-icon-btn"
                  aria-label="Close navigation menu"
                  onClick={closeMobileMenu}
                >
                  <X size={20} strokeWidth={1.6} aria-hidden="true" />
                </button>
              </div>

              {/* فهرست لینک‌های ناوبری داخل کشوی موبایل */}
              <nav className="nokam-drawer__nav" aria-label="Mobile primary navigation">
                <ul className="nokam-drawer__list">
                  {NAV_ITEMS.map((item) => {
                    const isActive = activeNavId === item.id;
                    return (
                      <li key={item.id}>
                        <a
                          href={item.href}
                          className={`nokam-drawer__link ${
                            isActive ? 'nokam-drawer__link--active' : ''
                          }`}
                          aria-current={isActive ? 'page' : undefined}
                          onClick={(e) => handleNavClick(e, item, true)}
                        >
                          <span>{item.label}</span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            </div>

            {/* ابزارهای فروشگاه در پایین کشوی موبایل */}
            <div className="nokam-drawer__utilities">
              <p className="nokam-drawer__utilities-label">
                Storefront Utilities
              </p>
              <div className="nokam-drawer__utility-list">
                {UTILITY_ACTIONS.map((action) => {
                  const isBag = action.id === 'bag';
                  const isSearch = action.id === 'search';
                  const isAccount = action.id === 'account';
                  const isUtilityActive =
                    (isBag && isBagActive) || (isAccount && isAccountActive);
                  const utilityClassName = `nokam-drawer__utility-btn ${
                    isUtilityActive ? 'nokam-drawer__utility-btn--active' : ''
                  }`;
                  const utilityAriaLabel = isBag
                    ? `Shopping bag (${bagItemCount} ${
                        bagItemCount === 1 ? 'item' : 'items'
                      })`
                    : isSearch
                      ? 'Search coffees'
                      : isAuthLoading
                        ? 'Account'
                        : isSignedIn
                          ? 'Account (Signed in)'
                          : 'Account';
                  const utilityContent = (
                    <>
                      <span className="nokam-drawer__utility-name">
                        {renderUtilityIcon(action.id)}
                        <span>{action.label}</span>
                      </span>
                      <span className="nokam-drawer__utility-note">
                        {isBag
                          ? `${bagItemCount} ${
                              bagItemCount === 1 ? 'item' : 'items'
                            }`
                          : isSearch
                            ? 'Catalog'
                            : isAuthLoading
                              ? 'Loading'
                              : isSignedIn
                                ? 'Signed in'
                                : 'Sign in'}
                      </span>
                    </>
                  );

                  if (isSearch) {
                    return (
                      <button
                        key={action.id}
                        type="button"
                        className={utilityClassName}
                        aria-haspopup="dialog"
                        aria-label={utilityAriaLabel}
                        onClick={() => handleUtilityClick(action, true)}
                      >
                        {utilityContent}
                      </button>
                    );
                  }

                  return (
                    <a
                      key={action.id}
                      href={isAccount ? '#account' : '#bag'}
                      className={utilityClassName}
                      aria-current={isUtilityActive ? 'page' : undefined}
                      aria-label={utilityAriaLabel}
                      onClick={(event) => {
                        event.preventDefault();
                        handleUtilityClick(action, true);
                      }}
                    >
                      {utilityContent}
                    </a>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
