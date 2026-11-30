import { Suspense, useMemo, useState, type ChangeEvent } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { Pause, Play, Upload, RotateCcw } from 'lucide-react';
import { asset, type Garment } from '../../data/collection';
import { useShop } from '../../state/shop';

interface Body {
  height: number; // mètres
  chest: number; // facteur de carrure
  hips: number; // facteur de hanches
}

const DEFAULT_BODY: Body = { height: 1.72, chest: 1, hips: 1 };
const SKIN = '#bdb2a3';

export default function Mannequin3DViewer() {
  const { selected } = useShop();
  const [body, setBody] = useState<Body>(DEFAULT_BODY);
  const [spin, setSpin] = useState(true);
  // Couleur et .glb importé sont mémorisés par vêtement
  const [colors, setColors] = useState<Record<string, string>>({});
  const [glbs, setGlbs] = useState<Record<string, string>>({});
  const color = colors[selected.id] ?? selected.color;
  const setColor = (c: string) => setColors((m) => ({ ...m, [selected.id]: c }));
  const setCustomGlb = (url: string) => setGlbs((m) => ({ ...m, [selected.id]: url }));

  const glb = glbs[selected.id] ?? (selected.glb ? asset(selected.glb) : null);

  const onGlb = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) setCustomGlb(URL.createObjectURL(f));
    e.target.value = '';
  };

  return (
    <section className="studio">
      <header className="studio-head">
        <div>
          <p className="eyebrow">Module B · 3D temps réel</p>
          <h2>Mannequin 360°</h2>
          <p className="muted">Faites pivoter, zoomez et ajustez la silhouette. Glissez pour tourner, pincez pour zoomer.</p>
        </div>
      </header>

      <div className="stage3d">
        <Canvas shadows dpr={[1, 2]} camera={{ position: [0, 1.1, 3.6], fov: 36 }}>
          <color attach="background" args={['#f3efe8']} />
          <hemisphereLight args={['#ffffff', '#b8a993', 0.9]} />
          <directionalLight position={[2.5, 4, 3]} intensity={1.6} castShadow shadow-mapSize={[1024, 1024]} />
          <directionalLight position={[-3, 2, -2]} intensity={0.5} />
          <group scale={body.height / 1.72}>
            <Mannequin body={body} />
            <Suspense fallback={null}>
              {glb ? <GlbGarment url={glb} /> : <ProceduralGarment garment={selected} color={color} body={body} />}
            </Suspense>
          </group>
          <ContactShadows position={[0, 0, 0]} opacity={0.45} scale={4} blur={2.4} far={2} />
          <OrbitControls
            target={[0, 0.92, 0]}
            enablePan={false}
            minDistance={1.4}
            maxDistance={5}
            minPolarAngle={0.3}
            maxPolarAngle={Math.PI / 1.9}
            autoRotate={spin}
            autoRotateSpeed={1.4}
          />
        </Canvas>
        <div className="stage-tools">
          <button className="icon-btn" onClick={() => setSpin((s) => !s)} aria-label={spin ? 'Arrêter la rotation' : 'Rotation auto'}>
            {spin ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <button className="icon-btn" onClick={() => setBody(DEFAULT_BODY)} aria-label="Réinitialiser la silhouette">
            <RotateCcw size={18} />
          </button>
        </div>
      </div>

      <div className="panel controls3d">
        <Slider label="Taille" value={body.height} min={1.5} max={1.95} step={0.01} unit=" m" onChange={(height) => setBody({ ...body, height })} />
        <Slider label="Carrure" value={body.chest} min={0.85} max={1.25} step={0.01} onChange={(chest) => setBody({ ...body, chest })} />
        <Slider label="Hanches" value={body.hips} min={0.85} max={1.25} step={0.01} onChange={(hips) => setBody({ ...body, hips })} />

        {!glb && (
          <div className="swatches" role="radiogroup" aria-label="Couleur">
            {selected.swatches.map((s) => (
              <button
                key={s}
                role="radio"
                aria-checked={s === color}
                aria-label={`Couleur ${s}`}
                className={s === color ? 'swatch active' : 'swatch'}
                style={{ background: s }}
                onClick={() => setColor(s)}
              />
            ))}
          </div>
        )}
        <label className="btn ghost small">
          <Upload size={16} /> Charger un vêtement 3D (.glb)
          <input type="file" accept=".glb,.gltf,model/gltf-binary" hidden onChange={onGlb} />
        </label>
      </div>
    </section>
  );
}

function Slider(props: { label: string; value: number; min: number; max: number; step: number; unit?: string; onChange: (v: number) => void }) {
  const shown = props.unit ? `${props.value.toFixed(2)}${props.unit}` : `${Math.round(props.value * 100)} %`;
  return (
    <label className="slider">
      <span>
        {props.label} <b>{shown}</b>
      </span>
      <input type="range" min={props.min} max={props.max} step={props.step} value={props.value} onChange={(e) => props.onChange(+e.target.value)} />
    </label>
  );
}

/** Mannequin stylisé de vitrine, construit à partir de primitives. */
function Mannequin({ body }: { body: Body }) {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.55, metalness: 0.05 }), []);
  const shoulderX = 0.2 * body.chest;
  const hipX = 0.09 * body.hips;
  return (
    <group>
      <mesh material={mat} position={[0, 1.6, 0]} scale={[0.9, 1.1, 1]} castShadow>
        <sphereGeometry args={[0.1, 32, 32]} />
      </mesh>
      <mesh material={mat} position={[0, 1.47, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.05, 0.12, 16]} />
      </mesh>
      {/* Buste */}
      <mesh material={mat} position={[0, 1.2, 0]} scale={[body.chest * 1.15, 1, 0.68]} castShadow>
        <capsuleGeometry args={[0.15, 0.3, 8, 24]} />
      </mesh>
      {/* Bassin */}
      <mesh material={mat} position={[0, 0.94, 0]} scale={[body.hips * 1.2, 0.75, 0.75]} castShadow>
        <sphereGeometry args={[0.15, 32, 24]} />
      </mesh>
      {/* Bras */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * shoulderX, 1.38, 0]} rotation={[0, 0, s * 0.12]}>
          <mesh material={mat} position={[0, -0.3, 0]} castShadow>
            <capsuleGeometry args={[0.042, 0.52, 6, 16]} />
          </mesh>
        </group>
      ))}
      {/* Jambes */}
      {[-1, 1].map((s) => (
        <mesh key={s} material={mat} position={[s * hipX, 0.46, 0]} castShadow>
          <capsuleGeometry args={[0.065, 0.78, 6, 16]} />
        </mesh>
      ))}
    </group>
  );
}

/** Profil (rayon, hauteur) d'une coque de vêtement générée par révolution. */
const lathe = (pts: [number, number][]) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 48);

function ProceduralGarment({ garment, color, body }: { garment: Garment; color: string; body: Body }) {
  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide }),
    [color],
  );
  const shoulderX = 0.2 * body.chest;

  const shell = useMemo(() => {
    if (garment.category === 'upper_body')
      return lathe([[0.07, 1.44], [0.16, 1.41], [0.185, 1.3], [0.18, 1.12], [0.175, 0.98], [0.182, 0.86]]);
    if (garment.category === 'dresses')
      return lathe([[0.15, 1.36], [0.18, 1.28], [0.165, 1.1], [0.18, 0.95], [0.25, 0.7], [0.33, 0.46]]);
    return null;
  }, [garment.category]);

  const sleeveLen = garment.sleeves === 'long' ? 0.56 : garment.sleeves === 'short' ? 0.2 : 0;

  if (garment.category === 'lower_body') {
    const hipX = 0.09 * body.hips;
    return (
      <group>
        <mesh material={mat} position={[0, 0.95, 0]} scale={[body.hips * 1.22, 1, 0.8]} castShadow>
          <cylinderGeometry args={[0.16, 0.175, 0.16, 40, 1, true]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} material={mat} position={[s * hipX * 1.05, 0.48, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.12, 0.86, 28, 1, true]} />
          </mesh>
        ))}
      </group>
    );
  }

  const scale: [number, number, number] =
    garment.category === 'dresses' ? [((body.chest + body.hips) / 2) * 1.15, 1, 0.72] : [body.chest * 1.15, 1, 0.72];

  return (
    <group>
      <mesh geometry={shell!} material={mat} scale={scale} castShadow />
      {sleeveLen > 0 &&
        [-1, 1].map((s) => (
          <group key={s} position={[s * shoulderX, 1.38, 0]} rotation={[0, 0, s * 0.12]}>
            <mesh material={mat} position={[0, -sleeveLen / 2 + 0.02, 0]} castShadow>
              <cylinderGeometry args={[0.068, 0.058, sleeveLen, 24, 1, true]} />
            </mesh>
            <mesh material={mat} castShadow>
              <sphereGeometry args={[0.07, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            </mesh>
          </group>
        ))}
    </group>
  );
}

/**
 * Vêtement 3D importé. S'il est modélisé à l'échelle humaine (en mètres,
 * pieds à l'origine), il est conservé tel quel ; sinon il est mis à l'échelle
 * et centré sur le buste du mannequin.
 */
function GlbGarment({ url }: { url: string }) {
  const { scene } = useGLTF(url);
  const fitted = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = true;
    });
    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    const plausible = size.y > 0.2 && size.y < 2.2 && box.max.y > 0.8 && box.min.y > -0.1;
    if (!plausible) {
      const s = 0.7 / Math.max(size.y, size.x / 0.6, 1e-6);
      clone.scale.multiplyScalar(s);
      const c = new THREE.Box3().setFromObject(clone).getCenter(new THREE.Vector3());
      clone.position.sub(c).add(new THREE.Vector3(0, 1.15, 0));
    }
    return clone;
  }, [scene]);
  return <primitive object={fitted} />;
}
