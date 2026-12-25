"""Découpe les planches Gemini de Popcorn Metal en un seul atlas de sprites.

    python3 tools/metal/decouper.py <dossier des planches> apps/metal/src/rendu/images

Les planches (dessins sur fond magenta) sont rangées dans les fichiers du projet
(popcorn-metal/planches), pas dans le repo. Sorties : atlas.png, ciel.png, titre.png et
../atlas.json (rectangle et point d'ancrage « pieds » de chaque image).
Demande Pillow et numpy.
"""

import numpy as np
from PIL import Image, ImageDraw

from planches import (
    SORTIE,
    ajouter,
    detourer,
    ecrire_atlas,
    ecrire_ciel,
    morceaux,
    palette,
    ranger,
    reduire,
    sans_poussiere,
    sprites,
)


def minigun_en_diagonale(img):
    """La pose en diagonale de Popcorn a reçu un tube au lieu de sa mitraillette : on efface le
    tube et on y pose, tournés, les canons de la pose « tir en l'air »."""
    toile = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), "RGBA")
    canons = toile.crop((872, 352, 942, 494))
    tube = [(590, 545), (600, 521), (612, 519), (640, 488), (670, 450), (685, 436), (745, 460)]
    tube += [(745, 516), (700, 520), (668, 540), (636, 554), (612, 584), (596, 580)]
    ImageDraw.Draw(toile).polygon(tube, fill=(0, 0, 0, 0))
    # Rotation autour du bas des canons, posé à la base du tube.
    grand = Image.new("RGBA", toile.size)
    grand.paste(canons, (596 - 35, 562 - 138))
    grand = grand.rotate(-53, resample=Image.Resampling.NEAREST, center=(596, 562))
    toile.alpha_composite(grand)
    return np.asarray(toile).astype(np.float32)


def medaillon(img, cx, cy, rayon, fond):
    """Portrait de la barre du haut : la tête dans un anneau d'acier riveté, dont elle dépasse."""
    cote, c, r = 48, 23.5, 18
    ech = r / rayon
    marge = round(c / ech)
    # La planche peut finir avant le médaillon : on agrandit la toile.
    toile = np.pad(img, ((marge, marge), (marge, marge), (0, 0)))
    tete = reduire(toile, (cx, cy, cx + 2 * marge + 4, cy + 2 * marge + 4), ech)[:cote, :cote]
    y, x = np.mgrid[:cote, :cote]
    d = np.hypot(x - c, y - c)
    m = np.zeros((cote, cote, 4), np.uint8)
    lumiere = (c - x) + (c - y)
    m[d < 23.6] = (*NUIT, 255)
    m[d < 22.4] = (104, 112, 128, 255)
    m[(d < 22.4) & (lumiere > 10)] = (164, 174, 188, 255)
    m[(d < 22.4) & (lumiere < -14)] = (66, 70, 86, 255)
    m[d < 19.4] = (*NUIT, 255)
    m[d < r] = (*fond, 255)
    m[(d < r) & (y > c + 5)] = (*(v * 3 // 4 for v in fond), 255)
    for angle in range(45, 360, 90):
        u, v = c + 20.9 * np.cos(np.radians(angle)), c + 20.9 * np.sin(np.radians(angle))
        m[np.hypot(x - u, y - v) < 1.6] = (*NUIT, 255)
        m[np.hypot(x - u + 0.5, y - v + 0.5) < 0.9] = (226, 230, 236, 255)
    # En bas la tête reste dans l'anneau ; en haut, oreilles et crête passent devant.
    devant = (tete[..., 3] > 0) & ((d < r) | ((y < c - 4) & (abs(x - c) < 18)))
    m[devant] = tete[devant]
    return m


NUIT = (20, 13, 20)
ZONE_MARQUE = (slice(112, 129), slice(176, 228))
HAUTEUR_HEROS = 64
# Pose, planche, milieu des pattes (x, y), hauteur du corps sans l'arme.
VERS_LE_BAS = {
    "popcorn": [
        ("diagonale-bas", "MS4-popcorn-diagonale-bas", 455, 840, 537),
        ("bas", "MS4-popcorn-bas", 461, 840, 537),
    ],
    "chocolat": [
        ("diagonale-bas", "MS4-chocolat-diagonale-bas", 410, 840, 577),
        ("bas", "MS5-chocolat-bas", 500, 840, 626),
    ],
}
POSES = ["repos", "course1", "course2", "course3", "saut", "diagonale", "haut", "ko"]
for heros in ("popcorn", "chocolat"):
    img = detourer(f"MS-{heros}")
    boites = ranger(morceaux(img, 8), [4, 4])
    ech = HAUTEUR_HEROS / (boites[0][3] - boites[0][1])
    images = [sans_poussiere(reduire(img, b, ech)) for b in boites]
    # Le grand portrait de l'écran de choix.
    grand = palette([reduire(img, boites[0], 0.5)], 64)[0]
    SORTIE.mkdir(parents=True, exist_ok=True)
    Image.fromarray(grand).save(SORTIE / f"{heros}.png", optimize=True)
    if heros == "popcorn":
        images[5] = sans_poussiere(reduire(minigun_en_diagonale(img), boites[5], ech))
    tete = (190, 113, 66, (120, 44, 40)) if heros == "popcorn" else (172, 112, 66, (70, 78, 104))
    ajouter([f"{heros}-portrait"], [medaillon(img, *tete)])
    # Viser vers le bas : une planche par pose, ancrée aux pattes (le canon descend plus bas).
    coins = []
    for n, (pose, planche, x, y, corps) in enumerate(VERS_LE_BAS[heros]):
        dessin = detourer(planche)
        boite = morceaux(dessin, 1)[0]
        e = HAUTEUR_HEROS / corps
        images.append(reduire(dessin, boite, e))
        VERS_LE_BAS[heros][n] = (pose, planche, round(x * e), round(y * e), corps)
        coins.append((round(boite[0] * e), round(boite[1] * e)))
    palette(images, 56)
    noms = [f"{heros}-{p}" for p in POSES]
    ajouter(noms[:5], images[:5], "tete")
    ajouter(noms[5:7], images[5:7], "pieds")
    ajouter(noms[7:], images[7:8])
    for (pose, _, x, y, _), i, (gauche, haut) in zip(VERS_LE_BAS[heros], images[8:], coins):
        sprites[f"{heros}-{pose}"] = (i, x - gauche, y - haut)

img = detourer("MS-ennemis")
boites = ranger(morceaux(img, 12), [4, 4, 4])
for n, (nom, haut) in enumerate((("patate", 44), ("pois", 58), ("tomate", 46))):
    lot = boites[n * 4 : n * 4 + 4]
    ech = haut / (lot[0][3] - lot[0][1])
    images = palette([sans_poussiere(reduire(img, b, ech)) for b in lot], 40)
    # Dessinés tournés vers la droite, comme les héros : le jeu les retourne.
    ajouter([f"{nom}-{p}" for p in ("a", "b", "attaque", "aie")], images, "pieds")

img = detourer("MS2-tank")
boites = ranger(morceaux(img, 4), [2, 2])
ech = 104 / (boites[0][3] - boites[0][1])
ajouter(
    ["tank-canon", "tank-mortier", "tank-abime", "tank-epave"],
    palette([reduire(img, b, ech) for b in boites], 56),
    "pieds",
)

img = detourer("MS-effets")
# La dernière fumée est en miettes : sa boîte est donnée à la main.
boites = ranger(morceaux(img, 16) + [(1208, 84, 1292, 236)], [6, 6, 5])
hauts = [30, 52, 84, 64, 52, 40, 12, 12, 13, 9, 26, 24, 26, 30, 36, 36, 30]
images = [reduire(img, b, h / (b[3] - b[1])) for b, h in zip(boites, hauts)]
for lot in (images[:6], images[6:12], images[12:16]):
    palette(lot, 48)
noms = [f"explosion-{n}" for n in range(1, 7)]
noms += ["mais-1", "mais-2", "roquette", "petit-pois", "boulet", "flamme"]
ajouter(noms, images[:12], "milieu")
ajouter(["carotte", "mais-dore", "caisse", "caisse-cassee"], images[12:16])

# La jauge de rage : la guitare couchée, manche à droite.
x0, y0, x1, y1 = boites[16]
guitare = Image.fromarray(np.clip(img[y0:y1, x0:x1], 0, 255).astype(np.uint8), "RGBA")
guitare = guitare.rotate(-26, resample=Image.Resampling.BICUBIC, expand=True)
boite = guitare.getchannel("A").point(lambda a: 255 * (a > 128)).getbbox()
couchee = np.asarray(guitare).astype(np.float32)
couchee = sans_poussiere(reduire(couchee, boite, 120 / (boite[2] - boite[0])))
couchee = palette([couchee], 40)[0]
# La même, chauffée : du noir au blanc en passant par le rouge, l'orange et le jaune.
clarte = couchee[..., :3].max(-1).astype(np.float32)
paliers = [0, 38, 80, 130, 190, 255]
feu = [(20, 13, 20), (120, 26, 20), (214, 62, 22), (250, 134, 30), (255, 214, 92), (255, 246, 206)]
brulante = np.dstack([np.interp(clarte, paliers, [c[k] for c in feu]) for k in range(3)])
brulante = np.dstack([brulante, couchee[..., 3]]).astype(np.uint8)
ajouter(["guitare", "guitare-feu"], [couchee, brulante])

img = detourer("MS-decor")
boites = ranger(morceaux(img, 12), [4, 4, 4])
noms = ["arbre-1", "epouvantail-feu", "epouvantail", "arbre-2"]
noms += ["bac-feu", "bac-choux", "brouette", "sacs", "cloture", "planche", "caisses", "panneau"]
hauts = [190, 104, 96, 156, 50, 42, 44, 30, 52, 62, 70, 58]
images = [reduire(img, b, h / (b[3] - b[1])) for b, h in zip(boites, hauts)]
ajouter(noms, palette(images, 64))

# Le décor enrichi : bâtiments, légumes géants, jardin de concert.
RICHE = {
    "MS6-batiments": ([2, 2], {"cabane": 128, "moulin": 176, "serre": 122, "portail": 104}),
    "MS6-legumes": (
        [5, 5],
        {"tournesol": 112, "rames": 116, "carotte-geante": 92, "arche": 82, "champignons": 88}
        | {"citrouilles": 56, "chou-geant": 46, "compost": 50, "bulbes": 42, "mais-seche": 78},
    ),
    "MS6-metal": (
        [5, 5],
        {"amplis": 108, "lampadaire": 112, "puits": 86, "banniere": 104, "projecteur": 118}
        | {"guitare-plantee": 62, "tonneaux": 44, "muret": 42, "tombe": 50, "foin": 66},
    ),
}
for planche, (rangs, hauts) in RICHE.items():
    img = detourer(planche)
    if planche == "MS6-metal":
        # Une plaque unie à la place du gribouillis de marque sur l'ampli.
        img[ZONE_MARQUE] = (56, 47, 60, 255)
    boites = ranger(morceaux(img, sum(rangs)), rangs)
    lot = [reduire(img, b, h / (b[3] - b[1])) for b, h in zip(boites, hauts.values())]
    # Des miettes de la ronce voisine tombent dans la boîte de la carotte.
    lot = [sans_poussiere(i, 60 if n == "carotte-geante" else 5) for n, i in zip(hauts, lot)]
    ajouter(hauts, palette(lot, 96))

img = detourer("MS-avant")
boites = ranger(morceaux(img, 6), [3, 3])
noms = ["avant-feuille", "avant-poteau", "avant-ronces", None, "avant-chou", "avant-fourche"]
hauts = [150, 170, 120, 180, 120, 170]
images = [reduire(img, b, h / (b[3] - b[1])) for b, h in zip(boites, hauts)]
ajouter(noms, palette(images, 16))

# Collines et terre : toute la largeur de la planche, pour se répéter.
img = detourer("MS-collines", 4)
haut = int(np.nonzero(img[..., 3].max(1) > 128)[0][0])
sprites["collines"] = (*[palette([reduire(img, (0, haut, 1376, 620), 0.5)], 64, Image.Quantize.MAXCOVERAGE)[0]], 0, 0)
# Le lointain, noyé dans la brume pour rester derrière le jeu.
img = detourer("MS6-horizon", 4)
haut = int(np.nonzero(img[..., 3].max(1) > 128)[0][0])
horizon = reduire(img, (0, haut, 1376, 668), 0.36)
plein = horizon[..., 3:] > 0
chaud = horizon[..., :1].astype(int) > horizon[..., 2:3].astype(int) + 40
brume = np.where(chaud, horizon[..., :3], horizon[..., :3] * 0.72 + np.array([88, 116, 136]) * 0.28)
horizon[..., :3] = brume.astype(np.uint8) * plein
sprites["horizon"] = (palette([horizon], 48)[0], 0, 0)
img = detourer("MS-sol")
haut = int(np.nonzero(img[..., 3].max(1) > 128)[0][0])
sprites["sol"] = (*[palette([reduire(img, (0, haut, 1376, 560), 0.4)], 40)[0]], 0, 0)

ecrire_atlas("atlas")
ecrire_ciel("MS-ciel", "ciel")

img = detourer("MS-titre")
ys, xs = np.nonzero(img[..., 3] > 128)
boite = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
titre = palette([reduire(img, boite, 0.5)], 64)[0]
Image.fromarray(titre).save(SORTIE / "titre.png", optimize=True)
