import type { Product } from '../data/wardrobe';

const n = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const OPEN = /(dos nu|bretelle|bustier|halter|strapless|epaules? (denudee|degagee)|debardeur|crop|tank|camisole|mini|short|decollete|cut out|decoupe|keyhole|sports bra|brassiere|cycliste)/;
const LONG = /(longue|long |maxi|cheville|boubou|kaftan|caftan|agbada|abaya|manches longues|long sleeve|pantalon|sarouel|trousers|pants|tailleur|costume|suit|pull|sweater|ensemble)/;

/**
 * Tenue « couvrante » (pudeur, religion, cérémonie) : déduite de la forme de l'article,
 * sauf si l'article le précise lui-même (champ `couvrant`). Chaussures et accessoires : non concernés.
 */
export function isCovering(p: Pick<Product, 'category' | 'name' | 'description' | 'aiPrompt'> & { couvrant?: boolean }): boolean | undefined {
  if (p.couvrant !== undefined) return p.couvrant;
  if (p.category === 'shoes' || p.category === 'accessory') return undefined;
  const s = n(`${p.name} ${p.description} ${p.aiPrompt}`);
  if (OPEN.test(s)) return false;
  return LONG.test(s);
}
