"""Découpe les planches Gemini du monde 3, la mer (même usage que decouper.py).

    python3 tools/metal/mer.py <dossier des planches> apps/metal/src/rendu/images

Ses huit niveaux partagent tout. Sorties : mer.png, ciel-mer.png, ciel-abysses.png et ../mer.json.
"""

from planches import bande, cadres, centrer, ecrire_atlas, ecrire_ciel, lot, nettoyer, sans_voisin, sprites, teinter

VIOLET = {"limite": 170, "seuil": 90}


def mixte(planche, rangs, hauts, violets):
    """Seuls les dessins violets gardent leur violet : les autres ont un bord plus propre sans."""
    lot(planche, rangs, hauts, 112, **VIOLET)
    garde = {n: sprites[n] for n in violets}
    lot(planche, rangs, hauts, 112)
    sprites.update(garde)


hauts = {f"requin-{p}": 0.27 for p in ("a", "b", "attaque", "aie")}
hauts |= {f"plongeur-{p}": 0.2 for p in ("a", "b", "attaque", "aie")}
hauts |= {f"meduse-{p}": 0.22 for p in ("a", "b", "attaque", "aie")}
lot("W7-ennemis", [4, 4, 4], hauts, 112, "centre", mini=6)
hauts = {f"crabe-{p}": 0.215 for p in ("a", "b", "attaque", "aie")}
hauts |= {f"ballon-{p}": 0.25 for p in ("a", "b", "gonfle", "aie")}
hauts |= {f"mine-{p}": 0.2 for p in ("dort", "a", "attaque", "aie")}
lot("W7-ennemis2", [4, 4, 4], hauts, 112, "centre", mini=6, **VIOLET)
poses = ("repos", "leve", "frappe", "crache", "furieux", "epave")
lot("W7-boss", [3, 3], {f"kraken-{p}": 0.32 for p in poses}, 96, "centre", mini=6)
cadres(
    "W7-boss2",
    {
        "pince-repos": (12, 21, 247, 243, 112),
        "pince-leve": (253, 8, 475, 244, 119),
        "pince-saute": (500, 5, 656, 190, 92),
        "pince-epave": (450, 209, 692, 376, 84),
        "commandant-repos": (22, 261, 257, 382, 60),
        "commandant-tire": (22, 386, 257, 506, 60),
        "commandant-pique": (268, 349, 450, 506, 78),
        "commandant-epave": (464, 378, 684, 515, 66),
    },
    96,
    **VIOLET,
)
# Les cinq boss arrivés ensuite, un au bout de chaque niveau qui n'en avait pas.
hauts = {f"tortue-{p}": 0.3 for p in ("repos", "boule", "ouverte", "epave")}
lot("B7-boss3", [4, 4], hauts | {f"rien-{k}": 0.1 for k in range(4)}, 112, "centre", mini=6)
cadres(
    "B7-murene",
    {
        "murene-repos": (20, 10, 228, 254, 112),
        "murene-pret": (232, 10, 420, 254, 112),
        "murene-tete": (560, 134, 676, 254, 54),
        "murene-corps": (150, 280, 216, 350, 30),
        "murene-epave": (362, 352, 676, 500, 72),
    },
    80,
)
hauts = {f"rutabaga-{p}": 0.33 for p in ("repos", "tourne", "frappe", "epave")}
hauts |= {f"baleine-{p}": 0.37 for p in ("repos", "avale", "jet", "epave")}
lot("B7-boss4", [4, 4], hauts, 128, "centre", mini=6, **VIOLET)
poses = ("repos", "eteinte", "mord", "flash", "furieux", "epave")
lot("B7-boss5", [3, 3], {f"baudroie-{p}": 0.3 for p in poses}, 96, "centre", mini=6)
for k in range(4):
    del sprites[f"rien-{k}"]
sans_voisin("murene-pret", "murene-tete", "rutabaga-repos", "rutabaga-tourne", "rutabaga-frappe")
sans_voisin("baleine-repos", "baleine-avale", "baleine-jet", "baleine-epave")
mixte(
    "W7-proche",
    [5, 5],
    {"amplis-coraux": 134, "corail-orange": 116, "maison-bidons": 126, "varech": 134, "lampe-abysse": 124}
    | {"perle-geante": 66, "corail-tubes": 64, "coffre-mais": 62, "ancre-rouille": 68, "anemones": 56},
    ["corail-tubes"],
)
mixte(
    "W7-proche2",
    [5, 5],
    {"proue-carotte": 142, "mat-dechire": 142, "fumeur": 124, "cristaux-mer": 106, "colonne-fenouil": 132}
    | {"tonneaux-mer": 62, "huitre-lueur": 62, "oeufs-fenouil": 62, "canon-corail": 62, "scaphandre": 70},
    ["oeufs-fenouil"],
)
mixte(
    "W7-milieu",
    [5, 5],
    {"arche-corail": 132, "cuve-hublot": 142, "algues-hautes": 156, "corail-bleu": 140, "phare-englouti": 156}
    | {"barque-mer": 60, "corail-cerveau": 66, "bancs-poissons": 52, "coquillage": 62, "etoiles-mer": 48},
    ["arche-corail", "corail-bleu", "etoiles-mer"],
)
cadres(
    "W7-divers",
    {
        "nenuphar-pendu": (26, 82, 266, 275, 150),
        "tortue": (26, 170, 266, 275, 82),
        "barricade-mer": (296, 150, 504, 247, 58),
        "source-bulles": (478, 61, 568, 144, 38),
        "boule-pics": (586, 39, 684, 144, 38),
        "harpon": (26, 312, 178, 347, 9),
        "torpille": (204, 312, 324, 353, 14),
        "avant-algues": (344, 247, 430, 376, 118),
        "avant-coraux": (446, 261, 556, 376, 104),
        "avant-ancre": (564, 247, 680, 376, 112),
    },
    80,
    **VIOLET,
)
cadres(
    "W7-vehicule",
    {
        "sous-marin": (20, 137, 178, 285, 100),
    },
    80,
)
teinter(["avant-algues", "avant-coraux", "avant-ancre"], 0.6)
# Des miettes du dessin d'à côté.
nettoyer("mat-dechire", "fumeur", "proue-carotte", "corail-tubes", "coquillage", "oeufs-fenouil", "maison-bidons")
centrer("harpon", "torpille", "boule-pics", "bancs-poissons")
sprites["fonds-marins"] = (bande("W7-loin", 0.42, 64, bas=700), 0, 0)
teinter(["fonds-marins"], 0.9, (6, 30, 40))
sprites["sol-mer"] = (bande("W7-sol", 0.4, 64), 0, 0)
teinter(["sol-mer"], 0.86, (0, 6, 14))
ecrire_atlas("mer")
ecrire_ciel("W7-fond", "ciel-mer")
ecrire_ciel("W7-fond2", "ciel-abysses")
