export type Ambiance = 'studio' | 'jour' | 'soiree';

/** Ambiances lumineuses générées localement (aucun fichier HDR externe : fonctionne hors-ligne). */
export const AMBIANCES: Record<Ambiance, {
  label: string; bg: string; env: number; exposure: number;
  lights: { pos: [number, number, number]; intensity: number; color: string }[];
}> = {
  studio: {
    label: 'Studio', bg: '#ece8e1', env: 0.95, exposure: 1.05,
    lights: [
      { pos: [1.8, 3, 3.2], intensity: 1.25, color: '#ffffff' },
      { pos: [-2.2, 2.6, -2.4], intensity: 0.9, color: '#ffe3c4' },
      { pos: [-3, 1.2, 2], intensity: 0.25, color: '#dfe8ff' },
    ],
  },
  jour: {
    label: 'Lumière du jour', bg: '#e9eef3', env: 1.15, exposure: 1.1,
    lights: [
      { pos: [3, 6, 2.5], intensity: 2.4, color: '#fff1d6' }, // soleil haut et chaud
      { pos: [-3, 2, 1], intensity: 0.45, color: '#bcd4ff' },  // ciel bleuté
      { pos: [0, 2, -3], intensity: 0.35, color: '#ffffff' },
    ],
  },
  soiree: {
    label: 'Soirée', bg: '#24222a', env: 0.35, exposure: 1.0,
    lights: [
      { pos: [1.4, 3.4, 2.6], intensity: 2.1, color: '#ffb86b' },  // projecteur chaud
      { pos: [-2.6, 2.2, -2.2], intensity: 1.6, color: '#7f8cff' }, // contre-jour froid
      { pos: [0, 0.6, 3], intensity: 0.2, color: '#ffd9b0' },
    ],
  },
};
