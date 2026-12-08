"""Silhouettes, avatars et garde-robe générés par build.py.

Tous les assets proviennent des packs CC0 de la communauté MakeHuman
(https://static.makehumancommunity.org/assets/assetpacks.html).
"""

import numpy as np

_MACRO = "macrodetails"

def _both(target: str, w: float) -> dict[str, float]:
    """Morph symétrique (bras, jambes) : côtés gauche et droit."""
    return {target.replace("*", side): w for side in ("l", "r")}


# Morphologies calées sur les planches de référence (face / 3/4 / dos) :
# - Amara : jeune femme fine mais galbée, taille marquée, hanches, fessiers et cuisses pleins, buste modéré ;
# - Kofi : homme athlétique, épaules larges et carrées (silhouette en V), pectoraux et bras musclés,
#   cou épais, hanches étroites, cuisses et mollets solides.
SHAPES = {
    "female": {
        "targets": {
            f"{_MACRO}/universal-female-young-averagemuscle-averageweight": 1.0,
            f"{_MACRO}/proportions/female-young-averagemuscle-averageweight-idealproportions": 1.0,
            f"{_MACRO}/height/female-young-averagemuscle-averageweight-maxheight": 0.05,
            "torso/measure-waist-circ-decr": 0.35,
            "torso/measure-hips-circ-incr": 0.3,
            "hip/hip-scale-horiz-incr": 0.08,
            "buttocks/buttocks-volume-incr": 0.5,
            "torso/measure-bust-circ-decr": 0.15,
            "torso/measure-shoulder-dist-decr": 0.15,
            **_both("legs/*-upperleg-fat-incr", 0.35),
            "legs/measure-thigh-circ-incr": 0.3,
            "legs/measure-calf-circ-incr": 0.15,
        },
        "pose": {"arm_angle": 0.26, "hand_forward": 0.04, "elbow_bend": 0.08, "feet_width": 0.085},
    },
    "male": {
        "targets": {
            f"{_MACRO}/universal-male-young-averagemuscle-averageweight": 0.45,
            f"{_MACRO}/universal-male-young-maxmuscle-averageweight": 0.55,
            f"{_MACRO}/proportions/male-young-averagemuscle-averageweight-idealproportions": 1.0,
            f"{_MACRO}/height/male-young-averagemuscle-averageweight-maxheight": 0.3,
            "torso/torso-vshape-incr": 0.4,
            "torso/measure-shoulder-dist-incr": 0.25,
            "torso/torso-muscle-pectoral-incr": 0.45,
            "torso/torso-muscle-dorsi-incr": 0.5,
            "torso/measure-hips-circ-decr": 0.3,
            "hip/hip-scale-horiz-decr": 0.25,
            "breast/breast-point-decr": 0.6,
            "neck/measure-neck-circ-incr": 0.6,
            **_both("arms/*-upperarm-muscle-incr", 0.6),
            **_both("arms/*-upperarm-shoulder-muscle-incr", 0.3),
            **_both("arms/*-lowerarm-muscle-incr", 0.45),
            **_both("legs/*-upperleg-muscle-incr", 0.45),
            **_both("legs/*-lowerleg-muscle-incr", 0.4),
            "legs/measure-thigh-circ-incr": 0.25,
        },
        "pose": {"arm_angle": 0.26, "hand_forward": 0.04, "elbow_bend": 0.08, "feet_width": 0.1},
    },
}

def _eyes(w: float) -> dict[str, float]:
    return {"eyes/l-eye-scale-incr": w, "eyes/r-eye-scale-incr": w}


AVATARS = [
    # Amara et Kofi : inspirés des visuels de référence (avatars « basewear » en studio)
    {
        "id": "amara", "name": "Amara", "shape": "female",
        "race": {f"{_MACRO}/african-female-young": 1.0},
        "skin": "young_african_female", "hair": "toigo_curled_under_bob", "hair_tint": "#15100d",
        # Visage jeune et rond (planche de référence) : grands yeux écartés, nez fin, lèvres pleines
        # mais mesurées, joues rondes, menton doux
        "face": {**_eyes(0.3), "head/head-age-decr": 0.85, "head/head-round": 0.45,
                 "mouth/mouth-lowerlip-volume-incr": 0.3, "mouth/mouth-upperlip-volume-incr": 0.25,
                 "mouth/mouth-scale-horiz-decr": 0.15, "nose/nose-scale-horiz-decr": 0.3, "nose/nose-volume-decr": 0.3,
                 "nose/nose-flaring-decr": 0.25, "cheek/l-cheek-volume-incr": 0.5, "cheek/r-cheek-volume-incr": 0.5,
                 "cheek/l-cheek-bones-decr": 0.2, "cheek/r-cheek-bones-decr": 0.2,
                 "chin/chin-width-decr": 0.2, "chin/chin-prominent-decr": 0.2},
        "eyebrows": "eyebrow001", "eyelashes": "eyelashes02", "eyes": "brown",
    },
    {
        "id": "kofi", "name": "Kofi", "shape": "male",
        "race": {f"{_MACRO}/african-male-young": 1.0},
        "skin": "young_african_male", "hair": "afro01", "hair_tint": "#120d0a", "beard": "#0d0907",
        # Coupe courte bouclée sur le dessus, côtés dégradés (peints sur le cuir chevelu), barbe pleine
        "hair_shrink": 0.55, "hair_top": 0.95, "hair_fade": True,
        "face": {**_eyes(0.35), "head/head-age-decr": 0.5, "head/head-square": 0.35,
                 "mouth/mouth-lowerlip-volume-incr": 0.3, "chin/chin-width-incr": 0.35, "chin/chin-prominent-incr": 0.2,
                 "cheek/l-cheek-bones-incr": 0.3, "cheek/r-cheek-bones-incr": 0.3, "nose/nose-scale-horiz-incr": 0.15},
        "eyebrows": "eyebrow001", "eyelashes": "eyelashes01", "eyes": "brown",
    },
    {
        "id": "lea", "name": "Léa", "shape": "female",
        "race": {f"{_MACRO}/caucasian-female-young": 1.0},
        "skin": "toigo_light_skin_with_natural_makeup", "hair": "long01",
        "eyebrows": "eyebrow010", "eyelashes": "eyelashes02", "eyes": "brown",
    },
    {
        "id": "awa", "name": "Awa", "shape": "female",
        "race": {f"{_MACRO}/african-female-young": 1.0},
        "skin": "young_african_female", "hair": "afro01",
        "eyebrows": "eyebrow001", "eyelashes": "eyelashes02", "eyes": "brown",
    },
    {
        "id": "mei", "name": "Mei", "shape": "female",
        "race": {f"{_MACRO}/asian-female-young": 0.6, f"{_MACRO}/caucasian-female-young": 0.4},
        "skin": "young_asian_female", "hair": "ponytail01",
        "eyebrows": "eyebrow003", "eyelashes": "eyelashes02", "eyes": "brown",
    },
    {
        "id": "hugo", "name": "Hugo", "shape": "male",
        "race": {f"{_MACRO}/caucasian-male-young": 1.0},
        "skin": "young_caucasian_male", "hair": "short02",
        "eyebrows": "eyebrow009", "eyelashes": "eyelashes01", "eyes": "brownlight",
    },
]

# id → dossier source dans data/clothes. Les noms commerciaux, prix et
# catégories sont définis côté site (src/data/wardrobe.ts).
_FEMALE = [
    # hauts
    "toigo_basic_tucked_t-shirt", "toigo_fisherman_sweater", "toigo_turtleneck_halter_top",
    "toigo_camisole_top", "toigo_keyhole_tank_top", "toigo_bodice-style_top", "joepal_crude_t-shirt_female",
    # bas
    "toigo_wool_pants", "toigo_harem_pants", "cortu_jeans_shorts", "cortu_cargo_pants",
    "toigo_long_full_skirt", "toigo_tiered_skirt", "toigo_tiered_mini_skirt",
    "toigo_skirt_with_lace_ruffle", "frankyaye_mini_skirt_01",
    # robes
    "toigo_shift_dress", "toigo_halter_dress_midi", "toigo_halter_dress_knee_length", "toigo_keyhole_neck_dress",
    "toigo_cut_out_dress", "toigo_dress_with_tiered_skirt", "toigo_camisole_dress_with_full_skirt",
    "toigo_strapless_ruffle_top_dress", "aethelraed_flapper_dress", "toigo_halter_dress_with_fluted_skirt",
    # ensembles
    "toigo_female_suit", "toigo_female_double-breasted_suit", "toigo_female_suit_2",
    "female_elegantsuit01", "female_sportsuit01",  # (casualsuit01/02 exclus : logo imprimé)
    # chaussures
    "toigo_ballet_flats", "toigo_stiletto_booties", "toigo_ankle_boots_female", "shoes01", "shoes03", "shoes05",
]
_MALE = [
    "namuhekam_male_polo_shirt", "elvs_crude_t-shirt_male",
    "toigo_wool_pants", "cortu_cargo_pants", "cortu_jeans_shorts",
    "toigo_male_suit_3", "toigo_male_double-breasted_suit", "toigo_suit_with_dinner_jacket",
    "male_casualsuit01", "male_casualsuit03", "male_casualsuit05", "male_casualsuit06",  # (02/04 : logo imprimé)
    "male_elegantsuit01", "male_worksuit01",
    "toigo_ankle_boots_male", "shoes01", "shoes02", "shoes04", "shoes06",
]

GARMENTS = [{"id": s.replace("_", "-").lower(), "src": s, "shape": "female"} for s in _FEMALE] + \
           [{"id": s.replace("_", "-").lower(), "src": s, "shape": "male"} for s in _MALE]

def _min(*a):
    return np.minimum.reduce(np.broadcast_arrays(*a))


def _max(*a):
    return np.maximum.reduce(np.broadcast_arrays(*a))


# Découpes d'une combinaison près du corps (MC-SkinSuit 2022, CC0) pour la tenue de base.
# h : hauteur (0 pieds → 1 sommet du crâne), x / z : latéral / avant (fraction de la taille),
# arm : part du skinning portée par les bras. Repères : entrejambe ≈ 0,53, taille ≈ 0,61,
# dessous de poitrine ≈ 0,70, épaules ≈ 0,80, genou ≈ 0,28.
CROPS = {
    # Cycliste taille haute, longueur mi-cuisse
    "cycliste": lambda h, x, z, arm: _min(0.45 - arm, h - 0.39, 0.605 - h),
    # Brassière à encolure carrée devant et dos, larges bretelles
    # (le critère « bras » ne sert que sous l'aisselle : au-dessus, les bretelles suivent une ligne nette)
    "brassiere-carree": lambda h, x, z, arm: _min(h - 0.695, 0.835 - h, _max(h - 0.768, 0.5 - arm),
                                                  _max(0.768 - h, _min(abs(x) - 0.042, 0.088 - abs(x)))),
    # Débardeur : emmanchures profondes, encolure ronde devant (plus haute dans le dos), bretelles larges
    "debardeur": lambda h, x, z, arm: _min(h - 0.565, 0.84 - h, _max(h - 0.73, 0.5 - arm),
                                           _max(0.73 - h, 0.094 - abs(x)),
                                           np.hypot(x, h - 0.845) - np.where(z > 0, 0.062, 0.04)),
    # Boxer : taille basse, jambes courtes
    "boxer": lambda h, x, z, arm: _min(0.45 - arm, h - 0.425, 0.585 - h),
}

# Pièces imprimées d'inspiration africaine : même patron, tissu remplacé par un imprimé
# original de pipeline/prints/ (voir prints.py). « tiles » : nombre de répétitions du motif.
_SUIT = "matcreator_mc-skinsuit_2022"
_PROJ = {"project": True, "relief": 0.0, "opaque": True}
_GARMENT_KEYS = ("crop", "inflate", "z_depth", "patron")  # options de la pièce (les autres concernent l'imprimé)
_PRINTED = [
    # id, dossier source, silhouette, imprimé, répétitions
    # Tenue de base des avatars (comme les visuels de référence)
    # (découpées dans une combinaison seconde peau : elles épousent le corps)
    ("brassiere-cotelee", _SUIT, "female", "cotele-anthracite", 3, {"relief": 0.0, "crop": "brassiere-carree", "z_depth": 31}),
    ("shorty-cotele", _SUIT, "female", "cotele-anthracite", 3, {"relief": 0.0, "crop": "cycliste", "z_depth": 30}),
    ("tee-chine-homme", _SUIT, "male", "jersey-chine-gris", 4, {"relief": 0.0, "crop": "debardeur", "z_depth": 32, "inflate": 0.004, "patron": "debardeur"}),
    ("short-jersey-homme", _SUIT, "male", "jersey-anthracite", 5, {"relief": 0.0, "crop": "boxer", "z_depth": 30}),
    ("tee-bogolan", "toigo_basic_tucked_t-shirt", "female", "bogolan-noir", 3),
    ("tee-batik-vert", "toigo_basic_tucked_t-shirt", "female", "batik-vert", 3),
    ("crop-wax-medaillons", "joepal_crude_t-shirt_female", "female", "wax-medaillons", 3),
    ("pull-kente", "toigo_fisherman_sweater", "female", "kente", 4),
    ("sarouel-chevrons-violet", "toigo_harem_pants", "female", "chevrons-violet", 3, {"relief": 0.25}),
    ("sarouel-chevrons-safran", "toigo_harem_pants", "female", "chevrons-safran", 3, {"relief": 0.25}),
    ("pantalon-batik-vert", "toigo_wool_pants", "female", "batik-vert", 2, {**_PROJ, "project": "cylinder"}),
    # Ensembles batik vert des planches de référence (rayures droites : imprimé projeté)
    ("crop-batik-vert", "joepal_crude_t-shirt_female", "female", "batik-vert", 2, {**_PROJ, "rotate": 90}),
    ("chemise-batik-vert", "namuhekam_male_polo_shirt", "male", "batik-vert", 2, {**_PROJ, "rotate": 90}),
    ("pantalon-batik-homme", "toigo_wool_pants", "male", "batik-vert", 2, {**_PROJ, "project": "cylinder"}),
    ("jupe-longue-wax", "toigo_long_full_skirt", "female", "wax-medaillons", 3, {"relief": 0.4}),
    ("jupe-adire", "toigo_long_full_skirt", "female", "adire-indigo", 4, {"relief": 0.4}),
    ("robe-bogolan-terre", "toigo_shift_dress", "female", "bogolan-terre", 3),
    ("robe-wax-medaillons", "toigo_camisole_dress_with_full_skirt", "female", "wax-medaillons", 3),
    ("robe-kente", "toigo_halter_dress_midi", "female", "kente", 4),
    ("chemise-bogolan", "namuhekam_male_polo_shirt", "male", "bogolan-noir", 3),
    ("chemise-bogolan-terre", "namuhekam_male_polo_shirt", "male", "bogolan-terre", 3),
    ("tee-kente-homme", "elvs_crude_t-shirt_male", "male", "kente", 4),
    ("pantalon-adire", "toigo_wool_pants", "male", "adire-indigo", 4),
    # Patrons africains (patrons.py) : vêtements CC0 redessinés dans la pose du défilé.
    # Imprimé projeté (_PROJ) : le motif garde ses proportions même là où le patron est allongé ou évasé.
    ("grand-boubou-bazin", "donitz_monk_robe", "male", "bazin-indigo", 2, {**_PROJ, "patron": "grand-boubou", "z_depth": 70}),
    ("grand-boubou-blanc", "donitz_monk_robe", "male", "bazin-blanc", 2, {**_PROJ, "patron": "grand-boubou", "z_depth": 70}),
    ("kaftan-bordeaux", "donitz_monk_robe", "male", "bazin-bordeaux", 2, {**_PROJ, "patron": "kaftan", "z_depth": 65}),
    ("dashiki", "elvs_crude_t-shirt_male", "male", "dashiki", 2, {**_PROJ, "patron": "dashiki", "z_depth": 55}),
    ("boubou-wax-fleurs", "mindfront_kimono", "female", "wax-fleurs", 2, {**_PROJ, "patron": "boubou-femme", "z_depth": 70}),
    ("boubou-bazin-femme", "mindfront_kimono", "female", "bazin-bordeaux", 2, {**_PROJ, "patron": "boubou-femme", "z_depth": 70}),
    ("kaba-sirene-wax", "toigo_shift_dress", "female", "wax-fleurs-bleu", 2, {**_PROJ, "patron": "kaba-sirene", "z_depth": 60}),
    ("robe-pagne-kente", "toigo_camisole_dress_with_full_skirt", "female", "kente", 3, {**_PROJ, "patron": "robe-pagne", "z_depth": 60}),
]
# Patron appliqué par défaut à toute pièce (nature ou imprimée) issue de ces vêtements sources masculins :
# le tee et le polo MakeHuman sont cintrés à la taille (pinces), épaules pointues, ourlet du polo replié.
_SOURCE_PATRONS = {"namuhekam_male_polo_shirt": "polo", "elvs_crude_t-shirt_male": "tee-droit"}
GARMENTS += [{"id": p[0], "src": p[1], "shape": p[2],
              **{k: v for k, v in (p[5] if len(p) > 5 else {}).items() if k in _GARMENT_KEYS},
              "print": {"file": p[3], "tiles": p[4], **{k: v for k, v in (p[5] if len(p) > 5 else {}).items() if k not in _GARMENT_KEYS}}}
             for p in _PRINTED]
for _g in GARMENTS:
    if _g["shape"] == "male" and "patron" not in _g and _g["src"] in _SOURCE_PATRONS:
        _g["patron"] = _SOURCE_PATRONS[_g["src"]]
