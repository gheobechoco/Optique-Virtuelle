// Allège les .glb de public/dressing pour les petits téléphones (à lancer après optimize.mjs) :
// textures secondaires réduites (cheveux, cils, sourcils, yeux, cartes de relief), chaussures en 512 px.
// La peau et les imprimés des vêtements gardent leur définition. Idempotent : une texture déjà assez
// petite n'est pas réencodée.
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { getBounds, textureCompress } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const ROOT = new URL('../public/dressing/', import.meta.url).pathname;
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));

await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

/** Taille maximale voulue pour une texture, selon le fichier et son rôle. */
function target(file, name, slot, shoes) {
  if (file.includes('/garments-ar/')) return 512;
  if (file.includes('/avatars/')) {
    if (/lash|brow/i.test(name)) return 256;
    if (/hair|eye/i.test(name)) return 512;
    return 2048; // peau
  }
  if (shoes) return 512;
  return slot === 'normalTexture' ? 512 : 1024;
}

let before = 0, after = 0, touched = 0;
for (const file of walk(ROOT).filter((f) => f.endsWith('.glb'))) {
  const doc = await io.read(file);
  const root = doc.getRoot();
  const scene = root.listScenes()[0];
  const shoes = !!scene && getBounds(scene).max[1] < 0.16; // pièce entière sous la cheville
  const groups = new Map(); // taille cible → noms de textures trop grandes
  for (const tex of root.listTextures()) {
    const slots = tex.listParents().flatMap((p) => (p.propertyType === 'Material' ? doc.getGraph().listParentEdges(tex).filter((e) => e.getParent() === p).map((e) => e.getName()) : []));
    const slot = slots[0] ?? '';
    const t = target(file, tex.getName(), slot, shoes);
    const size = tex.getSize();
    if (size && Math.max(...size) > t) {
      if (!tex.getName()) tex.setName(`tex${root.listTextures().indexOf(tex)}`);
      groups.set(t, [...(groups.get(t) ?? []), tex.getName()]);
    }
  }
  if (!groups.size) continue;
  const b0 = statSync(file).size;
  for (const [t, names] of groups) {
    const pattern = new RegExp(`^(${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})$`);
    await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [t, t], pattern, quality: 82 }));
  }
  await io.write(file, doc);
  before += b0; after += statSync(file).size; touched++;
}
console.log(`Allègement : ${touched} fichiers, ${(before / 1e6).toFixed(2)} Mo → ${(after / 1e6).toFixed(2)} Mo`);
