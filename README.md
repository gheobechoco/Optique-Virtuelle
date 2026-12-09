# Tissoir

> **Tissoir** = *tissu* + *miroir* : le miroir de la mode africaine, pensé au Gabon. Logo, palette et icônes : [`docs/marque/`](docs/marque/charte.html).

PWA de cabine d'essayage virtuelle : les visiteurs composent leurs tenues sur des **mannequins 3D réalistes** portant de **vrais vêtements 3D**, les voient sur eux en **réalité augmentée** ou sur leur photo grâce à l'**IA**. L'ensemble est gratuit et ne demande aucun serveur à payer.

| Expérience | Technologie | Où tourne le calcul |
|---|---|---|
| **Défilé** (accueil) : looks portés par Amara et Kofi, pièces du look à droite, comme un défilé en ligne | Photos de looks rendues par le pipeline, ou vos propres photos | Navigateur |
| **Cabine 3D** : 4 mannequins, 54 pièces, mix & match par catégorie, looks éditoriaux en défilé, rotation 360°, vues buste/bas/visage, teintes, photo du look | Avatars et vêtements générés avec **Blender**, affichés avec Three.js / React Three Fiber | Navigateur |
| **Miroir AR** : la tenue suit le corps devant la webcam, en **vêtement 3D articulé** (bras, jambes, buste) ou en photo à plat | MediaPipe Pose (WASM) + Three.js ; vêtements 3D avec squelette (`garments-ar/`) | Appareil du visiteur, aucune image envoyée |
| **Studio photo IA** : mannequin photoréaliste généré sur mesure (carnation, morphologie dont grandes tailles, coiffure, décor), puis essayage de la pièce sur ce mannequin, une photo ou un selfie | FLUX.1 [schnell] (mannequin) + IDM-VTON (essayage) via `@gradio/client` | Espaces publics gratuits Hugging Face |

Inspirations : le Dressing Room H&M (catégories, superposition, total du look), le défilé Marc Jacobs (looks numérotés, mannequins en arrière-plan) et les bornes Aritzia et Malva (avatar central, rangée de pièces, « Ajouter au panier », apparition du vêtement).

## Vendre : commande WhatsApp, infos pratiques, référencement

- **Coordonnées de la boutique** : `src/data/boutique.json` (numéro **WhatsApp** au format international en chiffres,
  ex. `22507000000`, téléphone, e-mail, adresse, horaires, **zones et frais de livraison**, seuil de livraison offerte,
  moyens de paiement, politique de retour). Modifiable directement sur GitHub (icône crayon) : le site se met à jour seul.
- **Commande** : le panier demande une taille par article, puis nom, téléphone, zone et adresse ; le bouton ouvre
  WhatsApp avec la commande préremplie (articles, tailles, livraison, total FCFA, référence `OV-AAMMJJ-XXXX`).
  Sans numéro configuré, la commande est affichée et copiable.
- **Fiche article** (clic sur un article) : photos (dont l'article porté par les mannequins réalistes), matière,
  occasions, tailles avec guide et taille conseillée, essayages, lien partageable `#p/<article>`.
- **Recherche et filtres** dans la Collection : texte, taille, prix maximum, matière, occasion, promotions, tri.
- **Favoris** (cœur sur les articles, le défilé et la fiche, filtre « Favoris »), **Vus récemment**, suggestions
  « Complétez le look » et « Vous aimerez aussi » dans la fiche.
- **Codes promo** : `codesPromo` dans `src/data/boutique.json` (`pourcent` ou `montant`, minimum d'achat) ; la remise
  figure dans le message WhatsApp. Les codes sont lisibles dans le site : réservez-les aux offres publiques.
- **Réglages depuis l'admin** : onglet « Réglages » de l'espace administrateur (coordonnées, WhatsApp, liens Facebook / Instagram / TikTok / LinkedIn — icônes affichées en pied de page seulement si renseignés —, zones et points relais,
  paiements, retours, codes promo, parrainage). « Enregistrer » applique sur l'appareil ; « Télécharger boutique.json »
  produit le fichier à remplacer dans `src/data/boutique.json` pour que tous les clients le voient.
- **Essayer avant de payer** : `"essayageLivraison": true` dans `boutique.json`. Le client règle seulement la course
  d'avance (Mobile Money) et les articles après essayage ; si rien ne va, le livreur garde la course.
- **Avis sur l'application** : « Donner mon avis » (pied de page, menu des préférences, après une commande) : note,
  sujet, message et votes pour les prochaines idées (`IDEAS` dans `src/lib/avis.ts`). Envoyé sur le WhatsApp de la boutique,
  sinon à `avisEmail` (ou `email`), sinon copié. Seuls la page, l'écran et la langue sont joints.
- **Créations des ateliers** (`#fil`, icône ciseaux) : vitrine des tailleurs **en photos uniquement** (pas de vidéos ni
  de stories : léger pour les forfaits data). Chaque création mène à une commande : « Je veux le même » (vers
  « Fais-moi la même ») ou « Contacter l'atelier » (WhatsApp) ; J'aime, abonnement à un atelier, partage WhatsApp.
  Bannière défilante sur le Défilé et la Collection. Les tailleurs publient depuis l'Espace atelier › « Mes créations »
  (4 photos), l'admin valide dans l'onglet « Créations » (publier, refuser avec motif, « À la une », retirer,
  statistiques par atelier : vues, J'aime, demandes, contacts). Les contenus de `src/data/createurs.json` sont des
  **EXEMPLES** (marqués « Exemple ») à remplacer ; sans serveur, tout reste sur l'appareil.
- **Paiement en 3 fois sans frais** : `paiement3fois` (`actif`, `minimum`, `intervalle` en jours). 1er tiers à la commande
  (article réservé), 2e tiers après l'intervalle (l'article part), dernier tiers au livreur : rien ne sort impayé.
- **Points relais** : une zone de `livraison` avec `"relais": true` (et `"lieu"`, `"horaires"` facultatifs) devient un
  point de retrait sans adresse à donner. Remplacez la zone générique par vos vrais points relais.
- **Diaspora** : `paiementsDiaspora` liste les moyens de paiement proposés à qui commande depuis l'étranger pour un proche
  au pays (le total s'affiche aussi en euros, 1 € = 655,957 FCFA).
- **Mes commandes** (icône horloge du panier) : historique sur l'appareil, « Commander à nouveau ».
- Avec un numéro WhatsApp configuré : « Une question ? » sur chaque fiche et « Me prévenir du retour » pour un article en rupture.
- **Infos pratiques** (`#infos`) : contact, livraison, paiement, retours, CGV et confidentialité (modèles à faire valider).
- **Mesures par la caméra** (Trouver ma taille) : largeurs d'épaules et de hanches mesurées par MediaPipe à partir de la
  taille saisie, converties en tours (estimation, à une taille près).
- **Miroir 3D** : un avant-bras passé devant le buste est redessiné par-dessus le vêtement (masque de silhouette).
- **Partage et référencement** : aperçu des liens (Open Graph, `public/og-image.jpg`), données structurées,
  `robots.txt`, `sitemap.xml` (adresse du site à changer si vous prenez un nom de domaine).
- **Statistiques** (facultatif, gratuit, sans cookie) : créez un site dans Cloudflare Web Analytics, puis sur GitHub
  › Settings › Secrets and variables › Actions › **Variables** : `CF_ANALYTICS_TOKEN` = votre jeton.
  Code PIN admin : **Secret** `ADMIN_PIN` (sinon `2026`).

## Cabine réaliste (mode par défaut)

La cabine s'ouvre en mode **Réaliste** : une vraie personne en photo (Amara, Kofi, ou les photos ajoutées dans
l'admin › Mannequins) porte le haut choisi, rendu par l'IA à partir de la **photo réelle du vêtement**. Le mode **3D**
(avatars, rotation, miroir 3D) reste à un clic.

- **Mannequins** : `public/mannequins/amara.jpg` et `kofi.jpg`, personnes de synthèse générées par FLUX.1-schnell
  (licence Apache 2.0 : libres de droits, aucune personne réelle représentée).
- **Essayages pré-générés** (instantanés) : `node pipeline/essayages.mjs amara:pull-kente kofi:chemise-bogolan …`
  écrit `public/mannequins/essayages/` et son `index.json`. Les autres pièces sont générées à la demande (20 à 60 s)
  puis gardées sur l'appareil (Cache API).
- **Limites** : le modèle gratuit (IDM-VTON) n'habille que le **haut du corps** ; pour une robe, un ensemble ou un bas,
  la cabine propose la 3D. Licence **non commerciale** : pour vendre, remplacer `runTryOn` (`src/lib/tryon.ts`) par un
  service d'essayage commercial.

## Espace administrateur (`#admin`)

Gestion du catalogue 100 % navigateur, sans serveur. Accès par l'icône ⚙ de l'en-tête, ou par `…/#admin`.

- **Accès** : code PIN, par défaut `2026`, à remplacer par le secret GitHub `ADMIN_PIN` (Settings › Secrets › Actions). Seule l'empreinte SHA-256 du code est publiée, et 5 essais ratés bloquent l'accès 5 minutes. La session dure le temps de l'onglet. ⚠️ Cela reste une protection locale : un code court peut être retrouvé à partir de l'empreinte, et les données restent sur l'appareil de l'administrateur. Une vraie sécurité demande un backend (Supabase, voir `db/`).
- **Articles** : nom, prix et prix promo en **FCFA**, description, composition, catégorie (haut, bas, robe, chaussures, accessoire), rayon, tailles XS à XL, stock, statut (en stock, rupture, brouillon), photo et modèle 3D `.glb` facultatif. L'**aperçu de la fiche** se met à jour en direct pendant la saisie, avec un aperçu 3D si un `.glb` est importé.
- **Essayage 3D d'un article** : on choisit le **patron 3D** le plus proche de la coupe (t-shirt, chemise, robe droite, robe évasée, jupe, pantalon… filtrés par rayon et catégorie) et la **photo du tissu** à plat (sinon la photo de l'article), avec la taille du motif. L'article s'essaie aussitôt en 3D dans la cabine et dans le miroir 3D, sans Blender. Les articles de démonstration l'utilisent (tissus dans `public/collection/tissus/`).
- **Tableau de gestion** : recherche, filtre par statut, modification directe du prix, de la promo, du stock et du statut, duplication, suppression (photo et modèle 3D effacés d'IndexedDB). Les pièces de la collection 3D y figurent aussi : on modifie leurs prix et stocks, et on les masque avec le statut « Brouillon ».
- **Looks** : assemblage de pièces (articles de la boutique et collection 3D) affiché en vitrine dans « Looks de la boutique ».
- **Mannequins** : photo ou modèle `.glb`, avec une morphologie. Les photos sont proposées dans l'essayage IA.
- **Tableau de bord** : articles actifs, stock faible (moins de 3), brouillons, valeur du stock, top 5 des pièces les plus essayées (compteur local).
- **Sauvegarde** : export `.json` (catalogue et fichiers en Base64), import, articles de démonstration, remise à zéro.

Architecture :
- `src/admin/storageService.ts` : IndexedDB pour les photos et modèles 3D, localStorage pour les métadonnées, diffusion sur `BroadcastChannel("catalog_updates")`.
- `src/state/catalog.tsx` : le hook `useStoreCatalog()` fusionne la collection 3D et les articles de l'admin, crée les URL temporaires des fichiers et rafraîchit la vitrine **instantanément**, y compris dans un autre onglet.

## Styliste météo & agenda (`#coach`)

Assistant quotidien façon « Flo », dédié au style :

- **Météo locale** (Open-Meteo, sans clé) : ville au choix ou géolocalisation, prévisions sur 16 jours, cache hors ligne.
- **Tenue du jour** composée dans le catalogue selon la température, la pluie, l'humidité, le vent et le programme
  (quotidien, bureau, soirée, cérémonie, sport, voyage) → « Voir sur le mannequin 3D » l'enfile dans la cabine.
- **Conseils express** en format stories (chaleur, pluie, mi-saison, bureau, cérémonie, couleurs, hiver).
- **Mes événements** : mariage, entretien… la tenue est préparée selon la météo du jour J, avec rappel la veille
  (notification à l'ouverture de l'application ; un rappel application fermée nécessiterait un serveur Web Push).
- **Journal de tenues** : signale une tenue déjà portée pour la même occasion.
- Règles dans `src/lib/style.ts`. Dans l'admin, chaque article peut recevoir une **matière** et des **occasions** ;
  sinon elles sont déduites de la composition et de la description.

⚠️ L'API gratuite d'Open-Meteo est réservée à un usage **non commercial**. Pour la boutique en production,
prenez un abonnement Open-Meteo (voir `src/lib/weather.ts`).

## Guide des mesures, avis et points fidélité

- **Guide animé des mesures** (Mon espace › Mon carnet de mesures › « Voir le guide animé ») : 11 étapes
  qui défilent seules, comme des stories (pause, flèches, « Saisir » pour remplir la mesure). Si la boutique
  a tourné une vraie vidéo, son lien se met dans Réglages › « Vidéo des mesures ».
- **Avis sur les articles** (fiche article › « Avis clientes ») : note, ressenti de taille (petit / juste / grand),
  texte et prénom facultatifs. Réservé à qui a commandé l'article (badge « Commandé sur Tissoir ») ou l'a dans
  sa garde-robe. L'avis part à la boutique par WhatsApp. Admin › onglet « Avis » : ajouter un avis reçu,
  publier, refuser, retirer, puis « Télécharger avis-articles.json » à déposer dans `src/data/`.
  Le fichier publié est vide au départ : aucun avis n'est inventé.
- **Points fidélité** (Mon espace › « Mes points », panier) : 1 point par tranche de 1 000 FCFA, disponible
  7 jours après la commande (délai de retour) ; +5 points par avis, +5 pour un carnet de mesures complet.
  Dès 50 points (= 1 000 FCFA), case « Utiliser mes points » au panier, jusqu'à 50 % du montant ; la ligne
  part dans le message WhatsApp et la boutique vérifie. Tout se règle dans Réglages (`fidelite` de `boutique.json`).
  Sans serveur, le solde est tenu sur le téléphone de la cliente.

## Suivi de livraison, couturiers près de chez moi, collection enfants

- **Suivi de livraison** (Admin › onglet « Livraisons ») : la boutique colle le message de commande reçu sur
  WhatsApp ; la référence, la cliente, l'adresse et les articles sont repris tout seuls. Bouton par étape :
  confirmée → préparée → partie en livraison → livrée (ou « retrait en boutique / point relais »). À chaque étape,
  WhatsApp s'ouvre avec un message et un lien de suivi `#suivi/…` pour la cliente (créneau, nom et téléphone du
  livreur, bouton « Envoyer ma position »). « Infos au livreur » lui envoie l'adresse et le téléphone de la cliente.
  Côté cliente, l'étape s'affiche aussi dans Mon espace › Mes commandes. Sans serveur, il n'y a pas de position du
  livreur en temps réel : la boutique met l'étape à jour.
- **Couturiers près de chez moi** (`#couturiers`, depuis Mon espace ou le fil des créations) : les ateliers triés
  du plus proche au plus loin (« Me localiser » ou choix d'une ville ; la position reste sur le téléphone), filtres
  sur mesure / retouches / prise de mesures / se déplace, boutons Écrire, Envoyer mes mesures, Itinéraire,
  Créations. Les 4 ateliers actuels sont des **exemples** (positions approximatives de quartier). Pour un vrai
  atelier : son inscription (« Devenir partenaire ») envoie sa position ; l'ajouter dans `src/data/createurs.json`
  avec `lat`, `lng`, `services` et `tel`.
- **Collection jeunes et enfants** (Collection › onglet « Enfants ») : la boutique coche « Article enfant » dans le
  formulaire produit ; les tailles deviennent des âges (2A à 16A, affichés « 4 ans »), avec un guide des tailles
  par stature. Pas de cabine 3D, de miroir AR ni d'essayage IA pour les enfants (protection des mineurs), et le
  Styliste ne les propose pas aux adultes. Tant qu'aucun article enfant n'existe, l'onglet affiche « La collection
  arrive » avec un bouton « Me prévenir ». Aucun article enfant n'est inventé.

## Thème, langue, devise

- **Thème** : automatique, clair ou sombre (icône de l'en-tête), avec un effet verre dépoli sur les barres, panneaux flottants et fenêtres.
- **Langue** : FR/EN pour l'interface (`src/i18n.tsx`), détectée automatiquement. Les contenus du catalogue restent dans leur langue de saisie.
- **Devise** : francs CFA (`src/lib/format.ts`).

## Aide à l'achat (cabine)

- **Conseiller de taille** : taille, poids et tours (poitrine, taille, hanches) donnent une taille de haut et de bas, d'après les grilles EU de `src/lib/sizing.ts`. Les mesures restent sur l'appareil.
- **Dressing virtuel** : le ♡ enregistre la tenue (sur l'appareil) ; on la retrouve dans « Mon dressing », on la reporte ou on l'ajoute au panier en un clic.
- **Complétez le look** : pièces souvent associées dans les looks de la collection, en priorité les catégories manquantes.
- **Partage** : photo du look avec bandeau de marque, envoyée via le partage natif du téléphone (WhatsApp, Instagram…) ou téléchargée. Disponible aussi dans le défilé.
- **Ambiances** Studio / Lumière du jour / Soirée, générées localement (fonctionnent hors-ligne).
- **Zoom tissu** : double-clic sur un vêtement pour voir le motif de près.

## Défilé (page d'accueil)

Un look à la fois, en grand : les looks suivants défilent en retrait et estompés, les pièces du look sont listées à droite avec leur prix, l'ajout au panier et un bouton « Essayer en 3D ». La navigation se fait au clavier, au doigt ou par les flèches. Les looks sont définis dans [`src/data/looks.json`](src/data/looks.json), avec le mannequin qui les porte.

- **Photos automatiques** : `pipeline/thumbs.mjs` rend chaque look (fond transparent, 900 × 1500) dans `public/dressing/looks/`.
- **Vos photos** (shooting ou images IA d'Amara et Kofi) : déposez l'image dans `public/looks/` et ajoutez `"photo": "looks/mon-image.webp"` au look concerné. Elle remplace le rendu automatique. Une image détourée (PNG ou WebP transparent) s'intègre le mieux au décor du défilé.

## Utiliser vos propres avatars 3D (Meshy, Character Creator, artiste…)

Le pipeline habille n'importe quel avatar `.glb`, quelle que soit sa topologie. Il déforme le corps MakeHuman pour épouser l'avatar, puis ajuste toute la garde-robe sur cette silhouette (voir [`pipeline/custom_avatar.py`](pipeline/custom_avatar.py)) :

```bash
python pipeline/build.py --custom female=chemin/amara.glb:amara:Amara --custom male=chemin/kofi.glb:kofi:Kofi
```

Pour l'intégrer définitivement, ajoutez `"custom": {"file": "pipeline/custom/amara.glb", "id": "amara", "name": "Amara"}` à la silhouette dans `pipeline/config.py`. L'avatar remplace alors les mannequins MakeHuman de cette silhouette.

Bonnes pratiques pour l'avatar :
- une seule personne, pieds au sol, face caméra ;
- bras le long du corps, en A-pose ou en T-pose ;
- tenue de base près du corps (brassière, shorty) ;
- le corps doit être le maillage le plus dense du fichier (cheveux et yeux peuvent être séparés).

## Collection « Racines »

Seize pièces portent des **imprimés originaux d'inspiration africaine** (bogolan noir et terre, wax à médaillons, kente, adire indigo, batik rayé, chevrons), dessinés par `pipeline/prints.py` puis appliqués aux patrons 3D. Le relief de la texture d'origine est conservé (plis, coutures, ombres), pour que le tissu reste crédible. Pour utiliser **vos propres tissus**, déposez une photo de tissu raccordable dans `pipeline/prints/` et déclarez la pièce dans `_PRINTED` (`pipeline/config.py`) : nombre de répétitions (`tiles`), relief (`relief`) et rotation (`rotate`).

**Patrons africains** (`pipeline/patrons.py`) : grand boubou en bazin (indigo, blanc), kaftan, dashiki pour Kofi ; boubou wax fleuri, boubou bazin, kaba sirène et robe pagne kente pour Amara. Chaque patron part d'un vêtement MakeHuman CC0 (robe longue, kimono, robe droite…) redessiné **dans la pose du défilé** par Blender : morceaux retirés (pèlerine, ceinture), ourlet ramené à la cheville, jupe évasée (trapèze ou sirène), manches en cloche qui pendent sous le bras, aisance, plis d'ourlet. L'imprimé est projeté pour garder ses proportions. Nouveaux imprimés : bazin damassé (indigo, blanc, bordeaux), wax fleuri (deux coloris), dashiki. Les zones de peau cachées, la version du miroir 3D et les photos produit suivent automatiquement.

## Accéder aux espaces (et identifiants de test)

| Espace | Adresse | Accès |
|---|---|---|
| Défilé, Cabine, Collection, Styliste, Miroir AR, Essayage IA | onglets du menu (`#cabine`, `#shop`, `#coach`, `#ar`, `#ai`) | libre |
| Mon espace (mesures, commandes, favoris, parrainage) | icône « personne » en haut à droite, ou `#espace` | libre, données sur le téléphone |
| Mon armoire | depuis Mon espace, ou `#armoire` | libre |
| Espace atelier (tailleurs : bons de commande, suivi, dettes) | Mon espace › « Espace pro », ou `#atelier` | libre (démonstration, données sur le téléphone) |
| Créations des ateliers (fil) | icône ciseaux en haut, ou `#fil` | libre |
| Devenir atelier partenaire | `#partenaire` | libre (formulaire) |
| Infos, livraison, CGV, confidentialité | pied de page, ou `#infos` | libre |
| Administration (articles, looks, mannequins, stock, sauvegarde) | `#admin` | **code PIN** |

Identifiants et données de test :
- **Admin** : PIN `2026` tant que le secret GitHub `ADMIN_PIN` n'est pas défini (5 essais ratés = 5 min de blocage).
- **Codes promo** : `BIENVENUE` (−10 %), `RACINES2000` (−2 000 FCFA dès 25 000 FCFA).
- **Paiement** : Airtel Money, Mobicash ou espèces, au choix dans le panier (aucun débit en ligne : le numéro marchand est envoyé sur WhatsApp).
- Il n'existe pas encore de compte client ni de mot de passe : tout est gardé sur l'appareil.

## Démarrer

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # génère dist/
npm run preview    # teste la version PWA construite
npm test           # tests de la logique de vente (promos, livraison, tailles)
npm run lint
```

Lint, tests et build tournent sur chaque branche et pull request (`.github/workflows/verifications.yml`),
et avant chaque mise en ligne. Un code promo peut porter une date de fin : `"expire": "2026-12-31"` dans `boutique.json`.

La caméra nécessite HTTPS (ou `localhost`).

## La garde-robe 3D (pipeline Blender)

Les fichiers 3D publiés dans `public/dressing/` sont générés par `pipeline/`, à partir de la bibliothèque libre (**CC0**) de la communauté MakeHuman :

1. `pipeline/build.py` pilote **Blender** (module Python `bpy`). Pour chaque silhouette, il :
   - construit le corps (morphs de genre, âge, proportions, taille) et les traits du visage de chaque avatar ;
   - ajuste chaque vêtement `.mhclo` sur le corps, ajoute le squelette et ses poids de peau ;
   - applique une pose de défilé (bras le long du corps) ;
   - découpe le corps en zones et calcule, par lancer de rayons, les zones de peau couvertes par chaque vêtement (aucune peau ne traverse le tissu) ;
   - exporte un `.glb` par avatar et par vêtement, plus `manifest.json`.
2. `pipeline/optimize.mjs` compresse les fichiers (textures WebP, géométrie meshopt) : 48 Mo deviennent 16 Mo.
3. `pipeline/thumbs.mjs` photographie chaque pièce (photo produit « mannequin invisible »), projette les articulations pour le miroir AR et rend les portraits des avatars.

Pour régénérer après modification de `pipeline/config.py` :

```bash
python3 -m venv ~/bvenv && ~/bvenv/bin/pip install bpy pillow numpy
```

```bash
git clone --depth 1 https://github.com/makehumancommunity/mpfb2 ~/ov-tools/mpfb2
```

Téléchargez ensuite les packs CC0 utilisés (`makehuman_system_assets`, `shirts01`, `pants01`, `skirts01`, `dress01`, `suits01`, `suits02`, `shoes01`, `hair01`, `skins01` à `skins03`, `system_clothes_materials01`) depuis [static.makehumancommunity.org](https://static.makehumancommunity.org/assets/assetpacks.html) et décompressez-les dans `~/ov-tools/mhassets/data`. Puis :

```bash
OV_TOOLS=~/ov-tools BLENDER_PY=~/bvenv/bin/python ./pipeline/run.sh
```

### Ajouter une pièce

1. Ajoutez le dossier MakeHuman du vêtement dans `pipeline/config.py`, puis relancez le pipeline.
2. Déclarez-le dans [`src/data/wardrobe.ts`](src/data/wardrobe.ts) : nom, prix, catégorie (`top`, `bottom`, `dress`, `outfit`, `shoes`), description, description IA en anglais et teintes éventuelles.
3. Composez de nouveaux looks dans `LOOKS`.

Pour vos propres créations, modélisez le vêtement dans Blender sur le corps MakeHuman, puis exportez-le en `.mhclo` (outil MakeClothes de MPFB). Il bénéficie alors de tout le pipeline.

## Déploiement gratuit

- **GitHub Pages** : `.github/workflows/deploy.yml` publie à chaque push sur `main`. Activez-le une fois dans *Settings → Pages → Source : GitHub Actions*.
- **Vercel** : importez le dépôt, aucun réglage nécessaire.
- **Adresse « tissoir »** : le site est servi sous le nom du dépôt (`/Optique-Virtuelle/`). Pour obtenir `/tissoir/`, renommez le dépôt GitHub (*Settings → General → Repository name*) : le chemin de base suit automatiquement ; remplacez ensuite l'ancienne adresse dans `index.html`, `public/robots.txt` et `public/sitemap.xml`.

## Limites à connaître

- **IA** : les espaces publics Hugging Face sont gratuits mais partagés (file d'attente, quota GPU). Un jeton Hugging Face peut être saisi dans les réglages ⚙️.
  - FLUX.1 [schnell] est sous licence Apache 2.0 : les mannequins générés sont utilisables commercialement.
  - IDM-VTON est conçu pour les hauts et sous licence **non commerciale** (CC BY-NC-SA 4.0). Pour la production, remplacez-le par une API d'essayage commerciale (FASHN, Google Vertex AI Virtual Try-On…).
  - La vidéo de défilé (image vers vidéo) n'est pas encore intégrée.
- **AR** : en mode 3D, le vêtement est articulé sur 8 os (bras, avant-bras, cuisses, jambes) orientés vers les articulations détectées, et le buste donne l'échelle et l'orientation (calibration MediaPipe → squelette dans `mirror3d.ts`). Il n'y a pas de simulation du tissu ni d'occultation : un bras passé devant le corps reste derrière le vêtement. Les articles sans version 3D (ajoutés dans l'admin) et les chaussures passent en photo à plat.
- **3D** : la pose est fixe et les tissus ne sont pas simulés. Une robe ne flotte donc pas quand l'avatar tourne. Le corps est subdivisé (surfaces lissées), pas les vêtements : leurs bords se rétracteraient.

## Crédits

Garde-robe, avatars et textures : communauté MakeHuman, **CC0 1.0**. Le détail par auteur se trouve dans [`public/dressing/CREDITS.md`](public/dressing/CREDITS.md).
