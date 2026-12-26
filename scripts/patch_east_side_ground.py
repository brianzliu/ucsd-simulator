#!/usr/bin/env python3
"""Corrects the ground beyond the campus survey map: car parks, streets and gardens east and south of campus.

The cached aerial tiles of build_land_cover.py carry no near infrared, so where the survey map ends it sees no paving
and leaves scrub. This reads the infrared separately, reclassifies only those unmapped cells inside REGIONS, and
drops the plants that would then stand on a car park. `--only 5,6` limits a run to some of the regions, which
leaves the others exactly as they are. Run it after build_land_cover.py and build_planting.py.
Running it twice gives the same result.

    python3 scripts/patch_east_side_ground.py --raw data/raw --infrared <dir> [--fetch] [--preview out.png]
"""
import argparse
import gzip
import json
import struct
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

import build_land_cover as base
from build_land_cover import BARE, BED, FINE, LAWN, NATURAL, PAVED, REACH, WINDOW, height, width

ROOT = Path(__file__).resolve().parent.parent
REGIONS = [(800, -1150, 1250, 1800), (-560, 1065, 1250, 1800), (-300, 850, 1250, 1800), (-1360, 850, -560, 1062), (-560, -1150, 1250, -930),
           (400, 400, 805, 862), (366, -906, 800, -676), (776, 349, 800, 556)]
# The VA campus, flown while its new wing was a building site. Its bare soil has since been planted.
PLANTED = (400, 520, 720, 862)
# The survey maps the deck of the Mesa Housing bridge as a path. The canyon floor below it is open ground.
CANYON = [(1030, 577), (1055, 582), (1110, 596), (1162, 607), (1162, 620), (1110, 606), (1055, 594), (1030, 588)]
SERVICE = 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage'


def fetch(folder):
    """Near infrared, red and blue as opaque PNG, on the same tiles as build_land_cover.py."""
    folder.mkdir(parents=True, exist_ok=True)
    geo = lambda x, z: (x / 93480 - 117.23765, 32.88116 - z / 110900)
    for row in range(4):
        for col in range(4):
            path = folder / f'{row}_{col}.png'
            if path.exists():
                continue
            west, north = geo(-2550 + col * 1050, -1850 + row * 1050)
            east, south = geo(-1500 + col * 1050, -800 + row * 1050)
            query = urllib.parse.urlencode({'bbox': f'{west},{south},{east},{north}', 'bboxSR': 4326, 'imageSR': 4326, 'size': '1750,1475',
                                            'bandIds': '3,0,2', 'format': 'png24', 'f': 'image', 'renderingRule': '{"rasterFunction":"None"}'})
            path.write_bytes(urllib.request.urlopen(f'{SERVICE}?{query}', timeout=120).read())


def infrared(folder):
    out, size = np.zeros((height * FINE, width * FINE), np.float32), 1050 * FINE
    known = np.zeros(out.shape, bool)
    for path in folder.glob('[0-3]_[0-3].png'):
        row, col = map(int, path.stem.split('_'))
        x0, z0 = (-2550 + col * 1050 - WINDOW[0]) * FINE, (-1850 + row * 1050 - WINDOW[1]) * FINE
        x1, z1, x2, z2 = max(0, x0), max(0, z0), min(out.shape[1], x0 + size), min(out.shape[0], z0 + size)
        if x1 < x2 and z1 < z2:
            tile = np.asarray(Image.open(path).convert('RGB').getchannel(0).resize((size, size), Image.Resampling.BICUBIC))
            out[z1:z2, x1:x2], known[z1:z2, x1:x2] = tile[z1 - z0:z2 - z0, x1 - x0:x2 - x0], True
    return nd.gaussian_filter(out, 1.2), known


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--raw', default=str(ROOT / 'data/raw'))
    parser.add_argument('--infrared', required=True)
    parser.add_argument('--fetch', action='store_true')
    parser.add_argument('--only', help='comma-separated indices into REGIONS')
    parser.add_argument('--preview')
    args = parser.parse_args()
    raw, folder = Path(args.raw), Path(args.infrared)
    if args.fetch:
        fetch(folder)
    base.RAW = raw / 'land_cover'
    shape = (height * FINE, width * FINE)

    region = np.zeros(shape, bool)
    for x0, z0, x1, z1 in [REGIONS[int(i)] for i in args.only.split(',')] if args.only else REGIONS:
        region[(z0 - WINDOW[1]) * FINE:(z1 - WINDOW[1]) * FINE, (x0 - WINDOW[0]) * FINE:(x1 - WINDOW[0]) * FINE] = True
    canvas = Image.new('L', shape[::-1], 255)
    for a in json.loads((raw / 'osm_ucsd.json').read_text())['areas']:
        kind = base.PITCH.get(a.get('sport'), LAWN) if a['kind'] == 'pitch' else base.OSM.get(a['kind'])
        if kind is not None:
            base.paint(canvas, [[((p['lon'] + 117.23765) * 93480, (32.88116 - p['lat']) * 110900) for p in a['polygon']]], kind)
    for s in json.loads((base.RAW / 'basemap.json').read_text()):
        if s['rings'] and any(s['type'] in types for types, _ in base.SURVEYED):
            base.paint(canvas, s['rings'], 0)
    near, known = infrared(folder)
    region &= known & (np.array(canvas) == 255)

    photo = base.aerial()[..., :3].astype(np.float32)
    red, green, blue = (nd.gaussian_filter(photo[..., i], 1.2) for i in range(3))
    vegetation, brightness, warmth = (near - red) / (near + red + 1), (red + green + blue) / 765, (red - blue) / (red + 1)
    rough = np.sqrt(np.maximum(nd.uniform_filter(photo[..., 1] ** 2, 9) - nd.uniform_filter(photo[..., 1], 9) ** 2, 0))
    guess = np.full(shape, NATURAL, np.uint8)
    guess[(vegetation > 0.3) & (green > red * 1.02) & (rough < 7) & (brightness > 0.25)] = LAWN
    guess[(vegetation < 0.09) & (warmth < 0.2)] = PAVED
    guess[(vegetation < 0.13) & (warmth >= 0.2) & (brightness > 0.45)] = BARE
    share = np.stack([nd.uniform_filter((guess == k).astype(np.float32), 9) for k in range(5)])
    guess = base.drop_specks(share.argmax(0).astype(np.uint8), (LAWN,), 60)
    guess = base.drop_specks(guess, (PAVED, BARE, NATURAL), 60)

    # Roofs read as paving, so the ground around a building carries on beneath it.
    modelled = json.loads((base.RAW / 'modelled.json').read_text())
    roofs = Image.new('1', shape[::-1])
    draw = ImageDraw.Draw(roofs)
    for ring in modelled['buildings']:
        if base.visible(ring):
            draw.polygon(base.pixels(ring), fill=1)
    for plan in json.loads((ROOT / 'src/world/districts/eastSide/plans.json').read_text())['neighbours']:
        c, s = np.cos(plan.get('y', 0)), np.sin(plan.get('y', 0))
        for x, z, w, d, *_ in plan['r']:
            draw.polygon(base.pixels([(x + u * c + v * s, z - u * s + v * c) for u, v in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))]), fill=1)
    roofs = np.array(roofs)
    guess = base.nearest(guess, nd.binary_dilation(roofs, iterations=2))
    # A green pocket between paving is a planted bed rather than open scrub.
    labels, count = nd.label(guess == NATURAL)
    size = np.bincount(labels.ravel(), minlength=count + 1) / FINE ** 2
    guess[(labels > 0) & (size[labels] < 900)] = BED
    x0, z0, x1, z1 = PLANTED
    site = guess[(z0 - WINDOW[1]) * FINE:(z1 - WINDOW[1]) * FINE, (x0 - WINDOW[0]) * FINE:(x1 - WINDOW[0]) * FINE]
    site[site == BARE] = BED
    canyon = Image.new('1', shape[::-1])
    ImageDraw.Draw(canyon).polygon(base.pixels(CANYON), fill=1)
    region |= np.array(canyon)
    guess[np.array(canyon)] = NATURAL

    path = ROOT / 'public/data/ucsd_land_cover.bin.gz'
    data = gzip.decompress(path.read_bytes())
    header, body = data[:36], np.frombuffer(data[36:], np.uint8)
    w4, h4, n = width // 4, height // 4, width * height
    planes = [np.cumsum(body[i * n:(i + 1) * n].reshape(height, width), axis=1, dtype=np.uint8) for i in range(4)]
    fields = [np.cumsum(body[4 * n + i * w4 * h4:4 * n + (i + 1) * w4 * h4].reshape(h4, w4), axis=1, dtype=np.uint8) for i in range(3)]
    old = np.where(np.max(planes, 0) >= 128, np.argmax(planes, 0) + 1, NATURAL).astype(np.uint8)
    land = np.where(region, guess, np.repeat(np.repeat(old, FINE, 0), FINE, 1))
    reach = nd.binary_dilation(region, iterations=2)[::FINE, ::FINE]
    for i, kind in enumerate((LAWN, PAVED, BED, BARE)):
        inside = land == kind
        distance = (nd.distance_transform_edt(inside) - nd.distance_transform_edt(~inside)) / FINE + np.where(inside, -0.25, 0.25)
        coarse = np.clip(distance, -REACH, REACH).reshape(height, FINE, width, FINE).mean((1, 3))
        planes[i] = np.where(reach, np.clip(128 + coarse * 127 / REACH, 0, 255).round().astype(np.uint8), planes[i])

    weight = np.maximum(nd.gaussian_filter((~roofs).astype(np.float32), 5), 1e-3)
    mean = lambda a: (nd.gaussian_filter(np.where(roofs, 0, a).astype(np.float32), 5) / weight)[:h4 * 4 * FINE, :w4 * 4 * FINE].reshape(h4, 4 * FINE, w4, 4 * FINE).mean((1, 3))
    tone = np.where(land == PAVED, np.where(nd.gaussian_filter(brightness, 14) < 0.7, 0.22, 0.56), brightness)
    inside = region[:h4 * 4 * FINE:4 * FINE, :w4 * 4 * FINE:4 * FINE]
    for i, value in ((1, (mean(vegetation) + 0.05) / 0.5), (2, mean(tone) / 0.8)):
        fields[i] = np.where(inside, (np.clip(value, 0, 1) * 255).round().astype(np.uint8), fields[i])
    path.write_bytes(gzip.compress(header + b''.join(np.diff(a.astype(np.int16), axis=1, prepend=0).astype(np.uint8).tobytes() for a in planes + fields), 9, mtime=0))

    # Plants keep off the paving and lawns found here.
    path = ROOT / 'public/data/ucsd_plants.bin.gz'
    data = gzip.decompress(path.read_bytes())
    count, = struct.unpack('<I', data[4:8])
    parts, at = [], 8
    for kind in ('u1', '<i2', '<i2', 'u1', 'u1'):
        parts.append(np.frombuffer(data, kind, count, at))
        at += parts[-1].nbytes
    column, row = (((parts[k] / 10 - WINDOW[k - 1]) * FINE).astype(int).clip(0, shape[2 - k] - 1) for k in (1, 2))
    keep = ~(region & (nd.minimum_filter(np.isin(land, (NATURAL, BED)), 3) == 0))[row, column]
    path.write_bytes(gzip.compress(b'UCP1' + struct.pack('<I', int(keep.sum())) + b''.join(p[keep].tobytes() for p in parts) + data[at:], 9, mtime=0))
    print(int((~keep).sum()), 'plants removed;', {k: f'{(land[region] == i).mean():.1%}' for i, k in enumerate(('natural', 'lawn', 'paved', 'bed', 'bare'))})
    if args.preview:
        image = base.COLOURS[land]
        image[roofs] = (70, 74, 84)
        image[~region] = image[~region] // 2 + 60
        Image.fromarray(image).save(args.preview)


if __name__ == '__main__':
    main()
