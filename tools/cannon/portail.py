"""Prépare la carte de Popcorn Cannon pour la page des jeux, son icône et son cadeau du jour.

    python3 tools/cannon/portail.py <dossier des planches>

À lancer depuis la racine du dépôt. Les planches sont dans les fichiers du projet,
`popcorn-cannon/planches` (PD-menu.png et logo.png). Demande Pillow.
"""

import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

SORTIE = Path("apps/web/src/ui/images")
scene = Image.open(Path(sys.argv[1]) / "PD-menu.png").convert("RGB")
scene = scene.resize((1280, round(1280 * scene.height / scene.width)), Image.LANCZOS)
logo = Image.open("apps/cannon/src/images/pages/logo.webp").convert("RGBA")


def carte(nom, taille, droite, bas, large, haut, nuages):
    """`droite`, `bas` : où couper le dessin ; du ciel s'ajoute en haut jusqu'à la forme voulue.
    `nuages` : où recopier le nuage du dessin dans ce ciel."""
    ciel = round(droite * taille[1] / taille[0]) - bas
    # Le ciel continue de la couleur du bord, un peu plus profond en montant.
    bleu = scene.crop((0, 0, 700, 4)).resize((1, 1), Image.BOX).getpixel((0, 0))
    fond = Image.new("RGB", (droite, ciel + bas))
    d = ImageDraw.Draw(fond)
    for y in range(ciel + 60):
        t = max(0, 1 - y / ciel) * 0.22
        d.line((0, y, droite, y), fill=tuple(round(c * (1 - t)) for c in bleu))
    fondu = Image.new("L", (droite, bas), 255)
    d = ImageDraw.Draw(fondu)
    for y in range(24):
        d.line((0, y, droite, y), fill=round(255 * y / 24))
    fond.paste(scene.crop((0, 0, droite, bas)), (0, ciel), fondu)
    nuage = scene.crop((330, 0, 530, 100))
    masque = Image.new("L", nuage.size)
    ImageDraw.Draw(masque).rounded_rectangle((14, 12, 186, 88), 30, fill=255)
    masque = masque.filter(ImageFilter.GaussianBlur(8))
    for x, y in nuages:
        fond.paste(nuage, (x, y), masque)
    fond = fond.resize(taille, Image.LANCZOS)
    titre = logo.resize((large, round(large * logo.height / logo.width)), Image.LANCZOS)
    fond.paste(titre, ((taille[0] - large) // 2, haut), titre)
    fond.save(SORTIE / f"jeu-cannon-{nom}.webp", quality=86, method=6)


carte("carre", (534, 526), 1110, scene.height, 340, 50, ((-60, 150), (930, 60)))
carte("large", (686, 416), 1280, 620, 268, 12, ((180, 20), (980, 50)))

# L'icône ronde : Popcorn et sa casserole.
scene.crop((130, 215, 270, 355)).resize((84, 84), Image.LANCZOS).save(
    SORTIE / "jeu-cannon-icone.webp", quality=88
)

# Le cadeau du jour : une pile de pièces, en pixels.
pile = Image.new("RGBA", (30, 30))
d = ImageDraw.Draw(pile)
for x, y in ((3, 19), (13, 19), (8, 13), (8, 8)):
    d.ellipse((x, y, x + 13, y + 8), fill="#ffcf33", outline="#34201e")
    d.line((x + 4, y + 2, x + 8, y + 2), fill="#fff3b0")
    d.line((x + 3, y + 6, x + 10, y + 6), fill="#e09a1c")
pile.resize((120, 120), Image.NEAREST).save(SORTIE / "cadeau/cannon-pieces.webp", quality=90)

# L'icône des notifications, opaque.
scene.crop((120, 205, 280, 365)).convert("RGB").resize((192, 192), Image.LANCZOS).quantize(256).save(
    "apps/web/public/icones/jeu-cannon-192.png"
)
