import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Info,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  ADMIN_DEFAULT_ORDERS_LIMIT,
  ADMIN_LOW_STOCK_THRESHOLD_DEFAULT,
  ADMIN_REASON_MAX_LENGTH,
  ADMIN_REASON_MIN_LENGTH,
  fetchAdminDashboardStats,
  fetchAdminOrders,
  isKnownOrderStatus,
  isOrderEligibleForCancellation,
  transitionAdminOrderToCancelled,
  type AdminApiErrorCode,
  type AdminDashboardStats,
  type AdminOrderRecord,
  type AdminOrderStatus,
} from '../lib/adminApi';
import { formatOrderStatusLabel, type OrderStatus } from '../lib/orderApi';

/** مشخصات اختیاری صفحه داشبورد ادمین NOKAM (قابل استفاده به‌صورت مستقل یا متصل به مسیریابی آینده) */
export interface AdminPageProps {
  onGoHome?: () => void;
  onOpenAccount?: () => void;
}

type AdminViewState = 'loading' | 'access_denied' | 'error' | 'ready';
type AdminSectionTab = 'overview' | 'orders';
type OrdersViewState = 'idle' | 'loading' | 'error' | 'ready';

const ORDER_STATUS_FILTER_OPTIONS: readonly OrderStatus[] = [
  'pending_payment',
  'paid',
  'processing',
  'roasted',
  'shipped',
  'delivered',
  'cancelled',
  'refunded',
];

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

function formatAdminOrderStatus(status: AdminOrderStatus): string {
  if (isKnownOrderStatus(status)) {
    return formatOrderStatusLabel(status);
  }
  return 'Unknown Status';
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
 * داشبورد ادمین NOKAM Coffee Roasters (بخش‌های Overview و Orders).
 * - اعتبارسنجی دسترسی ادمین منحصراً با فراخوانی واقعی fetchAdminDashboardStats() انجام می‌شود.
 * - به مقدار سمت کلاینت profile.role هرگز برای اعطای دسترسی اعتماد نمی‌شود.
 * - در هر خطای دسترسی یا تغییر نشست در Overview یا Orders، تمام داده‌ها پاک شده و دسترسی بسته می‌شود (Fail-Closed).
 * - لغو سفارش فقط برای pending_payment و منحصراً از طریق transitionAdminOrderToCancelled() انجام می‌شود.
 * - تمام اعداد و سفارش‌ها مستقیماً از پایگاه‌داده متصل دریافت می‌شوند (بدون داده آزمایشی یا ساختگی).
 */
export function AdminPage({ onGoHome, onOpenAccount }: AdminPageProps = {}) {
  const { user, isConfigured, configError, isInitializing } = useAuth();

  // وضعیت دروازه امنیتی و بخش Overview
  const [viewState, setViewState] = useState<AdminViewState>('loading');
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [verifiedUserId, setVerifiedUserId] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<AdminApiErrorCode | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [reloadTick, setReloadTick] = useState<number>(0);
  const [overviewRefreshTick, setOverviewRefreshTick] = useState<number>(0);
  const [overviewStatsError, setOverviewStatsError] = useState<string | null>(
    null
  );

  // ناوبری داخلی پنل مدیریت
  const [activeTab, setActiveTab] = useState<AdminSectionTab>('overview');
  const overviewTabRef = useRef<HTMLButtonElement | null>(null);
  const ordersTabRef = useRef<HTMLButtonElement | null>(null);

  // وضعیت بخش Orders
  const [ordersState, setOrdersState] = useState<OrdersViewState>('idle');
  const [orders, setOrders] = useState<AdminOrderRecord[]>([]);
  const [ordersVerifiedUserId, setOrdersVerifiedUserId] = useState<
    string | null
  >(null);
  const [ordersErrorMessage, setOrdersErrorMessage] = useState<string | null>(
    null
  );
  const [isOrdersRefreshing, setIsOrdersRefreshing] = useState<boolean>(false);
  const [ordersStatusFilter, setOrdersStatusFilter] = useState<
    OrderStatus | 'all'
  >('all');
  const [ordersReloadTick, setOrdersReloadTick] = useState<number>(0);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  // وضعیت لغو سفارش
  const [cancelTargetOrderId, setCancelTargetOrderId] = useState<string | null>(
    null
  );
  const [cancelReason, setCancelReason] = useState<string>('');
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelFeedback, setCancelFeedback] = useState<string | null>(null);
  const [isCancellingOrder, setIsCancellingOrder] = useState<boolean>(false);

  const userId = user?.id ?? null;
  const activeUserIdRef = useRef<string | null>(userId);
  const isMountedRef = useRef<boolean>(true);
  const isConfiguredRef = useRef<boolean>(isConfigured);
  const sessionEpochRef = useRef<number>(0);
  const cancelRequestIdRef = useRef<number>(0);
  const overviewRequestIdRef = useRef<number>(0);
  const isCancellingRef = useRef<boolean>(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      sessionEpochRef.current += 1;
      cancelRequestIdRef.current += 1;
      overviewRequestIdRef.current += 1;
      isCancellingRef.current = false;
    };
  }, []);

  const clearOrdersData = useCallback((clearFeedback = true) => {
    setOrders([]);
    setOrdersVerifiedUserId(null);
    setOrdersErrorMessage(null);
    setExpandedOrderId(null);
    setCancelTargetOrderId(null);
    setCancelReason('');
    setCancelError(null);
    if (clearFeedback) {
      setCancelFeedback(null);
    }
  }, []);

  const lockOutAdminPanel = useCallback(
    (code: AdminApiErrorCode, message: string) => {
      sessionEpochRef.current += 1;
      cancelRequestIdRef.current += 1;
      overviewRequestIdRef.current += 1;
      isCancellingRef.current = false;
      setStats(null);
      setVerifiedUserId(null);
      setOverviewStatsError(null);
      setOverviewRefreshTick(0);
      clearOrdersData(true);
      setOrdersState('idle');
      setIsRefreshing(false);
      setIsOrdersRefreshing(false);
      setIsCancellingOrder(false);
      setErrorCode(code);
      setErrorMessage(message);
      setViewState(isAccessDeniedError(code) ? 'access_denied' : 'error');
    },
    [clearOrdersData]
  );

  // پاک‌سازی کامل داده‌ها و باطل‌سازی توکن‌های درخواست در تغییر کاربر (از جمله A → B → A)، خروج یا تغییر پیکربندی
  useEffect(() => {
    sessionEpochRef.current += 1;
    cancelRequestIdRef.current += 1;
    overviewRequestIdRef.current += 1;
    isCancellingRef.current = false;
    activeUserIdRef.current = userId;
    isConfiguredRef.current = isConfigured;
    setOverviewRefreshTick(0);
    setOverviewStatsError(null);
    clearOrdersData(true);
    setOrdersState('idle');
    setIsOrdersRefreshing(false);
    setIsCancellingOrder(false);

    return () => {
      sessionEpochRef.current += 1;
      cancelRequestIdRef.current += 1;
      overviewRequestIdRef.current += 1;
      isCancellingRef.current = false;
    };
  }, [userId, isConfigured, isInitializing, clearOrdersData]);

  // بررسی دسترسی ادمین و دریافت آمار Overview
  useEffect(() => {
    overviewRequestIdRef.current += 1;
    const requestOverviewId = overviewRequestIdRef.current;
    const requestSessionEpoch = sessionEpochRef.current;

    setStats(null);
    setVerifiedUserId(null);
    setOverviewStatsError(null);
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

    const isRequestCurrent = () =>
      !isCancelled &&
      isMountedRef.current &&
      overviewRequestIdRef.current === requestOverviewId &&
      sessionEpochRef.current === requestSessionEpoch;

    const verifyAndLoadStats = async () => {
      setViewState('loading');
      setIsRefreshing(true);

      try {
        const result = await fetchAdminDashboardStats(
          ADMIN_LOW_STOCK_THRESHOLD_DEFAULT,
          userId ? { expectedUserId: userId } : undefined
        );

        if (!isRequestCurrent()) {
          return;
        }

        if (!result.ok) {
          // Fail-Closed: در هر خطایی (به‌ویژه خطای دسترسی یا تغییر نشست) تمام داده‌ها پاک می‌شوند
          setStats(null);
          setVerifiedUserId(null);
          clearOrdersData(true);
          setOrdersState('idle');
          setErrorCode(result.code);
          setErrorMessage(result.error);
          setViewState(
            isAccessDeniedError(result.code) ? 'access_denied' : 'error'
          );
          return;
        }

        setStats(result.stats);
        setVerifiedUserId(userId);
        setOverviewStatsError(null);
        setErrorCode(null);
        setErrorMessage(null);
        setViewState('ready');
      } catch {
        if (!isRequestCurrent()) {
          return;
        }
        setStats(null);
        setVerifiedUserId(null);
        clearOrdersData(true);
        setOrdersState('idle');
        setErrorCode('unknown');
        setErrorMessage(
          'Unable to load dashboard statistics right now. Please try again.'
        );
        setViewState('error');
      } finally {
        if (isRequestCurrent()) {
          setIsRefreshing(false);
        }
      }
    };

    void verifyAndLoadStats();

    return () => {
      isCancelled = true;
    };
  }, [
    isInitializing,
    isConfigured,
    configError,
    userId,
    reloadTick,
    clearOrdersData,
  ]);

  const isSessionMatched =
    !isInitializing &&
    isConfigured &&
    userId !== null &&
    verifiedUserId === userId;
  const effectiveViewState: AdminViewState =
    viewState === 'ready' && !isSessionMatched ? 'loading' : viewState;

  // تازه‌سازی آمار Overview پس از لغو موفق سفارش بدون خروج از تب Orders
  useEffect(() => {
    if (
      overviewRefreshTick === 0 ||
      effectiveViewState !== 'ready' ||
      !isSessionMatched ||
      !userId
    ) {
      return;
    }

    overviewRequestIdRef.current += 1;
    const requestOverviewId = overviewRequestIdRef.current;
    const requestSessionEpoch = sessionEpochRef.current;
    let isCancelled = false;

    const isRequestCurrent = () =>
      !isCancelled &&
      isMountedRef.current &&
      isConfiguredRef.current &&
      activeUserIdRef.current === userId &&
      overviewRequestIdRef.current === requestOverviewId &&
      sessionEpochRef.current === requestSessionEpoch;

    const refreshOverviewStats = async () => {
      setStats(null);
      setOverviewStatsError(null);
      setIsRefreshing(true);

      try {
        const result = await fetchAdminDashboardStats(
          ADMIN_LOW_STOCK_THRESHOLD_DEFAULT,
          { expectedUserId: userId }
        );

        if (!isRequestCurrent()) {
          return;
        }

        if (!result.ok) {
          if (
            isAccessDeniedError(result.code) ||
            result.code === 'session_changed' ||
            result.code === 'unconfigured'
          ) {
            lockOutAdminPanel(result.code, result.error);
            return;
          }

          setStats(null);
          setOverviewStatsError(result.error);
          return;
        }

        setStats(result.stats);
        setOverviewStatsError(null);
      } catch {
        if (!isRequestCurrent()) {
          return;
        }
        setStats(null);
        setOverviewStatsError(
          'Unable to load updated dashboard statistics right now. Please try again.'
        );
      } finally {
        if (isRequestCurrent()) {
          setIsRefreshing(false);
        }
      }
    };

    void refreshOverviewStats();

    return () => {
      isCancelled = true;
    };
  }, [
    overviewRefreshTick,
    effectiveViewState,
    isSessionMatched,
    userId,
    lockOutAdminPanel,
  ]);

  // دریافت فهرست واقعی سفارش‌ها هنگام فعال بودن تب Orders و تأیید دسترسی ادمین
  useEffect(() => {
    if (
      effectiveViewState !== 'ready' ||
      !isSessionMatched ||
      activeTab !== 'orders'
    ) {
      return;
    }

    let isCancelled = false;

    const loadOrders = async () => {
      setOrders([]);
      setOrdersVerifiedUserId(null);
      setOrdersErrorMessage(null);
      setExpandedOrderId(null);
      setCancelTargetOrderId(null);
      setCancelReason('');
      setCancelError(null);
      setOrdersState('loading');
      setIsOrdersRefreshing(true);

      try {
        const result = await fetchAdminOrders({
          status: ordersStatusFilter,
          limit: ADMIN_DEFAULT_ORDERS_LIMIT,
          expectedUserId: userId,
        });

        if (isCancelled) {
          return;
        }

        if (!result.ok) {
          if (
            isAccessDeniedError(result.code) ||
            result.code === 'session_changed' ||
            result.code === 'unconfigured'
          ) {
            lockOutAdminPanel(result.code, result.error);
            return;
          }

          setOrders([]);
          setOrdersVerifiedUserId(null);
          setOrdersErrorMessage(result.error);
          setOrdersState('error');
          return;
        }

        setOrders(result.orders);
        setOrdersVerifiedUserId(userId);
        setOrdersErrorMessage(null);
        setOrdersState('ready');
      } catch {
        if (isCancelled) {
          return;
        }
        setOrders([]);
        setOrdersVerifiedUserId(null);
        setOrdersErrorMessage(
          'Unable to load orders right now. Please try again.'
        );
        setOrdersState('error');
      } finally {
        if (!isCancelled) {
          setIsOrdersRefreshing(false);
        }
      }
    };

    void loadOrders();

    return () => {
      isCancelled = true;
    };
  }, [
    effectiveViewState,
    isSessionMatched,
    activeTab,
    ordersStatusFilter,
    ordersReloadTick,
    userId,
    lockOutAdminPanel,
  ]);

  const handleRetryOverview = useCallback(() => {
    if (
      isInitializing ||
      isRefreshing ||
      isCancellingRef.current ||
      isCancellingOrder
    ) {
      return;
    }
    overviewRequestIdRef.current += 1;
    setStats(null);
    setVerifiedUserId(null);
    setOverviewStatsError(null);
    setOverviewRefreshTick(0);
    clearOrdersData(true);
    setOrdersState('idle');
    setErrorCode(null);
    setErrorMessage(null);
    setViewState('loading');
    setReloadTick((tick) => tick + 1);
  }, [isInitializing, isRefreshing, isCancellingOrder, clearOrdersData]);

  const handleRefreshOrders = useCallback(() => {
    if (
      isInitializing ||
      isOrdersRefreshing ||
      isCancellingRef.current ||
      isCancellingOrder
    ) {
      return;
    }
    clearOrdersData(true);
    setOrdersState('loading');
    setOrdersReloadTick((tick) => tick + 1);
  }, [isInitializing, isOrdersRefreshing, isCancellingOrder, clearOrdersData]);

  const handleHeaderRefresh = useCallback(() => {
    if (activeTab === 'orders') {
      handleRefreshOrders();
      return;
    }
    handleRetryOverview();
  }, [activeTab, handleRefreshOrders, handleRetryOverview]);

  const switchTab = useCallback(
    (nextTab: AdminSectionTab) => {
      if (
        nextTab === activeTab ||
        isCancellingRef.current ||
        isCancellingOrder
      ) {
        return;
      }
      setActiveTab(nextTab);
      if (nextTab === 'orders') {
        clearOrdersData(true);
        setOrdersState('loading');
      }
    },
    [activeTab, isCancellingOrder, clearOrdersData]
  );

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    currentTab: AdminSectionTab
  ) => {
    let nextTab: AdminSectionTab | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      nextTab = currentTab === 'overview' ? 'orders' : 'overview';
    } else if (event.key === 'Home') {
      nextTab = 'overview';
    } else if (event.key === 'End') {
      nextTab = 'orders';
    }

    if (!nextTab) {
      return;
    }

    event.preventDefault();
    if (nextTab !== activeTab) {
      switchTab(nextTab);
    }
    const targetRef = nextTab === 'overview' ? overviewTabRef : ordersTabRef;
    targetRef.current?.focus();
  };

  const handleOrderStatusFilterChange = (nextValue: string) => {
    const valid =
      nextValue === 'all' ||
      ORDER_STATUS_FILTER_OPTIONS.includes(nextValue as OrderStatus);
    if (
      !valid ||
      isOrdersRefreshing ||
      isCancellingRef.current ||
      isCancellingOrder
    ) {
      return;
    }
    clearOrdersData(true);
    setOrdersState('loading');
    setOrdersStatusFilter(nextValue as OrderStatus | 'all');
  };

  const handleToggleOrderDetails = (orderId: string) => {
    setExpandedOrderId((current) => (current === orderId ? null : orderId));
  };

  const handleOpenCancelOrder = (order: AdminOrderRecord) => {
    if (
      !isOrderEligibleForCancellation(order) ||
      isOrdersRefreshing ||
      isCancellingRef.current ||
      isCancellingOrder
    ) {
      return;
    }
    setCancelFeedback(null);
    setCancelError(null);
    setCancelReason('');
    setCancelTargetOrderId(order.id);
    setExpandedOrderId(order.id);
  };

  const handleDismissCancelOrder = () => {
    if (isCancellingRef.current || isCancellingOrder) {
      return;
    }
    setCancelTargetOrderId(null);
    setCancelReason('');
    setCancelError(null);
  };

  const handleConfirmCancelOrder = async (order: AdminOrderRecord) => {
    if (
      isCancellingRef.current ||
      isCancellingOrder ||
      !isSessionMatched ||
      !userId ||
      !isOrderEligibleForCancellation(order)
    ) {
      return;
    }

    const trimmedReason = cancelReason.trim();
    if (
      trimmedReason.length > 0 &&
      (trimmedReason.length < ADMIN_REASON_MIN_LENGTH ||
        trimmedReason.length > ADMIN_REASON_MAX_LENGTH)
    ) {
      setCancelError(
        `Cancellation reason must be between ${ADMIN_REASON_MIN_LENGTH} and ${ADMIN_REASON_MAX_LENGTH} characters when provided.`
      );
      return;
    }

    // قفل همگام پیش از اولین await تا ارسال درخواست تکراری در یک تیک رندر مسدود شود
    isCancellingRef.current = true;
    const requestUserId = userId;
    const requestSessionEpoch = sessionEpochRef.current;
    cancelRequestIdRef.current += 1;
    const requestCancelId = cancelRequestIdRef.current;

    const isCancelRequestCurrent = () =>
      isMountedRef.current &&
      isConfiguredRef.current &&
      activeUserIdRef.current === requestUserId &&
      sessionEpochRef.current === requestSessionEpoch &&
      cancelRequestIdRef.current === requestCancelId;

    setIsCancellingOrder(true);
    setCancelError(null);
    setCancelFeedback(null);

    try {
      const result = await transitionAdminOrderToCancelled({
        orderId: order.id,
        reason: trimmedReason.length > 0 ? trimmedReason : null,
        expectedUserId: requestUserId,
      });

      if (!isCancelRequestCurrent()) {
        return;
      }

      if (!result.ok) {
        if (
          isAccessDeniedError(result.code) ||
          result.code === 'session_changed' ||
          result.code === 'unconfigured'
        ) {
          lockOutAdminPanel(result.code, result.error);
          return;
        }

        setCancelError(result.error);
        return;
      }

      const cancellation = result.result;
      setCancelTargetOrderId(null);
      setCancelReason('');
      setCancelError(null);
      setCancelFeedback(
        cancellation.deduplicated
          ? `Order ${cancellation.orderNumber} was already cancelled.`
          : `Order ${cancellation.orderNumber} was cancelled (${formatCount(
              cancellation.restockedUnits
            )} ${
              cancellation.restockedUnits === 1 ? 'unit' : 'units'
            } restocked).`
      );
      // ابطال فوری آمار قبلی Overview و دریافت مجدد هم‌زمان با فهرست سفارش‌ها
      setStats(null);
      setOverviewStatsError(null);
      setOverviewRefreshTick((tick) => tick + 1);
      setOrdersReloadTick((tick) => tick + 1);
    } catch {
      if (!isCancelRequestCurrent()) {
        return;
      }
      setCancelError('Unable to cancel this order right now. Please try again.');
    } finally {
      if (cancelRequestIdRef.current === requestCancelId) {
        isCancellingRef.current = false;
      }
      if (
        isMountedRef.current &&
        sessionEpochRef.current === requestSessionEpoch &&
        cancelRequestIdRef.current === requestCancelId
      ) {
        setIsCancellingOrder(false);
      }
    }
  };

  const isOrdersSessionMatched =
    isSessionMatched && ordersVerifiedUserId === userId;
  const isHeaderRefreshBusy =
    activeTab === 'orders'
      ? isOrdersRefreshing || isCancellingOrder
      : isRefreshing;

  return (
    <section className="nokam-account" aria-labelledby="nokam-admin-heading">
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
                onClick={handleRetryOverview}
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
        ) : effectiveViewState === 'error' || !isSessionMatched ? (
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
                onClick={handleRetryOverview}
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
                  {activeTab === 'orders' ? 'Order Management' : 'Roastery Overview'}
                </h1>
                <p
                  className="nokam-account__supporting"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {activeTab === 'orders' ? (
                    `Showing up to ${formatCount(ADMIN_DEFAULT_ORDERS_LIMIT)} recent orders from the connected database`
                  ) : stats ? (
                    <>
                      Updated {formatGeneratedAt(stats.generatedAt)}
                      <span aria-hidden="true"> · </span>
                      Low-stock threshold: 1–{formatCount(ADMIN_LOW_STOCK_THRESHOLD_DEFAULT)} active units
                    </>
                  ) : isRefreshing ? (
                    'Refreshing connected database metrics...'
                  ) : (
                    'Overview metrics unavailable'
                  )}
                </p>
              </div>

              <button
                type="button"
                className="nokam-btn nokam-btn--secondary nokam-account__signout"
                disabled={isHeaderRefreshBusy}
                onClick={handleHeaderRefresh}
              >
                <RefreshCw size={16} strokeWidth={1.6} aria-hidden="true" />
                <span>{isHeaderRefreshBusy ? 'Refreshing...' : 'Refresh'}</span>
              </button>
            </header>

            {/* ناوبری داخلی پنل مدیریت: Overview و Orders */}
            <div
              className="nokam-account__tabs"
              role="tablist"
              aria-label="Admin dashboard sections"
              style={{ maxWidth: '420px', marginBottom: 'clamp(1.75rem, 3.5vw, 2.5rem)' }}
            >
              <button
                ref={overviewTabRef}
                type="button"
                role="tab"
                id="nokam-admin-tab-overview"
                tabIndex={activeTab === 'overview' ? 0 : -1}
                aria-selected={activeTab === 'overview'}
                aria-controls="nokam-admin-panel-overview"
                disabled={isCancellingOrder}
                className={`nokam-account__tab ${
                  activeTab === 'overview' ? 'nokam-account__tab--active' : ''
                }`}
                onClick={() => switchTab('overview')}
                onKeyDown={(event) => handleTabKeyDown(event, 'overview')}
              >
                Overview
              </button>
              <button
                ref={ordersTabRef}
                type="button"
                role="tab"
                id="nokam-admin-tab-orders"
                tabIndex={activeTab === 'orders' ? 0 : -1}
                aria-selected={activeTab === 'orders'}
                aria-controls="nokam-admin-panel-orders"
                disabled={isCancellingOrder}
                className={`nokam-account__tab ${
                  activeTab === 'orders' ? 'nokam-account__tab--active' : ''
                }`}
                onClick={() => switchTab('orders')}
                onKeyDown={(event) => handleTabKeyDown(event, 'orders')}
              >
                Orders
              </button>
            </div>

            {activeTab === 'overview' ? (
              <div
                id="nokam-admin-panel-overview"
                role="tabpanel"
                aria-labelledby="nokam-admin-tab-overview"
                className="nokam-account__tabpanel"
              >
                {!stats ? (
                  isRefreshing ? (
                    <div
                      className="nokam-account__panel nokam-account__profile-fallback"
                      role="status"
                      aria-live="polite"
                      aria-busy="true"
                    >
                      <p className="nokam-account__eyebrow">Overview</p>
                      <h2 className="nokam-account__panel-title">
                        Refreshing overview statistics
                      </h2>
                      <p className="nokam-account__supporting">
                        Fetching updated metrics from the connected database.
                      </p>
                      <span
                        className="nokam-route-fallback__rule"
                        aria-hidden="true"
                        style={{ display: 'block', marginTop: '1.75rem' }}
                      />
                    </div>
                  ) : (
                    <div className="nokam-account__panel nokam-account__profile-fallback">
                      <p className="nokam-account__eyebrow">Overview</p>
                      <h2 className="nokam-account__panel-title">
                        Overview statistics unavailable
                      </h2>
                      <p className="nokam-account__supporting">
                        Updated figures could not be retrieved right now. No
                        stale statistics are displayed.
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
                          {overviewStatsError ??
                            'Unable to load updated dashboard statistics right now.'}
                        </span>
                      </div>
                      <div
                        className="nokam-account__edit-actions"
                        style={{ marginTop: '1.5rem' }}
                      >
                        <button
                          type="button"
                          className="nokam-btn nokam-btn--primary"
                          disabled={
                            isInitializing || isRefreshing || isCancellingOrder
                          }
                          onClick={handleRetryOverview}
                        >
                          <RefreshCw
                            size={16}
                            strokeWidth={1.6}
                            aria-hidden="true"
                          />
                          <span>Retry</span>
                        </button>
                      </div>
                    </div>
                  )
                ) : (
                <>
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
                        Across {formatCount(stats.pendingPaymentOrders)}{' '}
                        awaiting-payment{' '}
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
                      <p className="nokam-story-pillar__kicker">
                        Total Customers
                      </p>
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
                        {formatCount(stats.activeNewsletterSubscribers)}{' '}
                        newsletter{' '}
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
                          <p className="nokam-account__panel-kicker">
                            Financials
                          </p>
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
                      <ShieldCheck
                        size={16}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                      <p>
                        Access verified server-side. Every figure on this page
                        is read directly from the connected database at the
                        timestamp shown above.
                      </p>
                    </div>
                  </aside>
                </div>
                </>
                )}
              </div>
            ) : (
              <div
                id="nokam-admin-panel-orders"
                role="tabpanel"
                aria-labelledby="nokam-admin-tab-orders"
                className="nokam-account__tabpanel"
              >
                <article
                  className="nokam-account__panel"
                  aria-labelledby="nokam-admin-orders-list-title"
                >
                  <div className="nokam-account__panel-head">
                    <div>
                      <p className="nokam-account__panel-kicker">
                        Order Records
                      </p>
                      <h2
                        id="nokam-admin-orders-list-title"
                        className="nokam-account__panel-title"
                      >
                        Orders
                      </h2>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        gap: '0.75rem',
                      }}
                    >
                      <label
                        htmlFor="nokam-admin-orders-filter"
                        className="nokam-account__label"
                        style={{ margin: 0 }}
                      >
                        Status
                      </label>
                      <select
                        id="nokam-admin-orders-filter"
                        className="nokam-account__select"
                        style={{ minWidth: '185px', width: 'auto' }}
                        value={ordersStatusFilter}
                        disabled={isOrdersRefreshing || isCancellingOrder}
                        onChange={(event) =>
                          handleOrderStatusFilterChange(event.target.value)
                        }
                      >
                        <option value="all">All Statuses</option>
                        {ORDER_STATUS_FILTER_OPTIONS.map((statusOption) => (
                          <option key={statusOption} value={statusOption}>
                            {formatOrderStatusLabel(statusOption)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {cancelFeedback &&
                    isSessionMatched &&
                    ordersState !== 'error' && (
                      <div
                        className="nokam-account__inline-status"
                        role="status"
                        aria-live="polite"
                      >
                        <Info size={15} strokeWidth={1.6} aria-hidden="true" />
                        <span>{cancelFeedback}</span>
                      </div>
                    )}

                  {ordersState === 'idle' || ordersState === 'loading' ? (
                    <div
                      role="status"
                      aria-live="polite"
                      aria-busy="true"
                      style={{ paddingBlock: '1.5rem' }}
                    >
                      <p className="nokam-account__aside-copy" style={{ marginTop: 0 }}>
                        Loading orders from the connected database...
                      </p>
                      <span
                        className="nokam-route-fallback__rule"
                        aria-hidden="true"
                        style={{ display: 'block' }}
                      />
                    </div>
                  ) : ordersState === 'error' || !isOrdersSessionMatched ? (
                    <div style={{ paddingBlock: '0.5rem' }}>
                      <div className="nokam-account__form-error" role="alert">
                        <AlertCircle
                          size={16}
                          strokeWidth={1.6}
                          aria-hidden="true"
                          className="nokam-account__inline-icon"
                        />
                        <span>
                          {ordersState === 'error' &&
                          isSessionMatched &&
                          cancelFeedback
                            ? `${cancelFeedback} However, the orders list could not be refreshed automatically: ${
                                ordersErrorMessage ??
                                'Unable to load orders right now.'
                              }`
                            : ordersErrorMessage ??
                              'Unable to load orders right now.'}
                        </span>
                      </div>
                      <div
                        className="nokam-account__edit-actions"
                        style={{ marginTop: '1rem' }}
                      >
                        <button
                          type="button"
                          className="nokam-btn nokam-btn--primary"
                          disabled={isOrdersRefreshing || isCancellingOrder}
                          onClick={handleRefreshOrders}
                        >
                          <RefreshCw
                            size={16}
                            strokeWidth={1.6}
                            aria-hidden="true"
                          />
                          <span>
                            {isOrdersRefreshing ? 'Retrying...' : 'Retry'}
                          </span>
                        </button>
                      </div>
                    </div>
                  ) : orders.length === 0 ? (
                    <div className="nokam-orders-empty">
                      <p className="nokam-account__aside-copy">
                        {ordersStatusFilter === 'all'
                          ? 'No orders were found in the connected database.'
                          : `No orders with status "${formatOrderStatusLabel(
                              ordersStatusFilter
                            )}" were found.`}
                      </p>
                      {ordersStatusFilter !== 'all' && (
                        <button
                          type="button"
                          className="nokam-account__text-action"
                          onClick={() => handleOrderStatusFilterChange('all')}
                        >
                          Show All Orders
                        </button>
                      )}
                    </div>
                  ) : (
                    <>
                      <p
                        className="nokam-order-card__date"
                        style={{
                          marginBottom: '1rem',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {formatCount(orders.length)}{' '}
                        {orders.length === 1 ? 'order' : 'orders'} loaded
                        {ordersStatusFilter !== 'all' && (
                          <>
                            <span aria-hidden="true"> · </span>
                            Filtered by{' '}
                            {formatOrderStatusLabel(ordersStatusFilter)}
                          </>
                        )}
                      </p>

                      <ul className="nokam-order-list">
                        {orders.map((order) => {
                          const isExpanded = expandedOrderId === order.id;
                          const canCancel = isOrderEligibleForCancellation(order);
                          const isCancelOpen =
                            canCancel && cancelTargetOrderId === order.id;
                          const detailsId = `nokam-admin-order-details-${order.id}`;
                          const reasonInputId = `nokam-admin-cancel-reason-${order.id}`;
                          const reasonErrorId = `nokam-admin-cancel-error-${order.id}`;

                          return (
                            <li key={order.id} className="nokam-order-card">
                              <div className="nokam-order-card__head">
                                <div>
                                  <p className="nokam-order-card__number">
                                    {order.orderNumber}
                                  </p>
                                  <p
                                    className="nokam-order-card__date"
                                    style={{ fontVariantNumeric: 'tabular-nums' }}
                                  >
                                    {formatGeneratedAt(order.createdAt)}
                                    <span aria-hidden="true"> · </span>
                                    {order.shippingFullName}
                                    <span aria-hidden="true"> · </span>
                                    {order.shippingCity},{' '}
                                    {order.shippingProvince}
                                  </p>
                                  <p
                                    className="nokam-order-card__date"
                                    style={{
                                      fontVariantNumeric: 'tabular-nums',
                                      overflowWrap: 'anywhere',
                                    }}
                                  >
                                    ID: {order.id}
                                  </p>
                                </div>

                                <div className="nokam-order-card__meta">
                                  <span className="nokam-order-status">
                                    {formatAdminOrderStatus(order.status)}
                                  </span>
                                  <span className="nokam-order-card__total">
                                    {formatCurrency(order.total)}
                                  </span>
                                </div>
                              </div>

                              <div
                                className="nokam-order-card__totals"
                                style={{
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  borderTop: 'none',
                                  paddingTop: '0.75rem',
                                }}
                              >
                                <span>
                                  {formatCount(order.items.length)}{' '}
                                  {order.items.length === 1 ? 'item' : 'items'}
                                  <span aria-hidden="true"> · </span>
                                  {order.shippingPhone}
                                </span>

                                <div
                                  style={{
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    alignItems: 'center',
                                    gap: '1rem',
                                  }}
                                >
                                  <button
                                    type="button"
                                    className="nokam-account__text-action"
                                    aria-expanded={isExpanded}
                                    aria-controls={detailsId}
                                    onClick={() =>
                                      handleToggleOrderDetails(order.id)
                                    }
                                    style={{ gap: '0.25rem' }}
                                  >
                                    <span>
                                      {isExpanded
                                        ? 'Hide Details'
                                        : 'View Details'}
                                    </span>
                                    {isExpanded ? (
                                      <ChevronUp
                                        size={15}
                                        strokeWidth={1.6}
                                        aria-hidden="true"
                                      />
                                    ) : (
                                      <ChevronDown
                                        size={15}
                                        strokeWidth={1.6}
                                        aria-hidden="true"
                                      />
                                    )}
                                  </button>

                                  {canCancel && !isCancelOpen && (
                                    <button
                                      type="button"
                                      className="nokam-account__text-action"
                                      disabled={
                                        isCancellingOrder || isOrdersRefreshing
                                      }
                                      onClick={() =>
                                        handleOpenCancelOrder(order)
                                      }
                                      style={{ color: '#842E20' }}
                                    >
                                      Cancel Order
                                    </button>
                                  )}
                                </div>
                              </div>

                              {isExpanded && (
                                <div
                                  id={detailsId}
                                  style={{
                                    marginTop: '0.875rem',
                                    paddingTop: '0.875rem',
                                    borderTop: '1px solid var(--nokam-border)',
                                  }}
                                >
                                  <dl
                                    className="nokam-account__dl"
                                    style={{ borderTop: 'none' }}
                                  >
                                    <MetricRow
                                      label="Customer"
                                      value={order.shippingFullName}
                                    />
                                    <MetricRow
                                      label="Phone"
                                      value={order.shippingPhone}
                                    />
                                    <MetricRow
                                      label="Shipping Address"
                                      value={`${order.shippingAddress}, ${order.shippingCity}, ${order.shippingProvince} ${order.shippingPostalCode}`}
                                    />
                                    <MetricRow
                                      label="Customer ID"
                                      value={order.userId}
                                    />
                                    <MetricRow
                                      label="Updated"
                                      value={formatGeneratedAt(order.updatedAt)}
                                    />
                                    <MetricRow
                                      label="Notes"
                                      value={
                                        order.notes && order.notes.trim()
                                          ? order.notes
                                          : 'None'
                                      }
                                    />
                                  </dl>

                                  <div style={{ marginTop: '1rem' }}>
                                    <p className="nokam-account__panel-kicker">
                                      Order Items
                                    </p>
                                    <ul className="nokam-order-card__items">
                                      {order.items.map((item) => (
                                        <li
                                          key={item.id}
                                          className="nokam-order-card__item"
                                        >
                                          <span>
                                            {item.productName} ({item.weight})
                                            <span aria-hidden="true"> · </span>
                                            SKU {item.sku} ×{' '}
                                            {formatCount(item.quantity)} (
                                            {formatCurrency(item.unitPrice)})
                                          </span>
                                          <span>
                                            {formatCurrency(item.totalPrice)}
                                          </span>
                                        </li>
                                      ))}
                                    </ul>

                                    <div className="nokam-order-card__totals">
                                      <span>
                                        Subtotal:{' '}
                                        {formatCurrency(order.subtotal)}
                                      </span>
                                      <span>
                                        Shipping:{' '}
                                        {order.shippingCost === 0
                                          ? 'Free'
                                          : formatCurrency(order.shippingCost)}
                                      </span>
                                      <span style={{ fontWeight: 600 }}>
                                        Total: {formatCurrency(order.total)}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              )}

                              {isCancelOpen && (
                                <form
                                  className="nokam-account__form nokam-account__form--compact"
                                  style={{
                                    marginTop: '1rem',
                                    paddingTop: '1rem',
                                    borderTop: '1px solid var(--nokam-border)',
                                  }}
                                  noValidate
                                  onSubmit={(event) => {
                                    event.preventDefault();
                                    void handleConfirmCancelOrder(order);
                                  }}
                                >
                                  <p
                                    className="nokam-account__panel-kicker"
                                    style={{ color: '#842E20', margin: 0 }}
                                  >
                                    Confirm Cancellation
                                  </p>
                                  <p
                                    className="nokam-account__aside-copy"
                                    style={{ margin: '0.25rem 0 0.75rem' }}
                                  >
                                    Cancelling {order.orderNumber} will mark it
                                    as cancelled and restore its reserved
                                    inventory units server-side.
                                  </p>

                                  {cancelError && (
                                    <div
                                      id={reasonErrorId}
                                      className="nokam-account__form-error"
                                      role="alert"
                                    >
                                      <AlertCircle
                                        size={16}
                                        strokeWidth={1.6}
                                        aria-hidden="true"
                                        className="nokam-account__inline-icon"
                                      />
                                      <span>{cancelError}</span>
                                    </div>
                                  )}

                                  <div className="nokam-account__field">
                                    <label
                                      htmlFor={reasonInputId}
                                      className="nokam-account__label"
                                    >
                                      Reason (optional, {ADMIN_REASON_MIN_LENGTH}
                                      –{ADMIN_REASON_MAX_LENGTH} characters)
                                    </label>
                                    <textarea
                                      id={reasonInputId}
                                      className="nokam-account__input nokam-checkout__textarea"
                                      rows={3}
                                      maxLength={ADMIN_REASON_MAX_LENGTH}
                                      disabled={isCancellingOrder}
                                      aria-invalid={
                                        cancelError ? true : undefined
                                      }
                                      aria-describedby={
                                        cancelError ? reasonErrorId : undefined
                                      }
                                      value={cancelReason}
                                      onChange={(event) => {
                                        setCancelReason(event.target.value);
                                        if (cancelError) {
                                          setCancelError(null);
                                        }
                                      }}
                                      placeholder="Optional note recorded in the audit log"
                                    />
                                  </div>

                                  <div className="nokam-account__edit-actions">
                                    <button
                                      type="submit"
                                      className="nokam-btn nokam-btn--primary"
                                      disabled={isCancellingOrder}
                                    >
                                      <span>
                                        {isCancellingOrder
                                          ? 'Cancelling...'
                                          : 'Confirm Cancellation'}
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      className="nokam-btn nokam-btn--secondary"
                                      disabled={isCancellingOrder}
                                      onClick={handleDismissCancelOrder}
                                    >
                                      Keep Order
                                    </button>
                                  </div>
                                </form>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </>
                  )}
                </article>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export default AdminPage;
