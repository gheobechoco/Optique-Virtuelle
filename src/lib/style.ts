/**
 * Moteur de règles du Styliste (100 % local) : croise la météo, l'occasion et les
 * caractéristiques des articles (matière, couvrance) pour composer une tenue du catalogue.
 *
 * Règles tirées des guides de style par temps chaud, mi-saison et froid :
 * - chaleur : fibres naturelles respirantes (lin, coton léger), coupes fluides, éviter le synthétique ;
 * - mi-saison / gros écart de température : superposer des couches fines et amovibles ;
 * - froid : maille, laine, manches longues, jambes couvertes ;
 * - pluie : éviter les jupes longueur cheville et le daim, préférer des chaussures fermées.
 */
import type { Product } from '../data/wardrobe';
import type { TKey } from '../i18n';
import type { DayWeather } from './weather';

export type Fabric = 'lin' | 'coton' | 'laine' | 'soie' | 'synthetique' | 'impermeable' | 'cuir';
export type Occasion = 'quotidien' | 'bureau' | 'soiree' | 'ceremonie' | 'sport' | 'voyage';
export type Climate = 'canicule' | 'chaud' | 'doux' | 'frais' | 'froid';

export const FABRICS: Fabric[] = ['lin', 'coton', 'laine', 'soie', 'synthetique', 'impermeable', 'cuir'];
export const OCCASIONS: Occasion[] = ['quotidien', 'bureau', 'soiree', 'ceremonie', 'sport', 'voyage'];

const has = (text: string, re: RegExp) => re.test(text);
const textOf = (p: Product) => `${p.name} ${p.description} ${p.composition ?? ''}`.toLowerCase();

/** Matière principale : saisie dans l'admin, sinon déduite de la composition et de la description. */
export function fabricOf(p: Product): Fabric {
  if (p.fabric) return p.fabric;
  const s = textOf(p);
  if (has(s, /\blin\b/)) return 'lin';
  if (has(s, /imperméable|déperlant|ciré/)) return 'impermeable';
  if (has(s, /cuir|daim/)) return 'cuir';
  if (has(s, /laine|lainage|maille|pull|cachemire|mérinos|tartan|tweed/)) return 'laine';
  if (has(s, /soie|satin|crêpe|mousseline|viscose|velours/)) return 'soie';
  if (has(s, /polyester|mesh|stretch|élasthanne|legging|technique/)) return 'synthetique';
  return 'coton'; // wax, bogolan, kente, denim, jersey, toile…
}

/** Occasions : saisies dans l'admin, sinon déduites du type de pièce. */
export function occasionsOf(p: Product): Occasion[] {
  if (p.occasions?.length) return p.occasions;
  const s = textOf(p);
  const o = new Set<Occasion>();
  if (has(s, /smoking|sirène|bustier|années 20|stiletto|nœud papillon/)) { o.add('soiree'); o.add('ceremonie'); }
  if (has(s, /costume|tailleur/)) { o.add('bureau'); o.add('ceremonie'); }
  if (has(s, /chemise|pantalon laine|laine froide|robe droite|jupe crayon|derbies|ballerines|col montant|henley|bottines blanches/)) o.add('bureau');
  if (p.category === 'dress' && has(s, /wax|kente|bogolan|midi|bordeaux|émeraude|fleurie|patineuse|bohème/)) { o.add('ceremonie'); o.add('soiree'); }
  if (has(s, /sport|running|legging|brassière/)) o.add('sport');
  if (has(s, /baskets|jean|denim|cargo|sarouel|ample|jersey|t-shirt|short|salopette/)) { o.add('quotidien'); o.add('voyage'); }
  if (!o.size || (!o.has('soiree') && !o.has('ceremonie') && p.category !== 'outfit')) o.add('quotidien');
  return [...o];
}

/** Chaleur apportée par la pièce : 0 (très légère) à 3 (chaude). */
export function warmthOf(p: Product): number {
  const s = textOf(p);
  let w = 1;
  const f = fabricOf(p);
  if (f === 'laine') w += 1.5;
  if (f === 'lin') w -= 0.5;
  if (has(s, /manches longues|pull|costume|tailleur|veste|col roulé|saharienne|bottines|boots|salopette/)) w += 1;
  if (has(s, /short|mini|débardeur|caraco|dos nu|bretelles|bustier|brassière|sans manches|épaules dénudées|ballerines/)) w -= 1;
  return Math.max(0, Math.min(3, w));
}

/** Pièce longue qui traîne près du sol (déconseillée sous la pluie). */
const isMaxi = (p: Product) => has(textOf(p), /longueur cheville|jupe longue|maxi|sirène/);

export function climateOf(w: Pick<DayWeather, 'tmax' | 'humidity'>): Climate {
  const humid = (w.humidity ?? 60) >= 70;
  if (w.tmax >= 32 || (w.tmax >= 29 && humid)) return 'canicule';
  if (w.tmax >= 26) return 'chaud';
  if (w.tmax >= 18) return 'doux';
  if (w.tmax >= 11) return 'frais';
  return 'froid';
}

export const isRainy = (w: Pick<DayWeather, 'rainProb' | 'code'>) => w.rainProb >= 50 || (w.code >= 51 && w.code <= 99);

/** Température de confort visée (chaleur de la tenue attendue, 0 à 3). */
const TARGET: Record<Climate, number> = { canicule: 0, chaud: 0.6, doux: 1.3, frais: 2.2, froid: 3 };

const FABRIC_FIT: Record<Climate, Partial<Record<Fabric, number>>> = {
  canicule: { lin: 3, coton: 2, soie: 0.5, synthetique: -2.5, laine: -3, impermeable: -3, cuir: -1 },
  chaud: { lin: 2.5, coton: 2, soie: 1, synthetique: -1.5, laine: -2.5, impermeable: -2 },
  doux: { coton: 1.5, lin: 1, soie: 1, laine: 0, synthetique: 0 },
  frais: { laine: 2, coton: 1, cuir: 1, lin: -1, soie: -0.5, impermeable: 1 },
  froid: { laine: 3, cuir: 1.5, impermeable: 1, coton: 0, lin: -2, soie: -1 },
};

export interface StyleContext {
  weather: DayWeather;
  occasion: Occasion;
}

/** Note d'une pièce pour le contexte (plus c'est haut, mieux c'est). */
export function scoreProduct(p: Product, ctx: StyleContext): number {
  const climate = climateOf(ctx.weather);
  const occ = occasionsOf(p);
  let s = 0;
  s += occ.includes(ctx.occasion) ? 4 : ctx.occasion === 'voyage' && occ.includes('quotidien') ? 2 : -3;
  s += FABRIC_FIT[climate][fabricOf(p)] ?? 0;
  s -= Math.abs(warmthOf(p) - TARGET[climate]) * 1.5;
  if (isRainy(ctx.weather)) {
    if (isMaxi(p)) s -= 2;
    if (p.category === 'shoes') s += has(textOf(p), /daim|ballerines/) ? -2 : has(textOf(p), /boots|bottines|derbies|baskets|running/) ? 1.5 : 0;
  }
  if (p.status === 'rupture') s -= 100;
  return s;
}

export interface Suggestion {
  items: Product[];
  score: number;
}

/**
 * Compose des tenues complètes (robe/ensemble OU haut + bas, + chaussures) classées par pertinence.
 * `wearable` : uniquement les pièces 3D enfilables sur le mannequin.
 */
export function suggestOutfits(products: Product[], shape: Product['shape'], ctx: StyleContext, max = 6, wearable = true, bonus?: (p: Product) => number): Suggestion[] {
  const pool = products.filter((p) => p.shape === shape && p.status !== 'rupture' && (!wearable || !!p.model));
  const rank = (cat: Product['category'][]) =>
    pool.filter((p) => cat.includes(p.category)).map((p) => ({ p, s: scoreProduct(p, ctx) + (bonus?.(p) ?? 0) })).sort((a, b) => b.s - a.s);
  const tops = rank(['top']).slice(0, 5);
  const bottoms = rank(['bottom']).slice(0, 5);
  const ones = rank(['dress', 'outfit']).slice(0, 6);
  const shoes = rank(['shoes']);

  const combos: Suggestion[] = [];
  for (const o of ones) combos.push({ items: [o.p], score: o.s * 2 });
  for (const t of tops) for (const b of bottoms) combos.push({ items: [t.p, b.p], score: t.s + b.s - (t.p.print && b.p.print && t.p.print !== b.p.print ? 1.5 : 0) });
  combos.sort((a, b) => b.score - a.score);

  // Variété : pas deux fois la même pièce principale dans les premières idées
  const seen = new Set<string>();
  const out: Suggestion[] = [];
  for (const c of combos) {
    if (c.items.some((p) => seen.has(p.key))) continue;
    c.items.forEach((p) => seen.add(p.key));
    const shoe = shoes[out.length % Math.max(1, Math.min(3, shoes.length))]?.p;
    out.push({ items: shoe ? [...c.items, shoe] : c.items, score: c.score });
    if (out.length >= max) break;
  }
  return out;
}

/** Conseils du jour (clés de traduction), du plus important au moins important. */
export function adviceFor(w: DayWeather, occasion: Occasion): TKey[] {
  const c = climateOf(w);
  const tips: TKey[] = [`coach.tip.${c}` as TKey];
  if (isRainy(w)) tips.push('coach.tip.rain');
  if (w.tmax - w.tmin >= 8) tips.push('coach.tip.layers');
  if ((w.humidity ?? 0) >= 75 && (c === 'chaud' || c === 'canicule')) tips.push('coach.tip.humid');
  if ((w.wind ?? 0) >= 30) tips.push('coach.tip.wind');
  tips.push(`coach.occ.tip.${occasion}` as TKey);
  return tips;
}
