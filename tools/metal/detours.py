"""Découpe les planches Gemini des cinq niveaux ajoutés aux mondes 1 et 2 (même usage que decouper.py).

    python3 tools/metal/detours.py <dossier des planches> apps/metal/src/rendu/images

La grange, la cave et la cuisine partagent ferme.png ; la piste de ski et le western, ouest.png.
"""

import numpy as np
from planches import (
    bande,
    cadres,
    centrer,
    ecrire_atlas,
    ecrire_ciel,
    lot,
    sans_voisin,
    sprites,
)


def sans_rose(*noms):
    """Le halo rose d'une lampe : ce n'est que le fond qui déteint."""
    for nom in noms:
        image = sprites[nom][0]
        r, g, b = (image[..., k].astype(int) for k in range(3))
        image[(r > 140) & (g < 110) & (b > 50) & (r - g > 60)] = 0


def verre():
    """Le couvercle de l'essoreuse laisse voir le fond violet : du verre bleuté à la place."""
    for nom in sprites:
        if nom.startswith("essoreuse"):
            image = sprites[nom][0]
            r, g, b = (image[..., k].astype(int) for k in range(3))
            violet = (b > g + 14) & (r > g + 6)
            image[violet, 0] = g[violet] * 0.92
            image[violet, 1] = np.minimum(255, g[violet] * 1.12)


def poses(nom, echelle):
    return {f"{nom}-{p}": echelle for p in ("a", "b", "attaque", "aie")}


JETES = {f"_{k}": 0.2 for k in range(4)}


def ennemis(planche, *lignes, corriger=None):
    hauts = {}
    for ligne in lignes:
        hauts |= ligne
    lot(planche, [4] * len(lignes), hauts, 96, mini=6, corriger=corriger)
    for k in JETES:
        sprites.pop(k, None)


def boss(nom, planche, noms, echelle, limite=95):
    lot(planche, [3, 3], {f"{nom}-{p}" if p else "_": echelle for p in noms}, 96, mini=6, limite=limite)
    sprites.pop("_", None)
    sans_voisin(*(n for n in sprites if n.startswith(f"{nom}-")), pieds=True)


def mesures(dessins, k=700 / 660):
    """Cadres mesurés sur la planche ramenée à 660 de large."""
    return {n: (a * k, b * k, c * k, d * k, h) for n, (a, b, c, d, h) in dessins.items()}


def sans_fourche(img):
    """La fourche déjà lancée se range à part."""
    img[87:157, 800:966] = 0


def pendant(nom, large, haut, tons):
    """Ce qui pend au plafond, la pointe en bas : contour, corps, reflet."""
    image = np.zeros((haut, large, 4), np.uint8)
    for y in range(haut):
        demi = max(1, round((large / 2 - 1) * (1 - y / haut) ** 0.75 - (y * 7 % 5) / 4))
        milieu = large // 2 + round(np.sin(y / 7) * (large / 14))
        for (ton, retrait, droite) in ((tons[0], 0, 0), (tons[1], 2, 2), (tons[2], 3, demi)):
            if demi - retrait > 0 and milieu + demi - droite > milieu - demi + retrait:
                image[y, max(0, milieu - demi + retrait) : milieu + demi - droite] = (*ton, 255)
    sprites[nom] = (image, large / 2, haut)


def sol(nom, planche, vide, echelle=0.4):
    """Un sol plein jusqu'en bas : le noir de la terre prend la place de ce qui manque."""

    def boucher(img):
        haut = int(np.nonzero(img[..., 3].max(1) > 128)[0][0]) + 60
        bas = img[haut:]
        a = bas[..., 3:] / 255
        bas[..., :3] += np.array(vide) * (1 - a)
        bas[..., 3] = 255

    sprites[nom] = (bande(planche, echelle, 56, corriger=boucher), 0, 0)


# --- Monde 1 : la grange, la cave, la cuisine ------------------------------------------------------

ennemis("N1-grange-ennemis", poses("fourcheur", 0.25), poses("botte", 0.25), JETES, corriger=sans_fourche)
ennemis("N1-cave-ennemis", poses("sporeux", 0.24), poses("mineur", 0.23), JETES)
ennemis("N1-cuisine-ennemis", poses("fourchette", 0.17), poses("tasse", 0.22))
boss("tracteur", "N1-grange-boss", ("repos", "cabre", "fonce", "crache", "lance", "epave"), 0.36)
boss("germe", "N1-cave-boss", ("repos", "branche", "racines", "fouet", "spores", None), 0.29)
boss("essoreuse", "N1-cuisine-boss", ("repos", "tourne", "tourbillon", "ouvert", "couche", "epave"), 0.31, 135)
cadres("N1-cave-boss2", mesures({"germe-epave": (60, 60, 340, 240, 62)}), 64)
cadres("N1-grange-ennemis", mesures({"fourche": (440, 48, 530, 87, 13)}), 24)
cadres(
    "N1-grange-decor",
    mesures(
        {
            "amplis-foin": (12, 8, 203, 226, 138),
            "poutre-lanterne": (215, 8, 276, 226, 150),
            "foin-poule": (279, 18, 420, 226, 124),
            "botte-foin": (309, 56, 382, 98, 22),
            "eolienne": (428, 10, 524, 228, 140),
            "echelle": (538, 8, 652, 228, 150),
            "batterie-foin": (10, 232, 172, 360, 88),
            "brouette-foin": (172, 270, 284, 362, 52),
            "planche-grange": (286, 238, 506, 280, 26),
            "bidon-lait": (296, 286, 342, 360, 44),
            "seaux": (346, 298, 442, 360, 34),
            "barrage-foin": (472, 246, 652, 360, 60),
        }
    ),
    112,
)
cadres(
    "N1-cave-decor",
    mesures(
        {
            "amplis-cave": (14, 8, 160, 226, 138),
            "tonneaux-cave": (172, 44, 292, 188, 94),
            "bocaux": (296, 16, 414, 148, 92),
            "chaudiere-cave": (422, 14, 516, 186, 118),
            "racines-lampe": (512, 6, 656, 186, 120),
            "batterie-cave": (12, 212, 224, 366, 96),
            "champis-cave": (232, 262, 360, 360, 58),
            "caisses-cave": (362, 230, 474, 362, 86),
            "planche-cave": (462, 188, 652, 256, 40),
            "barrage-cave": (480, 266, 652, 362, 60),
        }
    ),
    112,
)
cadres(
    "N1-cuisine-decor",
    mesures(
        {
            "amplis-cuisine": (16, 22, 156, 226, 138),
            "robinet": (164, 10, 328, 224, 150),
            "assiettes": (340, 78, 436, 226, 104),
            "poivrier": (448, 72, 508, 226, 112),
            "poele": (520, 10, 644, 226, 140),
            "batterie-cuisine": (12, 232, 166, 360, 90),
            "grille-pain": (168, 268, 262, 360, 70),
            "cuilleres": (264, 236, 348, 360, 92),
            "planche-cuisine": (348, 294, 512, 344, 32),
            "barrage-cuisine": (514, 242, 650, 362, 66),
        }
    ),
    112,
)
sans_rose("racines-lampe", "champis-cave", "poutre-lanterne")
verre()
sans_voisin("barrage-foin", "batterie-cave", "barrage-cave", "chaudiere-cave", "tracteur-epave")
centrer("fourche", "botte-foin")
sol("sol-grange", "N1-grange-sol2", (26, 16, 12))
sol("sol-cave", "N1-cave-sol", (14, 10, 10))
sol("sol-cuisine", "N1-cuisine-sol2", (10, 14, 34))
pendant("racine-pendue", 24, 58, ((30, 18, 14), (122, 76, 44), (184, 128, 78)))
ecrire_atlas("ferme")
ecrire_ciel("N1-grange-fond", "ciel-grange")
ecrire_ciel("N1-cave-fond", "ciel-cave")
ecrire_ciel("N1-cuisine-fond2", "ciel-cuisine")
sprites.clear()

# --- Monde 2 : la piste de ski, le western ----------------------------------------------------------

ennemis("N2-ski-ennemis", poses("skieur", 0.21), poses("boulette", 0.22), JETES)
ennemis("N2-western-ennemis", poses("cowboy", 0.22), JETES, poses("cavalier", 0.24))
boss("yeti", "N2-ski-boss", ("repos", "leve", "tape", "boule", "souffle", None), 0.32)
boss("jalapeno", "N2-western-boss", ("repos", "tire", "ciel", "lasso", "saute", "epave"), 0.31)
cadres("N2-ski-boss2", mesures({"yeti-epave": (16, 76, 366, 474, 112)}), 64)
cadres(
    "N2-ski-decor",
    mesures(
        {
            "amplis-ski": (12, 10, 166, 226, 138),
            "sapin": (164, 12, 284, 228, 150),
            "telesiege": (285, 4, 372, 224, 156),
            "chalet": (358, 46, 548, 224, 132),
            "statue-glace": (552, 50, 650, 224, 120),
            "batterie-ski": (8, 244, 168, 360, 84),
            "luge": (172, 270, 296, 362, 56),
            "skis": (294, 240, 368, 362, 84),
            "bloc-glace": (370, 262, 546, 360, 62),
            "barrage-ski": (542, 268, 656, 362, 60),
        }
    ),
    112,
)
cadres(
    "N2-western-decor",
    mesures(
        {
            "amplis-ouest": (14, 6, 156, 224, 138),
            "saloon": (166, 12, 354, 220, 158),
            "chateau-eau": (360, 12, 466, 222, 150),
            "cactus-ouest": (472, 38, 556, 220, 112),
            "chapelle": (558, 12, 652, 222, 156),
            "batterie-ouest": (12, 238, 150, 362, 90),
            "chariot-ouest": (154, 240, 292, 362, 92),
            "abreuvoir": (300, 278, 400, 362, 50),
            "planche-ouest": (402, 230, 650, 278, 34),
            "barrage-ouest": (416, 279, 650, 362, 60),
        }
    ),
    112,
)
sans_voisin("telesiege", "sapin", "chalet")
sol("sol-ski", "N2-ski-sol2", (12, 34, 62))
sol("sol-ouest", "N2-western-sol", (40, 14, 12))
pendant("pointe-glace", 24, 54, ((24, 62, 96), (110, 200, 232), (232, 250, 255)))
ecrire_atlas("ouest")
ecrire_ciel("N2-ski-fond", "ciel-ski")
ecrire_ciel("N2-western-fond", "ciel-ouest")
