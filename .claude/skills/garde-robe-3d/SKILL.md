---
name: garde-robe-3d
description: Ajoute, modifie ou régénère des vêtements, imprimés, avatars et looks 3D de la cabine Optique Virtuelle via le pipeline Blender (MakeHuman CC0). À utiliser dès que l'utilisateur veut une nouvelle pièce dans la cabine 3D, un nouvel imprimé (wax, bogolan, kente…), un nouveau mannequin, un nouveau look du défilé, changer une texture ou une couleur de vêtement 3D, ou quand des fichiers de public/dressing/ doivent être reconstruits — même s'il ne mentionne pas « pipeline » ou « Blender ».
---

# Garde-robe 3D (pipeline Blender)

La cabine affiche des `.glb` produits hors ligne par `pipeline/`. Le site ne fabrique rien en 3D lui-même :
toute pièce 3D passe par ce pipeline, puis par une déclaration commerciale dans `src/data/wardrobe.ts`.

## Carte du pipeline

| Étape | Fichier | Rôle |
|---|---|---|
| 1 | `pipeline/prints.py` | Imprimés raccordables (1024 px) dans `pipeline/prints/` |
| 2 | `pipeline/build.py` (+ `mh.py`, `custom_avatar.py`) | Blender (`bpy`) : corps, morphs, vêtements `.mhclo`, pose, zones de peau masquées, export glb dans `pipeline/out/` |
| 3 | `pipeline/optimize.mjs` | meshopt + WebP vers `public/dressing/` (**sans fusion de maillages**) |
| 4 | `pipeline/thumbs.mjs` (+ `thumbs.html`) | Photos produit, ancrages AR, portraits, photos de looks (serveur Vite sur 5199) |
| 5 | `pipeline/credits.py` | `public/dressing/CREDITS.md` |
| tout | `pipeline/run.sh` | Enchaîne 1 → 5 |

Configuration : `pipeline/config.py` (silhouettes, avatars, `_FEMALE` / `_MALE`, `_PRINTED`).
Données de la boutique : `src/data/wardrobe.ts` (noms, prix FCFA, catégories) et `src/data/looks.json`.

## Recettes

**Nouvelle pièce MakeHuman** : ajouter le dossier source (sous `$OV_TOOLS/mhassets/data/clothes/`) à `_FEMALE` ou `_MALE`,
relancer le pipeline, puis déclarer l'id (dossier en minuscules, `_` → `-`) dans `FEMALE`/`MALE` de `wardrobe.ts`.
Une pièce absente du manifeste est ignorée avec un avertissement console : vérifier l'orthographe de l'id.

**Nouvelle pièce imprimée** : ajouter une ligne à `_PRINTED` : `(id, dossier source, silhouette, imprimé, tiles, {options})`.
- `relief` (0–1) : part du relief d'origine gardée. Baisser (0,25–0,4) si la texture source porte déjà un motif qui transparaît.
- `rotate` : tourner le motif (rayures verticales sur un pantalon).
- `opaque: True` : ignorer la transparence de la texture source (bords effrangés).
Pour un **vrai tissu de la boutique** : déposer une photo raccordable `pipeline/prints/<nom>.jpg` et l'utiliser comme imprimé.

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

## Pièges connus (déjà rencontrés)

- **Ne jamais subdiviser les vêtements** : la subdivision rétracte les bords (encolure, ourlets) et révèle des trous blancs.
  Le corps, lui, est subdivisé **d'un seul tenant** puis découpé (`split_subdivided`) — subdiviser zone par zone fissure les jonctions.
- **`--join false`** à l'optimisation : chaque zone `body_zXXX` doit rester un maillage séparé, sinon le masquage de la peau casse.
- Les ancrages AR (`points`) sont dans le repère de la photo produit 480 × 600 ; ne pas changer la taille des vignettes sans adapter `LiveArMirror`.
- `thumbs.mjs` a besoin de `npx vite --port 5199` lancé à la racine (le script `run.sh` s'en charge).
- Le manifeste est importé dans le bundle : après régénération, **rebâtir** le site (`vite preview` sert `dist/`).
- Rien d'officiel : pas de logos de marques sur les textures (deux ensembles MakeHuman exclus pour cette raison).

## Vérifier

Après toute modification : lancer le skill `audit-cabine` (captures défilé, cabine, collection) et regarder les images.
