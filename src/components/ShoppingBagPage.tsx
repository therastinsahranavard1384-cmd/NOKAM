import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Coffee,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import {
  formatPrice,
  getBagItemKey,
  type BagItem,
  type CoffeeWeightLabel,
  type ShopProduct,
} from '../data/shopCoffees';

/** مشخصات ورودی صفحه اختصاصی سبد خرید */
interface ShoppingBagPageProps {
  items: readonly BagItem[];
  onUpdateQuantity: (
    productId: string,
    weightLabel: CoffeeWeightLabel,
    nextQuantity: number
  ) => void;
  onRemoveItem: (productId: string, weightLabel: CoffeeWeightLabel) => void;
  onClearBag: () => void;
  onContinueShopping: () => void;
  onSelectProduct: (product: ShopProduct) => void;
}

/**
 * صفحه اختصاصی سبد خرید NOKAM Coffee Roasters با چیدمان ادیتوریال:
 * نمایش اقلام همراه وزن و قیمت واحد، تغییر تعداد، حذف محصول، محاسبه آنی جمع کل
 * و حالت سبد خالی با دکمه بازگشت به فروشگاه.
 */
export function ShoppingBagPage({
  items,
  onUpdateQuantity,
  onRemoveItem,
  onClearBag,
  onContinueShopping,
  onSelectProduct,
}: ShoppingBagPageProps) {
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});
  const [checkoutNoticeVisible, setCheckoutNoticeVisible] = useState(false);

  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce(
    (sum, item) => sum + item.weightOption.price * item.quantity,
    0
  );

  // پنهان کردن پیام پیش‌نمایش تسویه هنگام تغییر یا خالی شدن سبد
  useEffect(() => {
    if (items.length === 0) {
      setCheckoutNoticeVisible(false);
    }
  }, [items.length]);

  return (
    <section
      id="shopping-bag"
      className="nokam-bag-page"
      aria-labelledby="nokam-bag-heading"
    >
      <div className="nokam-container">
        {/* بردکرامب ظریف برای بازگشت سریع به فروشگاه */}
        <div className="nokam-pdp__topbar">
          <nav className="nokam-pdp__breadcrumb" aria-label="Breadcrumb">
            <ol className="nokam-pdp__breadcrumb-list">
              <li className="nokam-pdp__breadcrumb-item">
                <a
                  href="#shop"
                  className="nokam-pdp__breadcrumb-link"
                  onClick={(event) => {
                    event.preventDefault();
                    onContinueShopping();
                  }}
                >
                  Shop
                </a>
              </li>
              <li className="nokam-pdp__breadcrumb-sep" aria-hidden="true">
                /
              </li>
              <li className="nokam-pdp__breadcrumb-item">
                <span
                  className="nokam-pdp__breadcrumb-current"
                  aria-current="page"
                >
                  Shopping Bag
                </span>
              </li>
            </ol>
          </nav>
        </div>

        {/* سرصفحه صفحه سبد خرید */}
        <header className="nokam-bag-page__header">
          <p className="nokam-bag-page__eyebrow">YOUR SELECTION</p>
          <div className="nokam-bag-page__title-row">
            <h1 id="nokam-bag-heading" className="nokam-bag-page__heading">
              Shopping Bag
            </h1>
            {totalCount > 0 && (
              <span className="nokam-bag-page__count" aria-live="polite">
                {totalCount} {totalCount === 1 ? 'item' : 'items'}
              </span>
            )}
          </div>
        </header>

        {/* حالت سبد خرید خالی یا نمایش اقلام و خلاصه سفارش */}
        {items.length === 0 ? (
          <div className="nokam-bag-empty">
            <ShoppingBag
              size={30}
              strokeWidth={1.35}
              className="nokam-bag-empty__icon"
              aria-hidden="true"
            />
            <h2 className="nokam-bag-empty__title">Your bag is empty.</h2>
            <p className="nokam-bag-empty__copy">
              Explore our current small-batch filter, espresso, and specialty
              coffees roasted for clarity and balance.
            </p>
            <a
              href="#shop"
              className="nokam-btn nokam-btn--primary"
              onClick={(event) => {
                event.preventDefault();
                onContinueShopping();
              }}
            >
              Continue Shopping
            </a>
          </div>
        ) : (
          <div className="nokam-bag-page__layout">
            {/* ستون چپ: فهرست محصولات سبد خرید */}
            <div className="nokam-bag-page__items-col">
              <div className="nokam-bag-page__table-head" aria-hidden="true">
                <span>Product</span>
                <span>Quantity</span>
                <span>Total</span>
              </div>

              <ul className="nokam-bag-page__list">
                {items.map(({ product, weightOption, quantity }) => {
                  const itemKey = getBagItemKey(product.id, weightOption.label);
                  const hasImgError = Boolean(imageErrors[itemKey]);
                  const lineTotal = weightOption.price * quantity;

                  return (
                    <li key={itemKey} className="nokam-bag-row">
                      <div className="nokam-bag-row__product">
                        <a
                          href={`#shop/${product.slug}`}
                          className="nokam-bag-row__thumb-btn"
                          aria-label={`View details for ${product.name}`}
                          onClick={(event) => {
                            event.preventDefault();
                            onSelectProduct(product);
                          }}
                        >
                          {!hasImgError ? (
                            <img
                              src={product.imageSrc}
                              alt={product.imageAlt}
                              width={180}
                              height={240}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              className="nokam-bag-row__thumb"
                              onError={() =>
                                setImageErrors((prev) => ({
                                  ...prev,
                                  [itemKey]: true,
                                }))
                              }
                            />
                          ) : (
                            <div
                              className="nokam-coffee-card__fallback"
                              role="img"
                              aria-label={`${product.name} packaging placeholder`}
                            >
                              <Coffee
                                size={20}
                                strokeWidth={1.4}
                                aria-hidden="true"
                              />
                            </div>
                          )}
                        </a>

                        <div className="nokam-bag-row__info">
                          <p className="nokam-bag-row__kicker">
                            {product.roastLevel} · {product.primaryCategory}
                          </p>
                          <h2 className="nokam-bag-row__title">
                            <a
                              href={`#shop/${product.slug}`}
                              className="nokam-bag-row__title-btn"
                              onClick={(event) => {
                                event.preventDefault();
                                onSelectProduct(product);
                              }}
                            >
                              {product.name}
                            </a>
                          </h2>
                          <p className="nokam-bag-row__details">
                            <span>{weightOption.fullLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span className="nokam-bag-row__unit-price">
                              {formatPrice(weightOption.price)} each
                            </span>
                          </p>

                          <button
                            type="button"
                            className="nokam-bag-row__remove"
                            aria-label={`Remove ${product.name} (${weightOption.label}) from bag`}
                            onClick={() =>
                              onRemoveItem(product.id, weightOption.label)
                            }
                          >
                            <Trash2
                              size={14}
                              strokeWidth={1.6}
                              aria-hidden="true"
                            />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>

                      <div className="nokam-bag-row__qty">
                        <div
                          className="nokam-qty-stepper nokam-qty-stepper--compact"
                          role="group"
                          aria-label={`Quantity for ${product.name} (${weightOption.label})`}
                        >
                          <button
                            type="button"
                            className="nokam-qty-stepper__btn"
                            aria-label={`Decrease quantity for ${product.name} (${weightOption.label})`}
                            disabled={quantity <= 1}
                            onClick={() =>
                              onUpdateQuantity(
                                product.id,
                                weightOption.label,
                                quantity - 1
                              )
                            }
                          >
                            <Minus
                              size={14}
                              strokeWidth={1.7}
                              aria-hidden="true"
                            />
                          </button>
                          <span
                            className="nokam-qty-stepper__value"
                            aria-live="polite"
                          >
                            {quantity}
                          </span>
                          <button
                            type="button"
                            className="nokam-qty-stepper__btn"
                            aria-label={`Increase quantity for ${product.name} (${weightOption.label})`}
                            disabled={quantity >= 20}
                            onClick={() =>
                              onUpdateQuantity(
                                product.id,
                                weightOption.label,
                                Math.min(20, quantity + 1)
                              )
                            }
                          >
                            <Plus
                              size={14}
                              strokeWidth={1.7}
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      </div>

                      <div className="nokam-bag-row__total-wrap">
                        <span className="nokam-bag-row__total-label">
                          Item Total
                        </span>
                        <span className="nokam-bag-row__total">
                          {formatPrice(lineTotal)}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="nokam-bag-page__list-footer">
                <a
                  href="#shop"
                  className="nokam-bag-page__continue-link"
                  onClick={(event) => {
                    event.preventDefault();
                    onContinueShopping();
                  }}
                >
                  <ArrowLeft size={15} strokeWidth={1.6} aria-hidden="true" />
                  <span>Continue Shopping</span>
                </a>

                <button
                  type="button"
                  className="nokam-bag-page__clear-link"
                  onClick={onClearBag}
                >
                  Clear Bag
                </button>
              </div>
            </div>

            {/* ستون راست: خلاصه سفارش و جمع کل */}
            <aside
              className="nokam-bag-summary"
              aria-label="Order summary"
            >
              <h2 className="nokam-bag-summary__heading">Order Summary</h2>

              <dl className="nokam-bag-summary__rows">
                <div className="nokam-bag-summary__row">
                  <dt className="nokam-bag-summary__label">
                    Subtotal ({totalCount} {totalCount === 1 ? 'bag' : 'bags'})
                  </dt>
                  <dd className="nokam-bag-summary__value">
                    {formatPrice(subtotal)}
                  </dd>
                </div>
                <div className="nokam-bag-summary__row">
                  <dt className="nokam-bag-summary__label">Shipping</dt>
                  <dd className="nokam-bag-summary__muted">
                    Calculated at checkout
                  </dd>
                </div>
              </dl>

              <div className="nokam-bag-summary__total-row">
                <span className="nokam-bag-summary__total-label">
                  Estimated Total
                </span>
                <span className="nokam-bag-summary__total-value">
                  {formatPrice(subtotal)}
                </span>
              </div>

              <p className="nokam-bag-summary__note">
                Roasted fresh in small batches. Taxes and shipping are confirmed
                prior to payment.
              </p>

              {checkoutNoticeVisible && (
                <div
                  className="nokam-bag-drawer__checkout-note"
                  role="status"
                  aria-live="polite"
                >
                  <Coffee size={16} strokeWidth={1.6} aria-hidden="true" />
                  <p>
                    Storefront preview — payment processing is not connected yet.
                    Your selection ({totalCount}{' '}
                    {totalCount === 1 ? 'bag' : 'bags'}, {formatPrice(subtotal)})
                    remains saved in your bag.
                  </p>
                </div>
              )}

              <div className="nokam-bag-summary__actions">
                <button
                  type="button"
                  className="nokam-btn nokam-btn--primary nokam-bag-summary__checkout"
                  onClick={() => setCheckoutNoticeVisible(true)}
                >
                  Continue to Checkout
                </button>
                <a
                  href="#shop"
                  className="nokam-btn nokam-btn--secondary nokam-bag-summary__continue"
                  onClick={(event) => {
                    event.preventDefault();
                    onContinueShopping();
                  }}
                >
                  Continue Shopping
                </a>
              </div>
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}
