// Pré-génère les essayages réalistes (mode « Réaliste » de la cabine) : chaque mannequin photo de
// public/mannequins/ habillé par IDM-VTON avec la photo de chaque pièce demandée.
// Résultats : public/mannequins/essayages/<mannequin>/<id>.webp + index.json (lu par la cabine).
// Hauts uniquement : le modèle gratuit (IDM-VTON) n'habille que le haut du corps (une robe deviendrait un haut).
//
// Usage : NODE_USE_ENV_PROXY=1 node pipeline/essayages.mjs amara:crop-wax-medaillons,pull-kente kofi:chemise-bogolan
// (dans un conteneur avec proxy ; ailleurs, NODE_USE_ENV_PROXY est inutile). Un jeton Hugging Face
// facultatif (HF_TOKEN) donne un quota GPU personnel. Les pièces déjà générées sont ignorées (--force pour refaire).
import { Client, handle_file } from '@gradio/client';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const ROOT = new URL('../', import.meta.url).pathname;
const SHAPE = { amara: 'female', kofi: 'male' };
const force = process.argv.includes('--force');
const jobs = process.argv.slice(2).filter((a) => !a.startsWith('--'));

// Données commerciales (description pour l'IA, photo catalogue) lues dans src/data/wardrobe.ts
const src = readFileSync(ROOT + 'src/data/wardrobe.ts', 'utf8');
const defs = new Map([...src.matchAll(/\['([^']+)', '(\w+)', '[^']*', \d+, '(?:[^'\\]|\\.)*', '([^']*)'/g)].map((m) => [m[1], m[3]]));
const photos = new Map([...src.matchAll(/'(female|male)\/([^']+)': '(collection\/[^']+)'/g)].map((m) => [`${m[1]}/${m[2]}`, m[3]]));
const manifest = JSON.parse(readFileSync(ROOT + 'public/dressing/manifest.json', 'utf8'));

// Photo du vêtement : vraie photo produit si elle existe, sinon le visuel détouré (fond blanc)
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const page = await browser.newPage();
async function flatOnWhite(file) {
  const b64 = readFileSync(file).toString('base64');
  const type = file.endsWith('.webp') ? 'image/webp' : file.endsWith('.png') ? 'image/png' : 'image/jpeg';
  const out = await page.evaluate(async ([d, t]) => {
    const img = new Image();
    img.src = `data:${t};base64,${d}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0);
    return c.toDataURL('image/jpeg', 0.92).split(',')[1];
  }, [b64, type]);
  return new Blob([Buffer.from(out, 'base64')], { type: 'image/jpeg' });
}

const indexFile = ROOT + 'public/mannequins/essayages/index.json';
const index = existsSync(indexFile) ? JSON.parse(readFileSync(indexFile, 'utf8')) : {};
const token = process.env.HF_TOKEN?.startsWith('hf_') ? { token: process.env.HF_TOKEN } : {};
const client = await Client.connect('yisol/IDM-VTON', token);

for (const job of jobs) {
  const [who, list] = job.split(':');
  const shape = SHAPE[who];
  const person = new Blob([readFileSync(`${ROOT}public/mannequins/${who}.jpg`)], { type: 'image/jpeg' });
  mkdirSync(`${ROOT}public/mannequins/essayages/${who}`, { recursive: true });
  for (const id of list.split(',')) {
    const key = `${shape}/${id}`;
    if (index[who]?.[key] && !force) { console.log('déjà fait', who, id); continue; }
    const g = manifest.garments.find((x) => x.id === id && x.shape === shape);
    // Photo catalogue d'abord ; si l'IA échoue (ex. photo portée par une personne), visuel détouré de la pièce
    const sources = [...(photos.has(key) ? [ROOT + 'public/' + photos.get(key)] : []), ROOT + 'public/dressing/' + g.thumb];
    const t0 = Date.now();
    try {
      let res, lastErr;
      for (const garmentFile of sources) {
        try {
          res = await client.predict('/tryon', {
            dict: { background: handle_file(person), layers: [], composite: null },
            garm_img: handle_file(await flatOnWhite(garmentFile)),
            garment_des: defs.get(id) || id, is_checked: true, is_checked_crop: false, denoise_steps: 30, seed: 42,
          });
          break;
        } catch (e) { lastErr = e; }
      }
      if (!res) throw lastErr;
      const o = res.data[0];
      const png = Buffer.from(await (await fetch(typeof o === 'string' ? o : o.url)).arrayBuffer());
      // WebP compact via le navigateur
      const webp = await page.evaluate(async (d) => {
        const img = new Image(); img.src = `data:image/png;base64,${d}`; await img.decode();
        const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
        c.getContext('2d').drawImage(img, 0, 0);
        return c.toDataURL('image/webp', 0.86).split(',')[1];
      }, png.toString('base64'));
      writeFileSync(`${ROOT}public/mannequins/essayages/${who}/${id}.webp`, Buffer.from(webp, 'base64'));
      (index[who] ??= {})[key] = `${who}/${id}.webp`;
      writeFileSync(indexFile, JSON.stringify(index, null, 1) + '\n');
      console.log('✓', who, id, `${Math.round((Date.now() - t0) / 1000)} s`);
    } catch (e) {
      console.log('✗', who, id, e?.title ?? e?.message ?? e);
    }
  }
}
await browser.close();
process.exit(0);
