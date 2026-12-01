import { Suspense, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { Bounds, Center, OrbitControls, useGLTF } from '@react-three/drei';

/** Aperçu 3D miniature d'un fichier .glb importé (rotation automatique, glisser pour tourner). */
export default function GlbPreview({ url }: { url: string }) {
  return (
    <div className="glb-preview">
      <Canvas dpr={[1, 2]} camera={{ position: [0, 0.4, 2.6], fov: 35 }}>
        <hemisphereLight args={['#ffffff', '#b9ad9c', 1.4]} />
        <directionalLight position={[2, 3, 3]} intensity={1.6} />
        <Suspense fallback={null}>
          <Bounds fit clip observe margin={1.15}>
            <Center>
              <Model url={url} />
            </Center>
          </Bounds>
        </Suspense>
        <OrbitControls autoRotate autoRotateSpeed={2} enablePan={false} makeDefault />
      </Canvas>
    </div>
  );
}

function Model({ url }: { url: string }) {
  const { scene } = useGLTF(url, false, true);
  const clone = useMemo(() => scene.clone(true), [scene]);
  return <primitive object={clone} />;
}
