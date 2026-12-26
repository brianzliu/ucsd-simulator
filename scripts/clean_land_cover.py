#!/usr/bin/env python3
"""Removes classifier speckle from public/textures/ucsd_splatmap.png.

The land cover was classified pixel by pixel from 2 m aerial imagery, so dry soil and tree shade read as
paving and lawns break into spots. This pass
  1. turns "hardscape" that is brown in the aerial back into bare ground,
  2. takes the majority class in a 9 m window, and
  3. gives patches too small to be a lawn, a yard or a planted bed to the class around them.
The coast west of x = -1000 has its own rules in terrain.ts and is left alone. Run it on the output of
process_satellite_ucsd.py, before apply_splat_overrides.py. A second run changes next to nothing.

  python3 scripts/clean_land_cover.py [--naip data/raw/naip_ucsd_natural.png]
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

from naip import open_naip

ROOT = Path(__file__).resolve().parent.parent
SPLAT = ROOT / "public/textures/ucsd_splatmap.png"
SPAN, MIN_X = 4200.0, -2550.0
LAWN, HARD, SAND, SCRUB = range(4)
WEIGHTS = np.array([(235, 8, 0), (10, 235, 0), (0, 8, 235), (10, 10, 0)], np.uint8)
MIN_PATCH = {LAWN: 180, HARD: 260, SCRUB: 150}  # m2

args = argparse.ArgumentParser()
args.add_argument("--naip", default=str(ROOT / "data/raw/naip_ucsd_natural.png"))
args = args.parse_args()

splat = np.array(Image.open(SPLAT).convert("RGB"))
size = splat.shape[0]
metres = SPAN / size
weights = splat.astype(float)
weights = np.dstack([weights, np.clip(255 - weights.sum(2), 0, None)])
before = weights.argmax(2)
land = before.copy()

aerial = open_naip(args.naip, size)
rgb = nd.gaussian_filter(np.array(aerial).astype(float), (1.2, 1.2, 0))  # north on top, like the splatmap
warmth = (rgb[..., 0] - rgb[..., 2]) / np.maximum(rgb[..., 0], 1)
land[(land == HARD) & (warmth > 0.13)] = SCRUB

share = np.stack([nd.gaussian_filter((land == k).astype(float), 2.2 / metres) for k in range(4)])
land = share.argmax(0)
for _ in range(2):
    for kind, area in MIN_PATCH.items():
        labels, count = nd.label(land == kind)
        cells = nd.sum_labels(labels > 0, labels, np.arange(count + 1))
        small = (cells * metres * metres < area)[labels] & (labels > 0)
        nearest = nd.distance_transform_edt(small, return_distances=False, return_indices=True)
        land = land[tuple(nearest)]

columns = MIN_X + (np.arange(size) + 0.5) * metres
land[:, columns < -1000] = before[:, columns < -1000]
changed = land != before
# Keep the soft weights where the class stands and its patch is solid; mixed pixels take the clean class.
muddy = (columns >= -1000)[None, :] & (weights.max(2) < 170)
splat[changed | muddy] = WEIGHTS[land[changed | muddy]]
Image.fromarray(splat, "RGB").save(SPLAT)
for k, name in enumerate(["lawn", "hardscape", "sand", "scrub"]):
    print(f"{name}: {(before == k).mean():.1%} -> {(land == k).mean():.1%}")
