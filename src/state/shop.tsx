import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { COLLECTION, type Garment } from '../data/collection';

interface CartLine {
  id: string;
  qty: number;
}

interface ShopState {
  selected: Garment;
  select: (id: string) => void;
  cart: CartLine[];
  addToCart: (id: string) => void;
  removeFromCart: (id: string) => void;
  cartCount: number;
  cartTotal: number;
}

const ShopContext = createContext<ShopState | null>(null);
const CART_KEY = 'ov-cart';

const readCart = (): CartLine[] => {
  try {
    const raw = localStorage.getItem(CART_KEY);
    const parsed = raw ? (JSON.parse(raw) as CartLine[]) : [];
    return parsed.filter((l) => COLLECTION.some((g) => g.id === l.id));
  } catch {
    return [];
  }
};

export function ShopProvider({ children }: { children: ReactNode }) {
  const [selectedId, setSelectedId] = useState(COLLECTION[0].id);
  const [cart, setCart] = useState<CartLine[]>(readCart);

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      /* stockage indisponible (navigation privée) : le panier reste en mémoire */
    }
  }, [cart]);

  const addToCart = useCallback((id: string) => {
    setCart((c) => {
      const line = c.find((l) => l.id === id);
      return line ? c.map((l) => (l.id === id ? { ...l, qty: l.qty + 1 } : l)) : [...c, { id, qty: 1 }];
    });
  }, []);

  const removeFromCart = useCallback((id: string) => {
    setCart((c) => c.flatMap((l) => (l.id !== id ? [l] : l.qty > 1 ? [{ ...l, qty: l.qty - 1 }] : [])));
  }, []);

  const value = useMemo<ShopState>(() => {
    const selected = COLLECTION.find((g) => g.id === selectedId) ?? COLLECTION[0];
    return {
      selected,
      select: setSelectedId,
      cart,
      addToCart,
      removeFromCart,
      cartCount: cart.reduce((n, l) => n + l.qty, 0),
      cartTotal: cart.reduce((n, l) => n + l.qty * (COLLECTION.find((g) => g.id === l.id)?.price ?? 0), 0),
    };
  }, [selectedId, cart, addToCart, removeFromCart]);

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error('useShop doit être utilisé dans <ShopProvider>');
  return ctx;
}
