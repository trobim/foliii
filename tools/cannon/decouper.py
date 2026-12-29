"""Popcorn Cannon : coupe les planches peintes et les réduit en vrais pixels.

Usage : python3 tools/cannon/decouper.py <dossier des planches> [fete portes …] (sans rien : tout)
Les planches sont dans les fichiers du projet (popcorn-cannon/planches), pas dans le repo.
Tout est à l'échelle du jeu : un pixel d'image = un pixel du champ de bataille (480 x 270).
"""
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

P = Path(sys.argv[1])
S = Path(__file__).resolve().parents[2] / 'apps/cannon/src/images'
MONDES = ['prairie', 'desert', 'jungle', 'mer', 'neige', 'grotte', 'volcan', 'lune']
ENCRE = (52, 32, 30)


def ouvrir(nom):
    return Image.open(P / f'{nom}.png').convert('RGB')


def vif(im, n=96, sat=1.12, con=1.05):
    im = ImageEnhance.Contrast(ImageEnhance.Color(im).enhance(sat)).enhance(con)
    return im.quantize(n, method=Image.MAXCOVERAGE, kmeans=2).convert('RGB')


def reduire(im, l, h):
    """Réduit en gardant les traits nets, puis limite les couleurs."""
    s = im.resize((l * 2, h * 2), Image.BOX).resize((l, h), Image.LANCZOS)
    return s.filter(ImageFilter.UnsharpMask(1, 90, 0))


def ecrire(im, nom, qualite=None):
    f = S / f'{nom}.webp'
    f.parent.mkdir(parents=True, exist_ok=True)
    im.save(f, lossless=qualite is None, quality=qualite or 90, method=6)


def detourer(im, vert=False):
    """Alpha à partir du fond magenta (ou vert), sans liseré."""
    a = np.asarray(im).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    ecart = (g - np.maximum(r, b)) if vert else (np.minimum(r, b) - g)
    fond = ecart > 70
    out = np.dstack([a.astype('uint8'), np.where(fond, 0, 255).astype('uint8')])
    # Le bord garde un peu de fond : on retire l'excès de couleur.
    bave = np.clip(ecart, 0, None)
    pres = np.asarray(Image.fromarray((fond * 255).astype('uint8')).filter(ImageFilter.MaxFilter(9))) > 0
    m = pres & ~fond
    if vert:
        out[..., 1] = np.where(m, np.clip(g - bave, 0, 255), g)
    else:
        out[..., 0] = np.where(m, np.clip(r - bave, 0, 255), r)
        out[..., 2] = np.where(m, np.clip(b - bave, 0, 255), b)
    return Image.fromarray(out)


def objets(rgba, mini=2500):
    """Les objets séparés de la planche, rangés par ligne puis de gauche à droite."""
    q = 8
    petit = np.asarray(rgba.getchannel('A').resize((rgba.width // q, rgba.height // q), Image.BOX)) > 40
    vu = np.zeros_like(petit)
    boites = []
    for y, x in zip(*np.nonzero(petit)):
        if vu[y, x]:
            continue
        f, pts = deque([(y, x)]), []
        vu[y, x] = True
        while f:
            i, j = f.popleft()
            pts.append((i, j))
            for di in (-1, 0, 1):
                for dj in (-1, 0, 1):
                    k, m = i + di, j + dj
                    if 0 <= k < petit.shape[0] and 0 <= m < petit.shape[1] and petit[k, m] and not vu[k, m]:
                        vu[k, m] = True
                        f.append((k, m))
        ys, xs = zip(*pts)
        if len(pts) * q * q > mini:
            boites.append((min(xs) * q, min(ys) * q, (max(xs) + 1) * q, (max(ys) + 1) * q))
    boites.sort(key=lambda b: (b[1] + b[3]) / 2)
    lignes, ligne = [], []
    for b in boites:
        if ligne and b[1] > min(c[3] for c in ligne) - 20:
            lignes.append(ligne)
            ligne = []
        ligne.append(b)
    if ligne:
        lignes.append(ligne)
    return [rgba.crop(serrer(rgba, b)) for li in lignes for b in sorted(li)]


def serrer(rgba, b):
    x0, y0, _, _ = b
    c = rgba.crop(b).getchannel('A').getbbox()
    return (x0 + c[0], y0 + c[1], x0 + c[2], y0 + c[3])


def seul(rgba):
    """Garde le plus gros morceau : les miettes viennent des voisins."""
    a = np.asarray(rgba).copy()
    q = 6
    pt = np.asarray(rgba.getchannel('A').resize((-(-rgba.width // q), -(-rgba.height // q)), Image.BOX)) > 20
    num = np.zeros(pt.shape, int)
    tailles = [0]
    for y, x in zip(*np.nonzero(pt)):
        if num[y, x]:
            continue
        n, f = len(tailles), deque([(y, x)])
        num[y, x], t = n, 0
        while f:
            i, j = f.popleft()
            t += 1
            for k, m in ((i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1), (i + 1, j + 1), (i - 1, j - 1), (i + 1, j - 1), (i - 1, j + 1)):
                if 0 <= k < pt.shape[0] and 0 <= m < pt.shape[1] and pt[k, m] and not num[k, m]:
                    num[k, m] = n
                    f.append((k, m))
        tailles.append(t)
    gros = Image.fromarray(((num == int(np.argmax(tailles))) * 255).astype('uint8')).resize(rgba.size, Image.NEAREST)
    a[..., 3] = np.minimum(a[..., 3], np.asarray(gros.filter(ImageFilter.MaxFilter(5))))
    o = Image.fromarray(a)
    return o.crop(o.getchannel('A').getbbox())


def pixels(rgba, h=None, l=None, n=48, contour=True):
    """Un objet détouré en vrais pixels : bords francs, contour foncé d'un pixel."""
    if h is None:
        h = max(1, round(l * rgba.height / rgba.width))
    if l is None:
        l = max(1, round(h * rgba.width / rgba.height))
    a = np.asarray(rgba).astype(float)
    al = a[..., 3:] / 255
    pre = Image.fromarray(np.dstack([a[..., :3] * al, a[..., 3]]).clip(0, 255).astype('uint8'), 'RGBA')
    p = np.asarray(pre.resize((l, h), Image.BOX)).astype(float)
    alpha = p[..., 3:] / 255
    rgb = Image.fromarray(np.where(alpha > 0.02, p[..., :3] / np.maximum(alpha, 0.02), 0).clip(0, 255).astype('uint8'))
    rgb = np.asarray(vif(rgb.filter(ImageFilter.UnsharpMask(1, 70, 0)), n))
    plein = alpha[..., 0] > 0.5
    out = np.zeros((h + 2, l + 2, 4), 'uint8')
    out[1:-1, 1:-1, :3] = rgb
    out[1:-1, 1:-1, 3] = plein * 255
    if contour:
        m = out[..., 3] > 0
        t = np.zeros_like(m)
        t[1:] |= m[:-1]; t[:-1] |= m[1:]; t[:, 1:] |= m[:, :-1]; t[:, :-1] |= m[:, 1:]
        t &= ~m
        out[t] = (*ENCRE, 255)
    return Image.fromarray(out)


def raccorder(im, bord):
    """Une matière qui se répète sans couture."""
    a = np.asarray(im).astype(float)
    for axe in (0, 1):
        a = np.moveaxis(a, axe, 0)
        n = len(a) - bord
        p = np.linspace(0, 1, bord)[:, None, None]
        a = np.concatenate([a[n:] * (1 - p) + a[:bord] * p, a[bord:n]])
        a = np.moveaxis(a, 0, axe)
    return Image.fromarray(a.clip(0, 255).astype('uint8'))


def mondes():
    for m in MONDES:
        im = ouvrir(f'fond-{m}')
        ecrire(vif(reduire(im, 640, round(640 * im.height / im.width)), 128), f'mondes/{m}')
        t = ouvrir(f'mat-{m}')
        if m == 'volcan':
            # Le bas de la planche est raté : on garde le haut.
            c = t.width * 62 // 100
            t = t.crop((c // 3, 0, c // 3 + c, c))
        t = t.resize((300, 300), Image.LANCZOS)
        ecrire(vif(reduire(raccorder(t, 44), 192, 192), 40), f'mondes/matiere-{m}')


DECOR = {
    'decor-1': [('arbre', 46), ('cerisier', 34), ('buisson', 17), ('fleurs', 14), ('cactus', 36), ('cactus-rond', 14), None, ('roches', 15)],
    'decor-2': [('feuilles', 34), ('oiseau', 24), ('souche', 22), ('fougere', 20), ('palmier', 50), ('petit-palmier', 32), ('herbes', 20), ('corail', 15)],
    'decor-3': [('sapin', 48), ('petit-sapin', 30), ('glacons', 20), ('buisson-neige', 14), ('arbre-brule', 36), ('tentacule', 26), ('braises', 14), ('fleur-feu', 22)],
    'decor-4': [('cristaux', 26), ('petits-cristaux', 18), ('champignon-bleu', 28), ('champignons', 18), ('pierre-lune', 14), ('plante-lune', 26), ('cristal', 18), ('fougere-lune', 22)],
}


def decor():
    for f, noms in DECOR.items():
        im = detourer(ouvrir(f), f == 'decor-4')
        l, h = im.width // 4, im.height // 2
        cases = [(i % 4 * l, i // 4 * h, (i % 4 + 1) * l, (i // 4 + 1) * h) for i in range(8)]
        vus = [im.crop(serrer(im, (a + 8, b + 8, c - 8, d - 8))) for a, b, c, d in cases]
        for o, n in zip(vus, noms):
            if n:
                ecrire(pixels(seul(o), h=n[1]), f'decor/{n[0]}')


def personnages():
    b = objets(detourer(ouvrir('blocs')))
    noms = ['foin', 'bois', 'pierre', 'metal', 'valise', 'machine', 'tonneau', 'brique', 'toit-bleu', 'toit-violet', 'cloche', 'fissure']
    assert len(b) == 12, len(b)
    for o, n in zip(b, noms):
        # 14 pixels juste : pas de contour en plus, les blocs se touchent.
        ecrire(pixels(o.resize((280, 280), Image.LANCZOS), h=14, l=14, n=24, contour=False).crop((1, 1, 15, 15)), f'blocs/{n}')
        ecrire(o.resize((112, 112), Image.LANCZOS), f'blocs/grand-{n}', 90)
    r = objets(detourer(ouvrir('renards')))
    noms = ['fier', 'ordre', 'panique', 'chef', 'inquiet', 'parapluie', 'rit']
    assert len(r) == 7, len(r)
    for o, n in zip(r, noms):
        o = seul(o)
        if n in ('fier', 'ordre', 'panique'):
            # Ils regardent vers les cochons d'Inde, à gauche.
            o = o.transpose(Image.FLIP_LEFT_RIGHT)
        ecrire(pixels(o, h={'parapluie': 40, 'chef': 34}.get(n, 27)), f'renards/{n}')
        ecrire(pixels(o, h=96, n=96), f'renards/grand-{n}')
    c = objets(detourer(ouvrir('heros2')))
    assert len(c) == 8, len(c)
    for i, o in enumerate(c):
        q = ['popcorn', 'chocolat', 'mimou', 'poupi'][i % 4]
        p = 'joie' if i > 3 else 'calme'
        ecrire(pixels(o, h=28 if i < 4 else 29), f'heros/{q}-{p}')
        ecrire(pixels(o, h=96, n=96), f'heros/grand-{q}-{p}')
    k = objets(detourer(ouvrir('canons')))
    assert len(k) == 6, len(k)
    for o, n, l in zip(k, ['tube-1', 'tube-2', 'tube-3', 'affut', 'manche', 'tube-renard'], [30, 32, 34, 26, 30, 32]):
        # Les tubes tournent : on les garde deux fois plus fins, la scène les réduit.
        ecrire(pixels(o, l=l * (2 if 'tube' in n else 1)), f'canons/{n}')
    ecrire(pixels(k[2], l=96, n=96), 'canons/grand-tube')


def pages():
    im = ouvrir('PD-menu')
    ecrire(vif(reduire(im, 640, round(640 * im.height / im.width)), 160), 'pages/titre')
    logo = objets(detourer(ouvrir('logo')), 20000)
    x = max(logo, key=lambda o: o.width * o.height)
    ecrire(pixels(x, l=260, n=32), 'pages/logo')
    # La carte : quatre paysages, fondus l'un dans l'autre, et le dernier dans le premier.
    h, bord = 300, 90
    l = round(h * 16 / 9)
    vues = [np.asarray(reduire(ouvrir(f'carte-{i}').resize((l * 2, h * 2), Image.LANCZOS), l, h)).astype(float) for i in (1, 2, 3, 4)]
    p = np.linspace(0, 1, bord)
    p = (p * p * (3 - 2 * p))[None, :, None]
    for i, v in enumerate(vues):
        avant = vues[i - 1]
        joint = avant[:, l - bord:] * (1 - p) + v[:, :bord] * p
        out = np.concatenate([joint, v[:, bord : l - bord]], 1)
        ecrire(vif(Image.fromarray(out.clip(0, 255).astype('uint8')), 160), f'carte/{i + 1}')


def fete():
    """L'hiver et ses fêtes : bonnets, sapins, boule, canons en sucre d'orge, et la nuit de pleine lune."""
    im = ouvrir('S-fond')
    ecrire(vif(reduire(im, 640, round(640 * im.height / im.width)), 128), 'fete/neige')
    im = detourer(ouvrir('S-heros'))
    # Les deux rangées se touchent presque : on coupe entre les pieds et les bonnets.
    l, h = im.width // 4, round(im.height * 0.492)
    for i in range(8):
        y = i // 4 * h
        o = seul(im.crop((i % 4 * l, y, (i % 4 + 1) * l, y + h)))
        q = ['popcorn', 'chocolat', 'mimou', 'poupi'][i % 4]
        p = 'joie' if i > 3 else 'calme'
        ecrire(pixels(o, h=30 if i < 4 else 31), f'fete/{q}-{p}')
        if i > 3:
            ecrire(pixels(o, h=96, n=96), f'fete/grand-{q}-{p}')
    im = detourer(ouvrir('S-renards'))
    # Le bonnet du chef monte entre les deux rangées : chacun a son cadre, sans les voisins.
    cadres = {'fier': (0, 0, 0.26, 0.485), 'ordre': (0.26, 0, 0.52, 0.485), 'panique': (0.52, 0, 0.77, 0.485),
              'parapluie': (0.03, 0.485, 0.26, 1), 'rit': (0.38, 0.485, 0.62, 1), 'chef': (0.67, 0.3, 0.98, 1)}
    for n, (a, b, c, d) in cadres.items():
        o = seul(im.crop((round(a * im.width), round(b * im.height), round(c * im.width), round(d * im.height))))
        if n in ('fier', 'ordre', 'panique'):
            o = o.transpose(Image.FLIP_LEFT_RIGHT)
        ecrire(pixels(o, h={'parapluie': 40, 'chef': 46}.get(n, 31)), f'fete/{n}')
        if n == 'ordre':
            ecrire(pixels(o, h=96, n=96), f'fete/grand-{n}')
    im = detourer(ouvrir('S-objets'))
    l, h = im.width // 4, im.height // 2
    noms = [('sapin', 50), ('bonhomme', 26), ('cadeaux', 17), ('boule', 17), ('tube', 0), ('tube-renard', 0), ('sapin-blanc', 40), ('sucre', 14)]
    for i, (n, haut) in enumerate(noms):
        b = (i % 4 * l + 4, i // 4 * h + 4, (i % 4 + 1) * l - 4, (i // 4 + 1) * h - 4)
        o = seul(im.crop(serrer(im, b)))
        if haut:
            ecrire(pixels(o, h=haut), f'fete/{n}')
            continue
        # Dessinés penchés : on les remet à plat, la scène les tourne.
        o = o.rotate(-19, Image.BICUBIC, expand=True)
        o = o.crop(o.getchannel('A').point(lambda a: 255 * (a > 128)).getbbox())
        ecrire(pixels(o, l=64), f'fete/{n}')


def portes():
    p = objets(detourer(ouvrir('S-portes')))
    assert len(p) == 3, len(p)
    # Le dedans fait la hauteur et la largeur données dans src/regles/portes.ts.
    for o, n, l, h in zip(p, [2, 5, 10], [32, 28, 24], [54, 48, 38]):
        ecrire(pixels(o, l=l, h=h), f'portes/{n}')


TOUT = {'mondes': mondes, 'decor': decor, 'personnages': personnages, 'pages': pages, 'fete': fete, 'portes': portes}
for nom in sys.argv[2:] or TOUT:
    TOUT[nom]()
print(sum(f.stat().st_size for f in S.rglob('*.webp')) // 1024, 'Ko')
