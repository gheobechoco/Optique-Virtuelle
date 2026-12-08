/**
 * « 1, 2 ou 3 ? » : la cliente met de côté 2 ou 3 looks essayés en cabine, puis Tissoir fabrique une image
 * numérotée, à la marque, à poster en statut WhatsApp ou dans un groupe : les proches répondent par le numéro.
 * Tout se passe sur le téléphone (aucun serveur) ; les looks mis de côté restent en mémoire locale.
 */
import { useSyncExternalStore } from 'react';
import { BRAND, drawLogo } from './brand';
import { sourcedLink } from './affiche';
import { qrMatrix } from './codeMesures';

export interface PollLook {
  id: string;
  img: string; // JPEG en data URL, portrait 540 × 900
  title: string;
  price?: string;
}

export const POLL_MAX = 3;
const KEY = 'ov-sondage';

let looks: PollLook[] = (() => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.slice(0, POLL_MAX) : [];
  } catch {
    return [];
  }
})();
const subs = new Set<() => void>();
const commit = (next: PollLook[]) => {
  looks = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch { /* stockage plein ou bloqué : le sondage reste en mémoire */ }
  subs.forEach((f) => f());
};

export const usePoll = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => looks);
export const removeFromPoll = (id: string) => commit(looks.filter((l) => l.id !== id));
export const clearPoll = () => commit([]);

/** Ajoute un look ; renvoie false si le sondage est déjà complet. */
export function addToPoll(l: Omit<PollLook, 'id'>): boolean {
  if (looks.length >= POLL_MAX) return false;
  commit([...looks, { ...l, id: Date.now().toString(36) }]);
  return true;
}

/**
 * Capture portrait (540 × 900) d'une scène : canvas 3D ou photo de la cabine réaliste.
 * On garde la bande centrale, où se tient le mannequin.
 */
export function capture(src: HTMLCanvasElement | HTMLImageElement, bg: string): string {
  const sw = src instanceof HTMLCanvasElement ? src.width : src.naturalWidth;
  const sh = src instanceof HTMLCanvasElement ? src.height : src.naturalHeight;
  const W = 540, H = 900;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // Cadre serré sur la silhouette (scène 3D sur fond uni), au format portrait, puis « contain » dans 540 × 900
  const box = subjectBox(src, sw, sh);
  let bw = box.w * 1.12, bh = box.h * 1.08;
  if (bw / bh < W / H) bw = bh * (W / H); else bh = bw / (W / H);
  bw = Math.min(bw, sw); bh = Math.min(bh, sh);
  const sx = Math.max(0, Math.min(sw - bw, box.x + box.w / 2 - bw / 2));
  const sy = Math.max(0, Math.min(sh - bh, box.y + box.h / 2 - bh / 2));
  const s = Math.min(W / bw, H / bh);
  const dw = bw * s, dh = bh * s;
  g.drawImage(src, sx, sy, bw, bh, (W - dw) / 2, (H - dh) / 2, dw, dh);
  return c.toDataURL('image/jpeg', 0.84);
}

/** Rectangle occupé par le sujet : pixels qui s'écartent de la couleur des coins (fond uni de la cabine 3D). */
function subjectBox(src: CanvasImageSource, sw: number, sh: number) {
  const full = { x: 0, y: 0, w: sw, h: sh };
  const k = 160 / Math.max(sw, sh);
  const w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(src, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data;
  const px = (x: number, y: number) => { const i = (y * w + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  const bg = px(1, 1);
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, gg, b] = px(x, y);
    if (Math.abs(r - bg[0]) + Math.abs(gg - bg[1]) + Math.abs(b - bg[2]) > 60) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  if (x1 < 0 || (x1 - x0) * (y1 - y0) > w * h * 0.85) return full; // photo réaliste : on garde tout
  return { x: x0 / k, y: y0 / k, w: (x1 - x0 + 1) / k, h: (y1 - y0 + 1) / k };
}

const loadImage = (src: string) => new Promise<HTMLImageElement>((res, rej) => {
  const img = new Image();
  img.onload = () => res(img);
  img.onerror = rej;
  img.src = src;
});

/** Retour à la ligne simple (mots) pour le canvas ; au plus `max` lignes, la dernière tronquée. */
function wrap(g: CanvasRenderingContext2D, text: string, width: number, max: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (g.measureText(next).width <= width || !cur) cur = next;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > max) {
    const last = lines.slice(max - 1).join(' ');
    let t = last;
    while (t.length > 1 && g.measureText(t + '…').width > width) t = t.slice(0, -1);
    return [...lines.slice(0, max - 1), t + '…'];
  }
  return lines;
}

export interface PollText {
  question: string; // « Aidez-moi à choisir ! » ou « Pour le mariage de samedi : »
  answer: string; // « Répondez 1, 2 ou 3 »
  tried: string; // « Essayé sur Tissoir »
  scan: string; // « Essayez aussi »
}

/**
 * Image du sondage, 1080 px de large et au plus 1920 de haut (format statut WhatsApp) : question, looks numérotés, bandeau Tissoir
 * (logo, slogan, QR code vers la cabine, marqué « ?src=sondage » pour mesurer ce que rapportent les partages).
 */
export async function composePoll(items: PollLook[], text: PollText): Promise<Blob> {
  const W = 1080, pad = 48, footer = 330, capH = 120, gap = 24;
  const n = items.length;
  const cw = (W - pad * 2 - gap * (n - 1)) / n;
  const imgs = await Promise.all(items.map((l) => loadImage(l.img)));
  // Photo un peu plus large que la carte (bras à peine rognés) ; la hauteur de l'image suit son contenu
  // (au plus 1080 × 1920, le format statut) pour éviter les grands vides
  const iw = imgs[0].naturalWidth, ih = imgs[0].naturalHeight;
  const s = (cw * (n === 3 ? 1.3 : 1.1)) / iw;

  const c = document.createElement('canvas');
  const g = c.getContext('2d')!;
  g.font = '700 76px Georgia, serif';
  const q = wrap(g, text.question, W - pad * 2, 2);
  const top = 130 + (q.length - 1) * 86 + 62 + 44;
  const ch = Math.min(1920 - footer - top - capH - 50, ih * s);
  const H = Math.round(top + ch + capH + 50 + footer);
  c.width = W;
  c.height = H;
  g.fillStyle = '#f6f3ee';
  g.fillRect(0, 0, W, H);

  // Liseré aux couleurs du Gabon
  [BRAND.vert, BRAND.or, BRAND.bleu].forEach((col, i) => { g.fillStyle = col; g.fillRect((W / 3) * i, 0, W / 3 + 1, 14); });

  // Question
  g.fillStyle = BRAND.encre;
  g.textBaseline = 'alphabetic';
  g.font = '700 76px Georgia, serif';
  q.forEach((l, i) => g.fillText(l, pad, 130 + i * 86));
  g.fillStyle = BRAND.vert;
  g.font = '600 40px system-ui, sans-serif';
  g.fillText(text.answer, pad, top - 44);
  const y = top;

  // Looks numérotés
  imgs.forEach((img, i) => {
    const x = pad + i * (cw + gap);
    g.save();
    g.beginPath();
    g.roundRect(x, y, cw, ch + capH, 28);
    g.fillStyle = '#ffffff';
    g.fill();
    g.clip();
    const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
    g.drawImage(img, x + (cw - dw) / 2, y + (ch - dh) / 2, dw, dh);
    g.restore();
    // Numéro
    const r = n === 3 ? 46 : 54;
    g.beginPath();
    g.arc(x + r + 18, y + r + 18, r, 0, Math.PI * 2);
    g.fillStyle = BRAND.vert;
    g.fill();
    g.lineWidth = 6;
    g.strokeStyle = '#ffffff';
    g.stroke();
    g.fillStyle = '#ffffff';
    g.font = `700 ${Math.round(r * 1.25)}px Georgia, serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(i + 1), x + r + 18, y + r + 22);
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    // Nom et prix
    const l = items[i];
    g.fillStyle = BRAND.encre;
    g.font = `600 ${n === 3 ? 28 : 34}px Georgia, serif`;
    wrap(g, l.title, cw - 36, 2).forEach((t, k) => g.fillText(t, x + 18, y + ch + 44 + k * 34));
    if (l.price) {
      g.fillStyle = BRAND.vert;
      g.font = `700 ${n === 3 ? 26 : 30}px system-ui, sans-serif`;
      g.fillText(l.price, x + 18, y + ch + capH - 12);
    }
  });

  // Bandeau Tissoir : logo, slogan, QR vers la cabine
  const fy = H - footer;
  g.fillStyle = BRAND.vert;
  g.fillRect(0, fy, W, footer);
  drawLogo(g, pad, fy + 62, 96, { arch: BRAND.ivoire, gem: BRAND.or, hole: BRAND.vert, ink: '#ffffff' });
  g.fillStyle = '#ffffff';
  g.font = '600 34px system-ui, sans-serif';
  g.fillText(text.tried, pad, fy + 220);
  g.fillStyle = 'rgba(255,255,255,0.82)';
  g.font = '28px system-ui, sans-serif';
  g.fillText(location.host + location.pathname.replace(/\/$/, ''), pad, fy + 266, W - pad * 2 - 260);

  const qs = 220, qx = W - pad - qs, qy = fy + 40;
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.roundRect(qx - 14, qy - 14, qs + 28, qs + 28, 18);
  g.fill();
  const mat = qrMatrix(sourcedLink('cabine', 'sondage'));
  const cell = qs / mat.length;
  g.fillStyle = '#000000';
  mat.forEach((row, r) => row.forEach((dark, k) => { if (dark) g.fillRect(qx + k * cell, qy + r * cell, Math.ceil(cell), Math.ceil(cell)); }));
  g.fillStyle = 'rgba(255,255,255,0.9)';
  g.font = '600 22px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText(text.scan, qx + qs / 2, fy + footer - 22);
  g.textAlign = 'left';

  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('image'))), 'image/jpeg', 0.9));
}
