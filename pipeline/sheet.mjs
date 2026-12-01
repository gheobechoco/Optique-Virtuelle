// Planches face / 3/4 / dos d'avatars (contrôle visuel de la morphologie).
// Usage : node pipeline/sheet.mjs <dossier> [avatar:piece1,piece2 ...]   (serveur `npx vite --port 5199` requis)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
// SHEET_DIR : dossier (relatif à la racine du projet) contenant manifest.json et les .glb (défaut : public/dressing)
const DIR = (process.env.SHEET_DIR || 'public/dressing').replace(/\/$/, '');
const ROOT = new URL(`../${DIR}/`, import.meta.url).pathname;
const manifest = JSON.parse(readFileSync(ROOT + 'manifest.json', 'utf8'));
const [out = 'sheets', ...specs] = process.argv.slice(2);
const jobs = specs.length ? specs : ['amara:brassiere-cotelee,shorty-cotele', 'kofi:tee-chine-homme,short-jersey-homme'];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.goto('http://localhost:5199/pipeline/thumbs.html');
await page.waitForFunction('window.ready');
for (const spec of jobs) {
  const [id, list = ''] = spec.split(':');
  const a = manifest.avatars.find((x) => x.id === id);
  const gs = list.split(',').filter(Boolean).map((g) => manifest.garments.find((x) => x.id === g && x.shape === a.shape)).filter(Boolean);
  const hides = [...new Set(gs.flatMap((g) => g.hides))];
  const url = await page.evaluate(([f, files, h, d]) => window.sheet(f, files, h, d), [a.file, gs.map((g) => g.file), hides, `/${DIR}/`]);
  const name = `${out}/${id}${list ? '-' + gs.map((g) => g.id).join('+') : ''}.png`;
  writeFileSync(name, Buffer.from(url.split(',')[1], 'base64'));
  console.log(name);
}
await browser.close();
