"""Découpe les planches Gemini de Popcorn Guard et prépare toutes les images du jeu.

    python3 tools/guard/decouper.py <dossier des planches> .

Les planches sont dans les fichiers du projet, `popcorn-guard/planches` (PG-S1 à PG-S14, PG-N1 à PG-N4, PG-F-*).
Demande numpy, Pillow et scipy.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

SOURCE, RACINE = Path(sys.argv[1]), Path(sys.argv[2])
IMAGES = RACINE / "apps/guard/src/images"
PORTAIL = RACINE / "apps/web/src/ui/images"
# Largeur de la lueur autour du gros grain, en points de sa planche.
LUEUR = 27
IMAGES.mkdir(parents=True, exist_ok=True)


def detourer(nom):
    """Enlève le fond magenta. Les dessins n'ont pas de violet : on corrige partout."""
    a = np.asarray(Image.open(SOURCE / f"{nom}.png").convert("RGB")).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    magenta = np.minimum(r, b) - g
    alpha = np.clip((185 - magenta) / 110, 0, 1)
    trop = np.clip(magenta - 8, 0, None)
    # Les roses (joues, langues) gardent leur couleur loin du bord.
    bord = ndimage.binary_dilation(alpha < 0.6, iterations=4)
    trop = np.where(bord | (magenta > 90), trop, 0)
    alpha = np.minimum(alpha, ndimage.minimum_filter(alpha, 3))
    rgba = np.dstack([r - trop, g, b - trop, alpha * 255]).clip(0, 255).astype(np.uint8)
    return Image.fromarray(rgba, "RGBA")


def cadrer(img):
    return img.crop(img.getchannel("A").point(lambda a: 255 * (a > 60)).getbbox())


def morceaux(img, miettes):
    """Six dessins (3 × 2). `miettes` : les petits morceaux rejoignent le gros le plus proche."""
    alpha = np.asarray(img)[..., 3] > 100
    marques, n = ndimage.label(ndimage.binary_dilation(alpha, iterations=2))
    tailles = ndimage.sum(alpha, marques, range(1, n + 1))
    gros = [int(k) for k in np.argsort(-tailles)[:6] + 1]
    boites = ndimage.find_objects(marques)

    def centre(k):
        b = boites[k - 1]
        return (b[0].start + b[0].stop) / 2, (b[1].start + b[1].stop) / 2

    def ecart(k, g):
        b, (y, x) = boites[g - 1], centre(k)
        return np.hypot(
            max(b[0].start - y, 0, y - b[0].stop), max(b[1].start - x, 0, x - b[1].stop)
        )

    dessins = {k: [k] for k in gros}
    if miettes:
        for k in range(1, n + 1):
            if k not in dessins and tailles[k - 1] > 30:
                dessins[min(gros, key=lambda g: ecart(k, g))].append(k)
    ordre = sorted(gros, key=lambda k: centre(k)[0])
    sortie = []
    for ligne in (ordre[:3], ordre[3:]):
        for k in sorted(ligne, key=lambda k: centre(k)[1]):
            seul = np.asarray(img).copy()
            seul[~np.isin(marques, dessins[k])] = 0
            sortie.append(cadrer(Image.fromarray(seul, "RGBA")))
    return sortie


def ecrire(img, nom, cote=300, dossier=IMAGES, qualite=88):
    """`cote` : la plus grande dimension du dessin."""
    e = min(1, cote / max(img.size))
    img = img.resize((round(img.width * e), round(img.height * e)), Image.LANCZOS)
    img.save(dossier / f"{nom}.webp", quality=qualite, method=6)


tout = {}


def planche(nom, noms, miettes=True, cotes=None):
    for n, d in zip(noms, morceaux(detourer(nom), miettes), strict=True):
        # Le traîneau est dessiné vers la droite : les ennemis avancent vers la gauche.
        if n in ("traineau", "traineau-battu"):
            d = d.transpose(Image.FLIP_LEFT_RIGHT)
        tout[n] = d
        ecrire(d, n, (cotes or {}).get(n, 300))


EQUIPE = ["popcorn", "chocolat", "mimou", "bebe", "geant", "mais"]
# Cette planche porte des noms sous les dessins : on ne garde que les gros morceaux.
planche("PG-S1-equipe", EQUIPE, miettes=False)
planche("PG-S2-equipe-action", [f"{q}-agit" for q in EQUIPE])
planche("PG-S3-ennemis", ["robot", "traineau", "renard", "carotte", "pot", "geante"])
planche(
    "PG-S4-battus",
    ["robot-battu", "traineau-battu", "renard-battu", "carotte-nature", "renard-bond", "pot-casse"],
)
planche(
    "PG-S5-objets",
    ["flamme", "botte", "grain", "seau", "lianes", "poussiere"],
    cotes={"grain": 160, "seau": 160, "poussiere": 200},
)
planche(
    "PG-S9-bouille-fin",
    ["popcorn-joie", "popcorn-assis", "medaille", "rocher", "nuage", "coeur"],
    cotes={"medaille": 200, "rocher": 200},
)
planche(
    "PG-S10-train",
    ["loco", "wagon", "terrier", "taupe", "taupe-oups", "ballon"],
    cotes={"terrier": 260, "ballon": 400},
)
planche(
    "PG-S11-surprises",
    ["parachute", "cadeau", "renard-dore", "touffe", "petard", "eclat"],
    cotes={"cadeau": 200, "petard": 220, "eclat": 360},
)
planche(
    "PG-S12-pasteque",
    ["pasteque", "pasteque-2", "pasteque-3", "pasteque-4", "trophee", "tranche"],
    cotes={"pasteque": 520, "pasteque-2": 520, "pasteque-3": 520, "pasteque-4": 520},
)
planche(
    "PG-S13-mondes",
    ["rondin", "nenuphar", "champignon", "neige", "geyser", "jet"],
    cotes={"rondin": 420, "neige": 260, "geyser": 260, "jet": 460},
)
planche(
    "PG-S14-portails",
    ["portail-bleu", "portail-orange", "champignon-allume", "yeux", "bonhomme", "vapeur"],
    cotes={"yeux": 160, "vapeur": 200},
)


# --- Les gardes de chaque monde -------------------------------------------------------------------

EN_PLUS = ["patissier", "infirmiere", "tambour", "ninja", "jumeaux", "poupi"]


def sans_legende(img):
    """Gemini a écrit des noms sous les dessins de ces planches."""
    a = np.asarray(img).copy()
    h = len(a)
    a[round(h * 0.452) : round(h * 0.5)] = 0
    a[round(h * 0.944) :] = 0
    return Image.fromarray(a, "RGBA")


def sans_lueur(img, source):
    """La lueur des lampes s'est mêlée au magenta : on enlève tout ce qui touche le fond et rosit."""
    a = np.asarray(Image.open(SOURCE / f"{source}.png").convert("RGB")).astype(np.float32)
    marques, _ = ndimage.label(np.minimum(a[..., 0], a[..., 2]) - a[..., 1] > 25)
    b = np.asarray(img).copy()
    b[marques == marques[0, 0]] = 0
    return Image.fromarray(b, "RGBA")


for source, suffixe in (("PG-N1-equipe", ""), ("PG-N3-action", "-agit")):
    entier = sans_legende(detourer(source))
    avec, sans = morceaux(entier, True), morceaux(entier, False)
    lampes = morceaux(sans_lueur(entier, source), True)
    for i, n in enumerate(EN_PLUS):
        # La farine du pâtissier est rose de magenta : on ne garde que lui.
        d = sans[i] if n == "patissier" else lampes[i] if n == "jumeaux" else avec[i]
        tout[n + suffixe] = d
        ecrire(d, n + suffixe)
planche(
    "PG-N2-equipe",
    ["mineur", "piquou", "astronaute", "tarte", "bulle", "glace"],
    cotes={"tarte": 180},
)
planche(
    "PG-N4-action",
    ["mineur-agit", "piquou-agit", "astronaute-agit", "eclabousse", "terre", "glacons"],
    cotes={"terre": 240, "glacons": 200},
)
# On voit à travers la bulle et la glace.
for n, force in (("bulle", 0.5), ("glace", 0.72)):
    a = np.asarray(tout[n]).copy()
    clair = a[..., :3].min(axis=2) > 235
    a[..., 3] = (a[..., 3] * np.where(clair, 1, force)).astype(np.uint8)
    ecrire(Image.fromarray(a, "RGBA"), n)


def au_contour(d):
    """Une lueur s'est mêlée au magenta : on ne garde que l'intérieur du trait foncé."""
    a = np.asarray(d).copy()
    trait = (a[..., :3].max(axis=2) < 125) & (a[..., 3] > 200)
    marques, n = ndimage.label(ndimage.binary_closing(np.pad(trait, 12), iterations=4))
    gros = 1 + int(np.argmax(ndimage.sum(marques > 0, marques, range(1, n + 1))))
    a[..., 3] = 255 * ndimage.binary_fill_holes(marques == gros)[12:-12, 12:-12]
    return cadrer(Image.fromarray(a, "RGBA"))


def patte(d):
    """Un nuage de farine rose cachait la patte du pâtissier : on la referme à la main."""
    d = au_contour(d)
    l, h = d.size
    grand = Image.new("RGBA", (l, h))
    c = ImageDraw.Draw(grand)
    pt = lambda x, y: (x * l / 480, y * h / 600)
    bras = [(385, 322), (440, 317), (462, 308), (474, 320), (468, 334), (446, 346)]
    bras += [(422, 374), (374, 402), (362, 396), (366, 350)]
    c.polygon([pt(*p) for p in bras], fill=(253, 233, 199, 255))
    c.polygon([pt(*p) for p in bras[1:6]], fill=(243, 186, 170, 255))
    c.line([pt(*p) for p in bras[3:]], fill=(66, 28, 26, 255), width=round(l / 100), joint="curve")
    a = np.asarray(d).copy()
    # Les miettes de l'ancien contour, sous la patte.
    a[round(h * 0.545) : round(h * 0.68), round(l * 0.835) :] = 0
    grand.alpha_composite(Image.fromarray(a, "RGBA"))
    return cadrer(grand)


ecrire(patte(tout["patissier-agit"]), "patissier-agit")
ecrire(au_contour(tout["champignon"]), "champignon")
# Le rondin est dessiné de travers : un pont est droit.
ecrire(cadrer(tout["rondin"].rotate(-13.5, Image.BICUBIC, expand=True)), "rondin", 420)
# La lueur du gros grain s'est mêlée au magenta : on s'arrête à son contour.
grain = np.asarray(tout["petard"]).copy()
plein = ndimage.binary_fill_holes(grain[..., 3] > 60)
grain[..., 3] = 255 * ndimage.binary_erosion(plein, iterations=LUEUR)
tout["petard"] = cadrer(Image.fromarray(grain, "RGBA"))
ecrire(tout["petard"], "petard", 220)
for n in ("coeur", "trophee", "bonhomme"):
    (IMAGES / f"{n}.webp").unlink()  # dessinés, pas utilisés
tout["boss"] = cadrer(detourer("PG-S8-boss"))
ecrire(tout["boss"], "boss", 640)
logo = cadrer(detourer("PG-S7-logo"))
ecrire(logo, "logo", 760)
jardin = Image.open(SOURCE / "PG-S6-jardin.png").convert("RGB")
ecrire(jardin, "jardin", 1376, qualite=84)
# Les mondes : le haut de la pelouse n'est pas partout à la même hauteur, on l'y ramène.
HAUT = 0.211
BAS = 0.93
(IMAGES / "terrains").mkdir(exist_ok=True)
for nom, haut in {
    "foret": 0.211,
    "minuit": 0.243,
    "neige": 0.28,
    "volcan": 0.252,
    "espace": 0.213,
}.items():
    peint = Image.open(SOURCE / f"PG-F-{nom}.png").convert("RGB")
    l, h = peint.size
    droit = Image.new("RGB", (1376, 768))
    y = 0
    for de, a, vers in ((0, haut, HAUT), (haut, BAS, BAS), (BAS, 1, 1)):
        bande = peint.crop((0, round(de * h), l, round(a * h)))
        fin = round(vers * 768)
        droit.paste(bande.resize((1376, fin - y), Image.LANCZOS), (0, y))
        y = fin
    ecrire(droit, nom, 1376, IMAGES / "terrains", 84)


# --- Page des jeux : la scène de Popcorn Guard, montée avec les dessins du jeu -------------------


def scene(l, h, nom, places, taille_logo, haut_logo, cadre):
    """`places` : (dessin, centre x, bas y, hauteur), en parts de la hauteur et de la largeur."""
    k = 2
    fond = jardin.crop(cadre).resize((l * k, h * k), Image.LANCZOS)
    fond = fond.filter(ImageFilter.GaussianBlur(2)).convert("RGBA")
    for n, x, y, t in places:
        d = tout[n]
        e = t * h * k / d.height
        d = d.resize((round(d.width * e), round(d.height * e)), Image.LANCZOS)
        ou = (round(x * l * k - d.width / 2), round(y * h * k - d.height))
        ombre = Image.new("RGBA", fond.size)
        bas, haut = round(y * h * k), d.width // 14
        ImageDraw.Draw(ombre).ellipse(
            (ou[0], bas - haut, ou[0] + d.width, bas + haut), fill=(40, 60, 10, 110)
        )
        fond.alpha_composite(ombre.filter(ImageFilter.GaussianBlur(9)))
        couche = Image.new("RGBA", fond.size)
        couche.paste(d, ou)
        fond.alpha_composite(couche)
    grand = logo.resize(
        (round(taille_logo * l * k), round(taille_logo * l * k * logo.height / logo.width)),
        Image.LANCZOS,
    )
    fond.alpha_composite(grand, (l * k // 2 - grand.width // 2, round(haut_logo * h * k)))
    ecrire(fond.convert("RGB").resize((l, h), Image.LANCZOS), nom, 9999, PORTAIL, 84)


scene(
    686,
    416,
    "jeu-guard-large",
    [
        ("boss", 0.86, 0.72, 0.62),
        ("popcorn-agit", 0.16, 0.56, 0.25),
        ("mimou", 0.13, 0.86, 0.27),
        ("bebe", 0.29, 0.93, 0.18),
        ("carotte", 0.62, 0.72, 0.24),
        ("renard", 0.89, 0.98, 0.33),
    ],
    0.5,
    0.02,
    (150, 60, 1226, 712),
)
scene(
    534,
    526,
    "jeu-guard-carre",
    [
        ("boss", 0.8, 0.76, 0.46),
        ("popcorn-agit", 0.24, 0.62, 0.21),
        ("mimou", 0.18, 0.84, 0.2),
        ("bebe", 0.12, 0.97, 0.14),
        ("carotte", 0.56, 0.8, 0.22),
        ("renard", 0.87, 0.98, 0.26),
    ],
    0.74,
    0.02,
    (300, 40, 1000, 730),
)
