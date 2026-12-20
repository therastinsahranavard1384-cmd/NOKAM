import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  ADMIN_LOW_STOCK_THRESHOLD_DEFAULT,
  fetchAdminDashboardStats,
  type AdminApiErrorCode,
  type AdminDashboardStats,
} from '../lib/adminApi';

/** مشخصات اختیاری صفحه داشبورد ادمین NOKAM (قابل استفاده به‌صورت مستقل یا متصل به مسیریابی آینده) */
export interface AdminPageProps {
  onGoHome?: () => void;
  onOpenAccount?: () => void;
}

type AdminViewState = 'loading' | 'access_denied' | 'error' | 'ready';

const CURRENCY_FORMATTER = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const COUNT_FORMATTER = new Intl.NumberFormat('en-US');

function formatCurrency(value: number): string {
  return CURRENCY_FORMATTER.format(value);
}

function formatCount(value: number): string {
  return COUNT_FORMATTER.format(value);
}

function formatGeneratedAt(isoString: string): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return 'Timestamp unavailable';
  }
  return parsed.toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function isAccessDeniedError(code: AdminApiErrorCode): boolean {
  return code === 'forbidden' || code === 'unauthenticated';
}

interface MetricRowProps {
  label: string;
  value: string;
  emphasize?: boolean;
}

function MetricRow({ label, value, emphasize = false }: MetricRowProps) {
  return (
    <div className="nokam-account__dl-row">
      <dt className="nokam-account__dl-label">{label}</dt>
      <dd
        className="nokam-account__dl-value"
        style={{
          fontVariantNumeric: 'tabular-nums',
          fontWeight: emphasize ? 600 : 400,
        }}
      >
        {value}
      </dd>
    </div>
  );
}

/**
 * مرحله اول رابط داشبورد ادمین NOKAM Coffee Roasters.
 * - اعتبارسنجی دسترسی ادمین منحصراً با فراخوانی واقعی fetchAdminDashboardStats() انجام می‌شود.
 * - به مقدار سمت کلاینت profile.role هرگز برای اعطای دسترسی اعتماد نمی‌شود.
 * - در هر خطای دسترسی یا نشست، آمار پاک شده و نمای داشبورد رندر نمی‌شود.
 * - تمام اعداد مستقیماً از پاسخ API نمایش داده می‌شوند (بدون داده آزمایشی یا ساختگی).
 */
export function AdminPage({ onGoHome, onOpenAccount }: AdminPageProps = {}) {
  const { user, isConfigured, configError, isInitializing } = useAuth();

  const [viewState, setViewState] = useState<AdminViewState>('loading');
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [verifiedUserId, setVerifiedUserId] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<AdminApiErrorCode | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [reloadTick, setReloadTick] = useState<number>(0);

  const userId = user?.id ?? null;

  useEffect(() => {
    setStats(null);
    setVerifiedUserId(null);
    setErrorCode(null);
    setErrorMessage(null);

    if (isInitializing) {
      setIsRefreshing(false);
      setViewState('loading');
      return;
    }

    if (!isConfigured) {
      setIsRefreshing(false);
      setErrorCode('unconfigured');
      setErrorMessage(
        configError ??
          'Admin service is unavailable because Supabase is not configured.'
      );
      setViewState('error');
      return;
    }

    let isCancelled = false;

    const verifyAndLoadStats = async () => {
      setViewState('loading');
      setIsRefreshing(true);

      try {
        const result = await fetchAdminDashboardStats(
          ADMIN_LOW_STOCK_THRESHOLD_DEFAULT,
          userId ? { expectedUserId: userId } : undefined
        );

        if (isCancelled) {
          return;
        }

        if (!result.ok) {
          // Fail-Closed: در هر خطایی (به‌ویژه خطای دسترسی یا تغییر نشست) تمام داده‌های آماری پاک می‌شوند
          setStats(null);
          setVerifiedUserId(null);
          setErrorCode(result.code);
          setErrorMessage(result.error);
          setViewState(
            isAccessDeniedError(result.code) ? 'access_denied' : 'error'
          );
          return;
        }

        setStats(result.stats);
        setVerifiedUserId(userId);
        setErrorCode(null);
        setErrorMessage(null);
        setViewState('ready');
      } catch {
        if (isCancelled) {
          return;
        }
        setStats(null);
        setVerifiedUserId(null);
        setErrorCode('unknown');
        setErrorMessage(
          'Unable to load dashboard statistics right now. Please try again.'
        );
        setViewState('error');
      } finally {
        if (!isCancelled) {
          setIsRefreshing(false);
        }
      }
    };

    void verifyAndLoadStats();

    return () => {
      isCancelled = true;
    };
  }, [isInitializing, isConfigured, configError, userId, reloadTick]);

  const isSessionMatched =
    !isInitializing &&
    isConfigured &&
    userId !== null &&
    verifiedUserId === userId;
  const effectiveViewState: AdminViewState =
    viewState === 'ready' && !isSessionMatched ? 'loading' : viewState;

  const handleRetry = useCallback(() => {
    if (isInitializing || isRefreshing) {
      return;
    }
    setStats(null);
    setVerifiedUserId(null);
    setErrorCode(null);
    setErrorMessage(null);
    setViewState('loading');
    setReloadTick((tick) => tick + 1);
  }, [isInitializing, isRefreshing]);

  return (
    <section
      className="nokam-account"
      aria-labelledby="nokam-admin-heading"
    >
      <div className="nokam-container">
        {effectiveViewState === 'loading' ? (
          <div
            className="nokam-account__panel nokam-account__profile-fallback"
            role="status"
            aria-live="polite"
            aria-busy="true"
          >
            <p className="nokam-account__eyebrow">Administration</p>
            <h1 id="nokam-admin-heading" className="nokam-account__heading">
              Verifying administrator access
            </h1>
            <p className="nokam-account__supporting">
              Confirming your active session and loading connected database
              metrics from the server.
            </p>
            <span
              className="nokam-route-fallback__rule"
              aria-hidden="true"
              style={{ display: 'block', marginTop: '1.75rem' }}
            />
          </div>
        ) : effectiveViewState === 'access_denied' ? (
          <div className="nokam-account__panel nokam-account__profile-fallback">
            <p className="nokam-account__eyebrow">Administration</p>
            <h1 id="nokam-admin-heading" className="nokam-account__heading">
              {errorCode === 'unauthenticated'
                ? 'Sign in required'
                : 'Access denied'}
            </h1>
            <p className="nokam-account__supporting">
              {errorCode === 'unauthenticated'
                ? 'Administrator credentials are required to view the NOKAM operations dashboard.'
                : 'This account does not have server-verified permission to view roastery administration data.'}
            </p>

            {errorMessage && (
              <div
                className="nokam-account__form-error"
                role="alert"
                style={{ marginTop: '1.5rem' }}
              >
                <ShieldAlert
                  size={16}
                  strokeWidth={1.6}
                  aria-hidden="true"
                  className="nokam-account__inline-icon"
                />
                <span>{errorMessage}</span>
              </div>
            )}

            <div
              className="nokam-account__edit-actions"
              style={{ marginTop: '1.5rem' }}
            >
              <button
                type="button"
                className="nokam-btn nokam-btn--primary"
                disabled={isInitializing || isRefreshing}
                onClick={handleRetry}
              >
                <RefreshCw size={16} strokeWidth={1.6} aria-hidden="true" />
                <span>{isRefreshing ? 'Checking...' : 'Retry'}</span>
              </button>

              {onOpenAccount && (
                <button
                  type="button"
                  className="nokam-btn nokam-btn--secondary"
                  onClick={onOpenAccount}
                >
                  <span>
                    {errorCode === 'unauthenticated'
                      ? 'Go to Account'
                      : 'Account Settings'}
                  </span>
                </button>
              )}

              {onGoHome && (
                <button
                  type="button"
                  className="nokam-btn nokam-btn--secondary"
                  onClick={onGoHome}
                >
                  <ArrowLeft size={16} strokeWidth={1.6} aria-hidden="true" />
                  <span>Back to Home</span>
                </button>
              )}
            </div>
          </div>
        ) : effectiveViewState === 'error' || !stats || !isSessionMatched ? (
          <div className="nokam-account__panel nokam-account__profile-fallback">
            <p className="nokam-account__eyebrow">Administration</p>
            <h1 id="nokam-admin-heading" className="nokam-account__heading">
              Dashboard unavailable
            </h1>
            <p className="nokam-account__supporting">
              Connected database statistics could not be retrieved right now. No
              cached or estimated figures are displayed.
            </p>

            <div
              className="nokam-account__form-error"
              role="alert"
              style={{ marginTop: '1.5rem' }}
            >
              <AlertCircle
                size={16}
                strokeWidth={1.6}
                aria-hidden="true"
                className="nokam-account__inline-icon"
              />
              <span>
                {errorMessage ??
                  'Unable to load dashboard statistics right now.'}
              </span>
            </div>

            <div
              className="nokam-account__edit-actions"
              style={{ marginTop: '1.5rem' }}
            >
              <button
                type="button"
                className="nokam-btn nokam-btn--primary"
                disabled={isInitializing || isRefreshing}
                onClick={handleRetry}
              >
                <RefreshCw size={16} strokeWidth={1.6} aria-hidden="true" />
                <span>{isRefreshing ? 'Retrying...' : 'Retry'}</span>
              </button>

              {onGoHome && (
                <button
                  type="button"
                  className="nokam-btn nokam-btn--secondary"
                  onClick={onGoHome}
                >
                  <ArrowLeft size={16} strokeWidth={1.6} aria-hidden="true" />
                  <span>Back to Home</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="nokam-account__dashboard">
            <header className="nokam-account__dash-header">
              <div>
                <p className="nokam-account__eyebrow">Administration</p>
                <h1
                  id="nokam-admin-heading"
                  className="nokam-account__heading"
                >
                  Roastery Overview
                </h1>
                <p
                  className="nokam-account__supporting"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  Updated {formatGeneratedAt(stats.generatedAt)}
                  <span aria-hidden="true"> · </span>
                  Low-stock threshold: 1–{formatCount(ADMIN_LOW_STOCK_THRESHOLD_DEFAULT)} active units
                </p>
              </div>

              <button
                type="button"
                className="nokam-btn nokam-btn--secondary nokam-account__signout"
                disabled={isRefreshing}
                onClick={handleRetry}
              >
                <RefreshCw size={16} strokeWidth={1.6} aria-hidden="true" />
                <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
              </button>
            </header>

            {/* نوار شاخص‌های اصلی با خطوط نازک ادیتوریال و اعداد هم‌عرض */}
            <section
              aria-label="Key roastery metrics"
              style={{ marginBottom: 'clamp(2.25rem, 4.5vw, 3.5rem)' }}
            >
              <div className="nokam-story-pillars__grid">
                <article className="nokam-story-pillar">
                  <p className="nokam-story-pillar__kicker">
                    Confirmed Revenue
                  </p>
                  <p
                    className="nokam-story-pillar__title"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {formatCurrency(stats.confirmedRevenue)}
                  </p>
                  <p className="nokam-story-pillar__detail">
                    Paid, processing, roasted, shipped, and delivered orders.
                  </p>
                </article>

                <article className="nokam-story-pillar">
                  <p className="nokam-story-pillar__kicker">
                    Pending Payment Volume
                  </p>
                  <p
                    className="nokam-story-pillar__title"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {formatCurrency(stats.pendingPaymentVolume)}
                  </p>
                  <p
                    className="nokam-story-pillar__detail"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    Across {formatCount(stats.pendingPaymentOrders)} awaiting-payment{' '}
                    {stats.pendingPaymentOrders === 1 ? 'order' : 'orders'}.
                  </p>
                </article>

                <article className="nokam-story-pillar">
                  <p className="nokam-story-pillar__kicker">Total Orders</p>
                  <p
                    className="nokam-story-pillar__title"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {formatCount(stats.totalOrders)}
                  </p>
                  <p
                    className="nokam-story-pillar__detail"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {formatCount(stats.deliveredOrders)} delivered
                    <span aria-hidden="true"> · </span>
                    {formatCount(stats.cancelledOrders)} cancelled
                  </p>
                </article>

                <article className="nokam-story-pillar">
                  <p className="nokam-story-pillar__kicker">Total Customers</p>
                  <p
                    className="nokam-story-pillar__title"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {formatCount(stats.totalCustomers)}
                  </p>
                  <p
                    className="nokam-story-pillar__detail"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {formatCount(stats.activeNewsletterSubscribers)} newsletter{' '}
                    {stats.activeNewsletterSubscribers === 1
                      ? 'subscriber'
                      : 'subscribers'}
                  </p>
                </article>
              </div>
            </section>

            <div className="nokam-account__dash-grid">
              <div className="nokam-account__dash-main">
                <article
                  className="nokam-account__panel"
                  aria-labelledby="nokam-admin-orders-title"
                >
                  <div className="nokam-account__panel-head">
                    <div>
                      <p className="nokam-account__panel-kicker">
                        Order Lifecycle
                      </p>
                      <h2
                        id="nokam-admin-orders-title"
                        className="nokam-account__panel-title"
                      >
                        Orders by Status
                      </h2>
                    </div>
                  </div>

                  <dl className="nokam-account__dl">
                    <MetricRow
                      label="Total Orders"
                      value={formatCount(stats.totalOrders)}
                      emphasize
                    />
                    <MetricRow
                      label="Pending Payment"
                      value={formatCount(stats.pendingPaymentOrders)}
                    />
                    <MetricRow
                      label="Paid"
                      value={formatCount(stats.paidOrders)}
                    />
                    <MetricRow
                      label="Processing"
                      value={formatCount(stats.processingOrders)}
                    />
                    <MetricRow
                      label="Roasted"
                      value={formatCount(stats.roastedOrders)}
                    />
                    <MetricRow
                      label="Shipped"
                      value={formatCount(stats.shippedOrders)}
                    />
                    <MetricRow
                      label="Delivered"
                      value={formatCount(stats.deliveredOrders)}
                    />
                    <MetricRow
                      label="Cancelled"
                      value={formatCount(stats.cancelledOrders)}
                    />
                    <MetricRow
                      label="Refunded"
                      value={formatCount(stats.refundedOrders)}
                    />
                  </dl>
                </article>

                <article
                  className="nokam-account__panel"
                  aria-labelledby="nokam-admin-financials-title"
                >
                  <div className="nokam-account__panel-head">
                    <div>
                      <p className="nokam-account__panel-kicker">Financials</p>
                      <h2
                        id="nokam-admin-financials-title"
                        className="nokam-account__panel-title"
                      >
                        Revenue Summary
                      </h2>
                    </div>
                  </div>

                  <dl className="nokam-account__dl">
                    <MetricRow
                      label="Confirmed Revenue"
                      value={formatCurrency(stats.confirmedRevenue)}
                      emphasize
                    />
                    <MetricRow
                      label="Pending Payment Volume"
                      value={formatCurrency(stats.pendingPaymentVolume)}
                    />
                  </dl>
                </article>
              </div>

              <aside
                className="nokam-account__aside"
                aria-label="Inventory and audience summary"
              >
                <article
                  className="nokam-account__aside-card"
                  aria-labelledby="nokam-admin-inventory-title"
                >
                  <div className="nokam-account__panel-head">
                    <div>
                      <p className="nokam-account__panel-kicker">
                        Catalog & Stock
                      </p>
                      <h2
                        id="nokam-admin-inventory-title"
                        className="nokam-account__panel-title"
                      >
                        Inventory
                      </h2>
                    </div>
                  </div>

                  <dl className="nokam-account__dl">
                    <MetricRow
                      label="Total Products"
                      value={formatCount(stats.totalProducts)}
                    />
                    <MetricRow
                      label="Active Products"
                      value={formatCount(stats.activeProducts)}
                    />
                    <MetricRow
                      label="Total Variants"
                      value={formatCount(stats.totalVariants)}
                    />
                    <MetricRow
                      label={`Low Stock (1–${formatCount(ADMIN_LOW_STOCK_THRESHOLD_DEFAULT)}, active)`}
                      value={formatCount(stats.lowStockVariants)}
                      emphasize={stats.lowStockVariants > 0}
                    />
                    <MetricRow
                      label="Out of Stock (active)"
                      value={formatCount(stats.outOfStockVariants)}
                      emphasize={stats.outOfStockVariants > 0}
                    />
                  </dl>
                </article>

                <article
                  className="nokam-account__aside-card"
                  aria-labelledby="nokam-admin-audience-title"
                >
                  <div className="nokam-account__panel-head">
                    <div>
                      <p className="nokam-account__panel-kicker">
                        Community & Inbox
                      </p>
                      <h2
                        id="nokam-admin-audience-title"
                        className="nokam-account__panel-title"
                      >
                        Customers & Messages
                      </h2>
                    </div>
                  </div>

                  <dl className="nokam-account__dl">
                    <MetricRow
                      label="Total Customers"
                      value={formatCount(stats.totalCustomers)}
                    />
                    <MetricRow
                      label="New Contact Messages"
                      value={formatCount(stats.newContactMessages)}
                      emphasize={stats.newContactMessages > 0}
                    />
                    <MetricRow
                      label="Newsletter Subscribers"
                      value={formatCount(stats.activeNewsletterSubscribers)}
                    />
                  </dl>
                </article>

                <div className="nokam-account__demo-note" role="note">
                  <ShieldCheck size={16} strokeWidth={1.6} aria-hidden="true" />
                  <p>
                    Access verified server-side. Every figure on this page is
                    read directly from the connected database at the timestamp
                    shown above.
                  </p>
                </div>
              </aside>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export default AdminPage;
