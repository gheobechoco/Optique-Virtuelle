---
name: garde-robe-3d
description: Ajoute, modifie ou régénère des vêtements, imprimés, avatars et looks 3D de la cabine Tissoir via le pipeline Blender (MakeHuman CC0). À utiliser dès que l'utilisateur veut une nouvelle pièce dans la cabine 3D, un nouvel imprimé (wax, bogolan, kente…), un nouveau mannequin, un nouveau look du défilé, changer une texture ou une couleur de vêtement 3D, ou quand des fichiers de public/dressing/ doivent être reconstruits — même s'il ne mentionne pas « pipeline » ou « Blender ».
---

# Garde-robe 3D (pipeline Blender)

La cabine affiche des `.glb` produits hors ligne par `pipeline/`. Le site ne fabrique rien en 3D lui-même :
toute pièce 3D passe par ce pipeline, puis par une déclaration commerciale dans `src/data/wardrobe.ts`.

## Carte du pipeline

| Étape | Fichier | Rôle |
|---|---|---|
| 1 | `pipeline/prints.py` | Imprimés raccordables (1024 px) dans `pipeline/prints/` |
| 2 | `pipeline/build.py` (+ `mh.py`, `custom_avatar.py`) | Blender (`bpy`) : corps, morphs, vêtements `.mhclo`, pose, zones de peau masquées, export glb dans `pipeline/out/` |
| 2 bis | `build.py` | Version articulée de chaque vêtement (hors chaussures) dans `garments-ar/` pour le miroir 3D (champ `ar` du manifeste) |
| 3 | `pipeline/optimize.mjs` + `slim.mjs` | meshopt + WebP vers `public/dressing/` (**sans fusion de maillages**), puis textures secondaires réduites (cheveux, cils, reliefs, chaussures 512 px) |
| 4 | `pipeline/thumbs.mjs` (+ `thumbs.html`) | Photos produit, ancrages AR, portraits, photos de looks (serveur Vite sur 5199) |
| 5 | `pipeline/credits.py` | `public/dressing/CREDITS.md` |
| tout | `pipeline/run.sh` | Enchaîne 1 → 5 |

Configuration : `pipeline/config.py` (silhouettes, avatars, `_FEMALE` / `_MALE`, `_PRINTED`).
Données de la boutique : `src/data/wardrobe.ts` (noms, prix FCFA, catégories) et `src/data/looks.json`.
Seuls les articles de `FEMALE` / `MALE` sont **vendus** (collection Racines + chaussures et basiques neutres) ;
`FEMALE_PATTERNS` / `MALE_PATTERNS` regroupent la tenue de base des mannequins et les formes génériques
servant de patrons dans l'admin : jamais en vitrine. Un look ne doit contenir que des articles vendus.

## Recettes

**Nouvelle pièce MakeHuman** : ajouter le dossier source (sous `$OV_TOOLS/mhassets/data/clothes/`) à `_FEMALE` ou `_MALE`,
relancer le pipeline, puis déclarer l'id (dossier en minuscules, `_` → `-`) dans `FEMALE`/`MALE` de `wardrobe.ts`.
Une pièce absente du manifeste est ignorée avec un avertissement console : vérifier l'orthographe de l'id.

**Nouvelle pièce imprimée** : ajouter une ligne à `_PRINTED` : `(id, dossier source, silhouette, imprimé, tiles, {options})`.
- `relief` (0–1) : part du relief d'origine gardée. Baisser (0,25–0,4) si la texture source porte déjà un motif qui transparaît.
- `rotate` : tourner le motif (rayures verticales sur un pantalon).
- `opaque: True` : ignorer la transparence de la texture source (bords effrangés).
Pour un **vrai tissu de la boutique** : déposer une photo raccordable `pipeline/prints/<nom>.jpg` et l'utiliser comme imprimé.

**Patron africain (boubou, kaftan, kaba, dashiki…)** : `pipeline/patrons.py`. Un patron part d'un vêtement CC0 bien
construit et le **redessine dans la pose du défilé** (après ajustement à la silhouette, avant le calcul des zones de peau) :
`islands` (retirer des morceaux du source : pèlerine, ceinture), `ease` (aisance), `length` (ourlet à X m du sol),
`flare` (évasement, `power` > 1 = sirène), `sleeves` (manches en cloche qui pendent sous le bras), `hem_wave` (plis).
Ligne `_PRINTED` avec `{**_PROJ, "patron": "<nom>"}` : l'imprimé est projeté, il garde ses proportions là où le patron
est allongé. Sources utiles : `donitz_monk_robe` (grand boubou, kaftan), `mindfront_kimono` (boubou femme),
`toigo_shift_dress` (kaba), `toigo_camisole_dress_with_full_skirt` (robe pagne), `elvs_crude_t-shirt_male` (dashiki).
Rang des morceaux (`islands`) : voir `patrons.islands()` sur le source. Itérer avec `build.py --out pipeline/out-test` + `sheet.mjs`
(une tunique se contrôle **avec un pantalon** : jamais de rendu sans bas). Ne pas utiliser d'opérateurs MPFB inexistants
(`mpfb.create_mhclo`, `MhcloName`) : MakeClothes ne crée pas de vêtement, il ancre un vêtement déjà modélisé.

**Pièce découpée dans une combinaison** (basewear, maillots, cyclistes…) : source `_SUIT` (MC-SkinSuit 2022, CC0)
+ option `"crop": "<règle>"`. Les règles de `CROPS` (config.py) sont des fonctions continues de `(h, x, z, arm)`
(hauteur 0→1, latéral/avant en fraction de la taille, part du skinning des bras) : on garde ce qui est > 0 et le maillage
est rogné **exactement** le long de la ligne 0 → ourlets nets. Repères : entrejambe 0,53 · taille 0,61 · dessous de
poitrine 0,70 · épaules 0,80 · genou 0,28. N'utiliser le critère `arm` que sous l'aisselle (sinon bords ondulés).
Options associées : `"inflate": 0.004` (couche extérieure décollée de 4 mm), `"z_depth"` (ordre des couches).

**Rayures droites** : les UV des patrons MakeHuman font partir les rayures en biais. `"project": True` (hauts,
rayures horizontales avec `"rotate": 90`) ou `"project": "cylinder"` (pantalons : projection autour de l'axe de chaque
jambe) — toujours avec `"relief": 0.0, "opaque": True` (voir `_PROJ`).

**Morphologie** : `SHAPES[...]["targets"]` accepte toutes les cibles MPFB (`torso/…`, `hip/…`, `legs/…`, `arms/…`,
`breast/…`, `buttocks/…`, `neck/…`) ; `_both("arms/*-upperarm-muscle-incr", w)` pour gauche + droite.
`pose.feet_width` (m) ramène les pieds sous les hanches. Tout changement de silhouette impose de régénérer toute la garde-robe.

**Coiffure courte / barbe** : `hair_shrink` (plaque les mèches), `hair_top` (ne garde que le dessus), `hair_fade`
(dégradé peint sur le cuir chevelu), `beard` (couleur de la barbe peinte).

**Nouvel avatar** : entrée dans `AVATARS` (peau, cheveux, sourcils, cils, yeux, `race`, `face`, `hair_tint`, `beard`).
Les vêtements sont ajustés par **silhouette** : tous les avatars d'une silhouette partagent la garde-robe ;
`race` et `face` ne touchent que la tête (masque par poids des os) pour que cela reste vrai.

**Nouveau look du défilé** : ajouter à `src/data/looks.json` (`id`, `name`, `shape`, `avatar`, `items`), relancer `thumbs.mjs`
pour sa photo. Une photo réelle peut la remplacer via `"photo": "looks/xxx.webp"` (fichier dans `public/looks/`).

**Avatar externe (.glb)** : voir le skill `blender-export-glb`.

## Commandes

```bash
BLENDER_PY=~/bvenv/bin/python NODE_PATH=$(npm root -g) ./pipeline/run.sh   # tout régénérer (~4 min)
npm run build                                                              # puis rebâtir le site
```
`OV_TOOLS` pointe vers le dossier contenant `mpfb2/` et `mhassets/data` (packs CC0). Préférer les packs **CC0**
(les CC-BY imposent une attribution).

## Règle absolue : jamais de personnage nu

Les avatars `.glb` sont nus : ils ne doivent jamais apparaître sans vêtements. `withBasewear()` (`src/data/wardrobe.ts`)
complète toute tenue avec la tenue de base (`BASEWEAR` : brassière + cycliste, débardeur + boxer) ; elle est appliquée
dans l'état de la boutique (`shop.tsx`) ET au rendu (`Stage3D` > `Mannequin`, qui garde l'ancienne tenue tant que la
nouvelle charge). Tout nouveau rendu d'avatar (photos, portraits, looks, planches) doit inclure un haut et un bas.
Un nouveau look dans `looks.json` doit couvrir le buste et les jambes (robe/ensemble, ou haut + bas).

## Pièges connus (déjà rencontrés)

- **Ne jamais subdiviser les vêtements** : la subdivision rétracte les bords (encolure, ourlets) et révèle des trous blancs.
  Le corps, lui, est subdivisé **d'un seul tenant** puis découpé (`split_subdivided`) — subdiviser zone par zone fissure les jonctions.
- **`--join false`** à l'optimisation : chaque zone `body_zXXX` doit rester un maillage séparé, sinon le masquage de la peau casse.
- Les ancrages AR (`points`) sont dans le repère de la photo produit 480 × 600 ; ne pas changer la taille des vignettes sans adapter `LiveArMirror`.
- `thumbs.mjs` a besoin de `npx vite --port 5199` lancé à la racine (le script `run.sh` s'en charge).
- Le manifeste est importé dans le bundle : après régénération, **rebâtir** le site (`vite preview` sert `dist/`).
- Rien d'officiel : pas de logos de marques sur les textures (deux ensembles MakeHuman exclus pour cette raison).

## Comparer à une planche de référence

```bash
npx vite --port 5199 &                                                    # serveur pour le rendu
NODE_PATH=$(npm root -g) node pipeline/sheet.mjs <dossier> amara:brassiere-cotelee,shorty-cotele kofi:tee-chine-homme,short-jersey-homme
```
Produit une planche face / 3/4 / dos sur fond gris (comme les visuels de référence). Pour itérer vite sans toucher au
site : `build.py --only female --garments a,b --out pipeline/out-test` puis `SHEET_DIR=pipeline/out-test node pipeline/sheet.mjs …`
(≈ 30 s par silhouette). Supprimer `pipeline/out-test` ensuite.

## Vérifier

Après toute modification : lancer le skill `audit-cabine` (captures défilé, cabine, collection) et regarder les images.
