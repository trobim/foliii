"""Prépare la carte sans fin de Popcorn Steam.

    python3 tools/steam/carte.py <dossier des planches> .

Les planches sont dans les fichiers du projet, `popcorn-steam/planches` : ST-L-<monde> (un monde)
et ST-LJ-<a>-<b> (le passage : le haut du monde a, en bas, se fond dans le bas du monde b).
Le téléphone debout reçoit la bande du milieu, où passe la voie. Demande numpy, Pillow et scipy.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

SOURCE, RACINE = Path(sys.argv[1]), Path(sys.argv[2])
SORTIE = RACINE / "apps/steam/src/images/carte"
SORTIE.mkdir(parents=True, exist_ok=True)
MONDES = ["village", "ciel", "serre"]
L, H = 2400, 1792
MILIEU = H // 2
BANDE = 1000


def lire(nom):
    img = Image.open(SOURCE / f"{nom}.png").convert("RGB").resize((L, H), Image.LANCZOS)
    return np.asarray(img).astype(np.float32)


def recoudre(a, loin=190):
    """Gemini laisse parfois un trait droit au milieu du passage : l'écart de couleur entre ses
    deux bords se répartit au-dessus et au-dessous."""
    saut = np.median(a[MILIEU + 3 : MILIEU + 11], 0) - np.median(a[MILIEU - 11 : MILIEU - 3], 0)
    saut = ndimage.gaussian_filter1d(ndimage.median_filter(saut, (81, 1)), 30, axis=0)
    y = np.arange(H) - MILIEU + 0.5
    part = np.sign(-y) * 0.5 * np.clip(1 - np.abs(y) / loin, 0, 1) ** 2
    a = a + part[:, None, None] * saut[None]
    bord = ndimage.gaussian_filter1d(a, 3, axis=0)
    fin = np.clip(1 - np.abs(y) / 5, 0, 1)[:, None, None]
    return a * (1 - fin) + bord * fin


passages = {
    a: recoudre(lire(f"ST-LJ-{a}-{b}")) for a, b in zip(MONDES, MONDES[1:] + MONDES[:1], strict=True)
}
# De 1 au bord du paysage à 0 vers son milieu : la part du passage.
part = np.clip((0.44 - np.arange(MILIEU) / H) / 0.12, 0, 1)
part = (part * part * (3 - 2 * part))[:, None, None]
for k, monde in enumerate(MONDES):
    a = lire(f"ST-L-{monde}")
    a[:MILIEU] = a[:MILIEU] * (1 - part) + passages[monde][MILIEU:] * part
    a[MILIEU:] = a[MILIEU:] * (1 - part[::-1]) + passages[MONDES[k - 1]][:MILIEU] * part[::-1]
    image = Image.fromarray(a.clip(0, 255).round().astype(np.uint8))
    image.save(SORTIE / f"{monde}-large.webp", quality=74, method=6)
    x = (L - BANDE) // 2
    image.crop((x, 0, x + BANDE, H)).save(SORTIE / f"{monde}.webp", quality=78, method=6)
