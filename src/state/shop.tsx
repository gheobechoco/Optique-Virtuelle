import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AVATARS, BASE_OUTFIT, equip, PRODUCTS, productByKey, type Avatar, type Product } from '../data/wardrobe';

interface CartLine {
  key: string;
  qty: number;
}

interface ShopState {
  /** Avatar affiché dans la cabine. */
  avatar: Avatar;
  setAvatar: (id: string) => void;
  /** Pièces portées par l'avatar. */
  outfit: Product[];
  wear: (p: Product) => void;
  takeOff: (key: string) => void;
  setOutfit: (items: Product[]) => void;
  /** Pièce mise en avant. */
  selected: Product;
  /** Pièce essayable en AR / IA : la sélection, ou à défaut le premier vêtement porté (hors chaussures). */
  tryOn: Product;
  select: (key: string) => void;
  /** Teinte choisie par pièce (clé produit → couleur). */
  tints: Record<string, string>;
  setTint: (key: string, color: string | null) => void;
  cart: CartLine[];
  addToCart: (key: string) => void;
  removeFromCart: (key: string) => void;
  cartCount: number;
  cartTotal: number;
}

const ShopContext = createContext<ShopState | null>(null);
const CART_KEY = 'ov-cart-v2';
const AVATAR_KEY = 'ov-avatar';

const store = {
  get<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  },
  set(key: string, value: unknown) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* stockage indisponible (navigation privée) */
    }
  },
};

const baseOutfit = (a: Avatar) =>
  BASE_OUTFIT[a.shape].map((id) => productByKey(`${a.shape}/${id}`)).filter((p): p is Product => !!p);

export function ShopProvider({ children }: { children: ReactNode }) {
  const [avatarId, setAvatarId] = useState(() => {
    const saved = store.get(AVATAR_KEY, AVATARS[0].id);
    return AVATARS.some((a) => a.id === saved) ? saved : AVATARS[0].id;
  });
  const avatar = AVATARS.find((a) => a.id === avatarId) ?? AVATARS[0];
  const [outfit, setOutfitState] = useState<Product[]>(() => baseOutfit(avatar));
  const [selectedKey, setSelectedKey] = useState<string>(() => outfit[0]?.key ?? PRODUCTS[0].key);
  const [tints, setTints] = useState<Record<string, string>>({});
  const [cart, setCart] = useState<CartLine[]>(() => store.get<CartLine[]>(CART_KEY, []).filter((l) => productByKey(l.key)));

  useEffect(() => store.set(CART_KEY, cart), [cart]);

  const setAvatar = useCallback(
    (id: string) => {
      const next = AVATARS.find((a) => a.id === id);
      if (!next) return;
      store.set(AVATAR_KEY, id);
      setAvatarId(id);
      // Même silhouette : on garde la tenue ; sinon, tenue de base de la nouvelle silhouette.
      setOutfitState((o) => (o.length && o[0].shape === next.shape ? o : baseOutfit(next)));
    },
    [],
  );

  const wear = useCallback((p: Product) => {
    setOutfitState((o) => equip(o, p));
    setSelectedKey(p.key);
  }, []);

  const takeOff = useCallback((key: string) => setOutfitState((o) => o.filter((p) => p.key !== key)), []);

  const setOutfit = useCallback((items: Product[]) => {
    setOutfitState(items);
    if (items[0]) setSelectedKey(items[0].key);
  }, []);

  const setTint = useCallback((key: string, color: string | null) => {
    setTints((t) => {
      const next = { ...t };
      if (color) next[key] = color;
      else delete next[key];
      return next;
    });
  }, []);

  const addToCart = useCallback((key: string) => {
    setCart((c) => {
      const line = c.find((l) => l.key === key);
      return line ? c.map((l) => (l.key === key ? { ...l, qty: l.qty + 1 } : l)) : [...c, { key, qty: 1 }];
    });
  }, []);

  const removeFromCart = useCallback((key: string) => {
    setCart((c) => c.flatMap((l) => (l.key !== key ? [l] : l.qty > 1 ? [{ ...l, qty: l.qty - 1 }] : [])));
  }, []);

  const value = useMemo<ShopState>(() => {
    const selected = productByKey(selectedKey) ?? outfit[0] ?? PRODUCTS[0];
    const ok = (p: Product) => p.category !== 'shoes' && p.shape === avatar.shape;
    const tryOn = ok(selected) ? selected : outfit.find(ok) ?? PRODUCTS.find(ok) ?? selected;
    return {
      avatar, setAvatar, outfit, wear, takeOff, setOutfit,
      selected, tryOn, select: setSelectedKey, tints, setTint,
      cart, addToCart, removeFromCart,
      cartCount: cart.reduce((n, l) => n + l.qty, 0),
      cartTotal: cart.reduce((n, l) => n + l.qty * (productByKey(l.key)?.price ?? 0), 0),
    };
  }, [avatar, setAvatar, outfit, wear, takeOff, setOutfit, selectedKey, tints, setTint, cart, addToCart, removeFromCart]);

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error('useShop doit être utilisé dans <ShopProvider>');
  return ctx;
}
