"""Découpe les planches Gemini du monde 5, la ville néon (même usage que decouper.py).

    python3 tools/metal/neon.py <dossier des planches> apps/metal/src/rendu/images

Ses huit niveaux partagent tout. Sorties : neon.png, ciel-neon.png, ciel-neon-aube.png et ../neon.json.
"""

from planches import (
    bande,
    cadres,
    centrer,
    ecrire_atlas,
    ecrire_ciel,
    lot,
    nettoyer,
    sans_voisin,
    sprites,
    teinter,
)

VIOLET = {"limite": 170, "seuil": 90}

hauts = {f"robodis-{p}": 0.25 for p in ("a", "b", "attaque", "aie")}
hauts |= {f"ninja-{p}": 0.24 for p in ("a", "b", "attaque", "aie")}
hauts |= {f"helico-{p}": 0.21 for p in ("a", "b", "attaque", "aie")}
lot("W9-ennemis", [4, 4, 4], hauts, 112, "centre", mini=6)
cadres(
    "W9-ennemis2",
    {
        "emeutier-a": (44, 24, 162, 170, 58),
        "emeutier-b": (212, 24, 346, 170, 58),
        "emeutier-attaque": (380, 2, 512, 170, 70),
        "emeutier-aie": (554, 2, 694, 170, 66),
        "viseur-a": (60, 180, 176, 346, 62),
        "viseur-b": (220, 180, 350, 346, 60),
        "viseur-attaque": (392, 180, 520, 346, 60),
        "viseur-aie": (554, 180, 698, 346, 58),
        "skateur-a": (36, 366, 160, 518, 58),
        "skateur-b": (210, 366, 334, 518, 58),
        "skateur-attaque": (384, 360, 506, 514, 60),
        "skateur-aie": (534, 366, 672, 518, 58),
    },
    112,
    **VIOLET,
)
poses = ("repos", "leve", "frappe", "missiles", "furieux", "epave")
lot("W9-boss", [3, 3], {f"robochou-{p}": 0.36 for p in poses}, 96, "centre", mini=6)
cadres(
    "W9-boss2",
    {
        "sensei-repos": (30, 6, 180, 258, 122),
        "sensei-lance": (188, 6, 354, 258, 122),
        "sensei-file": (356, 14, 542, 258, 116),
        "sensei-epave": (540, 40, 692, 260, 104),
        "helichou-repos": (6, 268, 196, 450, 88),
        "helichou-phare": (190, 276, 352, 452, 90),
        "helichou-largue": (358, 266, 530, 450, 88),
        "helichou-epave": (534, 298, 694, 506, 102),
    },
    112,
)
cadres(
    "W9-boss3",
    {
        "sumo-repos": (20, 4, 202, 224, 118),
        "sumo-leve": (208, 4, 374, 224, 120),
        "sumo-charge": (366, 18, 548, 224, 110),
        "sumo-epave": (554, 30, 692, 226, 104),
        "metro-repos": (20, 228, 340, 366, 92),
        "metro-ouvre": (334, 228, 684, 366, 92),
        "metro-fonce": (16, 374, 334, 512, 92),
        "metro-epave": (358, 370, 688, 514, 96),
    },
    112,
)
cadres(
    "W9-boss4",
    {
        "dragster-repos": (20, 18, 320, 140, 78),
        "dragster-cabre": (320, 14, 622, 142, 82),
        "dragster-pneus": (28, 148, 326, 262, 74),
        "dragster-epave": (348, 144, 688, 270, 82),
        "araignee-repos": (22, 276, 188, 500, 122),
        "araignee-charge": (192, 276, 356, 500, 122),
        "araignee-griffes": (358, 276, 544, 500, 122),
        "araignee-epave": (544, 288, 694, 508, 116),
    },
    112,
)
poses = ("repos", "mixe", "basse", "disque", "furieux", "epave")
lot("W9-boss5", [3, 3], {f"dj-{p}": 0.35 for p in poses}, 96, "centre", mini=6)
lot(
    "W9-milieu",
    [5, 5],
    {"immeuble": 176, "immeuble-carotte": 168, "tour-anneau": 172, "portique-neon": 132, "grue-neon": 168}
    | {"camion-vole": 72, "echoppe": 66, "rame": 62, "jardinet": 72, "haut-parleurs": 92},
    112,
    **VIOLET,
)
lot(
    "W9-proche",
    [5, 5],
    {"amplis-neon": 138, "reverbere": 140, "enseigne-chou": 108, "cabine-jungle": 126, "distributeur": 122}
    | {"stand-ramen": 82, "scooter": 68, "caisses-ruelle": 58, "batterie-neon": 74, "bouche-vapeur": 62},
    128,
)
cadres(
    "W9-proche2",
    {
        "citerne-toit": (14, 4, 142, 246, 146),
        "antennes": (156, 8, 310, 236, 140),
        "tourniquet": (308, 50, 416, 232, 100),
        "bras-robot": (406, 20, 574, 230, 124),
        "cuve-navet": (578, 16, 690, 232, 132),
        "climatiseur": (12, 262, 170, 380, 66),
        "banc-plante": (174, 276, 302, 382, 58),
        "console-neon": (306, 238, 440, 380, 80),
        "pneus-gyro": (442, 232, 542, 382, 78),
        "coffre-robot": (546, 250, 692, 382, 70),
    },
    128,
)
cadres(
    "W9-divers",
    {
        "passerelle-neon": (12, 24, 342, 84, 34),
        "barrage-pneus": (232, 118, 416, 200, 58),
        "fourgon": (434, 106, 570, 200, 44),
        "transfo": (584, 84, 686, 198, 58),
        "etoile-ninja": (18, 222, 116, 334, 20),
        "missile": (126, 252, 248, 306, 18),
        "grenade-pousse": (272, 242, 336, 316, 22),
        "avant-conduits": (356, 214, 542, 372, 118),
        "avant-lanterne": (532, 222, 692, 346, 92),
    },
    96,
    **VIOLET,
)
cadres(
    "W9-monture",
    {
        "moto-a": (14, 30, 328, 176, 58),
        "moto-b": (350, 30, 674, 176, 58),
        "moto-saute": (14, 222, 348, 370, 60),
        "moto-assis": (370, 222, 690, 370, 60),
    },
    96,
    **VIOLET,
)
teinter(["avant-conduits", "avant-lanterne"], 0.7)
nettoyer("bras-robot", "coffre-robot", "climatiseur", "banc-plante", "tourniquet", "transfo", "helichou-phare")
sans_voisin("helichou-repos", "helichou-largue", "araignee-griffes", "araignee-charge", "sumo-charge", "sumo-leve")
sans_voisin("sumo-repos", "metro-fonce", "metro-repos", "metro-ouvre", "dragster-repos", "dragster-epave", "viseur-attaque")
sans_voisin("sensei-lance", "sensei-repos", "sensei-file", "viseur-aie", "stand-ramen")
centrer("etoile-ninja", "missile", "grenade-pousse")
sprites["ville-loin"] = (bande("W9-loin", 0.55, 48, bas=600), 0, 0)
sprites["sol-neon"] = (bande("W9-sol", 0.4, 64), 0, 0)
ecrire_atlas("neon")
ecrire_ciel("W9-fond", "ciel-neon")
ecrire_ciel("W9-fond2", "ciel-neon-aube")
