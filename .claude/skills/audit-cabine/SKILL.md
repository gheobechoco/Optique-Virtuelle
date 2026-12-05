---
name: audit-cabine
description: Vérifie visuellement et techniquement Optique Virtuelle (défilé 3D, cabine, collection, styliste météo, essayage IA, admin) sur ordinateur et mobile : captures d'écran, erreurs JavaScript, débordements. À utiliser après toute modification du site, des vêtements 3D ou du CSS, avant un commit ou un push, ou quand l'utilisateur demande « vérifie le rendu », « teste le site », « est-ce que ça marche sur mobile ».
---

# Audit de la cabine

Un test réussi ne prouve pas que c'est beau : il faut **regarder les captures**. Ce skill produit les captures et
liste les erreurs ; ton rôle est ensuite de les lire et de juger le rendu.

## Étapes

1. Bâtir puis servir la version de production (le manifeste 3D est dans le bundle : `vite preview` sert `dist/`,
   une ancienne version si on oublie de rebâtir) :
   ```bash
   npm run build && (npx vite preview --port 4173 &) && sleep 2
   ```
2. Lancer l'audit (Playwright est préinstallé globalement ; **ne pas** le réinstaller) :
   ```bash
   NODE_PATH=$(npm root -g) node .claude/skills/audit-cabine/scripts/smoke.cjs http://localhost:4173/ <dossier-captures>
   ```
   Le script ouvre défilé, cabine (mode réaliste puis mode 3D), collection, styliste, essayage IA et admin en 1440×900 et 390×844 (locale fr-FR),
   attend la fin du chargement 3D, signale erreurs JS, erreurs console et défilement horizontal.
3. **Lire chaque capture** (outil Read sur les PNG) et vérifier :
   - mannequin entier, vêtements sans trous ni peau qui traverse, ombres au sol ;
   - textes lisibles en clair **et** en sombre, pas de chevauchement, boutons atteignables au pouce sur mobile ;
   - prix en FCFA, noms africains, badges promo / rupture cohérents.
4. Pour un changement ciblé, écrire un petit script ad hoc sur le modèle de `smoke.cjs` (clic sur un look,
   bascule `data-theme="dark"`, langue EN…) plutôt que d'alourdir le script commun.

## Pièges

- Sans GPU, WebGL passe par SwiftShader (options déjà dans le script) : le rendu est lent mais fidèle.
- Les post-effets (AO, SMAA) sont coupés sur mobile : une différence de rendu desktop/mobile est normale.
- La caméra (AR, selfie) ne peut pas être testée ici sans fausse caméra
  (`--use-fake-device-for-media-stream --use-file-for-fake-video-capture=photo.y4m`).
- L'essayage IA appelle Hugging Face : un échec réseau dans ce conteneur n'est pas forcément un bug.
- Le code PIN admin par défaut est `2026` (variable `VITE_ADMIN_PIN`).
