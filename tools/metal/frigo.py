"""Découpe les planches Gemini du niveau 4, le supermarché gelé (même usage que decouper.py).

    python3 tools/metal/frigo.py <dossier des planches> apps/metal/src/rendu/images

Sorties : frigo.png, ciel-frigo.png et ../frigo.json.
"""

import numpy as np
from PIL import Image

from planches import bande, ecrire_atlas, ecrire_ciel, lot, sprites


def sans_bas(img):
    # Des silhouettes en trop, recopiées de la planche modèle.
    img[556:] = 0
    img[490:, :70] = 0
    img[490:, 1355:] = 0


def sans_reflet(img):
    # Au-dessus de la poutre, les vitres ont gardé un reflet du fond.
    img[:98] = 0


def sans_boule(img):
    # La boule de neige est dessinée par le jeu.
    img[125:180, 848:895] = 0


hauts = {f"poireau-{p}": 0.225 for p in ("a", "b", "attaque", "aie")}
hauts |= {f"celeri-{p}": 0.205 for p in ("a", "b", "attaque", "aie")}
hauts |= {f"glacon-{p}": 0.2 for p in ("a", "b", "libre", "aie")}
lot("NS4-ennemis", [4, 4, 4], hauts, 96, "pieds", corriger=sans_boule, mini=6)
lot("NS4-boss", [2, 2], {f"frigo-{p}": 0.345 for p in ("repos", "ouvert", "accroupi", "epave")}, 64, "pieds", mini=60)
lot(
    "NS4-magasin",
    [5, 5],
    {"rayon": 122, "armoire-froide": 124, "neon-poisson": 122, "neon-carotte": 120, "conserves": 130}
    | {"caisse-magasin": 62, "chariot-renverse": 58, "bac-glaces": 56, "cageots": 62, "balance": 66},
    112,
    seuil=60,
)
lot(
    "NS4-glace",
    [5, 5],
    {"cristaux-glace": 126, "amplis-neige": 116, "bonhomme": 116, "ventilo": 92, "cornet": 118}
    | {"guitare-neige": 66, "blocs-glace": 62, "bidon-feu": 66, "boules": 46, "batterie": 62},
    96,
    seuil=60,
)
lot(
    "NS4-divers",
    [5, 5],
    {"etagere-glace": 62, "chariot": 46, "congeres": 40, "cube": 20, "boule-neige": 13}
    | {"glacon-pendu": 66, "avant-chariot": 120, "avant-glace": 122, "avant-etagere": 116, "avant-cartons": 100},
    64,
    corriger=sans_bas,
)
# Un bout du néon voisin colle à la pyramide.
sprites["conserves"][0][:, :6] = 0
# Les amplis se perdraient dans le noir.
amplis = sprites["amplis-neige"][0]
amplis[..., :3] = np.clip(amplis[..., :3] * 1.4 + (amplis[..., 3:] > 0) * 8, 0, 255)
# Tout devant : presque noir, comme au jardin.
for nom in ("avant-chariot", "avant-glace", "avant-etagere", "avant-cartons"):
    sprites[nom][0][..., :3] = sprites[nom][0][..., :3] * 0.4
# Ce qui tourne en vol ou en roulant est ancré en son milieu.
for nom in ("cube", "boule-neige"):
    image, _, h = sprites[nom]
    sprites[nom] = (image, round(image.shape[1] / 2, 1), round(h / 2))
rayons = bande("NS4-rayons", 0.4, 96, seuil=4, corriger=sans_reflet)
sprites["rayons"] = (rayons, 0, 0)
sol = bande("NS4-sol", 0.4, 96, bas=580, methode=Image.Quantize.MAXCOVERAGE)
# La neige éblouit : on la garde sous les héros, pas à leur place.
sol[..., :3] = sol[..., :3] * 0.8
sprites["sol-frigo"] = (sol, 0, 0)
ecrire_atlas("frigo")
ecrire_ciel("NS4-fond", "ciel-frigo")
