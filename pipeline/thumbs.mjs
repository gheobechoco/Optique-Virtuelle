// Génère les photos produit (public/dressing/thumbs/) et les ancrages AR (manifest.json).
// Prérequis : `npx vite --port 5199` lancé à la racine du projet.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

// Playwright installé globalement (NODE_PATH) ou localement
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = new URL('../public/dressing/', import.meta.url).pathname;
const manifest = JSON.parse(readFileSync(ROOT + 'manifest.json', 'utf8'));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.goto('http://localhost:5199/pipeline/thumbs.html');
await page.waitForFunction('window.ready');
for (const g of manifest.garments) {
  const { url, pts } = await page.evaluate(([f, j]) => window.shoot(f, j), [g.file, manifest.joints[g.shape]]);
  const rel = `thumbs/${g.shape}/${g.id}.webp`;
  mkdirSync(ROOT + `thumbs/${g.shape}`, { recursive: true });
  writeFileSync(ROOT + rel, Buffer.from(url.split(',')[1], 'base64'));
  g.thumb = rel;
  g.points = pts; // pixels dans la photo (480 × 600)
}
// Portraits des avatars en tenue de base (brassière et shorty côtelés / t-shirt chiné et short),
// pieds nus, comme une planche de personnage en studio
const BASE = {
  female: ['brassiere-cotelee', 'shorty-cotele'],
  male: ['tee-chine-homme', 'short-jersey-homme'],
};
mkdirSync(ROOT + 'portraits', { recursive: true });
for (const a of manifest.avatars) {
  const gs = BASE[a.shape].map((id) => manifest.garments.find((g) => g.id === id && g.shape === a.shape));
  const hides = [...new Set(gs.flatMap((g) => g.hides))];
  const url = await page.evaluate(([f, files, h]) => window.portrait(f, files, h), [a.file, gs.map((g) => g.file), hides]);
  writeFileSync(ROOT + `portraits/${a.id}.webp`, Buffer.from(url.split(',')[1], 'base64'));
}
// Photos des looks pour le défilé (src/data/looks.json)
const looks = JSON.parse(readFileSync(new URL('../src/data/looks.json', import.meta.url), 'utf8'));
mkdirSync(ROOT + 'looks', { recursive: true });
for (const look of looks) {
  const av = manifest.avatars.find((a) => a.id === look.avatar);
  const gs = look.items.map((id) => manifest.garments.find((g) => g.id === id && g.shape === look.shape)).filter(Boolean);
  const hides = [...new Set(gs.flatMap((g) => g.hides))];
  const url = await page.evaluate(([f, files, h]) => window.lookShot(f, files, h), [av.file, gs.map((g) => g.file), hides]);
  writeFileSync(ROOT + `looks/${look.id}.webp`, Buffer.from(url.split(',')[1], 'base64'));
}
console.log(`${looks.length} photos de looks générées`);

writeFileSync(ROOT + 'manifest.json', JSON.stringify(manifest));
console.log(`${manifest.garments.length} photos produit générées`);
await browser.close();
