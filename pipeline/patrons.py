"""Patrons africains : boubou, kaftan, kaba, dashiki… dérivés de vêtements MakeHuman CC0.

Pourquoi pas les scripts « MPFB » (generer_mannequin, convertir_en_mhclo) :
- MPFB n'a ni opérateur `mpfb.create_mhclo` ni propriétés `MhcloName` : ces scripts échouent dès l'appel ;
- un .mhclo s'ancre sur le corps de base en pose « A » (bras à ~40°), alors que le défilé est en pose
  bras le long du corps : un vêtement très ample dessiné en pose A traverse les jambes et les bras une fois posé ;
- MakeClothes (le vrai outil MPFB) demande un vêtement déjà modélisé à la main.

Ici, chaque patron part d'un vêtement CC0 bien construit (encolure, emmanchures, UV) et est redessiné
DANS LA POSE DU DÉFILÉ, juste après l'ajustement à la silhouette (build.py) :
  allonger jusqu'à la cheville, évaser la jupe, ouvrir les manches en cloche, donner de l'aisance.
Les zones de peau cachées, la version « miroir 3D » articulée et les photos produit suivent automatiquement.

Les mesures sont en mètres, dans le repère Blender (Z haut), hauteur comptée depuis le sol.
"""

from __future__ import annotations

import numpy as np

# Un patron = suite d'opérations appliquées dans l'ordre.
#   ease        : aisance générale (m), le long des normales, hors manches
#   length      : hauteur de l'ourlet au-dessus du sol (m) ; `from` : hauteur où l'allongement commence
#   flare       : évasement de la jupe (m de rayon en plus à l'ourlet) ; `from` : hauteur de départ ; `power` : courbe
#                 (power > 1 : évasement tardif, façon sirène ; < 1 : trapèze dès la taille)
#   sleeves     : manches en cloche (m de rayon en plus au poignet) ; `power` : courbe ; `drop` : la manche tombe (m)
#   hem_wave    : ondulation de l'ourlet (plis du tissu), amplitude (m) et nombre de plis
#   close_neck  : remonte un décolleté en V (pans croisés du kimono) : `depth` = profondeur du V sous la base du cou (m),
#                 `width` = demi-largeur de la zone des pans (m)
#   fill_folds  : efface les creux rentrés vers l'intérieur (pli entre les jambes, fente) sous la hauteur `from` :
#                 chaque point est ramené sur l'enveloppe extérieure locale de la jupe, à `tol` près
#   smooth      : déplie les plis retournés (tissu replié en Z) par lissage local (laplacien) dans un secteur
#                 `sector` (degrés, avant = -90°) sous la hauteur `from`, `iterations` passes ; l'ourlet garde sa hauteur
#   straighten  : coupe droite : sous la poitrine (`chest` m sous la base du cou), plus de taille cintrée
#   smooth/above: variante de smooth limitée aux épaules (au-dessus de `above` m sous le cou), `arms` : manches comprises
#   smooth/hem_band : variante limitée au bas du vêtement ; `free_hem` : l'ourlet se lisse aussi en hauteur
#   islands     : morceaux du vêtement source à retirer (rang par taille décroissante : 0 = le plus grand)
#                 ex. la pèlerine et la ceinture de corde de la robe de moine, la ceinture obi du kimono
PATRONS: dict[str, list[tuple[str, dict]]] = {
    # Grand boubou (homme) : robe très ample jusqu'aux chevilles, manches immenses qui tombent des bras
    "grand-boubou": [
        ("islands", {"drop": [1, 4, 5, 6]}),  # robe de moine : sans pèlerine ni ceinture de corde
        ("ease", {"m": 0.025}),
        ("length", {"z": 0.06, "from": 0.95}),
        ("flare", {"m": 0.16, "from": 1.05, "power": 0.9}),
        ("smooth", {"from": 0.75, "sector": (-90, 30), "iterations": 30}),  # pli retourné devant les pieds (robe source)
        ("sleeves", {"m": 0.05, "power": 1.0, "drop": 0.3}),
        ("hem_wave", {"m": 0.02, "n": 11}),
    ],
    # Kaftan (homme) : long, droit, manches longues légèrement évasées
    "kaftan": [
        ("islands", {"drop": [1, 4, 5, 6]}),
        ("ease", {"m": 0.012}),
        ("length", {"z": 0.08, "from": 0.95}),
        ("flare", {"m": 0.05, "from": 0.95, "power": 1.0}),
        ("smooth", {"from": 0.75, "sector": (-90, 30), "iterations": 30}),
        ("sleeves", {"m": 0.03, "power": 1.5}),
    ],
    # Boubou femme : grande robe trapèze, manches kimono en cloche
    "boubou-femme": [
        ("islands", {"drop": [1]}),  # kimono : sans la ceinture obi
        ("close_neck", {"depth": 0.11, "width": 0.13}),  # V du kimono remonté : décolleté sage
        ("ease", {"m": 0.015}),
        ("length", {"z": 0.05, "from": 0.95}),
        ("flare", {"m": 0.13, "from": 1.05, "power": 0.85}),
        ("sleeves", {"m": 0.04, "power": 1.0, "drop": 0.18}),
        ("hem_wave", {"m": 0.016, "n": 13}),
    ],
    # Kaba « sirène » : ajustée jusqu'aux genoux, puis s'ouvre en corolle jusqu'aux chevilles
    "kaba-sirene": [
        ("length", {"z": 0.04, "from": 0.92}),
        ("flare", {"m": 0.17, "from": 0.52, "power": 1.8}),
        ("hem_wave", {"m": 0.018, "n": 14}),
    ],
    # Robe pagne longue : jupe ample jusqu'aux chevilles (robe camisole allongée)
    "robe-pagne": [
        ("length", {"z": 0.06, "from": 0.95}),
        ("flare", {"m": 0.06, "from": 0.9, "power": 1.0}),
        ("hem_wave", {"m": 0.012, "n": 12}),
    ],
    # Tee homme : coupe droite (le tee MakeHuman est cintré à la taille, épaules pointues)
    "tee-droit": [
        ("straighten", {"chest": 0.2}),
        ("smooth", {"above": 0.12, "sector": (0, 180), "iterations": 15, "arms": True}),
    ],
    # Polo homme : coupe droite, ourlet replié en zigzag redressé
    "polo": [
        ("smooth", {"hem_band": 0.08, "sector": (0, 180), "iterations": 25, "free_hem": True}),
        ("straighten", {"chest": 0.2}),
        ("ease", {"m": 0.01}),  # le lissage rentre un peu le tissu : aisance pour couvrir peau et pantalon
    ],
    # Débardeur homme (découpé dans une combinaison moulante) : tissu détaché des pectoraux, coupe droite
    "debardeur": [
        ("smooth", {"sector": (0, 180), "iterations": 12, "arms": True}),
        ("ease", {"m": 0.006}),
        ("straighten", {"chest": 0.2}),
    ],
    # Dashiki : tunique ample qui descend à mi-cuisse, manches courtes évasées
    "dashiki": [
        ("straighten", {"chest": 0.2}),  # le tee source est cintré à la taille : coupe droite d'homme
        ("smooth", {"above": 0.12, "sector": (0, 180), "iterations": 15, "arms": True}),  # épaules sans pointes
        ("ease", {"m": 0.032}),
        ("length", {"z": 0.74, "from": 1.2}),
        ("flare", {"m": 0.075, "from": 1.25, "power": 0.6}),  # trapèze : passe par-dessus le pantalon
        ("sleeves", {"m": 0.035, "power": 1.0}),
    ],
}


def vertex_normals(co: np.ndarray, faces: list[list[int]]) -> np.ndarray:
    """Normales lissées (moyenne pondérée par l'aire des faces voisines)."""
    nr = np.zeros_like(co, dtype=np.float64)
    for f in faces:
        p = co[f]
        n = np.zeros(3)
        for i in range(1, len(f) - 1):  # éventail de triangles (quads et n-gones)
            n += np.cross(p[i] - p[0], p[i + 1] - p[0])
        nr[f] += n
    ln = np.linalg.norm(nr, axis=1, keepdims=True)
    return (nr / np.where(ln < 1e-12, 1, ln)).astype(np.float32)


def islands(n_verts: int, faces: list[list[int]]) -> list[list[int]]:
    """Morceaux séparés du maillage (listes de faces), du plus grand au plus petit."""
    parent = list(range(n_verts))

    def find(x: int) -> int:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    for f in faces:
        r = find(f[0])
        for v in f[1:]:
            parent[find(v)] = r
    comp: dict[int, list[int]] = {}
    for i, f in enumerate(faces):
        comp.setdefault(find(f[0]), []).append(i)
    return sorted(comp.values(), key=len, reverse=True)


def kept_faces(name: str, n_verts: int, faces: list[list[int]]) -> list[int]:
    """Faces conservées par le patron (tout, sauf les morceaux retirés par l'opération « islands »)."""
    drop = set()
    for op, a in PATRONS[name]:
        if op == "islands":
            parts = islands(n_verts, faces)
            for k in a["drop"]:
                drop.update(parts[k])
    return [i for i in range(len(faces)) if i not in drop]


def _radial(p: np.ndarray, axis_xy: np.ndarray) -> np.ndarray:
    """Direction horizontale qui s'éloigne de l'axe vertical du corps."""
    d = p[:, :2] - axis_xy
    ln = np.linalg.norm(d, axis=1, keepdims=True)
    d = d / np.where(ln < 1e-9, 1, ln)
    return np.concatenate([d, np.zeros((len(p), 1))], axis=1)


def apply(name: str, co: np.ndarray, nr: np.ndarray, faces: list[list[int]], armness: np.ndarray, ctx: dict) -> np.ndarray:
    """Redessine le vêtement posé `co` selon le patron `name`.

    armness : part de chaque sommet attachée aux os des bras (0 : corps, 1 : manche)
    ctx     : ground (z du sol), axis (x, y de l'axe du corps), arms {side: (épaule, poignet)} en coordonnées Blender
    """
    co = co.astype(np.float64).copy()
    ground, axis = ctx["ground"], np.asarray(ctx["axis"], dtype=np.float64)
    body = 1.0 - np.clip(armness, 0, 1)  # 1 : buste et jupe
    z = lambda: co[:, 2] - ground  # hauteur au-dessus du sol (recalculée après chaque opération)

    for op, a in PATRONS[name]:
        if op == "islands":
            continue
        if op == "ease":
            co += nr * (a["m"] * body)[:, None]

        elif op == "length":
            # Tout ce qui est sous `from` est étiré (ou raccourci) pour que l'ourlet tombe à `z`
            h, top = z(), a["from"]
            below = (h < top) & (body > 0.5)
            if below.any():
                low = h[below].min()
                k = (top - a["z"]) / max(top - low, 1e-6)
                s = np.where(h < top, top - (top - h) * k, h)
                # transition douce pour les sommets mi-bras / mi-corps
                co[:, 2] = ground + h + (s - h) * body

        elif op == "flare":
            h = z()
            hem = h[body > 0.5].min()
            t = np.clip((a["from"] - h) / max(a["from"] - hem, 1e-6), 0, 1) ** a["power"]
            co += _radial(co, axis) * (a["m"] * t * body)[:, None]

        elif op == "sleeves":
            # Manche en cloche : un peu d'ampleur tout autour, et surtout le tissu du dessous qui pend
            # sous le bras (gravité), de plus en plus vers le poignet — c'est la silhouette du boubou.
            for side, (shoulder, wrist) in ctx["arms"].items():
                sh, wr = np.asarray(shoulder), np.asarray(wrist)
                sel = (np.sign(co[:, 0] - axis[0]) == side) & (armness > 0.05)
                if not sel.any():
                    continue
                ax = wr - sh
                L = np.linalg.norm(ax)
                u = ax / L
                rel = co[sel] - sh
                t = np.clip(rel @ u / L, 0, 1)
                radial = rel - np.outer(rel @ u, u)
                rl = np.linalg.norm(radial, axis=1, keepdims=True)
                radial = radial / np.where(rl < 1e-9, 1, rl)
                k = armness[sel]
                co[sel] += radial * (a["m"] * t ** a["power"] * k)[:, None]
                under = np.clip(-radial[:, 2], 0, 1)  # 1 : dessous du bras, 0 : dessus
                co[sel, 2] -= a.get("drop", 0.0) * np.sin(np.pi / 2 * t) * under ** 1.5 * k

        elif op == "close_neck":
            # Les deux pans se rejoignent sous `depth` : x ramené vers l'axe, d'autant plus bas qu'on descend
            # (au-dessus, le V garde sa largeur d'origine, en s'élargissant vers le cou)
            h, neck = z(), ctx["neck"] - ground
            front = co[:, 1] < axis[1]  # repère Blender : l'avant du corps est vers -Y
            dx = co[:, 0] - axis[0]
            near = np.clip(1 - (np.abs(dx) - a["width"] * 0.5) / (a["width"] * 0.5), 0, 1)  # 1 près du milieu
            top = neck - a["depth"]
            k = np.clip((h - top) / max(a["depth"], 1e-6), 0, 1)  # 0 sous le bas du V : fermé ; 1 au cou : inchangé
            zone = front & (h > top - 0.25) & (h < neck + 0.02) & (body > 0.5)
            f = np.where(zone, 1 - (1 - k) * near, 1.0)
            co[:, 0] = axis[0] + dx * f

        elif op == "fill_folds":
            # Enveloppe extérieure en coordonnées polaires (tranches de 2 cm, secteurs de 4°) :
            # un point en retrait de plus de `tol` sur ses voisins est repoussé vers l'extérieur.
            h = z()
            d = co[:, :2] - axis
            r = np.linalg.norm(d, axis=1)
            ang = np.arctan2(d[:, 1], d[:, 0])
            sel = (h < a["from"]) & (body > 0.5)
            if "sector" in a:  # secteur limité (degrés ; l'avant du corps est à -90° : repère Blender, avant vers -Y)
                c0, half = np.radians(a["sector"][0]), np.radians(a["sector"][1])
                sel &= np.abs((ang - c0 + np.pi) % (2 * np.pi) - np.pi) < half
            if sel.any():
                hb = np.floor(h / 0.02).astype(int)
                ab = (np.floor((ang + np.pi) / (np.pi / 45)).astype(int)) % 90
                H = hb[sel].max() + 3
                env = np.zeros((H, 90))
                np.maximum.at(env, (np.clip(hb[sel], 0, H - 1), ab[sel]), r[sel])
                # surface extérieure : maximum des secteurs voisins (±2 secteurs = 8°, ±1 tranche)
                big = env.copy()
                for da in range(-2, 3):
                    for dh in (-1, 0, 1):
                        big = np.maximum(big, np.roll(np.roll(env, da, axis=1), dh, axis=0))
                target = big[np.clip(hb, 0, H - 1), ab] - a["tol"]
                # seuls les vrais creux (plus profonds que `depth`) sont repoussés ; les doublures proches restent en place
                target = np.where(r < target - a.get("depth", 0.0), target, 0)
                push = sel & (r < target)
                scale = np.where(push, target / np.maximum(r, 1e-6), 1.0)
                co[:, 0] = axis[0] + d[:, 0] * scale
                co[:, 1] = axis[1] + d[:, 1] * scale

        elif op == "smooth":
            h = z()
            d = co[:, :2] - axis
            ang = np.arctan2(d[:, 1], d[:, 0])
            c0, half = np.radians(a["sector"][0]), np.radians(a["sector"][1])
            off = np.abs((ang - c0 + np.pi) % (2 * np.pi) - np.pi)
            # poids : 1 au cœur de la zone, fondu sur les bords (pas de marche visible)
            hem = h[body > 0.5].min()
            wgt = np.clip((half - off) / (half * 0.4), 0, 1) if half < np.pi else np.ones(len(co))
            if "from" in a:  # sous `from`, sans toucher l'ourlet
                wgt = wgt * np.clip((a["from"] - h) / 0.12, 0, 1) * np.clip((h - hem) / a.get("hem_fade", 0.15), 0, 1)
            if "above" in a:  # au-dessus de `above` (m sous la base du cou) : épaules
                wgt = wgt * np.clip((h - (ctx["neck"] - ground - a["above"])) / 0.05, 0, 1)
            if "hem_band" in a:  # seulement le bas, sur `hem_band` m au-dessus de l'ourlet (ourlet compris)
                wgt = wgt * np.clip((hem + a["hem_band"] - h) / 0.04, 0, 1)
            wgt = wgt * (1.0 if a.get("arms") else body)
            nb = [set() for _ in range(len(co))]
            edge_count: dict[tuple[int, int], int] = {}
            for f in faces:
                for i in range(len(f)):
                    u, v = f[i], f[(i + 1) % len(f)]
                    nb[u].add(v)
                    nb[v].add(u)
                    e = (min(u, v), max(u, v))
                    edge_count[e] = edge_count.get(e, 0) + 1
            border = np.zeros(len(co), dtype=bool)  # bords libres (ourlet) : fixes
            for (u, v), n in edge_count.items():
                if n == 1:
                    border[u] = border[v] = True
            idx = np.nonzero(wgt > 0)[0]
            # l'ourlet se lisse le long de lui-même (voisins de bord uniquement) et garde sa hauteur
            nbl = [np.fromiter((n for n in nb[i] if not border[i] or border[n]), dtype=np.int64) for i in idx]
            on_border = border[idx]
            for _ in range(a["iterations"]):
                mean = np.array([co[n].mean(axis=0) for n in nbl])
                z_keep = co[idx, 2].copy()
                co[idx] += (mean - co[idx]) * (0.5 * wgt[idx])[:, None]
                if not a.get("free_hem"):  # free_hem : l'ourlet en zigzag se redresse aussi en hauteur
                    co[idx[on_border], 2] = z_keep[on_border]

        elif op == "straighten":
            # Coupe droite : sous la poitrine, le tissu ne rentre plus à la taille (pas de pinces cintrées).
            # Chaque point est ramené au moins au rayon de la poitrine dans sa direction.
            h, top = z(), ctx["neck"] - ground - a["chest"]
            d = co[:, :2] - axis
            r = np.linalg.norm(d, axis=1)
            ang = np.arctan2(d[:, 1], d[:, 0])
            nb_bins = 48
            b = ((ang + np.pi) / (2 * np.pi) * nb_bins).astype(int) % nb_bins
            band = (np.abs(h - top) < 0.04) & (body > 0.5)
            rmax = np.full(nb_bins, np.nan)
            for k in range(nb_bins):
                sel = band & (b == k)
                if sel.any():
                    rmax[k] = r[sel].max()
            good = ~np.isnan(rmax)
            xs = np.arange(nb_bins)
            rmax = np.interp(xs, xs[good], rmax[good], period=nb_bins)
            for _ in range(3):  # lissage circulaire
                rmax = (np.roll(rmax, 1) + 2 * rmax + np.roll(rmax, -1)) / 4
            fpos = (ang + np.pi) / (2 * np.pi) * nb_bins - 0.5
            target = np.interp(fpos, xs, rmax, period=nb_bins) * a.get("k", 1.0)
            fade = np.clip((top - h) / 0.08, 0, 1) * body
            r_new = r + np.maximum(target - r, 0) * fade
            scale = np.where(r > 1e-9, r_new / np.where(r > 1e-9, r, 1), 1)
            co[:, 0] = axis[0] + d[:, 0] * scale
            co[:, 1] = axis[1] + d[:, 1] * scale

        elif op == "hem_wave":
            # plis réguliers de l'ourlet : ondulation radiale qui s'atténue en remontant
            h = z()
            hem = h[body > 0.5].min()
            t = np.clip(1 - (h - hem) / 0.45, 0, 1) ** 2
            ang = np.arctan2(co[:, 1] - axis[1], co[:, 0] - axis[0])
            co += _radial(co, axis) * (a["m"] * np.sin(ang * a["n"]) * t * body)[:, None]

        else:
            raise ValueError(f"opération de patron inconnue : {op}")

    return co.astype(np.float32)
