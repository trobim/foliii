"""Fabrique les images de Popcorn Machine à partir des rendus Gemini.

    python3 tools/machine/decouper.py DOSSIER_DES_RENDUS

Les rendus restent hors du dépôt : fichiers du projet, popcorn-machine/sources/rendus.
"""
import sys
from pathlib import Path

import cv2
import numpy as np

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parents[2] / "apps/machine/src/images"

# La planche d'objets, sur fond magenta : (x, y, x2, y2) pour une planche de 1376 x 768, et la largeur voulue.
OBJETS = {
    "loupe": (50, 25, 278, 382, 250),
    "seau": (330, 90, 600, 318, 290),
    "rampe": (628, 155, 1110, 248, 600),
    "ressort": (1134, 70, 1322, 334, 190),
    "miroir": (126, 404, 198, 738, 60),
    "porte": (380, 386, 556, 738, 90),
    "grain": (748, 460, 922, 688, 120),
    "glace": (1074, 458, 1300, 692, 190),
}


def ecrire(nom, im, q):
    cv2.imwrite(str(OUT / f"{nom}.webp"), im, [cv2.IMWRITE_WEBP_QUALITY, q])


def sans_fond(bloc):
    """Le magenta devient transparent, même à travers le verre, et ne teinte pas les bords."""
    b, v, r = (bloc[..., i].astype(np.float32) for i in range(3))
    trop = np.clip(np.minimum(r, b) - v, 0, 255)
    fond = float(np.percentile(trop, 99))
    a = np.clip(1.06 - 1.12 * trop / fond, 0, 1)
    clair = np.dstack([np.minimum(b, np.maximum(v * 1.35, b - trop)), v, r - trop * (r < b + 60)])
    k = np.maximum(a, 0.08)[..., None]
    pur = np.array([255, 0, 255], np.float32)
    couleur = np.where(a[..., None] > 0.97, clair, (bloc - (1 - k) * pur) / k)
    return np.dstack([couleur.clip(0, 255), a * 255]).astype(np.uint8)


E = 1.5  # pixels d'image pour un pixel de jeu


def scene(nom):
    return cv2.resize(cv2.imread(str(SRC / f"{nom}.png")), (2688, 1152), interpolation=cv2.INTER_AREA)


def retoucher(nuit, jour):
    """La fenêtre à carreaux vient de la salle éclairée ; le carré sombre autour de Popcorn s'en va."""
    m = np.zeros(nuit.shape[:2], np.uint8)
    arche = [(334 + 73 * np.cos(a), 118 - 77 * np.sin(a)) for a in np.linspace(0, np.pi, 30)]
    cv2.fillPoly(m, [(np.array([(407, 232), *arche, (261, 232)]) * E).astype(np.int32)], 255)
    m = cv2.GaussianBlur(m, (0, 0), 1).astype(np.float32)[..., None] / 255
    im = nuit * (1 - m) + jour * [0.8, 0.84, 0.9] * m

    x, y, x2, y2 = (int(v * E) for v in (278, 462, 506, 624))
    bloc = nuit[y:y2, x:x2]
    g = np.zeros(bloc.shape[:2], np.uint8)
    cv2.grabCut(bloc, g, (18, 34, x2 - x - 46, y2 - y - 36), np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_RECT)
    g = np.where((g == 1) | (g == 3), 255, 0).astype(np.uint8)
    _, lab, st, _ = cv2.connectedComponentsWithStats(g)
    g = np.where(lab == 1 + np.argmax(st[1:, 4]), 255, 0).astype(np.uint8)
    g = cv2.morphologyEx(g, cv2.MORPH_CLOSE, np.ones((13, 13)))
    # Son ombre au sol reste : on ne repeint le mur que loin du plancher.
    mur = np.median(im[int(425 * E) : int(458 * E), x:x2], axis=0)[None]
    pente = np.linspace(1, 0, y2 - y, dtype=np.float32)[:, None] ** 0.4
    bord = np.minimum(1, np.minimum(np.arange(x2 - x), np.arange(x2 - x)[::-1]) / 12).astype(np.float32)[None]
    k = ((1 - cv2.GaussianBlur(cv2.dilate(g, np.ones((3, 3))), (0, 0), 1.2) / 255) * pente * bord)[..., None]
    im[y:y2, x:x2] = im[y:y2, x:x2] * (1 - k) + mur * k
    return im.clip(0, 255).astype(np.uint8)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    planche = cv2.imread(str(SRC / "PMD-objets-1.png"))
    e = planche.shape[1] / 1376
    for nom, (x, y, x2, y2, large) in OBJETS.items():
        im = sans_fond(planche[int(y * e) : int(y2 * e), int(x * e) : int(x2 * e)])
        ys, xs = np.where(im[..., 3] > 40)
        im = im[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
        k = large / im.shape[1]
        im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
        if nom == "glace":
            im[..., 2] = np.minimum(im[..., 2], (im[..., 1] * 0.86).astype(np.uint8))
        ecrire(nom, im, 88)
        print(nom, im.shape[1], im.shape[0])
    # Trois grains sautés, pris dans le bouquet de la poêle.
    pop = cv2.imread(str(SRC / "PMC-pop.png"))
    for i, (x, y, x2, y2) in enumerate(((1188, 262, 1216, 288), (1203, 318, 1230, 346), (1172, 297, 1199, 323))):
        bloc = pop[y * 2 : y2 * 2, x * 2 : x2 * 2]
        m = cv2.morphologyEx((bloc.min(2) > 90).astype(np.uint8) * 255, cv2.MORPH_CLOSE, np.ones((9, 9)))
        _, lab, st, _ = cv2.connectedComponentsWithStats(m)
        m = np.where(lab == 1 + np.argmax(st[1:, 4]), 255, 0).astype(np.uint8)
        ecrire(f"mais{i + 1}", np.dstack([bloc, cv2.GaussianBlur(m, (0, 0), 1)]), 88)
    nuit, jour = scene("PMD-nuit-2"), scene("PME-jour-1")
    ecrire("nuit", retoucher(nuit, jour), 86)
    ecrire("jour", jour, 86)
