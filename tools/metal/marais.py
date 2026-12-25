"""Découpe les planches Gemini du monde 2, niveau 3, le marais hanté (même usage que decouper.py).

    python3 tools/metal/marais.py <dossier des planches> apps/metal/src/rendu/images

Sorties : marais.png, ciel-marais.png et ../marais.json.
"""

from PIL import Image

from planches import bande, cadres, centrer, ecrire_atlas, ecrire_ciel, lot, nettoyer, sprites, teinter


def separer(img):
    """La lueur de la lanterne touche le champignon géant."""
    img[:470, 1176:1184, 3] = 0


hauts = {f"zombie-{p}": 0.24 for p in ("a", "b", "sort", "aie")}
hauts |= {f"vampire-{p}": 0.24 for p in ("a", "b", "attaque", "aie")}
hauts |= {f"follet-{p}": 0.24 for p in ("a", "b", "attaque", "aie")}
lot("W3-ennemis", [4, 4, 4], hauts, 112, "pieds", mini=6)
poses = ("repos", "aspire", "hurle", "boule", "furieux", "epave")
lot("W3-boss", [3, 3], {f"fantome-{p}": 0.32 for p in poses}, 96, "centre", mini=6)
lot(
    "W3-proche",
    [5, 5],
    {"amplis-mousse": 126, "hutte": 128, "arbre-visage": 136, "champi-bleu": 120, "lanterne-verte": 112}
    | {"chaudron": 66, "champis-violets": 56, "souche-mousse": 60, "citrouilles-pile": 56, "pierre-ronces": 60},
    128,
    corriger=separer,
    limite=105,
)
lot(
    "W3-milieu",
    [5, 5],
    {"pilotis": 134, "arbre-penche": 150, "grille": 112, "roseaux": 104, "arche-lierre": 128}
    | {"vieille-barque": 58, "buisson-ronces": 52, "bougie": 56, "fougeres": 64, "racines-champi": 72},
    112,
)
cadres(
    "W3-divers",
    {
        "tronc-pendu": (20, 0, 258, 164, 118),
        "radeau-mousse": (280, 52, 418, 124, 40),
        "barricade-marais": (438, 34, 682, 138, 50),
        "gousse": (42, 192, 126, 246, 18),
        "flammeche": (174, 172, 220, 246, 26),
        "rebond-champi": (436, 164, 562, 248, 44),
        "rebond-ecrase": (564, 204, 684, 248, 26),
        "avant-roseaux": (180, 262, 292, 390, 140),
        "avant-racines": (292, 266, 474, 390, 116),
        "avant-barriere": (474, 262, 698, 390, 110),
    },
    96,
)
teinter(["avant-roseaux", "avant-racines", "avant-barriere"], 0.6)
# La lueur de la lanterne, collée au chapeau.
sprites["champi-bleu"][0][36:64, 66:] = 0
nettoyer("arbre-penche", "grille", "champi-bleu", "arbre-visage", "hutte", "gousse")
centrer("gousse", "flammeche")
sprites["foret-morte"] = (bande("W3-loin", 0.36, 64), 0, 0)
teinter(["foret-morte"], 0.7, (12, 34, 52))
sprites["sol-marais"] = (bande("W3-sol", 0.4, 64, bas=545, methode=Image.Quantize.MAXCOVERAGE), 0, 0)
ecrire_atlas("marais")
ecrire_ciel("W3-fond", "ciel-marais")
