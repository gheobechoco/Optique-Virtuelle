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
import looksJson from './looks.json';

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
  print?: string | null;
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
  /** Imprimé de la collection « Racines » (null pour les pièces d'origine). */
  print: string | null;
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
  // Essentiels (tenue de base des avatars)
  ['brassiere-cotelee', 'top', 'Brassière Côtelée', 29, 'Maille côtelée anthracite, encolure carrée.', 'charcoal ribbed knit square neck sports bra'],
  ['shorty-cotele', 'bottom', 'Shorty Côtelé', 25, 'Maille côtelée anthracite, taille haute.', 'charcoal ribbed knit bike shorts'],
  // Collection « Racines » : imprimés originaux d'inspiration africaine (pipeline/prints.py)
  ['crop-wax-medaillons', 'top', 'Top Wax Médaillons', 49, 'Coton wax, grands médaillons fuchsia et or sur fond roi.', 'blue african wax print fitted top with pink and yellow circle medallions'],
  ['tee-bogolan', 'top', 'T-shirt Bogolan', 39, 'Jersey noir imprimé de symboles bogolan.', 'black t-shirt with white african mud cloth bogolan symbols'],
  ['tee-batik-vert', 'top', 'T-shirt Batik Rayé', 35, 'Rayures vertes façon batik, craquelures de cire.', 'green and white batik striped t-shirt'],
  ['pull-kente', 'top', 'Pull Kente', 95, 'Maille jacquard aux couleurs du kente.', 'kente pattern knit sweater in gold green red and black'],
  ['sarouel-chevrons-violet', 'bottom', 'Pantalon Ample Chevrons Violet', 79, 'Coupe ample, chevrons sur fond marbré lilas.', 'wide leg pants with purple chevron african print'],
  ['sarouel-chevrons-safran', 'bottom', 'Pantalon Ample Chevrons Safran', 79, 'Coupe ample, chevrons noirs sur fond safran.', 'wide leg pants with black chevrons on saffron yellow print'],
  ['pantalon-batik-vert', 'bottom', 'Pantalon Batik Rayé', 85, 'Rayures verticales vertes, taille haute.', 'green and white striped batik trousers'],
  ['jupe-longue-wax', 'bottom', 'Jupe Longue Wax', 89, 'Jupe ample longueur cheville, wax à médaillons.', 'long full maxi skirt in blue african wax print with circles'],
  ['jupe-adire', 'bottom', 'Jupe Longue Adire Indigo', 89, 'Indigo teint à la main, motifs adire.', 'long indigo adire print maxi skirt'],
  ['robe-bogolan-terre', 'dress', 'Robe Bogolan Terre', 129, 'Coupe droite, bogolan terre cuite.', 'terracotta mud cloth bogolan shift dress'],
  ['robe-wax-medaillons', 'dress', 'Robe Wax Évasée', 139, 'Bretelles fines, jupe ample en wax.', 'african wax print flared dress with blue pink and gold circles'],
  ['robe-kente', 'dress', 'Robe Kente Midi', 149, 'Dos nu, kente tissé, longueur midi.', 'kente pattern halter midi dress'],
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
  ['tee-chine-homme', 'top', 'T-shirt Chiné Gris', 25, 'Jersey de coton chiné.', 'heather grey cotton t-shirt'],
  ['short-jersey-homme', 'bottom', 'Short Jersey Anthracite', 29, 'Jersey stretch, coupe près du corps.', 'charcoal jersey shorts'],
  ['chemise-bogolan', 'top', 'Chemise Bogolan Noire', 69, 'Coton, symboles bogolan blancs, patte boutonnée.', 'black short sleeve shirt with white bogolan mud cloth symbols'],
  ['chemise-bogolan-terre', 'top', 'Chemise Bogolan Terre', 69, 'Coton terre cuite, symboles bogolan.', 'terracotta short sleeve shirt with black bogolan mud cloth print'],
  ['tee-kente-homme', 'top', 'T-shirt Kente', 45, 'Jersey imprimé kente.', 'kente print t-shirt'],
  ['pantalon-adire', 'bottom', 'Pantalon Adire Indigo', 95, 'Indigo, motifs adire, coupe droite.', 'indigo adire print trousers'],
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
      author: g.author, source: g.source, print: g.print ?? null,
    }];
  });

// La collection « Racines » (imprimés) passe en tête de la vitrine
export const PRODUCTS: Product[] = [...build('female', FEMALE), ...build('male', MALE)]
  .map((p, i) => ({ p, i }))
  .sort((a, b) => Number(!!b.p.print) - Number(!!a.p.print) || a.i - b.i)
  .map(({ p }) => p);
export const productByKey = (key: string) => PRODUCTS.find((p) => p.key === key);

export interface Avatar {
  id: string;
  name: string;
  shape: Shape;
  model: string;
  portrait: string;
  /** Taille en mètres (cadrage des vues buste / visage). */
  height: number;
}

export const AVATARS: Avatar[] = (manifest.avatars as { id: string; name: string; shape: string; file: string; height: number }[]).map((a) => ({
  id: a.id, name: a.name, shape: a.shape as Shape, model: a.file, portrait: `portraits/${a.id}.webp`, height: a.height,
}));

/**
 * Looks éditoriaux (src/data/looks.json, partagé avec le pipeline qui en rend les photos).
 * `avatar` : mannequin qui porte le look dans le défilé.
 * `photo` (optionnel) : photo personnalisée du look (ex. générée par IA), chemin relatif à public/.
 * Sans `photo`, le défilé utilise le rendu automatique `dressing/looks/<id>.webp`.
 */
export interface Look {
  id: string;
  name: string;
  shape: Shape;
  avatar: string;
  items: string[]; // ids de produits
  photo?: string;
}

export const LOOKS: Look[] = looksJson as Look[];

export const lookPhoto = (look: Look) => (look.photo ? asset(look.photo) : dressing(`looks/${look.id}.webp`));

/** Tenue portée à l'ouverture de la cabine (évite un avatar dévêtu). */
export const BASE_OUTFIT: Record<Shape, string[]> = {
  female: ['crop-wax-medaillons', 'jupe-longue-wax', 'toigo-ballet-flats'],
  male: ['chemise-bogolan', 'toigo-wool-pants', 'shoes04'],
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

/**
 * « Complétez le look » : pièces souvent associées aux pièces portées dans les looks
 * de la collection, en priorité celles des catégories manquantes (ex. chaussures).
 */
export function completeTheLook(outfit: Product[], limit = 3): Product[] {
  if (!outfit.length) return [];
  const shape = outfit[0].shape;
  const worn = new Set(outfit.map((p) => p.id));
  const has = new Set(outfit.map((p) => p.category));
  const full = has.has('dress') || has.has('outfit') || (has.has('top') && has.has('bottom'));
  const score = new Map<string, number>();
  for (const look of LOOKS) {
    if (look.shape !== shape) continue;
    const overlap = look.items.filter((id) => worn.has(id)).length;
    if (!overlap) continue;
    for (const id of look.items) if (!worn.has(id)) score.set(id, (score.get(id) ?? 0) + overlap);
  }
  return [...score.entries()]
    .map(([id, s]) => ({ p: productByKey(`${shape}/${id}`), s }))
    .filter((x): x is { p: Product; s: number } => !!x.p)
    // Catégories manquantes d'abord (ex. chaussures), puis pièces de rechange des looks associés
    .sort((a, b) => Number(has.has(a.p.category) || (full && a.p.category !== 'shoes')) -
      Number(has.has(b.p.category) || (full && b.p.category !== 'shoes')) || b.s - a.s)
    .slice(0, limit)
    .map(({ p }) => p);
}

/** Variante qui complète toujours jusqu'à `limit` avec les pièces les plus portées de la collection. */
export function completeTheLookFilled(outfit: Product[], limit = 3): Product[] {
  const picks = completeTheLook(outfit, limit);
  if (!outfit.length || picks.length >= limit) return picks;
  const shape = outfit[0].shape;
  const has = new Set(outfit.map((p) => p.category));
  const taken = new Set([...outfit, ...picks].map((p) => p.key));
  const popularity = new Map<string, number>();
  for (const look of LOOKS) if (look.shape === shape) for (const id of look.items) popularity.set(id, (popularity.get(id) ?? 0) + 1);
  const extra = [...popularity.entries()]
    .map(([id, n]) => ({ p: productByKey(`${shape}/${id}`), n }))
    .filter((x): x is { p: Product; n: number } => !!x.p && !taken.has(x.p.key))
    .sort((a, b) => Number(has.has(a.p.category)) - Number(has.has(b.p.category)) || b.n - a.n)
    .map(({ p }) => p);
  return [...picks, ...extra].slice(0, limit);
}
