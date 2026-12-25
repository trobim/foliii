"""Découpe les planches Gemini du monde 2, niveau 5, la forteresse du ciel (même usage que decouper.py).

    python3 tools/metal/forteresse.py <dossier des planches> apps/metal/src/rendu/images

Sorties : forteresse.png, ciel-forteresse.png et ../forteresse.json.
"""

from PIL import Image

from planches import bande, cadres, centrer, ecrire_atlas, ecrire_ciel, lot, sprites, teinter

hauts = {f"para-{p}": 0.24 for p in ("parachute", "a", "b", "aie")}
hauts |= {f"haricot-{p}": 0.255 for p in ("a", "b", "freine", "aie")}
hauts |= {f"mecano-{p}": 0.24 for p in ("a", "b", "attaque", "aie")}
lot("W5-ennemis", [4, 4, 4], hauts, 96, "pieds", mini=6)
poses = ("repos", "bat", "trappe", "pique", "furieux", "epave")
lot("W5-boss", [3, 3], {f"artichaut-{p}": 0.38 for p in poses}, 96, "centre", mini=6)
lot(
    "W5-proche",
    [5, 5],
    {"amplis-cors": 134, "tour-controle": 144, "manche-air": 128, "helice-mat": 132, "radar": 130}
    | {"avion-rouge": 62, "caisses-filet": 66, "vanne-air": 62, "chaine-tas": 60, "lampe-pont": 62},
    112,
)
lot(
    "W5-milieu",
    [5, 5],
    {"montgolfiere": 124, "nacelle": 78, "tour-acier": 116, "maison-ballon": 126, "roue-helice": 100}
    | {"nuage": 60, "grand-nuage": 60, "plate-forme": 72, "ballon-sonde": 90, "avions-papier": 60},
    112,
)
cadres(
    "W5-divers",
    {
        "tole-pendue": (12, 0, 214, 176, 126),
        "drone": (230, 122, 336, 168, 30),
        "barricade-ciel": (350, 56, 490, 172, 56),
        "grille-air": (500, 116, 586, 178, 30),
        "bombe-artichaut": (602, 102, 688, 170, 24),
        "cle": (32, 228, 166, 272, 14),
        "bouquet": (188, 206, 268, 294, 26),
        "avant-crochets": (284, 204, 402, 306, 126),
        "avant-helice": (414, 198, 520, 300, 116),
        "avant-poutres": (532, 206, 668, 300, 110),
    },
    80,
)
teinter(["amplis-cors"], 1.35, (10, 10, 12))
teinter(["avant-crochets", "avant-helice", "avant-poutres"], 0.6)
centrer("bombe-artichaut", "cle", "bouquet")
sprites["flotte-air"] = (bande("W5-loin", 0.36, 64), 0, 0)
teinter(["flotte-air"], 0.7, (58, 62, 78))
sprites["sol-ciel"] = (bande("W5-sol", 0.4, 64, bas=550, methode=Image.Quantize.MAXCOVERAGE), 0, 0)
ecrire_atlas("forteresse")
ecrire_ciel("W5-fond", "ciel-forteresse")
