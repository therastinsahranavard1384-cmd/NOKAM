import {
  BREW_PREFERENCE_OPTIONS,
  ROAST_PREFERENCE_OPTIONS,
  type PreferredBrewMethod,
  type PreferredRoast,
  type UserRole,
} from '../data/accountProfile';
import type { OrderStatus } from './orderApi';
import { supabase } from './supabaseClient';

/**
 * لایه سرویس اختصاصی داشبورد ادمین NOKAM Coffee Roasters.
 * - تمام عملیات حساس منحصراً از طریق RPCهای امن Migration 005 اجرا می‌شوند:
 *   admin_get_dashboard_stats، admin_transition_order_status و admin_adjust_variant_stock.
 * - هیچ UPDATE/INSERT/DELETE مستقیمی روی orders یا admin_audit_logs انجام نمی‌شود.
 * - هیچ کلید service_role در این ماژول وجود ندارد و تمام درخواست‌ها تحت JWT کاربر و RLS اجرا می‌شوند.
 * - هیچ کش ماژول‌سطحی (Module-level cache) نگهداری نمی‌شود تا داده‌های حساس بین نشست‌ها نشت نکنند.
 */

export const ADMIN_LOW_STOCK_THRESHOLD_DEFAULT = 5;
export const ADMIN_LOW_STOCK_THRESHOLD_MIN = 1;
export const ADMIN_LOW_STOCK_THRESHOLD_MAX = 100;

export const ADMIN_STOCK_DELTA_MIN = -10000;
export const ADMIN_STOCK_DELTA_MAX = 10000;

export const ADMIN_REASON_MIN_LENGTH = 3;
export const ADMIN_REASON_MAX_LENGTH = 500;

export const ADMIN_DEFAULT_ORDERS_LIMIT = 50;
export const ADMIN_DEFAULT_CUSTOMERS_LIMIT = 100;
export const ADMIN_DEFAULT_AUDIT_LOGS_LIMIT = 50;
export const ADMIN_MAX_LIST_LIMIT = 200;

export type AdminApiErrorCode =
  | 'unconfigured'
  | 'unauthenticated'
  | 'forbidden'
  | 'not_found'
  | 'validation'
  | 'conflict'
  | 'overflow'
  | 'session_changed'
  | 'network'
  | 'unknown';

export interface AdminApiFailure {
  ok: false;
  error: string;
  code: AdminApiErrorCode;
}

export type AdminApiResult<T> = ({ ok: true } & T) | AdminApiFailure;

export interface AdminSessionGuardOptions {
  /** در صورت ارسال، پاسخ درخواست تنها در صورتی بازگردانده می‌شود که کاربر نشست جاری دقیقاً همین شناسه باشد */
  expectedUserId?: string;
}

export type AdminOrderStatus = OrderStatus | 'unknown';

export type KnownAdminAuditEntityType =
  | 'order'
  | 'product'
  | 'product_variant'
  | 'profile'
  | 'contact_message';

export type AdminAuditEntityType = KnownAdminAuditEntityType | 'unknown';

/** خروجی RPC public.admin_get_dashboard_stats */
export interface AdminDashboardStats {
  totalOrders: number;
  pendingPaymentOrders: number;
  paidOrders: number;
  processingOrders: number;
  roastedOrders: number;
  shippedOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  refundedOrders: number;
  confirmedRevenue: number;
  pendingPaymentVolume: number;
  totalCustomers: number;
  totalProducts: number;
  activeProducts: number;
  totalVariants: number;
  lowStockVariants: number;
  outOfStockVariants: number;
  newContactMessages: number;
  activeNewsletterSubscribers: number;
  generatedAt: string;
}

export interface AdminOrderItemRecord {
  id: string;
  orderId: string;
  productId: string | null;
  variantId: string | null;
  productName: string;
  weight: string;
  sku: string;
  unitPrice: number;
  quantity: number;
  totalPrice: number;
  createdAt: string;
}

export interface AdminOrderRecord {
  id: string;
  userId: string;
  orderNumber: string;
  status: AdminOrderStatus;
  subtotal: number;
  shippingCost: number;
  total: number;
  shippingFullName: string;
  shippingPhone: string;
  shippingProvince: string;
  shippingCity: string;
  shippingPostalCode: string;
  shippingAddress: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  items: AdminOrderItemRecord[];
}

export interface FetchAdminOrdersOptions extends AdminSessionGuardOptions {
  status?: OrderStatus | 'all';
  limit?: number;
}

/** خروجی RPC public.admin_transition_order_status */
export interface AdminOrderCancellationResult {
  orderId: string;
  orderNumber: string;
  previousStatus: OrderStatus;
  status: OrderStatus;
  restockedUnits: number;
  deduplicated: boolean;
  updatedAt: string;
}

export interface TransitionAdminOrderToCancelledInput
  extends AdminSessionGuardOptions {
  orderId: string;
  reason?: string | null;
}

export interface AdminProductVariantRecord {
  id: string;
  productId: string;
  weight: string;
  weightFullLabel: string;
  price: number;
  stock: number;
  sku: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminInventoryProductRecord {
  id: string;
  legacyKey: string | null;
  name: string;
  slug: string;
  category: string;
  categories: string[];
  roastLevel: string;
  origin: string;
  featuredRank: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  variants: AdminProductVariantRecord[];
}

/** خروجی RPC public.admin_adjust_variant_stock */
export interface AdminStockAdjustmentResult {
  variantId: string;
  productId: string;
  sku: string;
  previousStock: number;
  delta: number;
  newStock: number;
  updatedAt: string;
}

export interface AdjustAdminVariantStockInput extends AdminSessionGuardOptions {
  variantId: string;
  delta: number;
  reason: string;
}

export interface AdminCustomerRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  preferredRoast: PreferredRoast;
  preferredBrewMethod: PreferredBrewMethod;
  tastingNotePreference: string;
  createdAt: string;
  updatedAt: string;
}

export interface FetchAdminCustomersOptions extends AdminSessionGuardOptions {
  role?: UserRole | 'all';
  limit?: number;
}

export interface AdminAuditLogRecord {
  id: string;
  actorId: string | null;
  action: string;
  entityType: AdminAuditEntityType;
  entityId: string | null;
  reason: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface FetchAdminAuditLogsOptions extends AdminSessionGuardOptions {
  action?: string;
  entityType?: KnownAdminAuditEntityType | 'all';
  limit?: number;
}

/* ---------- Raw database / RPC row interfaces (matching Migrations 001 & 005) ---------- */

interface RawDashboardStatsRow {
  total_orders: number | string;
  pending_payment_orders: number | string;
  paid_orders: number | string;
  processing_orders: number | string;
  roasted_orders: number | string;
  shipped_orders: number | string;
  delivered_orders: number | string;
  cancelled_orders: number | string;
  refunded_orders: number | string;
  confirmed_revenue: number | string;
  pending_payment_volume: number | string;
  total_customers: number | string;
  total_products: number | string;
  active_products: number | string;
  total_variants: number | string;
  low_stock_variants: number | string;
  out_of_stock_variants: number | string;
  new_contact_messages: number | string;
  active_newsletter_subscribers: number | string;
  generated_at: string;
}

interface RawAdminOrderItemRow {
  id: string;
  order_id: string;
  product_id: string | null;
  variant_id: string | null;
  product_name: string;
  weight: string;
  sku: string;
  unit_price: number | string;
  quantity: number;
  total_price: number | string;
  created_at: string;
}

interface RawAdminOrderRow {
  id: string;
  user_id: string;
  order_number: string;
  status: string;
  subtotal: number | string;
  shipping_cost: number | string;
  total: number | string;
  shipping_full_name: string;
  shipping_phone: string;
  shipping_province: string;
  shipping_city: string;
  shipping_postal_code: string;
  shipping_address: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
  order_items: RawAdminOrderItemRow[] | null;
}

interface RawOrderTransitionRow {
  order_id: string;
  order_number: string;
  previous_status: string;
  status: string;
  restocked_units: number | string;
  deduplicated: boolean;
  updated_at: string;
}

interface RawAdminVariantRow {
  id: string;
  product_id: string;
  weight: string;
  weight_full_label: string;
  price: number | string;
  stock: number;
  sku: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface RawAdminProductRow {
  id: string;
  legacy_key: string | null;
  name: string;
  slug: string;
  category: string;
  categories: string[];
  roast_level: string;
  origin: string;
  featured_rank: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  product_variants: RawAdminVariantRow[] | null;
}

interface RawStockAdjustmentRow {
  variant_id: string;
  product_id: string;
  sku: string;
  previous_stock: number | string;
  delta: number | string;
  new_stock: number | string;
  updated_at: string;
}

interface RawAdminProfileRow {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: string;
  preferred_roast: string;
  preferred_brew_method: string;
  tasting_note_preference: string;
  created_at: string;
  updated_at: string;
}

interface RawAdminAuditLogRow {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  reason: string | null;
  metadata: unknown;
  created_at: string;
}

interface SupabaseErrorLike {
  code?: string;
  message?: string;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const AUDIT_ACTION_PATTERN = /^[a-z0-9_]+(?:\.[a-z0-9_]+)+$/;

const VALID_ORDER_STATUSES = new Set<OrderStatus>([
  'pending_payment',
  'paid',
  'processing',
  'roasted',
  'shipped',
  'delivered',
  'cancelled',
  'refunded',
]);

const VALID_AUDIT_ENTITY_TYPES = new Set<KnownAdminAuditEntityType>([
  'order',
  'product',
  'product_variant',
  'profile',
  'contact_message',
]);

const ADMIN_ORDER_SELECT_COLUMNS = `
  id,
  user_id,
  order_number,
  status,
  subtotal,
  shipping_cost,
  total,
  shipping_full_name,
  shipping_phone,
  shipping_province,
  shipping_city,
  shipping_postal_code,
  shipping_address,
  notes,
  created_at,
  updated_at,
  order_items (
    id,
    order_id,
    product_id,
    variant_id,
    product_name,
    weight,
    sku,
    unit_price,
    quantity,
    total_price,
    created_at
  )
`;

const ADMIN_INVENTORY_SELECT_COLUMNS = `
  id,
  legacy_key,
  name,
  slug,
  category,
  categories,
  roast_level,
  origin,
  featured_rank,
  is_active,
  created_at,
  updated_at,
  product_variants (
    id,
    product_id,
    weight,
    weight_full_label,
    price,
    stock,
    sku,
    is_active,
    created_at,
    updated_at
  )
`;

const ADMIN_CUSTOMER_SELECT_COLUMNS =
  'id, full_name, email, phone, role, preferred_roast, preferred_brew_method, tasting_note_preference, created_at, updated_at';

const ADMIN_AUDIT_LOG_SELECT_COLUMNS =
  'id, actor_id, action, entity_type, entity_id, reason, metadata, created_at';

/* ---------- Internal guards, strict parsers & centralized error mapping ---------- */

type AdminErrorContext =
  | 'stats'
  | 'orders'
  | 'cancel_order'
  | 'inventory'
  | 'adjust_stock'
  | 'customers'
  | 'audit_logs';

const STRICT_NUMERIC_PATTERN = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

function fail(code: AdminApiErrorCode, error: string): AdminApiFailure {
  return { ok: false, code, error };
}

function isValidUuid(value: string): boolean {
  return UUID_PATTERN.test(value.trim());
}

/**
 * تبدیل سخت‌گیرانه مقادیر عددی دریافتی از PostgreSQL/PostgREST:
 * مقدار معتبر 0 و '0.00' حفظ می‌شوند، اما null/undefined/رشته خالی/boolean/NaN/Infinity رد می‌شوند.
 */
function parseRequiredNumber(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.length === 0 || !STRICT_NUMERIC_PATTERN.test(trimmed)) {
      return null;
    }
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function parseRequiredNonNegativeNumber(value: unknown): number | null {
  const parsed = parseRequiredNumber(value);
  return parsed !== null && parsed >= 0 ? parsed : null;
}

function parseRequiredPositiveNumber(value: unknown): number | null {
  const parsed = parseRequiredNumber(value);
  return parsed !== null && parsed > 0 ? parsed : null;
}

function parseRequiredInteger(value: unknown): number | null {
  const parsed = parseRequiredNumber(value);
  return parsed !== null && Number.isSafeInteger(parsed) ? parsed : null;
}

function parseRequiredNonNegativeInteger(value: unknown): number | null {
  const parsed = parseRequiredInteger(value);
  return parsed !== null && parsed >= 0 ? parsed : null;
}

function parseRequiredPositiveInteger(value: unknown): number | null {
  const parsed = parseRequiredInteger(value);
  return parsed !== null && parsed > 0 ? parsed : null;
}

function parseRequiredString(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  return value.trim().length > 0 ? value : null;
}

function parseNullableString(
  value: unknown
): { ok: true; value: string | null } | { ok: false } {
  if (value === null) {
    return { ok: true, value: null };
  }
  if (typeof value === 'string') {
    return { ok: true, value };
  }
  return { ok: false };
}

function parseRequiredBoolean(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null;
}

function parseStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  if (!value.every((entry) => typeof entry === 'string')) {
    return null;
  }
  return [...value];
}

function parsePlainObject(value: unknown): Record<string, unknown> | null {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function clampListLimit(raw: number | undefined, fallback: number): number {
  if (raw === undefined || !Number.isFinite(raw)) {
    return fallback;
  }
  return Math.min(ADMIN_MAX_LIST_LIMIT, Math.max(1, Math.trunc(raw)));
}

/** تشخیص قطعی وضعیت شناخته‌شده سفارش */
export function isKnownOrderStatus(
  status: AdminOrderStatus
): status is OrderStatus {
  return VALID_ORDER_STATUSES.has(status as OrderStatus);
}

/**
 * گارد صریح Fail-Closed برای واجد شرایط بودن لغو سفارش در UI آینده:
 * وضعیت‌های ناشناخته یا هر وضعیتی به‌جز pending_payment هرگز قابل لغو نیستند.
 */
export function isOrderEligibleForCancellation(
  order: Pick<AdminOrderRecord, 'status'>
): boolean {
  return order.status === 'pending_payment';
}

function parseKnownOrderStatus(raw: unknown): OrderStatus | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const normalized = raw.trim();
  return VALID_ORDER_STATUSES.has(normalized as OrderStatus)
    ? (normalized as OrderStatus)
    : null;
}

/**
 * Fail-Closed: وضعیت‌های ناشناخته هرگز به 'pending_payment' تبدیل نمی‌شوند تا قابل لغو نشوند.
 */
function parseOrderStatus(raw: unknown): AdminOrderStatus | null {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return null;
  }
  const normalized = raw.trim();
  if (VALID_ORDER_STATUSES.has(normalized as OrderStatus)) {
    return normalized as OrderStatus;
  }
  return 'unknown';
}

/**
 * Fail-Closed: انواع موجودیت ممیزی ناشناخته هرگز به 'order' تبدیل نمی‌شوند.
 */
function parseAuditEntityType(raw: unknown): AdminAuditEntityType | null {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return null;
  }
  const normalized = raw.trim();
  if (VALID_AUDIT_ENTITY_TYPES.has(normalized as KnownAdminAuditEntityType)) {
    return normalized as KnownAdminAuditEntityType;
  }
  return 'unknown';
}

function isNetworkErrorMessage(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('failed to fetch') ||
    lower.includes('network') ||
    lower.includes('fetch error') ||
    lower.includes('timeout')
  );
}

function isPermissionDeniedError(code: string, lowerMessage: string): boolean {
  return (
    code === '42501' ||
    lowerMessage.includes('forbidden: administrator') ||
    lowerMessage.includes('permission denied') ||
    lowerMessage.includes('insufficient privilege') ||
    lowerMessage.includes('insufficient_privilege') ||
    lowerMessage.includes('row-level security')
  );
}

function extractErrorLike(err: unknown): SupabaseErrorLike | null {
  if (!err || typeof err !== 'object') {
    return typeof err === 'string' ? { message: err } : null;
  }
  const candidate = err as { code?: unknown; message?: unknown };
  return {
    code: typeof candidate.code === 'string' ? candidate.code : undefined,
    message:
      typeof candidate.message === 'string' ? candidate.message : undefined,
  };
}

/**
 * نگاشت متمرکز و امن خطاهای Supabase / PostgreSQL بدون افشای ساختار داخلی دیتابیس.
 * تضمین می‌کند خطاهای دسترسی (به‌ویژه 42501) در تمام توابع اکسپورت‌شده با code: 'forbidden' بازگردند.
 */
function mapAdminSupabaseError(
  error: SupabaseErrorLike | null | undefined,
  context: AdminErrorContext
): AdminApiFailure {
  const code = (error?.code ?? '').trim().toUpperCase();
  const message = (error?.message ?? '').trim();
  const lower = message.toLowerCase();

  if (isPermissionDeniedError(code, lower)) {
    return fail(
      'forbidden',
      'Administrator privileges are required to perform this action.'
    );
  }

  if (
    code === 'PGRST301' ||
    lower.includes('jwt expired') ||
    lower.includes('invalid jwt') ||
    lower.includes('not authenticated')
  ) {
    return fail(
      'unauthenticated',
      'Your session has expired. Please sign in again.'
    );
  }

  if (isNetworkErrorMessage(message)) {
    return fail(
      'network',
      'Network error while contacting the server. Please check your connection and try again.'
    );
  }

  if (context === 'stats') {
    if (code === '22023') {
      return fail(
        'validation',
        'Low stock threshold must be a whole number between 1 and 100.'
      );
    }
    return fail('unknown', 'Unable to load dashboard statistics right now.');
  }

  if (context === 'orders') {
    return fail('unknown', 'Unable to load orders right now.');
  }

  if (context === 'cancel_order') {
    if (code === 'P0002') {
      if (lower.includes('variant')) {
        return fail(
          'not_found',
          'Cannot cancel this order because one or more referenced product variants no longer exist.'
        );
      }
      return fail('not_found', 'The selected order could not be found.');
    }

    if (code === '22023') {
      if (lower.includes('no longer linked to a product variant')) {
        return fail(
          'validation',
          'Cannot cancel this order because one or more items are no longer linked to a product variant for inventory restoration.'
        );
      }
      if (lower.includes('pending_payment status can be cancelled')) {
        return fail(
          'validation',
          'Only orders awaiting payment can be cancelled.'
        );
      }
      if (lower.includes('reason must be between')) {
        return fail(
          'validation',
          'Cancellation reason must be between 3 and 500 characters when provided.'
        );
      }
      if (lower.includes('only cancellation')) {
        return fail(
          'validation',
          'Only cancellation of pending-payment orders is currently supported.'
        );
      }
      return fail(
        'validation',
        'This order cannot be cancelled with the provided details.'
      );
    }

    if (code === '22003') {
      return fail(
        'overflow',
        'Inventory restoration limit exceeded. Cancellation was aborted without modifying stock.'
      );
    }

    if (code === '40001') {
      return fail(
        'conflict',
        'This order or its inventory changed concurrently. Please refresh and try again.'
      );
    }

    return fail('unknown', 'Unable to cancel this order right now.');
  }

  if (context === 'inventory') {
    return fail('unknown', 'Unable to load inventory right now.');
  }

  if (context === 'adjust_stock') {
    if (code === 'P0002') {
      return fail(
        'not_found',
        'The selected product variant could not be found.'
      );
    }

    if (code === '22023') {
      if (
        lower.includes('negative inventory') ||
        lower.includes('insufficient stock')
      ) {
        return fail(
          'validation',
          'Stock adjustment cannot reduce inventory below zero.'
        );
      }
      if (lower.includes('reason')) {
        return fail(
          'validation',
          'A reason between 3 and 500 characters is required for stock adjustments.'
        );
      }
      if (
        lower.includes('between -10000 and 10000') ||
        lower.includes('non-zero')
      ) {
        return fail(
          'validation',
          'Stock adjustment delta must be a non-zero whole number between -10,000 and 10,000.'
        );
      }
      return fail(
        'validation',
        'Please review the stock adjustment amount and reason.'
      );
    }

    if (code === '22003') {
      return fail(
        'overflow',
        'This adjustment exceeds the maximum supported inventory count.'
      );
    }

    if (code === '40001') {
      return fail(
        'conflict',
        'Inventory changed concurrently. Please refresh and try again.'
      );
    }

    return fail('unknown', 'Unable to adjust variant stock right now.');
  }

  if (context === 'customers') {
    return fail('unknown', 'Unable to load customer profiles right now.');
  }

  return fail('unknown', 'Unable to load audit logs right now.');
}

function mapAdminCaughtError(
  err: unknown,
  context: AdminErrorContext
): AdminApiFailure {
  return mapAdminSupabaseError(extractErrorLike(err), context);
}

/**
 * گارد نشست برای هر درخواست:
 * - پیش از شروع، شناسه کاربر نشست فعال (و انطباق با expectedUserId) را بررسی می‌کند.
 * - حین اجرای درخواست، یک اشتراک موقت onAuthStateChange (فقط فلگ همگام بدون فراخوانی Auth/DB)
 *   هرگونه SIGNED_OUT یا تغییر user.id را ثبت می‌کند تا حتی تغییر موقت نشست حین درخواست نیز شناسایی شود.
 * - پس از پایان درخواست، پاسخ تنها در صورت تداوم کامل نشست بازگردانده می‌شود و در finally اشتراک لغو می‌شود.
 */
async function beginAdminSessionGuard(
  context: AdminErrorContext,
  expectedUserId?: string
): Promise<
  | {
      ok: true;
      userId: string;
      verify: () => Promise<AdminApiFailure | null>;
      dispose: () => void;
    }
  | AdminApiFailure
> {
  const client = supabase;
  if (!client) {
    return fail(
      'unconfigured',
      'Admin service is unavailable because Supabase is not configured.'
    );
  }

  let startedUserId: string;
  try {
    const { data, error } = await client.auth.getSession();
    if (error) {
      const mapped = mapAdminSupabaseError(error, context);
      if (mapped.code === 'forbidden' || mapped.code === 'unauthenticated') {
        return mapped;
      }
      return fail(
        'unauthenticated',
        'Please sign in with an administrator account to continue.'
      );
    }

    const userId = data.session?.user?.id ?? null;
    if (!userId) {
      return fail(
        'unauthenticated',
        'Please sign in with an administrator account to continue.'
      );
    }

    if (expectedUserId && userId !== expectedUserId) {
      return fail(
        'session_changed',
        'Your active session changed. Please reload the admin dashboard.'
      );
    }

    startedUserId = userId;
  } catch (err) {
    const mapped = mapAdminCaughtError(err, context);
    if (mapped.code === 'forbidden' || mapped.code === 'network') {
      return mapped;
    }
    return fail(
      'network',
      'Unable to verify your active session. Please check your connection.'
    );
  }

  let authChangedDuringRequest = false;
  const {
    data: { subscription },
  } = client.auth.onAuthStateChange((event, nextSession) => {
    const nextUserId = nextSession?.user?.id ?? null;
    if (
      event === 'SIGNED_OUT' ||
      !nextUserId ||
      nextUserId !== startedUserId ||
      (expectedUserId && nextUserId !== expectedUserId)
    ) {
      authChangedDuringRequest = true;
    }
  });

  const verify = async (): Promise<AdminApiFailure | null> => {
    if (authChangedDuringRequest) {
      return fail(
        'session_changed',
        'Your active session changed while loading admin data. Results were discarded.'
      );
    }

    if (!supabase || supabase !== client) {
      return fail(
        'session_changed',
        'Your active session changed. Please reload the admin dashboard.'
      );
    }

    try {
      const { data, error } = await client.auth.getSession();
      const currentUserId = data.session?.user?.id ?? null;
      if (
        authChangedDuringRequest ||
        error ||
        !currentUserId ||
        currentUserId !== startedUserId ||
        (expectedUserId && currentUserId !== expectedUserId)
      ) {
        return fail(
          'session_changed',
          'Your active session changed while loading admin data. Results were discarded.'
        );
      }
      return null;
    } catch {
      return fail(
        'session_changed',
        'Unable to verify session continuity. Results were discarded.'
      );
    }
  };

  const dispose = () => {
    subscription.unsubscribe();
  };

  return { ok: true, userId: startedUserId, verify, dispose };
}

/* ---------- Strict row parsers (matching Migrations 001 & 005) ---------- */

function parseDashboardStatsRow(raw: unknown): AdminDashboardStats | null {
  const obj = parsePlainObject(raw);
  if (!obj) {
    return null;
  }

  const totalOrders = parseRequiredNonNegativeInteger(obj.total_orders);
  const pendingPaymentOrders = parseRequiredNonNegativeInteger(
    obj.pending_payment_orders
  );
  const paidOrders = parseRequiredNonNegativeInteger(obj.paid_orders);
  const processingOrders = parseRequiredNonNegativeInteger(obj.processing_orders);
  const roastedOrders = parseRequiredNonNegativeInteger(obj.roasted_orders);
  const shippedOrders = parseRequiredNonNegativeInteger(obj.shipped_orders);
  const deliveredOrders = parseRequiredNonNegativeInteger(obj.delivered_orders);
  const cancelledOrders = parseRequiredNonNegativeInteger(obj.cancelled_orders);
  const refundedOrders = parseRequiredNonNegativeInteger(obj.refunded_orders);
  const confirmedRevenue = parseRequiredNonNegativeNumber(obj.confirmed_revenue);
  const pendingPaymentVolume = parseRequiredNonNegativeNumber(
    obj.pending_payment_volume
  );
  const totalCustomers = parseRequiredNonNegativeInteger(obj.total_customers);
  const totalProducts = parseRequiredNonNegativeInteger(obj.total_products);
  const activeProducts = parseRequiredNonNegativeInteger(obj.active_products);
  const totalVariants = parseRequiredNonNegativeInteger(obj.total_variants);
  const lowStockVariants = parseRequiredNonNegativeInteger(
    obj.low_stock_variants
  );
  const outOfStockVariants = parseRequiredNonNegativeInteger(
    obj.out_of_stock_variants
  );
  const newContactMessages = parseRequiredNonNegativeInteger(
    obj.new_contact_messages
  );
  const activeNewsletterSubscribers = parseRequiredNonNegativeInteger(
    obj.active_newsletter_subscribers
  );
  const generatedAt = parseRequiredString(obj.generated_at);

  if (
    totalOrders === null ||
    pendingPaymentOrders === null ||
    paidOrders === null ||
    processingOrders === null ||
    roastedOrders === null ||
    shippedOrders === null ||
    deliveredOrders === null ||
    cancelledOrders === null ||
    refundedOrders === null ||
    confirmedRevenue === null ||
    pendingPaymentVolume === null ||
    totalCustomers === null ||
    totalProducts === null ||
    activeProducts === null ||
    totalVariants === null ||
    lowStockVariants === null ||
    outOfStockVariants === null ||
    newContactMessages === null ||
    activeNewsletterSubscribers === null ||
    generatedAt === null
  ) {
    return null;
  }

  return {
    totalOrders,
    pendingPaymentOrders,
    paidOrders,
    processingOrders,
    roastedOrders,
    shippedOrders,
    deliveredOrders,
    cancelledOrders,
    refundedOrders,
    confirmedRevenue,
    pendingPaymentVolume,
    totalCustomers,
    totalProducts,
    activeProducts,
    totalVariants,
    lowStockVariants,
    outOfStockVariants,
    newContactMessages,
    activeNewsletterSubscribers,
    generatedAt,
  };
}

function parseRawOrderItemRow(raw: unknown): AdminOrderItemRecord | null {
  const item = parsePlainObject(raw);
  if (!item) {
    return null;
  }

  const id = parseRequiredString(item.id);
  const orderId = parseRequiredString(item.order_id);
  const productId = parseNullableString(item.product_id);
  const variantId = parseNullableString(item.variant_id);
  const productName = parseRequiredString(item.product_name);
  const weight = parseRequiredString(item.weight);
  const sku = parseRequiredString(item.sku);
  const unitPrice = parseRequiredPositiveNumber(item.unit_price);
  const quantity = parseRequiredPositiveInteger(item.quantity);
  const totalPrice = parseRequiredPositiveNumber(item.total_price);
  const createdAt = parseRequiredString(item.created_at);

  if (
    id === null ||
    orderId === null ||
    !productId.ok ||
    !variantId.ok ||
    productName === null ||
    weight === null ||
    sku === null ||
    unitPrice === null ||
    quantity === null ||
    totalPrice === null ||
    createdAt === null
  ) {
    return null;
  }

  return {
    id,
    orderId,
    productId: productId.value,
    variantId: variantId.value,
    productName,
    weight,
    sku,
    unitPrice,
    quantity,
    totalPrice,
    createdAt,
  };
}

function parseRawOrderRow(raw: unknown): AdminOrderRecord | null {
  const row = parsePlainObject(raw);
  if (!row) {
    return null;
  }

  const id = parseRequiredString(row.id);
  const userId = parseRequiredString(row.user_id);
  const orderNumber = parseRequiredString(row.order_number);
  const status = parseOrderStatus(row.status);
  const subtotal = parseRequiredNonNegativeNumber(row.subtotal);
  const shippingCost = parseRequiredNonNegativeNumber(row.shipping_cost);
  const total = parseRequiredNonNegativeNumber(row.total);
  const shippingFullName = parseRequiredString(row.shipping_full_name);
  const shippingPhone = parseRequiredString(row.shipping_phone);
  const shippingProvince = parseRequiredString(row.shipping_province);
  const shippingCity = parseRequiredString(row.shipping_city);
  const shippingPostalCode = parseRequiredString(row.shipping_postal_code);
  const shippingAddress = parseRequiredString(row.shipping_address);
  const notes = parseNullableString(row.notes);
  const createdAt = parseRequiredString(row.created_at);
  const updatedAt = parseRequiredString(row.updated_at);

  if (
    id === null ||
    userId === null ||
    orderNumber === null ||
    status === null ||
    subtotal === null ||
    shippingCost === null ||
    total === null ||
    shippingFullName === null ||
    shippingPhone === null ||
    shippingProvince === null ||
    shippingCity === null ||
    shippingPostalCode === null ||
    shippingAddress === null ||
    !notes.ok ||
    createdAt === null ||
    updatedAt === null ||
    !Array.isArray(row.order_items)
  ) {
    return null;
  }

  const items: AdminOrderItemRecord[] = [];
  for (const rawItem of row.order_items) {
    const parsedItem = parseRawOrderItemRow(rawItem);
    if (!parsedItem) {
      return null;
    }
    items.push(parsedItem);
  }

  return {
    id,
    userId,
    orderNumber,
    status,
    subtotal,
    shippingCost,
    total,
    shippingFullName,
    shippingPhone,
    shippingProvince,
    shippingCity,
    shippingPostalCode,
    shippingAddress,
    notes: notes.value,
    createdAt,
    updatedAt,
    items,
  };
}

function parseOrderTransitionRow(
  raw: unknown
): AdminOrderCancellationResult | null {
  const row = parsePlainObject(raw);
  if (!row) {
    return null;
  }

  const orderId = parseRequiredString(row.order_id);
  const orderNumber = parseRequiredString(row.order_number);
  const previousStatus = parseKnownOrderStatus(row.previous_status);
  const status = parseKnownOrderStatus(row.status);
  const restockedUnits = parseRequiredNonNegativeInteger(row.restocked_units);
  const deduplicated = parseRequiredBoolean(row.deduplicated);
  const updatedAt = parseRequiredString(row.updated_at);

  if (
    orderId === null ||
    orderNumber === null ||
    previousStatus === null ||
    status !== 'cancelled' ||
    (previousStatus !== 'pending_payment' && previousStatus !== 'cancelled') ||
    restockedUnits === null ||
    deduplicated === null ||
    updatedAt === null
  ) {
    return null;
  }

  return {
    orderId,
    orderNumber,
    previousStatus,
    status,
    restockedUnits,
    deduplicated,
    updatedAt,
  };
}

function parseRawVariantRow(raw: unknown): AdminProductVariantRecord | null {
  const variant = parsePlainObject(raw);
  if (!variant) {
    return null;
  }

  const id = parseRequiredString(variant.id);
  const productId = parseRequiredString(variant.product_id);
  const weight = parseRequiredString(variant.weight);
  const weightFullLabel = parseRequiredString(variant.weight_full_label);
  const price = parseRequiredPositiveNumber(variant.price);
  const stock = parseRequiredNonNegativeInteger(variant.stock);
  const sku = parseRequiredString(variant.sku);
  const isActive = parseRequiredBoolean(variant.is_active);
  const createdAt = parseRequiredString(variant.created_at);
  const updatedAt = parseRequiredString(variant.updated_at);

  if (
    id === null ||
    productId === null ||
    weight === null ||
    weightFullLabel === null ||
    price === null ||
    stock === null ||
    sku === null ||
    isActive === null ||
    createdAt === null ||
    updatedAt === null
  ) {
    return null;
  }

  return {
    id,
    productId,
    weight,
    weightFullLabel,
    price,
    stock,
    sku,
    isActive,
    createdAt,
    updatedAt,
  };
}

function parseRawInventoryProductRow(
  raw: unknown
): AdminInventoryProductRecord | null {
  const row = parsePlainObject(raw);
  if (!row) {
    return null;
  }

  const id = parseRequiredString(row.id);
  const legacyKey = parseNullableString(row.legacy_key);
  const name = parseRequiredString(row.name);
  const slug = parseRequiredString(row.slug);
  const category = parseRequiredString(row.category);
  const categories = parseStringArray(row.categories);
  const roastLevel = parseRequiredString(row.roast_level);
  const origin = parseRequiredString(row.origin);
  const featuredRank = parseRequiredPositiveInteger(row.featured_rank);
  const isActive = parseRequiredBoolean(row.is_active);
  const createdAt = parseRequiredString(row.created_at);
  const updatedAt = parseRequiredString(row.updated_at);

  if (
    id === null ||
    !legacyKey.ok ||
    name === null ||
    slug === null ||
    category === null ||
    categories === null ||
    roastLevel === null ||
    origin === null ||
    featuredRank === null ||
    isActive === null ||
    createdAt === null ||
    updatedAt === null ||
    !Array.isArray(row.product_variants)
  ) {
    return null;
  }

  const variants: AdminProductVariantRecord[] = [];
  for (const rawVariant of row.product_variants) {
    const parsedVariant = parseRawVariantRow(rawVariant);
    if (!parsedVariant) {
      return null;
    }
    variants.push(parsedVariant);
  }
  variants.sort((a, b) => a.price - b.price || a.sku.localeCompare(b.sku));

  return {
    id,
    legacyKey: legacyKey.value,
    name,
    slug,
    category,
    categories,
    roastLevel,
    origin,
    featuredRank,
    isActive,
    createdAt,
    updatedAt,
    variants,
  };
}

function parseStockAdjustmentRow(
  raw: unknown
): AdminStockAdjustmentResult | null {
  const row = parsePlainObject(raw);
  if (!row) {
    return null;
  }

  const variantId = parseRequiredString(row.variant_id);
  const productId = parseRequiredString(row.product_id);
  const sku = parseRequiredString(row.sku);
  const previousStock = parseRequiredNonNegativeInteger(row.previous_stock);
  const delta = parseRequiredInteger(row.delta);
  const newStock = parseRequiredNonNegativeInteger(row.new_stock);
  const updatedAt = parseRequiredString(row.updated_at);

  if (
    variantId === null ||
    productId === null ||
    sku === null ||
    previousStock === null ||
    delta === null ||
    delta === 0 ||
    delta < ADMIN_STOCK_DELTA_MIN ||
    delta > ADMIN_STOCK_DELTA_MAX ||
    newStock === null ||
    updatedAt === null
  ) {
    return null;
  }

  return {
    variantId,
    productId,
    sku,
    previousStock,
    delta,
    newStock,
    updatedAt,
  };
}

function parseRawCustomerRow(raw: unknown): AdminCustomerRecord | null {
  const row = parsePlainObject(raw);
  if (!row) {
    return null;
  }

  const id = parseRequiredString(row.id);
  const fullName = parseRequiredString(row.full_name);
  const email = parseRequiredString(row.email);
  const phone = parseNullableString(row.phone);
  const rawRole = parseRequiredString(row.role);
  const rawRoast = parseRequiredString(row.preferred_roast);
  const rawBrew = parseRequiredString(row.preferred_brew_method);
  const tastingNotePreference = parseRequiredString(row.tasting_note_preference);
  const createdAt = parseRequiredString(row.created_at);
  const updatedAt = parseRequiredString(row.updated_at);

  if (
    id === null ||
    fullName === null ||
    email === null ||
    !phone.ok ||
    (rawRole !== 'customer' && rawRole !== 'admin') ||
    rawRoast === null ||
    !ROAST_PREFERENCE_OPTIONS.includes(rawRoast as PreferredRoast) ||
    rawBrew === null ||
    !BREW_PREFERENCE_OPTIONS.includes(rawBrew as PreferredBrewMethod) ||
    tastingNotePreference === null ||
    createdAt === null ||
    updatedAt === null
  ) {
    return null;
  }

  return {
    id,
    fullName,
    email,
    phone: phone.value,
    role: rawRole,
    preferredRoast: rawRoast as PreferredRoast,
    preferredBrewMethod: rawBrew as PreferredBrewMethod,
    tastingNotePreference,
    createdAt,
    updatedAt,
  };
}

function parseRawAuditLogRow(raw: unknown): AdminAuditLogRecord | null {
  const row = parsePlainObject(raw);
  if (!row) {
    return null;
  }

  const id = parseRequiredString(row.id);
  const actorId = parseNullableString(row.actor_id);
  const action = parseRequiredString(row.action);
  const entityType = parseAuditEntityType(row.entity_type);
  const entityId = parseNullableString(row.entity_id);
  const reason = parseNullableString(row.reason);
  const metadata = parsePlainObject(row.metadata);
  const createdAt = parseRequiredString(row.created_at);

  if (
    id === null ||
    !actorId.ok ||
    action === null ||
    entityType === null ||
    !entityId.ok ||
    !reason.ok ||
    metadata === null ||
    createdAt === null
  ) {
    return null;
  }

  return {
    id,
    actorId: actorId.value,
    action,
    entityType,
    entityId: entityId.value,
    reason: reason.value,
    metadata,
    createdAt,
  };
}

/* ---------- Exported Admin API Functions ---------- */

/**
 * دریافت آمار تجمیع‌شده داشبورد ادمین از RPC سمت سرور:
 * public.admin_get_dashboard_stats(p_low_stock_threshold)
 */
export async function fetchAdminDashboardStats(
  lowStockThreshold: number = ADMIN_LOW_STOCK_THRESHOLD_DEFAULT,
  options?: AdminSessionGuardOptions
): Promise<AdminApiResult<{ stats: AdminDashboardStats }>> {
  if (
    !Number.isInteger(lowStockThreshold) ||
    lowStockThreshold < ADMIN_LOW_STOCK_THRESHOLD_MIN ||
    lowStockThreshold > ADMIN_LOW_STOCK_THRESHOLD_MAX
  ) {
    return fail(
      'validation',
      `Low stock threshold must be a whole number between ${ADMIN_LOW_STOCK_THRESHOLD_MIN} and ${ADMIN_LOW_STOCK_THRESHOLD_MAX}.`
    );
  }

  const guard = await beginAdminSessionGuard('stats', options?.expectedUserId);
  if (!guard.ok) {
    return guard;
  }

  try {
    const client = supabase;
    if (!client) {
      return fail(
        'session_changed',
        'Your active session changed. Please reload the admin dashboard.'
      );
    }

    const { data, error } = await client.rpc('admin_get_dashboard_stats', {
      p_low_stock_threshold: lowStockThreshold,
    });

    const continuityError = await guard.verify();
    if (continuityError) {
      return continuityError;
    }

    if (error) {
      return mapAdminSupabaseError(error, 'stats');
    }

    const rawRow: unknown = Array.isArray(data) ? data[0] : data;
    const stats = parseDashboardStatsRow(rawRow);
    if (!stats) {
      return fail(
        'unknown',
        'The server returned an unexpected dashboard statistics response.'
      );
    }

    return { ok: true, stats };
  } catch (err) {
    const continuityError = await guard.verify();
    if (continuityError) {
      return continuityError;
    }
    return mapAdminCaughtError(err, 'stats');
  } finally {
    guard.dispose();
  }
}

/**
 * دریافت فهرست سفارش‌های کل فروشگاه به همراه اقلام هر سفارش تحت RLS ادمین (orders_select_own_or_admin).
 * بدون فیلتر user_id فراخوانی می‌شود؛ محدودسازی دسترسی منحصراً در سمت دیتابیس اعمال می‌گردد.
 */
export async function fetchAdminOrders(
  options?: FetchAdminOrdersOptions
): Promise<AdminApiResult<{ orders: AdminOrderRecord[] }>> {
  const statusFilter = options?.status ?? 'all';
  if (statusFilter !== 'all' && !VALID_ORDER_STATUSES.has(statusFilter)) {
    return fail('validation', 'Please select a valid order status filter.');
  }

  const limit = clampListLimit(options?.limit, ADMIN_DEFAULT_ORDERS_LIMIT);

  const guard = await beginAdminSessionGuard('orders', options?.expectedUserId);
  if (!guard.ok) {
    return guard;
  }

  try {
    const client = supabase;
    if (!client) {
      return fail(
        'session_changed',
        'Your active session changed. Please reload the admin dashboard.'
      );
    }

    let query = client
      .from('orders')
      .select(ADMIN_ORDER_SELECT_COLUMNS)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (statusFilter !== 'all') {
      query = query.eq('status', statusFilter);
    }

    const { data, error } = await query;

    const continuityError = await guard.verify();
    if (continuityError) {
      return continuityError;
    }

    if (error) {
      return mapAdminSupabaseError(error, 'orders');
    }

    if (!Array.isArray(data)) {
      return fail('unknown', 'The server returned an unexpected orders response.');
    }

    const orders: AdminOrderRecord[] = [];
    for (const rawRow of data) {
      const parsed = parseRawOrderRow(rawRow);
      if (!parsed) {
        return fail(
          'unknown',
          'The server returned an unexpected orders response.'
        );
      }
      orders.push(parsed);
    }

    return { ok: true, orders };
  } catch (err) {
    const continuityError = await guard.verify();
    if (continuityError) {
      return continuityError;
    }
    return mapAdminCaughtError(err, 'orders');
  } finally {
    guard.dispose();
  }
}

/**
 * لغو اتمیک سفارش (صرفاً pending_payment -> cancelled) از طریق RPC امن:
 * public.admin_transition_order_status(p_order_id, p_next_status, p_reason)
 * هیچ UPDATE مستقیمی روی public.orders انجام نمی‌شود.
 */
export async function transitionAdminOrderToCancelled(
  input: TransitionAdminOrderToCancelledInput
): Promise<AdminApiResult<{ result: AdminOrderCancellationResult }>> {
  const orderId = input.orderId.trim();
  if (!isValidUuid(orderId)) {
    return fail('validation', 'A valid order identifier is required.');
  }

  const trimmedReason = (input.reason ?? '').trim();
  if (
    trimmedReason.length > 0 &&
    (trimmedReason.length < ADMIN_REASON_MIN_LENGTH ||
      trimmedReason.length > ADMIN_REASON_MAX_LENGTH)
  ) {
    return fail(
      'validation',
      `Cancellation reason must be between ${ADMIN_REASON_MIN_LENGTH} and ${ADMIN_REASON_MAX_LENGTH} characters when provided.`
    );
  }

  const guard = await beginAdminSessionGuard(
    'cancel_order',
    input.expectedUserId
  );
  if (!guard.ok) {
    return guard;
  }

  try {
    const client = supabase;
    if (!client) {
      return fail(
        'session_changed',
        'Your active session changed. Please reload the admin dashboard.'
      );
    }

    const { data, error } = await client.rpc('admin_transition_order_status', {
      p_order_id: orderId,
      p_next_status: 'cancelled',
      p_reason: trimmedReason.length > 0 ? trimmedReason : null,
    });

    const continuityError = await guard.verify();
    if (continuityError) {
      return continuityError;
    }

    if (error) {
      return mapAdminSupabaseError(error, 'cancel_order');
    }

    const rawRow: unknown = Array.isArray(data) ? data[0] : data;
    const result = parseOrderTransitionRow(rawRow);
    if (!result || result.orderId.toLowerCase() !== orderId.toLowerCase()) {
      return fail(
        'unknown',
        'The server returned an unexpected order cancellation response.'
      );
    }

    return { ok: true, result };
  } catch (err) {
    const continuityError = await guard.verify();
    if (continuityError) {
      return continuityError;
    }
    return mapAdminCaughtError(err, 'cancel_order');
  } finally {
    guard.dispose();
  }
}

/**
 * دریافت کامل محصولات و واریانت‌های موجودی (شامل موارد فعال و غیرفعال) تحت RLS ادمین.
 */
export async function fetchAdminInventory(
  options?: AdminSessionGuardOptions
): Promise<AdminApiResult<{ products: AdminInventoryProductRecord[] }>> {
  const guard = await beginAdminSessionGuard(
    'inventory',
    options?.expectedUserId
  );
  if (!guard.ok) {
    return guard;
  }

  try {
    const client = supabase;
    if (!client) {
      return fail(
        'session_changed',
        'Your active session changed. Please reload the admin dashboard.'
      );
    }

    const { data, error } = await client
      .from('products')
      .select(ADMIN_INVENTORY_SELECT_COLUMNS)
      .order('featured_rank', { ascending: true })
      .order('name', { ascending: true });

    const continuityError = await guard.verify();
    if (continuityError) {
      return continuityError;
    }

    if (error) {
      return mapAdminSupabaseError(error, 'inventory');
    }

    if (!Array.isArray(data)) {
      return fail(
        'unknown',
        'The server returned an unexpected inventory response.'
      );
    }

    const products: AdminInventoryProductRecord[] = [];
    for (const rawRow of data) {
      const parsed = parseRawInventoryProductRow(rawRow);
      if (!parsed) {
        return fail(
          'unknown',
          'The server returned an unexpected inventory response.'
        );
      }
      products.push(parsed);
    }

    return { ok: true, products };
  } catch (err) {
    const continuityError = await guard.verify();
    if (continuityError) {
      return continuityError;
    }
    return mapAdminCaughtError(err, 'inventory');
  } finally {
    guard.dispose();
  }
}

/**
 * تعدیل اتمیک موجودی یک واریانت از طریق RPC امن:
 * public.admin_adjust_variant_stock(p_variant_id, p_delta, p_reason)
 */
export async function adjustAdminVariantStock(
  input: AdjustAdminVariantStockInput
): Promise<AdminApiResult<{ result: AdminStockAdjustmentResult }>> {
  const variantId = input.variantId.trim();
  if (!isValidUuid(variantId)) {
    return fail('validation', 'A valid product variant identifier is required.');
  }

  if (
    !Number.isInteger(input.delta) ||
    input.delta === 0 ||
    input.delta < ADMIN_STOCK_DELTA_MIN ||
    input.delta > ADMIN_STOCK_DELTA_MAX
  ) {
    return fail(
      'validation',
      `Stock adjustment delta must be a non-zero whole number between ${ADMIN_STOCK_DELTA_MIN.toLocaleString('en-US')} and ${ADMIN_STOCK_DELTA_MAX.toLocaleString('en-US')}.`
    );
  }

  const trimmedReason = input.reason.trim();
  if (
    trimmedReason.length < ADMIN_REASON_MIN_LENGTH ||
    trimmedReason.length > ADMIN_REASON_MAX_LENGTH
  ) {
    return fail(
      'validation',
      `A reason between ${ADMIN_REASON_MIN_LENGTH} and ${ADMIN_REASON_MAX_LENGTH} characters is required for stock adjustments.`
    );
  }

  const guard = await beginAdminSessionGuard(
    'adjust_stock',
    input.expectedUserId
  );
  if (!guard.ok) {
    return guard;
  }

  try {
    const client = supabase;
    if (!client) {
      return fail(
        'session_changed',
        'Your active session changed. Please reload the admin dashboard.'
      );
    }

    const { data, error } = await client.rpc('admin_adjust_variant_stock', {
      p_variant_id: variantId,
      p_delta: input.delta,
      p_reason: trimmedReason,
    });

    const continuityError = await guard.verify();
    if (continuityError) {
      return continuityError;
    }

    if (error) {
      return mapAdminSupabaseError(error, 'adjust_stock');
    }

    const rawRow: unknown = Array.isArray(data) ? data[0] : data;
    const result = parseStockAdjustmentRow(rawRow);
    if (!result) {
      return fail(
        'unknown',
        'The server returned an unexpected stock adjustment response.'
      );
    }

    const expectedStock = result.previousStock + result.delta;
    if (
      !Number.isSafeInteger(expectedStock) ||
      result.variantId.toLowerCase() !== variantId.toLowerCase() ||
      result.delta !== input.delta ||
      result.newStock !== expectedStock
    ) {
      return fail(
        'unknown',
        'The server returned an unexpected stock adjustment response.'
      );
    }

    return { ok: true, result };
  } catch (err) {
    const continuityError = await guard.verify();
    if (continuityError) {
      return continuityError;
    }
    return mapAdminCaughtError(err, 'adjust_stock');
  } finally {
    guard.dispose();
  }
}

/**
 * دریافت فهرست فقط‌خواندنی پروفایل کاربران تحت RLS ادمین (profiles_select_own_or_admin).
 */
export async function fetchAdminCustomers(
  options?: FetchAdminCustomersOptions
): Promise<AdminApiResult<{ customers: AdminCustomerRecord[] }>> {
  const roleFilter = options?.role ?? 'all';
  if (roleFilter !== 'all' && roleFilter !== 'customer' && roleFilter !== 'admin') {
    return fail('validation', 'Please select a valid role filter.');
  }

  const limit = clampListLimit(options?.limit, ADMIN_DEFAULT_CUSTOMERS_LIMIT);

  const guard = await beginAdminSessionGuard(
    'customers',
    options?.expectedUserId
  );
  if (!guard.ok) {
    return guard;
  }

  try {
    const client = supabase;
    if (!client) {
      return fail(
        'session_changed',
        'Your active session changed. Please reload the admin dashboard.'
      );
    }

    let query = client
      .from('profiles')
      .select(ADMIN_CUSTOMER_SELECT_COLUMNS)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (roleFilter !== 'all') {
      query = query.eq('role', roleFilter);
    }

    const { data, error } = await query;

    const continuityError = await guard.verify();
    if (continuityError) {
      return continuityError;
    }

    if (error) {
      return mapAdminSupabaseError(error, 'customers');
    }

    if (!Array.isArray(data)) {
      return fail(
        'unknown',
        'The server returned an unexpected customer profiles response.'
      );
    }

    const customers: AdminCustomerRecord[] = [];
    for (const rawRow of data) {
      const parsed = parseRawCustomerRow(rawRow);
      if (!parsed) {
        return fail(
          'unknown',
          'The server returned an unexpected customer profiles response.'
        );
      }
      customers.push(parsed);
    }

    return { ok: true, customers };
  } catch (err) {
    const continuityError = await guard.verify();
    if (continuityError) {
      return continuityError;
    }
    return mapAdminCaughtError(err, 'customers');
  } finally {
    guard.dispose();
  }
}

/**
 * دریافت فقط‌خواندنی لاگ‌های ممیزی ادمین از public.admin_audit_logs تحت RLS ادمین.
 * هیچ عملیات درج، ویرایش یا حذف روی این جدول مجاز نیست.
 */
export async function fetchAdminAuditLogs(
  options?: FetchAdminAuditLogsOptions
): Promise<AdminApiResult<{ logs: AdminAuditLogRecord[] }>> {
  const entityTypeFilter = options?.entityType ?? 'all';
  if (
    entityTypeFilter !== 'all' &&
    !VALID_AUDIT_ENTITY_TYPES.has(entityTypeFilter)
  ) {
    return fail('validation', 'Please select a valid audit entity filter.');
  }

  const actionFilter = options?.action?.trim() ?? '';
  if (actionFilter && !AUDIT_ACTION_PATTERN.test(actionFilter)) {
    return fail('validation', 'Please enter a valid audit action filter.');
  }

  const limit = clampListLimit(options?.limit, ADMIN_DEFAULT_AUDIT_LOGS_LIMIT);

  const guard = await beginAdminSessionGuard(
    'audit_logs',
    options?.expectedUserId
  );
  if (!guard.ok) {
    return guard;
  }

  try {
    const client = supabase;
    if (!client) {
      return fail(
        'session_changed',
        'Your active session changed. Please reload the admin dashboard.'
      );
    }

    let query = client
      .from('admin_audit_logs')
      .select(ADMIN_AUDIT_LOG_SELECT_COLUMNS)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (entityTypeFilter !== 'all') {
      query = query.eq('entity_type', entityTypeFilter);
    }

    if (actionFilter) {
      query = query.eq('action', actionFilter);
    }

    const { data, error } = await query;

    const continuityError = await guard.verify();
    if (continuityError) {
      return continuityError;
    }

    if (error) {
      return mapAdminSupabaseError(error, 'audit_logs');
    }

    if (!Array.isArray(data)) {
      return fail(
        'unknown',
        'The server returned an unexpected audit logs response.'
      );
    }

    const logs: AdminAuditLogRecord[] = [];
    for (const rawRow of data) {
      const parsed = parseRawAuditLogRow(rawRow);
      if (!parsed) {
        return fail(
          'unknown',
          'The server returned an unexpected audit logs response.'
        );
      }
      logs.push(parsed);
    }

    return { ok: true, logs };
  } catch (err) {
    const continuityError = await guard.verify();
    if (continuityError) {
      return continuityError;
    }
    return mapAdminCaughtError(err, 'audit_logs');
  } finally {
    guard.dispose();
  }
}
