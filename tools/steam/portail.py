"""Prépare la carte de Popcorn Steam pour la page des jeux, son icône et son cadeau du jour.

    python3 tools/steam/portail.py <dossier des rendus> .

Les rendus sont dans les fichiers du projet, `popcorn-steam/sources` (ST-C-carre et ST-C-large).
Demande Pillow.
"""

import sys
from pathlib import Path

from PIL import Image

SOURCE, RACINE = Path(sys.argv[1]), Path(sys.argv[2])
SORTIE = RACINE / "apps/web/src/ui/images"


def scene(nom, taille, haut):
    """`haut` : ce qu'on coupe en haut (négatif : le ciel ajouté, pour que « Nouveau ! » ne cache pas
    le titre), en pixels du rendu ; le bas suit la forme de la carte."""
    rendu = Image.open(SOURCE / f"ST-C-{nom}.png").convert("RGB")
    bas = haut + round(rendu.width * taille[1] / taille[0])
    assert bas <= rendu.height
    fond = Image.new("RGB", (rendu.width, bas - haut))
    if haut < 0:
        fond.paste(rendu.crop((0, 0, rendu.width, 1)).resize((rendu.width, -haut)), (0, 0))
    fond.paste(rendu, (0, -haut))
    fond.resize(taille, Image.LANCZOS).save(
        SORTIE / f"jeu-steam-{nom}.webp", quality=86, method=6
    )
    return rendu


carre = scene("carre", (534, 526), -110)
scene("large", (686, 416), -20)

# L'icône ronde : Popcorn et son chapeau.
carre.crop((390, 670, 930, 1210)).resize((84, 84), Image.LANCZOS).save(
    SORTIE / "jeu-steam-icone.webp", quality=88
)

# Le cadeau du jour : le rouage du jeu, centré comme les autres cadeaux.
rouage = Image.open(RACINE / "apps/steam/src/images/rouage.webp").convert("RGBA")
rouage.thumbnail((112, 112), Image.LANCZOS)
cadeau = Image.new("RGBA", (120, 120))
cadeau.paste(rouage, ((120 - rouage.width) // 2, (120 - rouage.height) // 2))
cadeau.save(SORTIE / "cadeau/steam-rouage.webp", quality=88)
