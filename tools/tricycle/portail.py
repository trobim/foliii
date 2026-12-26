"""Prépare la carte de Popcorn Tricycle pour la page des jeux, son icône et son cadeau du jour.

    python3 tools/tricycle/portail.py <dossier des planches> .

Les planches sont dans les fichiers du projet, `popcorn-tricycle/planches` (T-C-carre, T-C-large).
Le logo est celui de l'écran de chargement (tools/tricycle/decouper.py). Demande Pillow.
"""

import sys
from pathlib import Path

from PIL import Image, ImageFilter

SOURCE, RACINE = Path(sys.argv[1]), Path(sys.argv[2])
SORTIE = RACINE / "apps/web/src/ui/images"
JEU = RACINE / "apps/tricycle/src/images"
logo = Image.open(JEU / "pages/logo.webp").convert("RGBA")


def scene(nom, taille, part, haut):
    """`part` : largeur du logo, `haut` : sa place, en parts de la largeur."""
    fond = Image.open(SOURCE / f"T-C-{nom}.png").convert("RGBA")
    l, h = fond.size
    voulu = round(l * taille[1] / taille[0])
    # Trop haut : on coupe le ciel ; trop large : surtout à droite, le bouton Jouer est au milieu.
    if voulu <= h:
        fond = fond.crop((0, h - voulu, l, h))
    else:
        large = round(h * taille[0] / taille[1])
        gauche = (l - large) // 6
        fond = fond.crop((gauche, 0, gauche + large, h))
    l = fond.width
    titre = logo.resize((round(l * part), round(l * part * logo.height / logo.width)))
    x, y = (l - titre.width) // 2, round(l * haut)
    ombre = Image.new("RGBA", fond.size)
    ombre.paste((74, 59, 44, 110), (x, y + l // 90), titre.getchannel("A"))
    fond.alpha_composite(ombre.filter(ImageFilter.GaussianBlur(l // 110)))
    fond.alpha_composite(titre, (x, y))
    fond.convert("RGB").resize(taille, Image.LANCZOS).save(
        SORTIE / f"jeu-tricycle-{nom}.webp", quality=84, method=6
    )


scene("carre", (534, 526), 0.7, 0.012)
scene("large", (686, 416), 0.5, 0.012)

# L'icône ronde : la tête de Popcorn.
carre = Image.open(SOURCE / "T-C-carre.png").convert("RGB")
carre.crop((725, 700, 1235, 1210)).resize((84, 84), Image.LANCZOS).save(
    SORTIE / "jeu-tricycle-icone.webp", quality=86
)
popcorn = Image.open(JEU / "popcorn-1.webp")
popcorn.save(SORTIE / "cadeau/tricycle-popcorn.webp", quality=88)
