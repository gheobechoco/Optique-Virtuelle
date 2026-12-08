/**
 * « Mon armoire » : les vrais vêtements de la cliente, photographiés avec son téléphone.
 * - photos détourées sur l'appareil (aucun serveur), rangées dans IndexedDB ;
 * - fiches (catégorie, couleur, occasions, prix, jours portés) dans localStorage ;
 * - idées de tenues avec ses pièces (couleurs qui s'accordent, météo, occasion) ;
 * - statistiques : pièces les plus portées, coût par port, pièces jamais portées.
 */
import { useSyncExternalStore } from 'react';
import type { Occasion } from './style';

export type ArmCat = 'haut' | 'bas' | 'robe' | 'ensemble' | 'veste' | 'chaussures' | 'sac' | 'accessoire' | 'tissu';
export const ARM_CATS: ArmCat[] = ['haut', 'bas', 'robe', 'ensemble', 'veste', 'chaussures', 'sac', 'accessoire', 'tissu'];

export type ColorName = 'noir' | 'blanc' | 'gris' | 'beige' | 'marron' | 'rouge' | 'rose' | 'orange' | 'jaune' | 'vert' | 'bleu' | 'marine' | 'violet' | 'multicolore';

export interface ArmItem {
  id: string;
  cat: ArmCat;
  name: string;
  color: string;
  colorName: ColorName;
  occasions: Occasion[];
  price?: number;
  /** Jours où la pièce a été portée (AAAA-MM-JJ). */
  worn: string[];
  created: string;
}

export interface SavedLook {
  id: string;
  items: string[];
  /** Date prévue (calendrier), facultative. */
  date?: string;
  occasion?: Occasion;
  created: string;
}

/* ———————————————————— Stockage ———————————————————— */

const META = 'ov-armoire';
const LOOKS = 'ov-armoire-looks';
const DISLIKED = 'ov-armoire-nonmerci';

interface State { items: ArmItem[]; looks: SavedLook[]; disliked: string[] }

function readJson<T>(k: string, d: T): T {
  try {
    return (JSON.parse(localStorage.getItem(k) ?? 'null') as T) ?? d;
  } catch {
    return d;
  }
}
let state: State = { items: readJson<ArmItem[]>(META, []), looks: readJson<SavedLook[]>(LOOKS, []), disliked: readJson<string[]>(DISLIKED, []) };
const subs = new Set<() => void>();
function commit(next: Partial<State>) {
  state = { ...state, ...next };
  try {
    localStorage.setItem(META, JSON.stringify(state.items));
    localStorage.setItem(LOOKS, JSON.stringify(state.looks));
    localStorage.setItem(DISLIKED, JSON.stringify(state.disliked));
  } catch {
    /* stockage plein ou indisponible */
  }
  subs.forEach((f) => f());
}
export function useArmoire(): State {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
}
export const armoireItems = () => state.items;

/* Photos : IndexedDB (les images sont trop lourdes pour localStorage) */
const DB = 'ov-armoire';
const STORE = 'photos';
function db(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise((res, rej) => {
    const req = fn(d.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}
export const putPhoto = (id: string, blob: Blob) => tx('readwrite', (s) => s.put(blob, id));
export const getPhoto = (id: string) => tx<Blob | undefined>('readonly', (s) => s.get(id) as IDBRequest<Blob | undefined>);
const delPhoto = (id: string) => tx('readwrite', (s) => s.delete(id));

/** URL d'affichage des photos (créées une fois, gardées pour la session). */
const urls = new Map<string, Promise<string>>();
export function photoUrl(id: string): Promise<string> {
  let u = urls.get(id);
  if (!u) {
    u = getPhoto(id).then((b) => (b ? URL.createObjectURL(b) : ''));
    urls.set(id, u);
  }
  return u;
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export async function addItem(item: Omit<ArmItem, 'id' | 'worn' | 'created'>, photo: Blob): Promise<ArmItem> {
  const it: ArmItem = { ...item, id: newId(), worn: [], created: today() };
  await putPhoto(it.id, photo);
  commit({ items: [it, ...state.items] });
  return it;
}
export function updateItem(id: string, patch: Partial<ArmItem>) {
  commit({ items: state.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) });
}
export async function removeItem(id: string) {
  commit({ items: state.items.filter((i) => i.id !== id), looks: state.looks.filter((l) => !l.items.includes(id)) });
  urls.delete(id);
  try { await delPhoto(id); } catch { /* déjà absente */ }
}
/** « Je porte ce look aujourd'hui » : chaque pièce compte un port (une fois par jour). */
export function wearToday(ids: string[]) {
  const d = today();
  commit({ items: state.items.map((i) => (ids.includes(i.id) && !i.worn.includes(d) ? { ...i, worn: [...i.worn, d] } : i)) });
}
export function saveLook(items: string[], date?: string, occasion?: Occasion): SavedLook {
  const l: SavedLook = { id: newId(), items, date, occasion, created: today() };
  commit({ looks: [l, ...state.looks] });
  return l;
}
export const removeLook = (id: string) => commit({ looks: state.looks.filter((l) => l.id !== id) });
export const lookKey = (ids: string[]) => [...ids].sort().join('+');
export const dislike = (ids: string[]) => commit({ disliked: [...state.disliked, lookKey(ids)].slice(-200) });

/* ———————————————————— Photo → pièce détourée ———————————————————— */

const loadImg = (src: string) => new Promise<HTMLImageElement>((res, rej) => {
  const i = new Image();
  i.onload = () => res(i);
  i.onerror = rej;
  i.src = src;
});

export interface Cutout { blob: Blob; url: string; color: string; colorName: ColorName; guess: ArmCat; removed: boolean }

/**
 * Détoure un vêtement posé sur un fond uni (lit, sol, mur) : remplissage depuis les bords de l'image
 * tant que la couleur reste proche du fond, adoucissement du contour, recadrage.
 * Si le fond est trop chargé, la photo est gardée telle quelle (recadrée).
 */
export async function cutout(file: Blob, keepBackground = false): Promise<Cutout> {
  const src = URL.createObjectURL(file);
  const img = await loadImg(src).finally(() => URL.revokeObjectURL(src));
  const max = 900;
  const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const W = Math.round(img.naturalWidth * s), H = Math.round(img.naturalHeight * s);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, W, H);
  const data = g.getImageData(0, 0, W, H);
  const px = data.data;
  const N = W * H;
  const bg = new Uint8Array(N); // 1 : fond

  if (!keepBackground) {
    // Couleur de référence : médiane des bords
    const border: number[][] = [];
    const push = (x: number, y: number) => { const o = (y * W + x) * 4; border.push([px[o], px[o + 1], px[o + 2]]); };
    for (let x = 0; x < W; x += 2) { push(x, 0); push(x, H - 1); }
    for (let y = 0; y < H; y += 2) { push(0, y); push(W - 1, y); }
    // Tolérance selon l'uniformité des bords (fond très uni : stricte ; fond texturé : plus large)
    const med = [0, 1, 2].map((k) => border.map((b) => b[k]).sort((a, b) => a - b)[border.length >> 1]);
    const devs = border.map((b) => Math.hypot(b[0] - med[0], b[1] - med[1], b[2] - med[2])).sort((a, b) => a - b);
    const tol = Math.min(60, Math.max(22, devs[Math.floor(devs.length * 0.8)] * 1.6 + 12));
    // Remplissage : un pixel est du fond s'il ressemble à son voisin déjà « fond » ET pas trop loin de la médiane
    const stack: number[] = [];
    const close = (o: number, r: number, gg: number, b: number, t: number) => Math.hypot(px[o] - r, px[o + 1] - gg, px[o + 2] - b) < t;
    const seed = (i: number) => { if (!bg[i]) { bg[i] = 1; stack.push(i); } };
    for (let x = 0; x < W; x++) { seed(x); seed((H - 1) * W + x); }
    for (let y = 0; y < H; y++) { seed(y * W); seed(y * W + W - 1); }
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % W, y = (i / W) | 0, o = i * 4;
      const nb = [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1];
      for (const j of nb) {
        if (j < 0 || bg[j]) continue;
        const oj = j * 4;
        if (close(oj, px[o], px[o + 1], px[o + 2], tol * 0.45) && close(oj, med[0], med[1], med[2], tol * 1.8)) { bg[j] = 1; stack.push(j); }
      }
    }
  }
  // Nettoyage : petits points isolés (grain du drap, poussière) rattachés au fond
  if (!keepBackground) for (let pass = 0; pass < 2; pass++) {
    const flip: number[] = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (bg[i]) continue;
      const n = bg[i - 1] + bg[i + 1] + bg[i - W] + bg[i + W] + bg[i - W - 1] + bg[i - W + 1] + bg[i + W - 1] + bg[i + W + 1];
      if (n >= 5) flip.push(i);
    }
    for (const i of flip) bg[i] = 1;
  }
  let fg = 0;
  for (let i = 0; i < N; i++) if (!bg[i]) fg++;
  const ratio = fg / N;
  const removed = !keepBackground && ratio > 0.06 && ratio < 0.94;
  if (!removed) bg.fill(0);

  // Alpha avec contour adouci (moyenne 3×3) et boîte englobante
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  const cols = new Uint32Array(W), rows = new Uint32Array(H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (removed) {
      let n = 0, f = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        n++;
        if (!bg[yy * W + xx]) f++;
      }
      px[i * 4 + 3] = Math.round((255 * f) / n);
    }
    if (!bg[i]) { cols[x]++; rows[y]++; }
  }
  // Boîte englobante : lignes et colonnes réellement occupées par la pièce (pas un point égaré)
  const minC = removed ? Math.max(1, H * 0.01) : 0, minR = removed ? Math.max(1, W * 0.01) : 0;
  for (let x = 0; x < W; x++) if (cols[x] > minC) { if (x < x0) x0 = x; x1 = x; }
  for (let y = 0; y < H; y++) if (rows[y] > minR) { if (y < y0) y0 = y; y1 = y; }
  if (x1 < x0 || y1 < y0) { x0 = 0; y0 = 0; x1 = W - 1; y1 = H - 1; }
  g.putImageData(data, 0, 0);
  const pad = 8;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W - 1, x1 + pad); y1 = Math.min(H - 1, y1 + pad);
  const cw = Math.max(1, x1 - x0 + 1), ch = Math.max(1, y1 - y0 + 1);
  const out = document.createElement('canvas');
  out.width = cw;
  out.height = ch;
  out.getContext('2d')!.drawImage(c, x0, y0, cw, ch, 0, 0, cw, ch);

  const { hex, name } = dominantColor(px, bg);
  // Pantalon ou robe ? Un pantalon a un vide entre les jambes en bas, au milieu
  let legGap = false;
  if (removed) {
    const cx = Math.round((x0 + x1) / 2);
    let empty = 0, n = 0;
    for (let y = Math.round(y1 - (y1 - y0) * 0.3); y <= y1; y++) for (let dx = -2; dx <= 2; dx++) { n++; if (bg[y * W + cx + dx]) empty++; }
    legGap = n > 0 && empty / n > 0.6;
  }
  const blob = await new Promise<Blob>((res, rej) => out.toBlob((b) => (b ? res(b) : rej(new Error('image'))), removed ? 'image/png' : 'image/jpeg', 0.88));
  return { blob, url: URL.createObjectURL(blob), color: hex, colorName: name, guess: guessCat(cw / ch, legGap), removed };
}

/** Forme de la pièce : jambes séparées → pantalon ; très haute → robe ; large et basse → chaussures ou sac ; sinon haut. */
function guessCat(ratio: number, legGap: boolean): ArmCat {
  if (legGap && ratio < 1) return 'bas';
  if (ratio < 0.62) return 'robe';
  if (ratio < 0.8) return 'bas';
  if (ratio > 1.6) return 'chaussures';
  return 'haut';
}

const NAMED: [ColorName, number, number, number][] = [
  ['noir', 25, 25, 28], ['blanc', 240, 240, 236], ['gris', 140, 140, 142], ['beige', 214, 196, 166], ['marron', 110, 70, 45],
  ['rouge', 190, 35, 40], ['rose', 230, 140, 170], ['orange', 235, 130, 40], ['jaune', 235, 205, 60], ['vert', 50, 140, 70],
  ['bleu', 60, 120, 200], ['marine', 30, 45, 85], ['violet', 120, 60, 150],
];
function nearestName(r: number, g: number, b: number): ColorName {
  let best: ColorName = 'gris', d = Infinity;
  for (const [n, R, G, B] of NAMED) {
    const dd = (r - R) ** 2 * 0.3 + (g - G) ** 2 * 0.59 + (b - B) ** 2 * 0.11;
    if (dd < d) { d = dd; best = n; }
  }
  return best;
}

/** Couleur dominante (cases de couleur) ; un wax ou un kente très coloré devient « multicolore ». */
function dominantColor(px: Uint8ClampedArray, bg: Uint8Array): { hex: string; name: ColorName } {
  const bins = new Map<number, [number, number, number, number]>();
  let total = 0;
  for (let i = 0; i < bg.length; i += 3) {
    if (bg[i]) continue;
    const o = i * 4, r = px[o], g = px[o + 1], b = px[o + 2];
    const k = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const e = bins.get(k) ?? [0, 0, 0, 0];
    e[0] += r; e[1] += g; e[2] += b; e[3]++;
    bins.set(k, e);
    total++;
  }
  const sorted = [...bins.values()].sort((a, b) => b[3] - a[3]);
  if (!sorted.length) return { hex: '#888888', name: 'gris' };
  const [r, g, b, n] = sorted[0];
  const R = Math.round(r / n), G = Math.round(g / n), B = Math.round(b / n);
  const hex = '#' + [R, G, B].map((v) => v.toString(16).padStart(2, '0')).join('');
  // Plusieurs couleurs vives bien représentées : imprimé
  const names = new Set(sorted.slice(0, 8).filter((e) => e[3] / total > 0.035).map((e) => nearestName(e[0] / e[3], e[1] / e[3], e[2] / e[3])));
  const vivid = [...names].filter((x) => !NEUTRALS.has(x)).length;
  return { hex, name: vivid >= 3 || (vivid >= 2 && names.size >= 4) ? 'multicolore' : nearestName(R, G, B) };
}

/* ———————————————————— Idées de tenues ———————————————————— */

const NEUTRALS = new Set<ColorName>(['noir', 'blanc', 'gris', 'beige', 'marron', 'marine']);
/** Couleurs vives qui vont bien ensemble (harmonies simples, faciles à expliquer). */
const PAIRS: [ColorName, ColorName][] = [
  ['bleu', 'jaune'], ['bleu', 'orange'], ['bleu', 'rose'], ['vert', 'rose'], ['vert', 'jaune'], ['violet', 'jaune'],
  ['rouge', 'rose'], ['orange', 'rose'], ['violet', 'rose'], ['vert', 'bleu'], ['rouge', 'bleu'],
];
export function colorScore(a: ColorName, b: ColorName): number {
  if (a === b) return NEUTRALS.has(a) ? 1.5 : 0.8; // ton sur ton
  if (NEUTRALS.has(a) || NEUTRALS.has(b)) return a === 'multicolore' || b === 'multicolore' ? 3 : 2;
  if (a === 'multicolore' || b === 'multicolore') return -2; // deux imprimés : chargé
  return PAIRS.some(([x, y]) => (x === a && y === b) || (x === b && y === a)) ? 2.2 : -1;
}

export type Need = 'leger' | 'normal' | 'couvrir';
/** Besoin de couvrir selon la température max (veste quand il fait frais). */
export const needFor = (tmax?: number): Need => (tmax === undefined ? 'normal' : tmax >= 30 ? 'leger' : tmax < 22 ? 'couvrir' : 'normal');

export interface Idea { items: ArmItem[]; score: number; key: string }

/** Combinaisons possibles (haut + bas, ou robe / ensemble) + chaussures, sac, veste selon le temps. */
export function ideas(items: ArmItem[], o: { occasion?: Occasion; need?: Need; disliked?: string[]; max?: number; seed?: number }): Idea[] {
  const fits = (i: ArmItem) => !o.occasion || !i.occasions.length || i.occasions.includes(o.occasion);
  const by = (c: ArmCat) => items.filter((i) => i.cat === c && fits(i));
  const bases: ArmItem[][] = [];
  for (const h of by('haut')) for (const b of by('bas')) bases.push([h, b]);
  for (const r of [...by('robe'), ...by('ensemble')]) bases.push([r]);
  const shoes = by('chaussures'), bags = by('sac'), jackets = by('veste');
  const rnd = mulberry(o.seed ?? 1);
  const out: Idea[] = [];
  for (const base of bases) {
    let score = base.length === 2 ? colorScore(base[0].colorName, base[1].colorName) : 2;
    const look = [...base];
    const pick = (list: ArmItem[]) => {
      let best: ArmItem | null = null, bs = -Infinity;
      for (const it of list) {
        const s = look.reduce((n, l) => n + colorScore(l.colorName, it.colorName), 0) / look.length + rnd() * 0.8;
        if (s > bs) { bs = s; best = it; }
      }
      return best && bs > 0 ? { it: best, s: bs } : null;
    };
    if (o.need === 'couvrir' || (o.need !== 'leger' && rnd() < 0.25)) {
      const j = pick(jackets);
      if (j) { look.push(j.it); score += j.s * 0.5; } else if (o.need === 'couvrir') score -= 1;
    }
    const sh = pick(shoes);
    if (sh) { look.push(sh.it); score += sh.s * 0.6; }
    const bg = pick(bags);
    if (bg) { look.push(bg.it); score += bg.s * 0.3; }
    // Pièces peu portées favorisées (on redécouvre sa garde-robe)
    score += look.reduce((n, i) => n + (i.worn.length === 0 ? 0.4 : 0), 0) + rnd() * 1.2;
    const key = lookKey(look.map((i) => i.id));
    if (o.disliked?.includes(key)) continue;
    out.push({ items: look, score, key });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, o.max ?? 8);
}

function mulberry(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ———————————————————— Statistiques ———————————————————— */

export const FORGOTTEN_DAYS = 60;

export function stats(items: ArmItem[]) {
  const worn = items.filter((i) => i.worn.length).sort((a, b) => b.worn.length - a.worn.length);
  const never = items.filter((i) => !i.worn.length && i.cat !== 'tissu');
  const value = items.reduce((n, i) => n + (i.price ?? 0), 0);
  const cpw = items.filter((i) => i.price && i.worn.length).map((i) => ({ item: i, cost: Math.round(i.price! / i.worn.length) })).sort((a, b) => a.cost - b.cost);
  // Pièces portées autrefois mais plus depuis FORGOTTEN_DAYS : à ressortir avant d'acheter.
  const limit = today(new Date(Date.now() - FORGOTTEN_DAYS * 86400000));
  const last = (i: ArmItem) => i.worn.reduce((m, d) => (d > m ? d : m), '');
  const forgotten = items.filter((i) => i.worn.length && i.cat !== 'tissu' && last(i) < limit)
    .map((item) => ({ item, last: last(item) })).sort((a, b) => a.last.localeCompare(b.last));
  return { top: worn.slice(0, 3), never, value, cpw, forgotten };
}
