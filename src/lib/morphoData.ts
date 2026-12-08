/** Réglages et couleurs de « Ma silhouette », sans three.js (utilisables hors de la cabine 3D). */
import type { Shape } from '../data/wardrobe';

/* ———————————————————— Réglages ———————————————————— */

export interface Morph {
  /** Taille en cm (null : celle de l'avatar). */
  height: number | null;
  shoulders: number;
  chest: number;
  bust: number;
  waist: number;
  belly: number;
  hips: number;
  thighs: number;
  arms: number;
  /** Corpulence générale (épaissit tout le corps sauf tête, mains et pieds). */
  build: number;
}
export type MorphKey = Exclude<keyof Morph, 'height'>;

export const NEUTRAL: Morph = { height: null, shoulders: 1, chest: 1, bust: 1, waist: 1, belly: 1, hips: 1, thighs: 1, arms: 1, build: 1 };

/** Bornes des curseurs (facteurs) : assez larges pour couvrir du très mince au très fort sans casser le maillage. */
export const RANGES: Record<MorphKey, [number, number]> = {
  build: [0.82, 1.3],
  shoulders: [0.9, 1.15],
  chest: [0.85, 1.25],
  bust: [0.8, 1.35],
  waist: [0.8, 1.4],
  belly: [0.85, 1.5],
  hips: [0.85, 1.35],
  thighs: [0.82, 1.35],
  arms: [0.85, 1.35],
};
export const HEIGHT_RANGE: Record<Shape, [number, number]> = { female: [145, 190], male: [155, 205] };

/** Curseurs proposés selon la silhouette (la poitrine « bonnet » n'a de sens que pour les femmes). */
export const SLIDERS: Record<Shape, MorphKey[]> = {
  female: ['build', 'shoulders', 'bust', 'waist', 'belly', 'hips', 'thighs', 'arms'],
  male: ['build', 'shoulders', 'chest', 'waist', 'belly', 'hips', 'thighs', 'arms'],
};

/** Silhouettes types (comme les « types de corps » des avatars Bitmoji), en un toucher. */
export const PRESETS: Record<Shape, { id: string; m: Partial<Morph> }[]> = {
  female: [
    { id: 'mince', m: { build: 0.88, bust: 0.9, waist: 0.9, hips: 0.92, thighs: 0.9, arms: 0.92 } },
    { id: 'moyenne', m: {} },
    { id: 'sablier', m: { bust: 1.15, waist: 0.9, hips: 1.15, thighs: 1.05 } },
    { id: 'poire', m: { shoulders: 0.96, bust: 0.95, waist: 0.98, hips: 1.2, thighs: 1.15 } },
    { id: 'pomme', m: { bust: 1.08, waist: 1.18, belly: 1.25, hips: 1.0, arms: 1.06 } },
    { id: 'pulpeuse', m: { build: 1.1, bust: 1.2, waist: 1.05, belly: 1.08, hips: 1.2, thighs: 1.15, arms: 1.1 } },
    { id: 'forte', m: { build: 1.22, bust: 1.2, waist: 1.2, belly: 1.3, hips: 1.18, thighs: 1.15, arms: 1.15 } },
  ],
  male: [
    { id: 'mince', m: { build: 0.88, shoulders: 0.96, chest: 0.92, waist: 0.9, thighs: 0.9, arms: 0.9 } },
    { id: 'moyen', m: {} },
    { id: 'athletique', m: { shoulders: 1.1, chest: 1.12, waist: 0.92, belly: 0.9, thighs: 1.08, arms: 1.15 } },
    { id: 'costaud', m: { build: 1.12, shoulders: 1.08, chest: 1.12, waist: 1.08, belly: 1.08, arms: 1.12, thighs: 1.08 } },
    { id: 'ventre', m: { waist: 1.2, belly: 1.4, hips: 1.04 } },
    { id: 'fort', m: { build: 1.22, shoulders: 1.05, chest: 1.15, waist: 1.25, belly: 1.35, hips: 1.12, thighs: 1.12, arms: 1.15 } },
  ],
};

export const isNeutral = (m: Morph) => m.height === null && (Object.keys(RANGES) as MorphKey[]).every((k) => Math.abs(m[k] - 1) < 1e-3);
export const clampKey = (k: MorphKey, v: number) => Math.min(RANGES[k][1], Math.max(RANGES[k][0], v));

/* ———————————————————— Couleurs ———————————————————— */

/** Teintes de peau (du plus foncé au plus clair) ; null : la peau d'origine de l'avatar. */
export const SKIN_TONES = ['#3b2219', '#5a3424', '#7a4a32', '#96603f', '#b07a52', '#c4916a', '#d3a27c', '#e0b593'];
export const HAIR_COLORS = ['#0f0c0b', '#3a241a', '#6b4128', '#9a6b3f', '#d4b07a', '#8e2f22', '#7d7d82', '#e9e4dc', '#5b2a6e', '#1f4f8f'];
