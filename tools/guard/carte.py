"""Assemble les paysages de la carte de Popcorn Guard.

    python3 tools/guard/carte.py <dossier des planches> .

Planches : PG-M-<monde> (un paysage, le chemin suit toujours le même guide) et PG-J-<a>-<b> (la moitié
droite du premier et la gauche du second, le milieu repeint). Demande numpy et Pillow.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image

SOURCE, RACINE = Path(sys.argv[1]), Path(sys.argv[2])
SORTIE = RACINE / "apps/guard/src/images/mondes"
SORTIE.mkdir(parents=True, exist_ok=True)
MONDES = ["jardin", "foret", "minuit", "neige", "volcan", "espace"]
L, H = 2112, 896
# Part de la largeur, de chaque côté d'une couture, où le mélange remplace le paysage.
PLEIN, FONDU = 0.2, 0.1


def lire(nom):
    img = Image.open(SOURCE / f"{nom}.png").convert("RGB")
    return np.asarray(img.resize((L, H), Image.LANCZOS)).astype(np.float32)


def ecrire(a, nom):
    Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(
        SORTIE / f"{nom}.webp", quality=80, method=6
    )


paysages = {m: lire(f"PG-M-{m}") for m in MONDES}
coutures = [lire(f"PG-J-{a}-{b}") for a, b in zip(MONDES, MONDES[1:] + MONDES[:1])]
x = np.arange(L) / L


def bord(plein, fondu):
    """1 au bord gauche, 0 vers le milieu."""
    return np.clip((plein + fondu - x) / fondu, 0, 1)[None, :, None]


droite = bord(PLEIN, FONDU)[:, ::-1]
for i, m in enumerate(MONDES):
    a = paysages[m]
    # La fin de ce monde est la première moitié de la couture suivante, et inversement.
    a = a * (1 - droite) + np.roll(coutures[i], L // 2, axis=1) * droite
    if i == 0:
        ecrire(a, "depart")
    # Une barrière traverse l'entrée de la neige : on la garde entière.
    gauche = bord(0.43, 0.05) if m == "neige" else bord(PLEIN, FONDU)
    a = a * (1 - gauche) + np.roll(coutures[i - 1], -(L // 2), axis=1) * gauche
    ecrire(a, m)
