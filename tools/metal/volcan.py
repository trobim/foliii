"""Découpe les planches Gemini du niveau 5, le volcan (même usage que decouper.py).

    python3 tools/metal/volcan.py <dossier des planches> apps/metal/src/rendu/images

Sorties : volcan.png, ciel-volcan.png et ../volcan.json.
"""

import numpy as np
from PIL import Image

from planches import bande, ecrire_atlas, ecrire_ciel, lot, sprites


def sans_bas(img):
    # Des silhouettes en trop, recopiées de la planche modèle.
    img[556:] = 0
    img[505:, :260] = 0
    img[505:, 1335:] = 0


def sans_grain(img):
    # Le grain brûlant est dessiné par le jeu.
    img[80:155, 822:915] = 0


hauts = {f"epi-{p}": 0.25 for p in ("a", "b", "attaque", "aie")}
hauts |= {f"echalote-{p}": 0.21 for p in ("a", "b", "gonfle", "aie")}
hauts |= {f"navet-{p}": 0.25 for p in ("a", "leve", "frappe", "aie")}
lot("NS5-ennemis", [4, 4, 4], hauts, 96, "pieds", corriger=sans_grain, mini=6)
poses = ("repos", "leve", "crache", "accroupi", "furieux", "epave")
lot("NS5-boss", [3, 3], {f"roi-{p}": 0.345 for p in poses}, 96, "pieds", mini=6)
lot(
    "NS5-metal",
    [5, 5],
    {"amplis-volcan": 122, "grille-fer": 116, "projo-volcan": 134, "guitare-flamme": 126, "orgue": 130}
    | {"batterie-fer": 74, "enclume-fer": 58, "brasero": 72, "chaines": 40, "micros": 66},
    112,
    seuil=0,
)
lot(
    "NS5-roche",
    [5, 5],
    {"petit-volcan": 120, "colonnes": 112, "arbre-braise": 116, "cascade": 116, "statue": 104}
    | {"rocher-lave": 54, "mare": 44, "cristaux-lave": 62, "ronces": 62, "popcorn-tas": 62},
    112,
)
lot(
    "NS5-divers",
    [5, 5],
    {"dalle": 161, "radeau": 46, "barricade-amplis": 46, "meteore": 32, "bombe": 28}
    | {"geyser": 126, "avant-epines": 104, "avant-chaines": 120, "avant-roches": 112, "avant-amplis": 116},
    80,
    corriger=sans_bas,
)
del sprites["bombe"]
# Des bouts du dessin voisin.
sprites["roi-furieux"][0][100:, -14:] = 0
sprites["roi-epave"][0][:86, :14] = 0
sprites["projo-volcan"][0][90:, -8:] = 0
sprites["guitare-flamme"][0][:60, :8] = 0
# Des amplis et des grilles noirs se perdraient dans la nuit.
for nom in ("amplis-volcan", "grille-fer", "projo-volcan", "colonnes", "barricade-amplis", "micros", "enclume-fer", "statue"):
    image = sprites[nom][0]
    image[..., :3] = np.clip(image[..., :3] * 1.45 + (image[..., 3:] > 0) * 10, 0, 255)
# Tout devant : presque noir, comme au jardin.
for nom in ("avant-epines", "avant-chaines", "avant-roches", "avant-amplis"):
    sprites[nom][0][..., :3] = sprites[nom][0][..., :3] * 0.45
image, _, h = sprites["meteore"]
# Il tourne en vol, autour de sa pierre et non de ses flammes.
sprites["meteore"] = (image, round(image.shape[1] * 0.58, 1), round(h * 0.6))
scene = bande("NS5-scene", 0.4, 96, seuil=4)
scene[..., :3] = np.clip(scene[..., :3] * 1.35 + (scene[..., 3:] > 0) * [16, 9, 18], 0, 255)
sprites["scene"] = (scene, 0, 0)
# Plus bas, la planche a des os : le jeu n'en montre pas.
sprites["sol-volcan"] = (bande("NS5-sol", 0.4, 96, bas=528, methode=Image.Quantize.MAXCOVERAGE), 0, 0)
ecrire_atlas("volcan")
ecrire_ciel("NS5-fond", "ciel-volcan")
