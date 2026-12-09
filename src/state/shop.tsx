import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { haptic } from '../lib/haptics';
import { OPEN_CART, sfx, toast } from '../lib/fx';

let lastAdd = 0;
import { AVATARS, BASE_OUTFIT, effectivePrice, equip, PRODUCTS, withBasewear, productByKey as staticProduct, type Avatar, type Product } from '../data/wardrobe';
import { countTry } from '../admin/storageService';
import { useStoreCatalog } from './catalog';

export interface CartLine {
  key: string;
  qty: number;
  /** Taille choisie (obligatoire à la commande pour les articles proposés en plusieurs tailles). */
  size?: string;
}

interface ShopState {
  /** Avatar affiché dans la cabine. */
  avatar: Avatar;
  setAvatar: (id: string) => void;
  /** Pièces portées par l'avatar. */
  outfit: Product[];
  wear: (p: Product) => void;
  takeOff: (key: string) => void;
  /** Faux pour une pièce indispensable (le personnage serait dévêtu sans elle). */
  canTakeOff: (key: string) => boolean;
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
  addToCart: (key: string, size?: string) => void;
  removeFromCart: (key: string, size?: string) => void;
  setLineSize: (key: string, from: string | undefined, to: string) => void;
  clearCart: () => void;
  /** Favoris (clés produit), gardés sur l'appareil. */
  favorites: string[];
  toggleFavorite: (key: string) => void;
  /** Articles consultés récemment (le plus récent d'abord). */
  recent: string[];
  markSeen: (key: string) => void;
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
  withBasewear(BASE_OUTFIT[a.shape].map((id) => staticProduct(`${a.shape}/${id}`)).filter((p): p is Product => !!p), a.shape);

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
  // Panier relu : les articles retirés de la vente disparaissent du panier enregistré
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
    countTry(p.key); // statistique « les plus essayés » (tableau de bord admin)
    setOutfitState((o) => withBasewear(equip(o, p)));
    setSelectedKey(p.key);
  }, []);

  // Retirer une pièce : la tenue de base reprend sa place si le buste ou les jambes se découvrent
  const takeOff = useCallback((key: string) => setOutfitState((o) => withBasewear(o.filter((p) => p.key !== key), o[0]?.shape)), []);

  const setOutfit = useCallback((items: Product[]) => {
    setOutfitState(withBasewear(items));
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

  // Une ligne de panier = un article dans une taille
  const same = (l: CartLine, key: string, size?: string) => l.key === key && (l.size ?? '') === (size ?? '');
  const addToCart = useCallback((key: string, size?: string) => {
    // Pas plus d'exemplaires que le stock connu (articles gérés dans l'admin) ; rien si l'article est en rupture
    const p = productByKey(key);
    const max = p?.status === 'rupture' ? 0 : typeof p?.stock === 'number' ? p.stock : Infinity;
    const inCart = cart.filter((l) => l.key === key).reduce((n, l) => n + l.qty, 0);
    if (inCart >= max) {
      toast('cart.stockMax', undefined, 'info', true);
      return;
    }
    haptic();
    // Un seul son et une seule notification pour un ajout groupé (look complet, commande refaite)
    const now = Date.now();
    if (now - lastAdd > 400) {
      sfx('add');
      toast('fx.added', { label: 'fx.seeCart', run: () => window.dispatchEvent(new Event(OPEN_CART)) }, 'ok', true);
    }
    lastAdd = now;
    setCart((c) => {
      const line = c.find((l) => same(l, key, size));
      return line ? c.map((l) => (same(l, key, size) ? { ...l, qty: l.qty + 1 } : l)) : [...c, { key, qty: 1, ...(size ? { size } : {}) }];
    });
  }, [cart, productByKey]);

  const removeFromCart = useCallback((key: string, size?: string) => {
    setCart((c) => c.flatMap((l) => (!same(l, key, size) ? [l] : l.qty > 1 ? [{ ...l, qty: l.qty - 1 }] : [])));
  }, []);

  const setLineSize = useCallback((key: string, from: string | undefined, to: string) => {
    setCart((c) => {
      const moving = c.find((l) => same(l, key, from));
      if (!moving) return c;
      const rest = c.filter((l) => !same(l, key, from));
      const target = rest.find((l) => same(l, key, to));
      return target ? rest.map((l) => (l === target ? { ...l, qty: l.qty + moving.qty } : l)) : [...rest, { ...moving, size: to }];
    });
  }, []);
  const clearCart = useCallback(() => setCart([]), []);

  const [favorites, setFavorites] = useState<string[]>(() => store.get<string[]>('ov-favoris', []));
  useEffect(() => store.set('ov-favoris', favorites), [favorites]);
  const toggleFavorite = useCallback((key: string) => {
    haptic(10);
    setFavorites((f) => (f.includes(key) ? f.filter((k) => k !== key) : [key, ...f]));
  }, []);
  const [recent, setRecent] = useState<string[]>(() => store.get<string[]>('ov-vus', []));
  useEffect(() => store.set('ov-vus', recent), [recent]);
  const markSeen = useCallback((key: string) => setRecent((r) => [key, ...r.filter((k) => k !== key)].slice(0, 12)), []);

  const value = useMemo<ShopState>(() => {
    // Tenue relue dans le catalogue vivant : prix et statut à jour après une modification admin
    const live = outfit.map((p) => productByKey(p.key) ?? p);
    const selected = productByKey(selectedKey) ?? live[0] ?? products[0] ?? PRODUCTS[0];
    const ok = (p: Product) => p.category !== 'shoes' && p.shape === avatar.shape && !p.enfant; // jamais d'essayage IA/AR d'un article enfant
    const tryOn = ok(selected) ? selected : live.find(ok) ?? products.find(ok) ?? selected;
    return {
      avatar, setAvatar, outfit: live, wear, takeOff, setOutfit,
      canTakeOff: (key: string) => withBasewear(outfit.filter((p) => p.key !== key), avatar.shape).every((p) => p.key !== key),
      selected, tryOn, select: setSelectedKey, tints, setTint,
      cart, addToCart, removeFromCart, setLineSize, clearCart, favorites, toggleFavorite, recent, markSeen,
      cartCount: cart.reduce((n, l) => n + l.qty, 0),
      cartTotal: cart.reduce((n, l) => {
        const p = productByKey(l.key);
        return n + l.qty * (p ? effectivePrice(p) : 0);
      }, 0),
    };
  }, [avatar, setAvatar, outfit, wear, takeOff, setOutfit, selectedKey, tints, setTint, cart, addToCart, removeFromCart, setLineSize, clearCart, favorites, toggleFavorite, recent, markSeen, productByKey, products]);

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error('useShop doit être utilisé dans <ShopProvider>');
  return ctx;
}
