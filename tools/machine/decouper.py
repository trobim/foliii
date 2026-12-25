"""Découpe les planches dessinées de Popcorn Machine (style dessin animé, choix de Fabio).

    python3 tools/machine/decouper.py <dossier des planches PMK-*.png>

Chaque objet est entouré d'un trait foncé fermé : on enlève le fond uni depuis les bords.
Une image couvre 4/3 de case, centrée sur la case, pour que tous les objets gardent leur échelle.
"""

import sys
from pathlib import Path

import cv2
import numpy as np

SOURCES = Path(sys.argv[1])
SORTIE = Path(__file__).resolve().parents[2] / "apps/machine/src/images"
ENCRE = np.array([18, 32, 58], np.float32)  # bleu, vert, rouge
COTE = 540
PLANCHES = {
    "objets-1": ["torche", "miroir", "miroir2", "prisme", "rouge", "bleu", "loupe", "glace",
                 "caisse", "caisse2", "marmite", None],
    "objets-2": [None] * 11 + ["marmite2"],
    "persos-1": [None] * 4 + ["trou1", "trou2"] + [None] * 6,
    "persos-2": ["jaune", "grain-rouge", "grain-bleu", "popcorn", None, None, "flaque", "etoile",
                 "joie", "pense", "triste", "chocolat"],
}


def detourer(img: np.ndarray, fond: np.ndarray) -> np.ndarray:
    """`fond` : ce qui ressemble au fond ; seul ce qui touche le bord disparaît."""
    masque = np.zeros((img.shape[0] + 2, img.shape[1] + 2), np.uint8)
    libre = np.where(fond, 255, 0).astype(np.uint8)
    libre[[0, -1]] = 255
    libre[:, [0, -1]] = 255
    cv2.floodFill(libre, masque, (0, 0), 128)
    dehors = (libre == 128).astype(np.uint8)
    dehors = 1 - cv2.morphologyEx(1 - dehors, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    # Les miettes (bout d'étoile, trace d'ombre) partent avec le fond.
    n, coins, mesures, _ = cv2.connectedComponentsWithStats(1 - dehors)
    for k in range(1, n):
        if mesures[k, cv2.CC_STAT_AREA] < 900:
            dehors[coins == k] = 1
    # Le bord du trait mélange l'encre et le fond : l'encre seule, plus ou moins transparente.
    bord = (cv2.dilate(dehors, np.ones((7, 7), np.uint8)) == 1) & (dehors == 0)
    teinte = np.median(img[dehors == 1], axis=0).astype(np.float32)
    ecart = teinte - ENCRE
    part = ((teinte - img.astype(np.float32)) @ ecart) / (ecart @ ecart)
    alpha = np.where(dehors == 1, 0, 1).astype(np.float32)
    alpha[bord] = np.clip(part[bord] * 1.1, 0, 1)
    sortie = img.astype(np.float32)
    sortie[bord] = ENCRE
    sortie[dehors == 1] = ENCRE
    return np.dstack([sortie, alpha * 255]).astype(np.uint8)


def ecrire(nom: str, img: np.ndarray, taille: tuple[int, int], qualite: int = 88) -> None:
    alpha = img.shape[2] == 4
    if alpha:  # moyenne pondérée par la transparence, sinon les bords s'assombrissent
        a = img[..., 3:].astype(np.float32) / 255
        c = cv2.resize(img[..., :3] * a, taille, interpolation=cv2.INTER_AREA)
        a = cv2.resize(a, taille, interpolation=cv2.INTER_AREA)[..., None]
        img = np.dstack([c / np.maximum(a, 1e-3), a * 255]).clip(0, 255).astype(np.uint8)
    else:
        img = cv2.resize(img, taille, interpolation=cv2.INTER_AREA)
    cv2.imwrite(str(SORTIE / f"{nom}.webp"), img, [cv2.IMWRITE_WEBP_QUALITY, qualite])


SORTIE.mkdir(parents=True, exist_ok=True)
for planche, noms in PLANCHES.items():
    img = cv2.imread(str(SOURCES / f"PMK-{planche}.png"))
    h, w = img.shape[0] / 3, img.shape[1] / 4
    for i, nom in enumerate(noms):
        if not nom:
            continue
        x, y = int((i % 4 + 0.5) * w), int((i // 4 + 0.5) * h)
        cote = COTE
        if i > 7 and planche == "persos-2":  # les cochons dépassent de leur case
            y, cote = y - 42, 590
        bout = img[y - cote // 2 : y + cote // 2, x - cote // 2 : x + cote // 2]
        b, v, r = (bout[..., k].astype(int) for k in range(3))
        ecrire(nom, detourer(bout, (v - r > 28) & (v - b > 14)), (288, 288))

# Le décor du plateau : nuage et champignons, posés sur un fond uni.
ciel = cv2.imread(str(SOURCES / "PMK-ciel-large.png"))
for nom, (x0, y0, x1, y1), large in (
    ("nuage", (625, 1300, 1080, 1480), 360),
    ("champignons", (2285, 1196, 2700, 1515), 360),
):
    bout = ciel[y0:y1, x0:x1]
    b, v, r = (bout[..., k].astype(int) for k in range(3))
    jaune = (r > 185) & (v > 150) & (b < 150)
    bleu = (abs(r - 143) < 14) & (abs(v - 205) < 14) & (abs(b - 238) < 14)
    ecrire(nom, detourer(bout, jaune | bleu), (large, round(large * (y1 - y0) / (x1 - x0))))
carte = cv2.imread(str(SOURCES / "PMK-carte-1.png"))
ecrire("carte", carte, (1200, 2150), 80)
