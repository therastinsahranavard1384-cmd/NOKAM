import {
  useCallback,
  useEffect,
  useMemo,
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
  ADMIN_MAX_LIST_LIMIT,
  ADMIN_REASON_MAX_LENGTH,
  ADMIN_REASON_MIN_LENGTH,
  ADMIN_STOCK_DELTA_MAX,
  ADMIN_STOCK_DELTA_MIN,
  adjustAdminVariantStock,
  fetchAdminAuditLogs,
  fetchAdminCustomers,
  fetchAdminDashboardStats,
  fetchAdminInventory,
  fetchAdminOrders,
  isKnownOrderStatus,
  isOrderEligibleForCancellation,
  transitionAdminOrderToCancelled,
  type AdminApiErrorCode,
  type AdminAuditEntityType,
  type AdminAuditLogRecord,
  type AdminCustomerRecord,
  type AdminDashboardStats,
  type AdminInventoryProductRecord,
  type AdminOrderRecord,
  type AdminOrderStatus,
  type AdminProductVariantRecord,
  type KnownAdminAuditEntityType,
} from '../lib/adminApi';
import { formatOrderStatusLabel, type OrderStatus } from '../lib/orderApi';

/** مشخصات اختیاری صفحه داشبورد ادمین NOKAM (قابل استفاده به‌صورت مستقل یا متصل به مسیریابی آینده) */
export interface AdminPageProps {
  onGoHome?: () => void;
  onOpenAccount?: () => void;
}

type AdminViewState = 'loading' | 'access_denied' | 'error' | 'ready';
type AdminSectionTab =
  | 'overview'
  | 'orders'
  | 'inventory'
  | 'customers'
  | 'audit-logs';
type OrdersViewState = 'idle' | 'loading' | 'error' | 'ready';
type InventoryViewState = 'idle' | 'loading' | 'error' | 'ready';
type CustomersViewState = 'idle' | 'loading' | 'error' | 'ready';
type AuditLogsViewState = 'idle' | 'loading' | 'error' | 'ready';
type CustomerRoleFilter = 'all' | 'customer' | 'admin';
type KnownAuditAction = 'order.cancelled' | 'variant.stock_adjusted';
type AuditActionFilter = 'all' | KnownAuditAction;
type InventoryFilterOption =
  | 'all'
  | 'active'
  | 'inactive'
  | 'low_stock'
  | 'out_of_stock';

const ADMIN_TAB_ORDER: readonly AdminSectionTab[] = [
  'overview',
  'orders',
  'inventory',
  'customers',
  'audit-logs',
];

const AUDIT_ENTITY_TYPE_FILTER_OPTIONS: readonly KnownAdminAuditEntityType[] = [
  'order',
  'product',
  'product_variant',
  'profile',
  'contact_message',
];

const AUDIT_ACTION_FILTER_OPTIONS: readonly KnownAuditAction[] = [
  'order.cancelled',
  'variant.stock_adjusted',
];

const INVENTORY_LOW_STOCK_UPPER_BOUND = 5;
const STOCK_DELTA_INPUT_PATTERN = /^[+-]?\d+$/;

interface ParsedStockDelta {
  status: 'empty' | 'valid' | 'invalid';
  value?: number;
  error?: string;
}

function parseStockDeltaInput(raw: string): ParsedStockDelta {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { status: 'empty' };
  }
  if (!STOCK_DELTA_INPUT_PATTERN.test(trimmed)) {
    return {
      status: 'invalid',
      error: 'Enter a non-zero whole number (for example, 10 or -5).',
    };
  }
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed)) {
    return {
      status: 'invalid',
      error: `Delta must be a whole number between ${ADMIN_STOCK_DELTA_MIN.toLocaleString('en-US')} and ${ADMIN_STOCK_DELTA_MAX.toLocaleString('en-US')}.`,
    };
  }
  if (parsed === 0) {
    return {
      status: 'invalid',
      error: 'Stock adjustment delta cannot be zero.',
    };
  }
  if (parsed < ADMIN_STOCK_DELTA_MIN || parsed > ADMIN_STOCK_DELTA_MAX) {
    return {
      status: 'invalid',
      error: `Delta must be between ${ADMIN_STOCK_DELTA_MIN.toLocaleString('en-US')} and ${ADMIN_STOCK_DELTA_MAX.toLocaleString('en-US')}.`,
    };
  }
  return { status: 'valid', value: parsed };
}

function formatSignedDelta(delta: number): string {
  return delta > 0 ? `+${formatCount(delta)}` : formatCount(delta);
}

function formatSafeCustomerField(
  value: string | null | undefined,
  fallback: string
): string {
  if (typeof value !== 'string') {
    return fallback;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function formatCustomerRoleLabel(role: AdminCustomerRecord['role']): string {
  return role === 'admin' ? 'Admin' : 'Customer';
}

function formatSafeAuditText(
  value: string | null | undefined,
  fallback: string
): string {
  if (typeof value !== 'string') {
    return fallback;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function formatAuditEntityTypeLabel(entityType: AdminAuditEntityType): string {
  switch (entityType) {
    case 'order':
      return 'Order';
    case 'product':
      return 'Product';
    case 'product_variant':
      return 'Product Variant';
    case 'profile':
      return 'Profile';
    case 'contact_message':
      return 'Contact Message';
    default:
      return 'Unknown Entity';
  }
}

function formatAuditActionLabel(action: string): string {
  switch (action) {
    case 'order.cancelled':
      return 'Order Cancelled';
    case 'variant.stock_adjusted':
      return 'Variant Stock Adjusted';
    default: {
      const trimmed = action.trim();
      return trimmed.length > 0 ? `Action: ${trimmed}` : 'Unknown Action';
    }
  }
}

function formatAuditOrderStatusValue(raw: unknown): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }
  return ORDER_STATUS_FILTER_OPTIONS.includes(trimmed as OrderStatus)
    ? formatOrderStatusLabel(trimmed as OrderStatus)
    : trimmed;
}

interface AuditMetadataEntry {
  label: string;
  value: string;
}

/**
 * استخراج صرفاً فیلدهای مجاز (Allowlisted) برای اکشن‌های شناخته‌شده؛
 * متادیتای دلخواه یا اکشن‌های ناشناخته هرگز به‌صورت خام یا HTML نمایش داده نمی‌شوند.
 */
function extractSafeAuditMetadata(
  action: string,
  metadata: Record<string, unknown>
): AuditMetadataEntry[] {
  const entries: AuditMetadataEntry[] = [];

  if (action === 'order.cancelled') {
    const orderNumber =
      typeof metadata.order_number === 'string'
        ? metadata.order_number.trim()
        : '';
    if (orderNumber.length > 0) {
      entries.push({ label: 'Order Number', value: orderNumber });
    }

    const previousStatus = formatAuditOrderStatusValue(metadata.previous_status);
    if (previousStatus) {
      entries.push({ label: 'Previous Status', value: previousStatus });
    }

    const nextStatus = formatAuditOrderStatusValue(metadata.next_status);
    if (nextStatus) {
      entries.push({ label: 'Next Status', value: nextStatus });
    }

    if (typeof metadata.all_items_restored === 'boolean') {
      entries.push({
        label: 'All Items Restored',
        value: metadata.all_items_restored ? 'Yes' : 'No',
      });
    }

    if (
      typeof metadata.restocked_units === 'number' &&
      Number.isFinite(metadata.restocked_units)
    ) {
      entries.push({
        label: 'Restocked Units',
        value: formatCount(metadata.restocked_units),
      });
    }
  } else if (action === 'variant.stock_adjusted') {
    const sku = typeof metadata.sku === 'string' ? metadata.sku.trim() : '';
    if (sku.length > 0) {
      entries.push({ label: 'SKU', value: sku });
    }

    if (
      typeof metadata.previous_stock === 'number' &&
      Number.isFinite(metadata.previous_stock)
    ) {
      entries.push({
        label: 'Previous Stock',
        value: formatCount(metadata.previous_stock),
      });
    }

    if (
      typeof metadata.delta === 'number' &&
      Number.isFinite(metadata.delta)
    ) {
      entries.push({
        label: 'Delta',
        value: formatSignedDelta(metadata.delta),
      });
    }

    if (
      typeof metadata.new_stock === 'number' &&
      Number.isFinite(metadata.new_stock)
    ) {
      entries.push({
        label: 'New Stock',
        value: formatCount(metadata.new_stock),
      });
    }
  }

  return entries;
}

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
 * داشبورد ادمین NOKAM Coffee Roasters (بخش‌های Overview، Orders و Inventory).
 * - اعتبارسنجی دسترسی ادمین منحصراً با فراخوانی واقعی fetchAdminDashboardStats() انجام می‌شود.
 * - به مقدار سمت کلاینت profile.role هرگز برای اعطای دسترسی اعتماد نمی‌شود.
 * - در هر خطای دسترسی یا تغییر نشست در Overview، Orders یا Inventory، تمام داده‌ها پاک شده و دسترسی بسته می‌شود (Fail-Closed).
 * - لغو سفارش فقط برای pending_payment و منحصراً از طریق transitionAdminOrderToCancelled() انجام می‌شود.
 * - تعدیل موجودی منحصراً از طریق adjustAdminVariantStock() با دلیل اجباری و محافظت از موجودی منفی انجام می‌شود.
 * - تمام اعداد، سفارش‌ها و موجودی مستقیماً از پایگاه‌داده متصل دریافت می‌شوند (بدون داده آزمایشی یا ساختگی).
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
  const inventoryTabRef = useRef<HTMLButtonElement | null>(null);
  const customersTabRef = useRef<HTMLButtonElement | null>(null);
  const auditLogsTabRef = useRef<HTMLButtonElement | null>(null);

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

  // وضعیت بخش Inventory
  const [inventoryState, setInventoryState] =
    useState<InventoryViewState>('idle');
  const [inventoryProducts, setInventoryProducts] = useState<
    AdminInventoryProductRecord[]
  >([]);
  const [inventoryVerifiedUserId, setInventoryVerifiedUserId] = useState<
    string | null
  >(null);
  const [inventoryErrorMessage, setInventoryErrorMessage] = useState<
    string | null
  >(null);
  const [isInventoryRefreshing, setIsInventoryRefreshing] =
    useState<boolean>(false);
  const [inventoryReloadTick, setInventoryReloadTick] = useState<number>(0);
  const [inventorySearchQuery, setInventorySearchQuery] = useState<string>('');
  const [inventoryFilter, setInventoryFilter] =
    useState<InventoryFilterOption>('all');

  // وضعیت فرم تعدیل موجودی
  const [adjustTargetVariantId, setAdjustTargetVariantId] = useState<
    string | null
  >(null);
  const [adjustDeltaInput, setAdjustDeltaInput] = useState<string>('');
  const [adjustReason, setAdjustReason] = useState<string>('');
  const [adjustDeltaError, setAdjustDeltaError] = useState<string | null>(null);
  const [adjustReasonError, setAdjustReasonError] = useState<string | null>(
    null
  );
  const [adjustFormError, setAdjustFormError] = useState<string | null>(null);
  const [adjustFeedback, setAdjustFeedback] = useState<string | null>(null);
  const [isAdjustingStock, setIsAdjustingStock] = useState<boolean>(false);

  // وضعیت بخش Customers (فقط‌خواندنی و مستقل)
  const [customersState, setCustomersState] =
    useState<CustomersViewState>('idle');
  const [customers, setCustomers] = useState<AdminCustomerRecord[]>([]);
  const [customersVerifiedUserId, setCustomersVerifiedUserId] = useState<
    string | null
  >(null);
  const [customersErrorMessage, setCustomersErrorMessage] = useState<
    string | null
  >(null);
  const [isCustomersRefreshing, setIsCustomersRefreshing] =
    useState<boolean>(false);
  const [customersRoleFilter, setCustomersRoleFilter] =
    useState<CustomerRoleFilter>('all');
  const [customersSearchQuery, setCustomersSearchQuery] = useState<string>('');
  const [customersReloadTick, setCustomersReloadTick] = useState<number>(0);

  // وضعیت بخش Audit Logs (فقط‌خواندنی و مستقل)
  const [auditLogsState, setAuditLogsState] =
    useState<AuditLogsViewState>('idle');
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogRecord[]>([]);
  const [auditLogsVerifiedUserId, setAuditLogsVerifiedUserId] = useState<
    string | null
  >(null);
  const [auditLogsErrorMessage, setAuditLogsErrorMessage] = useState<
    string | null
  >(null);
  const [isAuditLogsRefreshing, setIsAuditLogsRefreshing] =
    useState<boolean>(false);
  const [auditLogsEntityTypeFilter, setAuditLogsEntityTypeFilter] = useState<
    KnownAdminAuditEntityType | 'all'
  >('all');
  const [auditLogsActionFilter, setAuditLogsActionFilter] =
    useState<AuditActionFilter>('all');
  const [auditLogsSearchQuery, setAuditLogsSearchQuery] = useState<string>('');
  const [auditLogsReloadTick, setAuditLogsReloadTick] = useState<number>(0);

  const userId = user?.id ?? null;
  const activeUserIdRef = useRef<string | null>(userId);
  const isMountedRef = useRef<boolean>(true);
  const isConfiguredRef = useRef<boolean>(isConfigured);
  const sessionEpochRef = useRef<number>(0);
  const cancelRequestIdRef = useRef<number>(0);
  const overviewRequestIdRef = useRef<number>(0);
  const inventoryRequestIdRef = useRef<number>(0);
  const adjustStockRequestIdRef = useRef<number>(0);
  const customersRequestIdRef = useRef<number>(0);
  const auditLogsRequestIdRef = useRef<number>(0);
  const isCancellingRef = useRef<boolean>(false);
  const isAdjustingStockRef = useRef<boolean>(false);
  const isCustomersRefreshingRef = useRef<boolean>(false);
  const isAuditLogsRefreshingRef = useRef<boolean>(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      sessionEpochRef.current += 1;
      cancelRequestIdRef.current += 1;
      overviewRequestIdRef.current += 1;
      inventoryRequestIdRef.current += 1;
      adjustStockRequestIdRef.current += 1;
      customersRequestIdRef.current += 1;
      auditLogsRequestIdRef.current += 1;
      isCancellingRef.current = false;
      isAdjustingStockRef.current = false;
      isCustomersRefreshingRef.current = false;
      isAuditLogsRefreshingRef.current = false;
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

  const clearInventoryData = useCallback(
    (clearFeedback = true, clearFilters = false) => {
      setInventoryProducts([]);
      setInventoryVerifiedUserId(null);
      setInventoryErrorMessage(null);
      setAdjustTargetVariantId(null);
      setAdjustDeltaInput('');
      setAdjustReason('');
      setAdjustDeltaError(null);
      setAdjustReasonError(null);
      setAdjustFormError(null);
      if (clearFeedback) {
        setAdjustFeedback(null);
      }
      if (clearFilters) {
        setInventorySearchQuery('');
        setInventoryFilter('all');
      }
    },
    []
  );

  const clearCustomersData = useCallback((clearFilters = false) => {
    setCustomers([]);
    setCustomersVerifiedUserId(null);
    setCustomersErrorMessage(null);
    if (clearFilters) {
      setCustomersSearchQuery('');
      setCustomersRoleFilter('all');
    }
  }, []);

  const clearAuditLogsData = useCallback((clearFilters = false) => {
    setAuditLogs([]);
    setAuditLogsVerifiedUserId(null);
    setAuditLogsErrorMessage(null);
    if (clearFilters) {
      setAuditLogsSearchQuery('');
      setAuditLogsEntityTypeFilter('all');
      setAuditLogsActionFilter('all');
    }
  }, []);

  const lockOutAdminPanel = useCallback(
    (code: AdminApiErrorCode, message: string) => {
      sessionEpochRef.current += 1;
      cancelRequestIdRef.current += 1;
      overviewRequestIdRef.current += 1;
      inventoryRequestIdRef.current += 1;
      adjustStockRequestIdRef.current += 1;
      customersRequestIdRef.current += 1;
      auditLogsRequestIdRef.current += 1;
      isCancellingRef.current = false;
      isAdjustingStockRef.current = false;
      isCustomersRefreshingRef.current = false;
      isAuditLogsRefreshingRef.current = false;
      setStats(null);
      setVerifiedUserId(null);
      setOverviewStatsError(null);
      setOverviewRefreshTick(0);
      clearOrdersData(true);
      setOrdersState('idle');
      clearInventoryData(true, true);
      setInventoryState('idle');
      clearCustomersData(true);
      setCustomersState('idle');
      clearAuditLogsData(true);
      setAuditLogsState('idle');
      setIsRefreshing(false);
      setIsOrdersRefreshing(false);
      setIsCancellingOrder(false);
      setIsInventoryRefreshing(false);
      setIsAdjustingStock(false);
      setIsCustomersRefreshing(false);
      setIsAuditLogsRefreshing(false);
      setErrorCode(code);
      setErrorMessage(message);
      setViewState(isAccessDeniedError(code) ? 'access_denied' : 'error');
    },
    [
      clearOrdersData,
      clearInventoryData,
      clearCustomersData,
      clearAuditLogsData,
    ]
  );

  // پاک‌سازی کامل داده‌ها و باطل‌سازی توکن‌های درخواست در تغییر کاربر (از جمله A → B → A)، خروج یا تغییر پیکربندی
  useEffect(() => {
    sessionEpochRef.current += 1;
    cancelRequestIdRef.current += 1;
    overviewRequestIdRef.current += 1;
    inventoryRequestIdRef.current += 1;
    adjustStockRequestIdRef.current += 1;
    customersRequestIdRef.current += 1;
    auditLogsRequestIdRef.current += 1;
    isCancellingRef.current = false;
    isAdjustingStockRef.current = false;
    isCustomersRefreshingRef.current = false;
    isAuditLogsRefreshingRef.current = false;
    activeUserIdRef.current = userId;
    isConfiguredRef.current = isConfigured;
    setOverviewRefreshTick(0);
    setOverviewStatsError(null);
    clearOrdersData(true);
    setOrdersState('idle');
    clearInventoryData(true, true);
    setInventoryState('idle');
    clearCustomersData(true);
    setCustomersState('idle');
    clearAuditLogsData(true);
    setAuditLogsState('idle');
    setIsOrdersRefreshing(false);
    setIsCancellingOrder(false);
    setIsInventoryRefreshing(false);
    setIsAdjustingStock(false);
    setIsCustomersRefreshing(false);
    setIsAuditLogsRefreshing(false);

    return () => {
      sessionEpochRef.current += 1;
      cancelRequestIdRef.current += 1;
      overviewRequestIdRef.current += 1;
      inventoryRequestIdRef.current += 1;
      adjustStockRequestIdRef.current += 1;
      customersRequestIdRef.current += 1;
      auditLogsRequestIdRef.current += 1;
      isCancellingRef.current = false;
      isAdjustingStockRef.current = false;
      isCustomersRefreshingRef.current = false;
      isAuditLogsRefreshingRef.current = false;
    };
  }, [
    userId,
    isConfigured,
    isInitializing,
    clearOrdersData,
    clearInventoryData,
    clearCustomersData,
    clearAuditLogsData,
  ]);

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
          auditLogsRequestIdRef.current += 1;
          isAuditLogsRefreshingRef.current = false;
          setStats(null);
          setVerifiedUserId(null);
          clearOrdersData(true);
          setOrdersState('idle');
          clearAuditLogsData(true);
          setAuditLogsState('idle');
          setIsAuditLogsRefreshing(false);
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
        auditLogsRequestIdRef.current += 1;
        isAuditLogsRefreshingRef.current = false;
        setStats(null);
        setVerifiedUserId(null);
        clearOrdersData(true);
        setOrdersState('idle');
        clearAuditLogsData(true);
        setAuditLogsState('idle');
        setIsAuditLogsRefreshing(false);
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
    clearAuditLogsData,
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

  // دریافت فهرست واقعی موجودی (محصولات و واریانت‌های فعال و غیرفعال) هنگام فعال بودن تب Inventory
  useEffect(() => {
    if (
      effectiveViewState !== 'ready' ||
      !isSessionMatched ||
      !userId ||
      activeTab !== 'inventory'
    ) {
      return;
    }

    inventoryRequestIdRef.current += 1;
    const requestInventoryId = inventoryRequestIdRef.current;
    const requestSessionEpoch = sessionEpochRef.current;
    let isCancelled = false;

    const isRequestCurrent = () =>
      !isCancelled &&
      isMountedRef.current &&
      isConfiguredRef.current &&
      activeUserIdRef.current === userId &&
      inventoryRequestIdRef.current === requestInventoryId &&
      sessionEpochRef.current === requestSessionEpoch;

    const loadInventory = async () => {
      setInventoryProducts([]);
      setInventoryVerifiedUserId(null);
      setInventoryErrorMessage(null);
      setAdjustTargetVariantId(null);
      setAdjustDeltaInput('');
      setAdjustReason('');
      setAdjustDeltaError(null);
      setAdjustReasonError(null);
      setAdjustFormError(null);
      setInventoryState('loading');
      setIsInventoryRefreshing(true);

      try {
        const result = await fetchAdminInventory({
          expectedUserId: userId,
        });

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

          setInventoryProducts([]);
          setInventoryVerifiedUserId(null);
          setInventoryErrorMessage(result.error);
          setInventoryState('error');
          return;
        }

        setInventoryProducts(result.products);
        setInventoryVerifiedUserId(userId);
        setInventoryErrorMessage(null);
        setInventoryState('ready');
      } catch {
        if (!isRequestCurrent()) {
          return;
        }
        setInventoryProducts([]);
        setInventoryVerifiedUserId(null);
        setInventoryErrorMessage(
          'Unable to load inventory right now. Please try again.'
        );
        setInventoryState('error');
      } finally {
        if (isRequestCurrent()) {
          setIsInventoryRefreshing(false);
        }
      }
    };

    void loadInventory();

    return () => {
      isCancelled = true;
    };
  }, [
    effectiveViewState,
    isSessionMatched,
    activeTab,
    inventoryReloadTick,
    userId,
    lockOutAdminPanel,
  ]);

  // دریافت فهرست فقط‌خواندنی مشتریان هنگام فعال بودن تب Customers و تأیید دسترسی ادمین
  useEffect(() => {
    if (
      effectiveViewState !== 'ready' ||
      !isSessionMatched ||
      !userId ||
      activeTab !== 'customers'
    ) {
      return;
    }

    customersRequestIdRef.current += 1;
    const requestCustomersId = customersRequestIdRef.current;
    const requestSessionEpoch = sessionEpochRef.current;
    let isCancelled = false;

    const isRequestCurrent = () =>
      !isCancelled &&
      isMountedRef.current &&
      isConfiguredRef.current &&
      activeUserIdRef.current === userId &&
      customersRequestIdRef.current === requestCustomersId &&
      sessionEpochRef.current === requestSessionEpoch;

    const loadCustomers = async () => {
      isCustomersRefreshingRef.current = true;
      setCustomers([]);
      setCustomersVerifiedUserId(null);
      setCustomersErrorMessage(null);
      setCustomersState('loading');
      setIsCustomersRefreshing(true);

      try {
        const result = await fetchAdminCustomers({
          role: customersRoleFilter,
          limit: ADMIN_MAX_LIST_LIMIT,
          expectedUserId: userId,
        });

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

          setCustomers([]);
          setCustomersVerifiedUserId(null);
          setCustomersErrorMessage(result.error);
          setCustomersState('error');
          return;
        }

        setCustomers(result.customers);
        setCustomersVerifiedUserId(userId);
        setCustomersErrorMessage(null);
        setCustomersState('ready');
      } catch {
        if (!isRequestCurrent()) {
          return;
        }
        setCustomers([]);
        setCustomersVerifiedUserId(null);
        setCustomersErrorMessage(
          'Unable to load customer profiles right now. Please try again.'
        );
        setCustomersState('error');
      } finally {
        if (customersRequestIdRef.current === requestCustomersId) {
          isCustomersRefreshingRef.current = false;
        }
        if (isRequestCurrent()) {
          setIsCustomersRefreshing(false);
        }
      }
    };

    void loadCustomers();

    return () => {
      isCancelled = true;
      if (customersRequestIdRef.current === requestCustomersId) {
        isCustomersRefreshingRef.current = false;
      }
    };
  }, [
    effectiveViewState,
    isSessionMatched,
    activeTab,
    customersRoleFilter,
    customersReloadTick,
    userId,
    lockOutAdminPanel,
  ]);

  // دریافت فقط‌خواندنی لاگ‌های ممیزی هنگام فعال بودن تب Audit Logs و تأیید دسترسی ادمین
  useEffect(() => {
    if (
      effectiveViewState !== 'ready' ||
      !isSessionMatched ||
      !userId ||
      activeTab !== 'audit-logs'
    ) {
      return;
    }

    if (isAuditLogsRefreshingRef.current) {
      return;
    }

    auditLogsRequestIdRef.current += 1;
    const requestAuditLogsId = auditLogsRequestIdRef.current;
    const requestSessionEpoch = sessionEpochRef.current;
    let isCancelled = false;

    const isRequestCurrent = () =>
      !isCancelled &&
      isMountedRef.current &&
      isConfiguredRef.current &&
      activeUserIdRef.current === userId &&
      auditLogsRequestIdRef.current === requestAuditLogsId &&
      sessionEpochRef.current === requestSessionEpoch;

    const loadAuditLogs = async () => {
      // قفل همگام پیش از اولین await برای جلوگیری از درخواست تکراری
      isAuditLogsRefreshingRef.current = true;
      setAuditLogs([]);
      setAuditLogsVerifiedUserId(null);
      setAuditLogsErrorMessage(null);
      setAuditLogsState('loading');
      setIsAuditLogsRefreshing(true);

      try {
        const result = await fetchAdminAuditLogs({
          entityType: auditLogsEntityTypeFilter,
          ...(auditLogsActionFilter !== 'all'
            ? { action: auditLogsActionFilter }
            : {}),
          limit: ADMIN_MAX_LIST_LIMIT,
          expectedUserId: userId,
        });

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

          setAuditLogs([]);
          setAuditLogsVerifiedUserId(null);
          setAuditLogsErrorMessage(result.error);
          setAuditLogsState('error');
          return;
        }

        setAuditLogs(result.logs);
        setAuditLogsVerifiedUserId(userId);
        setAuditLogsErrorMessage(null);
        setAuditLogsState('ready');
      } catch {
        if (!isRequestCurrent()) {
          return;
        }
        setAuditLogs([]);
        setAuditLogsVerifiedUserId(null);
        setAuditLogsErrorMessage(
          'Unable to load audit logs right now. Please try again.'
        );
        setAuditLogsState('error');
      } finally {
        if (auditLogsRequestIdRef.current === requestAuditLogsId) {
          isAuditLogsRefreshingRef.current = false;
        }
        if (isRequestCurrent()) {
          setIsAuditLogsRefreshing(false);
        }
      }
    };

    void loadAuditLogs();

    return () => {
      isCancelled = true;
      if (auditLogsRequestIdRef.current === requestAuditLogsId) {
        isAuditLogsRefreshingRef.current = false;
      }
    };
  }, [
    effectiveViewState,
    isSessionMatched,
    activeTab,
    auditLogsEntityTypeFilter,
    auditLogsActionFilter,
    auditLogsReloadTick,
    userId,
    lockOutAdminPanel,
  ]);

  const handleRetryOverview = useCallback(() => {
    if (
      isInitializing ||
      isRefreshing ||
      isCancellingRef.current ||
      isCancellingOrder ||
      isAdjustingStockRef.current ||
      isAdjustingStock
    ) {
      return;
    }
    overviewRequestIdRef.current += 1;
    inventoryRequestIdRef.current += 1;
    customersRequestIdRef.current += 1;
    auditLogsRequestIdRef.current += 1;
    isCustomersRefreshingRef.current = false;
    isAuditLogsRefreshingRef.current = false;
    setStats(null);
    setVerifiedUserId(null);
    setOverviewStatsError(null);
    setOverviewRefreshTick(0);
    clearOrdersData(true);
    setOrdersState('idle');
    clearInventoryData(true, false);
    setInventoryState('idle');
    clearCustomersData(false);
    setCustomersState('idle');
    clearAuditLogsData(false);
    setAuditLogsState('idle');
    setIsCustomersRefreshing(false);
    setIsAuditLogsRefreshing(false);
    setErrorCode(null);
    setErrorMessage(null);
    setViewState('loading');
    setReloadTick((tick) => tick + 1);
  }, [
    isInitializing,
    isRefreshing,
    isCancellingOrder,
    isAdjustingStock,
    clearOrdersData,
    clearInventoryData,
    clearCustomersData,
    clearAuditLogsData,
  ]);

  const handleRefreshOrders = useCallback(() => {
    if (
      isInitializing ||
      isOrdersRefreshing ||
      isCancellingRef.current ||
      isCancellingOrder ||
      isAdjustingStockRef.current ||
      isAdjustingStock
    ) {
      return;
    }
    clearOrdersData(true);
    setOrdersState('loading');
    setOrdersReloadTick((tick) => tick + 1);
  }, [
    isInitializing,
    isOrdersRefreshing,
    isCancellingOrder,
    isAdjustingStock,
    clearOrdersData,
  ]);

  const handleRefreshInventory = useCallback(() => {
    if (
      isInitializing ||
      isInventoryRefreshing ||
      isCancellingRef.current ||
      isCancellingOrder ||
      isAdjustingStockRef.current ||
      isAdjustingStock
    ) {
      return;
    }
    clearInventoryData(true, false);
    setInventoryState('loading');
    setInventoryReloadTick((tick) => tick + 1);
  }, [
    isInitializing,
    isInventoryRefreshing,
    isCancellingOrder,
    isAdjustingStock,
    clearInventoryData,
  ]);

  const handleRefreshCustomers = useCallback(() => {
    if (
      isInitializing ||
      isCustomersRefreshingRef.current ||
      isCustomersRefreshing ||
      isCancellingRef.current ||
      isCancellingOrder ||
      isAdjustingStockRef.current ||
      isAdjustingStock
    ) {
      return;
    }
    clearCustomersData(false);
    setCustomersState('loading');
    setCustomersReloadTick((tick) => tick + 1);
  }, [
    isInitializing,
    isCustomersRefreshing,
    isCancellingOrder,
    isAdjustingStock,
    clearCustomersData,
  ]);

  const handleCustomersRoleFilterChange = (nextValue: string) => {
    const valid =
      nextValue === 'all' || nextValue === 'customer' || nextValue === 'admin';
    if (
      !valid ||
      isCustomersRefreshingRef.current ||
      isCustomersRefreshing ||
      isCancellingRef.current ||
      isCancellingOrder ||
      isAdjustingStockRef.current ||
      isAdjustingStock
    ) {
      return;
    }
    clearCustomersData(false);
    setCustomersState('loading');
    setCustomersRoleFilter(nextValue as CustomerRoleFilter);
  };

  const handleRefreshAuditLogs = useCallback(() => {
    if (
      isInitializing ||
      isAuditLogsRefreshingRef.current ||
      isAuditLogsRefreshing ||
      isCancellingRef.current ||
      isCancellingOrder ||
      isAdjustingStockRef.current ||
      isAdjustingStock
    ) {
      return;
    }
    clearAuditLogsData(false);
    setAuditLogsState('loading');
    setAuditLogsReloadTick((tick) => tick + 1);
  }, [
    isInitializing,
    isAuditLogsRefreshing,
    isCancellingOrder,
    isAdjustingStock,
    clearAuditLogsData,
  ]);

  const handleAuditLogsEntityTypeFilterChange = (nextValue: string) => {
    const valid =
      nextValue === 'all' ||
      AUDIT_ENTITY_TYPE_FILTER_OPTIONS.includes(
        nextValue as KnownAdminAuditEntityType
      );
    if (
      !valid ||
      isAuditLogsRefreshingRef.current ||
      isAuditLogsRefreshing ||
      isCancellingRef.current ||
      isCancellingOrder ||
      isAdjustingStockRef.current ||
      isAdjustingStock
    ) {
      return;
    }
    clearAuditLogsData(false);
    setAuditLogsState('loading');
    setAuditLogsEntityTypeFilter(
      nextValue as KnownAdminAuditEntityType | 'all'
    );
  };

  const handleAuditLogsActionFilterChange = (nextValue: string) => {
    const valid =
      nextValue === 'all' ||
      AUDIT_ACTION_FILTER_OPTIONS.includes(nextValue as KnownAuditAction);
    if (
      !valid ||
      isAuditLogsRefreshingRef.current ||
      isAuditLogsRefreshing ||
      isCancellingRef.current ||
      isCancellingOrder ||
      isAdjustingStockRef.current ||
      isAdjustingStock
    ) {
      return;
    }
    clearAuditLogsData(false);
    setAuditLogsState('loading');
    setAuditLogsActionFilter(nextValue as AuditActionFilter);
  };

  const handleClearAuditLogsFilters = () => {
    const hasServerFilter =
      auditLogsEntityTypeFilter !== 'all' || auditLogsActionFilter !== 'all';
    if (!hasServerFilter) {
      setAuditLogsSearchQuery('');
      return;
    }
    if (
      isAuditLogsRefreshingRef.current ||
      isAuditLogsRefreshing ||
      isCancellingRef.current ||
      isCancellingOrder ||
      isAdjustingStockRef.current ||
      isAdjustingStock
    ) {
      return;
    }
    clearAuditLogsData(true);
    setAuditLogsState('loading');
  };

  const handleHeaderRefresh = useCallback(() => {
    if (activeTab === 'orders') {
      handleRefreshOrders();
      return;
    }
    if (activeTab === 'inventory') {
      handleRefreshInventory();
      return;
    }
    if (activeTab === 'customers') {
      handleRefreshCustomers();
      return;
    }
    if (activeTab === 'audit-logs') {
      handleRefreshAuditLogs();
      return;
    }
    handleRetryOverview();
  }, [
    activeTab,
    handleRefreshOrders,
    handleRefreshInventory,
    handleRefreshCustomers,
    handleRefreshAuditLogs,
    handleRetryOverview,
  ]);

  const switchTab = useCallback(
    (nextTab: AdminSectionTab) => {
      if (
        nextTab === activeTab ||
        isCancellingRef.current ||
        isCancellingOrder ||
        isAdjustingStockRef.current ||
        isAdjustingStock
      ) {
        return;
      }
      setActiveTab(nextTab);
      if (nextTab === 'orders') {
        clearOrdersData(true);
        setOrdersState('loading');
      } else if (nextTab === 'inventory') {
        clearInventoryData(true, false);
        setInventoryState('loading');
      } else if (nextTab === 'customers') {
        clearCustomersData(false);
        setCustomersState('loading');
      } else if (nextTab === 'audit-logs') {
        clearAuditLogsData(false);
        setAuditLogsState('loading');
      }
    },
    [
      activeTab,
      isCancellingOrder,
      isAdjustingStock,
      clearOrdersData,
      clearInventoryData,
      clearCustomersData,
      clearAuditLogsData,
    ]
  );

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    currentTab: AdminSectionTab
  ) => {
    const currentIndex = ADMIN_TAB_ORDER.indexOf(currentTab);
    let nextTab: AdminSectionTab | null = null;

    if (event.key === 'ArrowRight') {
      nextTab = ADMIN_TAB_ORDER[(currentIndex + 1) % ADMIN_TAB_ORDER.length];
    } else if (event.key === 'ArrowLeft') {
      nextTab =
        ADMIN_TAB_ORDER[
          (currentIndex - 1 + ADMIN_TAB_ORDER.length) % ADMIN_TAB_ORDER.length
        ];
    } else if (event.key === 'Home') {
      nextTab = ADMIN_TAB_ORDER[0];
    } else if (event.key === 'End') {
      nextTab = ADMIN_TAB_ORDER[ADMIN_TAB_ORDER.length - 1];
    }

    if (!nextTab) {
      return;
    }

    event.preventDefault();
    if (nextTab !== activeTab) {
      switchTab(nextTab);
    }
    const targetRef =
      nextTab === 'overview'
        ? overviewTabRef
        : nextTab === 'orders'
        ? ordersTabRef
        : nextTab === 'inventory'
        ? inventoryTabRef
        : nextTab === 'customers'
        ? customersTabRef
        : auditLogsTabRef;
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
      isCancellingOrder ||
      isAdjustingStockRef.current ||
      isAdjustingStock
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
      isCancellingOrder ||
      isAdjustingStockRef.current ||
      isAdjustingStock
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
    if (
      isCancellingRef.current ||
      isCancellingOrder ||
      isAdjustingStockRef.current ||
      isAdjustingStock
    ) {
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
      isAdjustingStockRef.current ||
      isAdjustingStock ||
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

  const handleOpenAdjustStock = (variant: AdminProductVariantRecord) => {
    if (
      isInventoryRefreshing ||
      isCancellingRef.current ||
      isCancellingOrder ||
      isAdjustingStockRef.current ||
      isAdjustingStock
    ) {
      return;
    }
    setAdjustFeedback(null);
    setAdjustDeltaInput('');
    setAdjustReason('');
    setAdjustDeltaError(null);
    setAdjustReasonError(null);
    setAdjustFormError(null);
    setAdjustTargetVariantId(variant.id);
  };

  const handleDismissAdjustStock = () => {
    if (isAdjustingStockRef.current || isAdjustingStock) {
      return;
    }
    setAdjustTargetVariantId(null);
    setAdjustDeltaInput('');
    setAdjustReason('');
    setAdjustDeltaError(null);
    setAdjustReasonError(null);
    setAdjustFormError(null);
  };

  const handleConfirmAdjustStock = async (
    product: AdminInventoryProductRecord,
    variant: AdminProductVariantRecord
  ) => {
    if (
      isAdjustingStockRef.current ||
      isAdjustingStock ||
      isCancellingRef.current ||
      isCancellingOrder ||
      isInventoryRefreshing ||
      !isSessionMatched ||
      !userId
    ) {
      return;
    }

    const parsedDelta = parseStockDeltaInput(adjustDeltaInput);
    const trimmedReason = adjustReason.trim();
    let nextDeltaError: string | null = null;
    let nextReasonError: string | null = null;

    if (parsedDelta.status === 'empty') {
      nextDeltaError = 'Enter a non-zero whole number adjustment.';
    } else if (parsedDelta.status === 'invalid') {
      nextDeltaError =
        parsedDelta.error ?? 'Enter a valid non-zero whole number.';
    } else {
      const expectedStock = variant.stock + parsedDelta.value!;
      if (!Number.isSafeInteger(expectedStock)) {
        nextDeltaError =
          'Resulting stock count exceeds the supported integer range.';
      } else if (expectedStock < 0) {
        nextDeltaError = `Adjustment cannot reduce stock below zero (resulting stock would be ${formatCount(
          expectedStock
        )}).`;
      }
    }

    if (
      trimmedReason.length < ADMIN_REASON_MIN_LENGTH ||
      trimmedReason.length > ADMIN_REASON_MAX_LENGTH
    ) {
      nextReasonError = `Reason must be between ${ADMIN_REASON_MIN_LENGTH} and ${ADMIN_REASON_MAX_LENGTH} characters.`;
    }

    setAdjustDeltaError(nextDeltaError);
    setAdjustReasonError(nextReasonError);
    setAdjustFormError(null);

    if (
      nextDeltaError ||
      nextReasonError ||
      parsedDelta.status !== 'valid' ||
      parsedDelta.value === undefined
    ) {
      return;
    }

    // قفل همگام پیش از اولین await تا ارسال تکراری در یک تیک رندر مسدود شود
    isAdjustingStockRef.current = true;
    const requestUserId = userId;
    const requestSessionEpoch = sessionEpochRef.current;
    adjustStockRequestIdRef.current += 1;
    const requestAdjustId = adjustStockRequestIdRef.current;
    const deltaValue = parsedDelta.value;

    const isAdjustRequestCurrent = () =>
      isMountedRef.current &&
      isConfiguredRef.current &&
      activeUserIdRef.current === requestUserId &&
      sessionEpochRef.current === requestSessionEpoch &&
      adjustStockRequestIdRef.current === requestAdjustId;

    setIsAdjustingStock(true);
    setAdjustFeedback(null);

    try {
      const result = await adjustAdminVariantStock({
        variantId: variant.id,
        delta: deltaValue,
        reason: trimmedReason,
        expectedUserId: requestUserId,
      });

      if (!isAdjustRequestCurrent()) {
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

        setAdjustFormError(result.error);
        return;
      }

      const adjustment = result.result;
      setAdjustTargetVariantId(null);
      setAdjustDeltaInput('');
      setAdjustReason('');
      setAdjustDeltaError(null);
      setAdjustReasonError(null);
      setAdjustFormError(null);
      setAdjustFeedback(
        `Stock updated for ${product.name} (${variant.weight}, SKU ${
          adjustment.sku
        }): ${formatCount(adjustment.previousStock)} → ${formatCount(
          adjustment.newStock
        )} (${formatSignedDelta(adjustment.delta)}).`
      );
      // ابطال و دریافت مجدد موجودی و آمار Overview پس از تعدیل موفق
      setStats(null);
      setOverviewStatsError(null);
      setOverviewRefreshTick((tick) => tick + 1);
      setInventoryReloadTick((tick) => tick + 1);
    } catch {
      if (!isAdjustRequestCurrent()) {
        return;
      }
      setAdjustFormError(
        'Unable to adjust variant stock right now. Please try again.'
      );
    } finally {
      if (adjustStockRequestIdRef.current === requestAdjustId) {
        isAdjustingStockRef.current = false;
      }
      if (
        isMountedRef.current &&
        sessionEpochRef.current === requestSessionEpoch &&
        adjustStockRequestIdRef.current === requestAdjustId
      ) {
        setIsAdjustingStock(false);
      }
    }
  };

  const filteredInventoryProducts = useMemo(() => {
    const query = inventorySearchQuery.trim().toLowerCase();

    return inventoryProducts
      .map((product) => {
        const productMatchesQuery =
          query.length === 0 ||
          product.name.toLowerCase().includes(query) ||
          product.category.toLowerCase().includes(query) ||
          product.categories.some((cat) => cat.toLowerCase().includes(query)) ||
          product.slug.toLowerCase().includes(query) ||
          product.origin.toLowerCase().includes(query) ||
          product.roastLevel.toLowerCase().includes(query);

        const matchingVariants = product.variants.filter((variant) => {
          const variantMatchesQuery =
            query.length === 0 ||
            productMatchesQuery ||
            variant.sku.toLowerCase().includes(query) ||
            variant.weight.toLowerCase().includes(query) ||
            variant.weightFullLabel.toLowerCase().includes(query);

          if (!variantMatchesQuery) {
            return false;
          }

          if (inventoryFilter === 'active') {
            return product.isActive && variant.isActive;
          }
          if (inventoryFilter === 'inactive') {
            return !product.isActive || !variant.isActive;
          }
          if (inventoryFilter === 'low_stock') {
            return (
              variant.stock > 0 &&
              variant.stock < INVENTORY_LOW_STOCK_UPPER_BOUND
            );
          }
          if (inventoryFilter === 'out_of_stock') {
            return variant.stock === 0;
          }
          return true;
        });

        const includeEmptyProduct =
          product.variants.length === 0 &&
          productMatchesQuery &&
          (inventoryFilter === 'all' ||
            (inventoryFilter === 'active' && product.isActive) ||
            (inventoryFilter === 'inactive' && !product.isActive));

        if (matchingVariants.length === 0 && !includeEmptyProduct) {
          return null;
        }

        return {
          product,
          variants: matchingVariants,
        };
      })
      .filter(
        (
          entry
        ): entry is {
          product: AdminInventoryProductRecord;
          variants: AdminProductVariantRecord[];
        } => entry !== null
      );
  }, [inventoryProducts, inventorySearchQuery, inventoryFilter]);

  const inventorySummaryCounts = useMemo(() => {
    let variantCount = 0;
    for (const entry of filteredInventoryProducts) {
      variantCount += entry.variants.length;
    }
    return {
      products: filteredInventoryProducts.length,
      variants: variantCount,
    };
  }, [filteredInventoryProducts]);

  const filteredCustomers = useMemo(() => {
    const query = customersSearchQuery.trim().toLowerCase();
    if (query.length === 0) {
      return customers;
    }
    return customers.filter((customer) => {
      const name = (customer.fullName ?? '').toLowerCase();
      const email = (customer.email ?? '').toLowerCase();
      return name.includes(query) || email.includes(query);
    });
  }, [customers, customersSearchQuery]);

  const filteredAuditLogs = useMemo(() => {
    const query = auditLogsSearchQuery.trim().toLowerCase();
    if (query.length === 0) {
      return auditLogs;
    }
    return auditLogs.filter((log) => {
      const actionRaw = log.action.toLowerCase();
      const actionLabel = formatAuditActionLabel(log.action).toLowerCase();
      const entityRaw = log.entityType.toLowerCase();
      const entityLabel = formatAuditEntityTypeLabel(
        log.entityType
      ).toLowerCase();
      const reason = (log.reason ?? '').toLowerCase();
      const entityId = (log.entityId ?? '').toLowerCase();
      const actorId = (log.actorId ?? '').toLowerCase();
      const safeMetadataMatches = extractSafeAuditMetadata(
        log.action,
        log.metadata
      ).some((entry) => entry.value.toLowerCase().includes(query));

      return (
        actionRaw.includes(query) ||
        actionLabel.includes(query) ||
        entityRaw.includes(query) ||
        entityLabel.includes(query) ||
        reason.includes(query) ||
        entityId.includes(query) ||
        actorId.includes(query) ||
        safeMetadataMatches
      );
    });
  }, [auditLogs, auditLogsSearchQuery]);

  const isOrdersSessionMatched =
    isSessionMatched && ordersVerifiedUserId === userId;
  const isInventorySessionMatched =
    isSessionMatched && inventoryVerifiedUserId === userId;
  const isCustomersSessionMatched =
    isSessionMatched && customersVerifiedUserId === userId;
  const isAuditLogsSessionMatched =
    isSessionMatched && auditLogsVerifiedUserId === userId;
  const isCustomersLimitReached = customers.length >= ADMIN_MAX_LIST_LIMIT;
  const isAuditLogsLimitReached = auditLogs.length >= ADMIN_MAX_LIST_LIMIT;
  const hasAuditLogsServerFilter =
    auditLogsEntityTypeFilter !== 'all' || auditLogsActionFilter !== 'all';
  const hasAuditLogsSearch = auditLogsSearchQuery.trim().length > 0;
  const isMutationInProgress = isCancellingOrder || isAdjustingStock;
  const isHeaderRefreshBusy =
    activeTab === 'orders'
      ? isOrdersRefreshing || isMutationInProgress
      : activeTab === 'inventory'
      ? isInventoryRefreshing || isMutationInProgress
      : activeTab === 'customers'
      ? isCustomersRefreshing || isMutationInProgress
      : activeTab === 'audit-logs'
      ? isAuditLogsRefreshing || isMutationInProgress
      : isRefreshing || isMutationInProgress;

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
                  {activeTab === 'orders'
                    ? 'Order Management'
                    : activeTab === 'inventory'
                    ? 'Inventory Management'
                    : activeTab === 'customers'
                    ? 'Customer Directory'
                    : activeTab === 'audit-logs'
                    ? 'Audit Logs'
                    : 'Roastery Overview'}
                </h1>
                <p
                  className="nokam-account__supporting"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {activeTab === 'orders' ? (
                    `Showing up to ${formatCount(ADMIN_DEFAULT_ORDERS_LIMIT)} recent orders from the connected database`
                  ) : activeTab === 'inventory' ? (
                    'All active and inactive products and variants from the connected database'
                  ) : activeTab === 'customers' ? (
                    `Read-only list of up to ${formatCount(ADMIN_MAX_LIST_LIMIT)} customer profiles from the connected database`
                  ) : activeTab === 'audit-logs' ? (
                    `Read-only history limited to the latest ${formatCount(ADMIN_MAX_LIST_LIMIT)} admin audit records`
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

            {/* ناوبری داخلی پنل مدیریت: Overview، Orders، Inventory، Customers و Audit Logs */}
            <div
              className="nokam-account__tabs"
              role="tablist"
              aria-label="Admin dashboard sections"
              style={{
                maxWidth: '780px',
                gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                marginBottom: 'clamp(1.75rem, 3.5vw, 2.5rem)',
              }}
            >
              <button
                ref={overviewTabRef}
                type="button"
                role="tab"
                id="nokam-admin-tab-overview"
                tabIndex={activeTab === 'overview' ? 0 : -1}
                aria-selected={activeTab === 'overview'}
                aria-controls="nokam-admin-panel-overview"
                disabled={isMutationInProgress}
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
                disabled={isMutationInProgress}
                className={`nokam-account__tab ${
                  activeTab === 'orders' ? 'nokam-account__tab--active' : ''
                }`}
                onClick={() => switchTab('orders')}
                onKeyDown={(event) => handleTabKeyDown(event, 'orders')}
              >
                Orders
              </button>
              <button
                ref={inventoryTabRef}
                type="button"
                role="tab"
                id="nokam-admin-tab-inventory"
                tabIndex={activeTab === 'inventory' ? 0 : -1}
                aria-selected={activeTab === 'inventory'}
                aria-controls="nokam-admin-panel-inventory"
                disabled={isMutationInProgress}
                className={`nokam-account__tab ${
                  activeTab === 'inventory' ? 'nokam-account__tab--active' : ''
                }`}
                onClick={() => switchTab('inventory')}
                onKeyDown={(event) => handleTabKeyDown(event, 'inventory')}
              >
                Inventory
              </button>
              <button
                ref={customersTabRef}
                type="button"
                role="tab"
                id="nokam-admin-tab-customers"
                tabIndex={activeTab === 'customers' ? 0 : -1}
                aria-selected={activeTab === 'customers'}
                aria-controls="nokam-admin-panel-customers"
                disabled={isMutationInProgress}
                className={`nokam-account__tab ${
                  activeTab === 'customers' ? 'nokam-account__tab--active' : ''
                }`}
                onClick={() => switchTab('customers')}
                onKeyDown={(event) => handleTabKeyDown(event, 'customers')}
              >
                Customers
              </button>
              <button
                ref={auditLogsTabRef}
                type="button"
                role="tab"
                id="nokam-admin-tab-audit-logs"
                tabIndex={activeTab === 'audit-logs' ? 0 : -1}
                aria-selected={activeTab === 'audit-logs'}
                aria-controls="nokam-admin-panel-audit-logs"
                disabled={isMutationInProgress}
                className={`nokam-account__tab ${
                  activeTab === 'audit-logs' ? 'nokam-account__tab--active' : ''
                }`}
                onClick={() => switchTab('audit-logs')}
                onKeyDown={(event) => handleTabKeyDown(event, 'audit-logs')}
              >
                Audit Logs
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
            ) : activeTab === 'orders' ? (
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
            ) : activeTab === 'inventory' ? (
              <div
                id="nokam-admin-panel-inventory"
                role="tabpanel"
                aria-labelledby="nokam-admin-tab-inventory"
                className="nokam-account__tabpanel"
              >
                <article
                  className="nokam-account__panel"
                  aria-labelledby="nokam-admin-inventory-list-title"
                >
                  <div
                    className="nokam-account__panel-head"
                    style={{ alignItems: 'flex-end', gap: '1rem' }}
                  >
                    <div>
                      <p className="nokam-account__panel-kicker">
                        Catalog & Stock
                      </p>
                      <h2
                        id="nokam-admin-inventory-list-title"
                        className="nokam-account__panel-title"
                      >
                        Inventory
                      </h2>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'flex-end',
                        gap: '0.75rem',
                      }}
                    >
                      <div
                        className="nokam-account__field"
                        style={{ margin: 0, minWidth: '210px' }}
                      >
                        <label
                          htmlFor="nokam-admin-inventory-search"
                          className="nokam-account__label"
                        >
                          Search
                        </label>
                        <input
                          id="nokam-admin-inventory-search"
                          type="search"
                          className="nokam-account__input"
                          value={inventorySearchQuery}
                          disabled={
                            isInventoryRefreshing || isAdjustingStock
                          }
                          onChange={(event) =>
                            setInventorySearchQuery(event.target.value)
                          }
                          placeholder="Name, category, SKU, weight"
                        />
                      </div>

                      <div
                        className="nokam-account__field"
                        style={{ margin: 0, minWidth: '195px' }}
                      >
                        <label
                          htmlFor="nokam-admin-inventory-filter"
                          className="nokam-account__label"
                        >
                          Filter
                        </label>
                        <select
                          id="nokam-admin-inventory-filter"
                          className="nokam-account__select"
                          style={{ width: '100%' }}
                          value={inventoryFilter}
                          disabled={
                            isInventoryRefreshing || isAdjustingStock
                          }
                          onChange={(event) =>
                            setInventoryFilter(
                              event.target.value as InventoryFilterOption
                            )
                          }
                        >
                          <option value="all">All Products</option>
                          <option value="active">Active</option>
                          <option value="inactive">Inactive</option>
                          <option value="low_stock">
                            Low Stock (below 5)
                          </option>
                          <option value="out_of_stock">Out of Stock</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {adjustFeedback &&
                    isSessionMatched &&
                    inventoryState !== 'error' && (
                      <div
                        className="nokam-account__inline-status"
                        role="status"
                        aria-live="polite"
                      >
                        <Info size={15} strokeWidth={1.6} aria-hidden="true" />
                        <span>{adjustFeedback}</span>
                      </div>
                    )}

                  {inventoryState === 'idle' || inventoryState === 'loading' ? (
                    <div
                      role="status"
                      aria-live="polite"
                      aria-busy="true"
                      style={{ paddingBlock: '1.5rem' }}
                    >
                      <p
                        className="nokam-account__aside-copy"
                        style={{ marginTop: 0 }}
                      >
                        Loading inventory from the connected database...
                      </p>
                      <span
                        className="nokam-route-fallback__rule"
                        aria-hidden="true"
                        style={{ display: 'block' }}
                      />
                    </div>
                  ) : inventoryState === 'error' ||
                    !isInventorySessionMatched ? (
                    <div style={{ paddingBlock: '0.5rem' }}>
                      <div className="nokam-account__form-error" role="alert">
                        <AlertCircle
                          size={16}
                          strokeWidth={1.6}
                          aria-hidden="true"
                          className="nokam-account__inline-icon"
                        />
                        <span>
                          {inventoryState === 'error' &&
                          isSessionMatched &&
                          adjustFeedback
                            ? `${adjustFeedback} However, inventory could not be refreshed automatically: ${
                                inventoryErrorMessage ??
                                'Unable to load inventory right now.'
                              }`
                            : inventoryErrorMessage ??
                              'Unable to load inventory right now.'}
                        </span>
                      </div>
                      <div
                        className="nokam-account__edit-actions"
                        style={{ marginTop: '1rem' }}
                      >
                        <button
                          type="button"
                          className="nokam-btn nokam-btn--primary"
                          disabled={
                            isInventoryRefreshing || isMutationInProgress
                          }
                          onClick={handleRefreshInventory}
                        >
                          <RefreshCw
                            size={16}
                            strokeWidth={1.6}
                            aria-hidden="true"
                          />
                          <span>
                            {isInventoryRefreshing ? 'Retrying...' : 'Retry'}
                          </span>
                        </button>
                      </div>
                    </div>
                  ) : inventoryProducts.length === 0 ? (
                    <div className="nokam-orders-empty">
                      <p className="nokam-account__aside-copy">
                        No products were found in the connected database.
                      </p>
                    </div>
                  ) : filteredInventoryProducts.length === 0 ? (
                    <div className="nokam-orders-empty">
                      <p className="nokam-account__aside-copy">
                        No products or variants match the current search and
                        filter.
                      </p>
                      <button
                        type="button"
                        className="nokam-account__text-action"
                        onClick={() => {
                          setInventorySearchQuery('');
                          setInventoryFilter('all');
                        }}
                      >
                        Clear Filters
                      </button>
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
                        {formatCount(inventorySummaryCounts.products)}{' '}
                        {inventorySummaryCounts.products === 1
                          ? 'product'
                          : 'products'}
                        <span aria-hidden="true"> · </span>
                        {formatCount(inventorySummaryCounts.variants)}{' '}
                        {inventorySummaryCounts.variants === 1
                          ? 'variant'
                          : 'variants'}
                        {inventoryFilter !== 'all' && (
                          <>
                            <span aria-hidden="true"> · </span>
                            Filtered
                          </>
                        )}
                      </p>

                      <ul className="nokam-order-list">
                        {filteredInventoryProducts.map(
                          ({ product, variants }) => (
                            <li key={product.id} className="nokam-order-card">
                              <div className="nokam-order-card__head">
                                <div>
                                  <p className="nokam-order-card__number">
                                    {product.name}
                                  </p>
                                  <p className="nokam-order-card__date">
                                    {product.category}
                                    <span aria-hidden="true"> · </span>
                                    {product.origin}
                                    <span aria-hidden="true"> · </span>
                                    {product.roastLevel}
                                  </p>
                                </div>

                                <div className="nokam-order-card__meta">
                                  <span
                                    className="nokam-order-status"
                                    style={
                                      product.isActive
                                        ? undefined
                                        : { color: '#842E20' }
                                    }
                                  >
                                    {product.isActive ? 'Active' : 'Inactive'}
                                  </span>
                                </div>
                              </div>

                              {variants.length === 0 ? (
                                <p
                                  className="nokam-account__aside-copy"
                                  style={{
                                    marginTop: '0.75rem',
                                    marginBottom: 0,
                                  }}
                                >
                                  No variants are linked to this product.
                                </p>
                              ) : (
                                <ul
                                  className="nokam-order-card__items"
                                  style={{
                                    marginTop: '0.875rem',
                                    paddingTop: '0.875rem',
                                    borderTop: '1px solid var(--nokam-border)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '0.875rem',
                                  }}
                                >
                                  {variants.map((variant) => {
                                    const isAdjustOpen =
                                      adjustTargetVariantId === variant.id;
                                    const stockStateLabel =
                                      variant.stock === 0
                                        ? 'Out of Stock'
                                        : variant.stock <
                                          INVENTORY_LOW_STOCK_UPPER_BOUND
                                        ? 'Low Stock'
                                        : 'In Stock';

                                    const deltaInputId = `nokam-admin-stock-delta-${variant.id}`;
                                    const deltaErrorId = `nokam-admin-stock-delta-error-${variant.id}`;
                                    const deltaHintId = `nokam-admin-stock-delta-hint-${variant.id}`;
                                    const negativeErrorId = `nokam-admin-stock-negative-error-${variant.id}`;
                                    const reasonInputId = `nokam-admin-stock-reason-${variant.id}`;
                                    const reasonHintId = `nokam-admin-stock-reason-hint-${variant.id}`;
                                    const reasonErrorId = `nokam-admin-stock-reason-error-${variant.id}`;
                                    const formErrorId = `nokam-admin-stock-form-error-${variant.id}`;

                                    const liveParsedDelta = isAdjustOpen
                                      ? parseStockDeltaInput(adjustDeltaInput)
                                      : null;
                                    const trimmedDeltaRaw = isAdjustOpen
                                      ? adjustDeltaInput.trim()
                                      : '';
                                    const isIncompleteSignOnly =
                                      trimmedDeltaRaw === '-' ||
                                      trimmedDeltaRaw === '+';
                                    const liveDeltaError =
                                      liveParsedDelta?.status === 'invalid' &&
                                      !isIncompleteSignOnly
                                        ? liveParsedDelta.error ?? null
                                        : null;
                                    const displayedDeltaError =
                                      adjustDeltaError ?? liveDeltaError;

                                    const liveExpectedStock =
                                      liveParsedDelta?.status === 'valid' &&
                                      liveParsedDelta.value !== undefined
                                        ? variant.stock + liveParsedDelta.value
                                        : null;
                                    const liveIsOverflow =
                                      liveExpectedStock !== null &&
                                      !Number.isSafeInteger(liveExpectedStock);
                                    const liveIsNegative =
                                      liveExpectedStock !== null &&
                                      Number.isSafeInteger(liveExpectedStock) &&
                                      liveExpectedStock < 0;
                                    const liveReasonLength = isAdjustOpen
                                      ? adjustReason.trim().length
                                      : 0;
                                    const liveReasonValid =
                                      liveReasonLength >=
                                        ADMIN_REASON_MIN_LENGTH &&
                                      liveReasonLength <=
                                        ADMIN_REASON_MAX_LENGTH;
                                    const displayedReasonError =
                                      adjustReasonError ??
                                      (isAdjustOpen &&
                                      adjustReason.length > 0 &&
                                      !liveReasonValid
                                        ? `Reason must be between ${ADMIN_REASON_MIN_LENGTH} and ${ADMIN_REASON_MAX_LENGTH} trimmed characters.`
                                        : null);
                                    const canSubmitAdjustment =
                                      isAdjustOpen &&
                                      !isAdjustingStock &&
                                      !isInventoryRefreshing &&
                                      liveParsedDelta?.status === 'valid' &&
                                      liveExpectedStock !== null &&
                                      !liveIsOverflow &&
                                      !liveIsNegative &&
                                      liveReasonValid;

                                    const deltaDescribedBy = [
                                      deltaHintId,
                                      displayedDeltaError ? deltaErrorId : null,
                                      liveIsNegative || liveIsOverflow
                                        ? negativeErrorId
                                        : null,
                                    ]
                                      .filter(Boolean)
                                      .join(' ');
                                    const reasonDescribedBy = [
                                      reasonHintId,
                                      displayedReasonError
                                        ? reasonErrorId
                                        : null,
                                    ]
                                      .filter(Boolean)
                                      .join(' ');

                                    return (
                                      <li
                                        key={variant.id}
                                        style={{
                                          listStyle: 'none',
                                          paddingBottom: '0.75rem',
                                          borderBottom:
                                            '1px solid var(--nokam-border)',
                                        }}
                                      >
                                        <div
                                          style={{
                                            display: 'flex',
                                            flexWrap: 'wrap',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            gap: '0.75rem 1rem',
                                          }}
                                        >
                                          <div style={{ minWidth: '200px' }}>
                                            <p
                                              className="nokam-order-card__number"
                                              style={{
                                                fontSize: '0.95rem',
                                                margin: 0,
                                              }}
                                            >
                                              {variant.weightFullLabel ||
                                                variant.weight}
                                            </p>
                                            <p
                                              className="nokam-order-card__date"
                                              style={{
                                                margin: '0.2rem 0 0',
                                                fontVariantNumeric:
                                                  'tabular-nums',
                                              }}
                                            >
                                              SKU {variant.sku}
                                              <span aria-hidden="true">
                                                {' '}
                                                ·{' '}
                                              </span>
                                              {formatCurrency(variant.price)}
                                              <span aria-hidden="true">
                                                {' '}
                                                ·{' '}
                                              </span>
                                              <span
                                                style={
                                                  variant.isActive
                                                    ? undefined
                                                    : { color: '#842E20' }
                                                }
                                              >
                                                {variant.isActive
                                                  ? 'Variant Active'
                                                  : 'Variant Inactive'}
                                              </span>
                                            </p>
                                          </div>

                                          <div
                                            style={{
                                              display: 'flex',
                                              flexWrap: 'wrap',
                                              alignItems: 'center',
                                              gap: '1rem',
                                              fontVariantNumeric:
                                                'tabular-nums',
                                            }}
                                          >
                                            <span
                                              className="nokam-order-status"
                                              style={
                                                variant.stock === 0 ||
                                                variant.stock <
                                                  INVENTORY_LOW_STOCK_UPPER_BOUND
                                                  ? { color: '#842E20' }
                                                  : undefined
                                              }
                                            >
                                              {stockStateLabel}
                                            </span>
                                            <span
                                              className="nokam-order-card__total"
                                              style={{ fontSize: '0.95rem' }}
                                            >
                                              Stock:{' '}
                                              {formatCount(variant.stock)}
                                            </span>

                                            {!isAdjustOpen && (
                                              <button
                                                type="button"
                                                className="nokam-account__text-action"
                                                disabled={
                                                  isAdjustingStock ||
                                                  isInventoryRefreshing ||
                                                  isCancellingOrder
                                                }
                                                onClick={() =>
                                                  handleOpenAdjustStock(variant)
                                                }
                                              >
                                                Adjust Stock
                                              </button>
                                            )}
                                          </div>
                                        </div>

                                        {isAdjustOpen && (
                                          <form
                                            className="nokam-account__form nokam-account__form--compact"
                                            style={{
                                              marginTop: '0.875rem',
                                              paddingTop: '0.875rem',
                                              borderTop:
                                                '1px dashed var(--nokam-border)',
                                            }}
                                            noValidate
                                            onSubmit={(event) => {
                                              event.preventDefault();
                                              void handleConfirmAdjustStock(
                                                product,
                                                variant
                                              );
                                            }}
                                          >
                                            <p
                                              className="nokam-account__panel-kicker"
                                              style={{ margin: 0 }}
                                            >
                                              Adjust Stock · {variant.sku}
                                            </p>
                                            {(!product.isActive ||
                                              !variant.isActive) && (
                                              <p
                                                className="nokam-account__aside-copy"
                                                style={{
                                                  color: '#842E20',
                                                  margin: '0.35rem 0 0',
                                                }}
                                              >
                                                Notice: This{' '}
                                                {!product.isActive &&
                                                !variant.isActive
                                                  ? 'product and variant are'
                                                  : !product.isActive
                                                  ? 'product is'
                                                  : 'variant is'}{' '}
                                                currently inactive.
                                              </p>
                                            )}

                                            <dl
                                              className="nokam-account__dl"
                                              style={{
                                                borderTop: 'none',
                                                marginTop: '0.5rem',
                                                marginBottom: '0.75rem',
                                              }}
                                            >
                                              <MetricRow
                                                label="Previous Stock"
                                                value={formatCount(
                                                  variant.stock
                                                )}
                                              />
                                              <MetricRow
                                                label="Adjustment Delta"
                                                value={
                                                  liveParsedDelta?.status ===
                                                    'valid' &&
                                                  liveParsedDelta.value !==
                                                    undefined
                                                    ? formatSignedDelta(
                                                        liveParsedDelta.value
                                                      )
                                                    : '—'
                                                }
                                              />
                                              <MetricRow
                                                label="Expected New Stock"
                                                value={
                                                  liveExpectedStock !== null &&
                                                  Number.isSafeInteger(
                                                    liveExpectedStock
                                                  )
                                                    ? formatCount(
                                                        liveExpectedStock
                                                      )
                                                    : '—'
                                                }
                                                emphasize
                                              />
                                            </dl>

                                            {(liveIsNegative || liveIsOverflow) &&
                                              liveExpectedStock !== null && (
                                                <div
                                                  id={negativeErrorId}
                                                  className="nokam-account__form-error"
                                                  role="alert"
                                                  style={{
                                                    marginBottom: '0.75rem',
                                                  }}
                                                >
                                                  <AlertCircle
                                                    size={16}
                                                    strokeWidth={1.6}
                                                    aria-hidden="true"
                                                    className="nokam-account__inline-icon"
                                                  />
                                                  <span>
                                                    {liveIsOverflow
                                                      ? 'Resulting stock count exceeds the supported integer range.'
                                                      : `Resulting stock cannot be negative (${formatCount(
                                                          liveExpectedStock
                                                        )}). Enter a smaller decrease.`}
                                                  </span>
                                                </div>
                                              )}

                                            {adjustFormError && (
                                              <div
                                                id={formErrorId}
                                                className="nokam-account__form-error"
                                                role="alert"
                                                style={{
                                                  marginBottom: '0.75rem',
                                                }}
                                              >
                                                <AlertCircle
                                                  size={16}
                                                  strokeWidth={1.6}
                                                  aria-hidden="true"
                                                  className="nokam-account__inline-icon"
                                                />
                                                <span>{adjustFormError}</span>
                                              </div>
                                            )}

                                            <div className="nokam-account__field">
                                              <label
                                                htmlFor={deltaInputId}
                                                className="nokam-account__label"
                                              >
                                                Delta (non-zero integer)
                                              </label>
                                              <input
                                                id={deltaInputId}
                                                type="text"
                                                inputMode="numeric"
                                                autoComplete="off"
                                                className="nokam-account__input"
                                                style={{
                                                  maxWidth: '240px',
                                                  fontVariantNumeric:
                                                    'tabular-nums',
                                                }}
                                                disabled={isAdjustingStock}
                                                aria-invalid={
                                                  displayedDeltaError ||
                                                  liveIsNegative ||
                                                  liveIsOverflow
                                                    ? true
                                                    : undefined
                                                }
                                                aria-describedby={
                                                  deltaDescribedBy
                                                }
                                                value={adjustDeltaInput}
                                                onChange={(event) => {
                                                  setAdjustDeltaInput(
                                                    event.target.value
                                                  );
                                                  if (adjustDeltaError) {
                                                    setAdjustDeltaError(null);
                                                  }
                                                  if (adjustFormError) {
                                                    setAdjustFormError(null);
                                                  }
                                                }}
                                                placeholder="e.g. 12 or -3"
                                              />
                                              <p
                                                id={deltaHintId}
                                                className="nokam-order-card__date"
                                                style={{
                                                  margin: '0.3rem 0 0',
                                                }}
                                              >
                                                Whole number between{' '}
                                                {ADMIN_STOCK_DELTA_MIN.toLocaleString(
                                                  'en-US'
                                                )}{' '}
                                                and +
                                                {ADMIN_STOCK_DELTA_MAX.toLocaleString(
                                                  'en-US'
                                                )}
                                                , excluding 0.
                                              </p>
                                              {displayedDeltaError && (
                                                <div
                                                  id={deltaErrorId}
                                                  className="nokam-account__form-error"
                                                  role="alert"
                                                  style={{
                                                    marginTop: '0.4rem',
                                                  }}
                                                >
                                                  <AlertCircle
                                                    size={16}
                                                    strokeWidth={1.6}
                                                    aria-hidden="true"
                                                    className="nokam-account__inline-icon"
                                                  />
                                                  <span>
                                                    {displayedDeltaError}
                                                  </span>
                                                </div>
                                              )}
                                            </div>

                                            <div className="nokam-account__field">
                                              <label
                                                htmlFor={reasonInputId}
                                                className="nokam-account__label"
                                              >
                                                Reason (required,{' '}
                                                {ADMIN_REASON_MIN_LENGTH}–
                                                {ADMIN_REASON_MAX_LENGTH}{' '}
                                                characters)
                                              </label>
                                              <textarea
                                                id={reasonInputId}
                                                className="nokam-account__input nokam-checkout__textarea"
                                                rows={3}
                                                maxLength={
                                                  ADMIN_REASON_MAX_LENGTH
                                                }
                                                required
                                                disabled={isAdjustingStock}
                                                aria-invalid={
                                                  displayedReasonError
                                                    ? true
                                                    : undefined
                                                }
                                                aria-describedby={
                                                  reasonDescribedBy
                                                }
                                                value={adjustReason}
                                                onChange={(event) => {
                                                  setAdjustReason(
                                                    event.target.value
                                                  );
                                                  if (adjustReasonError) {
                                                    setAdjustReasonError(null);
                                                  }
                                                  if (adjustFormError) {
                                                    setAdjustFormError(null);
                                                  }
                                                }}
                                                placeholder="Explain why stock is being adjusted (recorded in the audit log)"
                                              />
                                              <p
                                                id={reasonHintId}
                                                className="nokam-order-card__date"
                                                style={{
                                                  margin: '0.3rem 0 0',
                                                  fontVariantNumeric:
                                                    'tabular-nums',
                                                }}
                                              >
                                                {formatCount(liveReasonLength)}{' '}
                                                /{' '}
                                                {formatCount(
                                                  ADMIN_REASON_MAX_LENGTH
                                                )}{' '}
                                                trimmed characters.
                                              </p>
                                              {displayedReasonError && (
                                                <div
                                                  id={reasonErrorId}
                                                  className="nokam-account__form-error"
                                                  role="alert"
                                                  style={{
                                                    marginTop: '0.4rem',
                                                  }}
                                                >
                                                  <AlertCircle
                                                    size={16}
                                                    strokeWidth={1.6}
                                                    aria-hidden="true"
                                                    className="nokam-account__inline-icon"
                                                  />
                                                  <span>
                                                    {displayedReasonError}
                                                  </span>
                                                </div>
                                              )}
                                            </div>

                                            <div className="nokam-account__edit-actions">
                                              <button
                                                type="submit"
                                                className="nokam-btn nokam-btn--primary"
                                                disabled={!canSubmitAdjustment}
                                              >
                                                <span>
                                                  {isAdjustingStock
                                                    ? 'Saving...'
                                                    : 'Confirm Adjustment'}
                                                </span>
                                              </button>
                                              <button
                                                type="button"
                                                className="nokam-btn nokam-btn--secondary"
                                                disabled={isAdjustingStock}
                                                onClick={
                                                  handleDismissAdjustStock
                                                }
                                              >
                                                Cancel
                                              </button>
                                            </div>
                                          </form>
                                        )}
                                      </li>
                                    );
                                  })}
                                </ul>
                              )}
                            </li>
                          )
                        )}
                      </ul>
                    </>
                  )}
                </article>
              </div>
            ) : activeTab === 'customers' ? (
              <div
                id="nokam-admin-panel-customers"
                role="tabpanel"
                aria-labelledby="nokam-admin-tab-customers"
                className="nokam-account__tabpanel"
              >
                <article
                  className="nokam-account__panel"
                  aria-labelledby="nokam-admin-customers-list-title"
                >
                  <div
                    className="nokam-account__panel-head"
                    style={{ alignItems: 'flex-end', gap: '1rem' }}
                  >
                    <div>
                      <p className="nokam-account__panel-kicker">
                        Accounts (Read-Only)
                      </p>
                      <h2
                        id="nokam-admin-customers-list-title"
                        className="nokam-account__panel-title"
                      >
                        Customers
                      </h2>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'flex-end',
                        gap: '0.75rem',
                      }}
                    >
                      <div
                        className="nokam-account__field"
                        style={{ margin: 0, minWidth: '210px' }}
                      >
                        <label
                          htmlFor="nokam-admin-customers-search"
                          className="nokam-account__label"
                        >
                          Search
                        </label>
                        <input
                          id="nokam-admin-customers-search"
                          type="search"
                          className="nokam-account__input"
                          value={customersSearchQuery}
                          disabled={isCustomersRefreshing}
                          onChange={(event) =>
                            setCustomersSearchQuery(event.target.value)
                          }
                          placeholder="Name or email"
                        />
                      </div>

                      <div
                        className="nokam-account__field"
                        style={{ margin: 0, minWidth: '165px' }}
                      >
                        <label
                          htmlFor="nokam-admin-customers-role-filter"
                          className="nokam-account__label"
                        >
                          Role
                        </label>
                        <select
                          id="nokam-admin-customers-role-filter"
                          className="nokam-account__select"
                          style={{ width: '100%' }}
                          value={customersRoleFilter}
                          disabled={isCustomersRefreshing}
                          onChange={(event) =>
                            handleCustomersRoleFilterChange(event.target.value)
                          }
                        >
                          <option value="all">All</option>
                          <option value="customer">Customer</option>
                          <option value="admin">Admin</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {customersState === 'idle' || customersState === 'loading' ? (
                    <div
                      role="status"
                      aria-live="polite"
                      aria-busy="true"
                      style={{ paddingBlock: '1.5rem' }}
                    >
                      <p
                        className="nokam-account__aside-copy"
                        style={{ marginTop: 0 }}
                      >
                        Loading customer profiles from the connected database...
                      </p>
                      <span
                        className="nokam-route-fallback__rule"
                        aria-hidden="true"
                        style={{ display: 'block' }}
                      />
                    </div>
                  ) : customersState === 'error' ||
                    !isCustomersSessionMatched ? (
                    <div style={{ paddingBlock: '0.5rem' }}>
                      <div className="nokam-account__form-error" role="alert">
                        <AlertCircle
                          size={16}
                          strokeWidth={1.6}
                          aria-hidden="true"
                          className="nokam-account__inline-icon"
                        />
                        <span>
                          {customersErrorMessage ??
                            'Unable to load customer profiles right now.'}
                        </span>
                      </div>
                      <div
                        className="nokam-account__edit-actions"
                        style={{ marginTop: '1rem' }}
                      >
                        <button
                          type="button"
                          className="nokam-btn nokam-btn--primary"
                          disabled={
                            isCustomersRefreshing || isMutationInProgress
                          }
                          onClick={handleRefreshCustomers}
                        >
                          <RefreshCw
                            size={16}
                            strokeWidth={1.6}
                            aria-hidden="true"
                          />
                          <span>
                            {isCustomersRefreshing ? 'Retrying...' : 'Retry'}
                          </span>
                        </button>
                      </div>
                    </div>
                  ) : customers.length === 0 ? (
                    <div className="nokam-orders-empty">
                      <p className="nokam-account__aside-copy">
                        {customersRoleFilter === 'all'
                          ? 'No customer profiles were found in the connected database.'
                          : `No profiles with role "${formatCustomerRoleLabel(
                              customersRoleFilter
                            )}" were found.`}
                      </p>
                      {customersRoleFilter !== 'all' && (
                        <button
                          type="button"
                          className="nokam-account__text-action"
                          onClick={() => handleCustomersRoleFilterChange('all')}
                        >
                          Show All Roles
                        </button>
                      )}
                    </div>
                  ) : (
                    <>
                      {isCustomersLimitReached && (
                        <div
                          className="nokam-account__inline-status"
                          role="note"
                          style={{ marginBottom: '1rem' }}
                        >
                          <Info
                            size={15}
                            strokeWidth={1.6}
                            aria-hidden="true"
                          />
                          <span>
                            Showing the maximum limit of{' '}
                            {formatCount(ADMIN_MAX_LIST_LIMIT)} matching
                            profiles. Not all customers may be displayed.
                          </span>
                        </div>
                      )}

                      {filteredCustomers.length === 0 ? (
                        <div className="nokam-orders-empty">
                          <p className="nokam-account__aside-copy">
                            No customers match the current search.
                          </p>
                          <button
                            type="button"
                            className="nokam-account__text-action"
                            onClick={() => setCustomersSearchQuery('')}
                          >
                            Clear Search
                          </button>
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
                            {customersSearchQuery.trim().length > 0
                              ? `${formatCount(
                                  filteredCustomers.length
                                )} of ${formatCount(customers.length)}`
                              : formatCount(filteredCustomers.length)}{' '}
                            {filteredCustomers.length === 1
                              ? 'customer'
                              : 'customers'}{' '}
                            {customersSearchQuery.trim().length > 0
                              ? 'matched'
                              : 'loaded'}
                            {customersRoleFilter !== 'all' && (
                              <>
                                <span aria-hidden="true"> · </span>
                                Role:{' '}
                                {formatCustomerRoleLabel(customersRoleFilter)}
                              </>
                            )}
                          </p>

                          <ul className="nokam-order-list">
                            {filteredCustomers.map((customer) => {
                              const displayName = formatSafeCustomerField(
                                customer.fullName,
                                'Unnamed Account'
                              );
                              const displayEmail = formatSafeCustomerField(
                                customer.email,
                                'Not provided'
                              );
                              const joinedDate = formatGeneratedAt(
                                customer.createdAt
                              );

                              return (
                                <li
                                  key={customer.id}
                                  className="nokam-order-card"
                                >
                                  <div className="nokam-order-card__head">
                                    <div>
                                      <p className="nokam-order-card__number">
                                        {displayName}
                                      </p>
                                      <p
                                        className="nokam-order-card__date"
                                        style={{ overflowWrap: 'anywhere' }}
                                      >
                                        {displayEmail}
                                      </p>
                                    </div>

                                    <div className="nokam-order-card__meta">
                                      <span className="nokam-order-status">
                                        {formatCustomerRoleLabel(customer.role)}
                                      </span>
                                    </div>
                                  </div>

                                  <div
                                    className="nokam-order-card__totals"
                                    style={{
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                      borderTop: 'none',
                                      paddingTop: '0.5rem',
                                      fontVariantNumeric: 'tabular-nums',
                                    }}
                                  >
                                    <span>Joined: {joinedDate}</span>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        </>
                      )}
                    </>
                  )}
                </article>
              </div>
            ) : (
              <div
                id="nokam-admin-panel-audit-logs"
                role="tabpanel"
                aria-labelledby="nokam-admin-tab-audit-logs"
                className="nokam-account__tabpanel"
              >
                <article
                  className="nokam-account__panel"
                  aria-labelledby="nokam-admin-audit-logs-list-title"
                >
                  <div
                    className="nokam-account__panel-head"
                    style={{ alignItems: 'flex-end', gap: '1rem' }}
                  >
                    <div>
                      <p className="nokam-account__panel-kicker">
                        History (Read-Only)
                      </p>
                      <h2
                        id="nokam-admin-audit-logs-list-title"
                        className="nokam-account__panel-title"
                      >
                        Audit Logs
                      </h2>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'flex-end',
                        gap: '0.75rem',
                      }}
                    >
                      <div
                        className="nokam-account__field"
                        style={{ margin: 0, minWidth: '210px' }}
                      >
                        <label
                          htmlFor="nokam-admin-audit-logs-search"
                          className="nokam-account__label"
                        >
                          Search
                        </label>
                        <input
                          id="nokam-admin-audit-logs-search"
                          type="search"
                          className="nokam-account__input"
                          value={auditLogsSearchQuery}
                          disabled={isAuditLogsRefreshing}
                          onChange={(event) =>
                            setAuditLogsSearchQuery(event.target.value)
                          }
                          placeholder="Action, reason, ID, SKU, order #"
                        />
                      </div>

                      <div
                        className="nokam-account__field"
                        style={{ margin: 0, minWidth: '175px' }}
                      >
                        <label
                          htmlFor="nokam-admin-audit-logs-entity-filter"
                          className="nokam-account__label"
                        >
                          Entity Type
                        </label>
                        <select
                          id="nokam-admin-audit-logs-entity-filter"
                          className="nokam-account__select"
                          style={{ width: '100%' }}
                          value={auditLogsEntityTypeFilter}
                          disabled={isAuditLogsRefreshing}
                          onChange={(event) =>
                            handleAuditLogsEntityTypeFilterChange(
                              event.target.value
                            )
                          }
                        >
                          <option value="all">All</option>
                          {AUDIT_ENTITY_TYPE_FILTER_OPTIONS.map((entity) => (
                            <option key={entity} value={entity}>
                              {formatAuditEntityTypeLabel(entity)}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div
                        className="nokam-account__field"
                        style={{ margin: 0, minWidth: '205px' }}
                      >
                        <label
                          htmlFor="nokam-admin-audit-logs-action-filter"
                          className="nokam-account__label"
                        >
                          Action
                        </label>
                        <select
                          id="nokam-admin-audit-logs-action-filter"
                          className="nokam-account__select"
                          style={{ width: '100%' }}
                          value={auditLogsActionFilter}
                          disabled={isAuditLogsRefreshing}
                          onChange={(event) =>
                            handleAuditLogsActionFilterChange(
                              event.target.value
                            )
                          }
                        >
                          <option value="all">All</option>
                          {AUDIT_ACTION_FILTER_OPTIONS.map((action) => (
                            <option key={action} value={action}>
                              {formatAuditActionLabel(action)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div
                    className="nokam-account__inline-status"
                    role="note"
                    style={{ marginBottom: '1rem' }}
                  >
                    <Info size={15} strokeWidth={1.6} aria-hidden="true" />
                    <span>
                      Results are limited to the latest{' '}
                      {formatCount(ADMIN_MAX_LIST_LIMIT)} audit records.
                      {isAuditLogsLimitReached
                        ? ' The limit has been reached; older records are not displayed.'
                        : ''}
                    </span>
                  </div>

                  {auditLogsState === 'idle' || auditLogsState === 'loading' ? (
                    <div
                      role="status"
                      aria-live="polite"
                      aria-busy="true"
                      style={{ paddingBlock: '1.5rem' }}
                    >
                      <p
                        className="nokam-account__aside-copy"
                        style={{ marginTop: 0 }}
                      >
                        Loading audit logs from the connected database...
                      </p>
                      <span
                        className="nokam-route-fallback__rule"
                        aria-hidden="true"
                        style={{ display: 'block' }}
                      />
                    </div>
                  ) : auditLogsState === 'error' ||
                    !isAuditLogsSessionMatched ? (
                    <div style={{ paddingBlock: '0.5rem' }}>
                      <div className="nokam-account__form-error" role="alert">
                        <AlertCircle
                          size={16}
                          strokeWidth={1.6}
                          aria-hidden="true"
                          className="nokam-account__inline-icon"
                        />
                        <span>
                          {auditLogsErrorMessage ??
                            'Unable to load audit logs right now.'}
                        </span>
                      </div>
                      <div
                        className="nokam-account__edit-actions"
                        style={{ marginTop: '1rem' }}
                      >
                        <button
                          type="button"
                          className="nokam-btn nokam-btn--primary"
                          disabled={
                            isAuditLogsRefreshing || isMutationInProgress
                          }
                          onClick={handleRefreshAuditLogs}
                        >
                          <RefreshCw
                            size={16}
                            strokeWidth={1.6}
                            aria-hidden="true"
                          />
                          <span>
                            {isAuditLogsRefreshing ? 'Retrying...' : 'Retry'}
                          </span>
                        </button>
                      </div>
                    </div>
                  ) : auditLogs.length === 0 ? (
                    hasAuditLogsServerFilter ? (
                      <div className="nokam-orders-empty">
                        <p className="nokam-account__aside-copy">
                          No audit records match the selected filters.
                        </p>
                        <button
                          type="button"
                          className="nokam-account__text-action"
                          disabled={isAuditLogsRefreshing}
                          onClick={handleClearAuditLogsFilters}
                        >
                          Clear Filters
                        </button>
                      </div>
                    ) : (
                      <div className="nokam-orders-empty">
                        <p className="nokam-account__aside-copy">
                          No audit records were found in the connected database.
                        </p>
                      </div>
                    )
                  ) : filteredAuditLogs.length === 0 ? (
                    <div className="nokam-orders-empty">
                      <p className="nokam-account__aside-copy">
                        {hasAuditLogsServerFilter
                          ? 'No audit records match the current search and filters.'
                          : 'No audit records match the current search.'}
                      </p>
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '1rem',
                          justifyContent: 'center',
                        }}
                      >
                        <button
                          type="button"
                          className="nokam-account__text-action"
                          onClick={() => setAuditLogsSearchQuery('')}
                        >
                          Clear Search
                        </button>
                        {hasAuditLogsServerFilter && (
                          <button
                            type="button"
                            className="nokam-account__text-action"
                            disabled={isAuditLogsRefreshing}
                            onClick={handleClearAuditLogsFilters}
                          >
                            Clear Filters
                          </button>
                        )}
                      </div>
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
                        {hasAuditLogsSearch
                          ? `${formatCount(
                              filteredAuditLogs.length
                            )} of ${formatCount(auditLogs.length)}`
                          : formatCount(filteredAuditLogs.length)}{' '}
                        {filteredAuditLogs.length === 1
                          ? 'audit record'
                          : 'audit records'}{' '}
                        {hasAuditLogsSearch ? 'matched' : 'loaded'}
                        {auditLogsEntityTypeFilter !== 'all' && (
                          <>
                            <span aria-hidden="true"> · </span>
                            Entity:{' '}
                            {formatAuditEntityTypeLabel(
                              auditLogsEntityTypeFilter
                            )}
                          </>
                        )}
                        {auditLogsActionFilter !== 'all' && (
                          <>
                            <span aria-hidden="true"> · </span>
                            Action:{' '}
                            {formatAuditActionLabel(auditLogsActionFilter)}
                          </>
                        )}
                      </p>

                      <ul className="nokam-order-list">
                        {filteredAuditLogs.map((log) => {
                          const actionLabel = formatAuditActionLabel(log.action);
                          const entityTypeLabel = formatAuditEntityTypeLabel(
                            log.entityType
                          );
                          const safeMetadata = extractSafeAuditMetadata(
                            log.action,
                            log.metadata
                          );

                          return (
                            <li key={log.id} className="nokam-order-card">
                              <div className="nokam-order-card__head">
                                <div style={{ minWidth: 0 }}>
                                  <p
                                    className="nokam-order-card__number"
                                    style={{ overflowWrap: 'anywhere' }}
                                  >
                                    {actionLabel}
                                  </p>
                                  <p
                                    className="nokam-order-card__date"
                                    style={{
                                      fontVariantNumeric: 'tabular-nums',
                                      overflowWrap: 'anywhere',
                                    }}
                                  >
                                    {formatGeneratedAt(log.createdAt)}
                                    <span aria-hidden="true"> · </span>
                                    {formatSafeAuditText(
                                      log.action,
                                      'unknown'
                                    )}
                                  </p>
                                </div>

                                <div className="nokam-order-card__meta">
                                  <span
                                    className="nokam-order-status"
                                    style={
                                      log.entityType === 'unknown'
                                        ? { color: '#842E20' }
                                        : undefined
                                    }
                                  >
                                    {entityTypeLabel}
                                  </span>
                                </div>
                              </div>

                              <dl
                                className="nokam-account__dl"
                                style={{
                                  borderTop: 'none',
                                  marginTop: '0.75rem',
                                  overflowWrap: 'anywhere',
                                }}
                              >
                                <MetricRow
                                  label="Reason"
                                  value={formatSafeAuditText(
                                    log.reason,
                                    'No reason recorded'
                                  )}
                                />
                                <MetricRow
                                  label="Entity ID"
                                  value={formatSafeAuditText(
                                    log.entityId,
                                    'Unavailable'
                                  )}
                                />
                                <MetricRow
                                  label="Actor ID"
                                  value={formatSafeAuditText(
                                    log.actorId,
                                    'System / Unavailable'
                                  )}
                                />
                                {safeMetadata.length > 0 ? (
                                  safeMetadata.map((entry) => (
                                    <MetricRow
                                      key={entry.label}
                                      label={entry.label}
                                      value={entry.value}
                                    />
                                  ))
                                ) : (
                                  <MetricRow
                                    label="Metadata"
                                    value="No summary available for this action"
                                  />
                                )}
                              </dl>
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
