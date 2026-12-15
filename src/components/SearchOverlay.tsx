import { useEffect, useMemo, useRef, useState } from 'react';
import { Coffee, Search, X } from 'lucide-react';
import { searchShopProducts, type ShopProduct } from '../data/shopCoffees';
import { ShopProductCard } from './ShopProductCard';

/** کلیدواژه‌های پیشنهادی در وضعیت اولیه جستجو */
const SEARCH_SUGGESTIONS = [
  'Espresso',
  'Filter',
  'Specialty',
  'Ethiopia',
  'Colombia',
  'Bergamot',
  'Caramel',
] as const;

/** مشخصات ورودی لایه جستجوی سراسری NOKAM */
interface SearchOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectProduct: (product: ShopProduct) => void;
  onAddToBag: (product: ShopProduct) => void;
  onExploreShop: () => void;
}

/**
 * لایه جستجوی ادیتوریال NOKAM Coffee Roasters با انیمیشن باز و بسته‌شدن ملایم،
 * جستجوی زنده بر اساس نام، دسته‌بندی، خاستگاه و نت‌های طعمی و نمایش نتایج در گرید فروشگاه.
 */
export function SearchOverlay({
  isOpen,
  onClose,
  onSelectProduct,
  onAddToBag,
  onExploreShop,
}: SearchOverlayProps) {
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isClosing, setIsClosing] = useState(false);
  const [query, setQuery] = useState('');

  const panelRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const previousFocusedRef = useRef<HTMLElement | null>(null);
  const restoreFocusOnCloseRef = useRef(true);

  const trimmedQuery = query.trim();
  const hasQuery = trimmedQuery.length > 0;

  const results = useMemo(() => searchShopProducts(query), [query]);

  // هماهنگ‌سازی انیمیشن باز و بسته‌شدن پیش از حذف از DOM
  useEffect(() => {
    if (isOpen) {
      restoreFocusOnCloseRef.current = true;
      setQuery('');
      setIsClosing(false);
      setShouldRender(true);
      return;
    }

    if (!shouldRender) {
      return;
    }

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (prefersReducedMotion) {
      setIsClosing(false);
      setShouldRender(false);
      return;
    }

    setIsClosing(true);
    const timer = window.setTimeout(() => {
      setIsClosing(false);
      setShouldRender(false);
    }, 180);

    return () => window.clearTimeout(timer);
  }, [isOpen, shouldRender]);

  // مدیریت فوکوس، قفل اسکرول بدنه، کلید Escape و حبس فوکوس Tab داخل جستجو
  useEffect(() => {
    if (!shouldRender) {
      return;
    }

    if (isOpen) {
      previousFocusedRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;

      const focusFrame = window.requestAnimationFrame(() => {
        inputRef.current?.focus({ preventScroll: true });
      });

      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          onClose();
          return;
        }

        if (event.key === 'Tab' && panelRef.current) {
          const focusable = panelRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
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
        window.cancelAnimationFrame(focusFrame);
        document.body.style.overflow = previousOverflow;
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [isOpen, shouldRender, onClose]);

  // بازگرداندن فوکوس فقط هنگام بسته‌شدن معمولی بدون تغییر صفحه
  useEffect(() => {
    if (!shouldRender && restoreFocusOnCloseRef.current) {
      previousFocusedRef.current?.focus({ preventScroll: true });
      previousFocusedRef.current = null;
    }
  }, [shouldRender]);

  if (!shouldRender) {
    return null;
  }

  const handleClearQuery = () => {
    setQuery('');
    inputRef.current?.focus({ preventScroll: true });
  };

  const handleSelectProductFromSearch = (product: ShopProduct) => {
    restoreFocusOnCloseRef.current = false;
    onSelectProduct(product);
  };

  const handleExploreAllFromSearch = () => {
    restoreFocusOnCloseRef.current = false;
    onExploreShop();
  };

  return (
    <div
      className={`nokam-search-backdrop ${
        isClosing ? 'nokam-search-backdrop--closing' : ''
      }`}
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={panelRef}
        id="nokam-search-overlay"
        className={`nokam-search-panel ${
          isClosing ? 'nokam-search-panel--closing' : ''
        }`}
        role="dialog"
        aria-modal="true"
        aria-label="Search coffees"
      >
        <div className="nokam-container">
          {/* نوار بالای جستجو و دکمه بستن */}
          <div className="nokam-search__topbar">
            <span className="nokam-search__eyebrow">SEARCH ROASTERY</span>
            <button
              type="button"
              className="nokam-icon-btn nokam-search__close"
              aria-label="Close search"
              onClick={onClose}
            >
              <X size={20} strokeWidth={1.6} aria-hidden="true" />
            </button>
          </div>

          {/* فیلد جستجو همراه آیکون و دکمه پاک‌کردن عبارت */}
          <form
            className="nokam-search__form"
            role="search"
            onSubmit={(e) => e.preventDefault()}
          >
            <label htmlFor="nokam-search-input" className="nokam-sr-only">
              Search coffees by name, category, origin, or tasting notes
            </label>
            <div className="nokam-search__input-wrap">
              <Search
                size={20}
                strokeWidth={1.55}
                className="nokam-search__input-icon"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                id="nokam-search-input"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by coffee name, category, origin, or tasting note..."
                autoComplete="off"
                spellCheck={false}
                className="nokam-search__input"
              />
              {query.length > 0 && (
                <button
                  type="button"
                  className="nokam-search__clear"
                  aria-label="Clear search"
                  onClick={handleClearQuery}
                >
                  Clear
                </button>
              )}
            </div>
          </form>

          {/* وضعیت‌های سه‌گانه: وضعیت اولیه، نتایج زنده و وضعیت بدون نتیجه */}
          <div className="nokam-search__body">
            {!hasQuery ? (
              <div className="nokam-search__initial">
                <h2 className="nokam-search__prompt-title">
                  Find your next roast.
                </h2>
                <p className="nokam-search__prompt-copy">
                  Explore our coffees by name, brew category, origin, or tasting
                  notes.
                </p>
                <div
                  className="nokam-search__suggestions"
                  role="group"
                  aria-label="Suggested searches"
                >
                  {SEARCH_SUGGESTIONS.map((term) => (
                    <button
                      key={term}
                      type="button"
                      className="nokam-search__suggestion-btn"
                      onClick={() => {
                        setQuery(term);
                        inputRef.current?.focus({ preventScroll: true });
                      }}
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            ) : results.length > 0 ? (
              <div className="nokam-search__results">
                <div className="nokam-search__results-bar">
                  <h2 className="nokam-search__results-count" aria-live="polite">
                    {results.length}{' '}
                    {results.length === 1 ? 'coffee' : 'coffees'} matching “
                    {trimmedQuery}”
                  </h2>
                </div>

                <div
                  className={`nokam-shop__grid ${
                    results.length === 2
                      ? 'nokam-shop__grid--two'
                      : results.length === 1
                        ? 'nokam-shop__grid--one'
                        : ''
                  }`}
                >
                  {results.map((product) => (
                    <ShopProductCard
                      key={product.id}
                      product={product}
                      headingLevel="h3"
                      onSelectProduct={handleSelectProductFromSearch}
                      onAddToBag={onAddToBag}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="nokam-search__empty" role="status" aria-live="polite">
                <Coffee
                  size={28}
                  strokeWidth={1.35}
                  className="nokam-search__empty-icon"
                  aria-hidden="true"
                />
                <h2 className="nokam-search__empty-title">
                  No coffees matched “{trimmedQuery}”.
                </h2>
                <p className="nokam-search__empty-copy">
                  Try searching by roast name, category (Espresso, Filter,
                  Specialty), origin (Ethiopia, Colombia, Kenya), or tasting
                  note.
                </p>
                <div className="nokam-search__empty-actions">
                  <button
                    type="button"
                    className="nokam-btn nokam-btn--primary"
                    onClick={handleClearQuery}
                  >
                    Clear Search
                  </button>
                  <button
                    type="button"
                    className="nokam-btn nokam-btn--secondary"
                    onClick={handleExploreAllFromSearch}
                  >
                    Browse All Coffee
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
