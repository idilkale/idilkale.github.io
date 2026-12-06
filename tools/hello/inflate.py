"""Closed, round 'inflated' shapes for the HELLO letters and the soft asterisk.

Run from the repo root:  python3 tools/hello/inflate.py assets/hello

For every shape we rasterise the outline, compute a signed distance field, and
sample it on a G x G grid:
  - grid points inside the outline get a height from a round (tube-like)
    profile, so strokes have a circular cross-section;
  - grid points just outside are snapped onto the outline itself (height 0),
    so front and back halves meet exactly there and the shape is closed.
chrome3d.js builds the mesh from this.

File format (<name>.bin, little endian):
  u16 G, f32 outlineW, f32 outlineH, f32 depth
  u8  flag[G*G]     0 = unused, 1 = inside, 2 = on the outline (snapped)
  i8  dx[G*G], dy[G*G]   snap offset in 1/100 of a grid cell
  u16 h[G*G]        height 0..1 (times depth = z, in unit-square units)

After changing anything here, re-capture the hero previews (tools/hello/poster.cjs).
"""
import struct, sys, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

OUT = sys.argv[1]
R = 512
G = 128
FONT = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf', 350)

# how fat each letter is drawn before inflating (px of dilation at R=512) and how deep it puffs
FAT = {'H': 41, 'E': 39, 'L': 57, 'O': 37}
PUFF = 1.55


def blur(x, s):
    r = int(3 * s) + 1; k = np.exp(-0.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum()
    x = np.apply_along_axis(lambda v: np.convolve(v, k, 'same'), 0, x)
    return np.apply_along_axis(lambda v: np.convolve(v, k, 'same'), 1, x)


def chamfer(inside):
    """Approximate Euclidean distance (px) from each True pixel to the nearest False one."""
    INF = 1e9
    d = np.where(inside, INF, 0.0)
    h, w = d.shape
    a, b = 1.0, 1.4142
    for y in range(h):
        row = d[y]
        if y > 0:
            up = d[y - 1]
            row[:] = np.minimum(row, up + a)
            row[1:] = np.minimum(row[1:], up[:-1] + b)
            row[:-1] = np.minimum(row[:-1], up[1:] + b)
        for x in range(1, w):
            if row[x] > row[x - 1] + a: row[x] = row[x - 1] + a
    for y in range(h - 1, -1, -1):
        row = d[y]
        if y < h - 1:
            dn = d[y + 1]
            row[:] = np.minimum(row, dn + a)
            row[1:] = np.minimum(row[1:], dn[:-1] + b)
            row[:-1] = np.minimum(row[:-1], dn[1:] + b)
        for x in range(w - 2, -1, -1):
            if row[x] > row[x + 1] + a: row[x] = row[x + 1] + a
    return d


def sample(img, gx, gy):
    x0 = np.clip(np.floor(gx).astype(int), 0, R - 2); y0 = np.clip(np.floor(gy).astype(int), 0, R - 2)
    fx = gx - x0; fy = gy - y0
    return (img[y0, x0] * (1 - fx) * (1 - fy) + img[y0, x0 + 1] * fx * (1 - fy)
            + img[y0 + 1, x0] * (1 - fx) * fy + img[y0 + 1, x0 + 1] * fx * fy)


def build(name, mask, round_px, puff, G=G):
    if round_px:
        mask = np.clip((blur(mask, round_px) - 0.5) * 6 + 0.5, 0, 1)
    inside = mask > 0.5
    sd = blur(chamfer(inside) - chamfer(~inside), 1.5)
    ys, xs = np.where(inside)
    ow = (xs.max() - xs.min() + 1) / R; oh = (ys.max() - ys.min() + 1) / R
    dmax = sd.max()
    d = np.clip(sd, 0, dmax)
    prof = np.sqrt(np.clip(2 * dmax * d - d * d, 0, None)) / dmax
    prof = blur(prof, 7); prof = prof / prof.max()
    gy_dir, gx_dir = np.gradient(sd)
    cell = (R - 1) / (G - 1)
    GX, GY = np.meshgrid(np.arange(G) * cell, np.arange(G) * cell)
    s = sample(sd, GX, GY)
    flag = np.zeros((G, G), np.uint8); dx = np.zeros((G, G)); dy = np.zeros((G, G))
    flag[s > 0] = 1
    near = (s <= 0) & (s > -1.6 * cell)
    gxs = sample(gx_dir, GX, GY); gys = sample(gy_dir, GX, GY)
    n = np.hypot(gxs, gys) + 1e-6
    step = -s / n
    dx[near] = (gxs * step)[near] / cell; dy[near] = (gys * step)[near] / cell
    flag[near] = 2
    h = np.clip(np.where(flag == 1, sample(prof, GX, GY), 0), 0, 1)
    depth = dmax / R * puff
    with open(f'{OUT}/{name}.bin', 'wb') as f:
        f.write(struct.pack('<Hfff', G, ow, oh, depth))
        f.write(flag.tobytes())
        f.write(np.clip(np.round(dx * 100), -127, 127).astype(np.int8).tobytes())
        f.write(np.clip(np.round(dy * 100), -127, 127).astype(np.int8).tobytes())
        f.write((h * 65535).astype('<u2').tobytes())
    Image.fromarray((inside * 255).astype(np.uint8)).save(f'{OUT}/{name}.png', optimize=True)
    print(name, 'outline', round(ow, 2), round(oh, 2), 'depth', round(depth, 3))


for ch in 'HELO':
    im = Image.new('L', (R, R), 0); d = ImageDraw.Draw(im)
    l, t, r, b = d.textbbox((0, 0), ch, font=FONT)
    d.text(((R - (r - l)) / 2 - l, (R - (b - t)) / 2 - t), ch, font=FONT, fill=255)
    im = im.filter(ImageFilter.MaxFilter(FAT[ch]))      # fatter strokes = chubbier, rounder letters
    build(ch, np.asarray(im, np.float32) / 255, 5, PUFF)

AST = [(35.5,97.7),(10.8,82.6),(32.4,56.8),(0,50.2),(8.1,22.4),(39,35.5),(35.5,2.3),(64.5,2.3),
       (61,35.5),(91.9,22.4),(100,50.2),(67.6,56.8),(89.2,82.6),(64.5,97.7),(49.8,69.1)]
im = Image.new('L', (R, R), 0)
ImageDraw.Draw(im).polygon([(56 + x * 4, 56 + y * 4) for x, y in AST], fill=255)
build('ast', np.asarray(im, np.float32) / 255, 9, 1.1)
# a finer, slightly puffier star for the big one in the hero
build('ast-hd', np.asarray(im, np.float32) / 255, 10, 1.3, G=208)

# fur strands for the E (grey = strand length), only inside the letter
rng = np.random.default_rng(7)
E = np.asarray(Image.open(f'{OUT}/E.png').resize((1024, 1024), Image.LANCZOS), np.float32) / 255
noise = rng.random((300, 300)).astype(np.float32)
noise = np.asarray(Image.fromarray((noise * 255).astype(np.uint8)).resize((1024, 1024), Image.NEAREST), np.float32) / 255
E = np.asarray(Image.fromarray((E * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)), np.float32) / 255
Image.fromarray(((E > 0.5) * (noise * 0.92 + 0.08) * 255).astype(np.uint8), 'L').save(f'{OUT}/E-fur.png', optimize=True)
