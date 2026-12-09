/**
 * Avis sur les articles, sans serveur :
 * - les avis PUBLIÉS viennent de `src/data/avis-articles.json` (publié par la boutique, vide au départ : rien d'inventé) ;
 * - sur l'appareil (`ov-avis-articles`) : les avis écrits par la cliente, et côté admin les décisions
 *   (publier / refuser) et les avis reçus par WhatsApp ajoutés à la main.
 * Seule une cliente qui a commandé l'article (ou l'a dans sa garde-robe) peut donner son avis.
 */
import { useSyncExternalStore } from 'react';
import published from '../data/avis-articles.json';
import { pastOrders } from '../data/boutique';

export type Ressenti = 'petit' | 'juste' | 'grand';
export type Statut = 'attente' | 'publie' | 'refuse';
export interface AvisArticle {
  id: string;
  product: string;
  note: number;
  taille?: Ressenti;
  tailleCommandee?: string;
  texte: string;
  prenom: string;
  date: number;
  /** Article retrouvé dans une commande passée sur Tissoir. */
  verifie: boolean;
  statut: Statut;
  motif?: string;
  /** Écrit sur cet appareil par la cliente. */
  mien?: boolean;
}

const KEY = 'ov-avis-articles';
interface Local { list: AvisArticle[]; hidden: string[] }
let cache: Local | null = null;
const subs = new Set<() => void>();
function read(): Local {
  if (cache) return cache;
  try {
    cache = { list: [], hidden: [], ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } as Local;
  } catch {
    cache = { list: [], hidden: [] };
  }
  return cache;
}
function write(v: Local) {
  cache = v;
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* stockage indisponible */ }
  subs.forEach((f) => f());
}
const subscribe = (f: () => void) => { subs.add(f); return () => subs.delete(f); };
export const useAvisLocal = () => useSyncExternalStore(subscribe, read, read);

const PUB = (published as AvisArticle[]).map((a) => ({ ...a, statut: 'publie' as Statut }));

/** Tous les avis connus (publiés + locaux), le local l'emporte (décision admin). */
export function allAvis(local = read()): AvisArticle[] {
  const byId = new Map<string, AvisArticle>();
  for (const a of PUB) byId.set(a.id, a);
  for (const a of local.list) byId.set(a.id, a);
  return [...byId.values()].filter((a) => !local.hidden.includes(a.id)).sort((a, b) => b.date - a.date);
}

/** Avis visibles sur une fiche : publiés, plus ceux de la cliente (marqués « en attente »). */
export function visibleFor(product: string, local = read()): AvisArticle[] {
  return allAvis(local).filter((a) => a.product === product && (a.statut === 'publie' || (a.mien && a.statut === 'attente')));
}

/** Résumé : moyenne, nombre et ressenti de taille majoritaire (avis publiés seulement). */
export function summary(list: AvisArticle[]) {
  const pub = list.filter((a) => a.statut === 'publie');
  if (!pub.length) return null;
  const avg = pub.reduce((s, a) => s + a.note, 0) / pub.length;
  const count: Record<Ressenti, number> = { petit: 0, juste: 0, grand: 0 };
  for (const a of pub) if (a.taille) count[a.taille]++;
  const best = (Object.keys(count) as Ressenti[]).sort((a, b) => count[b] - count[a])[0];
  return { avg: Math.round(avg * 10) / 10, n: pub.length, taille: count[best] ? best : undefined };
}

/** La cliente peut-elle donner son avis ? `verifie` si l'article est dans une commande passée. */
export function canReview(product: string, owned: boolean): { ok: boolean; verifie: boolean } {
  const verifie = pastOrders().some((o) => o.lines.some((l) => l.key === product));
  return { ok: verifie || owned, verifie };
}
export const sizeOrdered = (product: string) =>
  pastOrders().flatMap((o) => o.lines).find((l) => l.key === product && l.size)?.size;

export const alreadyReviewed = (product: string, local = read()) => local.list.some((a) => a.mien && a.product === product);

const uid = () => `av-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function addAvis(a: Omit<AvisArticle, 'id' | 'date'>): AvisArticle {
  const full = { ...a, id: uid(), date: Date.now() };
  const l = read();
  write({ ...l, list: [full, ...l.list] });
  return full;
}

/** Décision de la boutique (publier, refuser avec un motif). */
export function decide(a: AvisArticle, statut: Statut, motif?: string) {
  const l = read();
  write({ ...l, list: [{ ...a, statut, motif }, ...l.list.filter((x) => x.id !== a.id)] });
}

/** Retirer un avis (publié ou local). */
export function removeAvis(id: string) {
  const l = read();
  write({ list: l.list.filter((x) => x.id !== id), hidden: PUB.some((p) => p.id === id) ? [...l.hidden, id] : l.hidden });
}

/** Contenu à publier dans `src/data/avis-articles.json`. */
export function exportPublished(): string {
  const pub = allAvis().filter((a) => a.statut === 'publie').map((a) => {
    const { mien, motif, ...rest } = a;
    void mien; void motif;
    return rest;
  });
  return JSON.stringify(pub, null, 1) + '\n';
}
