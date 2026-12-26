#!/usr/bin/env python3
"""Builds the surface materials of the vegetation in public/textures/plants.

  leaves.webp         4x3 atlas of sprays: brightness and warmth in rgb (the species tint is applied per plant), cut-out in alpha
  leaves_surface.webp relief of each leaf (normal x and y) and its gloss
  bark.webp           four barks one above the other, each with a mean of exactly the tone in BARKS
  bark_surface.webp   their relief and gloss

Sprays are composed leaf by leaf from CC0 scans, so veins, blemishes, relief and waxy gloss belong to each leaf.
Grasses, needles and thread leaves are too thin for a scan and use a creased blade with its own relief.

Sources (all CC0), as 1K JPG:
  ambientCG   LeafSet013 (narrow leaves), LeafSet022 (leathery leaves), LeafSet024 (broad leaves), https://ambientcg.com
  Poly Haven  bark_bluegum, pine_bark, eucalyptus_bark, palm_tree_bark, https://polyhaven.com

    python3 scripts/build_plant_textures.py <leaf directory> <bark directory>
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

OUT = Path(__file__).resolve().parent.parent / 'public/textures/plants'
CELL = 512
# Order shared with src/world/vegetation/atlas.ts.
CELLS = ['gum', 'leaf', 'needle', 'fan', 'flesh', 'strap', 'blossom', 'sage', 'dense', 'plume', 'succulent', 'cover']
BARK = 768
# Scan, mean tone (sRGB), contrast.
BARKS = [('bark_bluegum', (196, 184, 167), 0.42), ('pine_bark', (134, 108, 90), 0.9), ('eucalyptus_bark', (140, 124, 108), 1.0), ('palm_tree_bark', (158, 144, 126), 0.7)]
TAU = 2 * np.pi


def load(path, size=None):
    image = Image.open(path).convert('RGB')
    return np.asarray(image.resize(size, Image.Resampling.LANCZOS) if size else image).astype(np.float32) / 255


def scanned(folder, name, low_area):
    """Cuts a leaf set into sprites (t along the leaf from its stalk, s across): light, warmth, normal along, normal across, gloss, alpha."""
    root = f'{folder}/{name}_1K-JPG_'
    colour, opacity = load(root + 'Color.jpg'), load(root + 'Opacity.jpg')[..., 0]
    normal, rough = load(root + 'NormalGL.jpg') * 2 - 1, load(root + 'Roughness.jpg')[..., 0]
    labels, count = nd.label(opacity > 0.5)
    sprites = []
    for k, box in enumerate(nd.find_objects(labels), 1):
        if (labels[box] == k).sum() < low_area:
            continue
        alpha = np.where(labels[box] == k, opacity[box], 0)
        light = colour[box] @ (0.2126, 0.7152, 0.0722)
        inside = alpha > 0.5
        warm = colour[box][..., 0] / (colour[box][..., 1] + 0.05)
        n = normal[box]
        planes = [light / light[inside].mean(), warm - np.median(warm[inside]), n[..., 1] - n[..., 1][inside].mean(), n[..., 0] - n[..., 0][inside].mean(), 1 - rough[box], alpha]
        # Rows run from the tip to the stalk in the scans.
        sprites.append(np.stack([p[::-1] for p in planes]).astype(np.float32))
    return sprites


def blade_sprite(thick=0.55, gloss=0.35, belly=0.4, veins=0.05):
    """A folded blade: widest at `belly`, tapering to its tip, with a crease and fine parallel veins."""
    t, s = np.mgrid[0:128, 0:33].astype(np.float32)
    t, s = t / 127, s / 16 - 1
    reach = np.minimum(t / belly, 1) ** 0.6 * np.clip((1 - t) / (1 - belly), 0, 1) ** 0.75
    alpha = (np.abs(s) < np.maximum(reach, 0.02)).astype(np.float32)
    light = 1 + 0.12 * (np.abs(s) > 0.12) - 0.1 * (np.abs(s) < 0.12) + veins * np.sin(s * 22) - 0.18 * (1 - np.minimum(t * 3, 1))
    return np.stack([light, 0.18 * t ** 4, np.zeros_like(t), np.sign(s) * thick * np.minimum(np.abs(s) * 3, 1), np.full_like(t, gloss), alpha])


class Cell:
    """One spray. `planes` holds light, warmth, normal x, normal y, gloss and alpha."""

    def __init__(self, seed):
        self.rng = np.random.default_rng(seed)
        self.planes = np.zeros((6, CELL, CELL), np.float32)

    def leaf(self, sprite, x, y, angle, length, width, light, warm=0.0, bend=0.0, shade=0.72):
        """Lays a sprite with its stalk at (x, y), pointing along `angle` (y down), all in cell units."""
        length, width, bend = length * CELL, max(width * CELL, 0.9), bend * CELL
        x, y, c, s = x * CELL, y * CELL, np.cos(angle), np.sin(angle)
        margin = width + abs(bend) + 4
        ends = np.array([[x, y], [x + c * length - s * bend, y + s * length + c * bend]])
        x0, y0 = np.maximum(np.floor(ends.min(0) - margin).astype(int), 0)
        x1, y1 = np.minimum(np.ceil(ends.max(0) + margin).astype(int), CELL)
        if x0 >= x1 or y0 >= y1:
            return
        py, px = np.mgrid[y0:y1, x0:x1].astype(np.float32)
        t = ((px - x) * c + (py - y) * s) / length
        v = (-(px - x) * s + (py - y) * c - bend * t * np.abs(t)) / width
        if ((np.abs(v) < 1) & (t > 0) & (t < 1)).sum() == 0:
            return
        rows, cols = sprite.shape[1:]
        at = [t * (rows - 1), (v + 1) / 2 * (cols - 1)]
        out = [nd.map_coordinates(p, at, order=1, cval=0.0) for p in sprite]
        alpha = np.clip(out[5], 0, 1)
        part = self.planes[:, y0:y1, x0:x1]
        part[0] *= 1 - (1 - shade) * np.clip(nd.gaussian_filter(alpha, 4) * 1.4, 0, 1)
        along, across = out[2], out[3] + 0.35 * np.clip(v, -1, 1)
        new = (light * np.clip(out[0], 0.35, 1.5), warm + 0.5 * out[1], along * c - across * s, -(along * s + across * c), out[4], np.ones_like(alpha))
        for plane, value in zip(part, new):
            plane += (value - plane) * alpha

    def twig(self, points, width, light=0.5, warm=0.25):
        stick = blade_sprite(0.8, 0.1, 0.05)
        stick[5] = 1
        for (ax, ay), (bx, by) in zip(points, points[1:]):
            self.leaf(stick, ax, ay, np.arctan2(by - ay, bx - ax), np.hypot(bx - ax, by - ay) * 1.04, width, light, warm)

    def lumpy(self, lobes, phase, reach=0.43, ragged=0.22):
        a = self.rng.random() * TAU
        r = reach * (1 - ragged + ragged * np.sin(a * lobes + phase)) * np.sqrt(self.rng.random())
        return 0.5 + np.cos(a) * r, 0.5 + np.sin(a) * r


def spray(cell, sprites, count, length, width, light, lobes, phase, reach=0.42, warm=0.0, ragged=0.22):
    """Leaves in a lumpy disc, the later ones on top and brighter, turned mostly outwards like the end of a twig."""
    r = cell.rng
    for i in range(count):
        x, y = cell.lumpy(lobes, phase, reach, ragged)
        late = i / count
        angle = np.arctan2(y - 0.56, x - 0.5) + (r.random() - 0.5) * 2.6
        size = length * (0.75 + 0.5 * r.random())
        cell.leaf(sprites[r.integers(len(sprites))], x - np.cos(angle) * size / 2, y - np.sin(angle) * size / 2, angle, size, width * size / length * (0.6 + 0.4 * r.random()),
                  light[0] + (light[1] - light[0]) * (0.7 * late + 0.3 * r.random()), warm * (r.random() < 0.08), (r.random() - 0.5) * size * 0.3)


def paint(name, scans, seed):
    cell = Cell(seed)
    r = cell.rng
    narrow, leathery, broad = scans
    thin, wide = blade_sprite(0.5, 0.3), blade_sprite(0.65, 0.55, 0.35)
    if name == 'gum':
        twigs = []
        for _ in range(9):
            x, y = 0.18 + 0.64 * r.random(), 0.1 + 0.4 * r.random()
            ex, ey = x + (r.random() - 0.5) * 0.35, min(0.82, y + 0.25 + 0.25 * r.random())
            twigs.append((x, y, ex, ey))
            cell.twig([(0.5, 0.1), ((0.5 + x) / 2, y * 0.8), (x, y), (ex, ey)], 0.004)
        for i in range(430):
            x, y, ex, ey = twigs[i % 9]
            t = r.random()
            px, py = np.clip(x + (ex - x) * t + (r.random() - 0.5) * 0.2, 0.06, 0.94), np.clip(y + (ey - y) * t + (r.random() - 0.5) * 0.18, 0.02, 0.82)
            cell.leaf(narrow[r.integers(len(narrow))], px, py, np.pi * (0.5 + (r.random() - 0.5) * 0.8), 0.068 + 0.05 * r.random(), 0.0088 + 0.004 * r.random(),
                      0.56 + 0.4 * r.random(), 0.32 * (r.random() < 0.12), (r.random() - 0.5) * 0.06)
    elif name == 'leaf':
        spray(cell, broad, 620, 0.056, 0.0205, (0.46, 0.96), 7, 0.6, 0.45, 0.15, 0.24)
    elif name == 'dense':
        spray(cell, leathery, 1500, 0.06, 0.018, (0.46, 0.98), 9, 1.0, 0.46, 0.2, 0.14)
    elif name == 'cover':
        spray(cell, leathery, 1300, 0.055, 0.0155, (0.42, 0.95), 7, 2.2, 0.44, 0.15, 0.12)
    elif name == 'needle':
        for _ in range(38):
            x, y = cell.lumpy(5, 2)
            for _ in range(26):
                a = -np.pi / 2 + (r.random() - 0.5) * 4.2
                cell.leaf(thin, x, y, a, 0.085 + 0.06 * r.random(), 0.0036, 0.5 + 0.45 * r.random(), 0.3 * (r.random() < 0.1), 0, 0.85)
    elif name == 'fan':
        for i in range(27):
            spread = (i / 26 - 0.5) * 2
            cell.leaf(wide, 0.5, 0.86, -np.pi / 2 + spread * 1.72, 0.76 - 0.3 * abs(spread) ** 1.6, 0.036, 0.66 + 0.28 * r.random())
        cell.twig([(0.5, 0.99), (0.5, 0.82)], 0.013, 0.72, 0.05)
    elif name == 'strap':
        for _ in range(54):
            lean = (r.random() - 0.5) * 1.9
            cell.leaf(wide, 0.5 + lean * 0.07, 0.99, -np.pi / 2 + lean * 0.8, (0.6 + 0.36 * r.random()) * (1 - 0.3 * abs(lean)), 0.0165, 0.52 + 0.42 * r.random(), 0.12 * (r.random() < 0.15), lean * 0.13)
    elif name == 'plume':
        for _ in range(230):
            lean = (r.random() - 0.5) * 2.1
            cell.leaf(thin, 0.5 + lean * 0.05, 0.99, -np.pi / 2 + lean * 0.7, (0.4 + 0.36 * r.random()) * (1 - 0.18 * abs(lean)), 0.0052, 0.48 + 0.45 * r.random(), 0.1, lean * 0.12, 0.86)
        for _ in range(24):
            lean = (r.random() - 0.5) * 1.1
            tip = 0.78 + 0.14 * r.random()
            cell.leaf(thin, 0.5 + lean * 0.05, 0.98, -np.pi / 2 + lean, tip, 0.0042, 0.95, 0.18, lean * 0.05)
            for k in range(16):  # seed head
                d = tip * (0.74 + 0.25 * k / 16)
                a = -np.pi / 2 + lean
                cell.leaf(thin, 0.5 + lean * 0.05 + np.cos(a) * d, 0.98 + np.sin(a) * d, a + (r.random() - 0.5) * 1.1, 0.035, 0.0042, 0.9 + 0.1 * r.random(), 0.25)
    elif name == 'sage':
        for _ in range(60):
            x = 0.1 + 0.8 * r.random()
            top, foot = 0.05 + 0.36 * r.random() + abs(x - 0.5) * 0.45, 0.5 + (x - 0.5) * 0.4
            path = [(foot + (x - foot) * t * t, 1 + (top - 1) * t) for t in np.linspace(0, 1, 6)]
            cell.twig(path, 0.0036, 0.45, 0.3)
            for _ in range(46):
                t = 1 - r.random() ** 1.5 * 0.85
                a = -np.pi / 2 + (1 if r.random() < 0.5 else -1) * (0.3 + r.random() * 0.8)
                cell.leaf(thin, foot + (x - foot) * t * t, 1 + (top - 1) * t, a, 0.035 + 0.035 * r.random(), 0.0044, 0.42 + 0.35 * t + 0.2 * r.random(), 0.05, 0, 0.88)
    elif name == 'blossom':
        for _ in range(70):
            x, y = cell.lumpy(6, 1)
            turn = r.random() * TAU
            for k in range(5):
                cell.leaf(broad[k % len(broad)], x, y, turn + k * TAU / 5, 0.036 + 0.01 * r.random(), 0.0165, 0.86 + 0.14 * r.random(), 0, 0, 0.9)
    elif name == 'succulent':
        finger = blade_sprite(0.8, 0.7, 0.55)
        for i in range(900):
            x, y = cell.lumpy(6, 0.4)
            cell.leaf(finger, x, y, r.random() * TAU, 0.05 + 0.035 * r.random(), 0.012, 0.45 + 0.4 * i / 900 + 0.15 * r.random(), 0.9 * (r.random() < 0.14), 0, 0.8)
    else:  # flesh: skin of an agave or aloe leaf, s across and t along, with pale margins and pressed bud prints
        v, u = np.mgrid[0:CELL, 0:CELL].astype(np.float32) / CELL
        grain = nd.gaussian_filter(r.random((CELL, CELL)).astype(np.float32), (14, 1.6), mode='wrap')
        grain = (grain - grain.mean()) / grain.std()
        across = u * 2 - 1
        prints = np.exp(-((np.abs(across) - 0.55 * (1 - v)) / 0.03) ** 2) * 0.07
        cell.planes[:] = np.stack([0.84 + 0.035 * grain + prints + 0.16 * (np.abs(across) > 0.93), 0.1 * (np.abs(across) > 0.93), 0.45 * across,
                                   np.zeros_like(u), np.full_like(u, 0.62), np.ones_like(u)])
    return cell.planes


def bark(folder):
    colours, surfaces = [], []
    for name, tone, contrast in BARKS:
        size = (BARK, BARK)
        colour, normal, rough = load(f'{folder}/{name}_Diffuse.jpg', size) ** 2.2, load(f'{folder}/{name}_nor_gl.jpg', size), load(f'{folder}/{name}_Rough.jpg', size)[..., 0]
        # Broad blotches would betray the repeat, so they are flattened towards the mean.
        broad = nd.gaussian_filter(colour, (BARK / 5, BARK / 5, 0), mode='wrap')
        ratio = (colour / (broad ** 0.7 * colour.mean((0, 1)) ** 0.3)) ** contrast
        colours.append(np.clip(ratio / ratio.mean((0, 1)) * (np.array(tone) / 255) ** 2.2, 0, 1) ** (1 / 2.2))
        surfaces.append(np.dstack([0.5 + (normal[..., :2] - 0.5) * min(1, contrast + 0.2), 1 - rough]))
        print(name, 'gloss', round(float(1 - rough.mean()), 2))
    return np.vstack(colours), np.vstack(surfaces)


def save(array, name, **options):
    Image.fromarray((np.clip(array, 0, 1) * 255 + 0.5).astype(np.uint8)).save(OUT / name, method=6, **options)


def main():
    leaves, barks = sys.argv[1:3]
    OUT.mkdir(parents=True, exist_ok=True)
    scans = [scanned(leaves, name, 4000) for name in ('LeafSet013', 'LeafSet022', 'LeafSet024')]
    print('sprites', [len(s) for s in scans])
    atlas, surface = np.zeros((CELL * 3, CELL * 4, 4), np.float32), np.full((CELL * 3, CELL * 4, 3), 0.5, np.float32)
    for i, name in enumerate(CELLS):
        light, warm, nx, ny, gloss, alpha = paint(name, scans, 40 + i)
        solid = alpha > 0.5
        rgb = np.dstack([light * (1 + 0.45 * warm), light * (1 - 0.1 * warm), light * (0.93 - 0.4 * warm)])
        detail = np.dstack([nx * 0.5 + 0.5, ny * 0.5 + 0.5, gloss])
        # Filtered edges read the nearest leaf, never the empty background.
        near = nd.distance_transform_edt(~solid, return_distances=False, return_indices=True)
        fade = np.clip(nd.distance_transform_edt(~solid) / 24, 0, 1)[..., None]
        for source, target, extra in ((rgb, atlas, alpha), (detail, surface, None)):
            filled = source[tuple(near)]
            filled = filled * (1 - fade) + source[solid].mean(0) * fade
            y, x = i // 4 * CELL, i % 4 * CELL
            target[y:y + CELL, x:x + CELL, :3] = filled
            if extra is not None:
                target[y:y + CELL, x:x + CELL, 3] = extra
        print(name, 'cover', round(float(solid.mean()), 2), 'light', round(float(light[solid].mean()), 2))
    save(atlas, 'leaves.webp', quality=84, exact=True)
    save(surface, 'leaves_surface.webp', quality=80)
    colour, relief = bark(barks)
    save(colour, 'bark.webp', quality=82)
    save(relief, 'bark_surface.webp', quality=78)
    print({p.name: p.stat().st_size for p in OUT.glob('*.webp')})


if __name__ == '__main__':
    main()
