import { useSyncExternalStore } from 'react';
import type { Shape } from '../data/wardrobe';
import { NEUTRAL, type Morph } from '../lib/morphoData';

/** Silhouette de la cliente (par type de mannequin), gardée sur l'appareil. */
export interface Silhouette {
  morph: Morph;
  /** Teinte de peau choisie (null : celle du mannequin). */
  skin: string | null;
  hair: string | null;
}

const KEY = 'ov-silhouette';
const EMPTY: Silhouette = { morph: NEUTRAL, skin: null, hair: null };
type All = Partial<Record<Shape, Silhouette>>;

function read(): All {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as All;
    for (const s of Object.keys(raw) as Shape[]) raw[s] = { ...EMPTY, ...raw[s], morph: { ...NEUTRAL, ...raw[s]?.morph } };
    return raw;
  } catch {
    return {};
  }
}

let all = read();
const subs = new Set<() => void>();

export function setSilhouette(shape: Shape, patch: Partial<Silhouette>) {
  all = { ...all, [shape]: { ...EMPTY, ...all[shape], ...patch } };
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* stockage indisponible */
  }
  subs.forEach((f) => f());
}

export const getSilhouette = (shape: Shape): Silhouette => all[shape] ?? EMPTY;

export function useSilhouette(shape: Shape): Silhouette {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => all[shape] ?? EMPTY,
  );
}
