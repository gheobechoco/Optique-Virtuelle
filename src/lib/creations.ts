/**
 * « Créations des ateliers » : le fil façon Instagram (j'aime, abonnements, enregistrés),
 * les créations déposées par les tailleurs, la validation par la boutique et les statistiques.
 *
 * Étape 1 (aujourd'hui, sans serveur) :
 * - les créations publiées viennent de `src/data/createurs.json` (EXEMPLES marqués comme tels) ;
 * - tout le reste (j'aime, abonnements, dépôts d'un atelier, décisions de l'admin, compteurs)
 *   reste sur CE téléphone : localStorage pour les données, IndexedDB pour les photos et vidéos.
 * Étape 2 (Supabase) : chaque fonction de ce fichier deviendra un appel au serveur
 * (tables `ateliers`, `creations`, `creation_likes`, `abonnements`, `creation_stats`),
 * sans changer les écrans.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import DATA from '../data/createurs.json';
import { loadProfil } from './surmesure';

export interface Media { type: 'image' | 'video'; src: string; poster?: string }

export interface AtelierPub {
  id: string;
  nom: string;
  ville: string;
  quartier: string;
  bio: string;
  avatar?: string;
  verifie: boolean;
  specialites: string[];
  tel?: string;
  exemple?: boolean;
}

export type Statut = 'attente' | 'publiee' | 'refusee';

export interface Creation {
  id: string;
  atelier: string;
  titre: string;
  texte: string;
  prixDes?: number;
  media: Media[];
  tags: string[];
  date: string;
  aLaUne?: boolean;
  exemple?: boolean;
  statut?: Statut;
  motif?: string;
}

export interface Stats { vues: number; likes: number; demandes: number; contacts: number }

/** Profil public de l'atelier de ce téléphone (complète nom + WhatsApp de l'espace atelier). */
export interface MonProfil { ville: string; quartier: string; bio: string; avatar?: string; specialites: string }

interface State {
  likes: string[];
  follows: string[];
  saved: string[];
  /** Créations déposées depuis l'espace atelier de ce téléphone. */
  mine: Creation[];
  /** Décisions de l'admin : statut, motif de refus. */
  decisions: Record<string, { statut: Statut; motif?: string }>;
  /** Mise « À la une » décidée par l'admin (remplace la valeur du fichier). */
  featured: Record<string, boolean>;
  /** Créations retirées du fil par l'admin. */
  hidden: string[];
  stats: Record<string, Stats>;
  profil: MonProfil;
}

export const MON_ATELIER = 'moi';
const KEY = 'ov-createurs';
const EMPTY: State = {
  likes: [], follows: [], saved: [], mine: [], decisions: {}, featured: {}, hidden: [], stats: {},
  profil: { ville: 'Libreville', quartier: '', bio: '', specialites: '' },
};

function read(): State {
  try {
    return { ...EMPTY, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<State>) };
  } catch {
    return EMPTY;
  }
}
let state = read();
const subs = new Set<() => void>();
function commit(next: Partial<State>) {
  state = { ...state, ...next };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* stockage plein ou indisponible */
  }
  subs.forEach((f) => f());
}
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useCreateurs = () => useSyncExternalStore(subscribe, () => state);

/* ———————————————————— Données ———————————————————— */

const EX_ATELIERS = DATA.ateliers as AtelierPub[];
const EX_CREATIONS = (DATA.creations as Creation[]).map((c) => ({ ...c, exemple: true, statut: 'publiee' as Statut }));

/** L'atelier de ce téléphone, tel qu'il apparaît dans le fil. */
export function monAtelier(s: State = state): AtelierPub {
  const p = loadProfil();
  return {
    id: MON_ATELIER,
    nom: p.nom || 'Mon atelier',
    tel: p.tel,
    ville: s.profil.ville,
    quartier: s.profil.quartier,
    bio: s.profil.bio,
    avatar: s.profil.avatar,
    verifie: false,
    specialites: s.profil.specialites.split(',').map((x) => x.trim()).filter(Boolean),
  };
}

export function ateliers(s: State = state): AtelierPub[] {
  return s.mine.length ? [...EX_ATELIERS, monAtelier(s)] : EX_ATELIERS;
}
export const atelierById = (id: string, s: State = state) => ateliers(s).find((a) => a.id === id);

/** Statut effectif d'une création (décision de l'admin, sinon celui du dépôt). */
export const statutOf = (c: Creation, s: State = state): Statut => s.decisions[c.id]?.statut ?? c.statut ?? 'attente';
export const motifOf = (c: Creation, s: State = state) => s.decisions[c.id]?.motif ?? c.motif;
export const isFeatured = (c: Creation, s: State = state) => s.featured[c.id] ?? !!c.aLaUne;

/** Toutes les créations connues (exemples + dépôts de ce téléphone), du plus récent au plus ancien. */
export function toutes(s: State = state): Creation[] {
  return [...s.mine, ...EX_CREATIONS].sort((a, b) => b.date.localeCompare(a.date));
}
/** Créations visibles dans le fil : publiées et non retirées. */
export function publiees(s: State = state): Creation[] {
  return toutes(s).filter((c) => statutOf(c, s) === 'publiee' && !s.hidden.includes(c.id));
}
export const aValider = (s: State = state) => s.mine.filter((c) => statutOf(c, s) === 'attente');
/** Pour la bannière : d'abord les créations « À la une ». */
export function alaUne(s: State = state): Creation[] {
  const list = publiees(s);
  return [...list.filter((c) => isFeatured(c, s)), ...list.filter((c) => !isFeatured(c, s))];
}

/* ———————————————————— Interactions ———————————————————— */

// Compteurs de départ des EXEMPLES (stables d'une visite à l'autre), pour que le fil ne paraisse pas vide.
function seed(id: string, min: number, max: number) {
  let h = 2166136261;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return min + (Math.abs(h) % (max - min));
}
const ZERO: Stats = { vues: 0, likes: 0, demandes: 0, contacts: 0 };
export const statsOf = (id: string, s: State = state): Stats => s.stats[id] ?? ZERO;

export function likeCount(c: Creation, s: State = state) {
  return (c.exemple ? seed(c.id, 24, 320) : 0) + (s.likes.includes(c.id) ? 1 : 0);
}
export function followerCount(a: AtelierPub, s: State = state) {
  return (a.exemple ? seed(a.id, 120, 2400) : 0) + (s.follows.includes(a.id) ? 1 : 0);
}

function bump(id: string, k: keyof Stats, by = 1) {
  const cur = statsOf(id);
  commit({ stats: { ...state.stats, [id]: { ...cur, [k]: Math.max(0, cur[k] + by) } } });
}
const toggleIn = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

export function toggleLike(id: string, force?: boolean) {
  const has = state.likes.includes(id);
  if (force === true && has) return;
  commit({ likes: toggleIn(state.likes, id) });
  bump(id, 'likes', has ? -1 : 1);
}
export const toggleFollow = (atelierId: string) => commit({ follows: toggleIn(state.follows, atelierId) });
export const toggleSave = (id: string) => commit({ saved: toggleIn(state.saved, id) });

// Une vue par création et par visite
const seen = new Set<string>();
export function countView(id: string) {
  if (seen.has(id)) return;
  seen.add(id);
  bump(id, 'vues');
}
export const countDemande = (id: string) => bump(id, 'demandes');
export const countContact = (id: string) => bump(id, 'contacts');

/* ———————————————————— Espace atelier ———————————————————— */

export const saveMonProfil = (p: MonProfil) => commit({ profil: p });

export function deposer(c: Omit<Creation, 'id' | 'atelier' | 'date' | 'statut'>) {
  const id = `moi-${Date.now().toString(36)}`;
  const today = new Date().toISOString().slice(0, 10);
  commit({ mine: [{ ...c, id, atelier: MON_ATELIER, date: today, statut: 'attente' }, ...state.mine] });
  return id;
}
export async function supprimer(id: string) {
  const c = state.mine.find((x) => x.id === id);
  const { [id]: _d, ...decisions } = state.decisions;
  void _d;
  commit({ mine: state.mine.filter((x) => x.id !== id), decisions, likes: state.likes.filter((x) => x !== id), saved: state.saved.filter((x) => x !== id) });
  if (c) await Promise.all(c.media.flatMap((m) => [m.src, m.poster]).filter((k): k is string => !!k?.startsWith(IDB)).map(delMedia));
}

/* ———————————————————— Admin ———————————————————— */

export const decider = (id: string, statut: Statut, motif?: string) =>
  commit({ decisions: { ...state.decisions, [id]: { statut, motif } } });
export const setFeatured = (id: string, on: boolean) => commit({ featured: { ...state.featured, [id]: on } });
export const setHidden = (id: string, on: boolean) =>
  commit({ hidden: on ? [...new Set([...state.hidden, id])] : state.hidden.filter((x) => x !== id) });

/** Statistiques par atelier (base d'une future mise en avant payante). */
export function statsParAtelier(s: State = state) {
  return ateliers(s).map((a) => {
    const list = toutes(s).filter((c) => c.atelier === a.id);
    const pub = list.filter((c) => statutOf(c, s) === 'publiee');
    const sum = pub.reduce<Stats>((acc, c) => {
      const st = statsOf(c.id, s);
      return { vues: acc.vues + st.vues, likes: acc.likes + likeCount(c, s), demandes: acc.demandes + st.demandes, contacts: acc.contacts + st.contacts };
    }, { ...ZERO });
    return { atelier: a, creations: pub.length, attente: list.length - pub.length, abonnes: followerCount(a, s), ...sum };
  });
}

/* ———————————————————— Médias (IndexedDB) ———————————————————— */

export const IDB = 'idb:';
const DB = 'ov-createurs';
const STORE = 'media';
function db(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise((res, rej) => {
    const r = run(d.transaction(STORE, mode).objectStore(STORE));
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
export async function putMedia(blob: Blob): Promise<string> {
  const key = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  await tx('readwrite', (s) => s.put(blob, key));
  return IDB + key;
}
const getMedia = (src: string) => tx<Blob | undefined>('readonly', (s) => s.get(src.slice(IDB.length)));
const delMedia = (src: string) => tx('readwrite', (s) => s.delete(src.slice(IDB.length))).catch(() => undefined);

/** URL affichable d'un média : fichier publié (chemin relatif) ou blob rangé sur ce téléphone. */
export function useMediaUrl(src?: string): string | undefined {
  const local = !!src?.startsWith(IDB);
  const [blobUrl, setBlobUrl] = useState<{ src: string; url: string }>();
  useEffect(() => {
    if (!src || !local) return;
    let url = '';
    let live = true;
    getMedia(src).then((b) => {
      if (!b || !live) return;
      url = URL.createObjectURL(b);
      setBlobUrl({ src, url });
    }).catch(() => undefined);
    return () => { live = false; if (url) URL.revokeObjectURL(url); };
  }, [src, local]);
  if (!src) return undefined;
  if (!local) return /^(https?:|data:|blob:)/.test(src) ? src : import.meta.env.BASE_URL + src;
  return blobUrl?.src === src ? blobUrl.url : undefined;
}

/** Photo réduite à 1080 px de large (WebP), pour ne pas remplir le téléphone. */
export async function compressImage(file: File, max = 1080): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('toBlob'))), 'image/webp', 0.85));
}

export const VIDEO_MAX_S = 30;
export const VIDEO_MAX_MB = 20;
/** Durée d'une vidéo et image d'aperçu (prise à 1 s). */
export function probeVideo(file: File): Promise<{ duration: number; poster: Blob | null }> {
  return new Promise((res, rej) => {
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    const url = URL.createObjectURL(file);
    const done = (r: { duration: number; poster: Blob | null }) => { URL.revokeObjectURL(url); res(r); };
    v.onerror = () => { URL.revokeObjectURL(url); rej(new Error('video')); };
    v.onloadedmetadata = () => { v.currentTime = Math.min(1, (v.duration || 1) / 2); };
    v.onseeked = () => {
      const c = document.createElement('canvas');
      const k = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
      c.width = Math.round(v.videoWidth * k) || 1;
      c.height = Math.round(v.videoHeight * k) || 1;
      try {
        c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height);
        c.toBlob((b) => done({ duration: v.duration, poster: b }), 'image/webp', 0.8);
      } catch {
        done({ duration: v.duration, poster: null });
      }
    };
    v.src = url;
  });
}

/** Lien public d'une création (partage). */
export const creationLink = (id: string) => `${location.origin}${location.pathname}#fil/p/${id}`;
