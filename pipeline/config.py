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
            f"{_MACRO}/universal-male-young-averagemuscle-averageweight": 1.0,
            f"{_MACRO}/proportions/male-young-averagemuscle-averageweight-idealproportions": 1.0,
            f"{_MACRO}/height/male-young-averagemuscle-averageweight-maxheight": 0.3,
        },
        "pose": {"arm_angle": 0.18, "hand_forward": 0.04, "elbow_bend": 0.1},
    },
}

AVATARS = [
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
    "male_casualsuit01", "male_casualsuit03", "male_casualsuit05", "male_casualsuit06",  # (02/04 : logo imprimé) "male_elegantsuit01", "male_worksuit01",
    "toigo_ankle_boots_male", "shoes01", "shoes02", "shoes04", "shoes06",
]

GARMENTS = [{"id": s.replace("_", "-").lower(), "src": s, "shape": "female"} for s in _FEMALE] + \
           [{"id": s.replace("_", "-").lower(), "src": s, "shape": "male"} for s in _MALE]
