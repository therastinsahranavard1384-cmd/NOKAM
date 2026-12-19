import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Coffee,
  Info,
  Minus,
  Plus,
  RefreshCw,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import {
  formatPrice,
  getBagItemKey,
  type BagItem,
  type CoffeeWeightLabel,
  type ShopProduct,
} from '../data/shopCoffees';
import {
  ESTIMATED_FREE_SHIPPING_THRESHOLD,
  estimateShippingCost,
} from '../lib/orderApi';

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
  onProceedToCheckout: () => void;
  onOpenAccount: () => void;
}

/**
 * صفحه اختصاصی سبد خرید NOKAM Coffee Roasters با چیدمان ادیتوریال:
 * همگام با سبد مهمان (localStorage) و سبد پایدار کاربران لاگین‌شده (Supabase cart_items).
 */
export function ShoppingBagPage({
  items,
  onUpdateQuantity,
  onRemoveItem,
  onClearBag,
  onContinueShopping,
  onSelectProduct,
  onProceedToCheckout,
  onOpenAccount,
}: ShoppingBagPageProps) {
  const { user } = useAuth();
  const {
    isCartLoading,
    isSyncing,
    cartError,
    cartNotice,
    clearCartNotice,
    refreshCart,
  } = useCart();

  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});
  const [guestPromptVisible, setGuestPromptVisible] = useState(false);

  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce(
    (sum, item) => sum + item.weightOption.price * item.quantity,
    0
  );
  const estimatedShipping = estimateShippingCost(subtotal);
  const estimatedTotal = subtotal + estimatedShipping;

  useEffect(() => {
    if (items.length === 0 || user) {
      setGuestPromptVisible(false);
    }
  }, [items.length, user]);

  const handleCheckoutClick = () => {
    if (!user) {
      setGuestPromptVisible(true);
      return;
    }
    onProceedToCheckout();
  };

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
          <p className="nokam-bag-page__eyebrow">
            {user ? 'SYNCED WITH YOUR ACCOUNT' : 'YOUR SELECTION'}
          </p>
          <div className="nokam-bag-page__title-row">
            <h1 id="nokam-bag-heading" className="nokam-bag-page__heading">
              Shopping Bag
            </h1>
            {totalCount > 0 && (
              <span className="nokam-bag-page__count" aria-live="polite">
                {totalCount} {totalCount === 1 ? 'item' : 'items'}
                {isSyncing ? ' · Saving...' : ''}
              </span>
            )}
          </div>
        </header>

        {cartNotice && (
          <div
            className="nokam-account__inline-status nokam-bag-page__status"
            role="status"
            aria-live="polite"
          >
            <Info size={16} strokeWidth={1.6} aria-hidden="true" />
            <span>{cartNotice}</span>
            <button
              type="button"
              className="nokam-account__text-action nokam-bag-page__dismiss"
              onClick={clearCartNotice}
            >
              Dismiss
            </button>
          </div>
        )}

        {cartError && (
          <div
            className="nokam-account__form-error nokam-bag-page__status"
            role="alert"
          >
            <AlertCircle
              size={16}
              strokeWidth={1.6}
              aria-hidden="true"
              className="nokam-account__inline-icon"
            />
            <span>{cartError}</span>
            <button
              type="button"
              className="nokam-account__text-action nokam-bag-page__dismiss"
              onClick={() => void refreshCart()}
            >
              <RefreshCw size={13} strokeWidth={1.7} aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* وضعیت بارگذاری اولیه سبد حساب کاربری */}
        {isCartLoading && items.length === 0 ? (
          <div className="nokam-bag-empty" role="status" aria-live="polite">
            <ShoppingBag
              size={30}
              strokeWidth={1.35}
              className="nokam-bag-empty__icon"
              aria-hidden="true"
            />
            <h2 className="nokam-bag-empty__title">Loading your bag...</h2>
            <p className="nokam-bag-empty__copy">
              Syncing your selected roasts with your NOKAM account.
            </p>
          </div>
        ) : items.length === 0 ? (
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
                  const lowStock =
                    typeof weightOption.stock === 'number' &&
                    weightOption.stock <= 5;
                  const outOfStock =
                    typeof weightOption.stock === 'number' &&
                    weightOption.stock <= 0;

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

                          {outOfStock ? (
                            <p className="nokam-account__error">
                              Currently out of stock. Remove to proceed.
                            </p>
                          ) : lowStock ? (
                            <p className="nokam-bag-row__stock-note">
                              Only {weightOption.stock} left in stock
                            </p>
                          ) : null}

                          <button
                            type="button"
                            className="nokam-bag-row__remove"
                            disabled={isSyncing}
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
                            disabled={quantity <= 1 || isSyncing}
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
                            disabled={quantity >= 20 || isSyncing}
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
                  disabled={isSyncing}
                  onClick={onClearBag}
                >
                  Clear Bag
                </button>
              </div>
            </div>

            {/* ستون راست: خلاصه سفارش و انتقال به Checkout */}
            <aside className="nokam-bag-summary" aria-label="Order summary">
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
                  <dt className="nokam-bag-summary__label">
                    Estimated Shipping
                  </dt>
                  <dd className="nokam-bag-summary__value">
                    {estimatedShipping === 0
                      ? 'Free'
                      : formatPrice(estimatedShipping)}
                  </dd>
                </div>
              </dl>

              <div className="nokam-bag-summary__total-row">
                <span className="nokam-bag-summary__total-label">
                  Estimated Total
                </span>
                <span className="nokam-bag-summary__total-value">
                  {formatPrice(estimatedTotal)}
                </span>
              </div>

              <p className="nokam-bag-summary__note">
                Free standard shipping on orders of{' '}
                {formatPrice(ESTIMATED_FREE_SHIPPING_THRESHOLD)} or more. Final
                totals and stock are verified on the server when you place your
                order.
              </p>

              {guestPromptVisible && !user && (
                <div
                  className="nokam-bag-drawer__checkout-note"
                  role="status"
                  aria-live="polite"
                >
                  <Info size={16} strokeWidth={1.6} aria-hidden="true" />
                  <p>
                    Please sign in or create an account to complete checkout.
                    Your current bag items will automatically merge into your
                    account.
                  </p>
                </div>
              )}

              <div className="nokam-bag-summary__actions">
                <button
                  type="button"
                  className="nokam-btn nokam-btn--primary nokam-bag-summary__checkout"
                  disabled={isSyncing}
                  onClick={handleCheckoutClick}
                >
                  {user ? 'Continue to Checkout' : 'Continue to Checkout'}
                </button>

                {guestPromptVisible && !user && (
                  <button
                    type="button"
                    className="nokam-btn nokam-btn--secondary nokam-bag-summary__continue"
                    onClick={onOpenAccount}
                  >
                    Sign In or Create Account
                  </button>
                )}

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
