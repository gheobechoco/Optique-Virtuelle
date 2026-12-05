/**
 * Miroir 3D : bras devant le vêtement.
 *
 * Quand un avant-bras passe devant le buste (plus proche de la caméra que les épaules, d'après la
 * profondeur des « world landmarks »), on redessine ce bras par-dessus le vêtement 3D : pixels de
 * la caméra, limités à une « gélule » autour de l'os (coude → poignet → main) et découpés par la
 * silhouette de la personne (masque de segmentation MediaPipe) pour ne pas déborder sur le fond.
 */
import type { Landmark } from './mirror3d';

interface Mask {
  width: number;
  height: number;
  getAsFloat32Array(): Float32Array;
}

const person = document.createElement('canvas');
const maskCanvas = document.createElement('canvas');
let maskData: ImageData | null = null;

// [épaule, coude, poignet, index] gauche puis droite (indices MediaPipe Pose)
const ARMS = [[11, 13, 15, 19], [12, 14, 16, 20]];

/** Renvoie true si au moins un bras a été redessiné. Le contexte reçoit le dessin dans le repère de la vidéo brute. */
export function occludeArms(ctx: CanvasRenderingContext2D, video: HTMLVideoElement, lm: Landmark[], world: Landmark[], mask: Mask | undefined, w: number, h: number): boolean {
  if (!mask) return false;
  const torsoZ = (world[11].z + world[12].z) / 2;
  const shoulderPx = Math.hypot((lm[11].x - lm[12].x) * w, (lm[11].y - lm[12].y) * h);
  const vis = (i: number) => (lm[i]?.visibility ?? 0) > 0.5;
  const P = (i: number) => [lm[i].x * w, lm[i].y * h] as const;

  const capsules: [number, number, number, number, number][] = [];
  for (const [sh, el, wr, idx] of ARMS) {
    if (!vis(el) || !vis(wr)) continue;
    const front = world[wr].z < torsoZ - 0.12; // poignet nettement plus près de la caméra que les épaules
    if (!front) continue;
    const r = shoulderPx * 0.14;
    const [ex, ey] = P(el), [wx, wy] = P(wr);
    // main : prolongée au-delà du poignet (vers l'index si visible)
    const [hx, hy] = vis(idx) ? P(idx) : [wx + (wx - ex) * 0.35, wy + (wy - ey) * 0.35];
    capsules.push([ex, ey, wx, wy, r], [wx, wy, hx, hy, r * 1.15]);
    if (world[el].z < torsoZ - 0.12 && vis(sh)) { // coude aussi devant : bras entier
      const [sx, sy] = P(sh);
      capsules.push([sx + (ex - sx) * 0.35, sy + (ey - sy) * 0.35, ex, ey, r * 1.1]);
    }
  }
  if (!capsules.length) return false;

  // Silhouette de la personne : image de la caméra × masque de segmentation
  const mw = mask.width, mh = mask.height;
  if (maskCanvas.width !== mw || maskCanvas.height !== mh) {
    maskCanvas.width = mw;
    maskCanvas.height = mh;
    maskData = new ImageData(mw, mh);
  }
  const m = mask.getAsFloat32Array();
  const px = maskData!.data;
  for (let i = 0; i < m.length; i++) px[i * 4 + 3] = m[i] > 0.5 ? 255 : 0;
  maskCanvas.getContext('2d')!.putImageData(maskData!, 0, 0);
  if (person.width !== w || person.height !== h) {
    person.width = w;
    person.height = h;
  }
  const pc = person.getContext('2d')!;
  pc.globalCompositeOperation = 'source-over';
  pc.clearRect(0, 0, w, h);
  pc.drawImage(video, 0, 0, w, h);
  pc.globalCompositeOperation = 'destination-in';
  pc.drawImage(maskCanvas, 0, 0, w, h);

  ctx.save();
  ctx.beginPath();
  for (const [ax, ay, bx, by, r] of capsules) {
    // gélule = segment épais à bouts ronds
    const a = Math.atan2(by - ay, bx - ax);
    ctx.moveTo(ax + Math.cos(a + Math.PI / 2) * r, ay + Math.sin(a + Math.PI / 2) * r);
    ctx.arc(ax, ay, r, a + Math.PI / 2, a + (3 * Math.PI) / 2);
    ctx.arc(bx, by, r, a - Math.PI / 2, a + Math.PI / 2);
    ctx.closePath();
  }
  ctx.clip();
  ctx.drawImage(person, 0, 0, w, h);
  ctx.restore();
  return true;
}
