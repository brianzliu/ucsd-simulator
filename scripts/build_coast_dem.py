#!/usr/bin/env python3
"""Packs the 1 m ground north of the campus DEM into public/data/ucsd_dem_coast_north.bin.gz (UDM2, as build_1m_dem_asset.py).

  python3 scripts/build_coast_dem.py <dem_n.tif>

Input: a 1200 x 920 float export (metres above sea) of x -1950..-750, z -1860..-940 from the USGS 3DEP image service
(elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer), requested in EPSG:4326 through the
conversion in src/world/projection.ts. The service places the ground about a metre off the campus DEM, which came
through UTM, so the offset is fitted on the strip both cover and removed before the tile is cut.
"""
import gzip
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
from scipy.optimize import minimize

ROOT = Path(__file__).resolve().parent.parent
CAMPUS = ROOT / "public/data/ucsd_dem_1m.bin.gz"
OUT = ROOT / "public/data/ucsd_dem_coast_north.bin.gz"
SRC_X, SRC_Z = -1950, -1860
MIN_X, MAX_X, MIN_Z, MAX_Z = -1650, -754, -1850, -978


def read_udm2(path):
    raw = gzip.decompress(path.read_bytes())
    x0, _, z0, _, cols, rows, _ = struct.unpack("<iiiiIIi", raw[4:32])
    deltas = np.frombuffer(raw, "<i2", cols * rows, 32).reshape(rows, cols)
    return np.cumsum(deltas.astype(np.int32), axis=1) * 0.02, x0, z0


def main():
    source = np.asarray(Image.open(sys.argv[1]), dtype=np.float64)
    source = np.where(np.isfinite(source) & (source > -100), source, 0.0)
    campus, cx, cz = read_udm2(CAMPUS)

    def sample(xs, zs, dx, dz):
        return map_coordinates(source, [zs - SRC_Z - 0.5 + dz, xs - SRC_X - 0.5 + dx], order=1, mode="nearest")

    zs, xs = np.mgrid[-986:-942:1.0, -1470:-764:1.0]
    known = map_coordinates(campus, [zs - cz, xs - cx], order=1)
    fit = minimize(lambda p: np.mean(np.abs(sample(xs, zs, p[0], p[1]) - known)), [-1, -0.5], method="Nelder-Mead")
    dx, dz = fit.x
    error = sample(xs, zs, dx, dz) - known
    lift = float(np.median(error))
    print(f"offset x {dx:.2f} z {dz:.2f} m, lift {lift:.3f} m, residual rms {np.std(error):.3f} m")

    zs, xs = np.mgrid[MIN_Z:MAX_Z + 1, MIN_X:MAX_X + 1].astype(np.float64)
    tile = sample(xs, zs, dx, dz)
    tile = np.where(tile > 1, tile - lift, tile)
    units = np.round(tile * 50).astype(np.int32)
    rows, cols = units.shape
    header = struct.pack("<4siiiiIIi", b"UDM2", MIN_X, MAX_X, MIN_Z, MAX_Z, cols, rows, 112608)
    OUT.write_bytes(gzip.compress(header + np.diff(units, axis=1, prepend=0).astype("<i2").tobytes(), 9, mtime=0))
    OUT.with_name("ucsd_dem_coast_north_meta.json").write_text(json.dumps({
        "source": "USGS 3DEP 1 m, elevation.nationalmap.gov 3DEPElevation ImageServer, fetched 2026-12-24",
        "resolutionMeters": 1.0, "verticalUnitMeters": 0.02,
        "minX": MIN_X, "maxX": MAX_X, "minZ": MIN_Z, "maxZ": MAX_Z, "cols": cols, "rows": rows,
        "fittedOffsetMeters": [round(dx, 2), round(dz, 2), round(-lift, 3)],
        "seamRmsMeters": round(float(np.std(error)), 3), "maxAslMeters": round(float(tile.max()), 2),
    }, indent=2) + "\n")
    print(f"wrote {OUT.name}: {cols} x {rows}, {OUT.stat().st_size / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
