/**
 * Catalogue de la collection.
 *
 * Pour ajouter un vêtement :
 *  1. Déposez son visuel dans `public/collection/` (PNG détouré sur fond
 *     transparent recommandé, ou SVG).
 *  2. Ajoutez une entrée ci-dessous.
 *  3. (Optionnel) Déposez un modèle 3D `.glb` dans `public/models/` et
 *     renseignez `glb` pour qu'il remplace le vêtement procédural en 3D.
 *  4. (Optionnel) Ajustez `anchors` si le vêtement n'est pas cadré comme les
 *     visuels fournis (voir `DEFAULT_ANCHORS`).
 */

export type GarmentCategory = 'upper_body' | 'lower_body' | 'dresses';

/** Points de repère dans l'image du vêtement (coordonnées en pixels du visuel). */
export interface GarmentAnchors {
  /** Haut, côté gauche de l'image : épaule (haut / robe) ou hanche (bas). */
  a: [number, number];
  /** Haut, côté droit de l'image. */
  b: [number, number];
  /** Milieu bas : milieu des hanches (haut / robe) ou des genoux (bas). */
  c: [number, number];
}

export interface Garment {
  id: string;
  name: string;
  price: number;
  category: GarmentCategory;
  /** Chemin du visuel (relatif à `public/`). */
  image: string;
  /** Couleur dominante, utilisée par le mannequin 3D procédural. */
  color: string;
  /** Variantes de couleur proposées en 3D. */
  swatches: string[];
  /** Description affichée en boutique. */
  description: string;
  /** Description courte en anglais envoyée au modèle IA (IDM-VTON). */
  aiPrompt: string;
  /** Longueur des manches pour le rendu 3D procédural. */
  sleeves?: 'none' | 'short' | 'long';
  /** Modèle 3D optionnel (relatif à `public/`). */
  glb?: string;
  anchors?: GarmentAnchors;
}

/** Repères communs aux visuels fournis (viewBox 400 × 520). */
export const DEFAULT_ANCHORS: Record<GarmentCategory, GarmentAnchors> = {
  upper_body: { a: [122, 76], b: [278, 76], c: [200, 330] },
  dresses: { a: [122, 76], b: [278, 76], c: [200, 300] },
  lower_body: { a: [138, 42], b: [262, 42], c: [200, 290] },
};

export const CATEGORY_LABELS: Record<GarmentCategory, string> = {
  upper_body: 'Hauts',
  lower_body: 'Bas',
  dresses: 'Robes',
};

export const COLLECTION: Garment[] = [
  {
    id: 'tshirt-essentiel',
    name: 'T-shirt Essentiel',
    price: 29,
    category: 'upper_body',
    image: 'collection/tshirt-essentiel.svg',
    color: '#f1ede4',
    swatches: ['#f1ede4', '#1c1c1c', '#7d9a83', '#c0573e'],
    description: 'Coton bio épais, coupe droite et col rond côtelé.',
    aiPrompt: 'Short sleeve round neck cream cotton t-shirt',
    sleeves: 'short',
  },
  {
    id: 'veste-tailleur',
    name: 'Veste Tailleur',
    price: 189,
    category: 'upper_body',
    image: 'collection/veste-tailleur.svg',
    color: '#202c4b',
    swatches: ['#202c4b', '#2b2b2b', '#8c7356'],
    description: 'Laine froide, épaules structurées, boutons dorés.',
    aiPrompt: 'Navy blue tailored single breasted blazer with gold buttons',
    sleeves: 'long',
  },
  {
    id: 'sweat-capuche',
    name: 'Sweat à Capuche',
    price: 69,
    category: 'upper_body',
    image: 'collection/sweat-capuche.svg',
    color: '#7d9a83',
    swatches: ['#7d9a83', '#9b9b9b', '#3c4a6b'],
    description: 'Molleton gratté, poche kangourou, capuche doublée.',
    aiPrompt: 'Sage green hoodie with kangaroo pocket and drawstrings',
    sleeves: 'long',
  },
  {
    id: 'robe-fluide',
    name: 'Robe Fluide',
    price: 119,
    category: 'dresses',
    image: 'collection/robe-fluide.svg',
    color: '#c0573e',
    swatches: ['#c0573e', '#1f3d36', '#e7d7c1'],
    description: 'Viscose fluide, bretelles fines, taille marquée, longueur midi.',
    aiPrompt: 'Terracotta midi slip dress with thin straps',
    sleeves: 'none',
  },
  {
    id: 'pantalon-large',
    name: 'Pantalon Large',
    price: 95,
    category: 'lower_body',
    image: 'collection/pantalon-large.svg',
    color: '#cbb894',
    swatches: ['#cbb894', '#2b2b2b', '#5d6b4f'],
    description: 'Lin mélangé, taille haute, jambe ample et pli marqué.',
    aiPrompt: 'Beige high waisted wide leg linen trousers',
  },
];

/**
 * Mannequins proposés dans le studio IA. Déposez des photos en pied
 * (fond neutre, face caméra, 3:4) dans `public/mannequins/` et listez-les ici.
 * Laissé vide : le visiteur importe sa photo ou se prend en photo.
 */
export const MANNEQUINS: { id: string; name: string; image: string }[] = [];

export const anchorsFor = (g: Garment): GarmentAnchors => g.anchors ?? DEFAULT_ANCHORS[g.category];

/** Résout un chemin d'asset de `public/` selon la base de déploiement. */
export const asset = (path: string) =>
  /^(https?:|blob:|data:)/.test(path) ? path : `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;
