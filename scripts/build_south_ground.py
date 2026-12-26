#!/usr/bin/env python3
"""Writes src/world/coast/southGround.json: the ground south of the campus DEM, 8 m apart, in decimetres above sea.

The 1 m campus DEM ends at z 1980 and the 60 m grid behind it at z 1850. The hills above La Jolla Shores were the last
row of that grid drawn out to the south, with a cliff where the two met. Source: USGS 3DEP image service.

    python3 scripts/build_south_ground.py [saved.tif]
"""
import gzip
import io
import json
import ssl
import struct
import sys
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

CAFILE = '/etc/ssl/cert.pem'
CONTEXT = ssl.create_default_context(cafile=CAFILE if Path(CAFILE).exists() else None)

ROOT = Path(__file__).resolve().parent.parent
SERVICE = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage'
STEP, MIN_X, MIN_Z, COLS, ROWS = 8, -1900, 1900, 451, 60  # nodes to x 1700, z 2372
FINE = 2  # metres to a fetched pixel


def main():
    x0, z0, w, h = MIN_X - STEP / 2, MIN_Z - STEP / 2, COLS * STEP, ROWS * STEP
    if len(sys.argv) > 1:
        data = Path(sys.argv[1]).read_bytes()
    else:
        geo = lambda x, z: (x / 93480 - 117.23765, 32.88116 - z / 110900)
        (west, north), (east, south) = geo(x0, z0), geo(x0 + w, z0 + h)
        # A box in degrees with square pixels, so that the service does not widen it.
        size = (w // FINE, round(w // FINE * (north - south) / (east - west)))
        query = urllib.parse.urlencode({'bbox': f'{west},{south},{east},{north}', 'bboxSR': 4326, 'imageSR': 4326, 'size': '%d,%d' % size,
                                        'format': 'tiff', 'pixelType': 'F32', 'interpolation': 'RSP_BilinearInterpolation', 'f': 'image'})
        data = urllib.request.urlopen(urllib.request.Request(f'{SERVICE}?{query}', headers={'User-Agent': 'Mozilla/5.0'}), timeout=180, context=CONTEXT).read()
    tile = Image.fromarray(np.asarray(Image.open(io.BytesIO(data)), np.float32))
    ground = np.asarray(tile.resize((w // FINE, h // FINE), Image.Resampling.BILINEAR))
    ground = gaussian_filter(np.where(ground > -100, ground, 0), 1.2)
    k = STEP // FINE
    nodes = ground.reshape(ROWS, k, COLS, k).mean((1, 3))

    # Check against the campus DEM on the strip both cover.
    raw = gzip.decompress((ROOT / 'public/data/ucsd_dem_1m.bin.gz').read_bytes())
    cx, _, cz, _, cols, rows = struct.unpack('<iiiiII', raw[4:28])
    campus = np.cumsum(np.frombuffer(raw, '<i2', cols * rows, 32).reshape(rows, cols).astype(np.int32), axis=1) * 0.02
    gaps = [nodes[j, i] - campus[MIN_Z + j * STEP - cz, MIN_X + i * STEP - cx] for j in range(10) for i in range(COLS) if cx + 60 < MIN_X + i * STEP < 1290]
    print(f'against the campus DEM: median {np.median(gaps):+.2f} m, rms {np.std(gaps):.2f} m')
    lift = float(np.median(gaps))

    units = np.maximum(0, np.round((nodes - lift) * 10)).astype(int)
    steps = np.diff(units, axis=1, prepend=0)
    out = ROOT / 'src/world/coast/southGround.json'
    out.write_text(json.dumps({'source': 'USGS 3DEP, decimetres above sea, each row as differences', 'step': STEP, 'minX': MIN_X, 'minZ': MIN_Z,
                               'cols': COLS, 'rows': steps.tolist()}, separators=(',', ':')) + '\n')
    print(out.stat().st_size, 'bytes,', len(gzip.compress(out.read_bytes())), 'packed; highest', units.max() / 10)


if __name__ == '__main__':
    main()
