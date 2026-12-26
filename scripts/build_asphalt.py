#!/usr/bin/env python3
"""Redraws the north and east of public/data/ucsd_asphalt.bin.gz: where paving is asphalt and where it is concrete.

The land cover knows one class of paving, and its brightness field has cells of 4 m, which smears car parks into the
walks beside them. This map holds a signed distance to the line between the two (128 = on it, +-3 m, asphalt above)
in cells of 2 m, so the line stays sharp. patch_west_ground.py writes the whole map, and this corrects MAPPED in it. The campus survey says which is which. Where it ends, NAIP brightness does.
Ground that is not paved takes the kind of the nearest paving, so no rim of the other kind shows along a bed.

    python3 scripts/build_asphalt.py [--preview out.png]        after patch_west_ground.py
"""
import argparse
import gzip
import json
import struct
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

import build_land_cover as base
from build_land_cover import FINE, WINDOW, height, width
from patch_west_ground import CELL, REACH, packed

ROOT = Path(__file__).resolve().parent.parent
# Warren, Pepper Canyon, health sciences, the Theatre District and all north of them, as minX, minZ, maxX, maxZ.
MAPPED = [(-760, WINDOW[1], WINDOW[2], -215), (195, WINDOW[1], WINDOW[2], WINDOW[3]), (-30, 430, WINDOW[2], WINDOW[3]), (-330, 850, WINDOW[2], WINDOW[3])]
CONCRETE = {'Sidewalk', 'Walking Path', 'Bike Path', 'Miscellaneous Structures', 'Hardcourt'}
ASPHALT = {'Street', 'Service Road', 'Parking Lot'}
# Garages newer than the building list, as x0, z0, x1, z1. Their pale decks are not concrete paving.
DECKS = [(470, 751, 553, 839), (553, 751, 618, 839)]
BRIGHT = 0.56  # weathered asphalt stays below this in NAIP, concrete above


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--preview')
    args = parser.parse_args()
    canvas = Image.new('L', (width * FINE, height * FINE))
    for kinds, value in ((ASPHALT, 2), (CONCRETE, 1)):
        for s in json.loads((base.RAW / 'basemap.json').read_text()):
            if s['type'] in kinds and s['rings']:
                base.paint(canvas, s['rings'], value)
    kind = np.array(canvas)
    data = gzip.decompress((ROOT / 'public/data/ucsd_land_cover.bin.gz').read_bytes())
    planes = [np.cumsum(np.frombuffer(data, np.uint8, width * height, 36 + i * width * height).reshape(height, width), axis=1, dtype=np.uint8) for i in range(4)]
    paved = np.repeat(np.repeat((np.argmax(planes, 0) == 1) & (planes[1] >= 128), FINE, 0), FINE, 1)
    photo = base.aerial()[..., :3].astype(np.float32).sum(2) / 765
    guess = np.where(nd.gaussian_filter(photo, 3) > BRIGHT, 1, 2).astype(np.uint8)
    # Light patches in a guessed yard are roofs, trucks or glare unless they are as large as a plaza.
    guess = np.where(nd.uniform_filter((guess == 1).astype(np.float32), 25) > 0.5, 1, 2).astype(np.uint8)
    roofs = Image.new('1', kind.shape[::-1])
    for ring in json.loads((base.RAW / 'modelled.json').read_text())['buildings']:
        if base.visible(ring):
            ImageDraw.Draw(roofs).polygon(base.pixels(ring), fill=1)
    for x0, z0, x1, z1 in DECKS:
        ImageDraw.Draw(roofs).rectangle([base.pixels([(x0, z0)])[0], base.pixels([(x1, z1)])[0]], fill=1)
    guess = base.nearest(guess, nd.binary_dilation(np.array(roofs), iterations=3 * FINE))
    unmapped = (kind == 0) & paved
    for value in (1, 2):
        labels, count = nd.label(unmapped & (guess == value))
        size = np.bincount(labels.ravel(), minlength=count + 1) / FINE ** 2
        guess[(labels > 0) & (size[labels] < 2500)] = 3 - value
    kind = np.where(unmapped, guess, kind).astype(np.uint8)
    # Slivers of either kind are kerbs, cars or shadows.
    for value, least in ((1, 30), (2, 60)):
        labels, count = nd.label(kind == value)
        size = np.bincount(labels.ravel(), minlength=count + 1) / FINE ** 2
        kind[(labels > 0) & (size[labels] < least)] = 0
    kind = base.nearest(kind, kind == 0)
    inside = kind == 2
    distance = np.where(inside, nd.distance_transform_edt(inside), -nd.distance_transform_edt(~inside)) / FINE
    distance = np.clip(distance - np.sign(distance) * 0.25, -REACH, REACH)
    n = FINE * CELL
    coarse = distance.reshape(height // CELL, n, width // CELL, n).mean((1, 3))
    plane = np.clip(128 + coarse * 127 / REACH, 0, 255).round().astype(np.uint8)
    # Nobody sees this map more than a few metres from paving. One flat value there keeps the file small.
    seen = nd.binary_dilation(paved.reshape(height // CELL, n, width // CELL, n).any((1, 3)), iterations=2)
    plane[~seen] = 255
    out = ROOT / 'public/data/ucsd_asphalt.bin.gz'
    raw = gzip.decompress(out.read_bytes())
    whole = np.cumsum(np.frombuffer(raw, np.uint8, offset=12).reshape(plane.shape), axis=1, dtype=np.uint8)
    for x0, z0, x1, z1 in MAPPED:
        box = np.s_[(z0 - WINDOW[1]) // CELL:(z1 - WINDOW[1]) // CELL, (x0 - WINDOW[0]) // CELL:(x1 - WINDOW[0]) // CELL]
        whole[box] = plane[box]
    out.write_bytes(gzip.compress(raw[:12] + packed([whole]), 9, mtime=0))
    print(out.stat().st_size, 'bytes')
    if args.preview:
        image = np.where(inside, 90, 215).astype(np.uint8)
        image[~paved] = image[~paved] // 3
        Image.fromarray(image).save(args.preview)


if __name__ == '__main__':
    main()
