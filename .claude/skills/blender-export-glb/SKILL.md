---
name: blender-export-glb
description: Prépare et intègre un avatar 3D externe (Character Creator, MetaHuman, Meshy, Rodin, scan, artiste) ou un vêtement 3D au format .glb/.fbx pour la cabine Optique Virtuelle, afin que toute la garde-robe s'ajuste automatiquement dessus. À utiliser dès que l'utilisateur fournit ou veut commander un modèle 3D de mannequin (Amara, Kofi…), demande quel format/quelle pose exporter depuis Blender ou un autre logiciel, ou veut remplacer les avatars MakeHuman par des personnages plus réalistes.
---

# Avatars et vêtements 3D externes

Le pipeline habille **n'importe quel avatar** : `pipeline/custom_avatar.py` déforme le corps MakeHuman pour épouser
l'avatar (ajustement non rigide), annule la pose (skinning inverse), puis ajuste tous les `.mhclo` sur cette silhouette
et transfère les poids de peau à l'avatar. Ce n'est pas magique : la qualité dépend de la préparation du fichier.

## Cahier des charges à transmettre (artiste, CC5, Meshy…)

- Une seule personne, **pieds au sol**, face caméra (+Z en glTF, −Y dans Blender).
- **A-pose** (bras à ~30–45°) ou bras le long du corps ; T-pose acceptée. Pas de pose dynamique.
- **Tenue de base près du corps** (brassière + shorty, boxer, débardeur ajusté). Pas de vêtements amples : ils
  seraient pris pour le corps et tous les vêtements gonfleraient.
- Le **corps = maillage le plus dense** du fichier ; cheveux, cils, yeux, bijoux en maillages séparés.
- Cheveux en **hair cards** (pas de « grooms » / particules : non exportables en glTF).
- Mobile : 30 000–60 000 triangles, textures 2K (couleur, normales, rugosité), format `.glb` (ou `.fbx` à convertir dans Blender).
- Licence : usage commercial **sur un site web public** (vérifier CC5 export, MetaHuman hors Unreal, Meshy payant vs CC BY).

## Préparer dans Blender (si besoin)

1. Appliquer les transformations (`Ctrl+A` → All Transforms), unités en mètres, pieds à z = 0.
2. Supprimer caméras, lumières, sols ; garder squelette ou non (il est ignoré, le pipeline remet le sien).
3. Appliquer les modificateurs ; retirer les shape keys inutiles.
4. Exporter **glTF Binary (.glb)**, « Selected Objects » si la scène contient autre chose, textures incluses.

## Intégrer

Essai sans toucher à la configuration (sortie à part) :
```bash
~/bvenv/bin/python pipeline/build.py --only female --custom female=chemin/amara.glb:amara:Amara --out /tmp/essai
```
Définitif : ajouter à la silhouette dans `pipeline/config.py`
`"custom": {"file": "pipeline/custom/amara.glb", "id": "amara", "name": "Amara"}` puis lancer `pipeline/run.sh`.
L'avatar externe **remplace** les mannequins MakeHuman de sa silhouette (la garde-robe est ajustée à son corps).

## Contrôler le résultat

Faire une planche face / 3/4 / dos avec 2 tenues (une près du corps, une ample) et regarder :
- peau qui traverse le tissu → avatar trop éloigné de la tenue de base, ou vêtement ample sur l'avatar ;
- bras collés au torse / déformés → pose de départ trop différente (préférer A-pose) ;
- facettes sur la peau → maillage trop pauvre (le pipeline lisse les normales mais ne crée pas de détail).

## Vêtements 3D externes (CLO3D, Marvelous Designer)

Un `.glb` de vêtement importé dans l'**espace admin** s'affiche en vue 3D et en AR (photo), mais ne s'enfile pas sur
le mannequin de la cabine. Pour qu'il s'enfile, il doit être modélisé sur le corps MakeHuman et exporté en `.mhclo`
(outil MakeClothes de MPFB), puis passer par le skill `garde-robe-3d`.
