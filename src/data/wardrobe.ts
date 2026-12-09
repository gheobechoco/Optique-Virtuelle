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
export type Category = 'top' | 'bottom' | 'dress' | 'outfit' | 'shoes' | 'accessory';
export type JointName = 'shoulderL' | 'shoulderR' | 'hipL' | 'hipR' | 'kneeL' | 'kneeR';

export const CATEGORIES: { id: Category; label: string; plural: string }[] = [
  { id: 'top', label: 'Haut', plural: 'Hauts' },
  { id: 'bottom', label: 'Bas', plural: 'Pantalons & jupes' },
  { id: 'dress', label: 'Robe', plural: 'Robes' },
  { id: 'outfit', label: 'Ensemble', plural: 'Tailleurs & ensembles' },
  { id: 'shoes', label: 'Chaussures', plural: 'Chaussures' },
  { id: 'accessory', label: 'Accessoire', plural: 'Accessoires' },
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
  ar?: string;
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
  /** Version articulée (squelette) pour le miroir 3D en direct. */
  arModel?: string;
  /** Tissu de l'espace admin posé sur un patron 3D de la collection (`model` = patron). */
  fabricPhoto?: import('../lib/fabric').FabricPhoto;
  /** Articulations projetées dans la photo produit (pixels), pour le miroir AR. */
  points: Record<string, [number, number]>;
  author: string;
  source: string;
  /** Imprimé de la collection « Racines » (null pour les pièces d'origine). */
  print: string | null;
  /** « collection » : pièce 3D du pipeline ; « admin » : article ajouté dans l'espace administrateur. */
  origin: 'collection' | 'admin' | 'photo';
  /** Photo de l'article (URL directe, ex. fichier stocké dans IndexedDB) ; sinon la photo produit 3D. */
  image?: string;
  /** Photo éditoriale du catalogue, distincte du visuel détouré pour l'essayage AR. */
  catalogImage?: string;
  /** Crédit d'une photo d'illustration sous licence libre (auteur, licence) : ce n'est pas une photo du stock. */
  photoCredit?: string;
  glbUrl?: string;
  promoPrice?: number;
  stock?: number;
  /** Tailles épuisées d'après le serveur (stock à 0) : affichées mais non sélectionnables. */
  soldOutSizes?: string[];
  status?: 'en_stock' | 'rupture' | 'brouillon';
  sizes?: string[];
  composition?: string;
  /** Matière principale et occasions (Styliste) : saisies dans l'admin, sinon déduites. */
  fabric?: import('../lib/style').Fabric;
  occasions?: import('../lib/style').Occasion[];
  /** Tenue couvrante (manches et longueur) : précisé pour les articles photo, sinon déduit. */
  couvrant?: boolean;
  /** Coupe saisie par la boutique (« taille petit / grand ») : corrige la taille conseillée. */
  coupe?: import('../lib/sizing').Coupe;
  /** Collection jeunes et enfants : tailles par âge, ni cabine 3D ni essayage sur photo. */
  enfant?: boolean;
}

type Def = [id: string, category: Category, name: string, price: number, description: string, aiPrompt: string, swatches?: string[]];

const LIGHT = ['#ffffff', '#efe2cf', '#b9cbe0', '#c9d8c2', '#3b3b3b'];

const FEMALE: Def[] = [
  ['joepal-crude-t-shirt-female', 'top', 'T-shirt Coton Blanc', 5500, 'Coton bio, coupe ajustée.', 'white fitted cotton t-shirt', LIGHT],
  ['crop-wax-medaillons', 'top', 'Top Wax Lomé', 14500, 'Coton wax, grands médaillons fuchsia et or sur fond roi.', 'blue african wax print fitted top with pink and yellow circle medallions'],
  ['tee-bogolan', 'top', 'T-shirt Bogolan Ségou', 11500, 'Jersey noir imprimé de symboles bogolan.', 'black t-shirt with white african mud cloth bogolan symbols'],
  ['tee-batik-vert', 'top', 'T-shirt Batik Abidjan', 10500, 'Rayures vertes façon batik, craquelures de cire.', 'green and white batik striped t-shirt'],
  ['crop-batik-vert', 'top', 'Crop Top Batik Abidjan', 9500, 'Coton, rayures horizontales batik, coupe courte.', 'green and white horizontal striped batik cropped t-shirt'],
  ['pull-kente', 'top', 'Pull Kente Kumasi', 28000, 'Maille jacquard aux couleurs du kente.', 'kente pattern knit sweater in gold green red and black'],
  ['sarouel-chevrons-violet', 'bottom', 'Pantalon Ample Dakar Violet', 23500, 'Coupe ample, chevrons sur fond marbré lilas.', 'wide leg pants with purple chevron african print'],
  ['sarouel-chevrons-safran', 'bottom', 'Pantalon Ample Dakar Safran', 23500, 'Coupe ample, chevrons noirs sur fond safran.', 'wide leg pants with black chevrons on saffron yellow print'],
  ['pantalon-batik-vert', 'bottom', 'Pantalon Batik Abidjan', 25000, 'Rayures verticales vertes, taille haute.', 'green and white striped batik trousers'],
  ['jupe-longue-wax', 'bottom', 'Jupe Longue Wax Cotonou', 26500, 'Jupe ample longueur cheville, wax à médaillons.', 'long full maxi skirt in blue african wax print with circles'],
  ['jupe-adire', 'bottom', 'Jupe Adire Abeokuta', 26500, 'Indigo teint à la main, motifs adire.', 'long indigo adire print maxi skirt'],
  ['robe-bogolan-terre', 'dress', 'Robe Bogolan Bamako', 38000, 'Coupe droite, bogolan terre cuite.', 'terracotta mud cloth bogolan shift dress'],
  ['robe-wax-medaillons', 'dress', 'Robe Wax Libreville', 41000, 'Bretelles fines, jupe ample en wax.', 'african wax print flared dress with blue pink and gold circles'],
  ['robe-kente', 'dress', 'Robe Kente Accra', 44000, 'Dos nu, kente tissé, longueur midi.', 'kente pattern halter midi dress'],
  // Patrons africains (pipeline/patrons.py) : boubou, kaba, robe pagne
  ['boubou-wax-fleurs', 'dress', 'Boubou Wax Fleuri Dakar', 35000, 'Grand boubou trapèze jusqu’aux chevilles, manches en cloche, wax fleuri.', 'long flowing african boubou kaftan dress with wide bell sleeves in yellow wax print with red hibiscus flowers'],
  ['boubou-bazin-femme', 'dress', 'Boubou Bazin Riche Bamako', 56000, 'Bazin damassé bordeaux, ample, longueur cheville.', 'long wide burgundy damask bazin riche boubou dress with bell sleeves'],
  ['kaba-sirene-wax', 'dress', 'Kaba Sirène Yaoundé', 40000, 'Ajustée jusqu’au genou, corolle jusqu’aux chevilles, wax bleu et orange.', 'fitted african wax print mermaid maxi dress kaba in blue with orange flowers'],
  ['robe-pagne-kente', 'dress', 'Robe Pagne Kente Kumasi', 37000, 'Bretelles, jupe longue et ample en pagne kente.', 'sleeveless kente print maxi dress with full skirt'],
  ['toigo-ballet-flats', 'shoes', 'Ballerines Noires', 17500, 'Cuir souple, bout rond.', ''],
  ['toigo-stiletto-booties', 'shoes', 'Bottines Stiletto Rouges', 44000, 'Daim rouge, talon aiguille.', ''],
  ['toigo-ankle-boots-female', 'shoes', 'Bottines Blanches', 38000, 'Cuir lisse blanc, petit talon doré.', ''],
  ['shoes05', 'shoes', 'Baskets Blanches', 26500, 'Cuir blanc, empiècements gris.', ''],
];

/** Patrons 3D internes (female) : tenue de base des mannequins et formes génériques proposées
 * comme patrons dans l'admin. Ils ne sont PAS vendus (absents de la vitrine). */
const FEMALE_PATTERNS: Def[] = [
  ['toigo-basic-tucked-t-shirt', 'top', 'T-shirt Essentiel', 7500, 'Jersey de coton chiné, manches courtes, col rond.', 'grey cotton crew neck t-shirt', LIGHT],
  ['toigo-fisherman-sweater', 'top', 'Pull Côtelé Corail', 23500, 'Maille côtelée épaisse, col rond, manches longues.', 'coral red ribbed knit sweater'],
  ['toigo-turtleneck-halter-top', 'top', 'Top Col Montant Dos Nu', 13500, 'Jersey fluide, col roulé, épaules dégagées.', 'pink sleeveless turtleneck halter top'],
  ['toigo-camisole-top', 'top', 'Caraco Paisley', 11500, 'Imprimé cachemire, fines bretelles.', 'pink paisley print camisole top'],
  ['toigo-keyhole-tank-top', 'top', 'Débardeur Girafe', 10500, 'Imprimé animal, encolure goutte.', 'giraffe print keyhole tank top'],
  ['toigo-bodice-style-top', 'top', 'Bustier Papillon', 16000, 'Bustier structuré noir, broderie papillon.', 'black bustier top with butterfly embroidery'],
  ['toigo-wool-pants', 'bottom', 'Pantalon Laine Anthracite', 26500, 'Laine froide, coupe droite, pli marqué.', 'charcoal grey wool straight trousers'],
  ['toigo-harem-pants', 'bottom', 'Sarouel Fleuri', 17500, 'Viscose imprimée, chevilles resserrées.', 'floral print harem pants'],
  ['cortu-cargo-pants', 'bottom', 'Pantalon Cargo Kaki', 20500, 'Toile de coton, poches à rabat.', 'dark khaki cargo pants'],
  ['cortu-jeans-shorts', 'bottom', 'Short en Jean', 11500, 'Denim brut, taille haute.', 'blue denim shorts'],
  ['toigo-long-full-skirt', 'bottom', 'Jupe Longue Aquarelle', 22000, 'Jupe ample longueur cheville, imprimé aquarelle.', 'long full skirt with watercolor print'],
  ['toigo-tiered-skirt', 'bottom', 'Jupe à Volants Dégradé', 19000, 'Mousseline superposée, dégradé de roses.', 'pink ombre tiered ruffle skirt'],
  ['toigo-tiered-mini-skirt', 'bottom', 'Mini-jupe à Volants', 14500, 'Volants superposés, noir mat.', 'black tiered ruffle mini skirt'],
  ['toigo-skirt-with-lace-ruffle', 'bottom', 'Jupe Liberty Dentelle', 16000, 'Imprimé fleuri, ourlet en dentelle.', 'blue floral skirt with lace hem'],
  ['frankyaye-mini-skirt-01', 'bottom', 'Mini-jupe Tartan', 13500, 'Lainage écossais rouge.', 'red tartan mini skirt'],
  ['toigo-shift-dress', 'dress', 'Robe Droite Anthracite', 29000, 'Maille piquée, coupe droite, col V.', 'charcoal sleeveless shift dress'],
  ['toigo-halter-dress-midi', 'dress', 'Robe Midi Bordeaux', 38000, 'Crêpe imprimé, dos nu, longueur midi.', 'burgundy halter neck midi dress'],
  ['toigo-halter-dress-knee-length', 'dress', 'Robe Évasée Léopard', 32000, 'Jupe évasée, imprimé léopard rouge.', 'red leopard print halter dress'],
  ['toigo-keyhole-neck-dress', 'dress', 'Robe Zébrée', 28000, 'Jersey drapé, imprimé zèbre.', 'zebra print sleeveless dress'],
  ['toigo-cut-out-dress', 'dress', 'Robe Girafe Manches Longues', 34000, 'Jersey stretch, découpes à la taille.', 'giraffe print long sleeve cut out dress'],
  ['toigo-dress-with-tiered-skirt', 'dress', 'Robe Bohème à Volants', 41000, 'Coton fleuri, jupe étagée.', 'white floral tiered dress'],
  ['toigo-camisole-dress-with-full-skirt', 'dress', 'Robe Patineuse Lilas', 35000, 'Bretelles fines, jupe ample.', 'lilac camisole dress with full skirt'],
  ['toigo-strapless-ruffle-top-dress', 'dress', 'Robe Bustier Fleurie', 31000, 'Épaules dénudées, volant en dentelle.', 'off shoulder floral dress with lace ruffle'],
  ['aethelraed-flapper-dress', 'dress', 'Robe Années 20 Émeraude', 44000, 'Inspiration charleston, imprimé émeraude.', 'green printed 1920s flapper dress'],
  ['toigo-halter-dress-with-fluted-skirt', 'dress', 'Robe Sirène Zèbre', 47000, 'Coupe sirène, dos nu, imprimé zèbre rouge.', 'red zebra print mermaid halter gown'],
  ['toigo-female-suit', 'outfit', 'Tailleur Jupe Graphite', 73500, 'Veste cintrée et jupe droite à fines rayures.', 'charcoal pinstripe skirt suit with white blouse'],
  ['toigo-female-double-breasted-suit', 'outfit', 'Costume Croisé Gris', 82500, 'Veste croisée, pantalon cigarette, cravate.', 'grey double breasted pant suit'],
  ['toigo-female-suit-2', 'outfit', 'Tailleur Pantalon Fuchsia', 76500, 'Veste courte et pantalon fuselé.', 'fuchsia pink pant suit'],
  ['female-elegantsuit01', 'outfit', 'Chemise Rayée & Jupe Crayon', 41000, 'Chemise rayée bordeaux, jupe crayon kaki.', 'striped burgundy blouse with khaki pencil skirt'],
  ['female-sportsuit01', 'outfit', 'Ensemble Sport', 20500, 'Brassière bleue et legging noir.', 'blue sports crop top with black leggings'],
  // Essentiels (tenue de base des avatars)
  ['brassiere-cotelee', 'top', 'Brassière Côtelée Amara', 8500, 'Maille côtelée anthracite, encolure carrée.', 'charcoal ribbed knit square neck sports bra'],
  ['shorty-cotele', 'bottom', 'Cycliste Côtelé Amara', 7500, 'Maille côtelée anthracite, taille haute, mi-cuisse.', 'charcoal ribbed knit high waisted bike shorts'],
  // Collection « Racines » : imprimés originaux d'inspiration africaine (pipeline/prints.py)
  ['shoes01', 'shoes', 'Derbies Fauves', 35000, 'Cuir patiné, portées avec chaussettes.', ''],
  ['shoes03', 'shoes', 'Derbies Daim Noir', 37000, 'Daim noir, semelle crantée.', ''],
];

const MALE: Def[] = [
  ['toigo-wool-pants', 'bottom', 'Pantalon Laine', 26500, 'Laine froide anthracite.', 'charcoal wool trousers'],
  ['cortu-cargo-pants', 'bottom', 'Cargo Kaki', 20500, 'Toile de coton, poches à rabat.', 'dark khaki cargo pants'],
  ['chemise-batik-vert', 'top', 'Chemise Batik Abidjan', 20500, 'Coton, rayures batik vertes, manches courtes.', 'green and white horizontal striped batik short sleeve shirt'],
  ['pantalon-batik-homme', 'bottom', 'Pantalon Batik Abidjan', 26500, 'Rayures verticales vertes, coupe droite.', 'green and white vertical striped batik trousers'],
  ['chemise-bogolan', 'top', 'Chemise Bogolan Mopti', 20500, 'Coton, symboles bogolan blancs, patte boutonnée.', 'black short sleeve shirt with white bogolan mud cloth symbols'],
  ['chemise-bogolan-terre', 'top', 'Chemise Bogolan Djenné', 20500, 'Coton terre cuite, symboles bogolan.', 'terracotta short sleeve shirt with black bogolan mud cloth print'],
  ['tee-kente-homme', 'top', 'T-shirt Kente Kumasi', 13500, 'Jersey imprimé kente.', 'kente print t-shirt'],
  ['pantalon-adire', 'bottom', 'Pantalon Adire Lagos', 28000, 'Indigo, motifs adire, coupe droite.', 'indigo adire print trousers'],
  // Patrons africains (pipeline/patrons.py)
  ['grand-boubou-bazin', 'outfit', 'Grand Boubou Bazin Indigo', 65000, 'Bazin riche damassé, très ample, manches tombantes, longueur cheville.', 'long wide indigo blue damask bazin grand boubou robe for men with large drooping sleeves'],
  ['grand-boubou-blanc', 'outfit', 'Grand Boubou Bazin Blanc', 61000, 'Bazin blanc cassé damassé, pour les fêtes et la prière du vendredi.', 'long wide off-white damask bazin grand boubou robe for men'],
  ['kaftan-bordeaux', 'outfit', 'Kaftan Bordeaux Saint-Louis', 44000, 'Coupe longue et droite, manches longues, bazin bordeaux.', 'long straight burgundy damask kaftan for men with long sleeves'],
  ['dashiki', 'top', 'Dashiki Accra', 16000, 'Tunique ample mi-cuisse, rosaces rouge, or et vert.', 'black dashiki tunic with red yellow green star medallions'],
  ['toigo-ankle-boots-male', 'shoes', 'Boots Cuir Marron', 47000, 'Cuir gras, petit talon.', ''],
  ['shoes01', 'shoes', 'Derbies Fauves', 35000, 'Cuir patiné.', ''],
  ['shoes04', 'shoes', 'Derbies Noires', 37000, 'Cuir noir lisse.', ''],
];

/** Patrons 3D internes (male) : tenue de base des mannequins et formes génériques proposées
 * comme patrons dans l'admin. Ils ne sont PAS vendus (absents de la vitrine). */
const MALE_PATTERNS: Def[] = [
  ['namuhekam-male-polo-shirt', 'top', 'Henley Gris Chiné', 14500, 'Jersey flammé, patte boutonnée.', 'grey henley t-shirt', LIGHT],
  ['elvs-crude-t-shirt-male', 'top', 'T-shirt Blanc', 5500, 'Coton épais, col rond.', 'white crew neck t-shirt', LIGHT],
  ['cortu-jeans-shorts', 'bottom', 'Short en Jean', 11500, 'Denim brut.', 'blue denim shorts'],
  ['toigo-male-suit-3', 'outfit', 'Costume Marine', 97000, 'Laine marine, chemise blanche, cravate rose.', 'navy suit with white shirt and pink tie'],
  ['toigo-male-double-breasted-suit', 'outfit', 'Costume Croisé Rayé', 103000, 'Rayure tennis, veste croisée.', 'navy pinstripe double breasted suit'],
  ['toigo-suit-with-dinner-jacket', 'outfit', 'Smoking Veste Blanche', 115000, 'Veste de smoking ivoire, nœud papillon.', 'white dinner jacket tuxedo with black trousers'],
  ['male-elegantsuit01', 'outfit', 'Costume Noir Classique', 88000, 'Deux-pièces noir, cravate rayée.', 'black two piece suit with striped tie'],
  ['male-casualsuit01', 'outfit', 'Chemise Denim & Jean', 35000, 'Chemise chambray, jean délavé, ceinture.', 'blue denim shirt with washed jeans'],
  ['male-casualsuit03', 'outfit', 'Chemise Rayée & Jean', 32000, 'Chemise rayée bordeaux, jean clair.', 'burgundy striped shirt with light jeans'],
  ['male-casualsuit05', 'outfit', 'Saharienne & Jean', 50000, 'Veste saharienne kaki, jean clair.', 'khaki field jacket with light jeans'],
  ['male-casualsuit06', 'outfit', 'T-shirt & Jean Délavé', 23500, 'T-shirt blanc et jean délavé.', 'white t-shirt with light washed jeans'],
  ['male-worksuit01', 'outfit', 'Salopette Denim', 26500, 'Denim clair, t-shirt blanc.', 'light denim overalls with white t-shirt'],
  ['tee-chine-homme', 'top', 'Débardeur Chiné Kofi', 6500, 'Jersey de coton chiné gris, emmanchures profondes.', 'heather grey cotton tank top'],
  ['short-jersey-homme', 'bottom', 'Boxer Jersey Kofi', 5500, 'Jersey stretch anthracite, coupe près du corps.', 'charcoal jersey boxer briefs'],
  ['shoes02', 'shoes', 'Baskets Camouflage', 23500, 'Toile imprimée, semelle gomme.', ''],
  ['shoes06', 'shoes', 'Running Bleues', 29000, 'Mesh technique, semelle amortissante.', ''],
];

const garments = manifest.garments as unknown as ManifestGarment[];

const CATALOG_PHOTOS: Record<string, string> = {
  'female/sarouel-chevrons-violet': 'collection/pantalon-imprime-violet.jpg',
  'female/robe-wax-medaillons': 'collection/robe-wax-bleue.jpg',
  'male/chemise-bogolan': 'collection/chemise-noire-brodee.jpg',
  'male/chemise-bogolan-terre': 'collection/chemise-bogolan.jpg',
};

/**
 * Photos d'illustration sous licence libre (Wikimedia Commons), pour les articles sans photo du stock.
 * Visages recadrés. Crédits complets : public/collection/libres/CREDITS.md
 */
const FREE_PHOTOS: Record<string, { src: string; credit: string }> = {
  'male/shoes04': { src: 'collection/libres/derbies-noires.jpg', credit: "Wikipedia-ce — CC0, Wikimedia Commons" },
  'male/shoes01': { src: 'collection/libres/derbies-fauves.jpg', credit: "Wikipedia-ce — CC0, Wikimedia Commons" },
  'male/toigo-ankle-boots-male': { src: 'collection/libres/boots-cuir-marron.jpg', credit: "Evan-Amos — Public domain, Wikimedia Commons" },
  'female/toigo-ballet-flats': { src: 'collection/libres/ballerines-noires.jpg', credit: "SPERA.de — CC BY 2.0, Wikimedia Commons" },
  'male/cortu-cargo-pants': { src: 'collection/libres/cargo-kaki.jpg', credit: "Ocdp — CC0, Wikimedia Commons" },
};

/** Tailles proposées pour les pièces de la collection (modifiables par article dans l'admin). */
const CLOTHING_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL']; // XXL : le conseil de taille peut la recommander
const SHOE_SIZES: Record<Shape, string[]> = { female: ['36', '37', '38', '39', '40', '41'], male: ['40', '41', '42', '43', '44', '45'] };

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
      author: g.author, source: g.source, print: g.print ?? null, origin: 'collection', arModel: g.ar,
      catalogImage: CATALOG_PHOTOS[`${shape}/${id}`] ?? FREE_PHOTOS[`${shape}/${id}`]?.src,
      photoCredit: FREE_PHOTOS[`${shape}/${id}`]?.credit,
      sizes: category === 'shoes' ? SHOE_SIZES[shape] : category === 'accessory' ? undefined : CLOTHING_SIZES,
    }];
  });

// La collection « Racines » (imprimés) passe en tête de la vitrine, la tenue de base des mannequins en dernier
const ESSENTIALS = new Set(['brassiere-cotelee', 'shorty-cotele', 'tee-chine-homme', 'short-jersey-homme']);
const rank = (p: Product) => (ESSENTIALS.has(p.id) ? 2 : p.print ? 0 : 1);
export const PRODUCTS: Product[] = [...build('female', FEMALE), ...build('male', MALE)]
  .map((p, i) => ({ p, i }))
  .sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i)
  .map(({ p }) => p);

const WMC = 'Wikimedia Commons';
const MUSEE = `Stichting Nationaal Museum van Wereldculturen — CC BY-SA 3.0, ${WMC}`;
type PhotoDef = [shape: Shape, id: string, category: Category, name: string, price: number, description: string, credit: string, couvrant: boolean | undefined, fabric: import('../lib/style').Fabric, occasions: import('../lib/style').Occasion[]];
const PHOTO_DEFS: PhotoDef[] = [
  ['female', 'robe-ankara-fuchsia', 'dress', 'Robe Ankara Fuchsia', 17000, 'Wax ankara fuchsia et moutarde, buste smocké, jupe évasée aux genoux.', `ItunuIjila — CC BY-SA 4.0, ${WMC}`, false, 'coton', ['quotidien', 'soiree']],
  ['female', 'ensemble-kente-festival', 'outfit', 'Ensemble Kente Festival', 23500, 'Brassière kente orange, pantalon droit imprimé et cape kente.', `Fquasie — CC BY-SA 4.0, ${WMC}`, false, 'coton', ['soiree']],
  ['female', 'combinaison-adire-indigo', 'outfit', 'Combinaison Adire Indigo', 20500, 'Adire teint à la main, triangles indigo et blanc, bustier et jambes larges.', `Tunde Akangbe — CC BY-SA 4.0, ${WMC}`, false, 'coton', ['soiree', 'ceremonie']],
  ['female', 'ensemble-adire-rouge', 'outfit', 'Ensemble Adire Rouge', 19000, 'Bustier vert et pantalon 7/8 adire rouge à rayures tie-dye.', `Tunde Akangbe — CC BY-SA 4.0, ${WMC}`, false, 'coton', ['soiree']],
  ['female', 'pagne-kente-ceremonie', 'outfit', 'Pagne Kente de Cérémonie', 38000, 'Grand pagne kente tissé main, porté drapé pour les cérémonies.', `Brightina — CC0, ${WMC}`, true, 'coton', ['ceremonie']],
  ['female', 'jupe-kente-sirene', 'bottom', 'Jupe Sirène Kente', 15500, 'Tissage kente rouge et orange, coupe sirène.', MUSEE, true, 'coton', ['ceremonie', 'soiree']],
  ['female', 'blouse-kente', 'top', 'Blouse Kente et Coton Blanc', 12000, 'Buste en coton blanc, basque et liseré en kente.', MUSEE, false, 'coton', ['quotidien', 'ceremonie']],
  ['female', 'tee-masque-africain', 'top', 'T-shirt Masques', 7000, 'Jersey de coton imprimé de masques, manches courtes.', `Vivid Eloquence — CC BY-SA 4.0, ${WMC}`, false, 'coton', ['quotidien']],
  ['male', 'veste-kente', 'top', 'Veste Kente', 30500, 'Veste tailleur : devant en kente, manches et revers en coton blanc.', MUSEE, true, 'coton', ['ceremonie', 'soiree']],
  ['male', 'pantalon-blanc', 'bottom', 'Pantalon Coton Blanc', 11000, 'Pantalon droit en coton blanc, assorti à la veste kente.', MUSEE, true, 'coton', ['ceremonie', 'quotidien']],
];
/** Articles en photo réelle uniquement (pas de modèle 3D) : illustrations sous licence libre, visages recadrés. */
/** Coupes connues des articles photo (coupe sirène ajustée : taille petit). */
const COUPES: Record<string, import('../lib/sizing').Coupe> = { 'jupe-kente-sirene': 'petit' };

export const PHOTO_PRODUCTS: Product[] = PHOTO_DEFS.map(([shape, id, category, name, price, description, credit, couvrant, fabric, occasions]) => ({
  key: `${shape}/${id}`, id, shape, name, price, category, description,
  aiPrompt: `${name}, ${description}`.slice(0, 160),
  model: '', thumb: '', hides: [], zDepth: 0, points: {},
  author: credit.split(' — ')[0], source: 'Wikimedia Commons', print: null, origin: 'photo',
  catalogImage: `collection/libres/${id}.jpg`, photoCredit: credit, couvrant, fabric, occasions, coupe: COUPES[id],
  sizes: CLOTHING_SIZES,
}));
/** Vraie photo du vêtement (stock, admin ou photo libre) : seule condition pour être en vitrine. */
export const hasRealPhoto = (p: Product) => !!(p.image || p.catalogImage);

/** Tous les vêtements 3D : articles en vente + patrons internes (tenue de base, formes de l'admin). */
export const GARMENTS: Product[] = [...PRODUCTS, ...build('female', FEMALE_PATTERNS), ...build('male', MALE_PATTERNS)];
export const productByKey = (key: string) => GARMENTS.find((p) => p.key === key) ?? PHOTO_PRODUCTS.find((p) => p.key === key);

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
    accessory: ['accessory'],
  };
  return [...current.filter((c) => c.shape === p.shape && !conflicts[p.category].includes(c.category)), p];
}

export const lookProducts = (look: Look) =>
  look.items.map((id) => productByKey(`${look.shape}/${id}`)).filter((p): p is Product => !!p);

/**
 * Règle absolue : un personnage n'est JAMAIS nu. Toute tenue affichée est complétée par la
 * tenue de base des mannequins (brassière + cycliste, débardeur + boxer) là où rien ne couvre
 * le buste ou les jambes. Appliquée dans l'état de la boutique ET au rendu 3D (double sécurité).
 */
export const BASEWEAR: Record<Shape, { top: string; bottom: string }> = {
  female: { top: 'brassiere-cotelee', bottom: 'shorty-cotele' },
  male: { top: 'tee-chine-homme', bottom: 'short-jersey-homme' },
};
export function withBasewear(outfit: Product[], shape: Shape = outfit[0]?.shape ?? 'female'): Product[] {
  const o = outfit.filter((p) => p.shape === shape);
  const has = (...c: Category[]) => o.some((p) => c.includes(p.category));
  const add: Product[] = [];
  if (!has('top', 'dress', 'outfit')) add.push(productByKey(`${shape}/${BASEWEAR[shape].top}`)!);
  if (!has('bottom', 'dress', 'outfit')) add.push(productByKey(`${shape}/${BASEWEAR[shape].bottom}`)!);
  return [...o, ...add.filter(Boolean)];
}

/** Résout un chemin d'asset de `public/` selon la base de déploiement. */
export const asset = (path: string) =>
  /^(https?:|blob:|data:)/.test(path) ? path : `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;

export const dressing = (path: string) => asset(`dressing/${path}`);

/** Photo d'un article pour le catalogue et les aperçus. */
export const productImage = (p: Pick<Product, 'image' | 'catalogImage' | 'thumb'>) =>
  p.image ?? (p.catalogImage ? asset(p.catalogImage) : dressing(p.thumb));

/** Visuel détouré utilisé pour superposer le vêtement dans le miroir AR. */
export const tryOnImage = (p: Pick<Product, 'image' | 'thumb'>) => p.image ?? dressing(p.thumb);

/** Prix effectif (promotion comprise). */
export const effectivePrice = (p: Pick<Product, 'price' | 'promoPrice'>) => p.promoPrice ?? p.price;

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
