/**
 * Points fidélité, sans serveur : un petit carnet de mouvements gardé sur l'appareil.
 * - Une commande rapporte 1 point par tranche de `fcfaParPoint` FCFA, disponibles après le délai de retour.
 * - Un avis et un carnet de mesures complet rapportent un bonus (une seule fois chacun).
 * - Au panier, les points disponibles se changent en remise ; la ligne part dans le message WhatsApp et la
 *   boutique vérifie avant de confirmer (avec le serveur, le solde sera tenu par la boutique).
 */
import { useSyncExternalStore } from 'react';
import { BOUTIQUE } from '../data/boutique';

export type Raison = 'commande' | 'avis' | 'carnet' | 'utilise' | 'annule';
export interface Mouvement { id: string; date: number; points: number; raison: Raison; ref?: string; dispo: number }

const KEY = 'ov-fidelite';
const DAY = 86_400_000;
export const FID = () => BOUTIQUE.fidelite;
export const fidActive = () => !!BOUTIQUE.fidelite?.actif;

// ---------- calculs purs (testés) ----------

/** Points gagnés pour un montant payé (hors livraison). */
export function pointsFor(amount: number, fcfaParPoint: number): number {
  return fcfaParPoint > 0 ? Math.floor(Math.max(0, amount) / fcfaParPoint) : 0;
}

/** Solde disponible et points en attente à une date donnée. */
export function balance(list: Mouvement[], now = Date.now()) {
  let dispo = 0;
  let attente = 0;
  for (const m of list) {
    if (m.points < 0 || m.dispo <= now) dispo += m.points;
    else attente += m.points;
  }
  return { dispo: Math.max(0, dispo), attente };
}

/**
 * Points à utiliser sur un panier : le plus possible, sans dépasser le plafond (% du montant)
 * ni descendre sous le minimum. Renvoie 0 si le solde est sous le minimum.
 */
export function redeemable(solde: number, amount: number, cfg: { valeurPoint: number; minimum: number; plafond: number }): number {
  if (solde < cfg.minimum || cfg.valeurPoint <= 0 || amount <= 0) return 0;
  const maxByCap = Math.floor((amount * cfg.plafond) / 100 / cfg.valeurPoint);
  const pts = Math.min(solde, maxByCap);
  return pts >= cfg.minimum ? pts : 0;
}

// ---------- stockage ----------

let cache: Mouvement[] | null = null;
const subs = new Set<() => void>();
function read(): Mouvement[] {
  if (cache) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Mouvement[];
  } catch {
    cache = [];
  }
  return cache;
}
function write(list: Mouvement[]) {
  cache = list.slice(-200);
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* stockage indisponible */ }
  subs.forEach((f) => f());
}
const subscribe = (f: () => void) => { subs.add(f); return () => subs.delete(f); };
export const useFidelite = () => useSyncExternalStore(subscribe, read, read);
export const mouvements = read;

const uid = () => Math.random().toString(36).slice(2, 9);
function add(m: Omit<Mouvement, 'id' | 'date'> & { date?: number }) {
  write([...read(), { id: uid(), date: m.date ?? Date.now(), ...m }]);
}

/** Commande envoyée : points gagnés (en attente du délai de retour) et points utilisés. */
export function recordOrder(ref: string, paid: number, used: number) {
  const cfg = FID();
  if (!cfg?.actif || read().some((m) => m.ref === ref)) return;
  const now = Date.now();
  if (used > 0) add({ points: -used, raison: 'utilise', ref, dispo: now });
  const won = pointsFor(paid, cfg.fcfaParPoint);
  if (won > 0) add({ points: won, raison: 'commande', ref, dispo: now + cfg.delaiJours * DAY });
}

/** Bonus unique (avis sur un article donné, carnet complet). Renvoie les points accordés. */
export function bonus(raison: 'avis' | 'carnet', ref?: string): number {
  const cfg = FID();
  if (!cfg?.actif) return 0;
  const pts = raison === 'avis' ? cfg.bonusAvis : cfg.bonusCarnet;
  if (!pts || read().some((m) => m.raison === raison && m.ref === ref)) return 0;
  add({ points: pts, raison, ref, dispo: Date.now() });
  return pts;
}
