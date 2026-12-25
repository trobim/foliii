"""Découpe les planches Gemini du monde 2, niveau 2, les pirates (même usage que decouper.py).

    python3 tools/metal/pirates.py <dossier des planches> apps/metal/src/rendu/images

Sorties : pirates.png, ciel-pirates.png et ../pirates.json.
"""

from PIL import Image

from planches import bande, cadres, centrer, ecrire_atlas, ecrire_ciel, lot, sprites, teinter

def sans_mot(img):
    """Le « POOF » écrit au-dessus d'un canon."""
    img[660:772, 812:915, 3] = 0


hauts = {f"flibustier-{p}": 0.235 for p in ("a", "b", "attaque", "aie")}
hauts |= {f"matelot-{p}": 0.235 for p in ("balance", "balance-b", "a", "aie")}
hauts |= {f"canonnier-{p}": 0.245 for p in ("a", "b", "attaque", "aie")}
lot("W2-ennemis", [4, 4, 4], hauts, 96, "pieds", corriger=sans_mot, mini=6)
poses = ("repos", "arme", "lance", "ordre", "furieux", "epave")
lot("W2-boss", [3, 3], {f"capitaine-{p}": 0.32 for p in poses}, 96, "pieds", mini=6)
lot(
    "W2-proche",
    [5, 5],
    {"mat": 142, "amplis-pont": 126, "pile-tonneaux": 108, "cabine-pont": 104, "lanterne-pont": 112}
    | {"coffre": 54, "canon-pont": 56, "barre": 76, "pile-boulets": 44, "cordages": 44},
    112,
    limite=55,
)
lot(
    "W2-milieu",
    [5, 5],
    {"proue": 156, "vigie": 146, "palmiers": 140, "mat-casse": 134, "phare": 168}
    | {"barque": 54, "recif": 78, "bouee": 66, "ancre": 70, "epaves": 52},
    112,
)
cadres(
    "W2-divers",
    {
        "planche-pendue": (20, 0, 258, 139, 100),
        "radeau-pirate": (262, 48, 404, 143, 58),
        "barricade-pirate": (410, 40, 554, 143, 50),
        "tonneau": (562, 40, 682, 134, 30),
        "bombe-oignon": (590, 145, 656, 206, 24),
        "crochet": (30, 215, 150, 286, 24),
        "boulet-fer": (172, 215, 236, 278, 20),
        "avant-barre": (265, 195, 408, 296, 112),
        "avant-echelles": (420, 172, 537, 296, 130),
        "avant-tonneaux": (558, 213, 684, 292, 92),
    },
    80,
)
teinter(["amplis-pont", "pile-boulets", "canon-pont", "boulet-fer"], 1.4, (12, 12, 14))
teinter(["avant-barre", "avant-echelles", "avant-tonneaux"], 0.6)
centrer("tonneau", "bombe-oignon", "crochet", "boulet-fer")
# Les navires noirs au loin prennent la couleur du large.
sprites["flotte"] = (bande("W2-loin", 0.36, 64), 0, 0)
teinter(["flotte"], 0.75, (16, 58, 66))
sprites["sol-pont"] = (bande("W2-sol", 0.4, 64, bas=530, methode=Image.Quantize.MAXCOVERAGE), 0, 0)
ecrire_atlas("pirates")
ecrire_ciel("W2-fond", "ciel-pirates")
