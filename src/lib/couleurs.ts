/**
 * « Quelles couleurs de pagne me vont ? » : analyse de teint 100 % locale.
 * Un selfie est lu dans un canvas, rien n'est envoyé. Résultat présenté comme un conseil, pas une vérité.
 */
import { BRAND, drawLogo } from './brand';

export type Depth = 'claire' | 'moyenne' | 'foncee' | 'tresfoncee';
export type Undertone = 'chaud' | 'neutre' | 'froid';
export interface Teint { hex: string; L: number; hue: number; depth: Depth; tone: Undertone }
export interface Swatch { hex: string; name: string; en: string }
export interface Palette { best: Swatch[]; avoid: Swatch[] }

type Lab = [number, number, number];

const lin = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export function toLab(r: number, g: number, b: number): Lab {
  const R = lin(r), G = lin(g), B = lin(b);
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047);
  const y = f(R * 0.2126 + G * 0.7152 + B * 0.0722);
  const z = f((R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
export const hexRgb = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const hexLab = (h: string) => toLab(...hexRgb(h));
const dE = (a: Lab, b: Lab) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const toHex = (r: number, g: number, b: number) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

/** Médiane d'une zone carrée (rayon en px) : résiste aux reflets et aux ombres. */
export function sampleSkin(c: HTMLCanvasElement, cx: number, cy: number, rad: number): Teint | null {
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return null;
  const x0 = Math.max(0, Math.round(cx - rad)), y0 = Math.max(0, Math.round(cy - rad));
  const w = Math.min(c.width - x0, rad * 2), h = Math.min(c.height - y0, rad * 2);
  if (w < 2 || h < 2) return null;
  const d = g.getImageData(x0, y0, w, h).data;
  const px: [number, number, number, number][] = [];
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], gg = d[i + 1], b = d[i + 2];
    const lum = 0.299 * r + 0.587 * gg + 0.114 * b;
    if (lum < 12 || lum > 245) continue; // cheveux très noirs, reflets
    px.push([r, gg, b, lum]);
  }
  if (px.length < 8) return null;
  px.sort((a, b) => a[3] - b[3]);
  const mid = px.slice(Math.floor(px.length * 0.25), Math.ceil(px.length * 0.75)); // on garde le cœur
  const m = [0, 1, 2].map((k) => mid.reduce((s, p) => s + p[k], 0) / mid.length) as [number, number, number];
  const tn = classify(toHex(...m));
  return isSkin(tn.hex) ? tn : null;
}

/** Une peau humaine, de très claire à très foncée, a un a* et un b* positifs et une teinte entre rouge et jaune. */
export function isSkin(hex: string): boolean {
  const [L, a, b] = hexLab(hex);
  const hue = (Math.atan2(b, a) * 180) / Math.PI;
  const chroma = Math.hypot(a, b);
  return L > 12 && L < 92 && a > 2 && b > 4 && chroma > 7 && chroma < 50 && hue > 20 && hue < 85;
}

export function classify(hex: string): Teint {
  const [L, a, b] = hexLab(hex);
  const hue = (Math.atan2(b, a) * 180) / Math.PI;
  const depth: Depth = L >= 68 ? 'claire' : L >= 52 ? 'moyenne' : L >= 36 ? 'foncee' : 'tresfoncee';
  const tone: Undertone = hue >= 58 ? 'chaud' : hue <= 46 ? 'froid' : 'neutre';
  return { hex, L, hue, depth, tone };
}

const S = (hex: string, name: string, en: string): Swatch => ({ hex, name, en });
const BASE: Record<Undertone, Palette> = {
  chaud: {
    best: [S('#e0a526', 'Or', 'Gold'), S('#d2691e', 'Terre cuite', 'Terracotta'), S('#c1440e', 'Orange brûlé', 'Burnt orange'), S('#6b8e23', 'Vert olive', 'Olive green'),
      S('#0f6b4b', 'Vert forêt', 'Forest green'), S('#8b4513', 'Cognac', 'Cognac'), S('#f2e3c6', 'Crème', 'Cream'), S('#b22222', 'Rouge brique', 'Brick red')],
    avoid: [S('#c0c0c0', 'Gris argent', 'Silver grey'), S('#ff69b4', 'Rose bonbon', 'Candy pink'), S('#e6e6fa', 'Lavande pâle', 'Pale lavender')],
  },
  froid: {
    best: [S('#1b4f8a', 'Bleu roi', 'Royal blue'), S('#4b0082', 'Indigo', 'Indigo'), S('#8e1d4a', 'Bordeaux', 'Burgundy'), S('#0f6b4b', 'Émeraude', 'Emerald'),
      S('#c71585', 'Fuchsia', 'Fuchsia'), S('#008080', 'Bleu canard', 'Teal'), S('#ffffff', 'Blanc pur', 'Pure white'), S('#6a0dad', 'Violet', 'Purple')],
    avoid: [S('#e0a526', 'Moutarde', 'Mustard'), S('#d2b48c', 'Beige sable', 'Sand beige'), S('#ff8c00', 'Orange vif', 'Bright orange')],
  },
  neutre: {
    best: [S('#0f6b4b', 'Émeraude', 'Emerald'), S('#1b4f8a', 'Bleu roi', 'Royal blue'), S('#e0a526', 'Or', 'Gold'), S('#8e1d4a', 'Bordeaux', 'Burgundy'),
      S('#008080', 'Bleu canard', 'Teal'), S('#c1440e', 'Rouille', 'Rust'), S('#f7f3ea', 'Ivoire', 'Ivory'), S('#7b3f00', 'Chocolat', 'Chocolate')],
    avoid: [S('#d8cfc4', 'Taupe pâle', 'Pale taupe'), S('#f5deb3', 'Beige blé', 'Wheat beige'), S('#c8c8c8', 'Gris clair', 'Light grey')],
  },
};
/** Les peaux foncées portent très bien les couleurs saturées et le blanc éclatant ; les teintes « poussiéreuses » les éteignent. */
const DEEP_PLUS: Swatch[] = [S('#ffd700', 'Jaune soleil', 'Sunshine yellow'), S('#ff4500', 'Rouge orangé', 'Red-orange'), S('#00a86b', 'Vert jade', 'Jade green'), S('#ffffff', 'Blanc éclatant', 'Bright white')];
const DEEP_AVOID: Swatch[] = [S('#5c4033', 'Brun proche du teint', 'Brown close to your skin'), S('#9e8f80', 'Gris taupe', 'Taupe grey')];
const LIGHT_AVOID: Swatch[] = [S('#fff5e1', 'Blanc cassé pâle', 'Pale off-white')];

export function paletteFor(t: Teint): Palette {
  const base = BASE[t.tone];
  let best = [...base.best];
  let avoid = [...base.avoid];
  if (t.depth === 'foncee' || t.depth === 'tresfoncee') {
    best = [...DEEP_PLUS, ...best].filter((s, i, a) => a.findIndex((x) => x.hex === s.hex) === i).slice(0, 10);
    avoid = [...DEEP_AVOID, ...avoid].slice(0, 4);
  } else if (t.depth === 'claire') {
    avoid = [...avoid, ...LIGHT_AVOID].slice(0, 4);
  }
  return { best, avoid };
}

/** Couleurs principales d'un vêtement (centre de la photo, fond exclu). */
const imgCache = new Map<string, Promise<Lab[]>>();
export function garmentColors(url: string): Promise<Lab[]> {
  let p = imgCache.get(url);
  if (!p) {
    p = new Promise<Lab[]>((res) => {
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = () => {
        try {
          const W = 48, H = 60;
          const c = document.createElement('canvas');
          c.width = W; c.height = H;
          const g = c.getContext('2d', { willReadFrequently: true })!;
          g.drawImage(im, 0, 0, W, H);
          const d = g.getImageData(0, 0, W, H).data;
          const bg = [d[0], d[1], d[2]];
          const bins = new Map<string, { n: number; s: [number, number, number] }>();
          for (let y = 6; y < H - 6; y++) for (let x = 8; x < W - 8; x++) {
            const i = (y * W + x) * 4;
            if (d[i + 3] < 128) continue;
            const r = d[i], gg = d[i + 1], b = d[i + 2];
            if (Math.abs(r - bg[0]) + Math.abs(gg - bg[1]) + Math.abs(b - bg[2]) < 30) continue;
            const k = `${r >> 5}${gg >> 5}${b >> 5}`;
            const e = bins.get(k) ?? { n: 0, s: [0, 0, 0] };
            e.n++; e.s[0] += r; e.s[1] += gg; e.s[2] += b;
            bins.set(k, e);
          }
          const tot = [...bins.values()].reduce((s, e) => s + e.n, 0) || 1;
          res([...bins.values()].sort((a, b) => b.n - a.n).filter((e) => e.n / tot > 0.08).slice(0, 3)
            .map((e) => toLab(e.s[0] / e.n, e.s[1] / e.n, e.s[2] / e.n)));
        } catch { res([]); }
      };
      im.onerror = () => res([]);
      im.src = url;
    });
    imgCache.set(url, p);
  }
  return p;
}

/** 0 (rien à voir) → 1 (couleur de la palette) ; pénalise les couleurs à éviter. */
export function matchScore(cols: Lab[], pal: Palette): number {
  if (!cols.length) return 0;
  const best = pal.best.map((s) => hexLab(s.hex));
  const avoid = pal.avoid.map((s) => hexLab(s.hex));
  const near = (c: Lab, set: Lab[]) => Math.min(...set.map((s) => dE(c, s)));
  let score = 0;
  cols.forEach((c, i) => {
    const w = i === 0 ? 1 : 0.5;
    score += w * Math.max(0, 1 - near(c, best) / 40);
    score -= w * Math.max(0, 1 - near(c, avoid) / 25);
  });
  return score;
}

/** Image partageable « Mes couleurs Tissoir » (1080 × 1350). */
export async function composeCouleurs(t: Teint, pal: Palette, txt: { lang: string; title: string; tone: string; best: string; avoid: string; footer: string; host: string }): Promise<Blob> {
  const W = 1080, H = 1350;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = BRAND.ivoire; g.fillRect(0, 0, W, H);
  // bandeau drapeau
  [BRAND.vert, BRAND.or, BRAND.bleu].forEach((col, i) => { g.fillStyle = col; g.fillRect(0, i * 8, W, 8); });
  g.fillStyle = BRAND.encre;
  g.textAlign = 'center';
  g.font = '700 70px Georgia, serif';
  g.fillText(txt.title, W / 2, 130);
  // teint
  g.beginPath(); g.arc(W / 2, 250, 70, 0, Math.PI * 2); g.fillStyle = t.hex; g.fill();
  g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke();
  g.fillStyle = '#555'; g.font = '34px system-ui, sans-serif';
  g.fillText(txt.tone, W / 2, 370);

  const grid = (list: Swatch[], top: number, label: string, cross: boolean) => {
    g.textAlign = 'left'; g.fillStyle = BRAND.encre; g.font = '700 40px system-ui, sans-serif';
    g.fillText(label, 70, top);
    const cols = 5, size = 150, gap = (W - 140 - cols * size) / (cols - 1);
    list.forEach((s, i) => {
      const x = 70 + (i % cols) * (size + gap), y = top + 30 + Math.floor(i / cols) * (size + 60);
      g.fillStyle = s.hex;
      g.beginPath(); g.roundRect(x, y, size, size, 24); g.fill();
      g.lineWidth = 2; g.strokeStyle = 'rgba(0,0,0,.12)'; g.stroke();
      if (cross) {
        g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 6;
        g.beginPath(); g.moveTo(x + 30, y + 30); g.lineTo(x + size - 30, y + size - 30); g.stroke();
      }
      g.fillStyle = '#333'; g.font = '24px system-ui, sans-serif'; g.textAlign = 'center';
      g.fillText(txt.lang === 'en' ? s.en : s.name, x + size / 2, y + size + 34, size + gap - 4);
      g.textAlign = 'left';
    });
  };
  grid(pal.best, 450, txt.best, false);
  const rowsBest = Math.ceil(pal.best.length / 5);
  grid(pal.avoid, 450 + 60 + rowsBest * 210, txt.avoid, true);

  // pied de page de marque
  const fh = 150;
  g.fillStyle = BRAND.vert; g.fillRect(0, H - fh, W, fh);
  drawLogo(g, 60, H - fh + 35, 80, { hole: BRAND.vert, ink: BRAND.ivoire, arch: BRAND.ivoire, gem: BRAND.or });
  g.textAlign = 'right'; g.fillStyle = BRAND.ivoire;
  g.font = '600 30px system-ui, sans-serif'; g.fillText(txt.footer, W - 60, H - fh + 70);
  g.font = '24px system-ui, sans-serif'; g.globalAlpha = 0.85; g.fillText(txt.host, W - 60, H - fh + 110); g.globalAlpha = 1;
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('toBlob'))), 'image/jpeg', 0.9));
}
