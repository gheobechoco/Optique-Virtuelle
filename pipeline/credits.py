"""Écrit public/dressing/CREDITS.md à partir du manifeste (auteurs des assets CC0)."""
import collections
import json
import os

ROOT = os.path.join(os.path.dirname(__file__), "..", "public", "dressing")
m = json.load(open(os.path.join(ROOT, "manifest.json")))
by = collections.defaultdict(set)
for g in m["garments"]:
    by[g["author"]].add(g["source"])
lines = [
    "# Crédits de la garde-robe 3D", "",
    "Tous les éléments 3D (corps, morphs, squelette, vêtements, cheveux, peaux, yeux) proviennent",
    "de la bibliothèque de la communauté MakeHuman et sont placés sous licence **CC0 1.0** (domaine public) :",
    "aucune attribution n'est exigée, l'usage commercial est autorisé. Merci à leurs auteurs :", "",
    "- Maillage de base, morphs et squelette : projet MakeHuman / MPFB (https://github.com/makehumancommunity/mpfb2)",
    "- Packs d'assets : https://static.makehumancommunity.org/assets/assetpacks.html (packs CC0 uniquement)", "",
]
lines += [f"- **{a}** : " + ", ".join(sorted(by[a])) for a in sorted(by, key=str.lower)]
lines += [
    "", "Avatars (peaux, cheveux, sourcils, cils, yeux) : packs CC0 *makehuman_system_assets*, *skins01-03*, *hair01*.",
    "", "Collection « Racines » et tenues de base : imprimés originaux générés par programme (pipeline/prints.py),",
    "appliqués aux patrons CC0 ci-dessus. Barbe de Kofi peinte par programme sur la peau (pipeline/build.py).",
]
open(os.path.join(ROOT, "CREDITS.md"), "w").write("\n".join(lines) + "\n")
print("CREDITS.md écrit")
