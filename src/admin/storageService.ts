/**
 * Base de données locale de la boutique (100 % navigateur, sans serveur).
 *
 * - Métadonnées légères (articles, retouches des pièces 3D, mannequins, looks) : localStorage
 * - Fichiers lourds (photos HD, modèles 3D .glb) : IndexedDB, sous forme de Blob
 * - Toute modification est diffusée sur le canal BroadcastChannel « catalog_updates » :
 *   la vitrine ouverte dans un autre onglet se met à jour instantanément.
 */

import type { Fabric, Occasion } from '../lib/style';

/** Même clé que src/data/boutique.ts (réglages retouchés dans l'admin). */
const SETTINGS_KEY = 'ov-boutique-reglages';

export type AdminCategory = 'haut' | 'bas' | 'robe' | 'chaussures' | 'accessoire';
export type StockStatus = 'en_stock' | 'rupture' | 'brouillon';
export type KidSize = '2A' | '4A' | '6A' | '8A' | '10A' | '12A' | '14A' | '16A';
export type SizeCode = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL' | KidSize;
export const SIZE_CODES: SizeCode[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
/** Tailles enfants par âge (« 4A » = 4 ans), comme sur les étiquettes. */
export const KID_SIZES: KidSize[] = ['2A', '4A', '6A', '8A', '10A', '12A', '14A', '16A'];
export const LOW_STOCK = 3;

export interface AdminProduct {
  id: string;
  name: string;
  price: number; // FCFA
  promoPrice?: number;
  description: string;
  composition: string;
  /** Matière principale et occasions : utilisées par le Styliste (météo & événements). */
  fabric?: Fabric;
  occasions?: Occasion[];
  /** « taille petit / normalement / grand » : affiché sur la fiche et corrige la taille conseillée. */
  coupe?: import('../lib/sizing').Coupe;
  category: AdminCategory;
  gender: 'female' | 'male';
  /** Article de la collection jeunes et enfants (tailles par âge, pas d'essayage sur photo). */
  enfant?: boolean;
  sizes: SizeCode[];
  stock: number;
  status: StockStatus;
  imageId?: string; // Blob dans IndexedDB
  glbId?: string; // Blob dans IndexedDB
  /** Essayage 3D : patron de la collection (clé « silhouette/id ») habillé du tissu `fabricId` (sinon la photo). */
  baseKey?: string;
  fabricId?: string;
  /** Répétitions du motif sur le patron (taille du motif). */
  fabricScale?: number;
  createdAt: number;
  updatedAt: number;
}

/** Retouches commerciales d'une pièce de la collection 3D (clé « silhouette/id »). */
export interface ProductOverride {
  price?: number;
  promoPrice?: number | null;
  stock?: number;
  status?: StockStatus;
  sizes?: SizeCode[];
  fabric?: Fabric;
  occasions?: Occasion[];
  coupe?: import('../lib/sizing').Coupe;
}

export interface Mannequin {
  id: string;
  name: string;
  morphology: string;
  imageId?: string;
  glbId?: string;
}

export interface AdminLook {
  id: string;
  name: string;
  items: string[]; // clés produit : « admin/<id> » ou « female/<id> »
  createdAt: number;
}

export interface CatalogMeta {
  version: 1;
  products: AdminProduct[];
  overrides: Record<string, ProductOverride>;
  mannequins: Mannequin[];
  looks: AdminLook[];
}

const META_KEY = 'ov-boutique-meta';
const TRIES_KEY = 'ov-essais';
const DB_NAME = 'ov-boutique';
const STORE = 'fichiers';
export const CHANNEL = 'catalog_updates';

const emptyMeta = (): CatalogMeta => ({ version: 1, products: [], overrides: {}, mannequins: [], looks: [] });
export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

// ---------------------------------------------------------------- diffusion
let channel: BroadcastChannel | null = null;
const getChannel = () => {
  if (!channel && typeof BroadcastChannel !== 'undefined') channel = new BroadcastChannel(CHANNEL);
  return channel;
};
/** Prévient les autres onglets… et cet onglet (BroadcastChannel ne s'écoute pas lui-même). */
export function notifyChange(kind = 'catalog') {
  getChannel()?.postMessage({ type: 'changed', kind, at: Date.now() });
  window.dispatchEvent(new CustomEvent(CHANNEL, { detail: { kind } }));
}

// ---------------------------------------------------------------- métadonnées
export function getMeta(): CatalogMeta {
  try {
    const raw = localStorage.getItem(META_KEY);
    return raw ? { ...emptyMeta(), ...(JSON.parse(raw) as CatalogMeta) } : emptyMeta();
  } catch {
    return emptyMeta();
  }
}

export function saveMeta(meta: CatalogMeta) {
  localStorage.setItem(META_KEY, JSON.stringify(meta));
  notifyChange();
}

export function updateMeta(fn: (m: CatalogMeta) => CatalogMeta) {
  saveMeta(fn(getMeta()));
}

// ---------------------------------------------------------------- fichiers (IndexedDB)
let dbPromise: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(req.result);
    t.onerror = () => reject(t.error);
  });
}

export async function putFile(blob: Blob, id = newId()): Promise<string> {
  await tx('readwrite', (s) => s.put(blob, id));
  return id;
}
export const getFile = (id: string) => tx<Blob | undefined>('readonly', (s) => s.get(id));
export const deleteFile = (id: string) => tx('readwrite', (s) => s.delete(id));
export const listFileIds = () => tx<IDBValidKey[]>('readonly', (s) => s.getAllKeys()).then((k) => k.map(String));
export const clearFiles = () => tx('readwrite', (s) => s.clear());

/** Supprime les fichiers qui ne sont plus référencés (après suppression d'un article). */
export async function collectGarbage() {
  const m = getMeta();
  const used = new Set<string>();
  for (const x of [...m.products, ...m.mannequins]) {
    if (x.imageId) used.add(x.imageId);
    if (x.glbId) used.add(x.glbId);
    if ('fabricId' in x && x.fabricId) used.add(x.fabricId);
  }
  for (const id of await listFileIds()) if (!used.has(id)) await deleteFile(id);
}

// ---------------------------------------------------------------- statistiques (essais en cabine)
export function getTries(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(TRIES_KEY) ?? '{}') as Record<string, number>;
  } catch {
    return {};
  }
}
export function countTry(key: string) {
  const t = getTries();
  t[key] = (t[key] ?? 0) + 1;
  try {
    localStorage.setItem(TRIES_KEY, JSON.stringify(t));
  } catch {
    /* ignore */
  }
  notifyChange('stats');
}

// ---------------------------------------------------------------- sauvegarde / restauration
interface Backup {
  format: 'optique-virtuelle-boutique';
  exportedAt: string;
  meta: CatalogMeta;
  tries: Record<string, number>;
  files: { id: string; type: string; data: string }[]; // Base64
  /** Réglages de la boutique retouchés sur l'appareil (non publiés), s'il y en a. */
  reglages?: unknown;
}

const blobToBase64 = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1] ?? '');
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });

const base64ToBlob = (data: string, type: string) => {
  const bin = atob(data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
};

export async function exportBackup(): Promise<Blob> {
  const meta = getMeta();
  const files = [];
  for (const id of await listFileIds()) {
    const b = await getFile(id);
    if (b) files.push({ id, type: b.type || 'application/octet-stream', data: await blobToBase64(b) });
  }
  let reglages: unknown;
  try { reglages = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null') ?? undefined; } catch { /* ignore */ }
  const backup: Backup = { format: 'optique-virtuelle-boutique', exportedAt: new Date().toISOString(), meta, tries: getTries(), files, reglages };
  return new Blob([JSON.stringify(backup)], { type: 'application/json' });
}

export async function importBackup(file: File) {
  const backup = JSON.parse(await file.text()) as Backup;
  if (backup.format !== 'optique-virtuelle-boutique') throw new Error('Fichier de sauvegarde non reconnu');
  await clearFiles();
  for (const f of backup.files) await putFile(base64ToBlob(f.data, f.type), f.id);
  localStorage.setItem(TRIES_KEY, JSON.stringify(backup.tries ?? {}));
  saveMeta({ ...emptyMeta(), ...backup.meta });
  if (backup.reglages) {
    // Réglages retrouvés : appliqués au prochain chargement de la page
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(backup.reglages));
  }
}

export async function resetAll() {
  await clearFiles();
  localStorage.removeItem(TRIES_KEY);
  saveMeta(emptyMeta());
}

// ---------------------------------------------------------------- démonstration
async function fetchBlob(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url);
  return r.blob();
}

/** Articles de démonstration aux noms et prix africains (photos tirées de la collection). */
export async function loadDemo(base: string) {
  type Demo = Omit<AdminProduct, 'id' | 'createdAt' | 'updatedAt' | 'imageId'> & { img: string; fab?: string };
  const demo: Demo[] = [
    { name: 'Boubou Brodé Dakar', price: 45000, promoPrice: 39000, description: 'Boubou ample brodé main, encolure ronde.', composition: '100 % coton bazin', category: 'robe', gender: 'female', sizes: ['S', 'M', 'L', 'XL'], stock: 6, status: 'en_stock', img: 'dressing/thumbs/female/robe-wax-medaillons.webp', baseKey: 'female/toigo-halter-dress-midi', fab: 'collection/tissus/chevrons-safran.jpg', fabricScale: 3 },
    { name: 'Chemise Kente Kumasi', price: 28500, description: 'Chemise manches courtes en kente tissé.', composition: '70 % coton, 30 % viscose', category: 'haut', gender: 'male', sizes: ['M', 'L', 'XL'], stock: 2, status: 'en_stock', img: 'dressing/thumbs/male/tee-kente-homme.webp', baseKey: 'male/namuhekam-male-polo-shirt', fab: 'collection/tissus/kente.jpg', fabricScale: 3 },
    { name: 'Pagne Wax Abidjan', price: 18000, description: 'Jupe portefeuille en wax véritable.', composition: '100 % coton wax', category: 'bas', gender: 'female', sizes: ['XS', 'S', 'M', 'L'], stock: 12, status: 'en_stock', img: 'dressing/thumbs/female/jupe-longue-wax.webp', baseKey: 'female/toigo-tiered-skirt', fab: 'collection/tissus/wax-medaillons.jpg', fabricScale: 3 },
    { name: 'Tunique Bogolan Bamako', price: 32000, description: 'Tunique droite teinte à la boue, motifs bogolan.', composition: '100 % coton tissé main', category: 'robe', gender: 'female', sizes: ['S', 'M', 'L'], stock: 0, status: 'rupture', img: 'dressing/thumbs/female/robe-bogolan-terre.webp', baseKey: 'female/toigo-shift-dress', fab: 'collection/tissus/bogolan-noir.jpg', fabricScale: 3 },
    { name: 'Pantalon Adire Lagos', price: 26500, description: 'Pantalon droit indigo, motifs adire.', composition: '100 % coton indigo', category: 'bas', gender: 'male', sizes: ['S', 'M', 'L', 'XL'], stock: 1, status: 'en_stock', img: 'dressing/thumbs/male/pantalon-adire.webp', baseKey: 'male/cortu-cargo-pants', fab: 'collection/tissus/adire-indigo.jpg', fabricScale: 3 },
    { name: 'Sandales Cuir Ouaga', price: 15000, description: 'Sandales en cuir tanné végétal, fabrication artisanale.', composition: 'Cuir de chèvre', category: 'chaussures', gender: 'female', sizes: ['S', 'M', 'L'], stock: 8, status: 'brouillon', img: 'dressing/thumbs/female/toigo-ballet-flats.webp' },
  ];
  const now = Date.now();
  const products: AdminProduct[] = [];
  for (const [i, d] of demo.entries()) {
    const { img, fab, ...rest } = d;
    const imageId = await putFile(await fetchBlob(base + img));
    // Tissu posé sur un patron 3D : l'article de démonstration s'essaie en 3D (cabine, miroir)
    const fabricId = fab ? await putFile(await fetchBlob(base + fab)) : undefined;
    products.push({ ...rest, id: newId(), imageId, fabricId, createdAt: now - i * 1000, updatedAt: now });
  }
  const amara = await putFile(await fetchBlob(base + 'dressing/portraits/amara.webp'));
  const kofi = await putFile(await fetchBlob(base + 'dressing/portraits/kofi.webp'));
  updateMeta((m) => ({
    ...m,
    products: [...products, ...m.products],
    mannequins: [
      { id: newId(), name: 'Amara', morphology: 'Femme · 1,70 m · taille M', imageId: amara },
      { id: newId(), name: 'Kofi', morphology: 'Homme · 1,87 m · taille L', imageId: kofi },
      ...m.mannequins,
    ],
    looks: [
      { id: newId(), name: 'Cérémonie à Dakar', items: [`admin/${products[0].id}`, 'female/toigo-stiletto-booties'], createdAt: now },
      { id: newId(), name: 'Week-end à Lagos', items: [`admin/${products[1].id}`, `admin/${products[4].id}`, 'male/shoes04'], createdAt: now },
      ...m.looks,
    ],
  }));
}
