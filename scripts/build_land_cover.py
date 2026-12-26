#!/usr/bin/env python3
"""Builds public/data/ucsd_land_cover.bin.gz, the ground map that draws and plants the campus.

The outlines come from vectors, so edges stay clean lines:
  1. the ground polygons of the campus survey (grass, planters, mulch, dirt, walks, lots),
  2. OpenStreetMap lawns, woods, scrub and pitches where that map ends,
  3. 0.6 m NAIP (colour and near infrared) where neither says anything, and
  4. src/world/splatOverrides.json for spots corrected by hand.
Roads, walks and buildings are drawn by the game itself. The soil under them takes the class of the ground beside
them, so a paving sliver never shows along a kerb.

The map covers WINDOW at 1 m. Lawn, paving, bed and bare ground each hold a signed distance to their outline
(128 = on the line, +-4 m). Bilinear distances cross at the true border, which reads as a sharp line from any
range where a class mask would blur. Everything else is natural ground: grove floor, dry grass and scrub.
A second set at 4 m holds canopy cover, aerial greenness and aerial brightness.

    node scripts/dump_modelled_ground.mjs
    python3 scripts/build_land_cover.py [--preview out.png]
"""
import argparse
import gzip
import json
import struct
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / 'data/raw/land_cover'
WINDOW = (-1700, -1150, 1250, 1990)  # minX, minZ, maxX, maxZ
FINE = 2  # working pixels per metre
REACH = 4.0
NATURAL, LAWN, PAVED, BED, BARE = range(5)
COLOURS = np.array([(110, 104, 62), (84, 150, 50), (200, 198, 192), (132, 84, 52), (214, 186, 130)], np.uint8)

SURVEYED = [  # painted in this order
    ({'IPC Forest'}, NATURAL),
    ({'Dirt', 'Gravel', 'Baseball Field', 'Sand'}, BARE),
    ({'Rock'}, NATURAL),
    ({'Planter'}, 'planter'),
    ({'Mulch'}, BED),
    ({'Grass', 'Soccer Field', 'Softball Field'}, LAWN),
    ({'Street', 'Service Road', 'Parking Lot', 'Sidewalk', 'Walking Path', 'Bike Path', 'Hardcourt', 'Curb', 'Gutter',
      'Tennis Court Interior', 'Tennis Court Exterior', 'Athletic Track', 'Building', 'Shed', 'Tank', 'Wall',
      'Miscellaneous Structures', 'Pool / Fountain', 'Pool/Fountain', 'Dock / Pier'}, PAVED),
]
OSM = {'grass': LAWN, 'lawn': LAWN, 'wood': NATURAL, 'forest': NATURAL, 'scrub': NATURAL, 'heath': NATURAL,
       'sand': BARE, 'beach': BARE}
PITCH = {'tennis': PAVED, 'basketball': PAVED, 'pickleball': PAVED, 'badminton': PAVED, 'beachvolleyball': BARE}
CONCRETE = {'Sidewalk', 'Walking Path', 'Bike Path', 'Curb', 'Gutter', 'Wall', 'Miscellaneous Structures', 'Building', 'Hardcourt'}
ASPHALT = {'Street', 'Service Road', 'Parking Lot'}
LARGE_PLANTER = 1500  # m2; a bigger "planter" is a bank or a grove, not a mulched bed

width, height = WINDOW[2] - WINDOW[0], WINDOW[3] - WINDOW[1]


def pixels(ring):
    return [((x - WINDOW[0]) * FINE, (z - WINDOW[1]) * FINE) for x, z in ring]


def area(ring):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1]))) / 2


def visible(ring):
    return len(ring) >= 3 and max(p[0] for p in ring) > WINDOW[0] and min(p[0] for p in ring) < WINDOW[2] \
        and max(p[1] for p in ring) > WINDOW[1] and min(p[1] for p in ring) < WINDOW[3]


def paint(canvas, rings, value):
    """Fills outer rings and restores what was under their holes."""
    rings = [r for r in rings if visible(r)]
    if len(rings) == 1:
        ImageDraw.Draw(canvas).polygon(pixels(rings[0]), fill=value)
    elif rings:
        xs, zs = zip(*(p for r in rings for p in pixels(r)))
        box = (max(0, int(min(xs)) - 1), max(0, int(min(zs)) - 1), min(canvas.width, int(max(xs)) + 2), min(canvas.height, int(max(zs)) + 2))
        if box[0] >= box[2] or box[1] >= box[3]:
            return
        mask = np.zeros((box[3] - box[1], box[2] - box[0]), bool)
        for r in rings:
            part = Image.new('1', (mask.shape[1], mask.shape[0]))
            ImageDraw.Draw(part).polygon([(x - box[0], z - box[1]) for x, z in pixels(r)], fill=1)
            mask ^= np.asarray(part)
        canvas.paste(value, box[:2], Image.fromarray(mask))


def aerial():
    """NAIP bands over the window at the working resolution."""
    out = np.zeros((height * FINE, width * FINE, 4), np.uint8)
    size = 1050 * FINE
    for row in range(4):
        for col in range(4):
            x0, z0 = (-2550 + col * 1050 - WINDOW[0]) * FINE, (-1850 + row * 1050 - WINDOW[1]) * FINE
            x1, z1 = max(0, x0), max(0, z0)
            x2, z2 = min(out.shape[1], x0 + size), min(out.shape[0], z0 + size)
            if x1 >= x2 or z1 >= z2:
                continue
            tile = Image.open(RAW / f'naip_{row}_{col}.png')
            bands = [np.asarray(b.resize((size, size), Image.Resampling.BICUBIC)) for b in tile.split()]
            out[z1:z2, x1:x2] = np.dstack(bands)[z1 - z0:z2 - z0, x1 - x0:x2 - x0]
    return out


def nearest(land, unknown):
    index = nd.distance_transform_edt(unknown, return_distances=False, return_indices=True)
    return land[tuple(index)]


def drop_specks(land, kinds, square_metres):
    for kind in kinds:
        labels, count = nd.label(land == kind)
        sizes = np.bincount(labels.ravel(), minlength=count + 1) / FINE ** 2
        small = sizes[labels] < square_metres
        small &= labels > 0
        land = nearest(land, small)
    return land


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--preview')
    parser.add_argument('--out', default=str(ROOT / 'public/data/ucsd_land_cover.bin.gz'))
    args = parser.parse_args()
    shape = (height * FINE, width * FINE)

    photo = aerial().astype(np.float32)
    red, green, blue, infrared = (nd.gaussian_filter(photo[..., i], 1.2) for i in range(4))
    vegetation = (infrared - red) / (infrared + red + 1)
    brightness = (red + green + blue) / 765
    warmth = (red - blue) / (red + 1)
    rough = np.sqrt(np.maximum(nd.uniform_filter(photo[..., 1] ** 2, 9) - nd.uniform_filter(photo[..., 1], 9) ** 2, 0))
    leafy = green > red * 1.02

    guess = np.full(shape, NATURAL, np.uint8)
    # Surf, kelp and bluff scrub west of the shore drive also read as smooth and green.
    inland = np.arange(shape[1])[None] / FINE + WINDOW[0] > -1000
    guess[(vegetation > 0.3) & leafy & (rough < 6.5) & (brightness > 0.25) & inland] = LAWN
    guess[(vegetation < 0.07) & (warmth < 0.17)] = PAVED
    guess[(vegetation < 0.13) & (warmth >= 0.17) & (brightness > 0.5)] = BARE
    share = np.stack([nd.uniform_filter((guess == k).astype(np.float32), 9) for k in range(5)])
    guess = drop_specks(share.argmax(0).astype(np.uint8), (LAWN,), 350)
    guess = drop_specks(guess, (PAVED, BARE, NATURAL), 120)

    unset = 255
    canvas = Image.new('L', (shape[1], shape[0]), unset)
    for a in json.loads((ROOT / 'data/raw/osm_ucsd.json').read_text())['areas']:
        kind = PITCH.get(a.get('sport'), LAWN) if a['kind'] == 'pitch' else OSM.get(a['kind'])
        if kind is not None:
            paint(canvas, [[((p['lon'] + 117.23765) * 93480, (32.88116 - p['lat']) * 110900) for p in a['polygon']]], kind)
    basemap = json.loads((RAW / 'basemap.json').read_text())
    for types, kind in SURVEYED:
        for s in basemap:
            if s['type'] in types and s['rings']:
                value = kind if kind != 'planter' else NATURAL if area(s['rings'][0]) > LARGE_PLANTER else BED
                paint(canvas, s['rings'], value)
    mapped = np.array(canvas)
    # The survey tells concrete from asphalt where tree shade or cars mislead the aerial.
    pavement = Image.new('L', (shape[1], shape[0]))
    for s in basemap:
        if s['type'] in CONCRETE | ASPHALT and s['rings']:
            paint(pavement, s['rings'], 1 if s['type'] in CONCRETE else 2)
    pavement = np.array(pavement)
    land = np.where(mapped == unset, guess, mapped)

    # Everything the game draws over the soil.
    modelled = json.loads((RAW / 'modelled.json').read_text())
    cover = Image.new('1', (shape[1], shape[0]))
    draw = ImageDraw.Draw(cover)
    for ring in modelled['buildings'] + modelled['fills']:
        if visible(ring):
            draw.polygon(pixels(ring), fill=1)
    roofs = np.array(cover)
    for strip in modelled['strips']:
        line, half = pixels(strip['points']), strip['width'] * FINE / 2
        draw.line(line, fill=1, width=max(1, round(half * 2)), joint='curve')
        for x, z in line:
            draw.ellipse((x - half, z - half, x + half, z + half), fill=1)
    cover = np.array(cover)

    # Paving stays only where a plaza or a walk of its own is left after the modelled strips are taken out.
    paved = (land == PAVED) & ~cover
    disc = np.hypot(*np.mgrid[-3:4, -3:4]) <= 3
    broad = nd.binary_opening(paved, disc)
    broad = nd.binary_dilation(broad, disc) & paved
    away = nd.distance_transform_edt(~cover) > 2.5 * FINE
    labels, count = nd.label(paved & ~broad)
    lonely = np.bincount(labels.ravel(), (away & (labels > 0)).ravel(), count + 1) / np.maximum(1, np.bincount(labels.ravel(), minlength=count + 1))
    size = np.bincount(labels.ravel(), minlength=count + 1) / FINE ** 2
    keep = broad | ((labels > 0) & (lonely[labels] > 0.5) & (size[labels] > 25))
    unknown = cover | ((land == PAVED) & ~keep)
    land = nearest(land, unknown)
    # The ground right under a wide road or a building is never seen, so any class will do there.
    land = drop_specks(land, (PAVED, NATURAL, LAWN, BARE), 12)
    land = drop_specks(land, (BED,), 2)

    for entry in json.loads((ROOT / 'src/world/splatOverrides.json').read_text()):
        x0, z0, x1, z1 = entry['bounds']
        kind = {'lawn': LAWN, 'hardscape': PAVED, 'sand': BARE, 'scrub': NATURAL, 'bed': BED}[entry['class']]
        a, b, c, d = ((x0 - WINDOW[0]) * FINE, (z0 - WINDOW[1]) * FINE, (x1 - WINDOW[0]) * FINE, (z1 - WINDOW[1]) * FINE)
        land[int(max(0, b)):int(max(0, d)), int(max(0, a)):int(max(0, c))] = kind

    channels = []
    for kind in (LAWN, PAVED, BED, BARE):
        inside = land == kind
        distance = (nd.distance_transform_edt(inside) - nd.distance_transform_edt(~inside)) / FINE
        distance = np.clip(distance + np.where(inside, -0.25, 0.25), -REACH, REACH)
        coarse = distance.reshape(height, FINE, width, FINE).mean((1, 3))
        channels.append(np.clip(128 + coarse * 127 / REACH, 0, 255).round().astype(np.uint8))

    # Broad fields at 4 m.
    trees = json.loads((ROOT / 'public/data/ucsd_trees.json').read_text())['trees']
    coarse = Image.new('L', (width, height))
    draw = ImageDraw.Draw(coarse)
    for x, z, _, crown, *_ in trees:
        r = crown + 1.2
        draw.ellipse((x - WINDOW[0] - r, z - WINDOW[1] - r, x - WINDOW[0] + r, z - WINDOW[1] + r), fill=255)
    canopy = nd.gaussian_filter(np.asarray(coarse).astype(np.float32), 2.2)
    w4, h4 = width // 4, height // 4
    blocks = lambda a, n: a[:h4 * n, :w4 * n].reshape(h4, n, w4, n).mean((1, 3))
    soil = ~cover & ~roofs
    weight = np.maximum(nd.gaussian_filter(soil.astype(np.float32), 5), 1e-3)
    open_mean = lambda a: nd.gaussian_filter(np.where(soil, a, 0).astype(np.float32), 5) / weight
    greenness = np.clip((open_mean(vegetation) + 0.05) / 0.5, 0, 1) * 255
    brightness = np.where(pavement == 1, np.maximum(brightness, 0.52), np.where(pavement == 2, np.minimum(brightness, 0.24), brightness))
    light = np.clip(open_mean(brightness) / 0.8, 0, 1) * 255
    fields = [blocks(canopy, 4), blocks(greenness, 4 * FINE), blocks(light, 4 * FINE)]

    header = struct.pack('<4siiiiIIII', b'UCL1', *WINDOW, width, height, w4, h4)
    body = b''.join(np.diff(a.astype(np.int16), axis=1, prepend=0).astype(np.uint8).tobytes()
                    for a in channels + [f.round().astype(np.uint8) for f in fields])
    out = Path(args.out)
    out.write_bytes(gzip.compress(header + body, 9, mtime=0))
    np.save(RAW / 'land.npy', land)
    np.save(RAW / 'cover.npy', cover)
    np.save(RAW / 'vegetation.npy', (np.clip(vegetation, -1, 1) * 127).astype(np.int8))
    print(out.stat().st_size, 'bytes;', {name: f'{(land[~cover] == k).mean():.1%}'
          for name, k in zip(('natural', 'lawn', 'paved', 'bed', 'bare'), range(5))})
    if args.preview:
        image = COLOURS[land]
        image[cover] = (70, 74, 84)
        Image.fromarray(image).save(args.preview)


if __name__ == '__main__':
    main()
