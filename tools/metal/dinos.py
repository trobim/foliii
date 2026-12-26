"""Découpe les planches Gemini du monde 4, les dinosaures (même usage que decouper.py).

    python3 tools/metal/dinos.py <dossier des planches> apps/metal/src/rendu/images

Ses huit niveaux partagent tout. Sorties : dinos.png, ciel-dinos.png, ciel-dinos-nuit.png et ../dinos.json.
"""

from planches import bande, cadres, centrer, ecrire_atlas, ecrire_ciel, lot, nettoyer, sans_voisin, sprites, teinter

VIOLET = {"limite": 170, "seuil": 90}

hauts = {f"raptor-{p}": 0.27 for p in ("a", "b", "attaque", "aie")}
hauts |= {f"ptero-{p}": 0.24 for p in ("a", "b", "attaque", "aie")}
hauts |= {f"oeuf-{p}": 0.23 for p in ("dort", "a", "attaque", "aie")}
lot("W8-ennemis", [4, 4, 4], hauts, 112, "centre", mini=6)
hauts = {f"ankylo-{p}": 0.27 for p in ("a", "b", "boule", "aie")}
hauts |= {f"cracheur-{p}": 0.25 for p in ("a", "b", "attaque", "aie")}
hauts |= {f"stego-{p}": 0.27 for p in ("a", "b", "attaque", "aie")}
lot("W8-ennemis2", [4, 4, 4], hauts, 112, "centre", mini=6)
poses = ("repos", "rugit", "mord", "leve", "furieux", "perdu")
lot("W8-boss", [3, 3], {f"trex-{p}": 0.36 for p in poses}, 96, "centre", mini=6)
# Sur sa planche, le furieux a des racines à la place des pattes : on colore plutôt celui qui attend.
del sprites["trex-perdu"]
sprites["trex-furieux"] = (sprites["trex-repos"][0].copy(), *sprites["trex-repos"][1:])
teinter(["trex-furieux"], 1.1, (46, 14, -10))
lot("W8-epave", [1], {"trex-epave": 132}, 64, "centre", mini=6)
hauts = {f"trice-{p}": 0.36 for p in ("repos", "gratte", "galop", "epave")}
hauts |= {f"reine-{p}": 0.36 for p in ("repos", "bat", "pique", "epave")}
lot("W8-boss2", [4, 4], hauts, 112, "centre", mini=6, **VIOLET)
# Les cinq boss arrivés ensuite, un au bout de chaque niveau qui n'en avait pas.
hauts = {f"rhubarbe-{p}": 0.3 for p in ("repos", "pret", "bond", "epave")}
lot("B8-boss3", [4, 4], hauts | {f"rien-{k}": 0.1 for k in range(4)}, 112, "centre", mini=6)
poses = ("repos", "lance", "court", "frappe", "furieux", "epave")
lot("B8-maman", [3, 3], {f"maman-{p}": 0.29 for p in poses}, 96, "centre", mini=6)
hauts = {f"diplo-{p}": 0.34 for p in ("repos", "pret", "frappe", "epave")}
hauts |= {f"spino-{p}": 0.37 for p in ("repos", "court", "rugit", "epave")}
lot("B8-boss4", [4, 4], hauts, 128, "centre", mini=6)
poses = ("repos", "souffle", "crache", "leve", "furieux", "epave")
lot("B8-mammouth", [3, 3], {f"mammouth-{p}": 0.32 for p in poses}, 96, "centre", mini=6)
for k in range(4):
    del sprites[f"rien-{k}"]
sans_voisin("rhubarbe-pret", "rhubarbe-bond", "rhubarbe-epave", "maman-frappe", "mammouth-crache")
sans_voisin("spino-repos", "spino-court", "spino-rugit", "spino-epave", "diplo-epave")
sans_voisin("diplo-repos", "diplo-pret", "diplo-frappe", pieds=True)
lot(
    "W8-proche",
    [5, 5],
    {"amplis-jungle": 134, "fougere-geante": 140, "roche-fossile": 112, "ambre": 104, "palmier": 146}
    | {"nid": 54, "coquille-cassee": 44, "fleurs": 70, "batterie-os": 76, "rochers-mousse": 58},
    112,
)
lot(
    "W8-proche2",
    [5, 5],
    {"pic-lave": 138, "arbre-brule": 134, "arche-cotes": 122, "totem-carotte": 138, "tour-guet": 138}
    | {"butte-fumante": 74, "torche-os": 78, "flaque-goudron": 36, "petit-ambre": 52, "chariot-mais": 66},
    112,
)
lot(
    "W8-milieu",
    [5, 5],
    {"arche-roche": 150, "chute-eau": 172, "palmeraie": 172, "champignon": 150, "hutte-feuilles": 104}
    | {"diplo-poireau": 84, "ammonite": 64, "mare-roseaux": 50, "tronc": 54, "petites-fougeres": 58},
    112,
)
cadres(
    "W8-divers",
    {
        "dalle-lianes": (20, 0, 236, 156, 140),
        "os-pont": (258, 50, 488, 112, 34),
        "barricade-os": (506, 18, 680, 134, 58),
        "geyser-roche": (412, 136, 540, 218, 26),
        "rocher-roule": (570, 150, 674, 260, 44),
        "oeuf-tombe": (46, 210, 100, 268, 22),
        "etoile-feu": (140, 252, 194, 306, 27),
        "ile-mousse": (256, 128, 392, 200, 58),
        "avant-palme": (262, 206, 386, 326, 118),
        "avant-lianes": (396, 226, 550, 326, 92),
    },
    80,
)
cadres("W8-milieu", {"champi-bond": (430, 28, 580, 252, 60)}, 48)
cadres(
    "W8-monture",
    {
        "monture-a": (4, 196, 182, 322, 54),
        "monture-b": (184, 196, 362, 322, 54),
        "monture-saute": (366, 140, 536, 304, 72),
        "monture-assis": (524, 190, 680, 322, 60),
    },
    80,
)
teinter(["avant-palme", "avant-lianes"], 0.6)
# La monture est bleue : au milieu des légumes verts, on voit tout de suite que c'est une amie.
for pose in ("a", "b", "saute", "assis"):
    image = sprites[f"monture-{pose}"][0]
    r, v, b = (image[..., k].astype(int) for k in range(3))
    peau = (v > r + 6) & (v > b + 12)
    image[..., 0][peau] = (b * 0.7 + r * 0.2)[peau]
    image[..., 1][peau] = (v * 0.86)[peau]
    image[..., 2][peau] = (v * 1.12 + 14).clip(0, 255)[peau]
# Des miettes du dessin d'à côté.
nettoyer("champignon", "palmier", "roche-fossile", "pic-lave", "hutte-feuilles", "fougere-geante", "totem-carotte", "tour-guet")
nettoyer("arbre-brule", "ambre", "arche-cotes", "chute-eau", "diplo-poireau", "monture-a", "monture-b", "monture-saute")
nettoyer("chariot-mais", "fleurs", "petit-ambre", "trice-gratte", "trice-galop", "reine-bat", "raptor-attaque")
nettoyer("petites-fougeres", "tronc", "avant-lianes", "etoile-feu", "ile-mousse", "champi-bond")
# Le dos du voisin dépasse à gauche de l'épave.
sprites["trice-epave"][0][:50, :27] = 0
centrer("reine-pique", "ankylo-boule", "rocher-roule", "oeuf-tombe", "etoile-feu")
# Le geyser qui aide est bleu, celui qui brûle a gardé sa lave ; le petit champignon fait rebondir.
roche = sprites["geyser-roche"][0].copy()
chaud = roche[..., 0].astype(int) - roche[..., 2] > 90
roche[chaud, :3] = roche[chaud][:, [2, 1, 0]]
sprites["geyser-bleu"] = (roche, *sprites["geyser-roche"][1:])
teinter(["geyser-bleu"], 1, (0, 22, 34))
sprites["jungle-loin"] = (bande("W8-loin", 0.55, 64, bas=566), 0, 0)
teinter(["jungle-loin"], 0.8, (8, 14, 16))
teinter(["amplis-jungle"], 1.35, (6, 8, 6))
sprites["sol-dinos"] = (bande("W8-sol", 0.4, 64), 0, 0)
# La nuit et près du volcan : la même terre, brûlée, sans son herbe vive.
cendre = sprites["sol-dinos"][0].copy()
r, v, b = (cendre[..., k].astype(float) for k in range(3))
herbe = v > r + 8
cendre[..., 0] = r * 0.62 + herbe * v * 0.3
cendre[..., 1] = v * (0.6 - herbe * 0.2)
cendre[..., 2] = b * 0.7 + herbe * v * 0.26
sprites["sol-cendre"] = (cendre, 0, 0)
ecrire_atlas("dinos")
ecrire_ciel("W8-fond", "ciel-dinos")
ecrire_ciel("W8-fond3", "ciel-dinos-nuit")
