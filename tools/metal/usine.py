"""Découpe les planches Gemini du monde 2, niveau 4, l'usine à soupe (même usage que decouper.py).

    python3 tools/metal/usine.py <dossier des planches> apps/metal/src/rendu/images

Sorties : usine.png, ciel-usine.png et ../usine.json.
"""

from PIL import Image

from planches import bande, cadres, centrer, ecrire_atlas, ecrire_ciel, lot, sprites, teinter

hauts = {f"chef-{p}": 0.24 for p in ("a", "b", "attaque", "aie")}
hauts |= {f"soldat-{p}": 0.235 for p in ("a", "b", "ferme", "aie")}
hauts |= {f"batteur-{p}": 0.24 for p in ("a", "b", "attaque", "aie")}
lot("W4-ennemis", [4, 4, 4], hauts, 96, "pieds", mini=6)
poses = ("repos", "leve", "frappe", "ouvert", "furieux", "epave")
lot("W4-boss", [3, 3], {f"mixeur-{p}": 0.35 for p in poses}, 96, "pieds", mini=6)
lot(
    "W4-proche",
    [5, 5],
    {"amplis-usine": 126, "cuve-cuivre": 134, "marmite": 92, "pupitre": 116, "globe": 112}
    | {"tas-conserves": 58, "epluchures": 52, "vanne": 56, "louche": 60, "manometre": 50},
    112,
)
lot(
    "W4-milieu",
    [5, 5],
    {"moulin-poivre": 140, "reservoir": 140, "tuyau-cuivre": 128, "rape": 134, "passerelle-usine": 136}
    | {"cuisiniere": 60, "engrenages": 74, "tonneau-robinet": 62, "bidon-acier": 58, "chariot-usine": 60},
    112,
)
cadres(
    "W4-divers",
    {
        "grille-pendue": (14, 0, 256, 172, 116),
        "chariot-plat": (284, 42, 412, 102, 34),
        "presse": (436, 20, 546, 162, 100),
        "barricade-usine": (262, 124, 440, 250, 56),
        "soupe": (22, 184, 108, 270, 26),
        "fouet": (134, 206, 248, 256, 16),
        "tapis": (456, 190, 690, 248, 26),
        "avant-engrenages": (0, 270, 160, 390, 116),
        "avant-fourchettes": (262, 274, 400, 390, 120),
        "avant-tuyaux": (530, 262, 660, 390, 128),
    },
    128,
)
teinter(["amplis-usine", "pupitre"], 1.35, (10, 10, 12))
teinter(["avant-engrenages", "avant-fourchettes", "avant-tuyaux"], 0.6)
centrer("soupe", "fouet")
sprites["machines"] = (bande("W4-loin", 0.38, 80), 0, 0)
teinter(["machines"], 0.66, (22, 38, 36))
sprites["sol-usine"] = (bande("W4-sol", 0.4, 64, bas=365, methode=Image.Quantize.MAXCOVERAGE), 0, 0)
ecrire_atlas("usine")
ecrire_ciel("W4-fond", "ciel-usine")
