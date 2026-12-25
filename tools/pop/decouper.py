"""Découpe les planches Gemini de Popcorn Pop et prépare toutes les images du jeu.

    python3 tools/pop/decouper.py <dossier des planches> .

Les planches sont dans les fichiers du projet, `popcorn-pop/planches` (POP-S1 à POP-S14, POP-M-*, POP-J-*,
POP-L-*, POP-LJ-*).
Demande numpy, Pillow et scipy.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

SOURCE, RACINE = Path(sys.argv[1]), Path(sys.argv[2])
IMAGES = RACINE / "apps/pop/src/images"
PORTAIL = RACINE / "apps/web/src/ui/images"
IMAGES.mkdir(parents=True, exist_ok=True)


def detourer(nom, reflets=False, seuil=190, largeur=90):
    """Enlève le fond magenta. Le champignon violet est proche du magenta : le seuil est haut, et
    on ne corrige la couleur que sur le bord, sauf avec `reflets` (un dessin sans violet). Un fond
    plus pâle demande un `seuil` plus bas."""
    a = np.asarray(Image.open(SOURCE / f"{nom}.png").convert("RGB")).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    magenta = np.minimum(r, b) - g
    alpha = np.clip((seuil - magenta) / largeur, 0, 1)
    bord = ndimage.binary_dilation(alpha < 0.5, iterations=4)
    trop = np.where(bord | reflets, np.clip(magenta - (6 if reflets else 20), 0, None), 0)
    # Le premier pixel du bord est toujours sali par le fond.
    alpha = np.minimum(alpha, ndimage.minimum_filter(alpha, 3))
    rgba = np.dstack([r - trop, g, b - trop, alpha * 255]).clip(0, 255).astype(np.uint8)
    return Image.fromarray(rgba, "RGBA")


def morceaux(img, rangs):
    """Un dessin par case de la planche ; les miettes rejoignent le gros morceau le plus proche."""
    alpha = np.asarray(img)[..., 3] > 100
    marques, n = ndimage.label(ndimage.binary_dilation(alpha, iterations=3))
    tailles = ndimage.sum(alpha, marques, range(1, n + 1))
    gros = np.argsort(-tailles)[: sum(rangs)] + 1
    boites = ndimage.find_objects(marques)
    centre = lambda k: ((boites[k - 1][0].start + boites[k - 1][0].stop) / 2,
                        (boites[k - 1][1].start + boites[k - 1][1].stop) / 2)
    dessins = {k: [k] for k in gros}
    for k in range(1, n + 1):
        if k in dessins or tailles[k - 1] < 40:
            continue
        y, x = centre(k)
        dessins[min(gros, key=lambda g: np.hypot(centre(g)[0] - y, centre(g)[1] - x))].append(k)
    ordre = sorted(gros, key=lambda k: centre(k)[0])
    sortie = []
    for nb in rangs:
        ligne, ordre = ordre[:nb], ordre[nb:]
        for k in sorted(ligne, key=lambda k: centre(k)[1]):
            seul = np.asarray(img).copy()
            seul[~np.isin(marques, dessins[k])] = 0
            seul = Image.fromarray(seul, "RGBA")
            sortie.append(seul.crop(seul.getbbox()))
    return sortie


def carre(img, cote, marge=0.03):
    """Centre le dessin dans un carré."""
    utile = round(cote * (1 - 2 * marge))
    e = utile / max(img.size)
    img = img.resize((round(img.width * e), round(img.height * e)), Image.LANCZOS)
    fond = Image.new("RGBA", (cote, cote))
    fond.paste(img, ((cote - img.width) // 2, (cote - img.height) // 2))
    return fond


def ecrire(img, nom, dossier=IMAGES, qualite=88):
    img.save(dossier / f"{nom}.webp", quality=qualite, method=6)


def planche(nom, noms, rangs, cote):
    dessins = morceaux(detourer(nom), rangs)
    for n, d in zip(noms, dessins, strict=True):
        ecrire(carre(d, cote), n)
    return dict(zip(noms, dessins))


aliments = planche(
    "POP-S1-aliments",
    ["carotte", "salade", "pissenlit", "poivron", "myrtille", "champignon"],
    [3, 3],
    176,
)
speciaux = planche(
    "POP-S2-speciaux", ["botte", "arc", "mais", "pot", "popcorn-grain", "graine"], [3, 3], 176
)
QUI = ["popcorn", "chocolat", "mimou", "poupi"]
cochons = planche("POP-S3-cochons", QUI + [f"{q}-saute" for q in QUI], [4, 4], 300)
planche(
    "POP-S13-volants",
    ["papillon-jaune", "flocon", "etincelle", "feuille", "etoile-filante", "papillon-bleu"],
    [3, 3],
    120,
)
obstacles = planche(
    "POP-S14-obstacles",
    ["pasteque", "tas", "liane", "erable", "coccinelle", "aigrette"],
    [3, 3],
    176,
)
# La liane : on ouvre le milieu, l'aliment pris dedans doit se reconnaître.
liane = np.asarray(carre(obstacles["liane"], 176)).copy()
loin = np.hypot(*(np.indices((176, 176)) - 87.5))
liane[..., 3] = (liane[..., 3] * np.clip((loin - 52) / 6, 0, 1)).astype(np.uint8)
ecrire(Image.fromarray(liane, "RGBA"), "liane")
banc_nuages, nuage = morceaux(detourer("POP-S12-nuages", True), [1, 1])
ecrire(banc_nuages.resize((900, round(900 * banc_nuages.height / banc_nuages.width)), Image.LANCZOS),
       "nuages")
ecrire(nuage.resize((260, round(260 * nuage.height / nuage.width)), Image.LANCZOS), "nuage")

# La carte : un paysage peint par monde. Le sentier suit le guide donné au rendu (carte.ts). Un
# passage (POP-J-a-b) montre le haut du monde a, en bas, qui se fond dans le bas du monde b : chaque
# paysage prend la moitié des deux passages qui le touchent, donc deux voisins se suivent sans couture.
MONDES = ["jardin", "ete", "automne", "neige", "volcan", "jungle", "espace"]
DOSSIER = IMAGES / "mondes"
DOSSIER.mkdir(exist_ok=True)


def paysages(tuile, passage, largeur, hauteur, suffixe, qualite):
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
        ecrire(Image.fromarray(a.astype(np.uint8)), monde + suffixe, DOSSIER, qualite)


paysages("POP-M", "POP-J", 768, 1376, "", 80)
# Les mêmes avec leurs côtés peints, pour les tablettes couchées et les ordinateurs : le sentier est
# au même endroit, au milieu, et le paysage est 2,39 fois plus large.
paysages("POP-L", "POP-LJ", 2400, 1792, "-large", 74)

# Le fond de cette planche est un rose pâle, avec des ombres.
rose = detourer("POP-S11-loto", seuil=48, largeur=22)
rose.paste((0, 0, 0, 0), (0, 0, 40, 40))  # Un coin gris laissé par le rendu.
for n, d in zip(
    ["grain-ferme", "grain-pop", "grain-or", "etoile", "pousse", "fleur-rose", "fleur-blanche",
     "cadeau", "marmite-pleine", "calendrier", "podium", "gouter"],
    morceaux(rose, [4, 4, 4]),
    strict=True,
):
    if n == "cadeau":
        # Le ruban est du même rose que le fond : on rebouche le trou.
        a = np.asarray(d).copy()
        a[..., 3] = np.where(ndimage.binary_fill_holes(a[..., 3] > 100), 255, a[..., 3])
        d = Image.fromarray(a, "RGBA")
    ecrire(carre(d, 200), n)


def entier(nom, reflets=False):
    img = detourer(nom, reflets)
    # Le fond laisse un voile presque invisible : il ne compte pas dans la taille.
    return img.crop(img.getchannel("A").point(lambda a: 255 * (a > 60)).getbbox())


ecrire(entier("POP-S4-cageot").resize((900, 1056), Image.LANCZOS), "cageot")
banc = entier("POP-S5-banc", True)
ecrire(banc.resize((900, round(900 * banc.height / banc.width)), Image.LANCZOS), "banc")
marmite = entier("POP-S10-marmite", True)
ecrire(marmite.resize((900, round(900 * marmite.height / marmite.width)), Image.LANCZOS), "marmite")
logo = entier("POP-S7-logo", True)
ecrire(logo.resize((760, round(760 * logo.height / logo.width)), Image.LANCZOS), "logo")
jardin = Image.open(SOURCE / "POP-S6-fond.png").convert("RGB")
ecrire(jardin, "jardin", qualite=80)


# --- Page des jeux : la scène de Popcorn Pop, montée avec les dessins du jeu ---------------------


def scene(l, h, nom, places, taille_logo, haut_logo):
    """`places` : (dessin, centre x, centre y, taille, angle), en parts de la largeur."""
    k = 2
    fond = jardin.resize((l * k, round(l * k * jardin.height / jardin.width)), Image.LANCZOS)
    fond = fond.crop((0, 0, l * k, h * k)).filter(ImageFilter.GaussianBlur(3))
    fond = fond.convert("RGBA")
    for d, x, y, t, angle in places:
        d = d.rotate(angle, Image.BICUBIC, expand=True)
        e = t * l * k / max(d.size)
        d = d.resize((round(d.width * e), round(d.height * e)), Image.LANCZOS)
        ombre = Image.new("RGBA", d.size, (74, 59, 44, 0))
        ombre.putalpha(d.getchannel("A").point(lambda a: a // 4).filter(ImageFilter.GaussianBlur(8)))
        ou = (round(x * l * k - d.width / 2), round(y * l * k - d.height / 2))
        fond.alpha_composite(ombre, (max(0, ou[0]), max(0, ou[1] + 10)))
        fond.alpha_composite(d, (max(0, ou[0]), max(0, ou[1])))
    grand = logo.resize(
        (round(taille_logo * l * k), round(taille_logo * l * k * logo.height / logo.width)),
        Image.LANCZOS,
    )
    fond.alpha_composite(grand, (l * k // 2 - grand.width // 2, round(haut_logo * l * k)))
    ecrire(fond.convert("RGB").resize((l, h), Image.LANCZOS), nom, PORTAIL, 84)


A, S, C = aliments, speciaux, cochons
grain = S["popcorn-grain"]
scene(
    686,
    416,
    "jeu-pop-large",
    [
        *[(grain, x, y, t, a) for x, y, t, a in [
            (0.13, 0.36, 0.1, 10), (0.27, 0.33, 0.08, 50), (0.72, 0.33, 0.08, 20),
            (0.87, 0.36, 0.1, 80), (0.3, 0.5, 0.09, 0), (0.7, 0.5, 0.09, 40)]],
        (A["carotte"], 0.09, 0.12, 0.12, 15), (A["myrtille"], 0.91, 0.11, 0.1, 0),
        (A["poivron"], 0.07, 0.5, 0.11, 20), (A["champignon"], 0.93, 0.5, 0.11, -15),
        (C["popcorn-saute"], 0.2, 0.42, 0.27, 6), (C["chocolat-saute"], 0.8, 0.42, 0.27, -6),
    ],
    0.5,
    0.015,
)
scene(
    534,
    526,
    "jeu-pop-carre",
    [
        *[(grain, x, y, t, a) for x, y, t, a in [
            (0.12, 0.55, 0.12, 10), (0.5, 0.58, 0.12, 50), (0.88, 0.55, 0.12, 20),
            (0.42, 0.74, 0.12, 80), (0.6, 0.74, 0.1, 0)]],
        (A["carotte"], 0.1, 0.13, 0.15, 15), (A["myrtille"], 0.9, 0.12, 0.12, 0),
        (A["poivron"], 0.08, 0.82, 0.14, 20), (A["champignon"], 0.92, 0.82, 0.14, -15),
        (C["popcorn-saute"], 0.28, 0.65, 0.38, 6), (C["chocolat-saute"], 0.72, 0.65, 0.38, -6),
    ],
    0.68,
    0.02,
)
