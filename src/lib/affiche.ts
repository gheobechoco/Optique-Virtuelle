/**
 * Visuels prêts à diffuser, dessinés sur le téléphone (aucun serveur) :
 *  - image « statut » verticale (WhatsApp, Instagram) d'un article : photo, nom, prix, QR vers la fiche ;
 *  - affiche A4 à imprimer pour la boutique ou l'atelier, avec un grand QR code.
 * Les liens portent « ?src=… » pour savoir d'où viennent les clientes (statut, affiche).
 */

export type Source = 'statut' | 'affiche' | 'etiquette' | 'parrain';

/** Lien vers une route de l'application, marqué de sa source. */
export const sourcedLink = (hash: string, src: Source, extra = '') =>
  `${location.origin}${location.pathname}?src=${src}${extra}${hash ? '#' + hash : ''}`;

const loadImage = (src: string) => new Promise<HTMLImageElement>((res, rej) => {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => res(img);
  img.onerror = rej;
  img.src = src;
});

/** QR noir sur carré blanc arrondi (4 modules de marge : lisible par tous les lecteurs). */
function drawQr(g: CanvasRenderingContext2D, mat: boolean[][], x: number, y: number, size: number) {
  const n = mat.length + 8;
  const cell = size / n;
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.roundRect(x, y, size, size, size * 0.06);
  g.fill();
  g.fillStyle = '#000000';
  mat.forEach((row, r) => row.forEach((dark, c) => {
    if (dark) g.fillRect(Math.floor(x + (c + 4) * cell), Math.floor(y + (r + 4) * cell), Math.ceil(cell), Math.ceil(cell));
  }));
}

/** Texte sur plusieurs lignes (coupé aux mots), renvoie la hauteur utilisée. */
function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, maxLines = 3) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (g.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = test;
  }
  if (cur) lines.push(cur);
  const shown = lines.slice(0, maxLines);
  if (lines.length > maxLines) shown[maxLines - 1] = shown[maxLines - 1].replace(/\s*\S*$/, ' …');
  shown.forEach((l, i) => g.fillText(l, x, y + i * lh));
  return shown.length * lh;
}

const toBlob = (c: HTMLCanvasElement, type = 'image/jpeg') =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('image'))), type, 0.92));

/** Image verticale 1080×1920 pour un statut WhatsApp ou une story Instagram. */
export async function statusImage(o: { image: string; name: string; price: string; oldPrice?: string; link: string; shop: string; scan: string }): Promise<Blob> {
  const W = 1080, H = 1920;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f6f1e9';
  g.fillRect(0, 0, W, H);
  // Photo en « cover » dans le haut
  const photoH = 1260;
  try {
    const img = await loadImage(o.image);
    const s = Math.max(W / img.naturalWidth, photoH / img.naturalHeight);
    const w = img.naturalWidth * s, h = img.naturalHeight * s;
    g.save();
    g.beginPath();
    g.rect(0, 0, W, photoH);
    g.clip();
    g.drawImage(img, (W - w) / 2, Math.min(0, (photoH - h) * 0.3), w, h);
    g.restore();
  } catch {
    g.fillStyle = '#e2dcd2';
    g.fillRect(0, 0, W, photoH);
  }
  // Bandeau de la boutique
  g.font = '600 34px system-ui, sans-serif';
  g.fillStyle = 'rgba(30, 58, 95, 0.92)';
  g.beginPath();
  g.roundRect(48, 48, Math.min(W - 96, g.measureText(o.shop).width + 72), 76, 38);
  g.fill();
  g.fillStyle = '#ffffff';
  g.textBaseline = 'middle';
  g.fillText(o.shop, 84, 87, W - 170);
  g.textBaseline = 'alphabetic';
  // Nom et prix
  const x = 64, qr = 330;
  g.fillStyle = '#1b1d22';
  g.font = '600 64px Georgia, serif';
  const used = wrap(g, o.name, x, photoH + 110, W - qr - x - 100, 74, 3);
  g.font = '700 60px system-ui, sans-serif';
  g.fillStyle = '#1e3a5f';
  g.fillText(o.price, x, photoH + 110 + used + 30);
  if (o.oldPrice) {
    const pw = g.measureText(o.price).width;
    g.font = '40px system-ui, sans-serif';
    g.fillStyle = '#8a8a94';
    const ow = g.measureText(o.oldPrice).width;
    g.fillText(o.oldPrice, x + pw + 28, photoH + 110 + used + 30);
    g.fillRect(x + pw + 26, photoH + 110 + used + 16, ow + 4, 3);
  }
  // QR vers la fiche
  drawQr(g, (await import('./codeMesures')).qrMatrix(o.link), W - qr - 64, photoH + 70, qr);
  g.fillStyle = '#5b5b66';
  g.font = '30px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText(o.scan, W - qr / 2 - 64, photoH + 70 + qr + 48, qr + 40);
  g.textAlign = 'left';
  g.fillStyle = '#8a8a94';
  g.font = '28px system-ui, sans-serif';
  g.fillText('Optique Virtuelle', x, H - 60);
  return toBlob(c);
}

/** Affiche A4 (150 dpi) à imprimer : titre, sous-titre, grand QR, nom et contact. */
export async function posterA4(o: { title: string; subtitle: string; link: string; shop: string; contact?: string; steps: string[] }): Promise<Blob> {
  const W = 1240, H = 1754;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#1e3a5f';
  g.fillRect(0, 0, W, 300);
  g.fillStyle = '#b8955a';
  g.fillRect(0, 300, W, 10);
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.font = '600 46px system-ui, sans-serif';
  g.fillText(o.shop, W / 2, 110, W - 120);
  g.font = '700 70px Georgia, serif';
  wrap(g, o.title, W / 2, 210, W - 140, 80, 1);
  g.fillStyle = '#1b1d22';
  g.font = '40px system-ui, sans-serif';
  wrap(g, o.subtitle, W / 2, 400, W - 200, 54, 2);
  const qr = 700;
  drawQr(g, (await import('./codeMesures')).qrMatrix(o.link), (W - qr) / 2, 520, qr);
  g.strokeStyle = '#1b1d22';
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect((W - qr) / 2 - 2, 518, qr + 4, qr + 4, 44);
  g.stroke();
  // Étapes
  g.textAlign = 'left';
  g.font = '36px system-ui, sans-serif';
  const sx = 170;
  o.steps.forEach((s, i) => {
    const y = 1330 + i * 70;
    g.fillStyle = '#1e3a5f';
    g.beginPath();
    g.arc(sx, y - 12, 26, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = '700 30px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(String(i + 1), sx, y - 1);
    g.textAlign = 'left';
    g.fillStyle = '#1b1d22';
    g.font = '36px system-ui, sans-serif';
    g.fillText(s, sx + 50, y, W - sx - 170);
  });
  g.textAlign = 'center';
  g.fillStyle = '#5b5b66';
  g.font = '32px system-ui, sans-serif';
  if (o.contact) g.fillText(o.contact, W / 2, H - 90, W - 120);
  g.fillStyle = '#8a8a94';
  g.font = '26px system-ui, sans-serif';
  g.fillText('Optique Virtuelle', W / 2, H - 40);
  return toBlob(c, 'image/png');
}

/** D'où vient la cliente (premier lien suivi) : statut, affiche, parrainage… Gardé sur l'appareil. */
const SRC_KEY = 'ov-source';
export function captureSource() {
  try {
    const q = new URLSearchParams(location.search);
    const src = q.get('src');
    if (src && !localStorage.getItem(SRC_KEY)) localStorage.setItem(SRC_KEY, src);
    // Lien de parrainage : « ?src=parrain&p=CODE »
    const code = q.get('p');
    if (src === 'parrain' && code && code !== localStorage.getItem('ov-parrain-code') && !localStorage.getItem('ov-parraine-par')) {
      localStorage.setItem('ov-parraine-par', code.toUpperCase().slice(0, 12));
    }
    // Retire les paramètres de l'adresse : un lien repartagé ne compte pas deux fois la même source
    if (src) {
      const keep = new URLSearchParams(q);
      keep.delete('src');
      keep.delete('p');
      history.replaceState(null, '', `${location.pathname}${keep.size ? '?' + keep : ''}${location.hash}`);
    }
    return q;
  } catch {
    return new URLSearchParams();
  }
}
export const firstSource = (): string | null => {
  try {
    return localStorage.getItem(SRC_KEY);
  } catch {
    return null;
  }
};
