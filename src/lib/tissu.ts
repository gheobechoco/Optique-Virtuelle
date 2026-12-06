/**
 * « Le tissu en vrai » : ce qu'une photo ne montre pas (épaisseur, transparence, entretien),
 * saisi dans l'admin ou, à défaut, déduit de la matière et de l'imprimé de l'article.
 */
import type { Product } from '../data/wardrobe';
import type { TKey } from '../i18n';
import { fabricOf } from './style';

export interface FabricFacts {
  weight: 'leger' | 'moyen' | 'epais';
  sheer: 'opaque' | 'voile';
  care: TKey;
}

const text = (p: Product) => `${p.name} ${p.description} ${p.composition ?? ''} ${p.print ?? ''}`.toLowerCase();

export function factsOf(p: Product): FabricFacts | null {
  if (p.category === 'accessory') return null;
  const s = text(p);
  const f = fabricOf(p);
  const jersey = /jersey|t-shirt/.test(s);
  if (f === 'cuir') return { weight: 'epais', sheer: 'opaque', care: 'tissu.care.cuir' };
  if (/kente/.test(s)) return { weight: jersey ? 'leger' : 'epais', sheer: 'opaque', care: jersey ? 'tissu.care.imprime' : 'tissu.care.kente' };
  if (/bogolan/.test(s)) return { weight: jersey ? 'leger' : 'moyen', sheer: 'opaque', care: jersey ? 'tissu.care.imprime' : 'tissu.care.bogolan' };
  if (/adire|indigo/.test(s)) return { weight: 'moyen', sheer: 'opaque', care: 'tissu.care.indigo' };
  if (/wax|batik|chevrons|médaillons/.test(s)) return { weight: 'moyen', sheer: 'opaque', care: 'tissu.care.wax' };
  if (f === 'laine') return { weight: 'epais', sheer: 'opaque', care: 'tissu.care.laine' };
  if (f === 'soie') return { weight: 'leger', sheer: 'voile', care: 'tissu.care.soie' };
  if (/t-shirt|jersey|blanc/.test(s)) return { weight: 'leger', sheer: /blanc/.test(s) ? 'voile' : 'opaque', care: 'tissu.care.coton' };
  return { weight: 'moyen', sheer: 'opaque', care: 'tissu.care.coton' };
}
