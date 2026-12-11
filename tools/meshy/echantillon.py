import sys, numpy as np
from PIL import Image, ImageFilter
tex, uvf, outf = sys.argv[1:4]
im = Image.open(tex).convert('RGB').filter(ImageFilter.GaussianBlur(1.5))
a = np.asarray(im).astype(np.float32) / 255.0
h, w, _ = a.shape
uv = np.fromfile(uvf, dtype=np.float32).reshape(-1, 2)
x = np.clip((uv[:, 0] % 1.0) * w, 0, w - 1).astype(int)
y = np.clip((uv[:, 1] % 1.0) * h, 0, h - 1).astype(int)
c = a[y, x]
r, g, b = c[:, 0], c[:, 1], c[:, 2]
l = 0.299 * r + 0.587 * g + 0.114 * b
def ss(e0, e1, v):
    t = np.clip((v - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)
rose = ss(0.035, 0.07, r - b) * ss(0.015, 0.04, r - g)
sombre = 1 - ss(0.14, 0.22, l)
out = np.stack([rose, sombre, np.clip(r - b, 0, 1)], 1).astype(np.float32)
out.tofile(outf)
print('echantillons', len(out), 'rose moyen', rose.mean())
