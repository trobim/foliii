"""Outils communs pour découper les planches Gemini de Popcorn Metal (voir decouper.py, serre.py, grotte.py,
frigo.py, volcan.py, train.py, pirates.py, marais.py, usine.py, forteresse.py, espace.py, mer.py, dinos.py).

Les scripts reçoivent le dossier des planches et le dossier des images du jeu.
"""

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

SOURCE, SORTIE = Path(sys.argv[1]), Path(sys.argv[2])


def detourer(nom, seuil=25, limite=95):
    """Rend l'image en RGBA flottant prémultiplié, fond magenta (et ombres magenta) enlevé.
    `limite` : au-delà, c'est du fond ; à monter pour une planche aux dessins violets."""
    a = np.asarray(Image.open(SOURCE / f"{nom}.png").convert("RGB")).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    magenta = np.minimum(r, b) - g
    alpha = np.clip((limite - magenta) / 45, 0, 1)
    # Le bord garde un reflet magenta : on ramène rouge et bleu vers le vert.
    trop = np.clip(magenta - seuil, 0, None)
    rgb = np.stack([r - trop, g, b - trop], -1)
    return np.dstack([rgb * alpha[..., None], alpha * 255])


def morceaux(img, nombre):
    """Boîtes des `nombre` plus gros dessins ; les miettes (flammèches, fumée, ressorts)
    rejoignent le dessin le plus proche."""
    pas = 4
    h, l = img.shape[0] // pas, img.shape[1] // pas
    plein = img[: h * pas, : l * pas, 3].reshape(h, pas, l, pas).max((1, 3)) > 128
    vu = np.zeros_like(plein)
    boites = []
    for y0, x0 in zip(*np.nonzero(plein)):
        if vu[y0, x0]:
            continue
        pile, pts = [(int(y0), int(x0))], []
        vu[y0, x0] = True
        while pile:
            y, x = pile.pop()
            pts.append((y, x))
            for v in range(max(0, y - 1), min(h, y + 2)):
                for u in range(max(0, x - 1), min(l, x + 2)):
                    if plein[v, u] and not vu[v, u]:
                        vu[v, u] = True
                        pile.append((v, u))
        ys, xs = zip(*pts)
        boites.append((len(pts), [min(xs), min(ys), max(xs) + 1, max(ys) + 1]))
    boites.sort(key=lambda b: -b[0])
    gros = [b for _, b in boites[:nombre]]
    for n, m in boites[nombre:]:
        if n < 3:
            continue

        def ecart(g):
            dx = max(g[0] - m[2], m[0] - g[2], 0)
            dy = max(g[1] - m[3], m[1] - g[3], 0)
            return dx + dy

        g = min(gros, key=ecart)
        if ecart(g) < 14:
            g[:] = [min(g[0], m[0]), min(g[1], m[1]), max(g[2], m[2]), max(g[3], m[3])]
    return [tuple(v * pas for v in b) for b in gros]


def ranger(boites, rangs):
    """`rangs` : nombre de dessins attendus par ligne. Vérifie qu'on les a tous."""
    assert len(boites) == sum(rangs), f"{len(boites)} dessins trouvés, {sum(rangs)} attendus : {boites}"
    par_bas = sorted(boites, key=lambda b: (b[1] + b[3]) / 2)
    sortie = []
    for n in rangs:
        ligne, par_bas = par_bas[:n], par_bas[n:]
        sortie += sorted(ligne)
    return sortie


def reduire(img, boite, echelle):
    """Réduit en vrai pixel art : bord franc, pas de demi-transparence."""
    x0, y0, x1, y1 = boite
    l, h = max(1, round((x1 - x0) * echelle)), max(1, round((y1 - y0) * echelle))
    canaux = [
        np.asarray(
            Image.fromarray(img[y0:y1, x0:x1, k]).resize((l, h), Image.Resampling.HAMMING)
        )
        for k in range(4)
    ]
    alpha = canaux[3]
    rgb = np.stack(canaux[:3], -1) / np.clip(alpha / 255, 0.05, None)[..., None]
    # Un peu de contraste : la réduction adoucit les contours noirs.
    rgb = (rgb - 110) * 1.08 + 110
    franc = (alpha > 120) * 255
    return np.dstack([np.clip(rgb, 0, 255) * (franc[..., None] > 0), franc]).astype(np.uint8)


def sans_poussiere(image, mini=14):
    """Efface les points isolés que le détourage laisse autour d'un personnage."""
    reste = image[..., 3] > 0
    for y0, x0 in zip(*np.nonzero(reste)):
        if not reste[y0, x0]:
            continue
        pile, pts = [(int(y0), int(x0))], []
        reste[y0, x0] = False
        while pile:
            y, x = pile.pop()
            pts.append((y, x))
            for v in range(max(0, y - 1), min(reste.shape[0], y + 2)):
                for u in range(max(0, x - 1), min(reste.shape[1], x + 2)):
                    if reste[v, u]:
                        reste[v, u] = False
                        pile.append((v, u))
        if len(pts) < mini:
            for y, x in pts:
                image[y, x] = 0
    ys, xs = np.nonzero(image[..., 3])
    return image[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1].copy()


def palette(images, couleurs, methode=Image.Quantize.MEDIANCUT):
    """Une palette limitée commune à toute une planche, comme sur une borne d'arcade."""
    larg = max(i.shape[1] for i in images)
    pile = np.zeros((sum(i.shape[0] for i in images), larg, 4), np.uint8)
    y = 0
    for i in images:
        pile[y : y + i.shape[0], : i.shape[1]] = i
        y += i.shape[0]
    pal = Image.fromarray(pile[..., :3]).quantize(couleurs, method=methode, dither=Image.Dither.NONE)
    for i in images:
        q = Image.fromarray(i[..., :3]).quantize(palette=pal, dither=Image.Dither.NONE)
        i[..., :3] = np.asarray(q.convert("RGB")) * (i[..., 3:] > 0)
    return images


sprites = {}  # nom -> (image, ancre x, ancre y)


def ajouter(noms, images, ancre="centre"):
    for nom, i in zip(noms, images):
        if nom is None:
            continue
        h, l = i.shape[:2]
        plein = i[..., 3] > 0
        x = l / 2
        if ancre == "tete":
            # Le canon dépasse devant : on s'ancre sur la tête, au-dessus du corps.
            x = np.nonzero(plein[: round(h * 0.28)])[1].mean()
        elif ancre == "pieds":
            x = np.nonzero(plein[round(h * 0.86) :])[1].mean()
        sprites[nom] = (i, round(float(x), 1), h if ancre != "milieu" else round(h / 2))


def lot(planche, rangs, hauts, couleurs, ancre="centre", corriger=None, mini=5, seuil=25, limite=95):
    """Découpe une planche entière : `hauts` donne le nom et la hauteur de chaque dessin (moins de
    1 : une échelle, pour garder les proportions entre les poses)."""
    img = detourer(planche, seuil, limite)
    if corriger:
        corriger(img)
    boites = ranger(morceaux(img, sum(rangs)), rangs)
    images = [reduire(img, b, h if h < 1 else h / (b[3] - b[1])) for b, h in zip(boites, hauts.values())]
    ajouter(hauts, palette([sans_poussiere(i, mini) for i in images], couleurs), ancre)


def cadres(planche, dessins, couleurs, seuil=25, limite=95):
    """Pour une planche en désordre : chaque dessin est pris dans son cadre (x0, y0, x1, y1), mesuré
    sur la planche ramenée à 700 de large ; la cinquième valeur est sa hauteur dans le jeu."""
    img = detourer(planche, seuil, limite)
    k = img.shape[1] / 700
    images = []
    for x0, y0, x1, y1, haut in dessins.values():
        coupe = img[round(y0 * k) : round(y1 * k), round(x0 * k) : round(x1 * k)]
        ys, xs = np.nonzero(coupe[..., 3] > 128)
        boite = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
        images.append(sans_poussiere(reduire(coupe, boite, haut / (boite[3] - boite[1])), 5))
    ajouter(dessins, palette(images, couleurs))


def teinter(noms, facteur, plus=(0, 0, 0)):
    """Éclaire, assombrit ou colore des dessins déjà découpés."""
    for nom in noms:
        image = sprites[nom][0]
        image[..., :3] = np.clip(image[..., :3] * facteur + (image[..., 3:] > 0) * np.array(plus), 0, 255)


def centrer(*noms):
    """Ce qui vole ou tourne se pose par son milieu."""
    for nom in noms:
        image, x, h = sprites[nom]
        sprites[nom] = (image, x, round(h / 2))


def iles(plein):
    """Les morceaux séparés d'un dessin, chacun en liste de points."""
    reste, trouvees = plein.copy(), []
    for y0, x0 in zip(*np.nonzero(plein)):
        if not reste[y0, x0]:
            continue
        pile, ile = [(y0, x0)], []
        reste[y0, x0] = False
        while pile:
            y, x = pile.pop()
            ile.append((y, x))
            for v, u in ((y + b, x + a) for b in (-1, 0, 1) for a in (-1, 0, 1)):
                if 0 <= v < reste.shape[0] and 0 <= u < reste.shape[1] and reste[v, u]:
                    reste[v, u] = False
                    pile.append((v, u))
        trouvees.append(ile)
    return trouvees


def nettoyer(*noms):
    """Ne garde que le plus gros morceau : un voisin de planche a pu laisser un bout de lui."""
    for nom in noms:
        image = sprites[nom][0]
        garde = np.zeros(image.shape[:2], bool)
        garde[tuple(zip(*max(iles(image[..., 3] > 0), key=len)))] = True
        image[~garde] = 0


def sans_voisin(*noms, pieds=False):
    """Enlève seulement ce qui dépasse du dessin d'à côté (ça touche le bord), et garde les miettes.
    `pieds` : l'ancre se met entre les pattes, pour un dessin qui s'allonge d'un seul côté."""
    for nom in noms:
        image = sprites[nom][0]
        h, l = image.shape[:2]
        morceaux_ = sorted(iles(image[..., 3] > 0), key=len)
        for ile in morceaux_[:-1]:
            if any(x in (0, l - 1) or y == h - 1 or (y == 0 and len(ile) > 12) for y, x in ile):
                image[tuple(zip(*ile))] = 0
        ajouter([nom], [sans_poussiere(image, 2)], "pieds" if pieds else "centre")


def bande(planche, echelle, couleurs, bas=768, seuil=25, methode=Image.Quantize.MEDIANCUT, corriger=None, limite=95):
    """Un plan qui se répète : toute la largeur de la planche, depuis son premier pixel plein."""
    img = detourer(planche, seuil, limite)
    if corriger:
        corriger(img)
    haut = int(np.nonzero(img[..., 3].max(1) > 128)[0][0])
    return palette([reduire(img, (0, haut, img.shape[1], bas), echelle)], couleurs, methode)[0]


def ecrire_atlas(nom):
    """Atlas en étagères, un pixel vide entre les images."""
    x = y = etage = 0
    places = {}
    for n, (i, _, _) in sorted(sprites.items(), key=lambda s: -s[1][0].shape[0]):
        h, l = i.shape[:2]
        if x + l + 1 > 1024:
            x, y, etage = 0, y + etage + 1, 0
        places[n] = (x, y)
        x += l + 1
        etage = max(etage, h)
    atlas = np.zeros((y + etage, 1024, 4), np.uint8)
    fiche = {}
    for n, (i, ax, ay) in sorted(sprites.items()):
        x, y = places[n]
        h, l = i.shape[:2]
        atlas[y : y + h, x : x + l] = i
        fiche[n] = [x, y, l, h, ax, ay]
    Image.fromarray(atlas).quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(
        SORTIE / f"{nom}.png", optimize=True
    )
    lignes = ",\n".join(f'  "{n}": {json.dumps(v)}' for n, v in fiche.items())
    (SORTIE.parent / f"{nom}.json").write_text("{\n" + lignes + "\n}\n")
    print(f"{nom} : {len(fiche)} images, atlas {atlas.shape[1]}x{atlas.shape[0]}")


def ecrire_ciel(planche, nom):
    ciel = Image.open(SOURCE / f"{planche}.png").convert("RGB")
    ciel = ciel.resize((940, 525), Image.Resampling.HAMMING)
    ciel.quantize(64, dither=Image.Dither.NONE).save(SORTIE / f"{nom}.png", optimize=True)
