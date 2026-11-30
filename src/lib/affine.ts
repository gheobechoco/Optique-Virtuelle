export type Pt = [number, number];

/**
 * Calcule la transformation affine qui envoie trois points source sur trois
 * points destination. Renvoie les coefficients [a, b, c, d, e, f] attendus par
 * `CanvasRenderingContext2D.setTransform` :
 *   x' = a·x + c·y + e ;  y' = b·x + d·y + f
 * Renvoie null si les points source sont alignés.
 */
export function affineFrom3Points(src: [Pt, Pt, Pt], dst: [Pt, Pt, Pt]) {
  const [[x0, y0], [x1, y1], [x2, y2]] = src;
  const det = x0 * (y1 - y2) - y0 * (x1 - x2) + (x1 * y2 - x2 * y1);
  if (Math.abs(det) < 1e-9) return null;

  // Inverse de la matrice [[x0 y0 1],[x1 y1 1],[x2 y2 1]] appliquée à chaque coordonnée.
  const solve = (v0: number, v1: number, v2: number) => {
    const p = (v0 * (y1 - y2) - y0 * (v1 - v2) + (v1 * y2 - v2 * y1)) / det;
    const q = (x0 * (v1 - v2) - v0 * (x1 - x2) + (x1 * v2 - x2 * v1)) / det;
    const r = (x0 * (y1 * v2 - y2 * v1) - y0 * (x1 * v2 - x2 * v1) + v0 * (x1 * y2 - x2 * y1)) / det;
    return [p, q, r] as const;
  };
  const [a, c, e] = solve(dst[0][0], dst[1][0], dst[2][0]);
  const [b, d, f] = solve(dst[0][1], dst[1][1], dst[2][1]);
  return [a, b, c, d, e, f] as const;
}

/** Interpolation exponentielle d'un point (lissage anti-tremblement). */
export const lerpPt = (from: Pt | null, to: Pt, k: number): Pt =>
  from ? [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k] : to;
