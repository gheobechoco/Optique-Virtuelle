"""Imprimés textiles originaux d'inspiration africaine (bogolan, wax, batik, adire).

Motifs dessinés par programme (aucune image tierce) : raccordables (tileables),
1024 × 1024 px, écrits dans pipeline/prints/. Pour utiliser vos propres tissus,
déposez une photo de tissu raccordable dans ce dossier et référencez-la dans config.py.
"""
from __future__ import annotations

import math
import os
import random

from PIL import Image, ImageChops, ImageDraw, ImageFilter

S = 1024
OUT = os.path.join(os.path.dirname(__file__), "prints")


def _grain(im: Image.Image, strength: int = 14, seed: int = 1) -> Image.Image:
    """Texture de coton : bruit fin + légères irrégularités de teinture."""
    rnd = random.Random(seed)
    noise = Image.effect_noise((S, S), strength).convert("L")
    blot = Image.new("L", (S // 16, S // 16))
    blot.putdata([rnd.randint(110, 145) for _ in range((S // 16) ** 2)])
    blot = blot.resize((S, S), Image.BICUBIC).filter(ImageFilter.GaussianBlur(18))
    mix = ImageChops.add(noise, blot, scale=2.0, offset=-60)
    return ImageChops.multiply(im.convert("RGB"), Image.merge("RGB", [mix.point(lambda v: 222 + v // 8)] * 3))


def _tiled(draw_fn, bg, seed=1) -> Image.Image:
    """Dessine sur une toile 3×3 puis garde la tuile centrale : raccords invisibles."""
    big = Image.new("RGB", (S * 3, S * 3), bg)
    d = ImageDraw.Draw(big)
    for ox in (0, S, 2 * S):
        for oy in (0, S, 2 * S):
            draw_fn(d, ox, oy)
    return _grain(big.crop((S, S, 2 * S, 2 * S)), seed=seed)


def bogolan(ink="#f1e9da", bg="#17120e", seed=3) -> Image.Image:
    """Bogolan : registres de symboles (zigzags, croix, points, peignes) sur fond sombre."""
    rows = 8
    h = S / rows
    rnd = random.Random(seed)
    kinds = [rnd.choice(["zig", "cross", "dots", "comb", "lozenge", "bars"]) for _ in range(rows)]

    def draw(d: ImageDraw.ImageDraw, ox, oy):
        for r, kind in enumerate(kinds):
            y0 = oy + r * h
            d.line([(ox, y0 + 4), (ox + S, y0 + 4)], fill=ink, width=5)
            cy = y0 + h / 2
            n = 8
            for i in range(n):
                cx = ox + (i + 0.5) * S / n
                w = S / n * 0.36
                if kind == "zig":
                    pts = [(cx - w + k * w / 2, cy + (w * 0.5 if k % 2 else -w * 0.5)) for k in range(5)]
                    d.line(pts, fill=ink, width=7, joint="curve")
                elif kind == "cross":
                    d.line([(cx - w * 0.6, cy - w * 0.6), (cx + w * 0.6, cy + w * 0.6)], fill=ink, width=8)
                    d.line([(cx - w * 0.6, cy + w * 0.6), (cx + w * 0.6, cy - w * 0.6)], fill=ink, width=8)
                elif kind == "dots":
                    for k in (-1, 0, 1):
                        d.ellipse([cx + k * w * 0.7 - 7, cy - 7, cx + k * w * 0.7 + 7, cy + 7], fill=ink)
                elif kind == "comb":
                    d.line([(cx - w, cy + w * 0.6), (cx + w, cy + w * 0.6)], fill=ink, width=6)
                    for k in range(5):
                        x = cx - w + k * w / 2
                        d.line([(x, cy + w * 0.6), (x, cy - w * 0.5)], fill=ink, width=6)
                elif kind == "lozenge":
                    d.polygon([(cx, cy - w * 0.7), (cx + w * 0.7, cy), (cx, cy + w * 0.7), (cx - w * 0.7, cy)], outline=ink, width=7)
                    d.ellipse([cx - 6, cy - 6, cx + 6, cy + 6], fill=ink)
                else:
                    for k in range(3):
                        x = cx - w * 0.5 + k * w * 0.5
                        d.rounded_rectangle([x - 5, cy - w * 0.7, x + 5, cy + w * 0.7], 5, fill=ink)

    return _tiled(draw, bg, seed)


def wax_circles(bg="#1f3fa8", ring1="#e0b21b", ring2="#d0257a", line="#f4efe6", seed=5) -> Image.Image:
    """Wax : grands médaillons concentriques sur fond craquelé."""
    rnd = random.Random(seed)
    centers = [(0.25, 0.25, 0.22), (0.75, 0.75, 0.22), (0.78, 0.22, 0.13), (0.22, 0.78, 0.13), (0.5, 0.5, 0.08)]

    def draw(d, ox, oy):
        for _ in range(140):  # craquelures du fond
            x, y = ox + rnd.random() * S, oy + rnd.random() * S
            pts = [(x, y)]
            for _ in range(4):
                x += rnd.uniform(-40, 40)
                y += rnd.uniform(-40, 40)
                pts.append((x, y))
            d.line(pts, fill="#14307f", width=3)
        for cx, cy, r in centers:
            cx, cy, r = ox + cx * S, oy + cy * S, r * S
            d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=ring1)
            d.ellipse([cx - r * 0.9, cy - r * 0.9, cx + r * 0.9, cy + r * 0.9], outline=line, width=6)
            d.ellipse([cx - r * 0.78, cy - r * 0.78, cx + r * 0.78, cy + r * 0.78], fill=ring2)
            for k in range(24):  # rayons
                a = k * math.pi / 12
                d.line([(cx + math.cos(a) * r * 0.2, cy + math.sin(a) * r * 0.2),
                        (cx + math.cos(a) * r * 0.74, cy + math.sin(a) * r * 0.74)], fill="#7a1048", width=4)
            d.ellipse([cx - r * 0.22, cy - r * 0.22, cx + r * 0.22, cy + r * 0.22], fill=bg)

    return _tiled(draw, bg, seed)


def batik_stripes(bg="#f3f1ea", stripe="#1f6b3a", seed=7) -> Image.Image:
    """Rayures batik : larges bandes avec veinures de cire."""
    rnd = random.Random(seed)
    n = 6

    def draw(d, ox, oy):
        for i in range(n):
            x0 = ox + i * S / n
            d.rectangle([x0, oy, x0 + S / n * 0.5, oy + S], fill=stripe)
        for _ in range(90):  # veinures de craquelure de cire
            x, y = ox + rnd.random() * S, oy + rnd.random() * S
            pts = [(x, y)]
            for _ in range(6):
                x += rnd.uniform(-18, 18)
                y += rnd.uniform(-30, 30)
                pts.append((x, y))
            d.line(pts, fill="#8fb89b", width=2)

    return _tiled(draw, bg, seed)


def adire(bg="#1c2a55", ink="#e9eef6", seed=11) -> Image.Image:
    """Adire indigo : damier de motifs (spirales, chevrons, points, peignes)."""
    cells = 4
    c = S / cells

    def draw(d, ox, oy):
        for i in range(cells):
            for j in range(cells):
                x0, y0 = ox + i * c, oy + j * c
                cx, cy = x0 + c / 2, y0 + c / 2
                d.rectangle([x0, y0, x0 + c, y0 + c], outline=ink, width=4)
                k = (i + j) % 4
                if k == 0:  # spirale
                    pts = [(cx + math.cos(t / 6) * t * 0.9, cy + math.sin(t / 6) * t * 0.9) for t in range(0, 110)]
                    d.line(pts, fill=ink, width=6)
                elif k == 1:  # chevrons
                    for s in range(4):
                        y = y0 + 25 + s * c / 4.5
                        d.line([(x0 + 20, y + 30), (cx, y), (x0 + c - 20, y + 30)], fill=ink, width=7)
                elif k == 2:  # points
                    for a in range(4):
                        for b in range(4):
                            px, py = x0 + (a + 0.5) * c / 4, y0 + (b + 0.5) * c / 4
                            d.ellipse([px - 8, py - 8, px + 8, py + 8], fill=ink)
                else:  # peigne
                    for s in range(6):
                        x = x0 + 25 + s * (c - 50) / 5
                        d.line([(x, y0 + 25), (x, y0 + c - 25)], fill=ink, width=6)

    return _grain(Image.alpha_composite(Image.new("RGBA", (S, S), bg), _tiled(draw, bg, seed).convert("RGBA")).convert("RGB"), 10, seed)


def chevron_cargo(bg="#efe3f6", ink="#4b1680", seed=13) -> Image.Image:
    """Chevrons et barres sur fond marbré (esprit « cargo imprimé »)."""
    rnd = random.Random(seed)

    def draw(d, ox, oy):
        for _ in range(160):
            x, y = ox + rnd.random() * S, oy + rnd.random() * S
            d.arc([x - 40, y - 40, x + 40, y + 40], rnd.randint(0, 360), rnd.randint(0, 360) + 120, fill="#9a63c4", width=3)
        for j in range(3):
            for i in range(2):
                cx, cy = ox + (i + 0.5) * S / 2, oy + (j + 0.5) * S / 3
                d.line([(cx - 90, cy - 80), (cx + 20, cy), (cx - 90, cy + 80)], fill=ink, width=42, joint="curve")
                d.ellipse([cx + 70, cy - 26, cx + 122, cy + 26], fill=ink)

    return _tiled(draw, bg, seed)


def kente(seed=17) -> Image.Image:
    """Bandes tissées façon kente : blocs géométriques or, vert, rouge, noir."""
    cols = ["#d9a21b", "#1f6b3a", "#b3261e", "#121212"]
    rnd = random.Random(seed)

    def draw(d, ox, oy):
        w = S / 8
        for i in range(8):
            for j in range(8):
                x0, y0 = ox + i * w, oy + j * w
                col = cols[(i + j * 3) % 4]
                d.rectangle([x0, y0, x0 + w, y0 + w], fill=col)
                if (i + j) % 2:
                    for s in range(5):
                        d.line([(x0, y0 + s * w / 5), (x0 + w, y0 + s * w / 5)], fill=cols[(i + 1) % 4], width=5)
                else:
                    d.polygon([(x0 + w / 2, y0 + 8), (x0 + w - 8, y0 + w / 2), (x0 + w / 2, y0 + w - 8), (x0 + 8, y0 + w / 2)],
                              fill=cols[(j + 2) % 4])
        _ = rnd

    return _tiled(draw, "#121212", seed)


def rib_knit(color="#3a3b3f", seed=23) -> Image.Image:
    """Maille côtelée unie (brassière, shorty) : fines côtes verticales."""
    base = Image.new("RGB", (S, S), color)
    d = ImageDraw.Draw(base)
    for x in range(0, S, 8):
        d.line([(x, 0), (x, S)], fill="#2c2d31", width=3)
        d.line([(x + 4, 0), (x + 4, S)], fill="#46474c", width=1)
    return _grain(base, 8, seed)


def heather(color="#5f5f62", seed=29) -> Image.Image:
    """Jersey chiné : fibres claires et foncées mêlées."""
    rnd = random.Random(seed)
    base = Image.new("RGB", (S, S), color)
    d = ImageDraw.Draw(base)
    rgb = Image.new("RGB", (1, 1), color).getpixel((0, 0))
    shade = lambda k: tuple(min(255, int(v * k)) for v in rgb)  # noqa: E731
    for _ in range(9000):
        x, y = rnd.random() * S, rnd.random() * S
        c = shade(rnd.choice([1.3, 0.78, 1.1]))  # fibres plus claires / plus foncées que le fond
        d.line([(x, y), (x + rnd.uniform(-6, 6), y + rnd.uniform(4, 14))], fill=c, width=1)
    return _grain(base, 6, seed)


PRINTS = {
    "cotele-anthracite": lambda: rib_knit(),
    "jersey-chine-gris": lambda: heather(color="#76767a"),
    "jersey-anthracite": lambda: heather(color="#3b3c40", seed=31),
    "bogolan-noir": lambda: bogolan(),
    "bogolan-terre": lambda: bogolan(ink="#2a1a10", bg="#b8743a", seed=9),
    "wax-medaillons": lambda: wax_circles(),
    "batik-vert": lambda: batik_stripes(),
    "adire-indigo": lambda: adire(),
    "chevrons-violet": lambda: chevron_cargo(),
    "chevrons-safran": lambda: chevron_cargo(bg="#e6a21d", ink="#151515", seed=19),
    "kente": lambda: kente(),
}


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    for name, fn in PRINTS.items():
        fn().save(os.path.join(OUT, f"{name}.jpg"), quality=90)
        print("imprimé", name)


if __name__ == "__main__":
    main()
