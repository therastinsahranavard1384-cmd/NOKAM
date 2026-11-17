import { useEffect, useRef } from 'react';
import { Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import {
  NAV_ITEMS,
  UTILITY_ACTIONS,
  type NavItem,
  type UtilityAction,
} from '../data/navigation';

export interface PreviewNoticePayload {
  title: string;
  message: string;
}

interface SiteHeaderProps {
  activeNavId: string;
  isMobileMenuOpen: boolean;
  onMobileMenuOpenChange: (open: boolean) => void;
  onSelectNav: (item: NavItem) => void;
  onTriggerPreviewNotice: (notice: PreviewNoticePayload) => void;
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
 * شامل لوگوی تایپوگرافیک NOKAM، لینک پرش به محتوا، منوی ۶گانه دسکتاپ و آیکون‌های پیش‌نمایش فاز اول است.
 */
export function SiteHeader({
  activeNavId,
  isMobileMenuOpen,
  onMobileMenuOpenChange,
  onSelectNav,
  onTriggerPreviewNotice,
}: SiteHeaderProps) {
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const toggleBtnRef = useRef<HTMLButtonElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  // مدیریت قفل اسکرول، فوکوس اولیه، بستن با Escape و حبس فوکوس Tab هنگام باز بودن کشوی موبایل
  useEffect(() => {
    if (!isMobileMenuOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // انتقال فوکوس کیبورد به دکمه بستن پس از باز شدن کشو
    closeBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onMobileMenuOpenChange(false);
        toggleBtnRef.current?.focus();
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

  /** بستن منوی موبایل و بازگرداندن فوکوس کیبورد به دکمه باز کردن منو */
  const closeMobileMenu = () => {
    onMobileMenuOpenChange(false);
    toggleBtnRef.current?.focus();
  };

  /** مدیریت کلیک روی لینک‌های منو در دسکتاپ و موبایل */
  const handleNavClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    item: NavItem,
    fromMobile = false
  ) => {
    event.preventDefault();
    onSelectNav(item);
    if (fromMobile) {
      onMobileMenuOpenChange(false);
      toggleBtnRef.current?.focus();
    }
  };

  /** نمایش پیام اطلاع‌رسانی فاز اول هنگام کلیک روی آیکون‌های Search، Account یا Bag */
  const handleUtilityClick = (action: UtilityAction, fromMobile = false) => {
    onTriggerPreviewNotice({
      title: action.noticeTitle,
      message: action.noticeMessage,
    });
    if (fromMobile) {
      onMobileMenuOpenChange(false);
      toggleBtnRef.current?.focus();
    }
  };

  return (
    <>
      <header
        className="nokam-header"
        id="top"
        inert={isMobileMenuOpen || undefined}
      >
        <a href="#main-content" className="nokam-skip-link">
          Skip to content
        </a>

        <div className="nokam-container nokam-header__inner">
          <a
            href="#top"
            className="nokam-brand"
            aria-label="NOKAM Coffee Roasters — Home"
            onClick={(e) => handleNavClick(e, NAV_ITEMS[0])}
          >
            <span className="nokam-brand__title">NOKAM</span>
            <span className="nokam-brand__subtitle">COFFEE ROASTERS</span>
          </a>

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

          <div className="nokam-header__actions">
            <div
              className="nokam-utilities"
              role="group"
              aria-label="Storefront utilities (Phase 01 preview)"
            >
              {UTILITY_ACTIONS.map((action) => (
                <button
                  key={action.id}
                  type="button"
                  className="nokam-icon-btn"
                  data-phase-preview="true"
                  aria-label={`${action.label} — Phase 01 visual preview`}
                  title={`${action.label} (Phase 01 preview)`}
                  onClick={() => handleUtilityClick(action)}
                >
                  {renderUtilityIcon(action.id)}
                </button>
              ))}
            </div>

            <button
              ref={toggleBtnRef}
              type="button"
              className="nokam-menu-toggle"
              aria-expanded={isMobileMenuOpen}
              aria-controls="nokam-mobile-drawer"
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

            <div className="nokam-drawer__utilities">
              <p className="nokam-drawer__utilities-label">
                Utilities (Phase 01 Preview)
              </p>
              <div className="nokam-drawer__utility-list">
                {UTILITY_ACTIONS.map((action) => (
                  <button
                    key={action.id}
                    type="button"
                    className="nokam-drawer__utility-btn"
                    data-phase-preview="true"
                    aria-label={`${action.label} — Phase 01 visual preview`}
                    onClick={() => handleUtilityClick(action, true)}
                  >
                    <span className="nokam-drawer__utility-name">
                      {renderUtilityIcon(action.id)}
                      <span>{action.label}</span>
                    </span>
                    <span className="nokam-drawer__utility-note">Not connected</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
