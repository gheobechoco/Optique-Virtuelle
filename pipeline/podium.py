"""Détoure les essayages réalistes (public/mannequins/essayages) pour le podium du Défilé.

Sortie : public/mannequins/podium/<mannequin>/<article>.webp (fond transparent, recadré
sur la personne). Usage (venv avec rembg) :
    python pipeline/podium.py
"""
import json
from pathlib import Path

from PIL import Image
from rembg import new_session, remove

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "public/mannequins/essayages"
DST = ROOT / "public/mannequins/podium"
MARGIN = 0.03  # marge autour de la personne, en fraction de la hauteur

session = new_session("isnet-general-use")
index = json.loads((SRC / "index.json").read_text())
for who, items in index.items():
    for key, rel in items.items():
        out = DST / rel
        if out.exists():
            continue
        cut = remove(Image.open(SRC / rel).convert("RGB"), session=session)
        x0, y0, x1, y1 = cut.getchannel("A").point(lambda a: 255 if a > 24 else 0).getbbox()
        m = int(cut.height * MARGIN)
        cut = cut.crop((max(x0 - m, 0), max(y0 - m, 0), min(x1 + m, cut.width), min(y1 + m, cut.height)))
        out.parent.mkdir(parents=True, exist_ok=True)
        cut.save(out, "WEBP", quality=88, method=6)
        print(out.relative_to(ROOT), cut.size)
