/**
 * Petite vidéo du look (environ 6 s) : le mannequin 3D tourne sur lui-même, avec un bandeau de marque.
 * Enregistrée sur le téléphone à partir de la scène 3D (MediaRecorder), sans serveur.
 * MP4 quand le navigateur sait le produire (lu partout, WhatsApp compris), sinon WebM.
 */
import { drawLogo } from './brand';
const TYPES = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];

export const canRecord = () =>
  typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function';

export const videoType = () => TYPES.find((t) => MediaRecorder.isTypeSupported?.(t)) ?? '';

export async function recordLook(src: HTMLCanvasElement, o: { title: string; subtitle: string; bg: string; ms?: number; onProgress?: (p: number) => void }): Promise<Blob> {
  const ms = o.ms ?? 6000;
  // Format vertical 720×1280 (statut, story) : la scène au centre, bandeau en bas
  const W = 720, H = 1280, band = 170;
  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  const g = out.getContext('2d')!;
  const draw = () => {
    g.fillStyle = o.bg;
    g.fillRect(0, 0, W, H);
    const avail = H - band;
    const s = Math.max(W / src.width, avail / src.height);
    const w = src.width * s, h = src.height * s;
    g.drawImage(src, (W - w) / 2, (avail - h) / 2, w, h);
    g.fillStyle = '#ffffff';
    g.fillRect(0, avail, W, band);
    const lw = drawLogo(g, 36, avail + 52, 62, { hole: '#ffffff' });
    const right = W - 36, max = right - (36 + lw + 30);
    g.textAlign = 'right';
    g.fillStyle = '#1b1d22';
    g.font = '600 32px Georgia, serif';
    g.fillText(o.title, right, avail + 80, max);
    g.fillStyle = '#6b6760';
    g.font = '22px system-ui, sans-serif';
    g.fillText(o.subtitle, right, avail + 116, max);
    g.textAlign = 'left';
  };
  draw();
  const stream = out.captureStream(30);
  const type = videoType();
  const rec = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 2_500_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<Blob>((res) => (rec.onstop = () => res(new Blob(chunks, { type: (rec.mimeType || type || 'video/webm').split(';')[0] }))));
  rec.start(250);
  const t0 = performance.now();
  await new Promise<void>((res) => {
    const tick = () => {
      draw();
      const p = (performance.now() - t0) / ms;
      o.onProgress?.(Math.min(1, p));
      if (p >= 1) return res();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  rec.stop();
  stream.getTracks().forEach((t) => t.stop());
  return done;
}
