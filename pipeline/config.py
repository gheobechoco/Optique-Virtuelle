"""Silhouettes, avatars et garde-robe générés par build.py.

Tous les assets proviennent des packs CC0 de la communauté MakeHuman
(https://static.makehumancommunity.org/assets/assetpacks.html).
"""

_MACRO = "macrodetails"

SHAPES = {
    "female": {
        "targets": {
            f"{_MACRO}/universal-female-young-averagemuscle-averageweight": 1.0,
            f"{_MACRO}/proportions/female-young-averagemuscle-averageweight-idealproportions": 1.0,
            f"{_MACRO}/height/female-young-averagemuscle-averageweight-maxheight": 0.05,
        },
        "pose": {"arm_angle": 0.2, "hand_forward": 0.04, "elbow_bend": 0.1},
    },
    "male": {
        "targets": {
            f"{_MACRO}/universal-male-young-averagemuscle-averageweight": 0.6,
            f"{_MACRO}/universal-male-young-maxmuscle-averageweight": 0.4,
            f"{_MACRO}/proportions/male-young-averagemuscle-averageweight-idealproportions": 1.0,
            f"{_MACRO}/height/male-young-averagemuscle-averageweight-maxheight": 0.3,
        },
        "pose": {"arm_angle": 0.18, "hand_forward": 0.04, "elbow_bend": 0.1},
    },
}

def _eyes(w: float) -> dict[str, float]:
    return {"eyes/l-eye-scale-incr": w, "eyes/r-eye-scale-incr": w}


AVATARS = [
    # Amara et Kofi : inspirés des visuels de référence (avatars « basewear » en studio)
    {
        "id": "amara", "name": "Amara", "shape": "female",
        "race": {f"{_MACRO}/african-female-young": 1.0},
        "skin": "young_african_female", "hair": "toigo_blunt_bob", "hair_tint": "#1b1411",
        # Traits jeunes et doux : grands yeux, lèvres pleines, joues rondes, menton fin
        "face": {**_eyes(0.55), "head/head-age-decr": 0.7, "mouth/mouth-lowerlip-volume-incr": 0.5,
                 "mouth/mouth-upperlip-volume-incr": 0.45, "cheek/l-cheek-volume-incr": 0.35,
                 "cheek/r-cheek-volume-incr": 0.35, "chin/chin-width-decr": 0.3, "head/head-oval": 0.4},
        "eyebrows": "eyebrow001", "eyelashes": "eyelashes02", "eyes": "brown",
    },
    {
        "id": "kofi", "name": "Kofi", "shape": "male",
        "race": {f"{_MACRO}/african-male-young": 1.0},
        "skin": "young_african_male", "hair": "afro01", "hair_tint": "#161210", "beard": "#110b08",
        "face": {**_eyes(0.3), "head/head-age-decr": 0.6, "mouth/mouth-lowerlip-volume-incr": 0.35,
                 "chin/chin-width-incr": 0.3, "cheek/l-cheek-bones-incr": 0.3, "cheek/r-cheek-bones-incr": 0.3},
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

# Pièces imprimées d'inspiration africaine : même patron, tissu remplacé par un imprimé
# original de pipeline/prints/ (voir prints.py). « tiles » : nombre de répétitions du motif.
_PRINTED = [
    # id, dossier source, silhouette, imprimé, répétitions
    # Tenue de base des avatars (comme les visuels de référence)
    ("brassiere-cotelee", "wolgade_female_top_01", "female", "cotele-anthracite", 4, {"relief": 0.12, "opaque": True}),
    ("shorty-cotele", "cortu_jeans_shorts", "female", "cotele-anthracite", 4, {"relief": 0.35}),
    ("tee-chine-homme", "elvs_crude_t-shirt_male", "male", "jersey-chine-gris", 3, {"relief": 0.5, "opaque": True}),
    ("short-jersey-homme", "cortu_jeans_shorts", "male", "cotele-anthracite", 4, {"relief": 0.35}),
    ("tee-bogolan", "toigo_basic_tucked_t-shirt", "female", "bogolan-noir", 3),
    ("tee-batik-vert", "toigo_basic_tucked_t-shirt", "female", "batik-vert", 3),
    ("crop-wax-medaillons", "joepal_crude_t-shirt_female", "female", "wax-medaillons", 3),
    ("pull-kente", "toigo_fisherman_sweater", "female", "kente", 4),
    ("sarouel-chevrons-violet", "toigo_harem_pants", "female", "chevrons-violet", 3, {"relief": 0.25}),
    ("sarouel-chevrons-safran", "toigo_harem_pants", "female", "chevrons-safran", 3, {"relief": 0.25}),
    ("pantalon-batik-vert", "toigo_wool_pants", "female", "batik-vert", 3, {"rotate": 90}),
    ("jupe-longue-wax", "toigo_long_full_skirt", "female", "wax-medaillons", 3, {"relief": 0.4}),
    ("jupe-adire", "toigo_long_full_skirt", "female", "adire-indigo", 4, {"relief": 0.4}),
    ("robe-bogolan-terre", "toigo_shift_dress", "female", "bogolan-terre", 3),
    ("robe-wax-medaillons", "toigo_camisole_dress_with_full_skirt", "female", "wax-medaillons", 3),
    ("robe-kente", "toigo_halter_dress_midi", "female", "kente", 4),
    ("chemise-bogolan", "namuhekam_male_polo_shirt", "male", "bogolan-noir", 3),
    ("chemise-bogolan-terre", "namuhekam_male_polo_shirt", "male", "bogolan-terre", 3),
    ("tee-kente-homme", "elvs_crude_t-shirt_male", "male", "kente", 4),
    ("pantalon-adire", "toigo_wool_pants", "male", "adire-indigo", 4),
]
GARMENTS += [{"id": p[0], "src": p[1], "shape": p[2], "print": {"file": p[3], "tiles": p[4], **(p[5] if len(p) > 5 else {})}}
             for p in _PRINTED]
