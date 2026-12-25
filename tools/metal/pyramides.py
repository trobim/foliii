"""Découpe les planches Gemini du monde 6, les pyramides (même usage que decouper.py).

    python3 tools/metal/pyramides.py <dossier des planches> apps/metal/src/rendu/images

Ses huit niveaux partagent tout. Sorties : pyramides.png, ciel-desert.png, ciel-temple.png,
ciel-desert-nuit.png et ../pyramides.json.
"""

from planches import (
    bande,
    cadres,
    centrer,
    ecrire_atlas,
    ecrire_ciel,
    lot,
    sans_voisin,
    sprites,
    teinter,
)

VIOLET = {"limite": 170, "seuil": 90}

hauts = {f"momie-{p}": 0.29 for p in ("a", "b", "attaque", "aie")}
hauts |= {f"scarabee-{p}": 0.24 for p in ("a", "b", "attaque", "aie")}
hauts |= {f"jarre-{p}": 0.25 for p in ("a", "b", "attaque", "aie")}
lot("W10-ennemis", [4, 4, 4], hauts, 112, "centre", mini=6)
hauts = {f"okra-{p}": 0.27 for p in ("a", "b", "attaque", "aie")}
hauts |= {f"vautour-{p}": 0.24 for p in ("a", "b", "attaque", "aie")}
hauts |= {f"gardien-{p}": 0.29 for p in ("a", "b", "attaque", "aie")}
lot("W10-ennemis2", [4, 4, 4], hauts, 112, "centre", mini=6)
cadres(
    "W10-boss",
    {
        "pharaon-repos": (20, 10, 222, 234, 118),
        "pharaon-leve": (228, 20, 424, 234, 118),
        "pharaon-cuillere": (500, 20, 692, 234, 116),
        "pharaon-magie": (12, 268, 244, 480, 114),
        "pharaon-furieux": (256, 268, 448, 480, 116),
    },
    96,
)
cadres("W10-boss6", {"pharaon-epave": (434, 266, 696, 500, 110)}, 48)
cadres(
    "W10-boss2",
    {
        "scorpion-repos": (12, 10, 218, 258, 124),
        "scorpion-dard": (226, 10, 432, 258, 124),
        "scorpion-charge": (432, 10, 622, 146, 88),
        "scorpion-epave": (448, 132, 690, 264, 70),
        "croco-repos": (12, 260, 360, 388, 64),
        "croco-gueule": (380, 260, 676, 394, 70),
        "croco-fonce": (4, 400, 358, 508, 60),
        "croco-epave": (368, 404, 696, 514, 58),
    },
    112,
)
cadres(
    "W10-boss3",
    {
        "genie-repos": (46, 10, 164, 256, 126),
        "genie-magie": (168, 10, 373, 256, 126),
        "genie-souffle": (380, 10, 556, 256, 126),
        "genie-epave": (558, 54, 678, 262, 104),
        "sphinx-repos": (10, 312, 204, 486, 96),
        "sphinx-patte": (208, 286, 376, 486, 112),
        "sphinx-sable": (348, 292, 554, 486, 108),
        "sphinx-epave": (508, 354, 694, 502, 82),
    },
    112,
)
cadres(
    "W10-boss4",
    {
        "momiarque-repos": (24, 8, 224, 254, 124),
        "momiarque-lance": (218, 14, 514, 252, 122),
        "momiarque-boule": (376, 118, 512, 256, 74),
        "momiarque-epave": (508, 48, 690, 262, 108),
        "cobra-repos": (28, 262, 184, 494, 122),
        "cobra-crache": (190, 272, 352, 494, 118),
        "cobra-mord": (348, 288, 604, 494, 108),
        "cobra-epave": (506, 390, 694, 512, 66),
    },
    112,
    **VIOLET,
)
poses = ("repos", "boule", "vole", "charge", "furieux", "epave")
lot("W10-boss5", [3, 3], {f"scarabor-{p}": 0.29 for p in poses}, 96, "centre", mini=6, **VIOLET)
lot(
    "W10-milieu",
    [5, 5],
    {"porte-ruine": 150, "pyramide-loin": 124, "tete-geante": 124, "palmiers-loin": 180, "tour-terre": 176}
    | {"maison-terre": 66, "felouque": 106, "tentes": 50, "arche-sable": 88, "colonnettes": 70},
    96,
)
lot(
    "W10-proche",
    [5, 5],
    {"amplis-sable": 136, "dattier": 142, "obelisque": 140, "etal": 118, "torche-colonne": 142}
    | {"jarres": 66, "charrette": 64, "papyrus": 76, "batterie-or": 70, "cactus-fleur": 58},
    128,
)
lot(
    "W10-proche2",
    [5, 5],
    {"colonne-peinte": 150, "statue-cobaye": 138, "sarcophage": 134, "vasque": 134, "miroir-or": 124}
    | {"tas-or": 48, "coffre-or": 68, "autel": 68, "colonnes-cassees": 72, "guitare-or": 88},
    128,
)
cadres(
    "W10-divers",
    {
        "dalle-or": (20, 40, 262, 108, 30),
        "pont-barque": (16, 134, 264, 214, 34),
        "barrage-jarres": (266, 62, 434, 214, 60),
        "boule-chaine": (444, 16, 562, 178, 74),
        "bloc-grimace": (574, 40, 680, 148, 46),
        "fleche-okra": (32, 242, 170, 282, 11),
        "bandelette": (190, 236, 254, 292, 16),
        "cuillere": (274, 212, 406, 338, 34),
        "avant-palmier": (424, 192, 556, 322, 128),
        "avant-lanternes": (554, 180, 694, 296, 92),
    },
    96,
)
cadres(
    "W10-monture",
    {
        "tapis-a": (20, 54, 334, 158, 30),
        "tapis-b": (330, 56, 680, 156, 34),
        "tapis-monte": (20, 208, 338, 332, 38),
        "tapis-pose": (372, 232, 680, 318, 26),
    },
    48,
)
teinter(["avant-palmier", "avant-lanternes"], 0.7)
sans_voisin("sphinx-patte", "sphinx-sable", "sphinx-epave", "cobra-mord", "cobra-crache", "scarabor-boule", "scarabor-vole")
sans_voisin("momiarque-boule", "momiarque-epave", "scorpion-epave", "palmiers-loin", "genie-epave", "sarcophage")
sans_voisin("avant-lanternes", "tour-terre", "momie-attaque", "pharaon-epave", "colonnettes", "momiarque-lance")
centrer("fleche-okra", "bandelette", "cuillere", "boule-chaine")
sprites["desert-loin"] = (bande("W10-loin", 0.55, 48, bas=600), 0, 0)


def seulement_le_sol(img):
    """Gemini a laissé la scène au-dessus des dalles : on ne garde que les dalles."""
    img[:622] = 0


sprites["sol-dalles"] = (bande("W10-sol", 0.4, 64, corriger=seulement_le_sol), 0, 0)
ecrire_atlas("pyramides")
ecrire_ciel("W10-fond", "ciel-desert")
ecrire_ciel("W10-fond2", "ciel-temple")
ecrire_ciel("W10-fond3", "ciel-desert-nuit")
