"""Découpe les planches Gemini du monde 8, la fête foraine (même usage que decouper.py).

    python3 tools/metal/fete.py <dossier des planches> apps/metal/src/rendu/images

Ses huit niveaux partagent tout. Sorties : fete.png, ciel-fete.png, ciel-manoir.png,
ciel-cirque.png et ../fete.json.
"""

import numpy as np
from planches import (
    ajouter,
    bande,
    cadres,
    centrer,
    detourer,
    ecrire_atlas,
    ecrire_ciel,
    lot,
    nettoyer,
    palette,
    reduire,
    sans_poussiere,
    sans_voisin,
    sprites,
    teinter,
)


def sans_rose(img):
    """Le halo rose d'une ampoule ou d'une flamme : ce n'est que le fond qui déteint."""
    r, g, b, a = (img[..., k] for k in range(4))
    img[(r > 130) & (np.abs(b - g) < 26) & (r - g > 60) & (b > 40) & (a > 0) & (a < 250)] = 0


def poses(*noms):
    return [f"{n}-{p}" for n in noms for p in ("a", "b", "attaque", "aie")]


lot("W12-ennemis", [4, 4, 4], {n: 0.27 for n in poses("autotampon", "choufleur", "echassier")}, 112, mini=6)
lot("W12-ennemis2", [4, 4, 4], {n: 0.26 for n in poses("diablotin", "esprit", "artificier")}, 112, mini=6)
lot("W12-monture", [2, 2], {f"nacelle-rail-{p}": 0.27 for p in ("a", "b", "monte", "descend")}, 48)
LOYAL = ("repos", "fouet", "claque", "chapeau", "furieux", "vieux")
lot("W12-boss", [3, 3], {f"loyal-{p}": 0.31 for p in LOYAL}, 96, mini=6)
lot(
    "W12-boss2",
    [4, 4],
    {f"avocat-{p}": 0.31 for p in ("repos", "vise", "fonce", "epave")}
    | {f"costaud-{p}": 0.33 for p in ("repos", "leve", "masse", "epave")},
    112,
    mini=6,
)
lot(
    "W12-boss3",
    [4, 4],
    {f"comte-{p}": 0.32 for p in ("repos", "rit", "vole", "epave")}
    | {f"patisson-{p}": 0.35 for p in ("repos", "brille", "roule", "epave")},
    112,
    mini=6,
    limite=125,
)
lot(
    "W12-boss4",
    [3, 3],
    {f"clown-{p}": 0.36 for p in ("repos", "jongle", "tarte")}
    | {"hommecanon-repos": 0.36, "homme-vole": 38, "homme-boule": 34},
    112,
    mini=6,
)
lot(
    "W12-boss5",
    [4, 4],
    {f"voyante-{p}": 0.32 for p in ("repos", "boule", "cartes", "epave")}
    | {f"loyal-{p}": 0.35 for p in ("cheval", "saute", "colombes", "epave")},
    112,
    mini=6,
)
lot(
    "W12-boss6",
    [2, 2],
    {"clown-epave": 0.36, "clown-lance": 0.36, "hommecanon-epave": 0.36, "hommecanon-pret": 0.36},
    96,
    mini=6,
)
lot(
    "W12-milieu",
    [5, 5],
    {"roue-loin": 176, "grand-huit": 168, "tente-loin": 130, "toboggan": 160, "chaises": 160}
    | {"manege": 128, "piste-autos": 100, "maison-monstre": 128, "_stands": 122, "rail-loin": 48},
    96,
)
lot(
    "W12-proche",
    [5, 5],
    {"amplis-fete": 138, "lampadaire-fete": 150, "tente-fete": 150, "force": 142, "stand-tir": 124}
    | {"_chariot": 90, "_barbe": 90, "guichet": 108, "batterie-fete": 92, "cheval-bois": 104},
    128,
    corriger=sans_rose,
)
lot("W12-chariot", [2], {"chariot-popcorn": 104, "barbe-papa": 104}, 96)
lot(
    "W12-proche2",
    [5, 5],
    {"miroir": 126, "horloge-fete": 130, "mat-echelle": 150, "roulotte": 122, "rideau-fete": 150}
    | {"podium": 50, "coffre-magie": 72, "cercle-feu": 84, "orgue-fete": 90, "lots": 56},
    128,
    corriger=sans_rose,
)
cadres(
    "W12-divers",
    {
        "auvent": (12, 40, 290, 112, 30),
        "rail-fete": (320, 58, 676, 108, 22),
        "barrage-fete": (28, 136, 308, 246, 60),
        "trampoline": (358, 160, 540, 240, 30),
        "gondole": (572, 140, 676, 246, 60),
        "petard": (38, 262, 126, 358, 26),
        "tarte-creme": (146, 276, 256, 358, 20),
        "noyau": (290, 272, 360, 358, 28),
        "avant-guirlande": (414, 250, 700, 391, 130),
    },
    96,
)
cadres("W12-boss5", {"carte-tarot": (429, 200, 455, 234, 24), "colombe": (518, 272, 555, 309, 22)}, 48)
cadres("W12-boss3", {"flamme-bleue": (360, 121, 430, 163, 20)}, 32)


def haltere():
    """La barre du costaud, sans ses poings."""
    img = detourer("W12-boss2")[448:572, 296:686].copy()
    barre = img[:, 100:104].copy()
    img[:, 104:284] = barre[:, :1]
    y = np.nonzero(img[..., 3] > 0)[0]
    return sans_poussiere(reduire(img, (0, int(y.min()), img.shape[1], int(y.max()) + 1), 0.22), 6)


def auto_vide():
    """L'auto tamponneuse des tomates, sans tomate."""
    img = sprites["autotampon-a"][0].copy()
    h, l = img.shape[:2]
    img[: round(h * 0.52)] = 0
    return sans_poussiere(img, 20)


def canon_vide():
    """Le canon une fois son petit pois parti : le haut du fût vient de l'épave, où il est dégagé."""
    img, fut = sprites["hommecanon-pret"][0].copy(), sprites["hommecanon-epave"][0]
    img[:72, :88] = 0
    img[50:72, :88] = fut[51:73, 8:96]
    img[46:50, 44:88] = fut[47:51, 52:96]
    return img


sans_voisin(*(n for n in sprites if n.split("-")[0] in ("loyal", "costaud", "comte", "patisson", "clown", "avocat")))
sans_voisin("clown-lance", "loyal-colombes", "loyal-chapeau", "loyal-fouet", "avocat-epave", "costaud-masse", pieds=True)
sans_voisin("tente-loin", "chaises")
sprites["clown-lance"][0][:, 116:] = 0
# Ces deux-là regardent à gauche : tous les boss sont rangés tournés vers la droite.
for n in ("hommecanon-repos", "clown-tarte"):
    image, x, h = sprites[n]
    sprites[n] = (image[:, ::-1].copy(), image.shape[1] - x, h)
sprites["hommecanon-vide"] = (canon_vide(), *sprites["hommecanon-pret"][1:])
nettoyer("hommecanon-vide", "comte-vole")
# Il est vexé, pas en morceaux : il salue et s'en va.
del sprites["loyal-vieux"]
ajouter(["haltere", "auto-vide"], palette([haltere(), auto_vide()], 64))
# Ses quatre stands, en deux paires ; le cinquième morceau vient du grand huit.
stands = sprites["_stands"][0]
ajouter(["stands-loin", "stands-loin2"], [stands[:56, 50:], stands[60:, :108]])
del sprites["_stands"], sprites["_chariot"], sprites["_barbe"]
centrer("petard", "tarte-creme", "noyau", "carte-tarot", "colombe", "flamme-bleue", "haltere", "homme-boule", "homme-vole")
teinter(["avant-guirlande"], 0.8)


def fond_sombre(img):
    """Derrière les poutres, la planche laisse voir le fond magenta : la nuit prend sa place."""
    haut = int(np.nonzero(img[..., 3].max(1) > 128)[0][0]) + 70
    bas = img[haut:]
    a = bas[..., 3:] / 255
    bas[..., :3] += np.array([16, 14, 44]) * (1 - a)
    bas[..., 3] = 255
    # Le rose des planches du fond vire au bleu nuit.
    rose = (bas[..., 0] > bas[..., 1] + 40) & (bas[..., 2] > bas[..., 1] + 20)
    bas[rose, :3] = (22, 20, 58)


sprites["fete-loin"] = (bande("W12-loin", 0.55, 32, bas=478, limite=150), 0, 0)
sprites["sol-fete"] = (bande("W12-sol", 0.4, 64, corriger=fond_sombre), 0, 0)
teinter(["sol-fete"], 0.82)
# Le comte est presque noir, dans un manoir presque noir.
teinter([f"comte-{p}" for p in ("repos", "rit", "vole", "epave")], 1.35, (18, 6, 30))
ecrire_atlas("fete")
ecrire_ciel("W12-fond", "ciel-fete")
ecrire_ciel("W12-fond2", "ciel-manoir")
ecrire_ciel("W12-fond3", "ciel-cirque")
