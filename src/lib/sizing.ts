/**
 * Conseil de taille à partir des mensurations (grilles EU indicatives, en cm).
 * Haut : tour de poitrine (et de taille) ; bas : tour de hanches et de taille.
 * Sans tours mesurés, estimation à partir de la taille et du poids (IMC).
 */
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const;
export type Size = (typeof SIZES)[number];

export interface Measures {
  height?: number; // cm
  weight?: number; // kg
  chest?: number; // tour de poitrine
  waist?: number; // tour de taille
  hips?: number; // tour de hanches
}

// Bornes hautes de chaque taille : [poitrine, taille, hanches]
const CHART: Record<'female' | 'male', [number, number, number][]> = {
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
  note: string;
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
    note: gap >= 2
      ? 'Haut et bas très différents : privilégiez les pièces séparées plutôt que les ensembles.'
      : estimated
        ? 'Estimation à partir de votre taille et de votre poids : mesurez vos tours pour un conseil plus précis.'
        : 'Entre deux tailles ? Prenez la plus grande pour une coupe ample, la plus petite pour une coupe ajustée.',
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
