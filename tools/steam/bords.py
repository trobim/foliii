"""Prolonge les paysages des niveaux de Popcorn Steam : en haut et en bas (écran debout), à gauche et à droite (couché).

python3 tools/steam/bords.py <dossier des planches SV-* et SL-*> .
À lancer après decouper.py : le bord se fond dans le dessin du niveau. Les tailles sont celles de src/images.ts.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

SOURCE = Path(sys.argv[1])
TERRAINS = Path(sys.argv[2]) / "apps/steam/src/images/terrains"
LARGE, HAUTEUR = 2752, 1536
DEBOUT, HAUT, BAS, COTE, FONDU = 1536, 440, 400, 416, 60
COUCHE, RACCORD = 1276, 60
# De combien agrandir les planches larges pour retrouver l'échelle du niveau.
ECHELLES = {
    "village-deux": (1.21, 1.08),
    "ciel": (1.164, 1.079),
    "ciel-boucle": (1.118, 1.056),
    "ciel-deux": (1.21, 1.13),
    "serre": (1.034, 1),
    "serre-boucle": (1.12, 1),
    "serre-deux": (1.048, 1),
}
# De combien écarter encore le côté gauche, pour que rien ne soit coupé par le raccord.
ECARTS = {"serre-boucle": 110, "village-deux": 90}


def fondre(neuf, ancien, part):
    """`part` : de 0 (le bord neuf) à 1 (le dessin du niveau)."""
    return neuf + (ancien - neuf) * part


def accorder(cote, neuf, base, distance):
    """La couleur du sol, la même des deux côtés du raccord : l'écart s'efface en s'éloignant."""
    ecart = ndimage.gaussian_filter1d(np.median(base - neuf, axis=1), 90, axis=0)
    return cote + ecart[:, None] * np.clip(1 - distance / 700, 0, 1)[None, :, None]


def lire(chemin, taille=None):
    image = Image.open(chemin).convert("RGB")
    if taille and image.size != taille:
        image = image.resize(taille, Image.LANCZOS)
    return np.asarray(image).astype(np.float32)


def ecrire(a, nom):
    image = Image.fromarray(a.round().clip(0, 255).astype(np.uint8))
    image.save(TERRAINS / f"{nom}.webp", quality=80, method=6)


raccord = np.linspace(0, 1, RACCORD, dtype=np.float32)
pente = np.linspace(0, 1, FONDU, dtype=np.float32)
for monde in ["village", "ciel", "serre"]:
    for dessin in ["", "-boucle", "-deux"]:
        nom = monde + dessin
        base = lire(TERRAINS / f"{nom}.webp")
        x = (LARGE - DEBOUT) // 2
        haut = lire(SOURCE / f"SV-{nom}.png", (DEBOUT, 2752))
        if nom == "serre-boucle":
            # Une dalle de trop collée à la route : le dessin prolongé, lui, est juste.
            bas, bord = 300, 200
            masque = np.minimum(1, np.arange(bas)[::-1, None] / FONDU)
            masque = masque * np.clip((np.arange(DEBOUT) - bord) / FONDU, 0, 1)
            masque = masque * np.clip((DEBOUT - bord - np.arange(DEBOUT)) / FONDU, 0, 1)
            coin = base[:bas, x : x + DEBOUT]
            coin += (haut[HAUT : HAUT + bas] - coin) * masque[..., None]
            ecrire(base, nom)
        milieu = base[:, x : x + DEBOUT]
        dessus = haut[: HAUT + FONDU].copy()
        dessus[HAUT:] = fondre(dessus[HAUT:], milieu[:FONDU], pente[:, None, None])
        fin = HAUT + HAUTEUR
        dessous = haut[fin - FONDU : fin + BAS].copy()
        dessous[:FONDU] = fondre(dessous[:FONDU], milieu[-FONDU:], pente[::-1, None, None])
        ecrire(np.concatenate([dessus, dessous]), f"{nom}-debout")

        # Gemini repeint tout, un peu plus serré : on garde ses côtés, remis à l'échelle du niveau,
        # et le dessin du niveau au milieu. Le raccord passe sur le sol, entre la route et les maisons.
        tout = LARGE + 2 * COTE
        ex, ey = ECHELLES.get(nom, (1.1, 1))
        neuf = Image.open(SOURCE / f"SL-{nom}.png").convert("RGB")
        neuf = neuf.resize((round(tout * ex), round(HAUTEUR * ey)), Image.LANCZOS)
        marge = (neuf.width - tout) // 2
        neuf = np.asarray(neuf).astype(np.float32)[:HAUTEUR]
        ecart = marge + ECARTS.get(nom, 0)
        gauche = neuf[:, ecart : ecart + COUCHE].copy()
        bord = COUCHE - COTE
        loin = np.arange(COUCHE)
        gauche = accorder(
            gauche, gauche[:, -RACCORD:], base[:, bord - RACCORD : bord], loin[::-1]
        )
        gauche[:, -RACCORD:] = fondre(
            gauche[:, -RACCORD:], base[:, bord - RACCORD : bord], raccord[None, :, None]
        )
        droite = neuf[:, marge + tout - COUCHE : marge + tout].copy()
        droite = accorder(
            droite, droite[:, :RACCORD], base[:, LARGE - bord : LARGE - bord + RACCORD], loin
        )
        droite[:, :RACCORD] = fondre(
            droite[:, :RACCORD],
            base[:, LARGE - bord : LARGE - bord + RACCORD],
            raccord[None, ::-1, None],
        )
        ecrire(np.concatenate([gauche, droite], axis=1), f"{nom}-couche")
