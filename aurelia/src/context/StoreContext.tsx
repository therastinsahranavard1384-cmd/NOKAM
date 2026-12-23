import {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import type {ReactNode} from 'react';
import {products} from '../data/products';
import type {Product} from '../data/products';

export type CartLine = {id: string; qty: number};

export const FREE_SHIPPING_THRESHOLD = 150;

type StoreValue = {
  cart: CartLine[];
  wishlist: string[];
  cartCount: number;
  subtotal: number;
  addToCart: (product: Product, qty?: number) => void;
  removeFromCart: (id: string) => void;
  setQty: (id: string, qty: number) => void;
  clearCart: () => void;
  toggleWishlist: (id: string) => void;
  isWished: (id: string) => boolean;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  toast: string | null;
  notify: (message: string) => void;
};

const StoreContext = createContext<StoreValue | null>(null);

const CART_KEY = 'aurelia.cart.v1';
const WISHLIST_KEY = 'aurelia.wishlist.v1';

function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function StoreProvider({children}: {children: ReactNode}) {
  const [cart, setCart] = useState<CartLine[]>(() => readStored<CartLine[]>(CART_KEY, []));
  const [wishlist, setWishlist] = useState<string[]>(() => readStored<string[]>(WISHLIST_KEY, []));
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    window.localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
  }, [wishlist]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const lock = cartOpen || searchOpen;
    document.body.classList.toggle('is-locked', lock);
    return () => document.body.classList.remove('is-locked');
  }, [cartOpen, searchOpen]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCartOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const notify = useCallback((message: string) => setToast(message), []);

  const addToCart = useCallback(
    (product: Product, qty = 1) => {
      setCart((lines) => {
        const existing = lines.find((line) => line.id === product.id);
        if (existing) {
          return lines.map((line) =>
            line.id === product.id ? {...line, qty: Math.min(line.qty + qty, 20)} : line,
          );
        }
        return [...lines, {id: product.id, qty}];
      });
      setCartOpen(true);
      setToast(`${product.name} added to your bag`);
    },
    [],
  );

  const removeFromCart = useCallback((id: string) => {
    setCart((lines) => lines.filter((line) => line.id !== id));
  }, []);

  const setQty = useCallback((id: string, qty: number) => {
    setCart((lines) =>
      qty <= 0
        ? lines.filter((line) => line.id !== id)
        : lines.map((line) => (line.id === id ? {...line, qty: Math.min(qty, 20)} : line)),
    );
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleWishlist = useCallback(
    (id: string) => {
      setWishlist((ids) => {
        const exists = ids.includes(id);
        const name = products.find((p) => p.id === id)?.name ?? 'Piece';
        setToast(exists ? `${name} removed from wishlist` : `${name} saved to wishlist`);
        return exists ? ids.filter((entry) => entry !== id) : [...ids, id];
      });
    },
    [],
  );

  const isWished = useCallback((id: string) => wishlist.includes(id), [wishlist]);

  const cartCount = useMemo(() => cart.reduce((sum, line) => sum + line.qty, 0), [cart]);

  const subtotal = useMemo(
    () =>
      cart.reduce((sum, line) => {
        const product = products.find((p) => p.id === line.id);
        return sum + (product ? product.price * line.qty : 0);
      }, 0),
    [cart],
  );

  const value: StoreValue = {
    cart,
    wishlist,
    cartCount,
    subtotal,
    addToCart,
    removeFromCart,
    setQty,
    clearCart,
    toggleWishlist,
    isWished,
    cartOpen,
    setCartOpen,
    searchOpen,
    setSearchOpen,
    toast,
    notify,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const context = useContext(StoreContext);
  if (!context) throw new Error('useStore must be used inside StoreProvider');
  return context;
}
