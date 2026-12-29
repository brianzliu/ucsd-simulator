#!/usr/bin/env python3
"""Lays Marshall Field, reopened in 2026, over the published ground.

The aerial and the campus survey still show the hall that stood on the east half and the scrub around it. This redraws
the outlines of src/world/marshallField/site.json in the land cover, and takes away the trees and shrubs of the old
hall. Run it last, after build_asphalt.py. Running it twice changes nothing.

    python3 scripts/patch_marshall_field.py
"""
import gzip
import json
import struct

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

from patch_west_ground import LAND, PLANTS, packed, read_land, read_plants

ROOT = LAND.parents[2]
SITE = json.loads((ROOT / 'src/world/marshallField/site.json').read_text())
TREES = ROOT / 'public/data/ucsd_trees.json'
BOX = (-424, -190, -284, 14)  # minX, minZ, maxX, maxZ, in whole 4 m cells of the map
FINE, REACH = 4, 4.0
LAWN, PAVED, BED, BARE = range(4)
GREEN, FRESH = 245, 255  # in the broad fields. Full brightness marks new turf, which terrainMaterial.ts shades evenly


def mask(rings):
    canvas = Image.new('L', ((BOX[2] - BOX[0]) * FINE, (BOX[3] - BOX[1]) * FINE))
    for ring in rings:
        ImageDraw.Draw(canvas).polygon([((x - BOX[0]) * FINE, (z - BOX[1]) * FINE) for x, z in ring], fill=1)
    return np.array(canvas).astype(bool)


def main():
    window, planes = read_land(LAND)
    x0, z0 = BOX[0] - window[0], BOX[1] - window[1]
    assert x0 % 4 == 0 and z0 % 4 == 0
    cut = np.s_[z0:z0 + BOX[3] - BOX[1], x0:x0 + BOX[2] - BOX[0]]
    layers = [(LAWN, mask(SITE['lawns'])), (PAVED, mask(SITE['paving'])), (BED, mask(SITE['beds'].values())), (BARE, mask([SITE['gravel']]))]
    changed = np.any([m for _, m in layers], axis=0)
    out = [p.copy() for p in planes]
    for kind in range(4):
        old = np.kron(planes[kind][cut] >= 128, np.ones((FINE, FINE), bool))
        land = old & ~changed
        for k, m in layers:
            land = land | m if k == kind else land & ~m
        # Only what lies near a changed outline is redrawn, so other edges keep their distances.
        near = nd.distance_transform_edt(~changed) < REACH * FINE
        d = (nd.distance_transform_edt(land) - nd.distance_transform_edt(~land)) / FINE + np.where(land, -0.125, 0.125)
        shape = (BOX[3] - BOX[1], FINE, BOX[2] - BOX[0], FINE)
        fresh = np.clip(128 + np.clip(d, -REACH, REACH).reshape(shape).mean((1, 3)) * 127 / REACH, 0, 255).round().astype(np.uint8)
        touched = near.reshape(shape).any((1, 3))
        out[kind][cut] = np.where(touched, fresh, planes[kind][cut])
    coarse = np.s_[z0 // 4:(z0 + BOX[3] - BOX[1]) // 4, x0 // 4:(x0 + BOX[2] - BOX[0]) // 4]
    share = changed.reshape((BOX[3] - BOX[1]) // 4, 4 * FINE, (BOX[2] - BOX[0]) // 4, 4 * FINE).mean((1, 3)) > 0.5
    for plane, value in ((4, 0), (5, GREEN), (6, FRESH)):
        out[plane][coarse] = np.where(share, value, planes[plane][coarse])

    height, width = planes[0].shape
    if any((a != b).any() for a, b in zip(out, planes)):
        LAND.write_bytes(gzip.compress(struct.pack('<4siiiiIIII', b'UCL1', *window, width, height, width // 4, height // 4) + packed(out), 9, mtime=0))

    def inside(x, z):
        i, j = ((np.asarray(v) - o) * FINE for v, o in ((x, BOX[0]), (z, BOX[1])))
        i, j = np.floor(i).astype(int), np.floor(j).astype(int)
        ok = (i >= 0) & (j >= 0) & (i < changed.shape[1]) & (j < changed.shape[0])
        return ok & changed[np.clip(j, 0, changed.shape[0] - 1), np.clip(i, 0, changed.shape[1] - 1)]

    plants = read_plants(PLANTS)
    gone = inside(plants[1] / 10, plants[2] / 10)
    if gone.any():
        PLANTS.write_bytes(gzip.compress(b'UCP1' + struct.pack('<I', int((~gone).sum())) + b''.join(p[~gone].tobytes() for p in plants), 9, mtime=0))
    text = TREES.read_text()
    inventory = json.loads(text)
    grove_x, grove_z = SITE['grove']
    # The eucalyptus along the west and south-west edges still stand.
    kept = [t for t in inventory['trees'] if not inside(t[0], t[1]) or t[0] < SITE['keepTreesWestOf'] or (t[0] < grove_x + 10 and t[1] > grove_z)]
    felled = len(inventory['trees']) - len(kept)
    if felled:
        inventory['trees'] = kept
        inventory['totalTrees'] = len(kept)
        TREES.write_text(json.dumps(inventory, separators=(',', ':')) + ('\n' if text.endswith('\n') else ''))
    print(int(gone.sum()), 'plants and', felled, 'trees removed')


if __name__ == '__main__':
    main()
