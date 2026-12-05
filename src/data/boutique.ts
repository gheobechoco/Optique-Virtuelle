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
}

export interface Boutique {
  nom: string;
  whatsapp: string;
  telephone: string;
  email: string;
  ville: string;
  adresse: string;
  horaires: string;
  livraison: Zone[];
  livraisonGratuiteDes: number;
  paiements: string[];
  retours: string;
}

export const BOUTIQUE = data as Boutique;
export const whatsappNumber = BOUTIQUE.whatsapp.replace(/\D/g, '');

/** Frais de livraison d'une zone (gratuits au-delà du seuil, sauf retrait). */
export function deliveryFee(zone: Zone | undefined, subtotal: number): number {
  if (!zone) return 0;
  return BOUTIQUE.livraisonGratuiteDes > 0 && subtotal >= BOUTIQUE.livraisonGratuiteDes ? 0 : zone.frais;
}
