"""Découpe les planches Gemini du monde 2, niveau 6, l'espace (même usage que decouper.py).

    python3 tools/metal/espace.py <dossier des planches> apps/metal/src/rendu/images

Sorties : espace.png, ciel-espace.png et ../espace.json.
"""

from PIL import Image

from planches import bande, cadres, centrer, ecrire_atlas, ecrire_ciel, lot, sprites, teinter

def sans_ombre(img):
    """L'ombre violette sous la caisse qui flotte."""
    img[698:768, 430:650, 3] = 0


hauts = {f"astro-{p}": 0.235 for p in ("a", "b", "vole", "aie")}
hauts |= {f"soucoupe-{p}": 0.25 for p in ("a", "b", "attaque", "aie")}
hauts |= {f"robot-{p}": 0.24 for p in ("a", "b", "attaque", "aie")}
lot("W6-ennemis", [4, 4, 4], hauts, 112, "pieds", mini=6, limite=170, seuil=90)
poses = ("repos", "charge", "leve", "boule", "furieux", "epave")
lot("W6-boss", [3, 3], {f"empereur-{p}": 0.34 for p in poses}, 96, "centre", mini=6, limite=190, seuil=110)
lot(
    "W6-proche",
    [5, 5],
    {"amplis-violets": 132, "tube-orange": 122, "parabole": 124, "fusee-jouet": 84, "colonne-cyan": 130}
    | {"console": 66, "caisse-flottante": 68, "gyrophare": 58, "tuyaux-acier": 48, "carotte-dome": 58},
    112,
    corriger=sans_ombre,
    limite=170,
    seuil=90,
)
lot(
    "W6-milieu",
    [5, 5],
    {"dome": 112, "antenne": 156, "grande-fusee": 160, "cristaux-lune": 116, "radiotelescope": 138}
    | {"roche-lune": 66, "buggy": 62, "cratere": 48, "panneau-solaire": 58, "satellite": 58},
    112,
    limite=170,
    seuil=90,
)
cadres(
    "W6-divers",
    {
        "dalle-pendue": (24, 0, 256, 170, 118),
        "plateau-ion": (272, 76, 382, 112, 30),
        "barricade-espace": (398, 22, 548, 150, 58),
        "borne": (564, 52, 598, 138, 60),
        "meteorite": (612, 58, 684, 130, 34),
        "orbe": (50, 220, 94, 262, 22),
        "feuille-chou": (124, 206, 252, 280, 22),
        "avant-ronces-lune": (266, 196, 410, 294, 112),
        "avant-antennes": (424, 178, 542, 294, 124),
        "avant-roches-lune": (562, 178, 676, 290, 96),
    },
    80,
    limite=170,
    seuil=90,
)
teinter(["avant-ronces-lune", "avant-antennes", "avant-roches-lune"], 0.6)
centrer("meteorite", "orbe", "feuille-chou")
sprites["base"] = (bande("W6-loin", 0.42, 80, bas=520, limite=170, seuil=90), 0, 0)
teinter(["base"], 0.8, (16, 14, 34))
sprites["sol-espace"] = (bande("W6-sol", 0.4, 64, limite=170, seuil=90), 0, 0)
teinter(["sol-espace"], 0.62, (10, 8, 34))
# Des bouts des dessins voisins, sur la planche, touchent ces trois-là.
for nom, boite in {
    "empereur-epave": (0, 25, 12, 90),
    "empereur-furieux": (115, 100, 129, 129),
    "radiotelescope": (0, 80, 8, 136),
}.items():
    sprites[nom][0].paste((0, 0, 0, 0), boite)
ecrire_atlas("espace")
ecrire_ciel("W6-fond", "ciel-espace")
