#!/usr/bin/env bash
# Régénère toute la garde-robe 3D : Blender (bpy) → optimisation glTF → photos produit.
#   BLENDER_PY : interpréteur Python où `pip install bpy pillow numpy` a été fait
#   OV_TOOLS   : dossier contenant mpfb2/ (dépôt MPFB) et mhassets/data (packs CC0 MakeHuman)
set -euo pipefail
cd "$(dirname "$0")/.."
PY="${BLENDER_PY:-python3}"
rm -rf pipeline/out public/dressing
"$PY" pipeline/prints.py
"$PY" pipeline/build.py
node pipeline/optimize.mjs
node pipeline/slim.mjs   # textures secondaires réduites pour les petits téléphones
npx vite --port 5199 --strictPort >/dev/null 2>&1 &
VITE=$!
trap 'kill $VITE' EXIT
for _ in $(seq 30); do curl -sf http://localhost:5199/pipeline/thumbs.html >/dev/null && break; sleep 1; done
node pipeline/thumbs.mjs
python3 pipeline/credits.py
