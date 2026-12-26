#!/usr/bin/env python3
"""Corrects the ground of the west and central campus without redoing the rest of the map.

build_land_cover.py and build_planting.py redraw everything, including the ground beyond the campus survey that
patch_east_side_ground.py classified afterwards. This runs both into a temporary folder and copies only BOXES into the
published files, then writes public/data/ucsd_asphalt.bin.gz: a signed distance to the asphalt outlines of the campus
survey, so car parks and drives end on a line instead of fading into the concrete beside them. Run build_asphalt.py after
it, which redraws those outlines in the north and east. Running both twice gives the same result.

    node scripts/dump_modelled_ground.mjs && python3 scripts/patch_west_ground.py && python3 scripts/build_asphalt.py
"""
import gzip
import json
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

import build_land_cover as base
from build_land_cover import ASPHALT, CONCRETE, FINE, RAW, ROOT, WINDOW, height, width

BOXES = [
    (-300, 226, -160, 330),     # Sun God Lawn, once hidden under a site outline that counted as a building
    (-426, 412, -358, 476),     # Natatorium
    (-1700, 1790, -1250, 1990), # south end of Scripps, beyond the first window
]
SURVEY_SOUTH = -1250  # east of this the campus survey has nothing south of z 1800
CELL, REACH, LEVELS = 2, 3.0, 24
LAND, PLANTS = ROOT / 'public/data/ucsd_land_cover.bin.gz', ROOT / 'public/data/ucsd_plants.bin.gz'


def read_land(path):
    raw = gzip.decompress(Path(path).read_bytes())
    window, (w, h, w4, h4) = struct.unpack('<iiii', raw[4:20]), struct.unpack('<IIII', raw[20:36])
    planes, at = [], 36
    for cols, rows in [(w, h)] * 4 + [(w4, h4)] * 3:
        planes.append(np.cumsum(np.frombuffer(raw, np.uint8, cols * rows, at).reshape(rows, cols), axis=1, dtype=np.uint8))
        at += cols * rows
    return window, planes


def packed(planes):
    return b''.join(np.diff(p.astype(np.int16), axis=1, prepend=0).astype(np.uint8).tobytes() for p in planes)


def read_plants(path):
    raw = gzip.decompress(Path(path).read_bytes())
    count, = struct.unpack('<I', raw[4:8])
    parts, at = [], 8
    for kind in ('u1', '<i2', '<i2', 'u1', 'u1'):
        parts.append(np.frombuffer(raw, kind, count, at))
        at += parts[-1].nbytes
    return parts


def raster_south(fresh):
    """South of the old window and east of the survey, the 2 m raster already drew the ground: keep its classes."""
    splat = Image.open(ROOT / 'public/textures/ucsd_splatmap.png').convert('RGB')
    min_x, min_z, span = SPLAT
    x0, x1, z0, z1 = SURVEY_SOUTH, WINDOW[2], 1800, WINDOW[3]
    k = splat.width / span
    crop = splat.resize(((x1 - x0) * FINE, (z1 - z0) * FINE), Image.Resampling.BICUBIC,
                        box=((x0 - min_x) * k, (z0 - min_z) * k, (x1 - min_x) * k, (z1 - min_z) * k))
    score = np.asarray(crop).astype(np.float32) / 255 - 0.5
    # What the raster calls sand up here is dry scrub on the aerial.
    land = np.where(score.max(-1) > 0, np.array([base.LAWN, base.PAVED, base.NATURAL])[score.argmax(-1)], base.NATURAL).astype(np.uint8)
    land = base.drop_specks(land, (base.LAWN, base.PAVED, base.NATURAL), 400)
    for i, kind in enumerate((base.LAWN, base.PAVED, base.BED, base.BARE)):
        inside = land == kind
        d = np.clip((nd.distance_transform_edt(inside) - nd.distance_transform_edt(~inside)) / FINE + np.where(inside, -0.25, 0.25), -base.REACH, base.REACH) \
            if inside.any() else np.full(land.shape, -base.REACH)
        d = d.reshape(z1 - z0, FINE, x1 - x0, FINE).mean((1, 3))
        fresh[i][z0 - WINDOW[1]:, x0 - WINDOW[0]:] = np.clip(128 + d * 127 / base.REACH, 0, 255).round().astype(np.uint8)


# minX, minZ and span of ucsd_splatmap.png, as in terrain.ts.
SPLAT = (-2550, -1850, 4200)


def main():
    with tempfile.TemporaryDirectory() as folder:
        run = lambda script, name: subprocess.run([sys.executable, str(ROOT / 'scripts' / script), '--out', f'{folder}/{name}'], check=True)
        run('build_land_cover.py', 'land.gz')
        run('build_planting.py', 'plants.gz')
        _, fresh = read_land(f'{folder}/land.gz')
        new_plants = read_plants(f'{folder}/plants.gz')
    window, old = read_land(LAND)
    raster_south(fresh)
    out = []
    for i, plane in enumerate(fresh):
        step = 1 if i < 4 else 4
        rows, cols = old[i].shape
        merged = plane.copy()
        merged[:rows, :cols] = old[i]
        for x0, z0, x1, z1 in BOXES:
            box = np.s_[(z0 - WINDOW[1]) // step:-(-(z1 - WINDOW[1]) // step), (x0 - WINDOW[0]) // step:-(-(x1 - WINDOW[0]) // step)]
            merged[box] = plane[box]
        out.append(merged)
    header = struct.pack('<4siiiiIIII', b'UCL1', *WINDOW, width, height, width // 4, height // 4)
    LAND.write_bytes(gzip.compress(header + packed(out), 9, mtime=0))

    old_plants = read_plants(PLANTS)
    boxed = lambda p: np.any([(p[1] / 10 >= x0) & (p[1] / 10 < x1) & (p[2] / 10 >= z0) & (p[2] / 10 < z1) for x0, z0, x1, z1 in BOXES], axis=0)
    keep, add = ~boxed(old_plants), boxed(new_plants)
    parts = [np.concatenate([a[keep], b[add]]) for a, b in zip(old_plants, new_plants)]
    order = np.lexsort((parts[2], parts[1] // 640, parts[2] // 640, parts[0]))
    PLANTS.write_bytes(gzip.compress(b'UCP1' + struct.pack('<I', len(order)) + b''.join(p[order].tobytes() for p in parts), 9, mtime=0))

    # Asphalt. The survey decides where it maps the paving, the brightness of the aerial everywhere else.
    canvas = Image.new('L', (width * FINE, height * FINE))
    for s in json.loads((RAW / 'basemap.json').read_text()):
        if s['type'] in (CONCRETE | ASPHALT) - {'Curb', 'Gutter', 'Wall'} and s['rings']:
            base.paint(canvas, s['rings'], 1 if s['type'] in CONCRETE else 2)
    known = np.array(canvas)
    light = Image.fromarray(out[6]).resize((width * FINE, height * FINE), Image.Resampling.BILINEAR)
    paved = np.repeat(np.repeat(out[1] >= 128, FINE, 0), FINE, 1)
    asphalt = np.where(known > 0, known == 2, np.asarray(light) < 0.415 * 255)
    # Away from paving the nearest paving decides, so an outline never bends at the edge of a car park.
    asphalt = asphalt[tuple(nd.distance_transform_edt(~(paved | (known > 0)), return_distances=False, return_indices=True))]
    asphalt = base.drop_specks(asphalt.astype(np.uint8), (0, 1), 60).astype(bool)
    distance = (nd.distance_transform_edt(asphalt) - nd.distance_transform_edt(~asphalt)) / FINE + np.where(asphalt, -0.25, 0.25)
    n = CELL * FINE
    coarse = np.clip(distance, -REACH, REACH).reshape(height // CELL, n, width // CELL, n).mean((1, 3))
    # A few levels are plenty between two straight outlines, and they pack into half the bytes.
    plane = np.clip(128 + (coarse / REACH * LEVELS / 2).round() * 254 / LEVELS, 0, 255).round().astype(np.uint8)
    path = ROOT / 'public/data/ucsd_asphalt.bin.gz'
    path.write_bytes(gzip.compress(struct.pack('<4sII', b'UCA1', *plane.shape[::-1]) + packed([plane]), 9, mtime=0))
    print({p.name: p.stat().st_size for p in (LAND, PLANTS, path)}, len(order), 'plants')


if __name__ == '__main__':
    main()
