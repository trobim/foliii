"""Prépare les mondes peints de la carte de Popcorn Tricycle.

    python3 tools/tricycle/carte.py <dossier des planches> .

Les planches sont dans les fichiers du projet, `popcorn-tricycle/planches` : T-M-<monde> (un monde),
T-J-<a>-<b> (le passage : le haut du monde a, en bas, se fond dans le bas du monde b), et les mêmes
avec leurs côtés peints pour les écrans larges, T-L-<monde> et T-LJ-<a>-<b>.
Demande numpy et Pillow.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image

SOURCE, RACINE = Path(sys.argv[1]), Path(sys.argv[2])
SORTIE = RACINE / "apps/tricycle/src/images/carte"
SORTIE.mkdir(parents=True, exist_ok=True)
MONDES = ["village", "port", "neige", "nuit", "fete"]


def paysages(tuile, passage, largeur, hauteur, suffixe, qualite):
    """Chaque monde prend la moitié des deux passages qui le touchent : aucun trait entre voisins."""

    def lire(nom):
        img = Image.open(SOURCE / f"{nom}.png").convert("RGB")
        return np.asarray(img.resize((largeur, hauteur), Image.LANCZOS)).astype(np.float32)

    milieu = hauteur // 2
    # De 1 au bord du paysage à 0 en son milieu : la part du passage.
    part = np.clip((0.436 - np.arange(milieu) / hauteur) / 0.131, 0, 1)
    part = (part * part * (3 - 2 * part))[:, None, None]
    for k, monde in enumerate(MONDES):
        a = lire(f"{tuile}-{monde}")
        vers = lire(f"{passage}-{monde}-{MONDES[(k + 1) % len(MONDES)]}")[milieu:]
        depuis = lire(f"{passage}-{MONDES[k - 1]}-{monde}")[:milieu]
        a[:milieu] = a[:milieu] * (1 - part) + vers * part
        a[milieu:] = a[milieu:] * (1 - part[::-1]) + depuis * part[::-1]
        image = Image.fromarray(a.round().astype(np.uint8))
        image.save(SORTIE / f"{monde}{suffixe}.webp", quality=qualite, method=6)


paysages("T-M", "T-J", 960, 1720, "", 78)
if (SOURCE / "T-LJ-fete-village.png").exists():
    paysages("T-L", "T-LJ", 2400, 1792, "-large", 74)
