// Optimise les .glb générés par Blender (pipeline/out → public/dressing) :
// textures WebP redimensionnées, géométrie compressée meshopt. Les maillages ne sont
// PAS fusionnés : chaque zone du corps doit rester masquable individuellement.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

const SRC = new URL('./out/', import.meta.url).pathname;
const DST = new URL('../public/dressing/', import.meta.url).pathname;
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));

let before = 0, after = 0;
for (const file of walk(SRC)) {
  const out = join(DST, relative(SRC, file));
  mkdirSync(dirname(out), { recursive: true });
  if (!file.endsWith('.glb')) { cpSync(file, out); continue; }
  // Avatars 2048 px ; vêtements 1024 ; version « miroir 3D » 512 (affichée petite, chargée sur mobile)
  const size = file.includes('/avatars/') ? '2048' : file.includes('/garments-ar/') ? '512' : '1024';
  execFileSync('npx', ['gltf-transform', 'optimize', file, out,
    '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', size,
    '--join', 'false', '--flatten', 'false', '--instance', 'false', '--palette', 'false', '--simplify', 'false'], { stdio: 'ignore' });
  before += statSync(file).size; after += statSync(out).size;
}
console.log(`Garde-robe optimisée : ${(before / 1e6).toFixed(1)} Mo → ${(after / 1e6).toFixed(1)} Mo`);
