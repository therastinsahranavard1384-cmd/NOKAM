import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from './AuthContext';
import {
  getBagItemKey,
  SHOP_PRODUCTS,
  type BagItem,
  type CoffeeWeightLabel,
  type CoffeeWeightOption,
  type ShopProduct,
} from '../data/shopCoffees';
import {
  fetchLiveCatalog,
  type LiveCatalogIndex,
} from '../lib/catalogApi';
import {
  CART_MAX_QUANTITY,
  clearRemoteCart,
  fetchRemoteCartRows,
  mergeGuestItemsIntoRemoteCart,
  removeRemoteCartItem,
  updateRemoteCartQuantity,
  upsertRemoteCartItem,
  type CartUpsertInput,
  type RemoteCartRow,
} from '../lib/cartApi';
import { isSupabaseConfigured } from '../lib/supabaseClient';

export const BAG_STORAGE_KEY = 'nokam_shopping_bag_v1';

interface StoredGuestBagEntry {
  productId: string;
  weightLabel: CoffeeWeightLabel;
  quantity: number;
}

export interface CartContextValue {
  items: BagItem[];
  itemCount: number;
  subtotal: number;
  catalogProducts: readonly ShopProduct[];
  isCatalogLoaded: boolean;
  isCartLoading: boolean;
  isSyncing: boolean;
  cartError: string | null;
  cartNotice: string | null;
  clearCartNotice: () => void;
  clearCartError: () => void;
  addToBag: (
    product: ShopProduct,
    quantity?: number,
    weightOption?: CoffeeWeightOption
  ) => Promise<{ ok: boolean; error?: string }>;
  updateQuantity: (
    productId: string,
    weightLabel: CoffeeWeightLabel,
    nextQuantity: number
  ) => Promise<{ ok: boolean; error?: string }>;
  removeItem: (
    productId: string,
    weightLabel: CoffeeWeightLabel
  ) => Promise<{ ok: boolean; error?: string }>;
  clearBag: () => Promise<{ ok: boolean; error?: string }>;
  refreshCart: () => Promise<void>;
  refreshCatalog: () => Promise<LiveCatalogIndex | null>;
}

const CartContext = createContext<CartContextValue | null>(null);

function readGuestBagEntries(): StoredGuestBagEntry[] {
  if (typeof window === 'undefined') {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(BAG_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    const entries: StoredGuestBagEntry[] = [];
    for (const entry of parsed) {
      if (
        typeof entry === 'object' &&
        entry !== null &&
        'productId' in entry &&
        'quantity' in entry &&
        typeof entry.productId === 'string' &&
        typeof entry.quantity === 'number' &&
        Number.isInteger(entry.quantity) &&
        entry.quantity > 0
      ) {
        const rawWeight =
          'weightLabel' in entry && typeof entry.weightLabel === 'string'
            ? entry.weightLabel
            : '250g';
        const weightLabel: CoffeeWeightLabel =
          rawWeight === '1kg' ? '1kg' : '250g';
        entries.push({
          productId: entry.productId,
          weightLabel,
          quantity: Math.min(CART_MAX_QUANTITY, entry.quantity),
        });
      }
    }
    return entries;
  } catch {
    return [];
  }
}

function writeGuestBagEntries(items: readonly BagItem[]): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    if (items.length === 0) {
      window.localStorage.removeItem(BAG_STORAGE_KEY);
      return;
    }
    const serialized: StoredGuestBagEntry[] = items.map((item) => ({
      productId: item.product.id,
      weightLabel: item.weightOption.label,
      quantity: Math.min(CART_MAX_QUANTITY, Math.max(1, item.quantity)),
    }));
    window.localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(serialized));
  } catch {
    // نادیده گرفتن محدودیت ذخیره‌سازی مرورگر
  }
}

function clearGuestBagStorage(): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.removeItem(BAG_STORAGE_KEY);
  } catch {
    // نادیده گرفتن محدودیت ذخیره‌سازی مرورگر
  }
}

function mapGuestEntriesToBagItems(
  entries: readonly StoredGuestBagEntry[],
  catalog: LiveCatalogIndex | null
): BagItem[] {
  const result: BagItem[] = [];
  const merged = new Map<string, BagItem>();

  for (const entry of entries) {
    const liveMatch = catalog?.byKeyAndWeight.get(
      `${entry.productId}:${entry.weightLabel}`
    );

    if (liveMatch) {
      const key = getBagItemKey(liveMatch.product.id, liveMatch.weightOption.label);
      const existing = merged.get(key);
      if (existing) {
        existing.quantity = Math.min(
          CART_MAX_QUANTITY,
          existing.quantity + entry.quantity
        );
      } else {
        merged.set(key, {
          product: liveMatch.product,
          weightOption: liveMatch.weightOption,
          quantity: Math.min(CART_MAX_QUANTITY, entry.quantity),
        });
      }
      continue;
    }

    const staticProduct = SHOP_PRODUCTS.find(
      (product) =>
        product.id === entry.productId || product.slug === entry.productId
    );
    if (!staticProduct) {
      continue;
    }
    const weightOption =
      staticProduct.weightOptions.find(
        (opt) => opt.label === entry.weightLabel
      ) ?? staticProduct.weightOptions[0];
    const key = getBagItemKey(staticProduct.id, weightOption.label);
    const existing = merged.get(key);
    if (existing) {
      existing.quantity = Math.min(
        CART_MAX_QUANTITY,
        existing.quantity + entry.quantity
      );
    } else {
      merged.set(key, {
        product: staticProduct,
        weightOption,
        quantity: Math.min(CART_MAX_QUANTITY, entry.quantity),
      });
    }
  }

  for (const item of merged.values()) {
    result.push(item);
  }
  return result;
}

function mapRemoteRowsToBagItems(
  rows: readonly RemoteCartRow[],
  catalog: LiveCatalogIndex
): { items: BagItem[]; unavailableCount: number } {
  const items: BagItem[] = [];
  let unavailableCount = 0;

  for (const row of rows) {
    const lookup = catalog.byVariantId.get(row.variant_id);
    if (!lookup) {
      unavailableCount += 1;
      continue;
    }
    items.push({
      product: lookup.product,
      weightOption: lookup.weightOption,
      quantity: Math.min(CART_MAX_QUANTITY, Math.max(1, row.quantity)),
    });
  }

  return { items, unavailableCount };
}

/**
 * مدیریت یکپارچه سبد خرید NOKAM:
 * - مهمان: ذخیره فقط در localStorage (nokam_shopping_bag_v1)
 * - کاربر لاگین‌شده: ذخیره در public.cart_items در Supabase
 * - پس از ورود: ادغام ایمن سبد مهمان و پاک‌سازی فوری localStorage
 * - پس از خروج: صفر کردن state حافظه بدون نشت سبد کاربر قبلی
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const { user, isInitializing: isAuthInitializing } = useAuth();
  const userId = user?.id ?? null;

  const [catalog, setCatalog] = useState<LiveCatalogIndex | null>(null);
  const [isCatalogLoaded, setIsCatalogLoaded] = useState(false);
  const [items, setItems] = useState<BagItem[]>(() =>
    mapGuestEntriesToBagItems(readGuestBagEntries(), null)
  );
  const [isCartLoading, setIsCartLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);
  const [cartNotice, setCartNotice] = useState<string | null>(null);

  const catalogRef = useRef<LiveCatalogIndex | null>(null);
  const previousUserIdRef = useRef<string | null>(null);
  const syncedUserIdRef = useRef<string | null>(null);
  const activeSyncTokenRef = useRef(0);

  const refreshCatalog = useCallback(async (): Promise<LiveCatalogIndex | null> => {
    if (!isSupabaseConfigured) {
      setIsCatalogLoaded(true);
      return null;
    }
    const result = await fetchLiveCatalog();
    if (result.ok) {
      catalogRef.current = result.catalog;
      setCatalog(result.catalog);
      setIsCatalogLoaded(true);
      return result.catalog;
    }
    setIsCatalogLoaded(true);
    return catalogRef.current;
  }, []);

  const ensureCatalog = useCallback(async (): Promise<LiveCatalogIndex | null> => {
    if (catalogRef.current) {
      return catalogRef.current;
    }
    return refreshCatalog();
  }, [refreshCatalog]);

  // واکشی اولیه کاتالوگ زنده هنگام بارگذاری اپلیکیشن
  useEffect(() => {
    let active = true;
    const initCatalog = async () => {
      if (!isSupabaseConfigured) {
        if (active) {
          setIsCatalogLoaded(true);
        }
        return;
      }
      const result = await fetchLiveCatalog();
      if (!active) {
        return;
      }
      if (result.ok) {
        catalogRef.current = result.catalog;
        setCatalog(result.catalog);
        // غنی‌سازی سبد مهمان با قیمت/موجودی/UUID زنده در صورت عدم ورود کاربر
        if (!userId) {
          setItems(mapGuestEntriesToBagItems(readGuestBagEntries(), result.catalog));
        }
      }
      setIsCatalogLoaded(true);
    };
    void initCatalog();
    return () => {
      active = false;
    };
  }, [userId]);

  const loadAndMergeAuthenticatedCart = useCallback(
    async (targetUserId: string, allowGuestMerge: boolean) => {
      const token = ++activeSyncTokenRef.current;
      setIsCartLoading(true);
      setCartError(null);

      try {
        const liveCatalog = await ensureCatalog();
        if (activeSyncTokenRef.current !== token) {
          return;
        }
        if (!liveCatalog) {
          setCartError(
            'Unable to load the live product catalog to sync your shopping bag.'
          );
          return;
        }

        const remoteResult = await fetchRemoteCartRows(targetUserId);
        if (activeSyncTokenRef.current !== token) {
          return;
        }
        if (!remoteResult.ok) {
          setCartError(remoteResult.error);
          return;
        }

        let finalRows = remoteResult.rows;

        if (allowGuestMerge) {
          const guestEntries = readGuestBagEntries();
          if (guestEntries.length > 0) {
            const resolvableGuest: CartUpsertInput[] = [];
            let skippedCount = 0;

            for (const entry of guestEntries) {
              const lookup = liveCatalog.byKeyAndWeight.get(
                `${entry.productId}:${entry.weightLabel}`
              );
              if (
                lookup &&
                lookup.product.dbProductId &&
                lookup.weightOption.variantId
              ) {
                resolvableGuest.push({
                  productId: lookup.product.dbProductId,
                  variantId: lookup.weightOption.variantId,
                  quantity: entry.quantity,
                });
              } else {
                skippedCount += 1;
              }
            }

            if (resolvableGuest.length > 0) {
              const mergeResult = await mergeGuestItemsIntoRemoteCart(
                targetUserId,
                resolvableGuest,
                remoteResult.rows
              );
              if (activeSyncTokenRef.current !== token) {
                return;
              }
              if (!mergeResult.ok) {
                setCartError(mergeResult.error);
              } else {
                // فقط پس از موفقیت ادغام، سبد مهمان پاک می‌شود تا داده گم نشود یا به کاربر بعدی نشت نکند
                clearGuestBagStorage();
                const refreshed = await fetchRemoteCartRows(targetUserId);
                if (activeSyncTokenRef.current !== token) {
                  return;
                }
                if (refreshed.ok) {
                  finalRows = refreshed.rows;
                }
                setCartNotice(
                  skippedCount > 0
                    ? 'Your bag was synced with your account. Some unavailable items could not be added.'
                    : 'Your guest shopping bag has been merged into your account.'
                );
              }
            } else {
              // تمام اقلام مهمان ناموجود بودند — پاک‌سازی localStorage برای جلوگیری از نشت به کاربر بعدی
              clearGuestBagStorage();
              if (skippedCount > 0) {
                setCartNotice(
                  'Some items from your guest bag are no longer available.'
                );
              }
            }
          }
        }

        const mapped = mapRemoteRowsToBagItems(finalRows, liveCatalog);
        setItems(mapped.items);
        if (mapped.unavailableCount > 0) {
          setCartNotice(
            'One or more saved items are currently unavailable and were hidden from checkout.'
          );
        }
      } finally {
        if (activeSyncTokenRef.current === token) {
          setIsCartLoading(false);
        }
      }
    },
    [ensureCatalog]
  );

  // هماهنگ‌سازی خودکار سبد با تغییر وضعیت احراز هویت (ورود، تغییر حساب، خروج)
  useEffect(() => {
    if (isAuthInitializing) {
      return;
    }

    const previousUserId = previousUserIdRef.current;
    previousUserIdRef.current = userId;

    // خروج یا تعویض کاربر: پاک‌سازی فوری سبد داخل حافظه بدون نوشتن به localStorage
    if (previousUserId && previousUserId !== userId) {
      activeSyncTokenRef.current += 1;
      setItems([]);
      setCartError(null);
      setCartNotice(null);
      syncedUserIdRef.current = null;
    }

    if (!userId) {
      if (previousUserId) {
        // پس از خروج، سبد مهمان خالی است (سبد سرور کاربر قبلی نشت نمی‌کند)
        setItems([]);
      } else {
        setItems(
          mapGuestEntriesToBagItems(readGuestBagEntries(), catalogRef.current)
        );
      }
      setIsCartLoading(false);
      return;
    }

    if (!isSupabaseConfigured) {
      return;
    }

    if (syncedUserIdRef.current === userId) {
      return;
    }
    syncedUserIdRef.current = userId;
    void loadAndMergeAuthenticatedCart(userId, true);
  }, [isAuthInitializing, userId, loadAndMergeAuthenticatedCart]);

  const refreshCart = useCallback(async () => {
    if (!userId) {
      const liveCatalog = await refreshCatalog();
      setItems(mapGuestEntriesToBagItems(readGuestBagEntries(), liveCatalog));
      return;
    }
    await refreshCatalog();
    await loadAndMergeAuthenticatedCart(userId, false);
  }, [userId, refreshCatalog, loadAndMergeAuthenticatedCart]);

  const resolveVariantForMutation = useCallback(
    async (
      product: ShopProduct,
      weightLabel: CoffeeWeightLabel
    ): Promise<{ product: ShopProduct; weightOption: CoffeeWeightOption } | null> => {
      const liveCatalog = await ensureCatalog();
      if (liveCatalog) {
        const match = liveCatalog.byKeyAndWeight.get(
          `${product.id}:${weightLabel}`
        );
        if (match) {
          return match;
        }
      }
      const fallbackOption = product.weightOptions.find(
        (option) => option.label === weightLabel
      );
      if (fallbackOption) {
        return { product, weightOption: fallbackOption };
      }
      return null;
    },
    [ensureCatalog]
  );

  const addToBag = useCallback(
    async (
      product: ShopProduct,
      quantity = 1,
      weightOption: CoffeeWeightOption = product.weightOptions[0]
    ): Promise<{ ok: boolean; error?: string }> => {
      setCartError(null);
      const safeQty = Math.min(CART_MAX_QUANTITY, Math.max(1, Math.trunc(quantity)));
      const targetKey = getBagItemKey(product.id, weightOption.label);

      // حالت مهمان: فقط localStorage
      if (!userId || !isSupabaseConfigured) {
        const liveCatalog = catalogRef.current;
        const resolved = liveCatalog?.byKeyAndWeight.get(targetKey);
        const targetProduct = resolved?.product ?? product;
        const targetWeight = resolved?.weightOption ?? weightOption;

        setItems((prev) => {
          const existing = prev.find(
            (item) =>
              getBagItemKey(item.product.id, item.weightOption.label) ===
              targetKey
          );
          const nextItems = existing
            ? prev.map((item) =>
                getBagItemKey(item.product.id, item.weightOption.label) ===
                targetKey
                  ? {
                      ...item,
                      product: targetProduct,
                      weightOption: targetWeight,
                      quantity: Math.min(
                        CART_MAX_QUANTITY,
                        item.quantity + safeQty
                      ),
                    }
                  : item
              )
            : [
                ...prev,
                {
                  product: targetProduct,
                  weightOption: targetWeight,
                  quantity: safeQty,
                },
              ];
          writeGuestBagEntries(nextItems);
          return nextItems;
        });
        return { ok: true };
      }

      // حالت کاربر احراز هویت‌شده: همگام‌سازی مستقیم با public.cart_items
      const resolved = await resolveVariantForMutation(product, weightOption.label);
      if (
        !resolved ||
        !resolved.product.dbProductId ||
        !resolved.weightOption.variantId
      ) {
        const errorMsg = 'This coffee option is currently unavailable.';
        setCartError(errorMsg);
        return { ok: false, error: errorMsg };
      }

      const previousItems = items;
      const existing = previousItems.find(
        (item) =>
          getBagItemKey(item.product.id, item.weightOption.label) === targetKey
      );
      const nextQuantity = Math.min(
        CART_MAX_QUANTITY,
        (existing?.quantity ?? 0) + safeQty
      );

      const optimisticItems = existing
        ? previousItems.map((item) =>
            getBagItemKey(item.product.id, item.weightOption.label) ===
            targetKey
              ? {
                  ...item,
                  product: resolved.product,
                  weightOption: resolved.weightOption,
                  quantity: nextQuantity,
                }
              : item
          )
        : [
            ...previousItems,
            {
              product: resolved.product,
              weightOption: resolved.weightOption,
              quantity: nextQuantity,
            },
          ];

      setItems(optimisticItems);
      setIsSyncing(true);
      try {
        const result = await upsertRemoteCartItem(userId, {
          productId: resolved.product.dbProductId,
          variantId: resolved.weightOption.variantId,
          quantity: nextQuantity,
        });
        if (!result.ok) {
          setItems(previousItems);
          setCartError(result.error);
          return { ok: false, error: result.error };
        }
        return { ok: true };
      } finally {
        setIsSyncing(false);
      }
    },
    [userId, items, resolveVariantForMutation]
  );

  const updateQuantity = useCallback(
    async (
      productId: string,
      weightLabel: CoffeeWeightLabel,
      nextQuantity: number
    ): Promise<{ ok: boolean; error?: string }> => {
      setCartError(null);
      const targetKey = getBagItemKey(productId, weightLabel);
      const previousItems = items;
      const existing = previousItems.find(
        (item) =>
          getBagItemKey(item.product.id, item.weightOption.label) === targetKey
      );
      if (!existing) {
        return { ok: true };
      }

      const clamped = Math.min(CART_MAX_QUANTITY, Math.trunc(nextQuantity));
      const optimisticItems =
        clamped <= 0
          ? previousItems.filter(
              (item) =>
                getBagItemKey(item.product.id, item.weightOption.label) !==
                targetKey
            )
          : previousItems.map((item) =>
              getBagItemKey(item.product.id, item.weightOption.label) ===
              targetKey
                ? { ...item, quantity: clamped }
                : item
            );

      setItems(optimisticItems);

      if (!userId || !isSupabaseConfigured) {
        writeGuestBagEntries(optimisticItems);
        return { ok: true };
      }

      const variantId = existing.weightOption.variantId;
      if (!variantId) {
        setItems(previousItems);
        const errorMsg = 'Unable to identify this coffee variant.';
        setCartError(errorMsg);
        return { ok: false, error: errorMsg };
      }

      setIsSyncing(true);
      try {
        const result = await updateRemoteCartQuantity(
          userId,
          variantId,
          clamped
        );
        if (!result.ok) {
          setItems(previousItems);
          setCartError(result.error);
          return { ok: false, error: result.error };
        }
        return { ok: true };
      } finally {
        setIsSyncing(false);
      }
    },
    [userId, items]
  );

  const removeItem = useCallback(
    async (
      productId: string,
      weightLabel: CoffeeWeightLabel
    ): Promise<{ ok: boolean; error?: string }> => {
      setCartError(null);
      const targetKey = getBagItemKey(productId, weightLabel);
      const previousItems = items;
      const existing = previousItems.find(
        (item) =>
          getBagItemKey(item.product.id, item.weightOption.label) === targetKey
      );
      if (!existing) {
        return { ok: true };
      }

      const optimisticItems = previousItems.filter(
        (item) =>
          getBagItemKey(item.product.id, item.weightOption.label) !== targetKey
      );
      setItems(optimisticItems);

      if (!userId || !isSupabaseConfigured) {
        writeGuestBagEntries(optimisticItems);
        return { ok: true };
      }

      const variantId = existing.weightOption.variantId;
      if (!variantId) {
        setItems(previousItems);
        return { ok: false, error: 'Unable to identify this coffee variant.' };
      }

      setIsSyncing(true);
      try {
        const result = await removeRemoteCartItem(userId, variantId);
        if (!result.ok) {
          setItems(previousItems);
          setCartError(result.error);
          return { ok: false, error: result.error };
        }
        return { ok: true };
      } finally {
        setIsSyncing(false);
      }
    },
    [userId, items]
  );

  const clearBag = useCallback(async (): Promise<{
    ok: boolean;
    error?: string;
  }> => {
    setCartError(null);
    const previousItems = items;
    setItems([]);

    if (!userId || !isSupabaseConfigured) {
      clearGuestBagStorage();
      return { ok: true };
    }

    setIsSyncing(true);
    try {
      const result = await clearRemoteCart(userId);
      if (!result.ok) {
        setItems(previousItems);
        setCartError(result.error);
        return { ok: false, error: result.error };
      }
      return { ok: true };
    } finally {
      setIsSyncing(false);
    }
  }, [userId, items]);

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const subtotal = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + item.weightOption.price * item.quantity,
        0
      ),
    [items]
  );

  const catalogProducts = catalog?.products ?? SHOP_PRODUCTS;

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      itemCount,
      subtotal,
      catalogProducts,
      isCatalogLoaded,
      isCartLoading,
      isSyncing,
      cartError,
      cartNotice,
      clearCartNotice: () => setCartNotice(null),
      clearCartError: () => setCartError(null),
      addToBag,
      updateQuantity,
      removeItem,
      clearBag,
      refreshCart,
      refreshCatalog,
    }),
    [
      items,
      itemCount,
      subtotal,
      catalogProducts,
      isCatalogLoaded,
      isCartLoading,
      isSyncing,
      cartError,
      cartNotice,
      addToBag,
      updateQuantity,
      removeItem,
      clearBag,
      refreshCart,
      refreshCatalog,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider.');
  }
  return context;
}
