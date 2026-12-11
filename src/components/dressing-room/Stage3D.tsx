import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { applyFabric, type FabricPhoto } from '../../lib/fabric';
import { addPores, addWeave } from '../../lib/detail';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { dressing, withBasewear, type Avatar, type Product } from '../../data/wardrobe';
import { AMBIANCES, type Ambiance } from './ambiances';
import { applyMorph, bodyProfile, morphedHeight, tintable, type Profile, type TintUniforms } from '../../lib/morpho';
import type { Silhouette } from '../../state/silhouette';

export type View = 'full' | 'top' | 'bottom' | 'face';

const VIEWS: Record<View, { target: [number, number, number]; distance: number }> = {
  full: { target: [0, 0.84, 0], distance: 5.3 },
  top: { target: [0, 1.32, 0], distance: 2.3 },
  bottom: { target: [0, 0.5, 0], distance: 2.9 },
  face: { target: [0, 1.58, 0], distance: 1.05 },
};


export interface Ghost {
  avatar: Avatar;
  outfit: Product[];
}

interface Props {
  avatar: Avatar;
  outfit: Product[];
  tints: Record<string, string>;
  view: View;
  spin: boolean;
  /** Vitesse de rotation automatique (2 ≈ un tour en 30 s ; 10 ≈ un tour en 6 s pour la vidéo). */
  spinSpeed?: number;
  /** Looks suivants en arrière-plan (effet défilé). */
  ghosts?: Ghost[];
  onReady?: () => void;
  /** Qualité « studio » : occlusion ambiante et anti-crénelage (grand écran). */
  hq?: boolean;
  ambiance?: Ambiance;
  /** Tissus posés par la cliente (« Mon tissu »), par pièce */
  fabrics?: Record<string, FabricPhoto>;
  /** Coup d'œil de la caméra sur la pièce qu'on vient d'enfiler (zone, puis retour au cadrage choisi). */
  glance?: { view: View; n: number } | null;
  /** Point visé par un double-clic (zoom sur le tissu) ; null : cadrage normal. */
  focus?: [number, number, number] | null;
  onFocus?: (p: [number, number, number]) => void;
  /** Morphologie et couleurs choisies par la cliente (« Ma silhouette »), pour le mannequin principal. */
  silhouette?: Silhouette | null;
}

// Téléphone d'entrée de gamme (≤ 3 Go de mémoire ou ≤ 4 cœurs) : résolution réduite et sans les mannequins
// d'arrière-plan, pour garder une cabine fluide et éviter que le navigateur ne ferme l'onglet faute de mémoire.
const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : undefined;
const Effects3D = lazy(() => import('./Effects3D'));
const LOW_END = !!nav && ((nav.deviceMemory ?? 8) <= 3 || (nav.hardwareConcurrency ?? 8) <= 4);

export default function Stage3D({ avatar, outfit, tints, view, spin, spinSpeed = 1.1, ghosts = [], onReady, hq = false, ambiance = 'studio', focus = null, onFocus, silhouette = null, fabrics, glance = null }: Props) {
  const amb = AMBIANCES[ambiance];
  return (
    <Canvas
      dpr={[1, LOW_END ? 1.25 : 2]}
      gl={{ antialias: true, localClippingEnabled: true, preserveDrawingBuffer: true }}
      camera={{ fov: 26, near: 0.05, far: 40, position: [0, 0.9, 5.3] }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
    >
      <fog attach="fog" args={[amb.bg, 6, 12]} />
      <Studio intensity={amb.env} exposure={amb.exposure} />
      {/* Éclairage de l'ambiance choisie : clé, contre-jour, appoint */}
      {amb.lights.map((l, i) => (
        <directionalLight key={`${ambiance}-${i}`} position={l.pos} intensity={l.intensity} color={l.color} />
      ))}
      <Suspense fallback={null}>
        <group
          onDoubleClick={(e) => {
            e.stopPropagation();
            onFocus?.([e.point.x, e.point.y, e.point.z]);
          }}
        >
          <Mannequin avatar={avatar} outfit={outfit} tints={tints} reveal onReady={onReady} silhouette={silhouette} fabrics={fabrics} />
        </group>
      </Suspense>
      {(LOW_END ? [] : ghosts).map((g, i) => (
        <Suspense key={`${i}-${g.avatar.id}-${g.outfit.map((p) => p.key).join()}`} fallback={null}>
          <group position={i % 2 === 0 ? [-1.05 - i * 0.35, 0, -2.4 - i * 1.3] : [1.15 + i * 0.3, 0, -3.1 - i * 1.2]} rotation={[0, i % 2 ? -0.35 : 0.3, 0]}>
            <Mannequin avatar={g.avatar} outfit={g.outfit} tints={{}} />
          </group>
        </Suspense>
      ))}
      <ContactShadows position={[0, 0.001, 0]} opacity={0.42} scale={3.2} blur={2.6} far={1.6} resolution={512} color="#3b3328" />
      <CameraRig view={view} spin={spin} spinSpeed={spinSpeed} scale={morphedHeight(silhouette?.morph ?? null, avatar.height) / 1.7} focus={focus} glance={glance} />
      {hq && !LOW_END && <Suspense fallback={null}><Effects3D /></Suspense>}
    </Canvas>
  );
}

/** Éclairage studio généré (aucun fichier HDR à télécharger : fonctionne hors-ligne). */
function Studio({ intensity, exposure }: { intensity: number; exposure: number }) {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    return () => {
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  useEffect(() => {
    scene.environmentIntensity = intensity;
    gl.toneMappingExposure = exposure;
  }, [gl, scene, intensity, exposure]);
  return null;
}

/**
 * Ressort « critiquement amorti » : le mouvement démarre en douceur, accélère, puis se pose sans rebond
 * (jamais de départ à pleine vitesse comme avec une simple interpolation).
 */
function spring(x: number, v: number, goal: number, dt: number, omega: number): [number, number] {
  const e = Math.exp(-omega * dt);
  const d = x - goal;
  const tmp = (v + omega * d) * dt;
  return [goal + (d + tmp) * e, (v - omega * tmp) * e];
}
const CALM = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function CameraRig({ view, spin, spinSpeed = 1.1, scale, focus, glance }: { view: View; spin: boolean; spinSpeed?: number; scale: number; focus: [number, number, number] | null; glance: { view: View; n: number } | null }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const goal = useRef<{ target: THREE.Vector3; distance: number } | null>(null);
  // État du ressort : point visé (x, y, z), distance, hauteur de caméra, et leurs vitesses
  const st = useRef<{ x: number[]; v: number[] } | null>(null);
  const pose = useCallback((v: View) => {
    const p = VIEWS[v];
    // Cadrage proportionnel à la taille du mannequin (Kofi 1,87 m, Amara 1,70 m)
    return { target: new THREE.Vector3(p.target[0], p.target[1] * scale, p.target[2]), distance: p.distance * Math.sqrt(scale) };
  }, [scale]);

  useEffect(() => {
    goal.current = focus
      ? { target: new THREE.Vector3(...focus), distance: 0.42 } // zoom macro sur le tissu
      : pose(view);
  }, [view, focus, pose]);

  // Coup d'œil : la caméra plonge vers la pièce enfilée, la montre, puis revient au cadrage choisi
  useEffect(() => {
    if (!glance || focus || CALM || glance.view === view) return;
    goal.current = pose(glance.view);
    const id = setTimeout(() => { goal.current = pose(view); }, 1900);
    return () => clearTimeout(id);
  }, [glance, focus, pose, view]);

  useFrame((_, rawDt) => {
    const c = controls.current;
    const g = goal.current;
    if (!c) return;
    if (!g) {
      st.current = null;
      return;
    }
    const dt = Math.min(rawDt, 0.05);
    const dist0 = camera.position.distanceTo(c.target);
    const camY = g.distance > 0.6 ? g.target.y + 0.06 : null;
    if (!st.current) st.current = { x: [c.target.x, c.target.y, c.target.z, dist0, camera.position.y], v: [0, 0, 0, 0, 0] };
    const { x, v } = st.current;
    const goals = [g.target.x, g.target.y, g.target.z, g.distance, camY ?? x[4]];
    const omega = CALM ? 14 : 3.4;
    for (let i = 0; i < 5; i++) [x[i], v[i]] = spring(x[i], v[i], goals[i], dt, omega);
    c.target.set(x[0], x[1], x[2]);
    const dir = camera.position.clone().sub(c.target).normalize();
    camera.position.copy(c.target).addScaledVector(dir, x[3]);
    // Garde la caméra à hauteur du point visé pour un cadrage « photo de mode »
    if (camY !== null) camera.position.y = x[4];
    const still = v.every((s) => Math.abs(s) < 0.0005);
    if (still && c.target.distanceTo(g.target) < 0.002 && Math.abs(x[3] - g.distance) < 0.002) goal.current = null;
    c.update();
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enablePan={false}
      enableDamping
      minDistance={0.3}
      maxDistance={6}
      minPolarAngle={0.35}
      maxPolarAngle={1.75}
      autoRotate={spin}
      autoRotateSpeed={spinSpeed}
      target={VIEWS.full.target}
      onStart={() => { goal.current = null; st.current = null; }}
    />
  );
}

/**
 * Avatar + vêtements portés. Jamais de personnage dévêtu :
 * - la tenue est toujours complétée par la tenue de base (withBasewear) ;
 * - le corps et les vêtements apparaissent ensemble (même Suspense : rien tant que tout n'est pas chargé) ;
 * - quand la tenue change, l'ancienne reste affichée jusqu'à ce que la nouvelle soit chargée.
 */
function Mannequin({ avatar, outfit, tints, reveal = false, onReady, silhouette = null, fabrics }: {
  avatar: Avatar; outfit: Product[]; tints: Record<string, string>; reveal?: boolean; onReady?: () => void; silhouette?: Silhouette | null; fabrics?: Record<string, FabricPhoto>;
}) {
  // Analyse du corps (une fois par mannequin) : sert à déformer le corps et les vêtements de la même façon
  const { scene: bodyScene } = useGLTF(dressing(avatar.model), false, true);
  const morph = silhouette?.morph ?? null;
  const profile = useMemo(() => (morph ? bodyProfile(bodyScene, avatar.shape) : null), [morph, bodyScene, avatar.shape]);
  const fit = useMemo(() => ({ profile, morph, height: avatar.height }), [profile, morph, avatar.height]);
  const wanted = useMemo(() => withBasewear(outfit, avatar.shape), [outfit, avatar.shape]);
  const wantedKey = wanted.map((p) => p.key).join('|');
  const [shown, setShown] = useState(wanted);
  const shownKey = shown.map((p) => p.key).join('|');
  // Même pièces, données à jour (prix, tissu…) : affichage immédiat
  // (changement de silhouette : le corps lui-même se recharge, on passe directement à la nouvelle tenue)
  const current = shownKey === wantedKey || shown[0]?.shape !== avatar.shape ? wanted : shown;
  const hides = useMemo(() => new Set(current.flatMap((p) => p.hides)), [current]);
  return (
    <group>
      <Body avatar={avatar} hides={hides} reveal={reveal} onReady={onReady} fit={fit} skin={silhouette?.skin ?? null} hair={silhouette?.hair ?? null} />
      {current.map((p) => (
        <Garment key={p.key} product={p} tint={tints[p.key]} reveal={reveal} fit={fit} fabric={fabrics?.[p.key] ?? p.fabricPhoto} />
      ))}
      {shownKey !== wantedKey && (
        <Suspense fallback={null}>
          <Preload key={wantedKey} outfit={wanted} onLoaded={() => setShown(wanted)} />
        </Suspense>
      )}
    </group>
  );
}

const ALPHA_PARTS = /hair|eyebrows|eyelashes/;
const HAIR_PARTS = /hair|eyebrows/;

interface Fit { profile: Profile | null; morph: Silhouette['morph'] | null; height: number }

/** Déforme un corps ou un vêtement selon la silhouette choisie (géométrie d'origine intacte). */
function useFit(root: THREE.Object3D, fit?: Fit) {
  useLayoutEffect(() => {
    if (!fit) return;
    applyMorph(root, fit.profile, fit.morph, fit.height);
  }, [root, fit]);
}

function Body({ avatar, hides, reveal, onReady, fit, skin, hair }: {
  avatar: Avatar; hides: Set<string>; reveal: boolean; onReady?: () => void; fit?: Fit; skin: string | null; hair: string | null;
}) {
  const { scene } = useGLTF(dressing(avatar.model), false, true);
  const body = useMemo(() => {
    const clone = scene.clone(true);
    const skinU: TintUniforms[] = [], hairU: TintUniforms[] = [];
    clone.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const src = m.material as THREE.MeshStandardMaterial;
      if (ALPHA_PARTS.test(m.name)) {
        const mat = src.clone();
        mat.alphaTest = 0.3;
        mat.transparent = false;
        mat.side = THREE.DoubleSide;
        if (HAIR_PARTS.test(m.name)) hairU.push(tintable(mat));
        m.material = mat;
      } else if (m.name.startsWith('body_')) {
        // Peau : légère brillance satinée et duvet (sheen) pour éviter l'aspect plastique
        const mat = new THREE.MeshPhysicalMaterial({
          map: src.map, normalMap: src.normalMap, roughness: 0.52, metalness: 0,
          specularIntensity: 0.45, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffd6c4'),
        });
        addPores(mat);
        skinU.push(tintable(mat));
        m.material = mat;
      } else {
        // Yeux : blanc de l'œil adouci (la texture MakeHuman est très claire),
        // cornée humide et brillante (vernis) : le reflet de la lumière dans le regard donne vie au visage
        const mat = m.name.startsWith('eyes')
          ? new THREE.MeshPhysicalMaterial({
            map: src.map, alphaMap: src.alphaMap, color: '#cfc6bd', roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.04, specularIntensity: 0.6,
            // la cornée est transparente au-dessus de l'iris : on garde les réglages d'origine
            transparent: src.transparent, opacity: src.opacity, alphaTest: src.alphaTest, depthWrite: src.depthWrite, side: src.side,
          })
          : src.clone();
        m.material = mat;
      }
    });
    // Rangés sur l'objet lui-même (en mode strict, React calcule ce useMemo deux fois et n'en garde qu'un)
    clone.userData.tints = { skin: skinU, hair: hairU };
    return clone;
  }, [scene]);

  // Couleurs choisies : la texture garde son relief, seule la teinte change
  useLayoutEffect(() => {
    const set = (list: TintUniforms[], c: string | null, amount: number) => list.forEach((u) => {
      u.uMix.value = c ? amount : 0;
      if (c) u.uTint.value.set(c);
    });
    const tints = body.userData.tints as { skin: TintUniforms[]; hair: TintUniforms[] };
    set(tints.skin, skin, 0.9);
    set(tints.hair, hair, 0.95);
  }, [body, skin, hair]);
  useFit(body, fit);

  useLayoutEffect(() => {
    body.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && o.name.startsWith('body_')) o.visible = !hides.has(o.name.slice(5));
    });
  }, [body, hides]);

  useEffect(() => onReady?.(), [body, onReady]);
  useReveal(body, reveal, 1.1);
  return <primitive object={body} />;
}

/** Charge les modèles d'une tenue sans les afficher, puis signale qu'elle est prête. */
function Preload({ outfit, onLoaded }: { outfit: Product[]; onLoaded: () => void }) {
  for (const p of outfit) useGLTF(dressing(p.model), false, true); // eslint-disable-line react-hooks/rules-of-hooks
  useEffect(() => onLoaded(), [onLoaded]);
  return null;
}

function Garment({ product, tint, reveal, fit, fabric }: { product: Product; tint?: string; reveal: boolean; fit?: Fit; fabric?: FabricPhoto }) {
  const fabricUrl = fabric?.url;
  const { scene } = useGLTF(dressing(product.model), false, true);
  const garment = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const src = m.material as THREE.MeshStandardMaterial;
      // Tissu : reflet velouté rasant (sheen) caractéristique du coton et de la maille
      const mat = new THREE.MeshPhysicalMaterial({
        map: src.map, normalMap: src.normalMap, color: src.color, roughness: 0.88, metalness: 0,
        specularIntensity: 0.25, sheen: 0.55, sheenRoughness: 0.7, sheenColor: new THREE.Color('#ffffff'),
        transparent: src.transparent, opacity: src.opacity,
      });
      mat.side = THREE.DoubleSide; // intérieur du vêtement visible (encolure, manches)
      // Couches extérieures légèrement prioritaires pour éviter le scintillement entre pièces
      mat.polygonOffset = true;
      mat.polygonOffsetFactor = -1;
      mat.polygonOffsetUnits = -Math.round(product.zDepth / 10);
      if (mat.map) mat.alphaTest = 0.4;
      addWeave(mat); // grain du tissage, visible de près
      m.material = mat;
      m.renderOrder = product.zDepth;
    });
    return clone;
    // Nouveau tissu ou tissu retiré : on repart des matériaux d'origine du patron
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, product.zDepth, fabricUrl]);

  useLayoutEffect(() => {
    garment.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) (m.material as THREE.MeshStandardMaterial).color.set(tint ?? '#ffffff');
    });
  }, [garment, tint]);

  // Article de l'espace admin : son tissu (photo) posé sur le patron 3D choisi
  const repeat = fabric?.repeat;
  const rotate = !!fabric?.rotate;
  useEffect(() => {
    if (fabricUrl) applyFabric(garment, { url: fabricUrl, repeat: repeat ?? 3, rotate }).catch((e) => console.error(e));
  }, [garment, fabricUrl, repeat, rotate]);

  useFit(garment, fit);
  useReveal(garment, reveal, 0.9);
  return <primitive object={garment} />;
}

/**
 * Apparition « matérialisation » : le maillage se révèle de haut en bas
 * (plan de découpe animé), souligné par un anneau lumineux.
 */
function useReveal(root: THREE.Object3D, enabled: boolean, duration: number) {
  const { scene } = useThree();
  const state = useRef<{ t: number; plane: THREE.Plane; ring: THREE.Mesh } | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -2.1);
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) (m.material as THREE.Material).clippingPlanes = [plane];
    });
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.05, 0.42, 64),
      new THREE.MeshBasicMaterial({ color: '#fff3d6', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    scene.add(ring);
    state.current = { t: 0, plane, ring };
    return () => {
      scene.remove(ring);
      ring.geometry.dispose();
      (ring.material as THREE.Material).dispose();
      state.current = null;
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) (m.material as THREE.Material).clippingPlanes = null;
      });
    };
  }, [root, enabled, scene]);

  useFrame((_, dt) => {
    const s = state.current;
    if (!s) return;
    s.t = Math.min(1, s.t + dt / duration);
    const e = 1 - Math.pow(1 - s.t, 3);
    const h = THREE.MathUtils.lerp(2.05, -0.05, e);
    s.plane.constant = -h;
    s.ring.position.y = h;
    (s.ring.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - e);
    if (s.t >= 1) {
      scene.remove(s.ring);
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) (m.material as THREE.Material).clippingPlanes = null;
      });
      state.current = null;
    }
  });
}
