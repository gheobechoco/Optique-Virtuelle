// Audit visuel d'Optique Virtuelle : captures + erreurs JS sur les pages principales.
// Usage : node smoke.cjs [url=http://localhost:4173/] [dossier=./audit]
// Prérequis : `npm run build && npx vite preview` (port 4173). Playwright global : NODE_PATH=$(npm root -g)
const { chromium } = require('playwright');
const fs = require('fs');

const BASE = (process.argv[2] || 'http://localhost:4173/').replace(/#.*$/, '');
const OUT = process.argv[3] || 'audit';
fs.mkdirSync(OUT, { recursive: true });

const PAGES = [
  { hash: '', name: 'defile', ready: '.rw-stage img' },
  { hash: '#cabine', name: 'cabine', ready: '.real-photo img' },
  { hash: '#cabine', name: 'cabine-3d', ready: '.dr-stage canvas', wait3d: true, mode: '3d' },
  { hash: '#shop', name: 'collection' },
  { hash: '#coach', name: 'styliste' },
  { hash: '#ai', name: 'essayage-ia' },
  { hash: '#admin', name: 'admin' },
];
const VIEWPORTS = [
  { name: 'desktop', viewport: { width: 1440, height: 900 } },
  { name: 'mobile', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
];

(async () => {
  // SwiftShader : WebGL logiciel, indispensable sans GPU
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const problems = [];
  for (const vp of VIEWPORTS) {
    const ctx = await browser.newContext({ ...vp, locale: 'fr-FR', name: undefined });
    for (const pg of PAGES) {
      const page = await ctx.newPage();
      const tag = `${vp.name}/${pg.name}`;
      page.on('pageerror', (e) => problems.push(`[${tag}] ERREUR JS ${e.message}`));
      page.on('console', (m) => m.type() === 'error' && problems.push(`[${tag}] console ${m.text().slice(0, 200)}`));
      try {
        // Mode de la cabine forcé avant le chargement (réaliste par défaut, 3D pour l'entrée « cabine-3d »)
        await page.addInitScript((m) => { try { localStorage.setItem('ov-cabine-mode', m); } catch { /* */ } }, pg.mode ?? 'real');
        await page.goto(BASE + pg.hash, { waitUntil: 'load' });
        if (pg.ready) await page.waitForSelector(pg.ready, { timeout: 60000 });
        if (pg.wait3d) {
          await page.waitForFunction(() => document.querySelector('.dr-stage') && !document.querySelector('.stage-loading'), null, { timeout: 120000 });
          await page.waitForTimeout(4000); // apparition progressive des vêtements
        } else {
          await page.waitForTimeout(2000);
        }
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        if (overflow) problems.push(`[${tag}] défilement horizontal (contenu plus large que l'écran)`);
        await page.screenshot({ path: `${OUT}/${vp.name}-${pg.name}.png` });
      } catch (e) {
        problems.push(`[${tag}] ÉCHEC ${e.message.split('\n')[0]}`);
      }
      await page.close();
    }
    await ctx.close();
  }
  await browser.close();
  console.log(`Captures dans ${OUT}/`);
  console.log(problems.length ? problems.join('\n') : 'Aucune erreur détectée.');
  process.exit(problems.some((p) => /ERREUR JS|ÉCHEC/.test(p)) ? 1 : 0);
})();
