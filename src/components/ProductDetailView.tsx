import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Coffee, Minus, Plus } from 'lucide-react';
import {
  formatPrice,
  getRelatedShopProducts,
  type CoffeeWeightLabel,
  type CoffeeWeightOption,
  type ShopCategory,
  type ShopProduct,
} from '../data/shopCoffees';

/** مشخصات ورودی صفحه اختصاصی جزئیات محصول */
interface ProductDetailViewProps {
  product: ShopProduct;
  bagItemCount: number;
  onBackToShop: (category?: ShopCategory) => void;
  onSelectProduct: (product: ShopProduct) => void;
  onAddToBag: (
    product: ShopProduct,
    quantity: number,
    weightOption: CoffeeWeightOption
  ) => void;
  onOpenBag: () => void;
}

/**
 * صفحه اختصاصی جزئیات هر قهوه NOKAM شامل ناوبری بردکرامب، چیدمان دو ستونه دسکتاپ،
 * مشخصات خاستگاه و فرآوری، انتخاب وزن (250g / 1kg)، انتخاب تعداد، افزودن به سبد خرید و محصولات مرتبط.
 */
export function ProductDetailView({
  product,
  bagItemCount,
  onBackToShop,
  onSelectProduct,
  onAddToBag,
  onOpenBag,
}: ProductDetailViewProps) {
  const [imageError, setImageError] = useState(false);
  const [relatedImageErrors, setRelatedImageErrors] = useState<
    Record<string, boolean>
  >({});
  const [selectedWeightLabel, setSelectedWeightLabel] =
    useState<CoffeeWeightLabel>(product.weightOptions[0].label);
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);
  const feedbackTimerRef = useRef<number | null>(null);

  // بازنشانی وضعیت تصویر، وزن پیش‌فرض و تعداد هنگام تغییر محصول
  useEffect(() => {
    setImageError(false);
    setRelatedImageErrors({});
    setSelectedWeightLabel(product.weightOptions[0].label);
    setQuantity(1);
    setJustAdded(false);
  }, [product]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const selectedWeight = useMemo(
    () =>
      product.weightOptions.find(
        (option) => option.label === selectedWeightLabel
      ) ?? product.weightOptions[0],
    [product.weightOptions, selectedWeightLabel]
  );

  const relatedProducts = useMemo(
    () => getRelatedShopProducts(product, 3),
    [product]
  );

  const handleAdd = () => {
    onAddToBag(product, quantity, selectedWeight);
    setJustAdded(true);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setJustAdded(false);
    }, 1800);
  };

  return (
    <section
      className="nokam-pdp"
      aria-labelledby="nokam-pdp-title"
    >
      <div className="nokam-container">
        {/* ناوبری بردکرامب ظریف برای بازگشت به فروشگاه یا دسته‌بندی مرتبط */}
        <div className="nokam-pdp__topbar">
          <nav className="nokam-pdp__breadcrumb" aria-label="Breadcrumb">
            <ol className="nokam-pdp__breadcrumb-list">
              <li className="nokam-pdp__breadcrumb-item">
                <a
                  href="#shop"
                  className="nokam-pdp__breadcrumb-link"
                  onClick={(event) => {
                    event.preventDefault();
                    onBackToShop('All Coffee');
                  }}
                >
                  Shop
                </a>
              </li>
              <li
                className="nokam-pdp__breadcrumb-sep"
                aria-hidden="true"
              >
                /
              </li>
              <li className="nokam-pdp__breadcrumb-item">
                <a
                  href="#shop"
                  className="nokam-pdp__breadcrumb-link"
                  onClick={(event) => {
                    event.preventDefault();
                    onBackToShop(product.primaryCategory);
                  }}
                >
                  {product.primaryCategory}
                </a>
              </li>
              <li
                className="nokam-pdp__breadcrumb-sep"
                aria-hidden="true"
              >
                /
              </li>
              <li className="nokam-pdp__breadcrumb-item">
                <span
                  className="nokam-pdp__breadcrumb-current"
                  aria-current="page"
                >
                  {product.name}
                </span>
              </li>
            </ol>
          </nav>
        </div>

        <div className="nokam-pdp__layout">
          {/* ستون چپ: تصویر بزرگ ۳:۴ محصول */}
          <div className="nokam-pdp__media">
            {!imageError ? (
              <img
                src={product.imageSrc}
                alt={product.imageAlt}
                width={896}
                height={1200}
                decoding="async"
                referrerPolicy="no-referrer"
                className="nokam-pdp__image"
                onError={() => setImageError(true)}
              />
            ) : (
              <div
                className="nokam-coffee-card__fallback"
                role="img"
                aria-label={`${product.name} packaging placeholder`}
              >
                <Coffee size={28} strokeWidth={1.4} aria-hidden="true" />
                <span className="nokam-coffee-card__fallback-title">
                  {product.name}
                </span>
              </div>
            )}
          </div>

          {/* ستون راست: اطلاعات کامل محصول، انتخاب وزن و ماژول خرید */}
          <div className="nokam-pdp__info">
            <p className="nokam-pdp__eyebrow">
              <span>{product.roastLevel}</span>
              <span aria-hidden="true">·</span>
              <span>{product.primaryCategory}</span>
            </p>

            <h1 id="nokam-pdp-title" className="nokam-pdp__title">
              {product.name}
            </h1>

            <div className="nokam-pdp__price-row">
              <span className="nokam-pdp__price">
                {formatPrice(selectedWeight.price)}
              </span>
              <span className="nokam-pdp__weight">
                {selectedWeight.fullLabel}
              </span>
            </div>

            <p className="nokam-pdp__description">{product.fullDescription}</p>

            {/* مشخصات خاستگاه، برشته‌کاری، فرآوری و نت‌های طعمی */}
            <dl className="nokam-pdp__specs">
              <div className="nokam-pdp__spec-row">
                <dt className="nokam-pdp__spec-label">Origin</dt>
                <dd className="nokam-pdp__spec-value">{product.origin}</dd>
              </div>
              <div className="nokam-pdp__spec-row">
                <dt className="nokam-pdp__spec-label">Roast Level</dt>
                <dd className="nokam-pdp__spec-value">{product.roastLevel}</dd>
              </div>
              <div className="nokam-pdp__spec-row">
                <dt className="nokam-pdp__spec-label">Processing</dt>
                <dd className="nokam-pdp__spec-value">
                  {product.processingMethod}
                </dd>
              </div>
              <div className="nokam-pdp__spec-row">
                <dt className="nokam-pdp__spec-label">Tasting Notes</dt>
                <dd className="nokam-pdp__spec-value">
                  {product.tastingNotes.join(' · ')}
                </dd>
              </div>
              <div className="nokam-pdp__spec-row">
                <dt className="nokam-pdp__spec-label">Recommended Brew</dt>
                <dd className="nokam-pdp__spec-value">
                  {product.brewRecommendation}
                </dd>
              </div>
            </dl>

            {/* انتخاب وزن بسته قهوه (250g و 1kg برای محصولات متناسب) */}
            <div className="nokam-pdp__weight-section">
              <div className="nokam-pdp__weight-header">
                <span
                  id="nokam-pdp-weight-label"
                  className="nokam-pdp__weight-label"
                >
                  Bag Weight
                </span>
                {product.weightOptions.length === 1 && (
                  <span className="nokam-pdp__weight-note">
                    Limited small-batch release
                  </span>
                )}
              </div>

              <div
                className="nokam-pdp__weight-options"
                role="group"
                aria-labelledby="nokam-pdp-weight-label"
              >
                {product.weightOptions.map((option) => {
                  const isSelected = option.label === selectedWeight.label;
                  return (
                    <button
                      key={option.label}
                      type="button"
                      className={`nokam-pdp__weight-btn ${
                        isSelected ? 'nokam-pdp__weight-btn--active' : ''
                      }`}
                      aria-pressed={isSelected}
                      onClick={() => setSelectedWeightLabel(option.label)}
                    >
                      <span className="nokam-pdp__weight-btn-size">
                        {option.label}
                      </span>
                      <span className="nokam-pdp__weight-btn-price">
                        {formatPrice(option.price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* کنترل تعداد و دکمه اصلی افزودن به سبد خرید */}
            <div className="nokam-pdp__purchase">
              <div
                className="nokam-qty-stepper"
                role="group"
                aria-label="Quantity"
              >
                <button
                  type="button"
                  className="nokam-qty-stepper__btn"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((prev) => Math.max(1, prev - 1))}
                  disabled={quantity <= 1}
                >
                  <Minus size={15} strokeWidth={1.7} aria-hidden="true" />
                </button>
                <span className="nokam-qty-stepper__value" aria-live="polite">
                  {quantity}
                </span>
                <button
                  type="button"
                  className="nokam-qty-stepper__btn"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((prev) => Math.min(20, prev + 1))}
                  disabled={quantity >= 20}
                >
                  <Plus size={15} strokeWidth={1.7} aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                className={`nokam-btn nokam-pdp__add ${
                  justAdded ? 'nokam-shop-card__add--added' : 'nokam-btn--primary'
                }`}
                onClick={handleAdd}
              >
                {justAdded ? (
                  <>
                    <Check size={16} strokeWidth={1.9} aria-hidden="true" />
                    <span>Added to Bag</span>
                  </>
                ) : (
                  <span>
                    Add to Bag — {formatPrice(selectedWeight.price * quantity)}
                  </span>
                )}
              </button>
            </div>

            {(justAdded || bagItemCount > 0) && (
              <div className="nokam-pdp__bag-hint" aria-live="polite">
                <span>
                  {bagItemCount}{' '}
                  {bagItemCount === 1 ? 'item' : 'items'} in your bag.
                </span>
                <a
                  href="#bag"
                  className="nokam-pdp__view-bag"
                  onClick={(event) => {
                    event.preventDefault();
                    onOpenBag();
                  }}
                >
                  View Bag
                </a>
              </div>
            )}
          </div>
        </div>

        {/* بخش محصولات مرتبط در پایین صفحه جزئیات */}
        <div className="nokam-pdp__related">
          <div className="nokam-pdp__related-header">
            <h2 className="nokam-pdp__related-heading">Related Coffees</h2>
            <a
              href="#shop"
              className="nokam-pdp__related-all"
              onClick={(event) => {
                event.preventDefault();
                onBackToShop('All Coffee');
              }}
            >
              View All Coffee
            </a>
          </div>

          <div className="nokam-pdp__related-grid">
            {relatedProducts.map((related) => {
              const hasRelatedImgError = Boolean(
                relatedImageErrors[related.id]
              );
              return (
                <a
                  key={related.id}
                  href={`#shop/${related.slug}`}
                  className="nokam-pdp__related-card"
                  onClick={(event) => {
                    event.preventDefault();
                    onSelectProduct(related);
                  }}
                >
                  <div className="nokam-pdp__related-media">
                    {!hasRelatedImgError ? (
                      <img
                        src={related.imageSrc}
                        alt={related.imageAlt}
                        width={600}
                        height={800}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="nokam-pdp__related-image"
                        onError={() =>
                          setRelatedImageErrors((prev) => ({
                            ...prev,
                            [related.id]: true,
                          }))
                        }
                      />
                    ) : (
                      <div
                        className="nokam-coffee-card__fallback"
                        role="img"
                        aria-label={`${related.name} packaging placeholder`}
                      >
                        <Coffee
                          size={22}
                          strokeWidth={1.4}
                          aria-hidden="true"
                        />
                        <span className="nokam-coffee-card__fallback-title">
                          {related.name}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="nokam-pdp__related-body">
                    <span className="nokam-pdp__related-meta">
                      {related.roastLevel} · {related.primaryCategory}
                    </span>
                    <span className="nokam-pdp__related-title">
                      {related.name}
                    </span>
                    <span className="nokam-pdp__related-price">
                      {formatPrice(related.price)}
                      <span className="nokam-pdp__related-weight">
                        {' '}
                        · {related.weightOptions[0].label}
                      </span>
                    </span>
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
