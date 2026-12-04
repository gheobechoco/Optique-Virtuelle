import { Suspense, useEffect, useMemo } from 'react';
import { applyFabric, type FabricPhoto } from '../lib/fabric';
import { Canvas } from '@react-three/fiber';
import { Bounds, Center, OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';

/** Aperçu 3D miniature d'un fichier .glb importé (rotation automatique, glisser pour tourner). */
export default function GlbPreview({ url, fabric }: { url: string; fabric?: FabricPhoto }) {
  return (
    <div className="glb-preview">
      <Canvas dpr={[1, 2]} camera={{ position: [0, 0.4, 2.6], fov: 35 }}>
        <hemisphereLight args={['#ffffff', '#b9ad9c', 1.4]} />
        <directionalLight position={[2, 3, 3]} intensity={1.6} />
        <Suspense fallback={null}>
          <Bounds fit clip observe margin={1.15}>
            <Center>
              <Model url={url} fabric={fabric} />
            </Center>
          </Bounds>
        </Suspense>
        <OrbitControls autoRotate autoRotateSpeed={2} enablePan={false} makeDefault />
      </Canvas>
    </div>
  );
}

function Model({ url, fabric }: { url: string; fabric?: FabricPhoto }) {
  const { scene } = useGLTF(url, false, true);
  const clone = useMemo(() => {
    const c = scene.clone(true);
    // Matériaux propres à l'aperçu (le tissu ne doit pas modifier le modèle en cache)
    c.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.material = (m.material as THREE.Material).clone();
    });
    return c;
  }, [scene]);
  useEffect(() => {
    if (fabric) applyFabric(clone, fabric).catch((e) => console.error(e));
  }, [clone, fabric]);
  return <primitive object={clone} />;
}
