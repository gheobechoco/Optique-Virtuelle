/**
 * « Ma silhouette » : ajuste la morphologie de l'avatar 3D (taille, carrure, poitrine, taille, ventre,
 * hanches, cuisses, bras, corpulence) et les couleurs (peau, cheveux), à la manière des avatars Bitmoji,
 * mais pour essayer des vêtements : le corps ET les vêtements portés subissent la même déformation,
 * donc les vêtements suivent toujours le corps (jamais de peau qui traverse, jamais de personnage dévêtu).
 *
 * Principe : les avatars sont des maillages statiques (sans squelette ni « morph targets »).
 * On analyse une fois le corps (largeur du torse, position des bras, entrejambe…), puis chaque sommet
 * est déplacé par une fonction continue de sa position : mise à l'échelle autour de l'axe du torse,
 * des jambes ou des bras selon la zone, avec des bandes en cloche (poitrine, taille, hanches…).
 */
import * as THREE from 'three';
import type { Shape } from '../data/wardrobe';
import manifest from '../../public/dressing/manifest.json';

/* ———————————————————— Réglages ———————————————————— */

export interface Morph {
  /** Taille en cm (null : celle de l'avatar). */
  height: number | null;
  shoulders: number;
  chest: number;
  bust: number;
  waist: number;
  belly: number;
  hips: number;
  thighs: number;
  arms: number;
  /** Corpulence générale (épaissit tout le corps sauf tête, mains et pieds). */
  build: number;
}
export type MorphKey = Exclude<keyof Morph, 'height'>;

export const NEUTRAL: Morph = { height: null, shoulders: 1, chest: 1, bust: 1, waist: 1, belly: 1, hips: 1, thighs: 1, arms: 1, build: 1 };

/** Bornes des curseurs (facteurs) : assez larges pour couvrir du très mince au très fort sans casser le maillage. */
export const RANGES: Record<MorphKey, [number, number]> = {
  build: [0.82, 1.3],
  shoulders: [0.9, 1.15],
  chest: [0.85, 1.25],
  bust: [0.8, 1.35],
  waist: [0.8, 1.4],
  belly: [0.85, 1.5],
  hips: [0.85, 1.35],
  thighs: [0.82, 1.35],
  arms: [0.85, 1.35],
};
export const HEIGHT_RANGE: Record<Shape, [number, number]> = { female: [145, 190], male: [155, 205] };

/** Curseurs proposés selon la silhouette (la poitrine « bonnet » n'a de sens que pour les femmes). */
export const SLIDERS: Record<Shape, MorphKey[]> = {
  female: ['build', 'shoulders', 'bust', 'waist', 'belly', 'hips', 'thighs', 'arms'],
  male: ['build', 'shoulders', 'chest', 'waist', 'belly', 'hips', 'thighs', 'arms'],
};

/** Silhouettes types (comme les « types de corps » des avatars Bitmoji), en un toucher. */
export const PRESETS: Record<Shape, { id: string; m: Partial<Morph> }[]> = {
  female: [
    { id: 'mince', m: { build: 0.88, bust: 0.9, waist: 0.9, hips: 0.92, thighs: 0.9, arms: 0.92 } },
    { id: 'moyenne', m: {} },
    { id: 'sablier', m: { bust: 1.15, waist: 0.9, hips: 1.15, thighs: 1.05 } },
    { id: 'poire', m: { shoulders: 0.96, bust: 0.95, waist: 0.98, hips: 1.2, thighs: 1.15 } },
    { id: 'pomme', m: { bust: 1.08, waist: 1.18, belly: 1.25, hips: 1.0, arms: 1.06 } },
    { id: 'pulpeuse', m: { build: 1.1, bust: 1.2, waist: 1.05, belly: 1.08, hips: 1.2, thighs: 1.15, arms: 1.1 } },
    { id: 'forte', m: { build: 1.22, bust: 1.2, waist: 1.2, belly: 1.3, hips: 1.18, thighs: 1.15, arms: 1.15 } },
  ],
  male: [
    { id: 'mince', m: { build: 0.88, shoulders: 0.96, chest: 0.92, waist: 0.9, thighs: 0.9, arms: 0.9 } },
    { id: 'moyen', m: {} },
    { id: 'athletique', m: { shoulders: 1.1, chest: 1.12, waist: 0.92, belly: 0.9, thighs: 1.08, arms: 1.15 } },
    { id: 'costaud', m: { build: 1.12, shoulders: 1.08, chest: 1.12, waist: 1.08, belly: 1.08, arms: 1.12, thighs: 1.08 } },
    { id: 'ventre', m: { waist: 1.2, belly: 1.4, hips: 1.04 } },
    { id: 'fort', m: { build: 1.22, shoulders: 1.05, chest: 1.15, waist: 1.25, belly: 1.35, hips: 1.12, thighs: 1.12, arms: 1.15 } },
  ],
};

export const isNeutral = (m: Morph) => m.height === null && (Object.keys(RANGES) as MorphKey[]).every((k) => Math.abs(m[k] - 1) < 1e-3);
export const clampKey = (k: MorphKey, v: number) => Math.min(RANGES[k][1], Math.max(RANGES[k][0], v));

/* ———————————————————— Couleurs ———————————————————— */

/** Teintes de peau (du plus foncé au plus clair) ; null : la peau d'origine de l'avatar. */
export const SKIN_TONES = ['#3b2219', '#5a3424', '#7a4a32', '#96603f', '#b07a52', '#c4916a', '#d3a27c', '#e0b593'];
export const HAIR_COLORS = ['#0f0c0b', '#3a241a', '#6b4128', '#9a6b3f', '#d4b07a', '#8e2f22', '#7d7d82', '#e9e4dc', '#5b2a6e', '#1f4f8f'];

/* ———————————————————— Analyse du corps ———————————————————— */

type Joints = Record<'shoulderL' | 'hipL' | 'kneeL' | 'ankleL' | 'neck' | 'head', [number, number, number]>;
const JOINTS = (manifest as unknown as { joints: Record<Shape, Joints> }).joints;

const BIN = 0.02;
const NB = 120; // 0 → 2,40 m

export interface Profile {
  shape: Shape;
  j: Joints;
  /** Par tranche de 2 cm : demi-largeur du torse à hauteur des bras (NaN : bras collés ou absents). */
  edge: Float32Array;
  /** Axe du bras (|x|, z) par tranche. */
  armX: Float32Array;
  armZ: Float32Array;
  /** Centre avant/arrière (z) du torse par tranche. */
  zc: Float32Array;
  crotch: number;
  armpit: number;
  handLow: number;
  /** Tours de référence de l'avatar (cm) : poitrine, taille, hanches. */
  base: { chest: number; waist: number; hips: number };
  /** Hauteurs des bandes (m). */
  y: { chest: number; bust: number; waist: number; belly: number; hips: number; thighs: number };
}

/** Matrice d'un objet relativement à un ancêtre (sans dépendre de matrixWorld, pas encore à jour au montage). */
function relMatrix(o: THREE.Object3D, root: THREE.Object3D) {
  const m = new THREE.Matrix4();
  for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent) {
    p.updateMatrix();
    m.premultiply(p.matrix);
  }
  return m;
}

const ramanujan = (a: number, b: number) => Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));

const profiles = new WeakMap<THREE.Object3D, Profile>();

/** Analyse (mise en cache) du corps d'un avatar : scène glTF d'origine, non modifiée. */
export function bodyProfile(scene: THREE.Object3D, shape: Shape): Profile {
  const hit = profiles.get(scene);
  if (hit) return hit;
  const j = JOINTS[shape];
  const bins: number[][][] = Array.from({ length: NB }, () => []);
  const v = new THREE.Vector3();
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.name.startsWith('body_')) return;
    const mat = relMatrix(mesh, scene);
    const pos = mesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mat);
      const b = Math.floor(v.y / BIN);
      if (b >= 0 && b < NB) bins[b].push([v.x, v.y, v.z]);
    }
  });

  const edge = new Float32Array(NB).fill(NaN);
  const armX = new Float32Array(NB).fill(NaN);
  const armZ = new Float32Array(NB).fill(NaN);
  const zc = new Float32Array(NB).fill(j.hipL[2]);
  const shoulderY = j.shoulderL[1], hipY = j.hipL[1];
  let crotch = hipY - 0.1, armpit = shoulderY - 0.1, handLow = hipY - 0.2;
  let armLow = Infinity, armHigh = -Infinity;

  for (let b = 0; b < NB; b++) {
    const pts = bins[b];
    if (pts.length < 8) continue;
    const y = (b + 0.5) * BIN;
    // Écart entre torse et bras : premier « trou » dans |x| au-delà de 7 cm du centre
    if (y > hipY - 0.35 && y < shoulderY - 0.02) {
      const xs = pts.map((p) => Math.abs(p[0])).sort((a, c) => a - c);
      for (let i = 1; i < xs.length; i++) {
        // (les petits trous < 1,6 cm viennent d'un maillage clairsemé, pas d'un vrai écart)
        if (xs[i] - xs[i - 1] > 0.016 && xs[i - 1] > 0.1 && xs[i - 1] < 0.32 && xs[xs.length - 1] > xs[i] + 0.03) {
          edge[b] = xs[i - 1];
          const arm = pts.filter((p) => Math.abs(p[0]) >= xs[i]);
          armX[b] = arm.reduce((s, p) => s + Math.abs(p[0]), 0) / arm.length;
          armZ[b] = arm.reduce((s, p) => s + p[2], 0) / arm.length;
          armLow = Math.min(armLow, y);
          armHigh = Math.max(armHigh, y);
          break;
        }
      }
    }
    // Centre z du torse (zone centrale, hors bras et mains)
    const mid = pts.filter((p) => Math.abs(p[0]) < 0.1);
    if (mid.length) {
      let lo = Infinity, hi = -Infinity;
      for (const p of mid) { lo = Math.min(lo, p[2]); hi = Math.max(hi, p[2]); }
      zc[b] = (lo + hi) / 2;
    }
  }
  if (armHigh > 0) armpit = armHigh;
  if (armLow < Infinity) {
    // Le bout des doigts descend un peu sous le dernier écart net : on prolonge la zone du bras
    const b0 = Math.floor(armLow / BIN);
    for (let b = b0 - 5; b < b0; b++) if (b >= 0) { edge[b] = edge[b0]; armX[b] = armX[b0]; armZ[b] = armZ[b0]; }
    handLow = armLow - 0.04;
  }
  // Tranches sans écart détecté entre deux tranches avec écart : on reprend la voisine (bras continu)
  for (let b = Math.floor(handLow / BIN); b <= Math.floor(armpit / BIN); b++) {
    if (!Number.isNaN(edge[b])) continue;
    let k = 1;
    while (k < 6 && Number.isNaN(edge[b - k]) && Number.isNaN(edge[b + k])) k++;
    const src = !Number.isNaN(edge[b - k]) ? b - k : b + k;
    if (Number.isNaN(edge[src])) continue;
    edge[b] = edge[src];
    armX[b] = armX[src];
    armZ[b] = armZ[src];
  }
  // Entrejambe : plus haute tranche sous les hanches sans aucun point près de l'axe
  for (let b = Math.floor(hipY / BIN); b > 10; b--) {
    if (bins[b].length > 8 && !bins[b].some((p) => Math.abs(p[0]) < 0.012)) { crotch = (b + 1) * BIN; break; }
  }

  const y = {
    chest: shoulderY - 0.12,
    bust: shoulderY - (shape === 'female' ? 0.14 : 0.12),
    waist: hipY + 0.45 * (shoulderY - hipY),
    belly: hipY + 0.32 * (shoulderY - hipY),
    hips: hipY - 0.02,
    thighs: crotch - 0.12,
  };
  // Tours de référence : ellipse (demi-largeur, demi-profondeur) du torse à chaque hauteur
  const girth = (yy: number) => {
    const b = Math.floor(yy / BIN);
    const pts = [b - 1, b, b + 1].flatMap((k) => bins[k] ?? []);
    if (Number.isNaN(edge[b])) return 0;
    const lim = edge[b] + 0.004;
    const t = pts.filter((p) => Math.abs(p[0]) <= lim);
    if (!t.length) return 0;
    let ax = 0, lo = Infinity, hi = -Infinity;
    for (const p of t) { ax = Math.max(ax, Math.abs(p[0])); lo = Math.min(lo, p[2]); hi = Math.max(hi, p[2]); }
    return Math.round(ramanujan(ax, (hi - lo) / 2) * 100);
  };
  // Hanches : tour le plus large autour de l'articulation
  let hips = 0;
  for (let yy = hipY - 0.12; yy <= hipY + 0.04; yy += BIN) hips = Math.max(hips, girth(yy));
  const p: Profile = {
    shape, j, edge, armX, armZ, zc, crotch, armpit, handLow, y,
    // Poitrine : sous l'aisselle (au-dessus, bras et torse se touchent et ne se séparent pas)
    base: { chest: girth(Math.min(y.bust, armpit - 0.03)), waist: girth(y.waist), hips },
  };
  profiles.set(scene, p);
  return p;
}

/* ———————————————————— Déformation ———————————————————— */

const gauss = (y: number, c: number, s: number) => Math.exp(-((y - c) * (y - c)) / (2 * s * s));
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const at = (arr: Float32Array, y: number) => {
  const b = Math.min(NB - 1, Math.max(0, Math.floor(y / BIN)));
  return arr[b];
};

/** Fabrique la fonction de déformation (racine de l'avatar → racine de l'avatar). */
export function deformer(p: Profile, m: Morph, avatarHeight: number) {
  const { j } = p;
  const neckY = j.neck[1], shoulderY = j.shoulderL[1], shoulderX = j.shoulderL[0];
  const ankleY = j.ankleL[1];
  const h = m.height ? m.height / 100 / avatarHeight : 1;
  const bust = p.shape === 'female' ? m.bust : 1;
  const chest = m.chest;

  /** Facteur de tour (forme) du torse à la hauteur y, hors corpulence. */
  const shapeAt = (y: number) =>
    1 + (chest - 1) * gauss(y, p.y.chest, 0.07)
      + (m.waist - 1) * gauss(y, p.y.waist, 0.06)
      + (m.hips - 1) * gauss(y, p.y.hips, 0.075)
      + (m.belly - 1) * 0.3 * gauss(y, p.y.belly, 0.07);
  /** Corpulence, nulle sur la tête et estompée vers les pieds. */
  const buildAt = (y: number) => 1 + (m.build - 1) * (1 - smooth(neckY - 0.06, neckY + 0.02, y)) * smooth(ankleY + 0.02, ankleY + 0.16, y);
  /** Carrure : élargit le haut du torse (aisselles → épaules), pas le cou. */
  const shoulderW = (y: number) => smooth(p.armpit - 0.1, p.armpit, y) * (1 - smooth(shoulderY + 0.02, neckY, y));

  // Axe d'une jambe (hanche → genou → cheville)
  const legAxis = (y: number): [number, number] => {
    const [hx, hy, hz] = j.hipL, [kx, ky, kz] = j.kneeL, [ax, ay, az] = j.ankleL;
    if (y >= ky) { const t = Math.min(1, (y - ky) / (hy - ky)); return [lerp(kx, hx, t), lerp(kz, hz, t)]; }
    const t = Math.max(0, (y - ay) / (ky - ay));
    return [lerp(ax, kx, t), lerp(az, kz, t)];
  };

  return (v: THREE.Vector3) => {
    const { x, y, z } = v;
    const s = x < 0 ? -1 : 1;
    const ax = Math.abs(x);
    const zC = at(p.zc, y);
    const g = shapeAt(y);
    const bld = buildAt(y);

    // Limite torse / bras : au-delà, on ne met plus à l'échelle mais on translate (le bras suit le flanc).
    // Transition continue : une jupe large près de la main ne fait pas de pli.
    const e0 = at(p.edge, y);
    const hasArm = !Number.isNaN(e0) && y < p.armpit + 0.02;
    const up = smooth(p.armpit - 0.08, p.armpit + 0.02, y);
    const E = hasArm ? lerp(e0, 0.5, up) : 0.5;
    const aX = hasArm ? at(p.armX, y) : 0;
    const aZ = hasArm ? at(p.armZ, y) : 0;
    const armW = hasArm ? smooth(E, (E + aX) / 2, ax) * (1 - up) : 0;

    // Torse : mise à l'échelle autour de l'axe central (bornée à la largeur du torse)
    const sh = 1 + (m.shoulders - 1) * shoulderW(y);
    const K = g * bld * sh;
    const front = smooth(zC - 0.01, zC + 0.06, z);
    const bustK = 1 + (bust - 1) * gauss(y, p.y.bust, 0.045) * front;
    const bellyK = 1 + (m.belly - 1) * gauss(y, p.y.belly, 0.075) * front;
    let tx = ax + Math.min(ax, E) * (K - 1);
    let tz = zC + (z - zC) * g * bld * bustK * bellyK;
    if (armW > 0) {
      // Bras : carrure + épaisseur autour de son axe (mains épargnées)
      const k = (1 + (m.arms - 1) * smooth(p.handLow - 0.02, p.handLow + 0.14, y)) * (1 + (bld - 1) * 0.7);
      const shift = E * (g * bld - 1) + shoulderX * (m.shoulders - 1); // le bras suit le flanc et l'épaule
      const armX = aX + shift + (ax - aX) * k;
      const armZ = aZ + (z - aZ) * k;
      tx = lerp(tx, armX, armW);
      tz = lerp(tz, armZ, armW);
    }
    let nx = s * tx, nz = tz;

    // Jambes : sous l'entrejambe, épaisseur autour de l'axe de chaque jambe
    const wl = 1 - smooth(p.crotch - 0.1, p.crotch, y);
    if (wl > 0) {
      const [lx, lz] = legAxis(y);
      const k = (1 + (m.thighs - 1) * gauss(y, p.y.thighs, 0.13)) * bld;
      const axis = lx * g; // les hanches écartent les jambes
      // Entre l'axe et le centre : étirement linéaire (le centre reste au centre, pas de déchirure)
      const legX = ax < lx ? ax * (axis / lx) : axis + (ax - lx) * k;
      const legZ = lz + (z - lz) * k;
      nx = lerp(nx, s * legX, wl);
      nz = lerp(nz, legZ, wl);
    }
    // Taille : on étire le corps sous le cou ; la tête garde ses proportions
    const ny = y < neckY ? y * h : y + neckY * (h - 1);
    v.set(nx, ny, nz);
  };
}

/** Hauteur finale (m) de l'avatar une fois la taille appliquée. */
export const morphedHeight = (m: Morph | null, avatarHeight: number) => (m?.height ? m.height / 100 : avatarHeight);

/**
 * Applique la déformation à tous les maillages d'un objet (corps ou vêtement).
 * La géométrie d'origine (partagée par le cache glTF) n'est jamais modifiée : on en crée une copie de positions.
 */
export function applyMorph(root: THREE.Object3D, p: Profile | null, m: Morph | null, avatarHeight: number) {
  const f = p && m && !isNeutral(m) ? deformer(p, m, avatarHeight) : null;
  const v = new THREE.Vector3();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const ud = mesh.userData as { origGeo?: THREE.BufferGeometry };
    const orig = ud.origGeo ?? mesh.geometry;
    if (mesh.geometry !== orig) mesh.geometry.dispose();
    if (!f) {
      mesh.geometry = orig;
      return;
    }
    ud.origGeo = orig;
    const mat = relMatrix(mesh, root);
    const inv = mat.clone().invert();
    const src = orig.attributes.position;
    const out = new Float32Array(src.count * 3);
    for (let i = 0; i < src.count; i++) {
      v.fromBufferAttribute(src, i).applyMatrix4(mat);
      f(v);
      v.applyMatrix4(inv);
      out[i * 3] = v.x;
      out[i * 3 + 1] = v.y;
      out[i * 3 + 2] = v.z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setIndex(orig.index);
    for (const [name, attr] of Object.entries(orig.attributes)) if (name !== 'position') geo.setAttribute(name, attr);
    geo.setAttribute('position', new THREE.BufferAttribute(out, 3));
    for (const gr of orig.groups) geo.addGroup(gr.start, gr.count, gr.materialIndex);
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    mesh.geometry = geo;
  });
}

/* ———————————————————— Depuis le carnet de mesures ———————————————————— */

/**
 * Traduit les mesures (cm) en réglages : on résout les trois bandes (poitrine, taille, hanches)
 * qui se chevauchent pour que les tours obtenus correspondent aux mesures.
 */
export function fromMeasures(p: Profile, ms: { height?: number; chest?: number; waist?: number; hips?: number }, prev: Morph): Morph {
  const out: Morph = { ...prev, build: 1 };
  if (ms.height && ms.height > 100 && ms.height < 230) out.height = Math.round(ms.height);
  const want = [ms.chest ? ms.chest / p.base.chest : 0, ms.waist ? ms.waist / p.base.waist : 0, ms.hips ? ms.hips / p.base.hips : 0];
  const ys = [p.y.chest, p.y.waist, p.y.hips];
  const sig = [0.07, 0.06, 0.075];
  const fem = p.shape === 'female';
  // Système 3×3 : 1 + Σ (f_i − 1)·G_i(y_j) = cible_j (bandes inconnues = 1)
  const A = ys.map((yj) => ys.map((yi, i) => gauss(yj, yi, sig[i])));
  const known = want.map((w) => w > 0);
  const idx = [0, 1, 2].filter((i) => known[i]);
  if (idx.length) {
    const M = idx.map((r) => idx.map((c) => A[r][c]));
    const b = idx.map((r) => want[r] - 1);
    const x = solve(M, b);
    idx.forEach((k, n) => {
      const f = 1 + x[n];
      if (k === 0) {
        // Femmes : le tour de poitrine se répartit entre la cage thoracique et la poitrine (avant)
        out.chest = clampKey('chest', fem ? 1 + (f - 1) * 0.8 : f);
        if (fem) out.bust = clampKey('bust', 1 + (f - 1) * 0.7);
      }
      if (k === 1) out.waist = clampKey('waist', f);
      if (k === 2) out.hips = clampKey('hips', f);
    });
    // Ventre : accompagne un tour de taille plus fort que la référence
    if (known[1]) out.belly = clampKey('belly', 1 + Math.max(0, out.waist - 1) * 0.5);
  }
  return out;
}

function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    [M[c], M[piv]] = [M[piv], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const k = M[r][c] / M[c][c];
      for (let q = c; q <= n; q++) M[r][q] -= k * M[c][q];
    }
  }
  return M.map((r, i) => r[n] / r[i]);
}

/* ———————————————————— Couleur de peau / cheveux ———————————————————— */

const avgCache = new WeakMap<THREE.Texture, number>();
/** Luminance moyenne (linéaire) d'une texture, pour garder ombres et détails en changeant la teinte. */
export function textureLuminance(tex: THREE.Texture | null | undefined): number {
  if (!tex?.image) return 0.18;
  const hit = avgCache.get(tex);
  if (hit) return hit;
  let lum = 0.18;
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(tex.image as CanvasImageSource, 0, 0, 32, 32);
    const d = g.getImageData(0, 0, 32, 32).data;
    const lin = (u: number) => { const s = u / 255; return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
    // Moyenne robuste : sans le fond (marges noires de la texture) ni les extrêmes (cils, reflets)
    const ls: number[] = [];
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 128) continue;
      const l = 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
      if (l > 0.004) ls.push(l);
    }
    ls.sort((a, b) => a - b);
    const mid = ls.slice(Math.floor(ls.length * 0.15), Math.ceil(ls.length * 0.85));
    if (mid.length) lum = Math.max(0.01, mid.reduce((a, b) => a + b, 0) / mid.length);
  } catch {
    /* image indisponible */
  }
  avgCache.set(tex, lum);
  return lum;
}

export interface TintUniforms {
  uTint: { value: THREE.Color };
  uMix: { value: number };
  uRef: { value: number };
}

/**
 * Teinte « intelligente » : remplace la couleur de la texture par la teinte choisie en conservant
 * son relief (ombres, pores, mèches) via le rapport de luminance.
 */
export function tintable(mat: THREE.MeshStandardMaterial): TintUniforms {
  const u: TintUniforms = { uTint: { value: new THREE.Color('#ffffff') }, uMix: { value: 0 }, uRef: { value: textureLuminance(mat.map) } };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uTint;\nuniform float uMix;\nuniform float uRef;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        if (uMix > 0.0) {
          float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
          diffuseColor.rgb = mix(diffuseColor.rgb, uTint * 0.75 * clamp(lum / uRef, 0.0, 3.0), uMix);
        }`,
      );
  };
  mat.customProgramCacheKey = () => 'ov-tint';
  return u;
}
