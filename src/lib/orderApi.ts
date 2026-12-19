import { supabase } from './supabaseClient';

/**
 * لایه ارتباطی سفارش‌ها با RPC امن public.place_order و جداول orders / order_items.
 * هیچ قیمت، هزینه ارسال، موجودی یا وضعیت پرداختی از کلاینت به‌عنوان مرجع پذیرفته نمی‌شود.
 */

export const ESTIMATED_FREE_SHIPPING_THRESHOLD = 75;
export const ESTIMATED_STANDARD_SHIPPING = 6;

export type OrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'processing'
  | 'roasted'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded';

export interface ShippingFormValues {
  fullName: string;
  phone: string;
  province: string;
  city: string;
  postalCode: string;
  address: string;
  notes: string;
}

export type ShippingFieldErrors = Partial<
  Record<keyof ShippingFormValues | 'form', string>
>;

export interface PlaceOrderItemInput {
  variant_id: string;
  quantity: number;
}

export interface PlaceOrderResult {
  orderId: string;
  orderNumber: string;
  status: OrderStatus;
  subtotal: number;
  shippingCost: number;
  total: number;
  createdAt: string;
  deduplicated: boolean;
}

export interface OrderItemRecord {
  id: string;
  productName: string;
  weight: string;
  sku: string;
  unitPrice: number;
  quantity: number;
  totalPrice: number;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  status: OrderStatus;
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
  items: OrderItemRecord[];
}

interface RawPlaceOrderRow {
  order_id: string;
  order_number: string;
  status: string;
  subtotal: number | string;
  shipping_cost: number | string;
  total: number | string;
  created_at: string;
  deduplicated: boolean;
}

interface RawOrderItemRow {
  id: string;
  product_name: string;
  weight: string;
  sku: string;
  unit_price: number | string;
  quantity: number;
  total_price: number | string;
}

interface RawOrderRow {
  id: string;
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
  order_items: RawOrderItemRow[] | null;
}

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

function normalizeOrderStatus(raw: string): OrderStatus {
  if (VALID_ORDER_STATUSES.has(raw as OrderStatus)) {
    return raw as OrderStatus;
  }
  return 'pending_payment';
}

/** تولید امضای دترمینیستیک Payload برای مدیریت ایمن چرخه عمر idempotency_key */
export function buildOrderPayloadSignature(
  items: readonly PlaceOrderItemInput[],
  shipping: ShippingFormValues
): string {
  const normalizedItems = [...items]
    .map((item) => ({
      variant_id: item.variant_id.trim().toLowerCase(),
      quantity: Math.trunc(item.quantity),
    }))
    .sort((a, b) => a.variant_id.localeCompare(b.variant_id));

  return JSON.stringify({
    items: normalizedItems,
    shipping: {
      full_name: shipping.fullName.trim(),
      phone: shipping.phone.trim(),
      province: shipping.province.trim(),
      city: shipping.city.trim(),
      postal_code: shipping.postalCode.trim(),
      address: shipping.address.trim(),
    },
    notes: shipping.notes.trim(),
  });
}

/** تولید کلید Idempotency یکتا و منطبق با طول مجاز ۸..۱۲۸ کاراکتر در دیتابیس */
export function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `nokam-${crypto.randomUUID()}`;
  }
  return `nokam-${Date.now()}-${Math.random().toString(36).slice(2, 14)}`;
}

/** اعتبارسنجی دقیق ۶ فیلد ارسال و یادداشت سفارش هم‌تراز با قیود place_order و جدول orders */
export function validateShippingForm(
  values: ShippingFormValues
): ShippingFieldErrors {
  const errors: ShippingFieldErrors = {};

  const fullName = values.fullName.trim();
  if (fullName.length < 2 || fullName.length > 120) {
    errors.fullName = 'Full name must be between 2 and 120 characters.';
  }

  const phone = values.phone.trim();
  if (phone.length < 6 || phone.length > 32) {
    errors.phone = 'Phone number must be between 6 and 32 characters.';
  }

  const province = values.province.trim();
  if (province.length < 2 || province.length > 100) {
    errors.province = 'Province / state must be between 2 and 100 characters.';
  }

  const city = values.city.trim();
  if (city.length < 2 || city.length > 100) {
    errors.city = 'City must be between 2 and 100 characters.';
  }

  const postalCode = values.postalCode.trim();
  if (postalCode.length < 4 || postalCode.length > 24) {
    errors.postalCode = 'Postal code must be between 4 and 24 characters.';
  }

  const address = values.address.trim();
  if (address.length < 5 || address.length > 500) {
    errors.address = 'Street address must be between 5 and 500 characters.';
  }

  const notes = values.notes.trim();
  if (notes.length > 500) {
    errors.notes = 'Order notes must not exceed 500 characters.';
  }

  return errors;
}

export function estimateShippingCost(subtotal: number): number {
  if (subtotal <= 0) {
    return 0;
  }
  return subtotal >= ESTIMATED_FREE_SHIPPING_THRESHOLD
    ? 0
    : ESTIMATED_STANDARD_SHIPPING;
}

function mapPlaceOrderError(rawMessage: string | undefined): string {
  const message = (rawMessage ?? '').trim();
  const lower = message.toLowerCase();

  if (lower.includes('insufficient stock')) {
    return `${message}. Please adjust your bag quantities and try again.`;
  }
  if (lower.includes('unavailable')) {
    return 'One or more coffee selections in your bag are no longer available.';
  }
  if (lower.includes('different order payload')) {
    return 'Your order details changed after a previous attempt. Please submit again to create a fresh request.';
  }
  if (lower.includes('authentication required')) {
    return 'Please sign in to place your order.';
  }
  if (lower.includes('length constraints') || lower.includes('must be strings')) {
    return 'Please review your shipping address fields and make sure all required details are complete.';
  }
  if (lower.includes('notes must not exceed')) {
    return 'Order notes must not exceed 500 characters.';
  }
  if (
    lower.includes('failed to fetch') ||
    lower.includes('network') ||
    lower.includes('fetch error')
  ) {
    return 'Network error while submitting your order. Your cart is safe — retry to avoid duplicate orders.';
  }

  return 'Unable to place your order right now. Please review your bag and try again.';
}

/**
 * فراخوانی امن RPC سمت سرور:
 * public.place_order(p_items, p_shipping, p_idempotency_key, p_notes)
 */
export async function placeOrder(params: {
  items: readonly PlaceOrderItemInput[];
  shipping: ShippingFormValues;
  idempotencyKey: string;
  notes?: string;
}): Promise<
  | { ok: true; order: PlaceOrderResult }
  | { ok: false; error: string; isNetworkError: boolean; isIdempotencyMismatch: boolean }
> {
  if (!supabase) {
    return {
      ok: false,
      error: 'Order service is unavailable because Supabase is not configured.',
      isNetworkError: false,
      isIdempotencyMismatch: false,
    };
  }

  const trimmedNotes = (params.notes ?? params.shipping.notes).trim();

  try {
    const { data, error } = await supabase.rpc('place_order', {
      p_items: params.items.map((item) => ({
        variant_id: item.variant_id,
        quantity: Math.trunc(item.quantity),
      })),
      p_shipping: {
        full_name: params.shipping.fullName.trim(),
        phone: params.shipping.phone.trim(),
        province: params.shipping.province.trim(),
        city: params.shipping.city.trim(),
        postal_code: params.shipping.postalCode.trim(),
        address: params.shipping.address.trim(),
      },
      p_idempotency_key: params.idempotencyKey,
      p_notes: trimmedNotes ? trimmedNotes : null,
    });

    if (error) {
      const lower = (error.message ?? '').toLowerCase();
      return {
        ok: false,
        error: mapPlaceOrderError(error.message),
        isNetworkError:
          lower.includes('failed to fetch') || lower.includes('network'),
        isIdempotencyMismatch: lower.includes('different order payload'),
      };
    }

    const row = Array.isArray(data)
      ? (data[0] as RawPlaceOrderRow | undefined)
      : (data as RawPlaceOrderRow | null);

    if (!row || !row.order_id || !row.order_number) {
      return {
        ok: false,
        error: 'The server returned an unexpected order confirmation response.',
        isNetworkError: false,
        isIdempotencyMismatch: false,
      };
    }

    return {
      ok: true,
      order: {
        orderId: row.order_id,
        orderNumber: row.order_number,
        status: normalizeOrderStatus(row.status),
        subtotal: Number(row.subtotal),
        shippingCost: Number(row.shipping_cost),
        total: Number(row.total),
        createdAt: row.created_at,
        deduplicated: Boolean(row.deduplicated),
      },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : undefined;
    const lower = (msg ?? '').toLowerCase();
    return {
      ok: false,
      error: mapPlaceOrderError(msg),
      isNetworkError:
        lower.includes('failed to fetch') ||
        lower.includes('network') ||
        lower.includes('timeout'),
      isIdempotencyMismatch: false,
    };
  }
}

/** دریافت تاریخچه سفارش‌های کاربر جاری به همراه اقلام هر سفارش (بدون دسترسی به جدول payments) */
export async function fetchUserOrders(
  userId: string
): Promise<{ ok: true; orders: OrderRecord[] } | { ok: false; error: string }> {
  if (!supabase) {
    return { ok: false, error: 'Supabase client is not configured.' };
  }

  try {
    const { data, error } = await supabase
      .from('orders')
      .select(
        `
        id,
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
        order_items (
          id,
          product_name,
          weight,
          sku,
          unit_price,
          quantity,
          total_price
        )
      `
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error || !data) {
      return {
        ok: false,
        error: 'Unable to load your order history right now.',
      };
    }

    const orders: OrderRecord[] = (data as RawOrderRow[]).map((row) => ({
      id: row.id,
      orderNumber: row.order_number,
      status: normalizeOrderStatus(row.status),
      subtotal: Number(row.subtotal),
      shippingCost: Number(row.shipping_cost),
      total: Number(row.total),
      shippingFullName: row.shipping_full_name,
      shippingPhone: row.shipping_phone,
      shippingProvince: row.shipping_province,
      shippingCity: row.shipping_city,
      shippingPostalCode: row.shipping_postal_code,
      shippingAddress: row.shipping_address,
      notes: row.notes,
      createdAt: row.created_at,
      items: (row.order_items ?? []).map((item) => ({
        id: item.id,
        productName: item.product_name,
        weight: item.weight,
        sku: item.sku,
        unitPrice: Number(item.unit_price),
        quantity: item.quantity,
        totalPrice: Number(item.total_price),
      })),
    }));

    return { ok: true, orders };
  } catch {
    return {
      ok: false,
      error: 'Unable to reach your order history. Please check your connection.',
    };
  }
}

export function formatOrderStatusLabel(status: OrderStatus): string {
  switch (status) {
    case 'pending_payment':
      return 'Pending Payment';
    case 'paid':
      return 'Paid';
    case 'processing':
      return 'Processing';
    case 'roasted':
      return 'Roasted';
    case 'shipped':
      return 'Shipped';
    case 'delivered':
      return 'Delivered';
    case 'cancelled':
      return 'Cancelled';
    case 'refunded':
      return 'Refunded';
  }
}

export function formatOrderDate(isoString: string): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return 'Recent order';
  }
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
