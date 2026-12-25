"""Découpe les planches Gemini du monde 2, niveau 1, le train (même usage que decouper.py).

    python3 tools/metal/train.py <dossier des planches> apps/metal/src/rendu/images

Sorties : train.png, ciel-train.png et ../train.json.
"""

import numpy as np
from PIL import Image

from planches import bande, ecrire_atlas, ecrire_ciel, lot, sprites

hauts = {f"bandit-{p}": 0.235 for p in ("a", "b", "attaque", "aie")}
hauts |= {f"draisine-{p}": 0.23 for p in ("a", "b", "freine", "aie")}
hauts |= {f"chauffeur-{p}": 0.25 for p in ("a", "b", "attaque", "aie")}
lot("NS6-ennemis", [4, 4, 4], hauts, 96, "pieds", mini=6)
# Les deux dernières poses de la planche sont ratées (une citrouille) : elles viennent de NS6-boss2.
poses = ("repos", "siffle", "crache", "recule", "ratee-1", "ratee-2")
lot("NS6-boss", [3, 3], {f"loco-{p}": 0.34 for p in poses}, 96, "pieds", mini=6)
lot("NS6-boss2", [2], {"loco-furieux": 0.196, "loco-epave": 0.196}, 96, "pieds", mini=6)
del sprites["loco-ratee-1"], sprites["loco-ratee-2"]
lot(
    "NS6-wagons",
    [5, 5],
    {"mur-amplis": 126, "citerne": 130, "grue": 128, "ballots": 108, "cabine": 104}
    | {"tas-charbon": 46, "ventilateur-toit": 50, "lanterne": 56, "trappe": 42, "baches": 42},
    112,
)
lot(
    "NS6-voie",
    [5, 5],
    {"telegraphe": 150, "signal": 128, "saguaro": 108, "grue-eau": 128, "gare": 126}
    | {"roche-rouge": 54, "cactus-rond": 46, "roue-cassee": 46, "traverses": 34, "boule-paille": 30},
    112,
)
lot(
    "NS6-divers",
    [5, 5],
    {"caisse-pendue": 0.37, "plateau": 0.25, "poutre": 0.265, "barricade-train": 46, "charbon": 18}
    | {"roue": 40, "attelage": 0.36, "avant-cactus": 112, "avant-poteau-fil": 120, "avant-mesas": 104},
    80,
)
for nom in ("mur-amplis", "barricade-train", "tas-charbon"):
    image = sprites[nom][0]
    image[..., :3] = np.clip(image[..., :3] * 1.4 + (image[..., 3:] > 0) * 10, 0, 255)
for nom in ("avant-cactus", "avant-poteau-fil", "avant-mesas"):
    sprites[nom][0][..., :3] = sprites[nom][0][..., :3] * 0.45
for nom in ("charbon", "poutre", "roue"):
    image, x, h = sprites[nom]
    sprites[nom] = (image, x, round(h / 2))
canyon = bande("NS6-canyon", 0.4, 96)
# La poussière du désert : moins de rouge vif derrière l'action.
canyon[..., :3] = canyon[..., :3] * 0.66 + (canyon[..., 3:] > 0) * [50, 32, 38]
sprites["canyon"] = (canyon, 0, 0)
sprites["sol-train"] = (bande("NS6-sol", 0.4, 64, bas=360, methode=Image.Quantize.MAXCOVERAGE), 0, 0)
ecrire_atlas("train")
ecrire_ciel("NS6-fond", "ciel-train")
