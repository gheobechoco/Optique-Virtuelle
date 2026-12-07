/**
 * « Mon code mesures » : le carnet de mesures écrit dans un lien (après le « # », jamais envoyé au serveur)
 * et affiché en QR code. N'importe quel tailleur le scanne avec l'appareil photo de son téléphone.
 */
import qrcode from 'qrcode-generator';
import { dataLink, decodeData } from './lien';
import { MEASURE_KEYS, type Measures } from './sizing';

export interface CodeMesures {
  k: 'mes';
  /** Prénom affiché au tailleur (facultatif). */
  n?: string;
  m: Measures;
}

/** Ne garde que les mesures remplies et les informations utiles (lien plus court, QR plus lisible). */
export function compact(m: Measures): Measures {
  const out: Measures = {};
  for (const k of MEASURE_KEYS) if (m[k]) out[k] = m[k];
  if (m.source) out.source = m.source;
  if (m.by) out.by = m.by;
  if (m.date) out.date = m.date;
  if (m.fit) out.fit = m.fit;
  return out;
}

export const hasMeasures = (m: Measures) => MEASURE_KEYS.some((k) => !!m[k]);

export const codeLink = (m: Measures, nom?: string) => dataLink('mesures', { k: 'mes', ...(nom?.trim() ? { n: nom.trim() } : {}), m: compact(m) } satisfies CodeMesures);

export function readCode(data: string): CodeMesures | null {
  const d = decodeData<CodeMesures>(data);
  return d && d.k === 'mes' && d.m && typeof d.m === 'object' && hasMeasures(d.m) ? d : null;
}

/** Mesures prises il y a plus de 6 mois : le corps a pu changer. */
export const isOld = (date?: string, now = Date.now()) => !!date && now - Date.parse(date) > 182 * 86_400_000;

/** Matrice du QR code (niveau de correction M : lisible même un peu abîmé ou sur un écran qui brille). */
export function qrMatrix(text: string): boolean[][] {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)));
}

/** Chemin SVG des modules noirs (une seule forme, rendu net à toutes les tailles). */
export function qrPath(mat: boolean[][]): string {
  let d = '';
  mat.forEach((row, r) => row.forEach((dark, c) => { if (dark) d += `M${c} ${r}h1v1h-1z`; }));
  return d;
}

/**
 * Carte image (PNG) à enregistrer ou envoyer : titre, QR code, informations de prise.
 * Fond blanc et QR noir quel que soit le thème : c'est ce que les lecteurs de QR lisent le mieux.
 */
export function drawCard(mat: boolean[][], lines: { title: string; sub: string; scan: string }): HTMLCanvasElement {
  const W = 720, H = 960, pad = 60, cell = Math.floor((W - pad * 2) / (mat.length + 8));
  const size = cell * (mat.length + 8); // 4 modules de marge blanche de chaque côté
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#f6f1e9';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#1e3a5f';
  g.fillRect(0, 0, W, 14);
  g.textAlign = 'center';
  g.fillStyle = '#1b1b1f';
  g.font = '700 44px system-ui, sans-serif';
  g.fillText(lines.title, W / 2, 104, W - pad * 2);
  g.fillStyle = '#5b5b66';
  g.font = '28px system-ui, sans-serif';
  g.fillText(lines.sub, W / 2, 150, W - pad * 2);
  const x0 = (W - size) / 2, y0 = 190;
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.roundRect(x0, y0, size, size, 24);
  g.fill();
  g.fillStyle = '#000000';
  mat.forEach((row, r) => row.forEach((dark, c) => { if (dark) g.fillRect(x0 + (c + 4) * cell, y0 + (r + 4) * cell, cell, cell); }));
  g.fillStyle = '#1b1b1f';
  g.font = '600 30px system-ui, sans-serif';
  g.fillText(lines.scan, W / 2, y0 + size + 60, W - pad * 2);
  g.fillStyle = '#8a8a94';
  g.font = '24px system-ui, sans-serif';
  g.fillText('Optique Virtuelle', W / 2, H - 40);
  return cv;
}
