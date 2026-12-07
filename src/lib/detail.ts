import * as THREE from 'three';

/**
 * Micro-relief généré dans le navigateur (aucun fichier à télécharger) :
 * le grain du tissage pour les vêtements, les pores pour la peau.
 * Invisibles de loin (mipmaps), ils changent tout de près : la lumière accroche les fils et la peau n'est plus lisse comme du plastique.
 */

/** Carte de hauteurs → carte de normales (tuile qui se répète sans couture). */
function normalMap(size: number, height: (x: number, y: number) => number, strength: number): THREE.DataTexture {
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = height(x, y);
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      data[i] = Math.round((-dx / l * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round((-dy / l * 0.5 + 0.5) * 255);
      data[i + 2] = Math.round((1 / l * 0.5 + 0.5) * 255);
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/** Hasard déterministe (même résultat à chaque chargement). */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let weaveTex: THREE.DataTexture | null = null;
/** Toile (armure unie) : fils de chaîne et de trame qui passent dessus/dessous, avec de petites irrégularités. */
export function weave(): THREE.DataTexture {
  if (weaveTex) return weaveTex;
  const size = 128, threads = 16, p = size / threads;
  const r = rng(7);
  const jitter = Array.from({ length: threads * 2 }, () => 0.8 + r() * 0.4); // épaisseur inégale des fils
  weaveTex = normalMap(size, (x, y) => {
    const ix = Math.floor(x / p), iy = Math.floor(y / p);
    const fx = (x % p) / p, fy = (y % p) / p;
    const warpOnTop = (ix + iy) % 2 === 0;
    const warp = Math.sin(Math.PI * fx) * jitter[ix] * (0.6 + 0.4 * Math.sin(Math.PI * fy));
    const weft = Math.sin(Math.PI * fy) * jitter[threads + iy] * (0.6 + 0.4 * Math.sin(Math.PI * fx));
    return warpOnTop ? Math.max(warp, weft * 0.7) : Math.max(weft, warp * 0.7);
  }, 1.6);
  return weaveTex;
}

let poresTex: THREE.DataTexture | null = null;
/** Peau : pores (petits creux) et grain fin. */
export function pores(): THREE.DataTexture {
  if (poresTex) return poresTex;
  const size = 256;
  const r = rng(11);
  const h = new Float32Array(size * size);
  for (let i = 0; i < h.length; i++) h[i] = r() * 0.25; // grain
  for (let n = 0; n < 900; n++) { // pores
    const cx = r() * size, cy = r() * size, rad = 0.8 + r() * 1.4;
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
      const d = Math.hypot(x, y) / rad;
      if (d < 1) {
        const X = (Math.floor(cx) + x + size) % size, Y = (Math.floor(cy) + y + size) % size;
        h[Y * size + X] -= (1 - d * d) * 0.9;
      }
    }
  }
  poresTex = normalMap(size, (x, y) => h[y * size + x], 1.2);
  return poresTex;
}

/** Ajoute le grain du tissu à un matériau de vêtement (sans écraser un relief déjà modélisé). */
export function addWeave(mat: THREE.MeshStandardMaterial, repeat = 70) {
  if (mat.normalMap) return;
  const t = weave().clone();
  t.repeat.set(repeat, repeat);
  t.needsUpdate = true;
  mat.normalMap = t;
  mat.normalScale.set(0.45, 0.45);
}

/** Ajoute les pores à la peau. */
export function addPores(mat: THREE.MeshStandardMaterial, repeat = 48) {
  if (mat.normalMap) return;
  const t = pores().clone();
  t.repeat.set(repeat, repeat);
  t.needsUpdate = true;
  mat.normalMap = t;
  mat.normalScale.set(0.22, 0.22);
}
