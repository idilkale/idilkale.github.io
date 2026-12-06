"""Lavender swirl marble for the second L.  Run: python3 tools/hello/marble.py assets/hello/marble.webp

Tiling value noise -> fbm, the coordinates warped by more noise (that makes the
swirls), then two families of veins: purple and thin white.
"""
import sys, numpy as np
from PIL import Image

N, G = 512, 64
rng = np.random.default_rng(11)
grid = rng.random((G, G)).astype(np.float32)
grid2 = rng.random((G, G)).astype(np.float32)


def noise(x, y, g):
    xi = np.floor(x).astype(int); yi = np.floor(y).astype(int)
    xf = x - xi; yf = y - yi
    at = lambda i, j: g[j % G, i % G]
    sx = xf * xf * (3 - 2 * xf); sy = yf * yf * (3 - 2 * yf)
    top = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * sx
    bot = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * sx
    return top + (bot - top) * sy


def fbm(x, y, g=grid):
    v = np.zeros_like(x); a, f = 0.5, 1.0
    for _ in range(5):
        v += a * noise(x * f, y * f, g); a *= 0.5; f *= 2
    return v


ys, xs = np.mgrid[0:N, 0:N].astype(np.float32)
u = xs / N * 8; v = ys / N * 8
# domain warp: swirls
wu = u + 2.2 * fbm(u + 3.1, v, grid2); wv = v + 2.2 * fbm(u, v + 7.7, grid2)
f = fbm(wu, wv)
t = np.abs(np.sin((wu * 0.7 + wv * 0.45) * 1.1 + f * 4.5))
t2 = np.abs(np.sin((wu * 0.7 + wv * 0.45) * 1.1 + f * 4.5 + 1.2))
dark = (1 - t) ** 2.4 * 0.85; light = (1 - t2) ** 4 * 0.9; cloud = f * 0.3   # broad, wavy bands
r = 196 + cloud * 50; g = 188 + cloud * 50; b = np.full_like(r, 244)          # soft lavender stone
r += (98 - r) * dark; g += (72 - g) * dark; b += (206 - b) * dark            # purple veins
r += (250 - r) * light; g += (248 - g) * light; b += (255 - b) * light       # white threads
Image.fromarray(np.clip(np.dstack([r, g, b]), 0, 255).astype(np.uint8)).save(sys.argv[1], quality=86, method=6)
print('ok')
