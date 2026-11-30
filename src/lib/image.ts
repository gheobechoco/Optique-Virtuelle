/**
 * Convertit n'importe quelle image (SVG, WebP, HEIC décodable, photo géante…)
 * en PNG de taille raisonnable, format accepté par l'API Gradio d'IDM-VTON.
 * Les zones transparentes sont remplies de blanc (le modèle attend un fond uni).
 */
export async function toPngBlob(src: string, maxSide = 1024): Promise<Blob> {
  const img = await loadImage(src);
  const w0 = img.naturalWidth || img.width || maxSide;
  const h0 = img.naturalHeight || img.height || maxSide;
  const scale = Math.min(1, maxSide / Math.max(w0, h0));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w0 * scale);
  canvas.height = Math.round(h0 * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Conversion PNG impossible'))), 'image/png'),
  );
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Image introuvable : ${src}`));
    img.src = src;
  });
}

/** Capture l'image courante d'une vidéo (non miroir) en data URL JPEG. */
export function captureVideoFrame(video: HTMLVideoElement): string {
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d')!.drawImage(video, 0, 0);
  return canvas.toDataURL('image/jpeg', 0.92);
}
