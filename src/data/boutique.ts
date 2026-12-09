import { waDigits } from '../lib/lien';
/**
 * Informations publiques de la boutique (commande WhatsApp, livraison, pages d'information).
 * À modifier dans `src/data/boutique.json` — directement sur GitHub (icône crayon) : le site
 * se met à jour tout seul au prochain déploiement.
 *
 * whatsapp : numéro au format international, chiffres seulement (ex. 22507000000 pour +225 07 00 00 00 00).
 */
import data from './boutique.json';

export interface Zone {
  zone: string;
  frais: number;
  delai: string;
  /** Point relais (kiosque, boutique partenaire) : le client y retire et essaie son colis, sans adresse à donner. */
  relais?: boolean;
  /** Repère du point relais (ex. « Kiosque Mobile Money, carrefour … »). */
  lieu?: string;
  horaires?: string;
}

export interface PromoCode {
  code: string;
  /** « pourcent » : remise en % du sous-total ; « montant » : remise fixe en FCFA. */
  type: 'pourcent' | 'montant';
  valeur: number;
  /** Sous-total minimum pour utiliser le code (FCFA). */
  minimum: number;
  description: string;
  /** Dernier jour de validité (AAAA-MM-JJ, inclus) ; sans date, le code n'expire pas. */
  expire?: string;
}

export interface Boutique {
  nom: string;
  whatsapp: string;
  telephone: string;
  email: string;
  ville: string;
  adresse: string;
  horaires: string;
  /** Vraie vidéo de prise de mesures tournée par la boutique (lien YouTube, Facebook ou MP4). Vide = seul le guide animé. */
  videoMesures?: string;
  /** Pages de la boutique sur les réseaux (liens complets). Vide = pas d'icône affichée. */
  reseaux?: { facebook?: string; instagram?: string; tiktok?: string; linkedin?: string };
  livraison: Zone[];
  livraisonGratuiteDes: number;
  paiements: string[];
  retours: string;
  /** Codes promo (visibles dans le code du site : réservez-les aux offres publiques). */
  codesPromo: PromoCode[];
  /** Prix indicatifs de la façon seule (le client apporte son tissu), par modèle du calculateur. */
  facon?: Partial<Record<string, number>>;
  /** Parrainage : remise de la filleule sur sa 1re commande, récompense de la marraine (FCFA), achat minimum. */
  parrainage?: { filleul: number; parrain: number; minimum: number };
  /**
   * Points fidélité : `fcfaParPoint` FCFA dépensés = 1 point ; 1 point vaut `valeurPoint` FCFA de remise,
   * utilisable dès `minimum` points et jusqu'à `plafond` % du panier. Points disponibles `delaiJours`
   * jours après la commande (délai de retour). Bonus pour un avis et pour un carnet de mesures complet.
   */
  fidelite?: { actif: boolean; fcfaParPoint: number; valeurPoint: number; minimum: number; plafond: number; delaiJours: number; bonusAvis: number; bonusCarnet: number };
  /** Essayer avant de payer : seule la course est payée d'avance (Mobile Money), les articles après essayage. */
  essayageLivraison?: boolean;
  /** Moyens de paiement proposés aux clients qui commandent depuis l'étranger pour un proche au pays. */
  paiementsDiaspora?: string[];
  /**
   * Paiement en 3 fois sans frais : 1er tiers à la commande (article réservé), 2e tiers `intervalle` jours plus tard
   * (l'article part en livraison), dernier tiers remis au livreur. L'article ne quitte jamais la boutique impayé.
   */
  paiement3fois?: { actif: boolean; minimum: number; intervalle: number };
  /** E-mail qui reçoit les avis sur l'application quand il n'y a pas de WhatsApp (sinon l'e-mail de la boutique). */
  avisEmail?: string;
}

/** Réglages publiés (fichier du site), avant toute retouche locale. */
export const PUBLISHED = data as Boutique;

/**
 * Retouches faites dans l'espace admin (Réglages), gardées sur l'appareil : elles s'appliquent
 * tout de suite dans ce navigateur (aperçu) ; pour les clients, il faut publier le fichier boutique.json.
 */
export const LOCAL_KEY = 'ov-boutique-reglages';
const readLocal = (): Partial<Boutique> | null => {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    return raw ? (JSON.parse(raw) as Partial<Boutique>) : null;
  } catch {
    return null;
  }
};

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
export const BOUTIQUE: Boutique = { ...clone(PUBLISHED), ...(readLocal() ?? {}) };
const digits = (s: string) => waDigits(s ?? '');
export let whatsappNumber = digits(BOUTIQUE.whatsapp);

/** Vrai si des réglages locaux (non publiés) sont appliqués sur cet appareil. */
export const hasLocalSettings = () => readLocal() !== null;

/**
 * Applique de nouveaux réglages sans recharger la page. L'objet BOUTIQUE est modifié sur place
 * (les composants le relisent à l'affichage) ; le parrainage aussi, car il est gardé ailleurs par référence.
 */
export function applySettings(next: Boutique, persist = true) {
  const parrainage = BOUTIQUE.parrainage;
  Object.assign(BOUTIQUE, clone(next));
  if (parrainage && next.parrainage) BOUTIQUE.parrainage = Object.assign(parrainage, next.parrainage);
  whatsappNumber = digits(BOUTIQUE.whatsapp);
  try {
    if (persist) localStorage.setItem(LOCAL_KEY, JSON.stringify(next));
  } catch {
    /* stockage plein ou indisponible */
  }
}

/** Abandonne les retouches locales et revient aux réglages publiés. */
export function resetSettings() {
  try { localStorage.removeItem(LOCAL_KEY); } catch { /* ignore */ }
  applySettings(clone(PUBLISHED), false);
}

/** Contenu du fichier src/data/boutique.json à publier (même mise en forme que l'original). */
export const settingsFile = (b: Boutique) => `${JSON.stringify(b, null, 1)}\n`;

/** Erreurs bloquantes avant publication (clés de traduction et paramètres). */
export function checkSettings(b: Boutique): { key: string; n?: string }[] {
  const out: { key: string; n?: string }[] = [];
  const wa = digits(b.whatsapp);
  if (wa && (wa.length < 8 || wa.length > 15)) out.push({ key: 'set.err.whatsapp' });
  if (!b.nom.trim()) out.push({ key: 'set.err.name' });
  if (!b.livraison.length) out.push({ key: 'set.err.noZone' });
  const names = b.livraison.map((z) => z.zone.trim());
  names.forEach((n, i) => {
    if (!n) out.push({ key: 'set.err.zoneName', n: String(i + 1) });
    else if (names.indexOf(n) !== i) out.push({ key: 'set.err.zoneDup', n });
  });
  if (b.livraison.some((z) => !(z.frais >= 0))) out.push({ key: 'set.err.fee' });
  if (!b.paiements.length) out.push({ key: 'set.err.noPay' });
  const codes = b.codesPromo.map((c) => c.code.trim().toUpperCase());
  codes.forEach((c, i) => {
    if (!c) out.push({ key: 'set.err.codeEmpty', n: String(i + 1) });
    else if (codes.indexOf(c) !== i) out.push({ key: 'set.err.codeDup', n: c });
  });
  if (b.codesPromo.some((c) => c.type === 'pourcent' && (c.valeur <= 0 || c.valeur > 90))) out.push({ key: 'set.err.percent' });
  return out;
}

/** Logo d'un moyen de paiement (public/paiements/), reconnu à son nom dans boutique.json. */
export function paymentLogo(name: string): string | undefined {
  if (/airtel/i.test(name)) return 'paiements/airtel-money.svg';
  if (/mobi\s*cash/i.test(name)) return 'paiements/mobicash.svg';
  if (/esp[eè]ces|cash/i.test(name)) return 'paiements/especes.svg';
  return undefined;
}

/** Parité fixe du franc CFA (XAF) avec l'euro. */
export const XAF_PER_EUR = 655.957;
export const toEuro = (fcfa: number) => Math.round((fcfa / XAF_PER_EUR) * 100) / 100;

/**
 * Dépôt de garantie « essayer avant de payer » : le prix de la course de la zone,
 * payé d'avance ; déduit du total si la livraison est offerte. 0 pour un retrait en boutique.
 */
export const deposit = (zone: Zone | undefined) => (zone && zone.frais > 0 ? zone.frais : 0);

/** Paiement en 3 fois proposé pour ce montant ? */
export const canSplit = (total: number, cfg = BOUTIQUE.paiement3fois) => !!cfg?.actif && total >= (cfg.minimum || 0) && total >= 3000;

/** Trois échéances arrondies à 500 FCFA ; la dernière absorbe l'arrondi (la somme est toujours exacte). */
export function installments(total: number): [number, number, number] {
  const part = Math.ceil(total / 3 / 500) * 500;
  const first = Math.min(part, total);
  const second = Math.min(part, total - first);
  return [first, second, total - first - second];
}

/** Dates des échéances : aujourd'hui, + intervalle jours, puis à la livraison (≈ intervalle + 2 jours). */
export function installmentDates(from: Date, intervalle: number): [Date, Date, Date] {
  const add = (d: number) => new Date(from.getFullYear(), from.getMonth(), from.getDate() + d);
  return [add(0), add(intervalle), add(intervalle + 2)];
}

/** Frais de livraison d'une zone (gratuits au-delà du seuil, sauf retrait). */
export function deliveryFee(zone: Zone | undefined, subtotal: number, freeFrom = BOUTIQUE.livraisonGratuiteDes): number {
  if (!zone) return 0;
  return freeFrom > 0 && subtotal >= freeFrom ? 0 : zone.frais;
}

export type PromoResult = { ok: true; code: PromoCode; discount: number } | { ok: false; reason: 'unknown' | 'minimum' | 'expired'; minimum?: number };

/** Vérifie un code promo et calcule la remise sur le sous-total. */
export function applyPromo(input: string, subtotal: number, now = new Date(), codes = BOUTIQUE.codesPromo): PromoResult {
  const code = codes?.find((c) => c.code.toUpperCase() === input.trim().toUpperCase());
  if (!code) return { ok: false, reason: 'unknown' };
  if (code.expire && now > new Date(`${code.expire}T23:59:59`)) return { ok: false, reason: 'expired' };
  if (subtotal < code.minimum) return { ok: false, reason: 'minimum', minimum: code.minimum };
  const discount = code.type === 'pourcent' ? Math.round((subtotal * code.valeur) / 100 / 100) * 100 : Math.min(code.valeur, subtotal);
  return { ok: true, code, discount };
}

// ------------------------------------------------------------------ historique des commandes (sur l'appareil)
export interface PastOrder {
  ref: string;
  date: number;
  total: number;
  /** Date de l'événement pour laquelle la commande doit être prête (AAAA-MM-JJ). */
  forDate?: string;
  payment?: string;
  lines: { key: string; qty: number; size?: string; name: string }[];
  message: string;
}
const ORDERS = 'ov-commandes';
export function pastOrders(): PastOrder[] {
  try {
    return JSON.parse(localStorage.getItem(ORDERS) ?? '[]') as PastOrder[];
  } catch {
    return [];
  }
}
export function saveOrder(o: PastOrder) {
  try {
    localStorage.setItem(ORDERS, JSON.stringify([o, ...pastOrders().filter((x) => x.ref !== o.ref)].slice(0, 30)));
  } catch {
    /* ignore */
  }
}

/**
 * Délai maximum d'une zone, en jours, lu dans son texte (« 24 h », « 24 à 48 h », « 2 à 5 jours »,
 * « Dès confirmation »). Sert au filtre « Prêt pour le… ».
 */
export function delayDays(delai: string): number {
  const nums = (delai.match(/\d+/g) ?? []).map(Number);
  if (!nums.length) return 0;
  const max = Math.max(...nums);
  return /h\b|heure/i.test(delai) ? Math.ceil(max / 24) : max;
}

/** Zones de livraison qui arrivent à temps pour une date (jours entiers à partir d'aujourd'hui). */
export function zonesInTime(date: string, now = new Date(), zones = BOUTIQUE.livraison): Zone[] {
  const target = new Date(`${date}T23:59:59`);
  const days = Math.floor((target.getTime() - now.getTime()) / 86_400_000);
  return zones.filter((z) => delayDays(z.delai) <= days);
}
