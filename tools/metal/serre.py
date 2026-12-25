"""Découpe les planches Gemini du niveau 2, la serre (même usage que decouper.py).

    python3 tools/metal/serre.py <dossier des planches> apps/metal/src/rendu/images

Sorties : serre.png, ciel-serre.png et ../serre.json.
"""

import numpy as np

from planches import bande, ecrire_atlas, ecrire_ciel, lot, sprites

POSES = ("a", "b", "attaque", "aie")


def ampli_sans_marque(img):
    # Une plaque unie à la place du gribouillis de marque.
    img[112:130, 990:1042] = (56, 47, 60, 255)


hauts = {}
for nom, h in (("piment", (46, 46, 44, 46)), ("aubergine", (62, 62, 58, 56)), ("oignon", (50, 54, 50, 48))):
    hauts |= {f"{nom}-{p}": v for p, v in zip(POSES, h)}
lot("NS2-ennemis", [4, 4, 4], hauts, 96, "pieds", mini=14, seuil=60)
lot(
    "NS2-boss",
    [2, 2],
    {"brocolosse-repos": 138, "brocolosse-leve": 138, "brocolosse-frappe": 134, "brocolosse-lance": 138},
    64,
    "pieds",
)
lot(
    "NS2-plantes",
    [5, 5],
    {"carnivore": 122, "palmier-feu": 136, "cactus": 118, "monstera": 112, "nepenthes": 124}
    | {"pots-fougeres": 54, "souche": 42, "bac-salades": 48, "boule-epines": 56, "fruits": 60},
    96,
)
lot(
    "NS2-metal",
    [5, 5],
    {"chaudiere": 128, "lampadaire-lierre": 118, "etagere": 104, "amplis-lierre": 108, "ventilateur": 108}
    | {"etabli": 58, "bidons": 54, "verre-casse": 58, "arrosoir": 54, "fontaine": 74},
    96,
    corriger=ampli_sans_marque,
)
lot(
    "NS2-divers",
    [3, 4],
    {"passerelle": 81, "pots": 36, "fleuron": 32}
    | {"avant-fougere": 130, "avant-grille": 130, "avant-carnivore": 170} | {None: 150},
    64,
)
# Tout devant : presque noir, comme au jardin.
plante = sprites["avant-carnivore"][0]
plante[..., :3] = plante[..., :3] * 0.3
# On doit voir d'un coup d'œil où l'on peut sauter.
passerelle = sprites["passerelle"][0]
passerelle[..., :3] = np.clip(passerelle[..., :3] * 1.55 + (passerelle[..., 3:] > 0) * 10, 0, 255)
# Le fleuron tourne en vol : ancré en son milieu.
image, x, h = sprites["fleuron"]
sprites["fleuron"] = (image, x, round(h / 2))
sprites["arches"] = (bande("NS2-arches", 0.36, 64, seuil=4), 0, 0)
sprites["sol-serre"] = (bande("NS2-sol", 0.4, 48, bas=600), 0, 0)
ecrire_atlas("serre")
ecrire_ciel("NS2-fond", "ciel-serre")
