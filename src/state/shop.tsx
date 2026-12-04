import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { haptic } from '../lib/haptics';
import { AVATARS, BASE_OUTFIT, effectivePrice, equip, PRODUCTS, productByKey as staticProduct, type Avatar, type Product } from '../data/wardrobe';
import { countTry } from '../admin/storageService';
import { useStoreCatalog } from './catalog';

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

/**
 * Tenue de base des mannequins (comme sur les planches de référence) : si une pièce laisse
 * le buste ou les jambes découverts (ex. une jupe essayée à la place d'une robe), la brassière /
 * le débardeur ou le cycliste / boxer complètent la tenue au lieu de laisser le mannequin dévêtu.
 */
const BASEWEAR: Record<Avatar['shape'], { top: string; bottom: string }> = {
  female: { top: 'brassiere-cotelee', bottom: 'shorty-cotele' },
  male: { top: 'tee-chine-homme', bottom: 'short-jersey-homme' },
};
function withBasewear(o: Product[]): Product[] {
  if (!o.length) return o;
  const shape = o[0].shape;
  const has = (...c: Product['category'][]) => o.some((p) => c.includes(p.category));
  const add: Product[] = [];
  if (!has('top', 'dress', 'outfit')) add.push(staticProduct(`${shape}/${BASEWEAR[shape].top}`)!);
  if (!has('bottom', 'dress', 'outfit')) add.push(staticProduct(`${shape}/${BASEWEAR[shape].bottom}`)!);
  return [...o, ...add.filter(Boolean)];
}

const baseOutfit = (a: Avatar) =>
  BASE_OUTFIT[a.shape].map((id) => staticProduct(`${a.shape}/${id}`)).filter((p): p is Product => !!p);

export function ShopProvider({ children }: { children: ReactNode }) {
  const [avatarId, setAvatarId] = useState(() => {
    const saved = store.get(AVATAR_KEY, AVATARS[0].id);
    return AVATARS.some((a) => a.id === saved) ? saved : AVATARS[0].id;
  });
  const avatar = AVATARS.find((a) => a.id === avatarId) ?? AVATARS[0];
  const [outfit, setOutfitState] = useState<Product[]>(() => baseOutfit(avatar));
  const [selectedKey, setSelectedKey] = useState<string>(() => outfit[0]?.key ?? PRODUCTS[0].key);
  const [tints, setTints] = useState<Record<string, string>>({});
  const { productByKey, products } = useStoreCatalog();
  const [cart, setCart] = useState<CartLine[]>(() => store.get<CartLine[]>(CART_KEY, []));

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
    countTry(p.key); // statistique « les plus essayés » (tableau de bord admin)
    setOutfitState((o) => withBasewear(equip(o, p)));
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
    haptic();
    setCart((c) => {
      const line = c.find((l) => l.key === key);
      return line ? c.map((l) => (l.key === key ? { ...l, qty: l.qty + 1 } : l)) : [...c, { key, qty: 1 }];
    });
  }, []);

  const removeFromCart = useCallback((key: string) => {
    setCart((c) => c.flatMap((l) => (l.key !== key ? [l] : l.qty > 1 ? [{ ...l, qty: l.qty - 1 }] : [])));
  }, []);

  const value = useMemo<ShopState>(() => {
    // Tenue relue dans le catalogue vivant : prix et statut à jour après une modification admin
    const live = outfit.map((p) => productByKey(p.key) ?? p);
    const selected = productByKey(selectedKey) ?? live[0] ?? products[0] ?? PRODUCTS[0];
    const ok = (p: Product) => p.category !== 'shoes' && p.shape === avatar.shape;
    const tryOn = ok(selected) ? selected : live.find(ok) ?? products.find(ok) ?? selected;
    return {
      avatar, setAvatar, outfit: live, wear, takeOff, setOutfit,
      selected, tryOn, select: setSelectedKey, tints, setTint,
      cart, addToCart, removeFromCart,
      cartCount: cart.reduce((n, l) => n + l.qty, 0),
      cartTotal: cart.reduce((n, l) => {
        const p = productByKey(l.key);
        return n + l.qty * (p ? effectivePrice(p) : 0);
      }, 0),
    };
  }, [avatar, setAvatar, outfit, wear, takeOff, setOutfit, selectedKey, tints, setTint, cart, addToCart, removeFromCart, productByKey, products]);

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error('useShop doit être utilisé dans <ShopProvider>');
  return ctx;
}
