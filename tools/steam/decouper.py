"""Découpe les planches Gemini de Popcorn Steam et prépare toutes les images du jeu.

    python3 tools/steam/decouper.py <dossier des planches> .

Les planches sont dans les fichiers du projet, `popcorn-steam/planches` (ST-*).
Demande numpy, Pillow et scipy.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

SOURCE, RACINE = Path(sys.argv[1]), Path(sys.argv[2])
IMAGES = RACINE / "apps/steam/src/images"
for dossier in ["pages", "terrains"]:
    (IMAGES / dossier).mkdir(parents=True, exist_ok=True)


def detourer(nom, seuil=150, largeur=90, partout=False):
    """Enlève le fond magenta, et le rose qu'il laisse sur le bord des dessins.

    `partout` : le rose s'enlève aussi à l'intérieur, pour ce qui n'a rien de rose (le verre)."""
    a = np.asarray(Image.open(SOURCE / f"{nom}.png").convert("RGB")).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    magenta = np.minimum(r, b) - g
    alpha = np.clip((seuil - magenta) / largeur, 0, 1)
    bord = partout | ndimage.binary_dilation(alpha < 0.5, iterations=6)
    trop = np.where(bord, np.clip(magenta - 8, 0, None), 0)
    alpha = np.minimum(alpha, ndimage.minimum_filter(alpha, 3))
    return Image.fromarray(
        np.dstack([r - trop, g, b - trop, alpha * 255]).clip(0, 255).astype(np.uint8), "RGBA"
    )


def morceaux(img, rangs):
    """Un dessin par case de la planche ; les miettes rejoignent le gros morceau le plus proche."""
    alpha = np.asarray(img)[..., 3] > 100
    marques, n = ndimage.label(ndimage.binary_dilation(alpha, iterations=3))
    tailles = ndimage.sum(alpha, marques, range(1, n + 1))
    gros = np.argsort(-tailles)[: sum(rangs)] + 1
    boites = ndimage.find_objects(marques)

    def centre(k):
        y, x = boites[k - 1]
        return (y.start + y.stop) / 2, (x.start + x.stop) / 2

    dessins = {k: [k] for k in gros}
    for k in range(1, n + 1):
        if k in dessins or tailles[k - 1] < 40:
            continue
        y, x = centre(k)
        dessins[min(gros, key=lambda g: np.hypot(centre(g)[0] - y, centre(g)[1] - x))].append(k)
    # Rangés par le bas : les dessins d'une même ligne sont posés sur le même sol.
    ordre = sorted(gros, key=lambda k: boites[k - 1][0].stop)
    sortie = []
    for nb in rangs:
        ligne, ordre = ordre[:nb], ordre[nb:]
        for k in sorted(ligne, key=lambda k: centre(k)[1]):
            seul = np.asarray(img).copy()
            seul[~np.isin(marques, dessins[k])] = 0
            seul = Image.fromarray(seul, "RGBA")
            sortie.append(seul.crop(seul.getbbox()))
    return sortie


def ecrire(img, nom, hauteur, qualite=88):
    e = hauteur / img.height
    img.resize((round(img.width * e), round(hauteur)), Image.LANCZOS).save(
        IMAGES / f"{nom}.webp", quality=qualite, method=6
    )


def page(source, nom, taille, qualite=82):
    Image.open(SOURCE / f"{source}.png").convert("RGB").resize(taille, Image.LANCZOS).save(
        IMAGES / f"pages/{nom}.webp", quality=qualite, method=6
    )


# Popcorn : trois côtés, deux pas. Le même cadre partout, posé sur les pieds : il ne tremble pas.
POSES = ["face-1", "cote-1", "dos-1", "face-2", "cote-2", "dos-2"]
poses = morceaux(detourer("ST-popcorn", partout=True), [3, 3])
large, haut = max(p.width for p in poses), max(p.height for p in poses)
for nom, pose in zip(POSES, poses, strict=True):
    cadre = Image.new("RGBA", (large, haut))
    cadre.alpha_composite(pose, (0, haut - pose.height))
    ecrire(cadre, f"popcorn-{nom}", 330)

for nom, h, dessin in zip(
    ["tomate", "petit-pois", "carotte", "oignon", "aubergine", "patate"],
    [210, 150, 290, 280, 320, 270],
    morceaux(detourer("ST-zombies"), [3, 3]),
    strict=True,
):
    ecrire(dessin, nom, h)
ecrire(morceaux(detourer("ST-boss"), [1])[0], "citrouille", 620)
for nom, h, dessin in zip(
    ["radis", "chou", "bruxelles"],
    [270, 330, 150],
    morceaux(detourer("ST2-zombies"), [3]),
    strict=True,
):
    ecrire(dessin, nom, h)

# Les machines : trois tailles chacune. La tour a sa propre planche, avec Chocolat à chaque taille.
machines = morceaux(detourer("ST-machines"), [4, 4, 4])
for rang in range(3):
    for genre, dessin in zip(["tour", "theiere", "eclair", "atelier"], machines[rang * 4 :]):
        if genre != "tour":
            ecrire(dessin, f"{genre}-{rang + 1}", dessin.height * 0.7)

for rang, dessin in enumerate(morceaux(detourer("ST-tours"), [3])):
    ecrire(dessin, f"tour-{rang + 1}", 330 + rang * 110)

# La planche a une colonne de trop : son dernier ventilo est le plus grand.
machines = morceaux(detourer("ST2-machines"), [4, 4, 4])
machines[10] = machines[11]
for rang in range(3):
    for genre, dessin in zip(["catapulte", "caramel", "ventilo"], machines[rang * 4 :]):
        ecrire(dessin, f"{genre}-{rang + 1}", 270 + rang * 100)

# Les bonus : six cases égales.
planche = detourer("ST2-bonus", partout=True)
for i, nom in enumerate(["trois", "gros", "botte", "aimant", "dome", "gel"]):
    (l, h), (x, y) = (planche.width // 3, planche.height // 2), (i % 3, i // 3)
    dessin = planche.crop((x * l, y * h, (x + 1) * l, (y + 1) * h))
    ecrire(dessin.crop(dessin.getbbox()), f"bonus-{nom}", 220)

OBJETS = "rouage rouage-penche cle mais-1 mais-2 mais-3 soupe-orange soupe-verte prix prix-vide"
for nom, dessin in zip(
    OBJETS.split() + ["", ""], morceaux(detourer("ST-objets"), [4, 4, 4]), strict=True
):
    if nom:
        ecrire(dessin, nom, 200 if nom.startswith("prix") else 120)

# Le verre du dôme : là où le fond se voyait au travers, un voile bleu pâle.
usine = np.asarray(morceaux(detourer("ST-usine", partout=True), [1])[0]).astype(np.float32)
plein = ndimage.binary_fill_holes(usine[..., 3] > 100)
part = usine[..., 3:] / 255
verre = np.float32([190, 226, 232])
usine[..., :3] = np.where(plein[..., None], usine[..., :3] * part + verre * (1 - part), usine[..., :3])
usine[..., 3] = np.where(plein, np.maximum(usine[..., 3], 120), usine[..., 3])
ecrire(Image.fromarray(usine.astype(np.uint8), "RGBA"), "usine", 620)

# Le ciel est peint avec la même voie que le village : on le retourne (regles/terrains.ts).
for monde in ["village", "ciel", "serre"]:
    fond = Image.open(SOURCE / f"ST-{monde}.png").convert("RGB")
    if monde == "ciel":
        fond = fond.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    fond.save(IMAGES / f"terrains/{monde}.webp", quality=84, method=6)
    for dessin in ["boucle", "deux"]:
        Image.open(SOURCE / f"ST3-{monde}-{dessin}.png").convert("RGB").save(
            IMAGES / f"terrains/{monde}-{dessin}.webp", quality=82, method=6
        )
fete = detourer("ST-fin", partout=True)
fete = fete.crop(fete.getbbox())
fete.resize((720, round(720 * fete.height / fete.width)), Image.LANCZOS).save(
    IMAGES / "fete.webp", quality=86, method=6
)
page("ST-accueil", "accueil", (1080, 1935))
page("ST-accueil-large", "accueil-large", (1920, 1072))
