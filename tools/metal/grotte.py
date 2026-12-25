"""Découpe les planches Gemini du niveau 3, la grotte (même usage que decouper.py).

    python3 tools/metal/grotte.py <dossier des planches> apps/metal/src/rendu/images

Sorties : grotte.png, ciel-grotte.png et ../grotte.json.
"""

import numpy as np
from PIL import Image

from planches import bande, detourer, ecrire_atlas, ecrire_ciel, lot, palette, reduire, sprites

POSES = ("a", "b", "attaque", "aie")


def sans_bas(img):
    # Des silhouettes en trop, recopiées de la planche modèle.
    img[556:] = 0
    img[500:, 1355:] = 0
    img[500:, :70] = 0


hauts = {f"radis-{p}": 0.21 for p in ("b", "a", "c", "attaque")}
hauts |= {f"ail-{p}": 0.17 for p in ("dort", "a", "b", "aie")}
hauts |= {f"chourave-{p}": 0.18 for p in ("a", "boule", "boule2", "aie")}
lot("NS3-ennemis", [4, 4, 4], hauts, 96, "pieds", mini=14, seuil=60)
lot("NS3-boss", [2, 2], {f"baron-{p}": 0.32 for p in ("repos", "leve", "abime", "epave")}, 64, mini=60)
lot(
    "NS3-nature",
    [5, 5],
    {"geants": 138, "cristaux": 122, "stalagmite": 128, "arche-racine": 124, "fougere-lampe": 112}
    | {"petits-champis": 56, "tas-cristaux": 50, "fossile": 66, "patates-germees": 58, "carotte-mine": 40},
    96,
)
lot(
    "NS3-mine",
    [5, 5],
    {"portique": 122, "poteau-lampes": 118, "treuil": 116, "amplis-racines": 110, "echafaudage": 122}
    | {"wagon-cristaux": 60, "tonneaux-mine": 50, "outils": 56, "enclume": 58, "wagon-casse": 50},
    96,
    seuil=60,
)
lot(
    "NS3-divers",
    [4, 5],
    {"echafaud": 60, "wagonnet": 44, "eboulis": 38, "pioche": 24, "stalactite": 66}
    | {None: 130, "avant-roche": 130, "avant-champis": 124, "avant-cloture": 110},
    64,
    corriger=sans_bas,
)
# La lanterne du poteau voisin déborde sur le treuil ; les amplis se perdraient dans le noir.
sprites["treuil"][0][:62, :24] = 0
amplis = sprites["amplis-racines"][0]
amplis[..., :3] = np.clip(amplis[..., :3] * 1.5 + (amplis[..., 3:] > 0) * 8, 0, 255)
# Tout devant : presque noir, comme au jardin.
for nom in ("avant-roche", "avant-champis", "avant-cloture"):
    sprites[nom][0][..., :3] = sprites[nom][0][..., :3] * 0.45
# Ce qui tourne en vol ou en roulant est ancré en son milieu.
for nom in ("pioche", "chourave-boule", "chourave-boule2"):
    image, _, h = sprites[nom]
    sprites[nom] = (image, round(image.shape[1] / 2, 1), round(h / 2))
sprites["racines"] = (bande("NS3-racines", 0.4, 128, seuil=4, methode=Image.Quantize.MAXCOVERAGE), 0, 0)
sol = detourer("NS3-sol")
for x in (268, 958):
    # Pas de crâne, même d'oiseau, sous les pattes des héros.
    sol[508:568, x : x + 84] = (27, 23, 31, 255)
haut = int(np.nonzero(sol[..., 3].max(1) > 128)[0][0])
sprites["sol-grotte"] = (palette([reduire(sol, (0, haut, 1376, 600), 0.4)], 96, Image.Quantize.MAXCOVERAGE)[0], 0, 0)
ecrire_atlas("grotte")
ecrire_ciel("NS3-fond", "ciel-grotte")
