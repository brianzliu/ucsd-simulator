#!/usr/bin/env python3
"""Plants the campus: writes public/data/ucsd_plants.bin.gz from the land cover of build_land_cover.py.

The campus survey maps where beds are, the aerial shows where the ground is really covered (near infrared) and the
1 m DEM where it is steep. No public map names the shrubs, so species follow photographs of each kind of place
(map-agents/areas/flora/refs/SOURCES.md):
  beds        each bed takes one palette: tall shrubs at the back or against a wall, then grasses, agaves or
              strap leaves, then groundcover at the front edge
  walls       clipped hedges and mounds in runs along buildings where the aerial shows green at the wall
  groves      nearly bare litter with a few toyon and grasses
  banks       thickets on steep or green ground
  coast       sagebrush, buckwheat and lemonade berry on the bluffs, ice plant along the shore road
Lawns, paving, sports fields and doorways stay open. foliage.ts drops any plant that would touch a wall, walk,
door, collider or pool of the finished world.

    python3 scripts/build_planting.py [--preview out.png]
"""
import argparse
import gzip
import json
import struct
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

from build_land_cover import BED, COLOURS, FINE, NATURAL, PAVED, RAW, ROOT, WINDOW, height, pixels, visible, width

# Order shared with src/world/understory.ts. The spacing is centre to centre in metres.
SPECIES = ['shrub', 'strap', 'agave', 'sage', 'buckwheat', 'evergreen', 'hedge', 'bloom', 'grass', 'aloe', 'iceplant', 'mat', 'meadow']
ID = {name: i for i, name in enumerate(SPECIES)}
GROWN = {'shrub', 'sage', 'buckwheat', 'evergreen'}
# back, middle, front
PALETTES = [
    ('shrub', 'strap', 'mat'), ('evergreen', 'grass', 'mat'), ('bloom', 'strap', 'mat'), ('shrub', 'grass', 'grass'),
    ('grass', 'agave', 'mat'), ('hedge', 'strap', 'strap'), ('shrub', 'bloom', 'mat'), ('sage', 'agave', 'grass'),
    ('evergreen', 'aloe', 'mat'), ('meadow', 'meadow', 'grass'),
]
SPACING = {'shrub': 1.35, 'strap': 0.85, 'agave': 1.3, 'sage': 1.5, 'buckwheat': 1.15, 'evergreen': 2.3, 'hedge': 0.8, 'bloom': 1.4,
           'grass': 1.05, 'aloe': 0.95, 'iceplant': 1.5, 'mat': 1.05, 'meadow': 0.95}


def noise(shape, metres, rng):
    cells = [max(4, int(s / FINE / metres) + 3) for s in shape]
    grid = rng.random(cells).astype(np.float32)
    rows = np.linspace(0, shape[0] / FINE / metres, shape[0], dtype=np.float32)
    cols = np.linspace(0, shape[1] / FINE / metres, shape[1], dtype=np.float32)
    i, j = np.floor(rows).astype(int), np.floor(cols).astype(int)
    fi, fj = rows - i, cols - j
    fi, fj = (fi * fi * (3 - 2 * fi))[:, None], (fj * fj * (3 - 2 * fj))[None]
    a, b, c, d = grid[np.ix_(i, j)], grid[np.ix_(i, j + 1)], grid[np.ix_(i + 1, j)], grid[np.ix_(i + 1, j + 1)]
    return (a * (1 - fj) + b * fj) * (1 - fi) + (c * (1 - fj) + d * fj) * fi


def slope():
    raw = gzip.decompress((ROOT / 'public/data/ucsd_dem_1m.bin.gz').read_bytes())
    min_x, max_x, min_z, max_z, cols, rows = struct.unpack('<iiiiII', raw[4:28])
    heights = np.cumsum(np.frombuffer(raw, np.int16, cols * rows, 32).reshape(rows, cols), axis=1, dtype=np.int32) * 0.02
    heights = nd.gaussian_filter(heights.astype(np.float32), 1.5)
    dz, dx = np.gradient(heights)
    x = np.clip((np.arange(width * FINE) + 0.5) / FINE + WINDOW[0] - min_x, 0, cols - 1).astype(int)
    z = np.clip((np.arange(height * FINE) + 0.5) / FINE + WINDOW[1] - min_z, 0, rows - 1).astype(int)
    return np.hypot(dx, dz)[np.ix_(z, x)], heights[np.ix_(z, x)]


class Planter:
    """Accepts candidates in random order while they keep their spacing from every plant already in."""

    def __init__(self):
        self.taken = {}
        self.rows = []

    def add(self, species, x, z, size, yaw, loose):
        gap = SPACING[species] * size * loose
        ci, cj = int(x // 5), int(z // 5)
        for i in (ci - 1, ci, ci + 1):
            for j in (cj - 1, cj, cj + 1):
                for px, pz, g in self.taken.get((i, j), ()):
                    if (px - x) ** 2 + (pz - z) ** 2 < ((gap + g) * 0.5) ** 2:
                        return
        self.taken.setdefault((ci, cj), []).append((x, z, gap))
        self.rows.append((ID[species], x, z, size, yaw))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--preview')
    parser.add_argument('--out', default=str(ROOT / 'public/data/ucsd_plants.bin.gz'))
    args = parser.parse_args()
    rng = np.random.default_rng(1960)
    land, cover = np.load(RAW / 'land.npy'), np.load(RAW / 'cover.npy')
    green = nd.gaussian_filter(np.load(RAW / 'vegetation.npy').astype(np.float32) / 127, 1.0)
    steep, ground = slope()
    shape = land.shape
    trees = json.loads((ROOT / 'public/data/ucsd_trees.json').read_text())['trees']
    modelled = json.loads((RAW / 'modelled.json').read_text())
    roof = Image.new('1', (shape[1], shape[0]))
    for ring in modelled['buildings']:
        if visible(ring):
            ImageDraw.Draw(roof).polygon(pixels(ring), fill=1)
    to_wall = nd.distance_transform_edt(~np.array(roof)) / FINE
    along = np.gradient(nd.gaussian_filter(to_wall.astype(np.float32), 1.5))
    to_cover = nd.distance_transform_edt(~cover) / FINE
    crown = Image.new('1', (shape[1], shape[0]))
    trunk = np.ones(shape, bool)
    for x, z, _, r, *_ in trees:
        i, j = (z - WINDOW[1]) * FINE, (x - WINDOW[0]) * FINE
        if 0 <= i < shape[0] and 0 <= j < shape[1]:
            ImageDraw.Draw(crown).ellipse((j - r * FINE, i - r * FINE, j + r * FINE, i + r * FINE), fill=1)
            trunk[int(i), int(j)] = False
    crown = np.array(crown)
    to_trunk = nd.distance_transform_edt(trunk) / FINE
    patch, drift, runs = noise(shape, 9, rng), noise(shape, 34, rng), noise(shape, 7, rng)
    x_of, z_of = lambda j: WINDOW[0] + (j + 0.5) / FINE, lambda i: WINDOW[1] + (i + 0.5) / FINE
    open_ground = (to_cover > 0.55) & (to_wall > 0.55) & (to_trunk > 0.7)
    planter = Planter()

    def scatter(mask, chance, choose, loose=1.0):
        """Tries a random share of the cells in a mask. `choose` returns a species and a size, or nothing.
        `loose` stretches the spacing."""
        i, j = np.nonzero(mask)
        pick = rng.random(len(i)) < (chance[i, j] if isinstance(chance, np.ndarray) else chance)
        i, j = i[pick], j[pick]
        order = rng.permutation(len(i))
        for a, b in zip(i[order], j[order]):
            plant = choose(a, b)
            if plant and plant[0] in GROWN:  # shrubs away from any walk are never cut back
                plant = plant[0], plant[1] * (1 + 0.55 * min(1, max(0, to_cover[a, b] - 4) / 14))
            if plant:
                planter.add(plant[0], x_of(b) + (rng.random() - 0.5) / FINE, z_of(a) + (rng.random() - 0.5) / FINE, plant[1],
                            np.arctan2(-along[0][a, b], along[1][a, b]) % (2 * np.pi) if plant[0] == 'hedge' else rng.random() * 2 * np.pi, loose)

    x_grid = np.arange(shape[1]) / FINE + WINDOW[0]

    # Plants a visitor can walk up to stand close; ground far from any walk or road needs only its larger shrubs.
    near = np.clip(1.25 - to_cover / 28, 0.3, 1)

    # Beds.
    beds, count = nd.label(land == BED)
    palette = rng.integers(0, len(PALETTES), count + 1)
    inside = nd.distance_transform_edt(land == BED) / FINE
    deepest = nd.maximum(inside, beds, np.arange(count + 1))

    def in_bed(a, b):
        bed = beds[a, b]
        back, middle, front = PALETTES[palette[bed] if deepest[bed] < 9 else (palette[bed] + int(drift[a, b] * 4)) % len(PALETTES)]
        depth, wall = inside[a, b], to_wall[a, b]
        if wall < 1.6 or (deepest[bed] > 1.6 and depth > 0.62 * deepest[bed]):
            species = back
        elif depth < 0.75:
            species = front
        else:
            species = middle if patch[a, b] < 0.62 else front
        if patch[a, b] > 0.93 and depth > 1:
            return None
        return species, (1.25 if species == 'mat' else 0.8) + 0.4 * rng.random()
    scatter((land == BED) & open_ground & (inside > 0.3) & (inside < 14), 0.32 * near, in_bed, 1.22)
    bedded = len(planter.rows)

    # Foundation planting: runs of hedge or mounds where the aerial shows green at the wall.
    kind_of_run = noise(shape, 26, rng)

    def at_wall(a, b):
        if runs[a, b] < 0.34:
            return None
        k = kind_of_run[a, b]
        if to_wall[a, b] < 1.35:
            return ('hedge', 1.0) if k > 0.58 else ('shrub', 0.8 + 0.35 * rng.random()) if k > 0.36 else ('bloom', 0.8 + 0.3 * rng.random())
        return ('strap' if k > 0.5 else 'mat', 0.8 + 0.3 * rng.random())
    wall_green = nd.maximum_filter(green, 5) > 0.1
    scatter((land != PAVED) & (land != BED) & open_ground & (to_wall < 2.2) & (x_grid > -1000) & wall_green, 0.4, at_wall, 1.15)
    walls = len(planter.rows)

    # Wild ground on campus: thickets on banks and where the aerial is green, litter with few plants under gums.
    wild = (land == NATURAL) & open_ground & (to_cover > 0.9)
    inland = x_grid > -760
    lush = np.clip((green - 0.04) / 0.16, 0, 1)
    bank = np.clip((steep - 0.12) / 0.3, 0, 1)
    # Shrubs close up into thickets with bare or grassy gaps between them, wider under tree crowns.
    cover_share = np.clip(np.where(crown, 0.12, 0.95) * lush + 0.45 * bank * (0.4 + lush), 0, 0.9)
    level = np.sort(patch[::7, ::7].ravel())
    thicket = np.clip((patch - level[((1 - cover_share) * (len(level) - 1)).astype(int)]) * 9, 0, 1)

    def on_bank(a, b):
        r, d = rng.random(), drift[a, b]
        if crown[a, b] and r < 0.45:
            return 'evergreen' if r < 0.12 else 'grass', 0.7 + 0.5 * rng.random()
        if d < 0.36:
            return ('sage' if r < 0.55 else 'buckwheat' if r < 0.8 else 'evergreen'), 1.1 + 0.6 * rng.random()
        if d < 0.62:
            return ('evergreen' if r < 0.45 else 'shrub' if r < 0.8 else 'grass'), 1.1 + 0.6 * rng.random()
        return ('shrub' if r < 0.35 else 'grass' if r < 0.6 else 'sage' if r < 0.8 else 'bloom' if r < 0.88 else 'mat'), 1.1 + 0.6 * rng.random()
    scatter(wild & inland, thicket * np.maximum(near, 0.55) * 0.12, on_bank, 1.3)
    banks = len(planter.rows)

    # Coast: closed sage scrub on the bluffs, thinner on dry benches; ice plant beside the shore drives.
    above_sea = ground
    coast = wild & ~inland & (above_sea > 5) & (steep < 0.95)
    dense = np.clip((patch - level[((1 - np.clip(0.35 + 0.5 * lush, 0, 0.8)) * (len(level) - 1)).astype(int)]) * 9, 0.02, 1)

    def on_coast(a, b):
        r, d = rng.random(), patch[a, b]
        if above_sea[a, b] < 22 and drift[a, b] > 0.55:
            return 'iceplant', 0.8 + 0.6 * rng.random()
        if d > 0.66 or steep[a, b] > 0.5:
            return ('evergreen' if r < 0.55 else 'sage'), 1.0 + 0.6 * rng.random()
        return ('sage' if r < 0.6 else 'buckwheat' if r < 0.92 else 'agave'), 1.0 + 0.5 * rng.random()
    scatter(coast, dense * near * 0.09, on_coast, 1.7)

    rows = planter.rows
    # Tile order keeps neighbours together for the compressor and the loader.
    rows.sort(key=lambda r: (r[0], int(r[2] // 64), int(r[1] // 64), r[2]))
    table = np.array(rows)
    out = b'UCP1' + struct.pack('<I', len(rows)) + table[:, 0].astype(np.uint8).tobytes() \
        + np.round(table[:, 1] * 10).astype('<i2').tobytes() + np.round(table[:, 2] * 10).astype('<i2').tobytes() \
        + np.round(table[:, 3] * 100).astype(np.uint8).tobytes() + (table[:, 4] / (2 * np.pi) * 256).astype(np.int64).astype(np.uint8).tobytes()
    path = Path(args.out)
    path.write_bytes(gzip.compress(out, 9, mtime=0))
    print(f'{len(rows)} plants ({bedded} in beds, {walls - bedded} at walls, {banks - walls} on banks, {len(rows) - banks} on the coast), {path.stat().st_size} bytes')
    print({name: int((table[:, 0] == i).sum()) for i, name in enumerate(SPECIES)})
    if args.preview:
        image = (COLOURS[land] * 0.75).astype(np.uint8)
        image[cover] = (60, 64, 74)
        tone = np.array([(40, 110, 30), (120, 200, 60), (150, 210, 200), (150, 170, 140), (190, 110, 60), (20, 70, 20), (0, 160, 0), (230, 60, 150),
                         (230, 220, 90), (255, 90, 0), (90, 220, 160), (0, 120, 90), (210, 200, 140)], np.uint8)
        i, j = ((table[:, 2] - WINDOW[1]) * FINE).astype(int), ((table[:, 1] - WINDOW[0]) * FINE).astype(int)
        for di in (0, 1):
            for dj in (0, 1):
                image[np.clip(i + di, 0, shape[0] - 1), np.clip(j + dj, 0, shape[1] - 1)] = tone[table[:, 0].astype(int)]
        Image.fromarray(image).save(args.preview)


if __name__ == '__main__':
    main()
