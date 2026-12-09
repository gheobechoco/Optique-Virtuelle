import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  CHANNEL, getFile, getMeta, getTries, type AdminCategory, type AdminLook, type AdminProduct, type CatalogMeta,
} from '../admin/storageService';
import { useStockServeur } from '../lib/api';
import { GARMENTS, hasRealPhoto, PHOTO_PRODUCTS, PRODUCTS, type Category, type Product } from '../data/wardrobe';

/**
 * Catalogue vivant de la boutique : pièces 3D de la collection (avec les retouches de l'admin)
 * + articles créés dans l'espace administrateur. Écoute « catalog_updates » (BroadcastChannel)
 * pour se mettre à jour instantanément quand l'admin modifie quoi que ce soit, même dans un autre onglet.
 */

const CATEGORY_MAP: Record<AdminCategory, Category> = {
  haut: 'top', bas: 'bottom', robe: 'dress', chaussures: 'shoes', accessoire: 'accessory',
};

/** Ancrages par défaut d'une photo de vêtement à plat (repère 480 × 600, mis à l'échelle en AR). */
const DEFAULT_POINTS: Record<string, Record<string, [number, number]>> = {
  top: { shoulderL: [372, 110], shoulderR: [108, 110], hipL: [330, 540], hipR: [150, 540], kneeL: [330, 900], kneeR: [150, 900] },
  dress: { shoulderL: [372, 90], shoulderR: [108, 90], hipL: [330, 300], hipR: [150, 300], kneeL: [330, 520], kneeR: [150, 520] },
  bottom: { hipL: [340, 60], hipR: [140, 60], kneeL: [350, 330], kneeR: [130, 330], shoulderL: [372, -300], shoulderR: [108, -300] },
};

const STATIC = new Map(GARMENTS.map((p) => [p.key, p]));

function fromAdmin(a: AdminProduct, urls: Record<string, string>): Product {
  const category = CATEGORY_MAP[a.category];
  // Patron 3D choisi : l'article devient essayable en 3D (cabine, miroir), avec son propre tissu
  const base = a.baseKey ? STATIC.get(a.baseKey) : undefined;
  // Tissu dédié s'il existe (en attendant son chargement : rien), sinon la photo de l'article
  const fabricUrl = a.fabricId ? urls[a.fabricId] : a.imageId && urls[a.imageId];
  const in3d = base && base.shape === a.gender && fabricUrl && !a.enfant
    ? {
        model: base.model, hides: base.hides, zDepth: base.zDepth, arModel: base.arModel,
        category: base.category, fabricPhoto: { url: fabricUrl, repeat: a.fabricScale ?? 3 },
      }
    : {};
  return {
    key: `admin/${a.id}`, id: a.id, shape: a.gender, name: a.name, price: a.price, promoPrice: a.promoPrice,
    category, description: a.description, composition: a.composition, fabric: a.fabric, occasions: a.occasions, coupe: a.coupe,
    aiPrompt: `${a.name}, ${a.description}`.slice(0, 160),
    model: '', thumb: '', hides: [], zDepth: 0,
    points: DEFAULT_POINTS[category] ?? DEFAULT_POINTS.top,
    author: 'Boutique', source: 'admin', print: null, origin: 'admin',
    image: a.imageId ? urls[a.imageId] : undefined, glbUrl: a.glbId ? urls[a.glbId] : undefined,
    stock: a.stock, status: a.status, sizes: a.sizes, enfant: a.enfant || undefined,
    ...in3d,
  };
}

interface CatalogState {
  meta: CatalogMeta;
  /** URL temporaires (URL.createObjectURL) des fichiers stockés, par identifiant. */
  urls: Record<string, string>;
  tries: Record<string, number>;
  /** Tous les articles, brouillons compris (espace administrateur). */
  allProducts: Product[];
  /** Articles visibles en vitrine : sans les brouillons, avec une vraie photo. */
  products: Product[];
  /** Pièces 3D essayables dans la cabine (sans les brouillons). */
  cabine: Product[];
  productByKey: (key: string) => Product | undefined;
  looks: (AdminLook & { products: Product[] })[];
  reload: () => void;
}

const CatalogContext = createContext<CatalogState | null>(null);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [meta, setMeta] = useState<CatalogMeta>(getMeta);
  const [tries, setTries] = useState<Record<string, number>>(getTries);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const srvStock = useStockServeur();
  const urlsRef = useRef<Record<string, string>>({});

  const reload = useCallback(() => {
    setMeta(getMeta());
    setTries(getTries());
  }, []);

  // Synchronisation temps réel : autres onglets (BroadcastChannel), cet onglet (événement local)
  useEffect(() => {
    const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL) : null;
    if (bc) bc.onmessage = reload;
    window.addEventListener(CHANNEL, reload);
    const onStorage = (e: StorageEvent) => e.key?.startsWith('ov-') && reload();
    window.addEventListener('storage', onStorage);
    return () => {
      bc?.close();
      window.removeEventListener(CHANNEL, reload);
      window.removeEventListener('storage', onStorage);
    };
  }, [reload]);

  // Fichiers référencés → URL temporaires ; libère celles qui ne servent plus
  useEffect(() => {
    let cancelled = false;
    const ids = new Set<string>();
    for (const x of [...meta.products, ...meta.mannequins]) {
      if (x.imageId) ids.add(x.imageId);
      if (x.glbId) ids.add(x.glbId);
      if ('fabricId' in x && x.fabricId) ids.add(x.fabricId); // tissu posé sur un patron 3D
    }
    (async () => {
      const next: Record<string, string> = {};
      for (const id of ids) {
        if (urlsRef.current[id]) next[id] = urlsRef.current[id];
        else {
          const blob = await getFile(id).catch(() => undefined);
          if (blob) next[id] = URL.createObjectURL(blob);
        }
      }
      if (cancelled) return;
      for (const [id, u] of Object.entries(urlsRef.current)) if (!next[id]) URL.revokeObjectURL(u);
      urlsRef.current = next;
      setUrls(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [meta]);

  const value = useMemo<CatalogState>(() => {
    const base = [...PHOTO_PRODUCTS, ...PRODUCTS].map((p) => {
      const o = meta.overrides[p.key];
      if (!o) return p;
      return {
        ...p, price: o.price ?? p.price, promoPrice: o.promoPrice ?? undefined,
        stock: o.stock ?? p.stock, status: o.status ?? p.status, sizes: o.sizes ?? p.sizes,
        fabric: o.fabric ?? p.fabric, occasions: o.occasions ?? p.occasions, coupe: o.coupe ?? p.coupe,
      };
    });
    const admin = meta.products.map((a) => fromAdmin(a, urls));
    // Serveur branché (VITE_API_URL) : le stock par taille de la base fait foi
    const allProducts = [...admin, ...base].map((p) => {
      const st = srvStock?.[p.key];
      if (!st || p.status === 'brouillon') return p;
      const tailles = Object.entries(st.tailles);
      return {
        ...p,
        status: st.statut === 'rupture' ? ('rupture' as const) : ('en_stock' as const),
        stock: tailles.reduce((n, [, q]) => n + q, 0),
        soldOutSizes: tailles.filter(([, q]) => q <= 0).map(([t]) => t),
      };
    });
    const visible = allProducts.filter((p) => p.status !== 'brouillon');
    // Vitrine : uniquement les vêtements qui ont une vraie photo (les rendus 3D génériques restent dans la cabine)
    const products = visible.filter(hasRealPhoto);
    const cabine = visible.filter((p) => p.model);
    const index = new Map(allProducts.map((p) => [p.key, p]));
    const productByKey = (key: string) => index.get(key);
    const looks = meta.looks.map((l) => ({
      ...l,
      products: l.items.map((k) => index.get(k)).filter((p): p is Product => !!p && p.status !== 'brouillon'),
    }));
    return { meta, urls, tries, allProducts, products, cabine, productByKey, looks, reload };
  }, [meta, urls, tries, reload, srvStock]);

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStoreCatalog() {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error('useStoreCatalog doit être utilisé dans <CatalogProvider>');
  return ctx;
}
