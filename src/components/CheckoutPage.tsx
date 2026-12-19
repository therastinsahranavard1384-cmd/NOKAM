import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Coffee,
  Info,
  ShoppingBag,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatPrice, getBagItemKey } from '../data/shopCoffees';
import {
  buildOrderPayloadSignature,
  ESTIMATED_FREE_SHIPPING_THRESHOLD,
  estimateShippingCost,
  formatOrderDate,
  formatOrderStatusLabel,
  generateIdempotencyKey,
  placeOrder,
  validateShippingForm,
  type PlaceOrderItemInput,
  type PlaceOrderResult,
  type ShippingFieldErrors,
  type ShippingFormValues,
} from '../lib/orderApi';

interface CheckoutPageProps {
  onBackToBag: () => void;
  onContinueShopping: () => void;
  onOpenAccount: () => void;
}

/**
 * صفحه Checkout اختصاصی NOKAM Coffee Roasters:
 * شامل فرم تک‌آدرس ارسال، اعتبارسنجی دقیق منطبق با دیتابیس،
 * چرخه عمر ایمن idempotency_key و ثبت سفارش اتمی از طریق RPC سمت سرور (place_order).
 * پردازش پرداخت خارج از محدوده این فاز است و سفارش در وضعیت pending_payment ثبت می‌شود.
 */
export function CheckoutPage({
  onBackToBag,
  onContinueShopping,
  onOpenAccount,
}: CheckoutPageProps) {
  const {
    user,
    profile,
    isConfigured,
    isInitializing: isAuthInitializing,
  } = useAuth();
  const { items, subtotal, itemCount, isCartLoading, refreshCart } = useCart();

  const [shipping, setShipping] = useState<ShippingFormValues>({
    fullName: '',
    phone: '',
    province: '',
    city: '',
    postalCode: '',
    address: '',
    notes: '',
  });
  const [errors, setErrors] = useState<ShippingFieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<PlaceOrderResult | null>(
    null
  );
  const didPrefillRef = useRef(false);
  const idempotencyRef = useRef<{ signature: string; key: string } | null>(
    null
  );

  // پر کردن اولیه نام و شماره تماس از پروفایل کاربر (فقط یک‌بار)
  useEffect(() => {
    if (!profile || didPrefillRef.current) {
      return;
    }
    didPrefillRef.current = true;
    setShipping((prev) => ({
      ...prev,
      fullName: prev.fullName || profile.fullName,
      phone: prev.phone || profile.phone || '',
    }));
  }, [profile]);

  const estimatedShipping = estimateShippingCost(subtotal);
  const estimatedTotal = subtotal + estimatedShipping;

  const missingVariantCount = items.filter(
    (item) => !item.weightOption.variantId
  ).length;

  const updateField = <K extends keyof ShippingFormValues>(
    field: K,
    value: ShippingFormValues[K]
  ) => {
    setShipping((prev) => ({ ...prev, [field]: value }));
    if (errors[field] || errors.form) {
      setErrors((prev) => ({
        ...prev,
        [field]: undefined,
        form: undefined,
      }));
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting || !user || items.length === 0) {
      return;
    }

    const clientErrors = validateShippingForm(shipping);
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    const rpcItems: PlaceOrderItemInput[] = [];
    for (const item of items) {
      if (!item.weightOption.variantId) {
        setErrors({
          form: 'Some items in your bag could not be matched to live inventory. Please refresh your bag and try again.',
        });
        return;
      }
      rpcItems.push({
        variant_id: item.weightOption.variantId,
        quantity: item.quantity,
      });
    }

    // چرخه عمر ایمن idempotency_key:
    // در تلاش مجدد با Payload یکسان همان کلید حفظ می‌شود؛ با هر تغییری کلید جدید ساخته می‌شود.
    const signature = buildOrderPayloadSignature(rpcItems, shipping);
    if (
      !idempotencyRef.current ||
      idempotencyRef.current.signature !== signature
    ) {
      idempotencyRef.current = {
        signature,
        key: generateIdempotencyKey(),
      };
    }

    setIsSubmitting(true);
    setErrors({});
    try {
      const result = await placeOrder({
        items: rpcItems,
        shipping,
        idempotencyKey: idempotencyRef.current.key,
        notes: shipping.notes,
      });

      if (!result.ok) {
        if (result.isIdempotencyMismatch) {
          idempotencyRef.current = null;
        }
        setErrors({ form: result.error });
        return;
      }

      idempotencyRef.current = null;
      setConfirmedOrder(result.order);
      // بازخوانی سبد و موجودی زنده از دیتابیس (place_order اقلام سفارش‌شده را پاک می‌کند)
      await refreshCart();
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderBreadcrumb = () => (
    <div className="nokam-pdp__topbar">
      <nav className="nokam-pdp__breadcrumb" aria-label="Breadcrumb">
        <ol className="nokam-pdp__breadcrumb-list">
          <li className="nokam-pdp__breadcrumb-item">
            <a
              href="#bag"
              className="nokam-pdp__breadcrumb-link"
              onClick={(event) => {
                event.preventDefault();
                onBackToBag();
              }}
            >
              Shopping Bag
            </a>
          </li>
          <li className="nokam-pdp__breadcrumb-sep" aria-hidden="true">
            /
          </li>
          <li className="nokam-pdp__breadcrumb-item">
            <span className="nokam-pdp__breadcrumb-current" aria-current="page">
              Checkout
            </span>
          </li>
        </ol>
      </nav>
    </div>
  );

  return (
    <section
      id="checkout-page"
      className="nokam-bag-page"
      aria-labelledby="nokam-checkout-heading"
    >
      <div className="nokam-container">
        {renderBreadcrumb()}

        <header className="nokam-bag-page__header">
          <p className="nokam-bag-page__eyebrow">ORDER SUBMISSION</p>
          <h1 id="nokam-checkout-heading" className="nokam-bag-page__heading">
            Checkout
          </h1>
        </header>

        {!isConfigured ? (
          <div className="nokam-bag-empty" role="alert">
            <AlertCircle
              size={30}
              strokeWidth={1.35}
              className="nokam-bag-empty__icon"
              aria-hidden="true"
            />
            <h2 className="nokam-bag-empty__title">
              Checkout is currently unavailable.
            </h2>
            <p className="nokam-bag-empty__copy">
              Supabase environment variables are not configured in this preview.
            </p>
            <button
              type="button"
              className="nokam-btn nokam-btn--secondary"
              onClick={onBackToBag}
            >
              Back to Shopping Bag
            </button>
          </div>
        ) : isAuthInitializing || (user && isCartLoading && !confirmedOrder) ? (
          <div className="nokam-bag-empty" role="status" aria-live="polite">
            <ShoppingBag
              size={30}
              strokeWidth={1.35}
              className="nokam-bag-empty__icon"
              aria-hidden="true"
            />
            <h2 className="nokam-bag-empty__title">Preparing checkout...</h2>
            <p className="nokam-bag-empty__copy">
              Verifying your account session and live coffee availability.
            </p>
          </div>
        ) : confirmedOrder ? (
          <div
            className="nokam-account__panel nokam-checkout__confirmation"
            role="status"
            aria-live="polite"
          >
            <div className="nokam-checkout__confirm-head">
              <Check size={22} strokeWidth={1.8} aria-hidden="true" />
              <p className="nokam-account__panel-kicker">
                {confirmedOrder.deduplicated
                  ? 'ORDER RETRIEVED'
                  : 'ORDER RECEIVED'}
              </p>
            </div>
            <h2 className="nokam-account__panel-title">
              Order {confirmedOrder.orderNumber}
            </h2>
            <p className="nokam-account__supporting">
              Your order has been created and stock has been reserved. Payment
              processing is not active yet, so your order remains in{' '}
              <strong>{formatOrderStatusLabel(confirmedOrder.status)}</strong>{' '}
              status.
            </p>

            <dl className="nokam-account__dl nokam-checkout__receipt-dl">
              <div className="nokam-account__dl-row">
                <dt className="nokam-account__dl-label">Order Number</dt>
                <dd className="nokam-account__dl-value">
                  {confirmedOrder.orderNumber}
                </dd>
              </div>
              <div className="nokam-account__dl-row">
                <dt className="nokam-account__dl-label">Status</dt>
                <dd className="nokam-account__dl-value">
                  <span className="nokam-order-status">
                    {formatOrderStatusLabel(confirmedOrder.status)}
                  </span>
                </dd>
              </div>
              <div className="nokam-account__dl-row">
                <dt className="nokam-account__dl-label">Placed On</dt>
                <dd className="nokam-account__dl-value">
                  {formatOrderDate(confirmedOrder.createdAt)}
                </dd>
              </div>
              <div className="nokam-account__dl-row">
                <dt className="nokam-account__dl-label">Subtotal</dt>
                <dd className="nokam-account__dl-value">
                  {formatPrice(confirmedOrder.subtotal)}
                </dd>
              </div>
              <div className="nokam-account__dl-row">
                <dt className="nokam-account__dl-label">Shipping</dt>
                <dd className="nokam-account__dl-value">
                  {confirmedOrder.shippingCost === 0
                    ? 'Free'
                    : formatPrice(confirmedOrder.shippingCost)}
                </dd>
              </div>
              <div className="nokam-account__dl-row">
                <dt className="nokam-account__dl-label">Verified Total</dt>
                <dd className="nokam-account__dl-value nokam-checkout__receipt-total">
                  {formatPrice(confirmedOrder.total)}
                </dd>
              </div>
            </dl>

            <div className="nokam-account__edit-actions nokam-checkout__confirm-actions">
              <button
                type="button"
                className="nokam-btn nokam-btn--primary"
                onClick={onOpenAccount}
              >
                View Order History
              </button>
              <button
                type="button"
                className="nokam-btn nokam-btn--secondary"
                onClick={onContinueShopping}
              >
                Continue Shopping
              </button>
            </div>
          </div>
        ) : !user ? (
          <div className="nokam-bag-empty">
            <Info
              size={30}
              strokeWidth={1.35}
              className="nokam-bag-empty__icon"
              aria-hidden="true"
            />
            <h2 className="nokam-bag-empty__title">
              Sign in to complete your order.
            </h2>
            <p className="nokam-bag-empty__copy">
              Orders are securely tied to your NOKAM member account. Your
              current bag stays saved and will automatically merge when you sign
              in.
            </p>
            <div className="nokam-account__edit-actions">
              <button
                type="button"
                className="nokam-btn nokam-btn--primary"
                onClick={onOpenAccount}
              >
                Sign In or Create Account
              </button>
              <button
                type="button"
                className="nokam-btn nokam-btn--secondary"
                onClick={onBackToBag}
              >
                Back to Shopping Bag
              </button>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="nokam-bag-empty">
            <Coffee
              size={30}
              strokeWidth={1.35}
              className="nokam-bag-empty__icon"
              aria-hidden="true"
            />
            <h2 className="nokam-bag-empty__title">Your bag is empty.</h2>
            <p className="nokam-bag-empty__copy">
              Add coffee to your bag before proceeding to checkout.
            </p>
            <button
              type="button"
              className="nokam-btn nokam-btn--primary"
              onClick={onContinueShopping}
            >
              Explore Coffee
            </button>
          </div>
        ) : (
          <div className="nokam-bag-page__layout">
            {/* فرم تک‌آدرس ارسال */}
            <div className="nokam-account__panel">
              <p className="nokam-account__panel-kicker">SHIPPING DETAILS</p>
              <h2 className="nokam-account__panel-title">Delivery Address</h2>
              <p className="nokam-checkout__form-intro">
                Enter the delivery details for this order. Totals and stock are
                authoritatively verified by the server when submitted.
              </p>

              <form
                className="nokam-account__form"
                onSubmit={(event) => void handleSubmit(event)}
                noValidate
              >
                {errors.form && (
                  <div className="nokam-account__form-error" role="alert">
                    <AlertCircle
                      size={16}
                      strokeWidth={1.6}
                      aria-hidden="true"
                      className="nokam-account__inline-icon"
                    />
                    <span>{errors.form}</span>
                  </div>
                )}

                {missingVariantCount > 0 && (
                  <div className="nokam-account__form-error" role="alert">
                    <AlertCircle
                      size={16}
                      strokeWidth={1.6}
                      aria-hidden="true"
                      className="nokam-account__inline-icon"
                    />
                    <span>
                      Live inventory identifiers are missing for some items.
                      Return to your bag and refresh before placing an order.
                    </span>
                  </div>
                )}

                <div className="nokam-account__form-row">
                  <div className="nokam-account__field">
                    <label
                      htmlFor="nokam-ship-name"
                      className="nokam-account__label"
                    >
                      Full Name
                    </label>
                    <input
                      id="nokam-ship-name"
                      type="text"
                      autoComplete="name"
                      maxLength={120}
                      value={shipping.fullName}
                      disabled={isSubmitting}
                      onChange={(e) => updateField('fullName', e.target.value)}
                      aria-invalid={Boolean(errors.fullName)}
                      className="nokam-account__input"
                    />
                    {errors.fullName && (
                      <p className="nokam-account__error" role="alert">
                        {errors.fullName}
                      </p>
                    )}
                  </div>

                  <div className="nokam-account__field">
                    <label
                      htmlFor="nokam-ship-phone"
                      className="nokam-account__label"
                    >
                      Phone Number
                    </label>
                    <input
                      id="nokam-ship-phone"
                      type="tel"
                      autoComplete="tel"
                      maxLength={32}
                      placeholder="+1 555 010 2030"
                      value={shipping.phone}
                      disabled={isSubmitting}
                      onChange={(e) => updateField('phone', e.target.value)}
                      aria-invalid={Boolean(errors.phone)}
                      className="nokam-account__input"
                    />
                    {errors.phone && (
                      <p className="nokam-account__error" role="alert">
                        {errors.phone}
                      </p>
                    )}
                  </div>
                </div>

                <div className="nokam-account__form-row">
                  <div className="nokam-account__field">
                    <label
                      htmlFor="nokam-ship-province"
                      className="nokam-account__label"
                    >
                      Province / State
                    </label>
                    <input
                      id="nokam-ship-province"
                      type="text"
                      autoComplete="address-level1"
                      maxLength={100}
                      value={shipping.province}
                      disabled={isSubmitting}
                      onChange={(e) => updateField('province', e.target.value)}
                      aria-invalid={Boolean(errors.province)}
                      className="nokam-account__input"
                    />
                    {errors.province && (
                      <p className="nokam-account__error" role="alert">
                        {errors.province}
                      </p>
                    )}
                  </div>

                  <div className="nokam-account__field">
                    <label
                      htmlFor="nokam-ship-city"
                      className="nokam-account__label"
                    >
                      City
                    </label>
                    <input
                      id="nokam-ship-city"
                      type="text"
                      autoComplete="address-level2"
                      maxLength={100}
                      value={shipping.city}
                      disabled={isSubmitting}
                      onChange={(e) => updateField('city', e.target.value)}
                      aria-invalid={Boolean(errors.city)}
                      className="nokam-account__input"
                    />
                    {errors.city && (
                      <p className="nokam-account__error" role="alert">
                        {errors.city}
                      </p>
                    )}
                  </div>
                </div>

                <div className="nokam-account__field">
                  <label
                    htmlFor="nokam-ship-postal"
                    className="nokam-account__label"
                  >
                    Postal Code
                  </label>
                  <input
                    id="nokam-ship-postal"
                    type="text"
                    autoComplete="postal-code"
                    maxLength={24}
                    value={shipping.postalCode}
                    disabled={isSubmitting}
                    onChange={(e) => updateField('postalCode', e.target.value)}
                    aria-invalid={Boolean(errors.postalCode)}
                    className="nokam-account__input"
                  />
                  {errors.postalCode && (
                    <p className="nokam-account__error" role="alert">
                      {errors.postalCode}
                    </p>
                  )}
                </div>

                <div className="nokam-account__field">
                  <label
                    htmlFor="nokam-ship-address"
                    className="nokam-account__label"
                  >
                    Street Address
                  </label>
                  <input
                    id="nokam-ship-address"
                    type="text"
                    autoComplete="street-address"
                    maxLength={500}
                    placeholder="Street name, building, apartment"
                    value={shipping.address}
                    disabled={isSubmitting}
                    onChange={(e) => updateField('address', e.target.value)}
                    aria-invalid={Boolean(errors.address)}
                    className="nokam-account__input"
                  />
                  {errors.address && (
                    <p className="nokam-account__error" role="alert">
                      {errors.address}
                    </p>
                  )}
                </div>

                <div className="nokam-account__field">
                  <label
                    htmlFor="nokam-ship-notes"
                    className="nokam-account__label"
                  >
                    Order Notes (Optional)
                  </label>
                  <textarea
                    id="nokam-ship-notes"
                    rows={3}
                    maxLength={500}
                    placeholder="Delivery instructions or roast preferences"
                    value={shipping.notes}
                    disabled={isSubmitting}
                    onChange={(e) => updateField('notes', e.target.value)}
                    aria-invalid={Boolean(errors.notes)}
                    className="nokam-account__input nokam-checkout__textarea"
                  />
                  {errors.notes && (
                    <p className="nokam-account__error" role="alert">
                      {errors.notes}
                    </p>
                  )}
                </div>

                <div className="nokam-account__help-box" role="note">
                  <p>
                    Payment collection is not enabled in this phase. Submitting
                    your order reserves stock and creates an order record with{' '}
                    <strong>Pending Payment</strong> status.
                  </p>
                </div>

                <div className="nokam-checkout__submit-row">
                  <button
                    type="submit"
                    className="nokam-btn nokam-btn--primary nokam-account__submit"
                    disabled={isSubmitting || missingVariantCount > 0}
                  >
                    {isSubmitting ? 'Placing Order...' : 'Place Order'}
                  </button>
                  <button
                    type="button"
                    className="nokam-bag-page__continue-link"
                    disabled={isSubmitting}
                    onClick={onBackToBag}
                  >
                    <ArrowLeft size={15} strokeWidth={1.6} aria-hidden="true" />
                    <span>Return to Shopping Bag</span>
                  </button>
                </div>
              </form>
            </div>

            {/* ستون کناری خلاصه سفارش */}
            <aside className="nokam-bag-summary" aria-label="Order summary">
              <h2 className="nokam-bag-summary__heading">Order Summary</h2>

              <ul className="nokam-checkout__items">
                {items.map(({ product, weightOption, quantity }) => (
                  <li
                    key={getBagItemKey(product.id, weightOption.label)}
                    className="nokam-checkout__item"
                  >
                    <div>
                      <p className="nokam-checkout__item-name">{product.name}</p>
                      <p className="nokam-checkout__item-meta">
                        {weightOption.fullLabel} × {quantity}
                      </p>
                    </div>
                    <span className="nokam-checkout__item-price">
                      {formatPrice(weightOption.price * quantity)}
                    </span>
                  </li>
                ))}
              </ul>

              <dl className="nokam-bag-summary__rows">
                <div className="nokam-bag-summary__row">
                  <dt className="nokam-bag-summary__label">
                    Estimated Subtotal ({itemCount}{' '}
                    {itemCount === 1 ? 'bag' : 'bags'})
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
                Orders of {formatPrice(ESTIMATED_FREE_SHIPPING_THRESHOLD)} or
                more qualify for free shipping. Final totals are calculated and
                enforced server-side.
              </p>
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}
