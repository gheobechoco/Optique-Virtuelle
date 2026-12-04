/**
 * Miroir 3D : les vêtements 3D de la garde-robe, articulés sur le squelette MakeHuman
 * (fichiers `garments-ar/`, voir pipeline/build.py), sont animés en direct par le suivi
 * corporel MediaPipe et rendus par-dessus l'image de la caméra.
 *
 * Principe (tout tourne sur l'appareil, sans serveur) :
 * 1. Le buste fixe l'échelle, la position et l'orientation du vêtement : repère formé par la
 *    ligne des épaules et l'axe hanches → épaules, en 3D (profondeur des « world landmarks »).
 * 2. Chaque os des bras et des jambes est ensuite tourné pour pointer vers l'articulation
 *    suivante détectée (coude, poignet, genou, cheville).
 * Le rendu se fait en projection orthographique dans le repère de l'image (pixels) :
 * le vêtement tombe exactement sur la personne filmée.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { applyFabric, type FabricPhoto } from '../../lib/fabric';

export interface Landmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

// Indices MediaPipe Pose (gauche / droite de la personne)
const SH_L = 11, SH_R = 12, HIP_L = 23, HIP_R = 24;

/** Os pilotés : [os, os enfant (donne la direction), articulation de départ, articulation d'arrivée]. */
const LIMBS: [string, string, number, number][] = [
  ['upperarm01.L', 'lowerarm01.L', 11, 13], ['lowerarm01.L', 'wrist.L', 13, 15],
  ['upperarm01.R', 'lowerarm01.R', 12, 14], ['lowerarm01.R', 'wrist.R', 14, 16],
  ['upperleg01.L', 'lowerleg01.L', 23, 25], ['lowerleg01.L', 'foot.L', 25, 27],
  ['upperleg01.R', 'lowerleg01.R', 24, 26], ['lowerleg01.R', 'foot.R', 26, 28],
];
// GLTFLoader nettoie les noms de nœuds (les points sont retirés : « upperarm01.L » → « upperarm01L »)
const name = (bone: string) => THREE.PropertyBinding.sanitizeNodeName(bone);
for (const l of LIMBS) [l[0], l[1]] = [name(l[0]), name(l[1])];
const DRIVEN = LIMBS.map((l) => l[0]);

/**
 * Calibration MediaPipe → squelette MakeHuman, mesurée sur nos propres mannequins filmés
 * (vérité terrain connue) : MediaPipe place épaules et hanches plus près du centre que les
 * articulations du squelette. Facteurs = écart réel / écart détecté.
 */
const FIX = {
  female: { shoulders: 1.044, hips: 1.148, torso: 1.044 },
  male: { shoulders: 1.167, hips: 1.099, torso: 0.972 },
};
export type Silhouette = keyof typeof FIX;

interface Item {
  url: string;
  root: THREE.Object3D;
  bones: Map<string, THREE.Bone>;
  rest: Map<string, THREE.Quaternion>;
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map<string, Promise<THREE.Object3D>>();
const load = (url: string) => {
  if (!cache.has(url)) {
    const p = loader.loadAsync(url).then((g) => g.scene);
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return cache.get(url)!;
};

const v = () => new THREE.Vector3();
const visible = (lm: Landmark[], ...ids: number[]) => ids.every((i) => (lm[i]?.visibility ?? 0) > 0.5);

export class Mirror3D {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(0, 1, 0, -1, -1e4, 1e4);
  private holder = new THREE.Group();
  private items: Item[] = [];
  private wanted: string[] = [];
  /** Repères du mannequin au repos (repère du vêtement, mètres). */
  private model: { shL: THREE.Vector3; shR: THREE.Vector3; hipL: THREE.Vector3; hipR: THREE.Vector3 } | null = null;
  private smooth = new Map<number, THREE.Vector3>();
  private shape: Silhouette = 'female';

  constructor() {
    this.canvas = document.createElement('canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setClearColor(0, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    const key = new THREE.DirectionalLight('#ffffff', 1.2);
    key.position.set(0.3, 1, 1);
    this.scene.add(key, new THREE.HemisphereLight('#ffffff', '#8a7d70', 0.5), this.holder);
  }

  /** Vêtements à porter (URL des .glb articulés). Chargement asynchrone, l'ordre est conservé. */
  async setGarments(urls: string[], shape: Silhouette, fabrics: (FabricPhoto | undefined)[] = []): Promise<void> {
    this.wanted = urls;
    if (shape !== this.shape) this.model = null; // autre silhouette : autre squelette
    this.shape = shape;
    const roots = await Promise.all(urls.map(load));
    if (this.wanted !== urls) return; // une sélection plus récente a pris le relais
    for (const it of this.items) this.holder.remove(it.root);
    this.items = roots.map((src, i) => {
      const root = src.clone(true);
      // clone(true) relie les maillages articulés au squelette d'origine : on les rebranche sur la copie
      const bones = new Map<string, THREE.Bone>();
      root.traverse((o) => {
        if ((o as THREE.Bone).isBone) bones.set(o.name, o as THREE.Bone);
      });
      root.traverse((o) => {
        const m = o as THREE.SkinnedMesh;
        if (!m.isSkinnedMesh) return;
        m.bind(new THREE.Skeleton(m.skeleton.bones.map((b) => bones.get(b.name)!), m.skeleton.boneInverses), m.bindMatrix);
        m.frustumCulled = false;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of mats as THREE.MeshStandardMaterial[]) {
          mat.side = THREE.DoubleSide;
          if (mat.map) mat.alphaTest = 0.4;
        }
      });
      const rest = new Map([...bones].map(([n, b]) => [n, b.quaternion.clone()]));
      return { url: urls[i], root, bones, rest };
    });
    // Articles de l'espace admin : leur tissu sur le patron 3D
    await Promise.all(this.items.map((it, i) => (fabrics[i] ? applyFabric(it.root, fabrics[i]!) : null)));
    if (this.wanted !== urls) return;
    for (const it of this.items) this.holder.add(it.root);
    if (!this.model && this.items[0]) {
      // Repères au repos, mesurés une fois (le squelette est commun à toute la silhouette)
      this.holder.position.set(0, 0, 0);
      this.holder.quaternion.identity();
      this.holder.scale.setScalar(1);
      this.holder.updateMatrixWorld(true);
      const pos = (n: string) => this.items[0].bones.get(name(n))!.getWorldPosition(v());
      this.model = { shL: pos('upperarm01.L'), shR: pos('upperarm01.R'), hipL: pos('upperleg01.L'), hipR: pos('upperleg01.R') };
    }
  }

  get ready() {
    return this.items.length > 0 && !!this.model;
  }

  /** Oublie le lissage (changement de caméra, personne sortie du champ). */
  reset() {
    this.smooth.clear();
  }

  /**
   * Pose les vêtements sur la personne et dessine l'image (taille w × h, repère de la vidéo brute).
   * Renvoie false si la personne n'est pas assez visible.
   */
  render(lm: Landmark[] | undefined, world: Landmark[] | undefined, w: number, h: number): boolean {
    if (this.canvas.width !== w || this.canvas.height !== h) this.renderer.setSize(w, h, false);
    Object.assign(this.camera, { left: 0, right: w, top: 0, bottom: -h });
    this.camera.updateProjectionMatrix();
    const ok = !!(lm && this.ready && visible(lm, SH_L, SH_R));
    this.holder.visible = ok;
    if (ok) this.pose(lm!, world, w, h);
    this.renderer.render(this.scene, this.camera);
    return ok;
  }

  private pose(lm: Landmark[], world: Landmark[] | undefined, w: number, h: number) {
    const m = this.model!;
    // Pixels par mètre : largeur d'épaules à l'image / largeur réelle (world landmarks)
    const wl = world && world[SH_L] && world[SH_R];
    const k = wl
      ? Math.hypot((lm[SH_L].x - lm[SH_R].x) * w, (lm[SH_L].y - lm[SH_R].y) * h) /
        Math.max(1e-3, Math.hypot(world![SH_L].x - world![SH_R].x, world![SH_L].y - world![SH_R].y))
      : w;
    const frame = new Map<number, THREE.Vector3>();
    const P = (i: number) => {
      if (!frame.has(i)) {
        // x à droite, y vers le haut, z vers la caméra (repère de la scène, en pixels)
        const z = world?.[i] ? -world[i].z * k : -lm[i].z * w;
        const p = new THREE.Vector3(lm[i].x * w, -lm[i].y * h, z);
        const s = this.smooth.get(i); // lissage exponentiel (une fois par image) : moins de tremblements
        if (s) s.lerp(p, 0.5);
        else this.smooth.set(i, p.clone());
        frame.set(i, this.smooth.get(i)!.clone());
      }
      return frame.get(i)!.clone();
    };

    const shL = P(SH_L), shR = P(SH_R);
    const shMid = shL.clone().add(shR).multiplyScalar(0.5);
    const a = shL.clone().sub(shR);
    let hipMid: THREE.Vector3;
    if (visible(lm, HIP_L, HIP_R)) {
      hipMid = P(HIP_L).add(P(HIP_R)).multiplyScalar(0.5);
    } else {
      // hanches hors champ : bassin estimé sous les épaules (proportions du mannequin)
      const down = new THREE.Vector3(a.y, -a.x, 0).normalize(); // perpendiculaire à la ligne d'épaules
      if (down.y > 0) down.negate();
      const ratio = m.shL.clone().add(m.shR).sub(m.hipL).sub(m.hipR).length() / 2 / m.shL.distanceTo(m.shR);
      hipMid = shMid.clone().addScaledVector(down, a.length() * ratio);
    }
    const b = shMid.clone().sub(hipMid);
    // Mesures exposées pour la calibration (activées en définissant window.__mirrorDebug)
    if ((window as unknown as { __mirrorDebug?: unknown }).__mirrorDebug !== undefined) {
      const hipW = visible(lm, HIP_L, HIP_R) ? P(HIP_L).distanceTo(P(HIP_R)) : 0;
      (window as unknown as { __mirrorDebug: unknown }).__mirrorDebug = {
        sh: a.length(), shM: m.shL.distanceTo(m.shR), hip: hipW, hipM: m.hipL.distanceTo(m.hipR), torso: b.length(),
        torsoM: m.shL.clone().add(m.shR).sub(m.hipL).sub(m.hipR).length() / 2,
      };
    }

    // Repère du buste : ligne d'épaules (x) et axe hanches → épaules (y), pour le mannequin et la personne
    const aM = m.shL.clone().sub(m.shR);
    const shMidM = m.shL.clone().add(m.shR).multiplyScalar(0.5);
    const hipMidM = m.hipL.clone().add(m.hipR).multiplyScalar(0.5);
    const bM = shMidM.clone().sub(hipMidM);
    const basis = (x: THREE.Vector3, y: THREE.Vector3) => {
      const X = x.clone().normalize();
      const Y = y.clone().addScaledVector(X, -y.dot(X)).normalize();
      return new THREE.Matrix4().makeBasis(X, Y, X.clone().cross(Y));
    };
    const R = basis(a, b).multiply(basis(aM, bM).transpose());
    const q = new THREE.Quaternion().setFromRotationMatrix(R);
    // Échelle : largeur d'épaules et de hanches (moyenne si les hanches sont visibles), hauteur du buste
    const fix = FIX[this.shape];
    const byShoulders = (a.length() * fix.shoulders) / aM.length();
    const s = visible(lm, HIP_L, HIP_R)
      ? (byShoulders + (P(HIP_L).distanceTo(P(HIP_R)) * fix.hips) / m.hipL.distanceTo(m.hipR)) / 2
      : byShoulders;
    const sy = THREE.MathUtils.clamp((b.length() * fix.torso) / bM.length(), s * 0.85, s * 1.2); // buste plus ou moins long
    this.holder.quaternion.copy(q);
    this.holder.scale.set(s, sy, s);
    // Ancrage : milieu du buste du mannequin sur celui de la personne
    const anchorM = shMidM.clone().add(hipMidM).multiplyScalar(0.5).multiply(this.holder.scale).applyQuaternion(q);
    const anchor = shMid.clone().add(hipMid).multiplyScalar(0.5);
    this.holder.position.copy(anchor.sub(anchorM));

    // Membres : pose de repos, puis chaque os pointé vers l'articulation détectée
    const driver = this.items[0];
    for (const it of this.items) for (const [n, r] of it.rest) it.bones.get(n)!.quaternion.copy(r);
    this.holder.updateMatrixWorld(true);
    for (const [bone, child, from, to] of LIMBS) {
      if (!visible(lm, from, to)) continue;
      const bn = driver.bones.get(bone), ch = driver.bones.get(child);
      if (!bn || !ch) continue;
      const target = P(to).sub(P(from)).normalize();
      for (let pass = 0; pass < 2; pass++) { // 2 passes : corrige l'effet de l'échelle non uniforme du buste
        const cur = ch.getWorldPosition(v()).sub(bn.getWorldPosition(v())).normalize();
        const turn = new THREE.Quaternion().setFromUnitVectors(cur, target);
        const wq = bn.getWorldQuaternion(new THREE.Quaternion());
        const pq = bn.parent!.getWorldQuaternion(new THREE.Quaternion());
        bn.quaternion.copy(pq.invert().multiply(turn).multiply(wq));
        bn.updateMatrixWorld(true);
      }
    }
    // Les autres vêtements suivent le même squelette
    for (const it of this.items.slice(1)) {
      for (const n of DRIVEN) {
        const src = driver.bones.get(n), dst = it.bones.get(n);
        if (src && dst) dst.quaternion.copy(src.quaternion);
      }
    }
    this.holder.updateMatrixWorld(true);
  }

  dispose() {
    this.renderer.dispose();
  }
}
