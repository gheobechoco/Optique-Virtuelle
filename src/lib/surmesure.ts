/**
 * Sur-mesure suivi, version sans serveur : le bon de commande de l'atelier, ses étapes et ses règles.
 * Mêmes règles que la base de données (db/migrations/005_ateliers.sql) :
 *  - rien ne commence tant que le client n'a pas validé le bon ;
 *  - photo du tissu obligatoire à la réception ;
 *  - pas de coupe tant que l'acompte n'est pas payé ;
 *  - étapes dans l'ordre ; modification avant la coupe = nouvelle validation ; après la coupe, bon figé.
 */
import type { MeasureKey } from './sizing';
import { loadJson, saveJson, shortId } from './lien';

export const ETAPES = ['envoyee', 'validee', 'tissu_recu', 'coupe', 'couture', 'essayage', 'prete', 'retiree'] as const;
export type Etape = (typeof ETAPES)[number] | 'annulee';

export interface Bon {
  k: 'bon';
  /** Numéro lisible (ex. 0142). */
  n: string;
  id: string;
  at: { nom: string; tel: string };
  cl: { nom: string; tel: string };
  /** Description du modèle (la photo est envoyée à part sur WhatsApp). */
  mod: string;
  tissu: { apporte: boolean; metres?: number; note?: string };
  mes: Partial<Record<MeasureKey, number>>;
  /** Lignes de prix [libellé, montant FCFA]. */
  lignes: [string, number][];
  acPct: number;
  essai?: string;
  prete?: string;
  etape: Etape;
  /** Historique [étape, date ISO]. */
  hist: [Etape, string][];
  /** Montant déjà payé (FCFA). */
  paye: number;
  photoTissu?: boolean;
  /** Dernière relance envoyée à la cliente (date ISO). */
  relance?: string;
  /** Version : augmente à chaque modification du bon (le client voit la dernière). */
  ver: number;
  maj: string;
}

export const total = (b: Pick<Bon, 'lignes'>) => b.lignes.reduce((s, [, m]) => s + (m || 0), 0);
export const acompte = (b: Pick<Bon, 'lignes' | 'acPct'>) => Math.round((total(b) * b.acPct) / 100 / 100) * 100;
export const reste = (b: Bon) => Math.max(0, total(b) - b.paye);
export const acomptePaye = (b: Bon) => b.paye >= acompte(b);
export const rang = (e: Etape) => ETAPES.indexOf(e as (typeof ETAPES)[number]);
/** Après la coupe, le modèle et les mesures ne peuvent plus changer. */
export const fige = (b: Bon) => rang(b.etape) >= rang('coupe');

export type Refus = 'pasValide' | 'photoTissu' | 'acompte' | 'fin' | 'annulee';

/** Étape suivante possible, ou la raison du refus. */
export function suivante(b: Bon): { ok: true; etape: Etape } | { ok: false; raison: Refus } {
  if (b.etape === 'annulee') return { ok: false, raison: 'annulee' };
  const i = rang(b.etape);
  if (i >= ETAPES.length - 1) return { ok: false, raison: 'fin' };
  const next = ETAPES[i + 1];
  if (next === 'validee') return { ok: false, raison: 'pasValide' }; // seule la cliente valide
  if (next === 'tissu_recu' && b.tissu.apporte && !b.photoTissu) return { ok: false, raison: 'photoTissu' };
  if (next === 'coupe' && !acomptePaye(b)) return { ok: false, raison: 'acompte' };
  return { ok: true, etape: next };
}

const now = () => new Date().toISOString();

export function avancer(b: Bon, etape: Etape): Bon {
  return { ...b, etape, hist: [...b.hist, [etape, now()]], maj: now() };
}

/** L'atelier enregistre la validation reçue de la cliente (message WhatsApp). */
export function marquerValide(b: Bon): Bon {
  return b.etape === 'envoyee' ? avancer(b, 'validee') : b;
}

/** Modifier le bon : interdit après la coupe ; avant, la cliente doit valider à nouveau. */
export function modifier(b: Bon, changes: Partial<Bon>): Bon | null {
  if (fige(b) || b.etape === 'annulee') return null;
  const needRevalidation = b.etape !== 'envoyee';
  const next: Bon = { ...b, ...changes, ver: b.ver + 1, maj: now() };
  return needRevalidation ? { ...next, etape: 'envoyee', hist: [...b.hist, ['envoyee', now()]] } : next;
}

export function nouveauBon(at: Bon['at'], numero: number): Bon {
  return {
    k: 'bon', n: String(numero).padStart(4, '0'), id: shortId(), at, cl: { nom: '', tel: '' }, mod: '',
    tissu: { apporte: true }, mes: {}, lignes: [['Main-d\'œuvre', 0]], acPct: 50, etape: 'envoyee',
    hist: [['envoyee', now()]], paye: 0, ver: 1, maj: now(),
  };
}

// ------------------------------------------------------------------ qui me doit quoi
/**
 * Pourquoi la cliente doit de l'argent :
 *  - « pret » : tenue prête (ou à l'essayage) qui attend d'être payée et retirée ;
 *  - « acompte » : bon validé mais acompte non versé, la coupe ne peut pas commencer ;
 *  - « solde » : tenue retirée sans être entièrement payée ;
 *  - « encours » : travail en cours, acompte versé, reste le solde (pas urgent).
 */
export type Motif = 'pret' | 'acompte' | 'solde' | 'encours';
export interface Dette { bon: Bon; motif: Motif; montant: number; jours: number; depuis: string }

const ORDRE: Motif[] = ['pret', 'solde', 'acompte', 'encours'];
const JOUR = 86_400_000;

/** Date à laquelle le bon est entré dans son étape actuelle. */
export const depuisEtape = (b: Bon) => [...b.hist].reverse().find(([e]) => e === b.etape)?.[1] ?? b.maj;

export function motif(b: Bon): Motif | null {
  if (b.etape === 'annulee' || b.etape === 'envoyee' || reste(b) <= 0) return null;
  if (b.etape === 'retiree') return 'solde';
  if (b.etape === 'prete' || b.etape === 'essayage') return 'pret';
  if (!acomptePaye(b) && rang(b.etape) < rang('coupe')) return 'acompte';
  return 'encours';
}

/** Toutes les sommes dues, les plus urgentes d'abord (tenues prêtes qui attendent depuis longtemps). */
export function dettes(bons: Bon[], maintenant = Date.now()): Dette[] {
  const out: Dette[] = [];
  for (const b of bons) {
    const m = motif(b);
    if (!m) continue;
    const depuis = depuisEtape(b);
    const montant = m === 'acompte' ? acompte(b) - b.paye : reste(b);
    out.push({ bon: b, motif: m, montant, depuis, jours: Math.max(0, Math.floor((maintenant - Date.parse(depuis)) / JOUR)) });
  }
  return out.sort((a, b) => ORDRE.indexOf(a.motif) - ORDRE.indexOf(b.motif) || b.jours - a.jours || b.montant - a.montant);
}

/** Totaux affichés en tête : tout ce qu'on me doit, et la part « urgente » (prêt, solde, acompte). */
export function totauxDettes(d: Dette[]) {
  const tout = d.reduce((s, x) => s + reste(x.bon), 0);
  const urgent = d.filter((x) => x.motif !== 'encours').reduce((s, x) => s + x.montant, 0);
  return { tout, urgent, clientes: new Set(d.map((x) => x.bon.cl.tel || x.bon.cl.nom)).size };
}

/** Relancée récemment (moins de 3 jours) : on évite de harceler la cliente. */
export const relanceRecente = (b: Bon, maintenant = Date.now()) => !!b.relance && maintenant - Date.parse(b.relance) < 3 * JOUR;

// ------------------------------------------------------------------ stockage côté atelier
const BONS = 'ov-atelier-bons';
const PROFIL = 'ov-atelier-profil';
export const loadBons = () => loadJson<Bon[]>(BONS, []);
export const saveBons = (b: Bon[]) => saveJson(BONS, b);
export const loadProfil = () => loadJson<Bon['at']>(PROFIL, { nom: '', tel: '' });
export const saveProfil = (p: Bon['at']) => saveJson(PROFIL, p);

/** Mesures reçues par un « code mesures », en attente d'un nouveau bon (lues une seule fois). */
const PREFILL = 'ov-atelier-prefill';
export interface Prefill { nom: string; mes: Bon['mes'] }
export const putPrefill = (p: Prefill) => saveJson(PREFILL, p);
export function takePrefill(): Prefill | null {
  const p = loadJson<Prefill | null>(PREFILL, null);
  try {
    localStorage.removeItem(PREFILL);
  } catch {
    /* ignore */
  }
  return p && p.mes ? p : null;
}

// ------------------------------------------------------------------ cadeau (lien pour la personne qui reçoit)
export interface Cadeau {
  k: 'cadeau';
  ref: string;
  de: string;
  pour: string;
  msg?: string;
  articles: string[];
  date?: string;
  boutique: { nom: string; tel: string };
}

// ------------------------------------------------------------------ suivis gardés par le client
export interface SuiviGarde {
  id: string;
  titre: string;
  lien: string;
  maj: string;
}
const SUIVIS = 'ov-suivis';
export const loadSuivis = () => loadJson<SuiviGarde[]>(SUIVIS, []);
export function garderSuivi(s: SuiviGarde) {
  saveJson(SUIVIS, [s, ...loadSuivis().filter((x) => x.id !== s.id)].slice(0, 30));
}
export function oublierSuivi(id: string) {
  saveJson(SUIVIS, loadSuivis().filter((x) => x.id !== id));
}
