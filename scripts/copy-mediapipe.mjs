// Copie le moteur WASM de MediaPipe dans public/ pour l'héberger avec le site
// (pas de dépendance à un CDN tiers, fonctionne hors-ligne une fois mis en cache).
import { copyFileSync, mkdirSync } from 'node:fs';

const from = new URL('../node_modules/@mediapipe/tasks-vision/wasm/', import.meta.url);
const to = new URL('../public/mediapipe/wasm/', import.meta.url);
mkdirSync(to, { recursive: true });
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) copyFileSync(new URL(f, from), new URL(f, to));
console.log('MediaPipe WASM copié dans public/mediapipe/wasm');
