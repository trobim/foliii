"""Prépare la carte de Popcorn Machine pour la page des jeux, son icône et son cadeau du jour.

    python3 tools/machine/portail.py <dossier des rendus> .

Les rendus sont dans les fichiers du projet, `popcorn-machine/sources/rendus` (PMO-large-3 : la
scène choisie par Fabio, sans couture à droite et à gauche). Demande Pillow.
"""

import sys
from pathlib import Path

from PIL import Image, ImageOps

SOURCE, RACINE = Path(sys.argv[1]), Path(sys.argv[2])
SORTIE = RACINE / "apps/web/src/ui/images"
rendu = Image.open(SOURCE / "PMO-large-3.png").convert("RGB")
L, H = rendu.size


def scene(nom, taille, bords, haut):
    """`bords` : ce qu'on ajoute (ou coupe) de chaque côté, `haut` : ce qu'on coupe (ou ajoute) en haut, en parts
    de la largeur. Le bas se complète d'herbe : le bouton Jouer s'y pose sans cacher la marmite."""
    cote, haut = round(L * bords), round(L * haut)
    large = L + 2 * cote
    fond = Image.new("RGB", (large, round(large * taille[1] / taille[0])))
    fond.paste(rendu, (cote, -haut))
    if cote > 0:
        fond.paste(ImageOps.mirror(rendu.crop((0, 0, cote, H))), (0, -haut))
        fond.paste(ImageOps.mirror(rendu.crop((L - cote, 0, L, H))), (cote + L, -haut))
    if haut < 0:
        fond.paste(fond.crop((0, -haut + 2, large, -haut + 3)).resize((large, 2 - haut)), (0, 0))
    bas = H - haut
    herbe = fond.crop((0, bas - 4, large, bas - 3)).resize((large, fond.height - bas + 3))
    fond.paste(herbe, (0, bas - 3))
    fond.resize(taille, Image.LANCZOS).save(
        SORTIE / f"jeu-machine-{nom}.webp", quality=86, method=6
    )


scene("carre", (534, 526), -0.085, -0.03)
scene("large", (686, 416), 0.09, -0.012)

# L'icône ronde : la marmite pleine.
rendu.crop((1010, 980, 1550, 1520)).resize((84, 84), Image.LANCZOS).save(
    SORTIE / "jeu-machine-icone.webp", quality=88
)
