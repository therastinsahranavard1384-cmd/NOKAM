import { supabase } from './supabaseClient';

/**
 * عملیات امن CRUD روی جدول public.cart_items برای کاربران احراز هویت‌شده.
 * تنها شناسه‌های محصول/واریانت و تعداد ذخیره می‌شوند؛ قیمت و جمع کل هرگز در کلاینت
 * مرجع نهایی نیستند.
 */

export const CART_MAX_QUANTITY = 20;

export interface RemoteCartRow {
  product_id: string;
  variant_id: string;
  quantity: number;
}

export interface CartUpsertInput {
  productId: string;
  variantId: string;
  quantity: number;
}

function clampQuantity(qty: number): number {
  if (!Number.isFinite(qty)) {
    return 1;
  }
  return Math.min(CART_MAX_QUANTITY, Math.max(1, Math.trunc(qty)));
}

export async function fetchRemoteCartRows(
  userId: string
): Promise<{ ok: true; rows: RemoteCartRow[] } | { ok: false; error: string }> {
  if (!supabase) {
    return { ok: false, error: 'Supabase client is not configured.' };
  }

  try {
    const { data, error } = await supabase
      .from('cart_items')
      .select('product_id, variant_id, quantity')
      .eq('user_id', userId)
      .order('created_at', { ascending: true });

    if (error || !data) {
      return {
        ok: false,
        error: 'Unable to load your saved shopping bag right now.',
      };
    }

    return {
      ok: true,
      rows: (data as RemoteCartRow[]).map((row) => ({
        product_id: row.product_id,
        variant_id: row.variant_id,
        quantity: clampQuantity(row.quantity),
      })),
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to reach your saved shopping bag. Please check your connection.',
    };
  }
}

export async function upsertRemoteCartItem(
  userId: string,
  item: CartUpsertInput
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!supabase) {
    return { ok: false, error: 'Supabase client is not configured.' };
  }

  try {
    const { error } = await supabase.from('cart_items').upsert(
      {
        user_id: userId,
        product_id: item.productId,
        variant_id: item.variantId,
        quantity: clampQuantity(item.quantity),
      },
      { onConflict: 'user_id,variant_id' }
    );

    if (error) {
      return {
        ok: false,
        error: 'Unable to update your saved shopping bag.',
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Network error while saving your shopping bag.',
    };
  }
}

export async function updateRemoteCartQuantity(
  userId: string,
  variantId: string,
  quantity: number
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (quantity <= 0) {
    return removeRemoteCartItem(userId, variantId);
  }
  if (!supabase) {
    return { ok: false, error: 'Supabase client is not configured.' };
  }

  try {
    const { error } = await supabase
      .from('cart_items')
      .update({ quantity: clampQuantity(quantity) })
      .eq('user_id', userId)
      .eq('variant_id', variantId);

    if (error) {
      return {
        ok: false,
        error: 'Unable to update item quantity in your saved bag.',
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Network error while updating item quantity.',
    };
  }
}

export async function removeRemoteCartItem(
  userId: string,
  variantId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!supabase) {
    return { ok: false, error: 'Supabase client is not configured.' };
  }

  try {
    const { error } = await supabase
      .from('cart_items')
      .delete()
      .eq('user_id', userId)
      .eq('variant_id', variantId);

    if (error) {
      return {
        ok: false,
        error: 'Unable to remove this item from your saved bag.',
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Network error while removing item from your bag.',
    };
  }
}

export async function clearRemoteCart(
  userId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!supabase) {
    return { ok: false, error: 'Supabase client is not configured.' };
  }

  try {
    const { error } = await supabase
      .from('cart_items')
      .delete()
      .eq('user_id', userId);

    if (error) {
      return {
        ok: false,
        error: 'Unable to clear your saved shopping bag.',
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Network error while clearing your saved bag.',
    };
  }
}

/**
 * ادغام ایمن اقلام سبد مهمان با ردیف‌های موجود در دیتابیس برای کاربر تازه‌واردشده.
 * جمع تعداد هر variant با سقف مجاز دیتابیس (۲۰) محدود می‌شود.
 */
export async function mergeGuestItemsIntoRemoteCart(
  userId: string,
  guestItems: readonly CartUpsertInput[],
  existingRows: readonly RemoteCartRow[]
): Promise<{ ok: true; mergedCount: number } | { ok: false; error: string }> {
  if (!supabase) {
    return { ok: false, error: 'Supabase client is not configured.' };
  }

  if (guestItems.length === 0) {
    return { ok: true, mergedCount: 0 };
  }

  const mergedByVariant = new Map<
    string,
    { product_id: string; variant_id: string; quantity: number }
  >();

  for (const row of existingRows) {
    mergedByVariant.set(row.variant_id, {
      product_id: row.product_id,
      variant_id: row.variant_id,
      quantity: clampQuantity(row.quantity),
    });
  }

  const upsertRows: {
    user_id: string;
    product_id: string;
    variant_id: string;
    quantity: number;
  }[] = [];

  for (const guest of guestItems) {
    const existing = mergedByVariant.get(guest.variantId);
    const nextQty = clampQuantity((existing?.quantity ?? 0) + guest.quantity);
    mergedByVariant.set(guest.variantId, {
      product_id: guest.productId,
      variant_id: guest.variantId,
      quantity: nextQty,
    });
    upsertRows.push({
      user_id: userId,
      product_id: guest.productId,
      variant_id: guest.variantId,
      quantity: nextQty,
    });
  }

  try {
    const { error } = await supabase
      .from('cart_items')
      .upsert(upsertRows, { onConflict: 'user_id,variant_id' });

    if (error) {
      return {
        ok: false,
        error: 'Unable to merge your guest bag items into your account.',
      };
    }

    return { ok: true, mergedCount: upsertRows.length };
  } catch {
    return {
      ok: false,
      error: 'Network error while merging your guest bag.',
    };
  }
}
