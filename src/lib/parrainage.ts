/**
 * Parrainage sans serveur : chaque cliente a un code personnel et un lien.
 * La personne qui arrive par ce lien a une remise sur sa 1re commande ; le code part dans le message
 * WhatsApp de la commande, la boutique voit qui a parrainé et envoie la récompense à la marraine.
 */
import { BOUTIQUE, pastOrders } from '../data/boutique';
import { sourcedLink } from './affiche';

const MINE = 'ov-parrain-code';
const BY = 'ov-parraine-par';
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sans 0/O ni 1/I : facile à dicter

export const PARRAINAGE = BOUTIQUE.parrainage;

/** Mon code (créé à la première demande, gardé sur l'appareil). */
export function myCode(): string {
  try {
    let c = localStorage.getItem(MINE);
    if (!c) {
      c = 'TIS-' + Array.from(crypto.getRandomValues(new Uint8Array(5)), (n) => ALPHA[n % ALPHA.length]).join('');
      localStorage.setItem(MINE, c);
    }
    return c;
  } catch {
    return 'TIS-?????';
  }
}

export const referralLink = (code: string) => sourcedLink('shop', 'parrain', `&p=${encodeURIComponent(code)}`);

/** Code de la marraine, si la cliente est arrivée par un lien de parrainage et n'a jamais commandé. */
export function sponsor(): string | null {
  try {
    const c = localStorage.getItem(BY);
    return c && pastOrders().length === 0 ? c : null;
  } catch {
    return null;
  }
}

/** Remise de bienvenue de la filleule (0 si non applicable). */
export function sponsorDiscount(subtotal: number): number {
  if (!PARRAINAGE || !sponsor() || subtotal < PARRAINAGE.minimum) return 0;
  return Math.min(PARRAINAGE.filleul, subtotal);
}
