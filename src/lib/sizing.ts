/**
 * Conseil de taille à partir des mensurations (grilles EU indicatives, en cm).
 * Haut : tour de poitrine (et de taille) ; bas : tour de hanches et de taille.
 * Sans tours mesurés, estimation à partir de la taille et du poids (IMC).
 */
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const;

/** Coupe d'un article saisie par la boutique : « taille petit » = prendre la taille au-dessus. */
export type Coupe = 'petit' | 'normal' | 'grand';

/** Taille conseillée corrigée selon la coupe de l'article (si la taille voisine existe). */
export function shiftSize(size: string, coupe: Coupe | undefined, available?: string[]): string {
  if (!coupe || coupe === 'normal') return size;
  const i = (SIZES as readonly string[]).indexOf(size);
  if (i < 0) return size;
  const next = SIZES[Math.min(SIZES.length - 1, Math.max(0, i + (coupe === 'petit' ? 1 : -1)))];
  return !available || available.includes(next) ? next : size;
}
export type Size = (typeof SIZES)[number];

export interface Measures {
  height?: number; // cm
  weight?: number; // kg
  chest?: number; // tour de poitrine
  waist?: number; // tour de taille
  hips?: number; // tour de hanches
  // Carnet de mesures complet (sur-mesure)
  neck?: number; // tour de cou
  shoulders?: number; // carrure (d'une épaule à l'autre, dans le dos)
  armRound?: number; // tour de bras
  arm?: number; // longueur de bras (épaule → poignet)
  bodice?: number; // longueur buste (épaule → taille)
  waistToFloor?: number; // taille → sol
  inseam?: number; // entrejambe
  /** Qui a pris les mesures, et quand : la fiche est plus fiable si un professionnel les a prises. */
  source?: MeasureSource;
  by?: string;
  date?: string; // AAAA-MM-JJ
  /** Prises près du corps ou avec aisance (chaque tailleur a ses habitudes). */
  fit?: 'pres' | 'aisance';
}

export type MeasureSource = 'moi' | 'tailleur' | 'vetement' | 'camera';
export type MeasureKey = 'height' | 'weight' | 'chest' | 'waist' | 'hips' | 'neck' | 'shoulders' | 'armRound' | 'arm' | 'bodice' | 'waistToFloor' | 'inseam';

/** Les mesures du carnet, dans l'ordre de la fiche (les 5 premières suffisent pour la taille). */
export const MEASURE_KEYS: MeasureKey[] = ['height', 'weight', 'chest', 'waist', 'hips', 'neck', 'shoulders', 'armRound', 'arm', 'bodice', 'waistToFloor', 'inseam'];

/** Nombre de mesures remplies (hors taille et poids). */
export const filledCount = (m: Measures) => MEASURE_KEYS.slice(2).filter((k) => !!m[k]).length;

// Bornes hautes de chaque taille : [poitrine, taille, hanches]
export const CHART: Record<'female' | 'male', [number, number, number][]> = {
  female: [[84, 66, 92], [88, 70, 96], [94, 76, 102], [100, 82, 108], [106, 88, 114], [112, 94, 120]],
  male: [[88, 76, 90], [94, 82, 96], [100, 88, 102], [106, 94, 108], [112, 100, 114], [118, 106, 120]],
};

const sizeFor = (value: number, column: number, gender: 'female' | 'male') => {
  const rows = CHART[gender];
  const i = rows.findIndex((r) => value <= r[column]);
  return i === -1 ? SIZES.length - 1 : i;
};

/** Estimation des tours à partir de la taille et du poids (approximation statistique). */
function estimate(m: Measures, gender: 'female' | 'male'): Measures {
  if (!m.height || !m.weight) return m;
  const bmi = m.weight / (m.height / 100) ** 2;
  const k = (bmi - 22) * 2.6; // ≈ 2,6 cm de tour par point d'IMC autour de la moyenne
  const base = gender === 'female' ? { chest: 90, waist: 72, hips: 98 } : { chest: 98, waist: 84, hips: 98 };
  const h = (m.height - (gender === 'female' ? 165 : 178)) * 0.25;
  return {
    ...m,
    chest: m.chest ?? Math.round(base.chest + k + h),
    waist: m.waist ?? Math.round(base.waist + k * 1.2 + h * 0.6),
    hips: m.hips ?? Math.round(base.hips + k + h * 0.6),
  };
}

export interface Advice {
  top: Size;
  bottom: Size;
  /** Mensurations estimées (pas mesurées) : conseil moins sûr. */
  estimated: boolean;
  /** Clé de traduction du conseil (voir src/i18n.tsx). */
  note: 'size.note.gap' | 'size.note.estimated' | 'size.note.between';
}

export function advise(input: Measures, gender: 'female' | 'male'): Advice | null {
  const estimated = !(input.chest || input.waist || input.hips);
  const m = estimate(input, gender);
  if (!m.chest && !m.waist && !m.hips) return null;
  const top = Math.max(m.chest ? sizeFor(m.chest, 0, gender) : 0, m.waist ? sizeFor(m.waist, 1, gender) - 1 : 0);
  const bottom = Math.max(m.hips ? sizeFor(m.hips, 2, gender) : 0, m.waist ? sizeFor(m.waist, 1, gender) : 0);
  const gap = Math.abs(top - bottom);
  return {
    top: SIZES[Math.max(0, top)],
    bottom: SIZES[Math.max(0, bottom)],
    estimated,
    note: gap >= 2 ? 'size.note.gap' : estimated ? 'size.note.estimated' : 'size.note.between',
  };
}

const KEY = 'ov-mesures';

/** Mensurations enregistrées sur l'appareil. */
export const loadMeasures = (): Measures => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Measures;
  } catch {
    return {};
  }
};

export const saveMeasures = (m: Measures) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(m));
  } catch {
    /* stockage indisponible */
  }
};
