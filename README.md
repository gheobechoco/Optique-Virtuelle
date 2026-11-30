# Optique Virtuelle

PWA de cabine d'essayage virtuelle : vos visiteurs essaient la collection de trois façons, gratuitement et sans serveur à payer.

| Cabine | Technologie | Où tourne le calcul |
|---|---|---|
| **Mannequin 3D 360°** : rotation, zoom, taille, carrure, hanches, couleurs, import `.glb` | Three.js + React Three Fiber | Navigateur |
| **Miroir AR** : le vêtement suit le corps devant la webcam, photo souvenir | MediaPipe Pose Landmarker (WASM) | Appareil du visiteur, aucune image envoyée |
| **Essayage photo IA** : rendu réaliste sur une photo ou un selfie | IDM-VTON via `@gradio/client` | Espace public gratuit Hugging Face |

Le site comprend aussi un catalogue filtrable et un panier persistant. Il s'installe sur l'écran d'accueil, fonctionne hors-ligne (catalogue, 3D et AR après une première ouverture) et propose les mises à jour.

## Démarrer

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # génère dist/
npm run preview    # teste la version PWA construite
```

La caméra nécessite HTTPS (ou `localhost`).

## Ajouter vos vêtements

Tout se passe dans [`src/data/collection.ts`](src/data/collection.ts) :

1. Déposez le visuel dans `public/collection/` : PNG **détouré sur fond transparent**, vêtement de face, à plat.
2. Ajoutez une entrée (nom, prix, catégorie `upper_body` / `lower_body` / `dresses`, couleurs, `aiPrompt` en anglais).
3. **Miroir AR** : renseignez `anchors`, en pixels de votre image :
   - `a` et `b` : épaules gauche/droite pour un haut ou une robe, hanches pour un bas ;
   - `c` : milieu des hanches pour un haut ou une robe, milieu des genoux pour un bas.

   Sans `anchors`, les valeurs par défaut correspondent aux visuels fournis (400 × 520 px).
4. **3D** (optionnel) : déposez un `.glb` dans `public/models/` et renseignez `glb`. Sinon un vêtement procédural est généré à partir de la couleur.
5. **Mannequins IA** (optionnel) : ajoutez des photos en pied dans `public/mannequins/` et listez-les dans `MANNEQUINS`.

## Déploiement gratuit

- **GitHub Pages** : le workflow `.github/workflows/deploy.yml` publie à chaque push sur `main`. Activez-le une fois dans *Settings → Pages → Source : GitHub Actions*. URL : `https://<utilisateur>.github.io/Optique-Virtuelle/`.
- **Vercel** : importez le dépôt, aucun réglage nécessaire (framework Vite détecté).

## Limites à connaître

- **IA** : l'espace public `yisol/IDM-VTON` est gratuit mais partagé (file d'attente, quota GPU par visiteur). Un jeton Hugging Face personnel peut être saisi dans les réglages ⚙️ ; il reste dans le navigateur du visiteur. Pour un usage commercial intensif, dupliquez l'espace sur votre compte et changez son nom dans les réglages. Vérifiez aussi la licence du modèle (IDM-VTON : CC BY-NC-SA 4.0, usage non commercial).
- **AR** : superposition 2D du visuel ancrée sur les articulations (épaules, hanches, genoux). Le résultat est convaincant de face, moins de profil.
- **3D** : le mannequin et les vêtements procéduraux sont stylisés. Pour un rendu fidèle, fournissez des `.glb` (Blender, CLO3D, Marvelous Designer…).

## Structure

```
src/
  App.tsx                      navigation + chargement différé des cabines
  data/collection.ts           catalogue (à personnaliser)
  state/shop.tsx               vêtement sélectionné + panier
  components/
    catalog/Catalog.tsx        vitrine
    try-on-3d/                 mannequin 3D
    try-on-ar/                 miroir AR (MediaPipe)
    try-on-ai/                 essayage IA (Gradio)
    ui/                        panier, bannières PWA
  lib/affine.ts                calage du vêtement sur le corps
scripts/copy-mediapipe.mjs     héberge le moteur WASM avec le site
public/mediapipe/              modèle de posture (hors-ligne)
```
