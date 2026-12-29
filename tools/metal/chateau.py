"""Découpe les planches Gemini du monde 7, le château (même usage que decouper.py).

    python3 tools/metal/chateau.py <dossier des planches> apps/metal/src/rendu/images

Ses huit niveaux partagent tout. Sorties : chateau.png, ciel-chateau.png, ciel-salle.png,
ciel-donjon.png et ../chateau.json.
"""

import numpy as np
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

def sans_rose(img):
    """Le halo rose d'une torche ou d'une traînée de feu : ce n'est que le fond qui déteint."""
    r, g, b, a = (img[..., k] for k in range(4))
    img[(r > 150) & (np.abs(b - g) < 26) & (r - g > 70) & (a > 0)] = 0


def poses(*noms):
    return [f"{n}-{p}" for n in noms for p in ("a", "b", "attaque", "aie")]


lot("W11-ennemis", [4, 4, 4], {n: 0.26 for n in poses("chevalier", "apprenti", "chauve")}, 112, mini=6)
lot(
    "W11-ennemis2",
    [4, 4, 4],
    {n: 0.26 for n in poses("arbaletrier", "gargouille", "mimic")},
    112,
    mini=6,
    corriger=lambda img: sans_rose(img[: round(img.shape[0] * 0.66)]),
)
BOSS = {
    "dragon": ("repos", "gonfle", "souffle", "vole", "furieux", "epave"),
    "panais": ("repos", "epave"),
    "archer": ("repos", "vise", "ciel", "epave"),
    "cuistot": ("repos", "louche", "verse", "epave"),
    "geolier": ("repos", "cle", "epave"),
    "sorciere": ("repos", "magie", "potion", "epave"),
    "catapulte": ("repos", "charge", "epave"),
    "romanesco": ("repos", "sceptre", "frappe", "lance", "furieux", "epave"),
}
D = ("repos", "gonfle", "souffle", "vole", "furieux", "epave")
lot("W11-boss", [3, 3], {f"dragon-{p}": 0.35 for p in D}, 96, mini=6)
lot(
    "W11-boss2",
    [4, 4],
    {f"panais-{p}": 0.32 for p in ("repos", "vise", "charge", "epave")}
    | {f"archer-{p}": 0.33 for p in ("repos", "vise", "ciel", "epave")},
    112,
    mini=6,
)
lot(
    "W11-boss3",
    [4, 4],
    {f"cuistot-{p}": 0.32 for p in ("repos", "louche", "verse", "epave")}
    | {f"geolier-{p}": 0.32 for p in ("repos", "boulet", "cle", "epave")},
    112,
    mini=6,
)
lot(
    "W11-boss4",
    [4, 4],
    {f"sorciere-{p}": 0.32 for p in ("repos", "magie", "potion", "epave")}
    | {f"catapulte-{p}": 0.38 for p in ("repos", "charge", "lance", "epave")},
    112,
    mini=6,
)
R = ("repos", "sceptre", "frappe", "lance", "furieux", "epave")
lot("W11-boss5", [3, 3], {f"romanesco-{p}": 0.31 for p in R}, 96, mini=6)
lot(
    "W11-milieu",
    [5, 5],
    {"tour-ronde": 176, "porte-chateau": 150, "sapin-loin": 170, "tour-siege": 150, "mur-ruine": 128}
    | {"chaumiere": 72, "moulin-chateau": 104, "tente-joute": 74, "pont-arche": 60, "catapulte-loin": 82},
    96,
)
lot(
    "W11-proche",
    [5, 5],
    {"amplis-chateau": 136, "chene": 160, "tour-torche": 156, "etal-navets": 108, "banniere-navet": 150}
    | {"foin-fourche": 74, "charrette-choux": 70, "puits-chateau": 84, "batterie-chateau": 76, "pieux": 66},
    128,
)
lot(
    "W11-proche2",
    [5, 5],
    {"pilier-torche": 160, "armure": 116, "bibliotheque": 128, "cheminee": 150, "trone": 118}
    | {"tonneaux-legumes": 78, "table-festin": 72, "cage-paille": 82, "marmite-verte": 84, "tresor-guitare": 84},
    128,
    corriger=lambda img: sans_rose(img[:, : round(img.shape[1] * 0.215)]),
)
cadres(
    "W11-divers",
    {
        "rempart": (22, 36, 342, 102, 30),
        "passerelle-bois": (350, 36, 678, 82, 22),
        "barrage-boucliers": (290, 126, 430, 236, 60),
        "herse": (448, 122, 564, 232, 70),
        "chaudron-renverse": (584, 132, 680, 228, 52),
        "carreau": (30, 238, 168, 270, 11),
        "couronne-or": (194, 238, 276, 306, 30),
        "petit-chou": (312, 252, 370, 308, 24),
        "avant-ronciers": (0, 286, 340, 391, 118),
        "avant-banniere": (352, 238, 700, 391, 130),
    },
    96,
)
lot("W11-monture", [4], {f"dragonnet-{p}": 0.29 for p in ("a", "b", "monte", "pose")}, 64)
sans_voisin(*(f"{b}-{p}" for b, l in BOSS.items() for p in l))
sans_voisin("panais-charge", "panais-vise", "catapulte-lance", "geolier-boulet", "chevalier-attaque", pieds=True)
sans_voisin("avant-ronciers", "avant-banniere")
teinter(["avant-ronciers", "avant-banniere"], 0.7)
centrer("carreau", "couronne-or", "petit-chou")
sprites["chateau-loin"] = (bande("W11-loin", 0.55, 32, bas=380), 0, 0)
sprites["sol-chateau"] = (bande("W11-sol", 0.4, 64), 0, 0)
ecrire_atlas("chateau")
ecrire_ciel("W11-fond", "ciel-chateau")
ecrire_ciel("W11-fond2", "ciel-salle")
ecrire_ciel("W11-fond3", "ciel-donjon")
