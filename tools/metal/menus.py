"""Prépare les images des menus de Popcorn Metal.

    python3 tools/metal/menus.py <dossier popcorn-metal des fichiers du projet> apps/metal/src/menus/images

Fonds et objets : planches Gemini MS7-* et NS7-* (dossier planches). Portraits, vignettes et icônes :
découpés dans les rendus de menus validés par Fabio (PM-7c, PM-8b, PM-9b, NV-2).
Demande Pillow et numpy.
"""

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

SOURCE, SORTIE = Path(sys.argv[1]), Path(sys.argv[2])
SORTIE.mkdir(parents=True, exist_ok=True)


def planche(nom):
    return Image.open(SOURCE / "planches" / f"{nom}.png").convert("RGB")


def rendu(nom):
    return Image.open(SOURCE / f"{nom}.jpg").convert("RGB")


def sauver(image, nom, qualite=80):
    image.save(SORTIE / f"{nom}.webp", quality=qualite, method=6)


def sans_magenta(image):
    """Fond magenta enlevé, reflet magenta du bord ramené vers le vert."""
    a = np.asarray(image).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    magenta = np.minimum(r, b) - g
    alpha = np.where(magenta > 70, 0, 255)
    trop = np.clip(magenta - 25, 0, None)
    rgb = np.clip(np.stack([r - trop, g, b - trop], -1), 0, 255)
    return Image.fromarray(np.dstack([rgb, alpha]).astype(np.uint8), "RGBA")


def objet(image, boite, hauteur, nom):
    o = image.crop(boite)
    o = o.crop(o.getchannel("A").getbbox())
    sauver(o.resize((round(o.width * hauteur / o.height), hauteur), Image.Resampling.BOX), nom, 85)


def icone(image, boite, nom):
    """Petit dessin sur un fond presque uni : on efface le fond depuis les bords."""
    i = image.crop(boite)
    repere = (255, 0, 255)
    for x in range(0, i.width, 3):
        for y in (0, i.height - 1):
            ImageDraw.floodfill(i, (x, y), repere, thresh=48)
    for y in range(0, i.height, 3):
        for x in (0, i.width - 1):
            ImageDraw.floodfill(i, (x, y), repere, thresh=48)
    a = np.asarray(i)
    alpha = np.where((a == repere).all(-1), 0, 255).astype(np.uint8)
    o = Image.fromarray(np.dstack([a, alpha]), "RGBA")
    sauver(o.crop(o.getchannel("A").getbbox()), nom, 90)


for nom in ("titre", "carte", "victoire"):
    sauver(planche(f"MS7-fond-{nom}").resize((1200, 670), Image.Resampling.LANCZOS), f"fond-{nom}", 72)
# Assombrie : les textes de la carte se lisent dessus.
carte2 = planche("NS7-carte2").resize((1200, 670), Image.Resampling.LANCZOS)
sauver(carte2.point(lambda v: round(v * 0.72)), "fond-carte2", 72)
heros = planche("MS7-fond-heros")
sauver(heros.crop((0, 0, 712, 768)), "scene", 74)
sauver(heros.crop((745, 0, 1376, 768)), "coulisses", 60)

for nom in ("popcorn", "chocolat"):
    objet(sans_magenta(planche(f"MS7-{nom}-victoire")), (0, 0, 1024, 1024), 420, f"{nom}-victoire")
objets = sans_magenta(planche("MS7-objets"))
objet(objets, (0, 60, 800, 330), 130, "victoire")
objet(objets, (800, 0, 1376, 380), 230, "pause")
objet(objets, (0, 384, 440, 768), 150, "citrouille")
objet(objets, (440, 384, 860, 768), 150, "citrouille-eteinte")
objet(objets, (900, 384, 1376, 768), 110, "cadenas")

parties = rendu("PM-9b-parties")
sauver(parties.crop((166, 194, 412, 374)), "portrait-popcorn")
sauver(parties.crop((573, 194, 819, 374)), "portrait-chocolat")
sauver(parties.crop((166, 448, 442, 572)), "vue-potager")
serre = rendu("NV-2-serre").crop((300, 90, 980, 396))
sauver(serre.resize((276, 124), Image.Resampling.LANCZOS), "vue-serre")
grotte = rendu("NV-3-grotte").crop((300, 90, 980, 396))
sauver(grotte.resize((276, 124), Image.Resampling.LANCZOS), "vue-grotte")
# Sans l'enseigne en anglais.
frigo = rendu("NV-4-frigo").crop((590, 180, 1344, 519))
sauver(frigo.resize((276, 124), Image.Resampling.LANCZOS), "vue-frigo")
# Le volcan et le trône, sans les amplis griffonnés.
volcan = rendu("NV-5-volcan").crop((850, 60, 1376, 296))
sauver(volcan.resize((276, 124), Image.Resampling.LANCZOS), "vue-volcan")
# Popcorn sur le toit et le canyon.
train = rendu("monde2/M2-1-train").crop((40, 120, 508, 330))
sauver(train.resize((276, 124), Image.Resampling.LANCZOS), "vue-train")
# Le monde 2 : la flotte (sans le vieux chapeau du capitaine), puis les boss.
for nom, source, cadre in (
    ("pirates", "M2-2-pirates", (230, 150, 772, 393)),
    ("marais", "M2-3-marais", (946, 26, 1376, 219)),
    ("usine", "M2-5-usine", (946, 90, 1376, 283)),
    ("ciel", "M2-4-ciel", (820, 80, 1290, 291)),
    ("espace", "M2-6-espace", (946, 36, 1376, 229)),
):
    vue = rendu(f"monde2/{source}").crop(cadre)
    sauver(vue.resize((276, 124), Image.Resampling.LANCZOS), f"vue-{nom}")
# Le monde 3 : chaque lieu est découpé dans sa carte.
mer = planche("W7-carte")
sauver(mer.resize((1200, 670), Image.Resampling.LANCZOS).point(lambda v: round(v * 0.8)), "fond-carte3", 72)
for nom, x, y in (
    ("recif", 200, 262),
    ("algues", 316, 180),
    ("crique", 462, 262),
    ("epave", 660, 200),
    ("courants", 800, 222),
    ("port", 950, 244),
    ("abysses", 1088, 232),
    ("palais", 1192, 190),
):
    vue = mer.crop((x - 184, y - 83, x + 184, y + 83))
    sauver(vue.resize((276, 124), Image.Resampling.LANCZOS), f"vue-{nom}")
fiches = rendu("PM-8b-heros")
# Mimou et Poupi : portrait, ombre sous cadenas tant qu'ils sont à gagner, petite tête, victoire.
serrure = Image.open(SORTIE / "cadenas.webp").convert("RGBA").resize((66, 88))
for nom, cadre, haut, tete in (
    ("mimou", (256, 110, 864, 555), 34, (366, 56, 742, 446)),
    ("poupi", (186, 112, 814, 572), 34, (276, 46, 720, 436)),
):
    plein = sans_magenta(planche(f"MH-{nom}-plein"))
    buste = plein.crop(cadre).resize((246, 180), Image.Resampling.LANCZOS)
    fond = Image.new("RGB", buste.size, (31, 30, 38))
    fond.paste(buste, (0, 0), buste)
    sauver(fond, f"portrait-{nom}")
    # L'ombre montre la flamme ou les cornes en entier : c'est l'indice.
    x0, _, x1, bas = cadre
    buste = plein.crop((x0 - 60, haut, x1 + 60, bas - 20)).resize((246, 180), Image.Resampling.LANCZOS)
    ombre = Image.new("RGB", buste.size, (74, 72, 88))
    ombre.paste((0, 0, 0), (0, 0), buste)
    petite = serrure.resize((48, 64))
    ombre.paste(petite, (99, 84), petite)
    sauver(ombre, f"ombre-{nom}")
    objet(plein, tete, 56, f"tete-{nom}")
    objet(sans_magenta(planche(f"MH-{nom}-victoire")), (0, 0, 1024, 1024), 420, f"{nom}-victoire")

menu = rendu("PM-7c-menu")
icone(menu, (186, 476, 254, 524), "cassette")
icone(menu, (186, 558, 254, 614), "tete-popcorn")
icone(menu, (494, 558, 562, 614), "tete-chocolat")
icone(menu, (186, 642, 242, 698), "engrenage")
icone(parties, (430, 150, 480, 204), "poubelle")
icone(parties, (174, 582, 216, 624), "drapeau")
icone(parties, (282, 582, 324, 624), "etoile")
icone(parties, (388, 582, 430, 624), "horloge")
icone(fiches, (752, 602, 796, 644), "vie")
icone(fiches, (752, 648, 796, 694), "vitesse")
icone(fiches, (750, 698, 798, 738), "force")
# Le monde 4, pareil.
dinos = planche("W8-carte")
sauver(dinos.resize((1200, 670), Image.Resampling.LANCZOS).point(lambda v: round(v * 0.8)), "fond-carte4", 72)
for nom, x, y in (
    ("fougeres", 190, 300),
    ("nids", 330, 320),
    ("cascade", 461, 150),
    ("geysers", 640, 215),
    ("cavalcade", 808, 330),
    ("falaise", 930, 300),
    ("goudron", 1090, 320),
    ("cratere", 1190, 190),
):
    vue = dinos.crop((x - 184, y - 83, x + 184, y + 83))
    sauver(vue.resize((276, 124), Image.Resampling.LANCZOS), f"vue-{nom}")
# Le monde 5, pareil.
neon = planche("W9-carte2")
sauver(neon.resize((1200, 670), Image.Resampling.LANCZOS).point(lambda v: round(v * 0.85)), "fond-carte5", 72)
for nom, x, y in (
    ("ruelle", 184, 210),
    ("toits", 340, 150),
    ("marche", 520, 230),
    ("metro", 650, 270),
    ("autoroute", 830, 250),
    ("atelier", 1000, 200),
    ("tour", 1115, 190),
    ("gratteciel", 1192, 160),
):
    vue = neon.crop((x - 184, y - 83, x + 184, y + 83))
    sauver(vue.resize((276, 124), Image.Resampling.LANCZOS), f"vue-{nom}")
# Le monde 6, pareil.
desert = planche("W10-carte2")
sauver(desert.resize((1200, 670), Image.Resampling.LANCZOS).point(lambda v: round(v * 0.85)), "fond-carte6", 72)
for nom, x, y in (
    ("dunes", 184, 330),
    ("oasis", 372, 280),
    ("souk", 400, 485),
    ("temple", 630, 215),
    ("tombeau", 832, 250),
    ("fleuve", 1040, 395),
    ("tresor", 1068, 270),
    ("pyramide", 1192, 200),
):
    vue = desert.crop((x - 184, y - 83, x + 184, y + 83))
    sauver(vue.resize((276, 124), Image.Resampling.LANCZOS), f"vue-{nom}")
# Le monde 7, pareil.
chateau = planche("W11-carte")
sauver(chateau.resize((1200, 670), Image.Resampling.LANCZOS).point(lambda v: round(v * 0.85)), "fond-carte7", 72)
for nom, x, y in (
    ("pontlevis", 184, 330),
    ("foret", 270, 240),
    ("cuisines", 460, 270),
    ("cachots", 650, 270),
    ("sortileges", 820, 220),
    ("remparts", 960, 350),
    ("banquet", 1090, 270),
    ("donjon", 1192, 130),
):
    vue = chateau.crop((x - 184, y - 83, x + 184, y + 83))
    sauver(vue.resize((276, 124), Image.Resampling.LANCZOS), f"vue-{nom}")
# Le monde 8, pareil.
fete = planche("W12-carte")
sauver(fete.resize((1200, 670), Image.Resampling.LANCZOS).point(lambda v: round(v * 0.9)), "fond-carte8", 72)
for nom, x, y in (
    ("autos", 184, 262),
    ("stands", 330, 285),
    ("manoir", 485, 265),
    ("roue", 668, 150),
    ("miroirs", 803, 262),
    ("montagnes", 955, 240),
    ("voyance", 1095, 295),
    ("chapiteau", 1192, 262),
):
    vue = fete.crop((x - 184, y - 83, x + 184, y + 83))
    sauver(vue.resize((276, 124), Image.Resampling.LANCZOS), f"vue-{nom}")
# Les cinq niveaux ajoutés aux deux premiers mondes : leur vignette vient du rendu choisi par Fabio.
for nom, rendu_, x, y in (
    ("grange", "N1-grange", 440, 290),
    ("cave", "N1-cave", 420, 250),
    ("cuisine", "N1-cuisine", 390, 290),
    ("ski", "N2-ski", 400, 280),
    ("western", "N2-western", 320, 270),
):
    vue = planche(rendu_).crop((x - 260, y - 117, x + 260, y + 117))
    sauver(vue.resize((276, 124), Image.Resampling.LANCZOS), f"vue-{nom}")
IMAGES = SORTIE.parent.parent / "rendu"
ATLAS = {
    nom: (json.loads((IMAGES / f"{nom}.json").read_text()), Image.open(IMAGES / "images" / f"{nom}.png").convert("RGBA"))
    for nom in ("ferme", "ouest")
}


def dessin(atlas, nom, echelle=1.0):
    fiche, image = ATLAS[atlas]
    x, y, l, h = fiche[nom][:4]
    return image.crop((x, y, x + l, y + h)).resize((round(l * echelle), round(h * echelle)), Image.Resampling.NEAREST)


def poser(carte, atlas, *lieux, force=0.85):
    """Pose des dessins du jeu sur une carte : nom, milieu, pieds, échelle."""
    for nom, x, y, echelle in lieux:
        d = dessin(atlas, nom, echelle)
        ombre = Image.new("RGBA", (d.width + 16, 14))
        ImageDraw.Draw(ombre).ellipse((0, 0, d.width + 15, 13), fill=(16, 10, 16, 120))
        carte.paste(ombre, (x - ombre.width // 2, y - 8), ombre)
        r, g, b, a = d.split()
        d = Image.merge("RGBA", [c.point(lambda v: round(v * force)) for c in (r, g, b)] + [a])
        carte.paste(d, (x - d.width // 2, y - d.height), d)
    return carte


carte1 = planche("MS7-fond-carte").resize((1200, 670), Image.Resampling.LANCZOS)
poser(
    carte1,
    "ferme",
    ("eolienne", 262, 330, 1.0),
    ("foin-poule", 312, 334, 0.8),
    ("tonneaux-cave", 560, 488, 0.9),
    ("chaudiere-cave", 618, 492, 0.8),
    ("champis-cave", 662, 490, 0.7),
    ("robinet", 1010, 480, 0.9),
    ("assiettes", 1062, 482, 0.8),
    ("poivrier", 1102, 484, 0.8),
)
sauver(carte1, "fond-carte", 72)
# Une langue de neige, aux bords irréguliers.
neige = Image.new("RGBA", (75, 15))
for bx, by, bl, bh in ((4, 3, 66, 9), (0, 6, 40, 7), (22, 0, 36, 9), (36, 5, 38, 9)):
    ImageDraw.Draw(neige).ellipse((bx, by, bx + bl, by + bh), fill=(146, 180, 202, 255))
neige = neige.resize((300, 60), Image.Resampling.NEAREST)
sombre2 = carte2.point(lambda v: round(v * 0.72))
sombre2.paste(neige, (930, 446), neige)
poser(
    sombre2,
    "ouest",
    ("cactus-ouest", 40, 452, 0.8),
    ("saloon", 130, 470, 0.75),
    ("chateau-eau", 210, 462, 0.7),
    ("sapin", 985, 478, 0.75),
    ("chalet", 1075, 486, 0.75),
    ("sapin", 1165, 480, 0.7),
    force=0.75,
)
sauver(sombre2, "fond-carte2", 72)
# « Du nouveau ! » : la grange, le tracteur et la piste de ski.
sauver(planche("N1-grange").crop((210, 60, 730, 580)).resize((240, 240), Image.Resampling.LANCZOS), "neuf-grange")
sauver(dessin("ferme", "tracteur-cabre", 2), "neuf-boss")
sauver(planche("N2-ski").crop((20, 60, 640, 680)).resize((240, 240), Image.Resampling.LANCZOS), "neuf-ski")
