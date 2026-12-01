/**
 * Photo partageable d'un look : image + bandeau à la marque (nom du look, prix, site).
 * Partage natif (WhatsApp, Instagram…) via navigator.share quand l'appareil le permet,
 * sinon téléchargement.
 */
export async function composeLookImage(src: HTMLCanvasElement | HTMLImageElement, title: string, subtitle: string, bg = '#ece8e1'): Promise<Blob> {
  const w = 1080;
  const sw = src instanceof HTMLCanvasElement ? src.width : src.naturalWidth;
  const sh = src instanceof HTMLCanvasElement ? src.height : src.naturalHeight;
  const imgH = Math.round((sh / sw) * w);
  const band = 170;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = Math.min(imgH, 1700) + band;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, c.height);
  const drawH = c.height - band;
  const drawW = (sw / sh) * drawH;
  ctx.drawImage(src, (w - Math.min(drawW, w)) / 2, 0, Math.min(drawW, w), drawW > w ? (sh / sw) * w : drawH);
  // Bandeau marque
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, drawH, w, band);
  ctx.fillStyle = '#1e3a5f';
  ctx.beginPath();
  ctx.roundRect(48, drawH + 45, 80, 80, 18);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 32px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('OV', 88, drawH + 97);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#1b1d22';
  ctx.font = '600 40px Georgia, serif';
  ctx.fillText(title, 152, drawH + 80);
  ctx.fillStyle = '#6b6760';
  ctx.font = '28px system-ui, sans-serif';
  ctx.fillText(subtitle, 152, drawH + 122);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('image'))), 'image/jpeg', 0.92));
}

/** Partage natif si disponible, sinon téléchargement. Renvoie ce qui a été fait. */
export async function shareImage(blob: Blob, filename: string, text: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([blob], filename, { type: blob.type });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: 'Optique Virtuelle', text });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'downloaded';
}
