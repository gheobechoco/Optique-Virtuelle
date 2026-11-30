/**
 * Garde-robe de la cabine : vêtements 3D réels générés par Blender (voir pipeline/).
 *
 * Les fichiers (.glb, photos produit, ancrages AR, zones du corps masquées) sont décrits
 * par `public/dressing/manifest.json`, produit par `pipeline/run.sh`. Ce fichier ajoute
 * les informations commerciales : nom, prix, catégorie, description.
 *
 * Pour ajouter une pièce : ajoutez son dossier MakeHuman dans pipeline/config.py,
 * relancez le pipeline, puis déclarez-la ci-dessous avec le même identifiant.
 */
import manifest from '../../public/dressing/manifest.json';

export type Shape = 'female' | 'male';
export type Category = 'top' | 'bottom' | 'dress' | 'outfit' | 'shoes';
export type JointName = 'shoulderL' | 'shoulderR' | 'hipL' | 'hipR' | 'kneeL' | 'kneeR';

export const CATEGORIES: { id: Category; label: string; plural: string }[] = [
  { id: 'top', label: 'Haut', plural: 'Hauts' },
  { id: 'bottom', label: 'Bas', plural: 'Pantalons & jupes' },
  { id: 'dress', label: 'Robe', plural: 'Robes' },
  { id: 'outfit', label: 'Ensemble', plural: 'Tailleurs & ensembles' },
  { id: 'shoes', label: 'Chaussures', plural: 'Chaussures' },
];

interface ManifestGarment {
  id: string;
  shape: string;
  file: string;
  zDepth: number;
  hides: string[];
  source: string;
  author: string;
  license: string;
  thumb: string;
  points: Record<string, [number, number]>;
}

export interface Product {
  /** Identifiant unique « silhouette/id ». */
  key: string;
  id: string;
  shape: Shape;
  name: string;
  price: number;
  category: Category;
  description: string;
  /** Description courte en anglais pour l'IA IDM-VTON. */
  aiPrompt: string;
  /** Teintes proposées (multipliées avec la texture : réservé aux pièces claires). */
  swatches?: string[];
  /** Fichiers générés */
  model: string;
  thumb: string;
  hides: string[];
  zDepth: number;
  /** Articulations projetées dans la photo produit (pixels), pour le miroir AR. */
  points: Record<string, [number, number]>;
  author: string;
  source: string;
}

type Def = [id: string, category: Category, name: string, price: number, description: string, aiPrompt: string, swatches?: string[]];

const LIGHT = ['#ffffff', '#efe2cf', '#b9cbe0', '#c9d8c2', '#3b3b3b'];

const FEMALE: Def[] = [
  ['toigo-basic-tucked-t-shirt', 'top', 'T-shirt Essentiel', 25, 'Jersey de coton chiné, manches courtes, col rond.', 'grey cotton crew neck t-shirt', LIGHT],
  ['joepal-crude-t-shirt-female', 'top', 'T-shirt Coton Blanc', 19, 'Coton bio, coupe ajustée.', 'white fitted cotton t-shirt', LIGHT],
  ['toigo-fisherman-sweater', 'top', 'Pull Côtelé Corail', 79, 'Maille côtelée épaisse, col rond, manches longues.', 'coral red ribbed knit sweater'],
  ['toigo-turtleneck-halter-top', 'top', 'Top Col Montant Dos Nu', 45, 'Jersey fluide, col roulé, épaules dégagées.', 'pink sleeveless turtleneck halter top'],
  ['toigo-camisole-top', 'top', 'Caraco Paisley', 39, 'Imprimé cachemire, fines bretelles.', 'pink paisley print camisole top'],
  ['toigo-keyhole-tank-top', 'top', 'Débardeur Girafe', 35, 'Imprimé animal, encolure goutte.', 'giraffe print keyhole tank top'],
  ['toigo-bodice-style-top', 'top', 'Bustier Papillon', 55, 'Bustier structuré noir, broderie papillon.', 'black bustier top with butterfly embroidery'],
  ['toigo-wool-pants', 'bottom', 'Pantalon Laine Anthracite', 89, 'Laine froide, coupe droite, pli marqué.', 'charcoal grey wool straight trousers'],
  ['toigo-harem-pants', 'bottom', 'Sarouel Fleuri', 59, 'Viscose imprimée, chevilles resserrées.', 'floral print harem pants'],
  ['cortu-cargo-pants', 'bottom', 'Pantalon Cargo Kaki', 69, 'Toile de coton, poches à rabat.', 'dark khaki cargo pants'],
  ['cortu-jeans-shorts', 'bottom', 'Short en Jean', 39, 'Denim brut, taille haute.', 'blue denim shorts'],
  ['toigo-long-full-skirt', 'bottom', 'Jupe Longue Aquarelle', 75, 'Jupe ample longueur cheville, imprimé aquarelle.', 'long full skirt with watercolor print'],
  ['toigo-tiered-skirt', 'bottom', 'Jupe à Volants Dégradé', 65, 'Mousseline superposée, dégradé de roses.', 'pink ombre tiered ruffle skirt'],
  ['toigo-tiered-mini-skirt', 'bottom', 'Mini-jupe à Volants', 49, 'Volants superposés, noir mat.', 'black tiered ruffle mini skirt'],
  ['toigo-skirt-with-lace-ruffle', 'bottom', 'Jupe Liberty Dentelle', 55, 'Imprimé fleuri, ourlet en dentelle.', 'blue floral skirt with lace hem'],
  ['frankyaye-mini-skirt-01', 'bottom', 'Mini-jupe Tartan', 45, 'Lainage écossais rouge.', 'red tartan mini skirt'],
  ['toigo-shift-dress', 'dress', 'Robe Droite Anthracite', 99, 'Maille piquée, coupe droite, col V.', 'charcoal sleeveless shift dress'],
  ['toigo-halter-dress-midi', 'dress', 'Robe Midi Bordeaux', 129, 'Crêpe imprimé, dos nu, longueur midi.', 'burgundy halter neck midi dress'],
  ['toigo-halter-dress-knee-length', 'dress', 'Robe Évasée Léopard', 109, 'Jupe évasée, imprimé léopard rouge.', 'red leopard print halter dress'],
  ['toigo-keyhole-neck-dress', 'dress', 'Robe Zébrée', 95, 'Jersey drapé, imprimé zèbre.', 'zebra print sleeveless dress'],
  ['toigo-cut-out-dress', 'dress', 'Robe Girafe Manches Longues', 115, 'Jersey stretch, découpes à la taille.', 'giraffe print long sleeve cut out dress'],
  ['toigo-dress-with-tiered-skirt', 'dress', 'Robe Bohème à Volants', 139, 'Coton fleuri, jupe étagée.', 'white floral tiered dress'],
  ['toigo-camisole-dress-with-full-skirt', 'dress', 'Robe Patineuse Lilas', 119, 'Bretelles fines, jupe ample.', 'lilac camisole dress with full skirt'],
  ['toigo-strapless-ruffle-top-dress', 'dress', 'Robe Bustier Fleurie', 105, 'Épaules dénudées, volant en dentelle.', 'off shoulder floral dress with lace ruffle'],
  ['aethelraed-flapper-dress', 'dress', 'Robe Années 20 Émeraude', 149, 'Inspiration charleston, imprimé émeraude.', 'green printed 1920s flapper dress'],
  ['toigo-halter-dress-with-fluted-skirt', 'dress', 'Robe Sirène Zèbre', 159, 'Coupe sirène, dos nu, imprimé zèbre rouge.', 'red zebra print mermaid halter gown'],
  ['toigo-female-suit', 'outfit', 'Tailleur Jupe Graphite', 249, 'Veste cintrée et jupe droite à fines rayures.', 'charcoal pinstripe skirt suit with white blouse'],
  ['toigo-female-double-breasted-suit', 'outfit', 'Costume Croisé Gris', 279, 'Veste croisée, pantalon cigarette, cravate.', 'grey double breasted pant suit'],
  ['toigo-female-suit-2', 'outfit', 'Tailleur Pantalon Fuchsia', 259, 'Veste courte et pantalon fuselé.', 'fuchsia pink pant suit'],
  ['female-elegantsuit01', 'outfit', 'Chemise Rayée & Jupe Crayon', 139, 'Chemise rayée bordeaux, jupe crayon kaki.', 'striped burgundy blouse with khaki pencil skirt'],
  ['female-sportsuit01', 'outfit', 'Ensemble Sport', 69, 'Brassière bleue et legging noir.', 'blue sports crop top with black leggings'],
  ['toigo-ballet-flats', 'shoes', 'Ballerines Noires', 59, 'Cuir souple, bout rond.', ''],
  ['toigo-stiletto-booties', 'shoes', 'Bottines Stiletto Rouges', 149, 'Daim rouge, talon aiguille.', ''],
  ['toigo-ankle-boots-female', 'shoes', 'Bottines Blanches', 129, 'Cuir lisse blanc, petit talon doré.', ''],
  ['shoes01', 'shoes', 'Derbies Fauves', 119, 'Cuir patiné, portées avec chaussettes.', ''],
  ['shoes03', 'shoes', 'Derbies Daim Noir', 125, 'Daim noir, semelle crantée.', ''],
  ['shoes05', 'shoes', 'Baskets Blanches', 89, 'Cuir blanc, empiècements gris.', ''],
];

const MALE: Def[] = [
  ['namuhekam-male-polo-shirt', 'top', 'Henley Gris Chiné', 49, 'Jersey flammé, patte boutonnée.', 'grey henley t-shirt', LIGHT],
  ['elvs-crude-t-shirt-male', 'top', 'T-shirt Blanc', 19, 'Coton épais, col rond.', 'white crew neck t-shirt', LIGHT],
  ['toigo-wool-pants', 'bottom', 'Pantalon Laine', 89, 'Laine froide anthracite.', 'charcoal wool trousers'],
  ['cortu-cargo-pants', 'bottom', 'Cargo Kaki', 69, 'Toile de coton, poches à rabat.', 'dark khaki cargo pants'],
  ['cortu-jeans-shorts', 'bottom', 'Short en Jean', 39, 'Denim brut.', 'blue denim shorts'],
  ['toigo-male-suit-3', 'outfit', 'Costume Marine', 329, 'Laine marine, chemise blanche, cravate rose.', 'navy suit with white shirt and pink tie'],
  ['toigo-male-double-breasted-suit', 'outfit', 'Costume Croisé Rayé', 349, 'Rayure tennis, veste croisée.', 'navy pinstripe double breasted suit'],
  ['toigo-suit-with-dinner-jacket', 'outfit', 'Smoking Veste Blanche', 389, 'Veste de smoking ivoire, nœud papillon.', 'white dinner jacket tuxedo with black trousers'],
  ['male-elegantsuit01', 'outfit', 'Costume Noir Classique', 299, 'Deux-pièces noir, cravate rayée.', 'black two piece suit with striped tie'],
  ['male-casualsuit01', 'outfit', 'Chemise Denim & Jean', 119, 'Chemise chambray, jean délavé, ceinture.', 'blue denim shirt with washed jeans'],
  ['male-casualsuit03', 'outfit', 'Chemise Rayée & Jean', 109, 'Chemise rayée bordeaux, jean clair.', 'burgundy striped shirt with light jeans'],
  ['male-casualsuit05', 'outfit', 'Saharienne & Jean', 169, 'Veste saharienne kaki, jean clair.', 'khaki field jacket with light jeans'],
  ['male-casualsuit06', 'outfit', 'T-shirt & Jean Délavé', 79, 'T-shirt blanc et jean délavé.', 'white t-shirt with light washed jeans'],
  ['male-worksuit01', 'outfit', 'Salopette Denim', 89, 'Denim clair, t-shirt blanc.', 'light denim overalls with white t-shirt'],
  ['toigo-ankle-boots-male', 'shoes', 'Boots Cuir Marron', 159, 'Cuir gras, petit talon.', ''],
  ['shoes01', 'shoes', 'Derbies Fauves', 119, 'Cuir patiné.', ''],
  ['shoes02', 'shoes', 'Baskets Camouflage', 79, 'Toile imprimée, semelle gomme.', ''],
  ['shoes04', 'shoes', 'Derbies Noires', 125, 'Cuir noir lisse.', ''],
  ['shoes06', 'shoes', 'Running Bleues', 99, 'Mesh technique, semelle amortissante.', ''],
];

const garments = manifest.garments as unknown as ManifestGarment[];

const build = (shape: Shape, defs: Def[]): Product[] =>
  defs.flatMap(([id, category, name, price, description, aiPrompt, swatches]) => {
    const g = garments.find((m) => m.id === id && m.shape === shape);
    if (!g) {
      console.warn(`Vêtement absent du manifeste : ${shape}/${id}`);
      return [];
    }
    return [{
      key: `${shape}/${id}`, id, shape, name, price, category, description, aiPrompt, swatches,
      model: g.file, thumb: g.thumb, hides: g.hides, zDepth: g.zDepth, points: g.points,
      author: g.author, source: g.source,
    }];
  });

export const PRODUCTS: Product[] = [...build('female', FEMALE), ...build('male', MALE)];
export const productByKey = (key: string) => PRODUCTS.find((p) => p.key === key);

export interface Avatar {
  id: string;
  name: string;
  shape: Shape;
  model: string;
  portrait: string;
}

export const AVATARS: Avatar[] = (manifest.avatars as { id: string; name: string; shape: string; file: string }[]).map((a) => ({
  id: a.id, name: a.name, shape: a.shape as Shape, model: a.file, portrait: `portraits/${a.id}.webp`,
}));

/** Looks éditoriaux, à parcourir comme un défilé. */
export interface Look {
  name: string;
  shape: Shape;
  items: string[]; // ids de produits
}

export const LOOKS: Look[] = [
  { name: 'Atelier', shape: 'female', items: ['toigo-fisherman-sweater', 'toigo-long-full-skirt', 'toigo-ankle-boots-female'] },
  { name: 'Graphite', shape: 'female', items: ['toigo-female-suit', 'shoes03'] },
  { name: 'Soirée', shape: 'female', items: ['toigo-halter-dress-midi', 'toigo-stiletto-booties'] },
  { name: 'Week-end', shape: 'female', items: ['toigo-basic-tucked-t-shirt', 'cortu-jeans-shorts', 'shoes05'] },
  { name: 'Bohème', shape: 'female', items: ['toigo-dress-with-tiered-skirt', 'toigo-ballet-flats'] },
  { name: 'Rock', shape: 'female', items: ['toigo-bodice-style-top', 'frankyaye-mini-skirt-01', 'toigo-stiletto-booties'] },
  { name: 'Fuchsia', shape: 'female', items: ['toigo-female-suit-2', 'toigo-ballet-flats'] },
  { name: 'Sauvage', shape: 'female', items: ['toigo-cut-out-dress', 'toigo-ankle-boots-female'] },
  { name: 'Riviera', shape: 'female', items: ['toigo-camisole-top', 'toigo-wool-pants', 'shoes01'] },
  { name: 'Gala', shape: 'female', items: ['toigo-halter-dress-with-fluted-skirt', 'toigo-stiletto-booties'] },
  { name: 'Bureau', shape: 'male', items: ['toigo-male-suit-3', 'shoes04'] },
  { name: 'Casual', shape: 'male', items: ['male-casualsuit05', 'toigo-ankle-boots-male'] },
  { name: 'Smoking', shape: 'male', items: ['toigo-suit-with-dinner-jacket', 'shoes04'] },
  { name: 'Été', shape: 'male', items: ['elvs-crude-t-shirt-male', 'cortu-jeans-shorts', 'shoes06'] },
  { name: 'Denim', shape: 'male', items: ['male-casualsuit01', 'shoes01'] },
];

/** Tenue de base portée par défaut (évite un avatar dévêtu). */
export const BASE_OUTFIT: Record<Shape, string[]> = {
  female: ['toigo-basic-tucked-t-shirt', 'toigo-wool-pants', 'toigo-ballet-flats'],
  male: ['elvs-crude-t-shirt-male', 'toigo-wool-pants', 'shoes04'],
};

/**
 * Règles d'habillage : une robe ou un ensemble remplace haut et bas,
 * et inversement. Une seule pièce par catégorie.
 */
export function equip(current: Product[], p: Product): Product[] {
  const conflicts: Record<Category, Category[]> = {
    top: ['top', 'dress', 'outfit'],
    bottom: ['bottom', 'dress', 'outfit'],
    dress: ['top', 'bottom', 'dress', 'outfit'],
    outfit: ['top', 'bottom', 'dress', 'outfit'],
    shoes: ['shoes'],
  };
  return [...current.filter((c) => c.shape === p.shape && !conflicts[p.category].includes(c.category)), p];
}

export const lookProducts = (look: Look) =>
  look.items.map((id) => productByKey(`${look.shape}/${id}`)).filter((p): p is Product => !!p);

/** Résout un chemin d'asset de `public/` selon la base de déploiement. */
export const asset = (path: string) =>
  /^(https?:|blob:|data:)/.test(path) ? path : `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;

export const dressing = (path: string) => asset(`dressing/${path}`);
