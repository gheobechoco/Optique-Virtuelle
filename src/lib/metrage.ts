/**
 * Calculateur de tissu (« J'ai déjà mon pagne ») : métrage nécessaire pour un modèle,
 * selon la taille et la stature. Repères d'atelier pour un tissu de 1,15 m de large
 * (wax, bazin, bogolan) : ce sont des estimations, le tailleur confirme toujours.
 */
import type { Size } from './sizing';

export type Model =
  | 'robeCourte' | 'robeLongue' | 'robeEvasee' | 'ensemble3' | 'jupeDroite' | 'jupeLongue' | 'haut'
  | 'chemiseCourte' | 'chemiseLongue' | 'pantalon' | 'costumeAfricain' | 'boubou';

/** Métrage de base (mètres) pour une taille M et une stature moyenne ; `long` : pièce qui descend au sol. */
export const MODELS: Record<Model, { m: number; long: boolean }> = {
  robeCourte: { m: 2.5, long: false },
  robeLongue: { m: 3.5, long: true },
  robeEvasee: { m: 4.5, long: true },
  ensemble3: { m: 5.5, long: true }, // haut + jupe + pagne (« complet »)
  jupeDroite: { m: 1.2, long: false },
  jupeLongue: { m: 2, long: true },
  haut: { m: 1.3, long: false },
  chemiseCourte: { m: 2, long: false },
  chemiseLongue: { m: 2.5, long: false },
  pantalon: { m: 2.2, long: true },
  costumeAfricain: { m: 4.5, long: true }, // chemise longue + pantalon
  boubou: { m: 5.5, long: true },
};

const SIZE_FACTOR: Record<Size, number> = { XS: 0.9, S: 0.95, M: 1, L: 1.08, XL: 1.16, XXL: 1.25 };

/** 1 yard = 0,9144 m ; un « pagne » = 2 yards ; un « complet » = 6 yards. */
export const YARD = 0.9144;

export interface Estimate {
  meters: number;
  yards: number;
  /** Tissu apporté (mètres), s'il est renseigné. */
  have?: number;
  /** Mètres manquants (> 0) ou en trop (< 0). */
  missing?: number;
}

/** Arrondi au quart de mètre supérieur : mieux vaut un peu trop que pas assez. */
const up = (x: number) => Math.ceil(x * 4) / 4;

export function estimate(model: Model, size: Size, height?: number, have?: number): Estimate {
  const { m, long } = MODELS[model];
  let k = SIZE_FACTOR[size];
  if (long && height) k *= height >= 185 ? 1.12 : height >= 175 ? 1.06 : height < 155 ? 0.94 : 1;
  const meters = up(m * k);
  const yards = Math.ceil((meters / YARD) * 2) / 2;
  return have ? { meters, yards, have, missing: Math.round((meters - have) * 100) / 100 } : { meters, yards };
}

/** Convertit une quantité saisie en mètres (unités courantes chez les vendeurs de pagnes). */
export const toMeters = (value: number, unit: 'm' | 'yard' | 'pagne' | 'complet') =>
  value * (unit === 'm' ? 1 : unit === 'yard' ? YARD : unit === 'pagne' ? 2 * YARD : 6 * YARD);
