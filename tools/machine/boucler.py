"""Fait boucler la carte : une bande peinte relie la neige du haut au potager du bas.

    python3 tools/machine/boucler.py <carte PMK-carte-1.png> <raccord PMN-raccord-2.png>

Le raccord montre 550 pixels du bas de la carte, 500 de bande, puis 550 du haut de la carte.
"""

import sys
from pathlib import Path

import cv2
import numpy as np

L, H, BORD, BANDE, FONDU = 1200, 2150, 550, 500, 110
SORTIE = Path(__file__).resolve().parents[2] / "apps/machine/src/images/carte.webp"
carte = cv2.resize(cv2.imread(sys.argv[1]), (L, H), interpolation=cv2.INTER_AREA).astype(np.float32)
raccord = cv2.imread(sys.argv[2])
raccord = cv2.resize(raccord, (L, 2 * BORD + BANDE), interpolation=cv2.INTER_AREA).astype(np.float32)


def recaler(bout: np.ndarray, modele: np.ndarray) -> np.ndarray:
    """Le rendu bouge de quelques pixels : on le remet exactement sur la carte."""
    gris = [cv2.cvtColor(i.astype(np.uint8), cv2.COLOR_BGR2GRAY) for i in (modele, bout)]
    pli = np.eye(2, 3, dtype=np.float32)
    _, pli = cv2.findTransformECC(gris[0], gris[1], pli, cv2.MOTION_AFFINE)
    print("recalage", pli.round(3).tolist())
    return pli


haut = recaler(raccord[:BORD], carte[-BORD:])
bas = recaler(raccord[-BORD:], carte[:BORD])
# Du recalage du haut à celui du bas, en douceur, ligne par ligne.
yy, xx = np.mgrid[0 : 2 * BORD + BANDE, 0:L].astype(np.float32)
part = np.clip((yy - BORD) / BANDE, 0, 1)
yb = yy - BORD - BANDE
fx = (haut[0, 0] * xx + haut[0, 1] * yy + haut[0, 2]) * (1 - part) + (
    bas[0, 0] * xx + bas[0, 1] * yb + bas[0, 2]
) * part
fy = (haut[1, 0] * xx + haut[1, 1] * yy + haut[1, 2]) * (1 - part) + (
    bas[1, 0] * xx + bas[1, 1] * yb + bas[1, 2] + BORD + BANDE
) * part
raccord = cv2.remap(raccord, fx, fy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)

image = np.zeros((BANDE + H, L, 3), np.float32)
image[BANDE:] = carte
image[:BANDE] = raccord[BORD : BORD + BANDE]
fondu = np.linspace(0, 1, FONDU, dtype=np.float32)[:, None, None]
image[-FONDU:] = carte[-FONDU:] * (1 - fondu) + raccord[BORD - FONDU : BORD] * fondu
suite = raccord[BORD + BANDE : BORD + BANDE + FONDU]
image[BANDE : BANDE + FONDU] = suite * (1 - fondu) + carte[:FONDU] * fondu
cv2.imwrite(str(SORTIE), image.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 80])
cv2.imwrite("/tmp/w/boucle.png", np.vstack([image, image])[1800:3500].clip(0, 255).astype(np.uint8))
