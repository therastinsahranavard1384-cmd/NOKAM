import { Suspense, lazy, useMemo, useState } from 'react';
import {
  SHOP_CATEGORIES,
  SHOP_HEADER_COPY,
  SHOP_PRODUCTS,
  SHOP_SORT_OPTIONS,
  type CoffeeWeightOption,
  type ShopCategory,
  type ShopProduct,
  type ShopSortOption,
} from '../data/shopCoffees';
import { RouteFallback } from './RouteFallback';
import { ShopProductCard } from './ShopProductCard';

const ProductDetailView = lazy(() =>
  import('./ProductDetailView').then((m) => ({ default: m.ProductDetailView }))
);

/** مشخصات ورودی صفحه فروشگاه */
interface ShopPageProps {
  selectedProductId: string | null;
  bagItemCount: number;
  onSelectProductId: (id: string | null) => void;
  onAddToBag: (
    product: ShopProduct,
    quantity?: number,
    weightOption?: CoffeeWeightOption
  ) => void;
  onOpenBag: () => void;
}

/**
 * صفحه کامل فروشگاه NOKAM Coffee Roasters شامل بخش معرفی، فیلتر دسته‌بندی،
 * مرتب‌سازی، شبکه محصولات ریسپانسیو و نمای اختصاصی جزئیات محصول.
 */
export function ShopPage({
  selectedProductId,
  bagItemCount,
  onSelectProductId,
  onAddToBag,
  onOpenBag,
}: ShopPageProps) {
  const [activeCategory, setActiveCategory] =
    useState<ShopCategory>('All Coffee');
  const [sortOption, setSortOption] = useState<ShopSortOption>('featured');

  const selectedProduct = useMemo(
    () =>
      selectedProductId
        ? SHOP_PRODUCTS.find((item) => item.id === selectedProductId) ?? null
        : null,
    [selectedProductId]
  );

  const visibleProducts = useMemo(() => {
    const filtered =
      activeCategory === 'All Coffee'
        ? [...SHOP_PRODUCTS]
        : SHOP_PRODUCTS.filter((product) =>
            product.categories.includes(activeCategory)
          );

    switch (sortOption) {
      case 'price-asc':
        return filtered.sort(
          (a, b) => a.price - b.price || a.featuredRank - b.featuredRank
        );
      case 'price-desc':
        return filtered.sort(
          (a, b) => b.price - a.price || a.featuredRank - b.featuredRank
        );
      case 'featured':
      default:
        return filtered.sort((a, b) => a.featuredRank - b.featuredRank);
    }
  }, [activeCategory, sortOption]);

  const scrollToTop = () => {
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  const handleOpenProduct = (product: ShopProduct) => {
    onSelectProductId(product.id);
    scrollToTop();
  };

  const handleBackToShop = (category?: ShopCategory) => {
    if (category) {
      setActiveCategory(category);
    }
    onSelectProductId(null);
    scrollToTop();
  };

  if (selectedProduct) {
    return (
      <Suspense fallback={<RouteFallback label="Loading coffee details" />}>
        <ProductDetailView
          product={selectedProduct}
          bagItemCount={bagItemCount}
          onBackToShop={handleBackToShop}
          onSelectProduct={handleOpenProduct}
          onAddToBag={(product, quantity, weightOption) =>
            onAddToBag(product, quantity, weightOption)
          }
          onOpenBag={onOpenBag}
        />
      </Suspense>
    );
  }

  return (
    <section
      id="shop"
      className="nokam-shop"
      aria-labelledby="nokam-shop-heading"
    >
      <div className="nokam-container">
        {/* سرصفحه ادیتوریال صفحه فروشگاه */}
        <header className="nokam-shop__header">
          <p className="nokam-shop__eyebrow">{SHOP_HEADER_COPY.eyebrow}</p>
          <h1 id="nokam-shop-heading" className="nokam-shop__heading">
            {SHOP_HEADER_COPY.heading}
          </h1>
          <p className="nokam-shop__supporting">
            {SHOP_HEADER_COPY.supportingText}
          </p>
        </header>

        {/* نوار فیلتر دسته‌بندی و مرتب‌سازی */}
        <div className="nokam-shop__controls">
          <div
            className="nokam-shop__filters"
            role="group"
            aria-label="Filter coffee by category"
          >
            {SHOP_CATEGORIES.map((category) => {
              const isSelected = activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  className={`nokam-shop__filter-btn ${
                    isSelected ? 'nokam-shop__filter-btn--active' : ''
                  }`}
                  aria-pressed={isSelected}
                  onClick={() => setActiveCategory(category)}
                >
                  {category}
                </button>
              );
            })}
          </div>

          <div className="nokam-shop__meta-bar">
            <span className="nokam-shop__count" aria-live="polite">
              {visibleProducts.length}{' '}
              {visibleProducts.length === 1 ? 'coffee' : 'coffees'}
            </span>

            <div className="nokam-shop__sort">
              <label htmlFor="nokam-shop-sort" className="nokam-shop__sort-label">
                Sort
              </label>
              <select
                id="nokam-shop-sort"
                className="nokam-shop__sort-select"
                value={sortOption}
                onChange={(e) =>
                  setSortOption(e.target.value as ShopSortOption)
                }
              >
                {SHOP_SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* شبکه محصولات فروشگاه */}
        {visibleProducts.length > 0 ? (
          <div
            className={`nokam-shop__grid ${
              visibleProducts.length === 2
                ? 'nokam-shop__grid--two'
                : visibleProducts.length === 1
                  ? 'nokam-shop__grid--one'
                  : ''
            }`}
          >
            {visibleProducts.map((product) => (
              <ShopProductCard
                key={product.id}
                product={product}
                onSelectProduct={handleOpenProduct}
                onAddToBag={(item) =>
                  onAddToBag(item, 1, item.weightOptions[0])
                }
              />
            ))}
          </div>
        ) : (
          <div className="nokam-shop__empty">
            <p className="nokam-shop__empty-text">
              No coffees matched this category filter.
            </p>
            <button
              type="button"
              className="nokam-btn nokam-btn--secondary"
              onClick={() => {
                setActiveCategory('All Coffee');
                setSortOption('featured');
              }}
            >
              Show All Coffee
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
