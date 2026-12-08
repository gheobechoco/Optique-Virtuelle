/**
 * Avis sur l'application : note, type, message libre et votes pour les prochaines idées.
 * Sans serveur, l'avis est ENVOYÉ à la boutique (WhatsApp, sinon e-mail, sinon texte à copier).
 * Seul un contexte technique anonyme est joint (page, taille d'écran, langue) : jamais le nom ni le numéro.
 */
import { BOUTIQUE, whatsappNumber } from '../data/boutique';

export const OPEN_AVIS = 'ov-open-avis';
export const openAvis = (topic?: AvisType) => window.dispatchEvent(new CustomEvent(OPEN_AVIS, { detail: topic }));

export type AvisType = 'idee' | 'bug' | 'cabine' | 'commande' | 'autre';
export const AVIS_TYPES: AvisType[] = ['idee', 'bug', 'cabine', 'commande', 'autre'];

/** Idées soumises au vote (clés de traduction idea.<id>). */
export const IDEAS = ['enfants', 'suivi', 'avisArticles', 'fidelite', 'mesuresVideo', 'atelierProche'] as const;
export type Idea = (typeof IDEAS)[number];

const KEY = 'ov-avis';
interface Stored { sent: { at: number; note: number; type: AvisType }[]; votes: Idea[]; askedOrder?: boolean }
export function stored(): Stored {
  try {
    return { sent: [], votes: [], ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { sent: [], votes: [] };
  }
}
function save(s: Stored) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* stockage indisponible */ }
}
export function remember(note: number, type: AvisType, votes: Idea[]) {
  const s = stored();
  save({ ...s, sent: [...s.sent, { at: Date.now(), note, type }].slice(-20), votes: [...new Set([...s.votes, ...votes])] });
}
/** La question « Comment s'est passée votre commande ? » n'est posée qu'une fois par appareil. */
export const orderAsked = () => !!stored().askedOrder;
export const markOrderAsked = () => save({ ...stored(), askedOrder: true });

/** Contexte technique anonyme joint à l'avis. */
export function context(): string {
  const w = window.innerWidth;
  const device = w < 600 ? 'mobile' : w < 1000 ? 'tablette' : 'ordinateur';
  const page = location.hash.replace(/^#\/?/, '').split('/')[0] || 'defile';
  const app = window.matchMedia?.('(display-mode: standalone)').matches ? 'app installée' : 'navigateur';
  return `${page} · ${device} ${w}px · ${app} · ${document.documentElement.lang || 'fr'}`;
}

/** Où envoyer : WhatsApp de la boutique, sinon l'e-mail des avis (ou de la boutique), sinon rien (texte à copier). */
export function destination(): { kind: 'whatsapp' | 'email' | 'copy'; href: (text: string, subject: string) => string } {
  if (whatsappNumber) return { kind: 'whatsapp', href: (text) => `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(text)}` };
  const mail = BOUTIQUE.avisEmail || BOUTIQUE.email;
  if (mail) return { kind: 'email', href: (text, subject) => `mailto:${mail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}` };
  return { kind: 'copy', href: () => '' };
}
