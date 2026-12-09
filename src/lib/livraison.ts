/**
 * Suivi de livraison d'une commande de la boutique, sans serveur.
 * La boutique crée la fiche à partir du message WhatsApp de commande (Admin › Livraisons), la fait avancer
 * et envoie à chaque étape un lien « #suivi/… » qui porte l'état dans le lien lui-même.
 * La cliente ouvre le lien : elle voit les étapes, le livreur et peut partager sa position.
 * Pas de position du livreur en temps réel : il faudrait un serveur et une application livreur.
 */
import { useSyncExternalStore } from 'react';
import { loadJson, saveJson, shortId } from './lien';

export const ETAPES_LIV = ['confirmee', 'preparee', 'en_route', 'livree'] as const;
/** « nouvelle » : commande enregistrée sur le serveur, pas encore confirmée par la boutique. */
export type EtapeLiv = (typeof ETAPES_LIV)[number] | 'nouvelle' | 'annulee';

export interface Livraison {
  k: 'liv';
  id: string;
  ref: string;
  cl: { nom: string; tel: string };
  articles: string[];
  zone?: string;
  adresse?: string;
  /** Créneau annoncé (texte libre : « jeudi 14 h – 16 h »). */
  creneau?: string;
  livreur?: { nom: string; tel: string };
  /** Retrait en boutique / point relais plutôt que livraison. */
  retrait?: boolean;
  etape: EtapeLiv;
  hist: [EtapeLiv, string][];
  boutique: { nom: string; tel: string };
  maj: string;
}

const now = () => new Date().toISOString();

/** Lit un message de commande WhatsApp (envoyé depuis le panier) : référence, client, articles, zone, adresse. */
export function parseOrder(msg: string) {
  const line = (re: RegExp) => msg.match(re)?.[1]?.trim() ?? '';
  return {
    ref: msg.match(/TIS-\d{6}-[A-Z0-9]{6}/)?.[0] ?? '',
    nom: line(/^(?:Nom|Name)\s*:\s*(.+)$/m),
    tel: line(/^(?:Téléphone|Phone)\s*:\s*(.+)$/m),
    adresse: line(/^(?:Adresse \/ quartier|Address \/ area)\s*:\s*(.+)$/m),
    zone: line(/^(?:Livraison|Delivery)\s*\(([^)]+)\)/m),
    articles: msg.split('\n').filter((l) => l.trim().startsWith('•')).map((l) => l.replace(/^\s*•\s*/, '').replace(/\s+—\s+[^—]*$/, '').trim()),
  };
}

export function nouvelleLivraison(p: Partial<Livraison> & { boutique: Livraison['boutique'] }): Livraison {
  return {
    k: 'liv', id: shortId(), ref: '', cl: { nom: '', tel: '' }, articles: [], etape: 'confirmee',
    hist: [['confirmee', now()]], maj: now(), ...p,
  };
}

export const rangLiv = (e: EtapeLiv) => ETAPES_LIV.indexOf(e as (typeof ETAPES_LIV)[number]);
export function suivanteLiv(l: Livraison): EtapeLiv | null {
  if (l.etape === 'annulee') return null;
  return ETAPES_LIV[rangLiv(l.etape) + 1] ?? null;
}
export function avancerLiv(l: Livraison, etape: EtapeLiv): Livraison {
  return { ...l, etape, hist: [...l.hist, [etape, now()]], maj: now() };
}

// ---------- côté boutique : fiches gardées sur le téléphone de l'admin ----------
const KEY = 'ov-livraisons';
let cache: Livraison[] | null = null;
const subs = new Set<() => void>();
const read = () => (cache ??= loadJson<Livraison[]>(KEY, []));
export function saveLivraisons(list: Livraison[]) {
  cache = list;
  saveJson(KEY, list);
  subs.forEach((f) => f());
}
export const useLivraisons = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, read, read);
export function upsertLivraison(l: Livraison) {
  saveLivraisons([l, ...read().filter((x) => x.id !== l.id)]);
}
export const removeLivraison = (id: string) => saveLivraisons(read().filter((x) => x.id !== id));

// ---------- côté cliente : dernier état connu de ses commandes (ouvert depuis un lien) ----------
const STATUTS = 'ov-statut-commandes';
export interface StatutCommande { etape: EtapeLiv; lien: string; maj: string }
export const statutsCommandes = () => loadJson<Record<string, StatutCommande>>(STATUTS, {});
export function noterStatut(ref: string, s: StatutCommande) {
  const all = statutsCommandes();
  if (all[ref] && all[ref].maj > s.maj) return; // un lien plus ancien n'écrase pas un état plus récent
  saveJson(STATUTS, { ...all, [ref]: s });
}
