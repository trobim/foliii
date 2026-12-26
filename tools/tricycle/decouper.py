"""Découpe les planches Gemini de Popcorn Tricycle et prépare toutes les images du jeu.

    python3 tools/tricycle/decouper.py <dossier des planches> .

Les planches sont dans les fichiers du projet, `popcorn-tricycle/planches` (T-S*, T-F*).
Demande numpy, Pillow, scipy et opencv-python-headless.
"""

import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps
from scipy import ndimage

SOURCE, RACINE = Path(sys.argv[1]), Path(sys.argv[2])
IMAGES = RACINE / "apps/tricycle/src/images"
(IMAGES / "pages").mkdir(parents=True, exist_ok=True)


def detourer(nom, seuil=170, largeur=90):
    """Enlève le fond magenta, et le rose qu'il laisse sur le bord des dessins."""
    a = np.asarray(Image.open(SOURCE / f"{nom}.png").convert("RGB")).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    magenta = np.minimum(r, b) - g
    alpha = np.clip((seuil - magenta) / largeur, 0, 1)
    bord = ndimage.binary_dilation(alpha < 0.5, iterations=5)
    trop = np.where(bord, np.clip(magenta - 12, 0, None), 0)
    # Le premier pixel du bord est toujours sali par le fond.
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


def ecrire(img, nom, cote, qualite=88):
    """`cote` : la plus grande dimension, en pixels."""
    e = cote / max(img.size)
    img = img.resize((round(img.width * e), round(img.height * e)), Image.LANCZOS)
    img.save(IMAGES / f"{nom}.webp", quality=qualite, method=6)


def planche(source, noms, rangs, cote):
    """Un nom vide : un dessin dont on ne se sert pas."""
    for nom, dessin in zip(noms, morceaux(detourer(source), rangs), strict=True):
        if nom:
            ecrire(dessin, nom, cote)


def carreau(source, nom, cote, fondu=0.14, creme=0.0):
    """Une matière qui se répète sans couture : les bords se fondent dans le côté d'en face.

    `creme` : part de crème mêlée à la couleur, pour que le popcorn se voie dessus."""
    a = np.asarray(Image.open(SOURCE / f"{source}.png").convert("RGB")).astype(np.float32)
    # Une lumière égale partout, sinon le motif se voit en se répétant.
    a += a.mean((0, 1)) - cv2.resize(cv2.blur(cv2.resize(a, (128, 128)), (21, 21)), a.shape[1::-1])
    a = a * (1 - creme) + np.float32([255, 240, 205]) * creme
    for axe in (0, 1):
        a = np.moveaxis(a, axe, 0)
        n = round(len(a) * fondu)
        part = np.linspace(0, 1, n)[:, None, None]
        a[:n] = a[:n] * part + a[-n:] * (1 - part)
        a = np.moveaxis(a[:-n], 0, axe)
    img = Image.fromarray(a.clip(0, 255).astype(np.uint8))
    img.resize((cote, cote), Image.LANCZOS).save(IMAGES / f"{nom}.webp", quality=80, method=6)


def page(source, nom, taille, qualite=82):
    img = Image.open(SOURCE / f"{source}.png").convert("RGB")
    img.resize(taille, Image.LANCZOS).save(
        IMAGES / f"pages/{nom}.webp", quality=qualite, method=6
    )


QUI = ["herisson", "grenouille", "taupe", "tortue", "cobaye"]
planche("T-S1-clients", QUI + [f"{q}-content" for q in QUI], [5, 5], 240)
planche(
    "T-S4-maisons",
    ["maison-paille", "maison-ronde", "maison-bleue", "etal-rose", "etal-jaune", "kiosque"],
    [3, 3],
    380,
)
planche(
    "T-S5-nature",
    ["arbre-clair", "arbre-fonce", "arbre-pointu", "buisson", "buisson-large", "buisson-fleuri"]
    + ["fleurs-jaunes", "fleurs-blanches", "fleurs-bleues", "champignons", "pierres", "herbes"]
    + ["barriere", "choux", "carottes", "panier", "banc", "pancarte"],
    [6, 6, 6],
    260,
)
objets = morceaux(detourer("T-S6-objets"), [4, 4, 6])
NOMS = ["popcorn-1", "popcorn-2", "popcorn-3", "popcorn-4", "flaque-1", "flaque-2", "pigeon"]
NOMS += ["pigeon-vole", "sac", "coeur", "etoile", "etoile-vide", "cornet", "cornet-vide"]
for nom, dessin in zip(NOMS, objets, strict=True):
    if nom != "cornet-vide":
        ecrire(dessin, nom, 110 if nom.startswith("popcorn") else 230)

# Le tricycle et la chute : Gemini n'a pas vidé le fond partout. On les découpe donc à la main ;
# les points sont lus sur la planche réduite à 1500 pixels de large.
ECHELLE = 2048 / 1500


def silhouette(taille, points, flou=1.5):
    masque = Image.new("L", taille)
    ImageDraw.Draw(masque).polygon([(x * ECHELLE, y * ECHELLE) for x, y in points], fill=255)
    return masque.filter(ImageFilter.GaussianBlur(9)).point(
        lambda v: 255 if v > 127 else 0
    ).filter(ImageFilter.GaussianBlur(flou))


def garder(img, masque):
    a = np.asarray(img).copy()
    a[..., 3] = np.minimum(a[..., 3], np.asarray(masque))
    return Image.fromarray(a, "RGBA")


planche_tricycle = detourer("T-S2-tricycle")
CONTOUR = [(161, 285), (175, 262), (215, 258), (250, 234), (300, 211), (380, 197), (450, 206)]
CONTOUR += [(510, 234), (548, 256), (585, 256), (602, 290), (600, 330), (585, 420), (566, 470)]
CONTOUR += [(560, 510), (540, 545), (540, 600), (525, 645), (480, 680), (430, 695), (320, 695)]
CONTOUR += [(270, 670), (225, 625), (208, 580), (210, 540), (190, 500), (185, 440), (165, 330)]
ROUE = [(740, 75), (750, 60), (775, 56), (800, 60), (811, 75), (811, 268), (740, 268)]
roue = garder(planche_tricycle, silhouette((2048, 2048), ROUE))
for nom, decalage in (("avant", 0), ("avant-surpris", 746)):
    corps = garder(
        planche_tricycle, silhouette((2048, 2048), [(x + decalage, y) for x, y in CONTOUR])
    )
    entier = Image.new("RGBA", (2048, 2048))
    entier.alpha_composite(roue, (max(0, round((decalage - 395) * ECHELLE)), 0),
                           (max(0, round((395 - decalage) * ECHELLE)), 0))
    entier.alpha_composite(corps)
    # Le même cadre pour les deux : la tête ne saute pas quand il ouvre de grands yeux.
    cadre = [round(v * ECHELLE) for v in (155 + decalage, 50, 609 + decalage, 700)]
    ecrire(entier.crop(cadre), nom, 340)

carriole = planche_tricycle.crop((80, 1240, 960, 1788))
masque = np.asarray(carriole).copy()
marques, n = ndimage.label(masque[..., 3] > 100)
tailles = ndimage.sum(masque[..., 3] > 100, marques, range(1, n + 1))
masque[~np.isin(marques, np.argsort(-tailles)[:3] + 1)] = 0
carriole = Image.fromarray(masque, "RGBA")
carriole = np.asarray(carriole.crop(carriole.getbbox())).copy()
# En bas, de part et d'autre de la caisse, il reste un bout de route.
h, l = carriole.shape[:2]
carriole[round(h * 0.84) :, : round(l * 0.15)] = 0
carriole[round(h * 0.84) :, round(l * 0.842) :] = 0
ecrire(Image.fromarray(carriole, "RGBA"), "carriole", 300)

# La chute, sur sa route : le fond beige se reconnaît à sa couleur (GrabCut).
chute = cv2.resize(cv2.imread(str(SOURCE / "T-S3-chute-route.png")), (900, 900), None, 0, 0, cv2.INTER_AREA)
marque = np.full((900, 900), cv2.GC_BGD, np.uint8)
autour = [(105, 790), (110, 660), (130, 540), (210, 415), (300, 380), (360, 370), (365, 300)]
autour += [(265, 320), (265, 190), (330, 120), (390, 50), (560, 50), (610, 160), (600, 230)]
autour += [(650, 260), (740, 270), (805, 340), (790, 440), (750, 490), (785, 560), (770, 640)]
autour += [(640, 660), (640, 740), (610, 835), (420, 870), (270, 840), (110, 820)]
cv2.fillPoly(marque, [np.array(autour)], cv2.GC_PR_FGD)
hsv = cv2.cvtColor(chute, cv2.COLOR_BGR2HSV)
beige = (hsv[..., 0] > 9) & (hsv[..., 0] < 19) & (hsv[..., 1] > 55) & (hsv[..., 1] < 135)
marque[beige & (marque == cv2.GC_PR_FGD)] = cv2.GC_PR_BGD
cv2.ellipse(marque, (438, 545), (105, 135), 0, 0, 360, cv2.GC_FGD, -1)
cv2.grabCut(chute, marque, None, np.zeros((1, 65)), np.zeros((1, 65)), 5, cv2.GC_INIT_WITH_MASK)
plein = np.isin(marque, (cv2.GC_FGD, cv2.GC_PR_FGD))
plein = ndimage.binary_opening(ndimage.binary_closing(plein, iterations=2), iterations=2)
marques, n = ndimage.label(plein)
tailles = ndimage.sum(plein, marques, range(1, n + 1))
plein = np.isin(marques, np.flatnonzero(tailles > 600) + 1).astype(np.uint8) * 255
plein = cv2.GaussianBlur(cv2.erode(plein, np.ones((3, 3), np.uint8)), (0, 0), 1)
chute = Image.fromarray(np.dstack([chute[..., ::-1], plein]), "RGBA")
ecrire(chute.crop(chute.getbbox()), "chute", 460)

# L'arrivée : le même poteau des deux côtés, la guirlande bien droite.
q = 2752 / 740
arrivee = detourer("T-S7-arrivee")
poteau = arrivee.crop([round(v * q) for v in (184, 48, 271, 320)])
guirlande = arrivee.crop([round(v * q) for v in (266, 112, 470, 194)]).rotate(6.5, Image.BICUBIC, True)
porte = Image.new("RGBA", (round(420 * q), poteau.height))
guirlande = guirlande.resize((round(270 * q), round(guirlande.height * 1.2)), Image.LANCZOS)
porte.alpha_composite(guirlande, (round(75 * q), round(54 * q)))
porte.alpha_composite(poteau, (0, 0))
porte.alpha_composite(ImageOps.mirror(poteau), (porte.width - poteau.width, 0))
ecrire(porte, "arrivee", 760)

# La bûche à sauter : le corps du poteau, couché, une fois à l'endroit et une fois en miroir.
corps = poteau.crop((0, round(poteau.height * 0.32), poteau.width, poteau.height)).rotate(90, expand=True)
corps = corps.crop(corps.getbbox())
corps = corps.crop((0, round(corps.height * 0.06), round(corps.width * 0.97), corps.height))
moitie = corps.crop((round(corps.width * 0.06), 0, corps.width, corps.height))
buche = Image.new("RGBA", (2 * moitie.width - 4, moitie.height))
buche.alpha_composite(ImageOps.mirror(moitie), (0, 0))
buche.alpha_composite(moitie, (moitie.width - 4, 0))
ecrire(buche, "buche", 520)

# Les autres mondes. La neige et la nuit reprennent le village, dessin par dessin (la luge est à la
# place des fleurs bleues, le lampadaire à celle de la pancarte, et ainsi de suite).
MAISONS = "maison-paille maison-ronde maison-bleue etal-rose etal-jaune kiosque"
NATURE = "arbre-clair arbre-fonce arbre-pointu buisson buisson-large buisson-fleuri "
NATURE += "fleurs-jaunes fleurs-blanches fleurs-bleues champignons pierres "
MONDES = {
    "neige": ("N", MAISONS, [3, 3], NATURE + "herbes barriere choux carottes panier banc pancarte"),
    "nuit": ("U", MAISONS, [3, 3], NATURE + "pancarte barriere choux carottes panier banc"),
    "port": (
        "P",
        "cabane-brune cabane-bleue cabane-rouge - etal phare phare-bleu kiosque",
        [4, 4],
        "palmier palmier-bas palmier-penche buisson buisson-large buisson-fleuri "
        "caisses tonneau bouee etoile pierres coquillage chateau parasol filet seau banc corde",
    ),
    "fete": (
        "E",
        "manege chapiteau roue etal-lilas etal-rouge tasses",
        [3, 3],
        "arbre-menthe arbre-turquoise arbre-pointu buisson buisson-large buisson-fleuri "
        "ballons ballons-2 tambour sucette coussins confettis "
        "barriere tasse marteau cadeau banc pancarte",
    ),
}
for monde, (lettre, maisons, rangs, nature) in MONDES.items():
    noms = ["" if n == "-" else f"{monde}-{n}" for n in maisons.split()]
    planche(f"T-{lettre}4-maisons", noms, rangs, 340)
    noms = [f"{monde}-{n}" for n in nature.split()]
    planche(f"T-{lettre}5-nature", noms, [6, 6, len(noms) - 12], 230)
    carreau(f"T-{lettre}1-sol", f"{monde}-sol", 512)
    carreau(f"T-{lettre}2-route", f"{monde}-route", 512, creme=0.5 if monde == "fete" else 0)
planche(
    "T-P6-eau",
    [f"port-{n}" for n in "barque voilier chalutier balise ponton algues".split()],
    [3, 3],
    300,
)
carreau("T-P1-eau", "port-eau", 512)
carreau("T-E1-menthe", "fete-menthe", 512)

carreau("T-F1-herbe", "herbe", 512)
carreau("T-F2-route", "route", 512)
page("T-F4-accueil", "accueil", (1080, 1935))
page("T-F5-accueil-large", "accueil-large", (1920, 1072))
logo = morceaux(detourer("T-S8-logo"), [1])[0]
logo.resize((900, round(900 * logo.height / logo.width)), Image.LANCZOS).save(
    IMAGES / "pages/logo.webp", quality=88, method=6
)
