#!/usr/bin/env python3
"""Paint authored land-cover classes into public/textures/ucsd_splatmap.png.

Reads src/world/splatOverrides.json: [{id, note?, bounds:[minX,minZ,maxX,maxZ], class}] in world metres,
class one of lawn | hardscape | sand | scrub. Idempotent: it sets exact weights for the covered pixels.
Re-run after process_satellite_ucsd.py regenerates the splatmap.

  python3 scripts/apply_splat_overrides.py
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SPLAT = ROOT / "public/textures/ucsd_splatmap.png"
CENTER_X, CENTER_Z, SPAN = -450.0, 250.0, 4200.0  # terrain.ts TERRAIN_CENTER_*, DEFAULT_MESH_SIZE_METERS
WEIGHTS = {  # (R lawn, G hardscape, B sand); scrub is the remainder
    "lawn": (235, 8, 0),
    "hardscape": (10, 235, 0),
    "sand": (0, 8, 235),
    "scrub": (10, 10, 0),
}

img = np.array(Image.open(SPLAT).convert("RGB"))
size = img.shape[0]
min_x, min_z = CENTER_X - SPAN / 2, CENTER_Z - SPAN / 2
for entry in json.loads((ROOT / "src/world/splatOverrides.json").read_text()):
    x0, z0, x1, z1 = entry["bounds"]
    px0 = max(0, int((x0 - min_x) / SPAN * size))
    px1 = min(size, int((x1 - min_x) / SPAN * size) + 1)
    py0 = max(0, int((z0 - min_z) / SPAN * size))  # row 0 is north (min z)
    py1 = min(size, int((z1 - min_z) / SPAN * size) + 1)
    img[py0:py1, px0:px1] = WEIGHTS[entry["class"]]
    print(f"{entry['id']}: {entry['class']} px x {px0}..{px1 - 1}, y {py0}..{py1 - 1}")
Image.fromarray(img, "RGB").save(SPLAT)
