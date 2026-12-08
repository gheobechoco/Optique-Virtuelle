import * as THREE from 'three';

/**
 * Tissu personnalisé (espace admin) appliqué sur un patron 3D de la collection :
 * la photo du tissu remplace l'imprimé d'origine, répétée `repeat` fois sur le patron.
 */
export interface FabricPhoto {
  url: string;
  repeat: number;
  /** Motif tourné d'un quart de tour (rayures verticales ↔ horizontales). */
  rotate?: boolean;
}

const cache = new Map<string, Promise<THREE.Texture>>();
const loader = new THREE.TextureLoader();

export function fabricTexture(url: string): Promise<THREE.Texture> {
  if (!cache.has(url)) {
    const p = loader.loadAsync(url).then((tex) => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      return tex;
    });
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return cache.get(url)!;
}

/** Remplace la texture de tous les maillages de `root` (matériaux déjà clonés par l'appelant). */
export async function applyFabric(root: THREE.Object3D, fabric: FabricPhoto): Promise<void> {
  const base = await fabricTexture(fabric.url);
  const tex = base.clone(); // répétition propre à ce vêtement, image partagée
  tex.repeat.set(fabric.repeat, fabric.repeat);
  tex.center.set(0.5, 0.5);
  tex.rotation = fabric.rotate ? Math.PI / 2 : 0;
  tex.needsUpdate = true;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    for (const mat of (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[]) {
      mat.map = tex;
      // Tissu plein : la transparence du patron d'origine (bords effrangés) ne s'applique plus.
      // Sans cela, l'intérieur du vêtement (dans l'ombre) se dessine par-dessus l'extérieur.
      mat.alphaTest = 0;
      mat.transparent = false;
      mat.opacity = 1;
      mat.depthWrite = true;
      mat.color?.set('#ffffff');
      mat.needsUpdate = true;
    }
  });
}
