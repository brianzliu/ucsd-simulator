#!/usr/bin/env python3
"""Second half of build_road_islands.mjs: raster morphology on the carriageway triangles.

  round_road_islands.py <triangles.bin> <out.json> <hash>
"""
import json
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from contourpy import contour_generator

CELL = 0.1          # m
TILE, MARGIN = 80.0, 12.0
RADII = [0.75, 1.2, 1.7, 2.2]  # m; the widest disc that fits an island rounds its corners
UNDER = 0.25        # m the fill reaches below the carriageways


def simplify(line, tolerance):
    """Ramer-Douglas-Peucker on an (n, 2) line."""
    if len(line) < 3:
        return line
    a, b = line[0], line[-1]
    d = b - a
    length = np.hypot(*d)
    off = np.hypot(*(line - a).T) if length < 1e-6 else np.abs(d[0] * (line[:, 1] - a[1]) - d[1] * (line[:, 0] - a[0])) / length
    k = int(off.argmax())
    if off[k] <= tolerance:
        return np.array([a, b])
    return np.vstack([simplify(line[:k + 1], tolerance)[:-1], simplify(line[k:], tolerance)])


tris = np.fromfile(sys.argv[1], np.float32).reshape(-1, 3, 2)
low, high = tris.min(1), tris.max(1)
n = int((TILE + 2 * MARGIN) / CELL)
fills = []
for ox in np.arange(np.floor(low[:, 0].min()), high[:, 0].max(), TILE):
    for oz in np.arange(np.floor(low[:, 1].min()), high[:, 1].max(), TILE):
        x0, z0 = ox - MARGIN, oz - MARGIN
        size = TILE + 2 * MARGIN
        inside = (high[:, 0] > x0) & (low[:, 0] < x0 + size) & (high[:, 1] > z0) & (low[:, 1] < z0 + size)
        if not inside.any():
            continue
        image = Image.new("L", (n, n))
        draw = ImageDraw.Draw(image)
        for t in tris[inside]:
            draw.polygon([((x - x0) / CELL, (z - z0) / CELL) for x, z in t], fill=1)
        road = nd.binary_closing(np.array(image) > 0, iterations=1)
        gap = nd.distance_transform_edt(~road) * CELL
        fill = np.zeros_like(road)
        for radius in RADII:
            core = gap >= radius
            missed = ~road & (nd.distance_transform_edt(~core) * CELL > radius) if core.any() else ~road
            labels, count = nd.label(missed)
            if not count:
                continue
            area = nd.sum_labels(missed, labels, np.arange(count + 1)) * CELL * CELL
            # The smallest disc closes slivers of any length. Wider ones may only take corners.
            limit = np.inf if radius == RADII[0] else 1.6 * radius ** 2
            fill |= (area < limit)[labels] & missed
        labels, count = nd.label(fill)
        for k, box in enumerate(nd.find_objects(labels), 1):
            part = labels[box] == k
            if part.sum() * CELL * CELL < 0.12:
                continue
            cz, cx = [c.mean() for c in np.nonzero(part)]
            wx, wz = x0 + (box[1].start + cx) * CELL, z0 + (box[0].start + cz) * CELL
            if not (ox <= wx < ox + TILE and oz <= wz < oz + TILE):
                continue
            pad = 6
            window = tuple(slice(max(0, s.start - pad), min(n, s.stop + pad)) for s in box)
            here = labels[window] == k
            # Only ground with carriageway on two sides is an island end; a lone outside corner is a street corner.
            grown = here | (nd.distance_transform_edt(~here) * CELL <= UNDER) & road[window]
            smooth = nd.gaussian_filter(np.pad(grown, 3).astype(float), 1.0)
            ring = simplify(max(contour_generator(z=smooth).lines(0.5), key=len)[:, ::-1], 0.04 / CELL)[:-1]
            if len(ring) < 3:
                continue
            rows = ring[:, 0] - 3 + window[0].start
            cols = ring[:, 1] - 3 + window[1].start
            at = lambda r, c: gap[np.clip(np.round(r).astype(int), 0, n - 1), np.clip(np.round(c).astype(int), 0, n - 1)]
            free = at(rows, cols) > 0.12
            fills.append([[round(float(x0 + (c + 0.5) * CELL), 2), round(float(z0 + (r + 0.5) * CELL), 2), int(f)]
                          for r, c, f in zip(rows, cols, free)])

with open(sys.argv[2], "w") as out:
    body = ",\n    ".join(json.dumps([v for p in ring for v in p], separators=(",", ":")) for ring in fills)
    out.write(f'{{\n  "hash": {sys.argv[3]},\n  "fills": [\n    {body}\n  ]\n}}\n')
print(len(fills), "fills")
