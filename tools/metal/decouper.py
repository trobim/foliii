"""Découpe les planches Gemini de Popcorn Metal en un seul atlas de sprites.

    python3 tools/metal/decouper.py <dossier des planches> apps/metal/src/rendu/images

Les planches (dessins sur fond magenta) sont rangées dans les fichiers du projet
(popcorn-metal/planches), pas dans le repo. Sorties : atlas.png, ciel.png, titre.png et
../atlas.json (rectangle et point d'ancrage « pieds » de chaque image).
Demande Pillow et numpy.
"""

import numpy as np
from PIL import Image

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


def medaillon(img, cx, cy, rayon, fond):
    """Portrait de la barre du haut : la tête dans un anneau d'acier riveté, dont elle dépasse."""
    cote, c, r = 48, 23.5, 18
    ech = r / rayon
    marge = round(c / ech)
    # La planche peut finir avant le médaillon : on agrandit la toile.
    toile = np.pad(img, ((marge, marge), (marge, marge), (0, 0)))
    cadre = 2 * marge + max(4, round(1 / ech))
    tete = reduire(toile, (cx, cy, cx + cadre, cy + cadre), ech)[:cote, :cote]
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
# Le corps sans arme : une planche de quatre poses, redessinées chacune à son échelle.
CORPS = {
    "popcorn": (0.1861, 0.2004, 0.1947, 0.1918),
    "chocolat": (0.2215, 0.2243, 0.2135, 0.2055),
}
# L'arme et ses deux pattes : redressement (degrés), échelle, et le pivot, à l'épaule, en
# pixels du jeu depuis le coin de l'image. Le jeu la tourne à l'angle du stick.
ARMES = {"popcorn": (-9, 0.118, (18, 12)), "chocolat": (0, 0.0615, (22, 9))}
for heros in ("popcorn", "chocolat"):
    img = detourer(f"MS-{heros}")
    boites = ranger(morceaux(img, 8), [4, 4])
    # Le grand portrait de l'écran de choix.
    grand = palette([reduire(img, boites[0], 0.5)], 64)[0]
    SORTIE.mkdir(parents=True, exist_ok=True)
    Image.fromarray(grand).save(SORTIE / f"{heros}.png", optimize=True)
    tete = (190, 113, 66, (120, 44, 40)) if heros == "popcorn" else (172, 112, 66, (70, 78, 104))
    ajouter([f"{heros}-portrait"], [medaillon(img, *tete)])
    ko = sans_poussiere(reduire(img, boites[7], HAUTEUR_HEROS / (boites[0][3] - boites[0][1])))
    corps = detourer(f"VIS-{heros}-corps")
    images = [
        sans_poussiere(reduire(corps, b, e))
        for b, e in zip(ranger(morceaux(corps, 4), [4]), CORPS[heros])
    ]
    penche, echelle, pivot = ARMES[heros]
    arme = Image.fromarray(np.clip(detourer(f"VIS-{heros}-arme"), 0, 255).astype(np.uint8), "RGBA")
    arme = np.asarray(arme.rotate(penche, resample=Image.Resampling.BICUBIC)).astype(np.float32)
    images.append(sans_poussiere(reduire(arme, morceaux(arme, 1)[0], echelle)))
    images.append(ko)
    palette(images, 72)
    ajouter([f"{heros}-{p}" for p in ("repos", "course1", "course3", "saut")], images[:4], "tete")
    ajouter([f"{heros}-ko"], images[5:])
    sprites[f"{heros}-arme"] = (images[4], *pivot)

# Mimou et Poupi : hauteur du corps (flamme et cornes comprises), arme, portrait, puis l'échelle de
# leur élan (ruée, glissade) et du héros sonné, dessinés plus grands sur leur planche.
NOUVEAUX = {
    "mimou": (72, (-13, 0.07, (17, 20)), (566, 330, 186, (120, 44, 40)), 0.104, 260),
    "poupi": (75, (-8, 0.056, (12, 18)), (500, 330, 186, (40, 74, 104)), 0.132, 300),
}
for heros, (haut, (penche, echelle, pivot), tete, action, grand) in NOUVEAUX.items():
    img = detourer(f"MH-{heros}-plein")
    boite = morceaux(img, 1)[0]
    plein = palette([reduire(img, boite, grand / (boite[3] - boite[1]))], 64)[0]
    Image.fromarray(plein).save(SORTIE / f"{heros}.png", optimize=True)
    ajouter([f"{heros}-portrait"], [medaillon(img, *tete)])
    corps = detourer(f"MH-{heros}-corps")
    boites = ranger(morceaux(corps, 4), [4])
    ech = haut / (boites[0][3] - boites[0][1])
    images = [sans_poussiere(reduire(corps, b, ech)) for b in boites]
    actions = detourer(f"MH-{heros}-actions")
    images += [
        sans_poussiere(reduire(actions, b, action))
        for b in sorted(morceaux(actions, 2))
    ]
    arme = Image.fromarray(np.clip(detourer(f"MH-{heros}-arme"), 0, 255).astype(np.uint8), "RGBA")
    arme = np.asarray(arme.rotate(penche, resample=Image.Resampling.BICUBIC)).astype(np.float32)
    images.append(sans_poussiere(reduire(arme, morceaux(arme, 1)[0], echelle)))
    palette(images, 80)
    ajouter([f"{heros}-{p}" for p in ("repos", "course1", "course3", "saut")], images[:4], "tete")
    ajouter([f"{heros}-elan", f"{heros}-ko"], images[4:6])
    sprites[f"{heros}-arme"] = (images[6], *pivot)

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
