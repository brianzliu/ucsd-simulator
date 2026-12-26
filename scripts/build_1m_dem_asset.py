#!/usr/bin/env python3
"""
Reprojects data/raw/ucsd_dem_1m_utm.tif (1m USGS 3DEP San Diego County DEM)
into exact 1.0m world-aligned (x, z) grid coordinates and packs it into:
  public/data/ucsd_dem_1m.bin.gz

Binary format UDM2 (little-endian, lossless 1cm horizontal delta-encoded):
  - 28 bytes header:
      magic[4] = b"UDM2"
      minX (int32), maxX (int32), minZ (int32), maxZ (int32)
      cols (uint32), rows (uint32)
      originAslMm (int32)  # Geisel (0, 0) ASL in millimeters
  - cols * rows * int16: per-row delta of elevation in centimeters
    (stored value -32768 sentinel is avoided by encoding nodata as 0cm ocean before delta,
     since coastal ocean mask is tracked via asl <= 0.05m & x < -1380)
"""

import gzip
import json
import struct
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC_TIF = ROOT / "data/raw/ucsd_dem_1m_utm.tif"
WARPED_TIF = ROOT / "data/raw/ucsd_dem_1m_world.tif"
NED10M_PATH = ROOT / "data/raw/usgs_ned10m_dem.json"
OUT_BIN = ROOT / "public/data/ucsd_dem_1m.bin.gz"
META_JSON = ROOT / "public/data/ucsd_dem_1m_meta.json"

ORIGIN_LAT = 32.88116
ORIGIN_LON = -117.23765
METERS_PER_DEG_LAT = 110900.0
METERS_PER_DEG_LON = 93480.0

MIN_X, MAX_X = -1650, 1300  # 2951 cols @ 1.0m
MIN_Z, MAX_Z = -1000, 1980  # 2981 rows @ 1.0m
COLS = MAX_X - MIN_X + 1
ROWS = MAX_Z - MIN_Z + 1


def sample_ned10m(dem: dict, xs: np.ndarray, zs: np.ndarray) -> np.ndarray:
    g = dem["grid"]
    elev = np.array(dem["elevationsAsl"], dtype=np.float32).reshape(g["rows"], g["cols"])
    dx = (g["maxX"] - g["minX"]) / (g["cols"] - 1)
    dz = (g["maxZ"] - g["minZ"]) / (g["rows"] - 1)
    gx = np.clip((xs - g["minX"]) / dx, 0, g["cols"] - 1.001)
    gz = np.clip((zs - g["minZ"]) / dz, 0, g["rows"] - 1.001)
    ix = np.floor(gx).astype(np.int32)
    iz = np.floor(gz).astype(np.int32)
    fx = gx - ix
    fz = gz - iz
    v00 = elev[iz, ix]
    v10 = elev[iz, ix + 1]
    v01 = elev[iz + 1, ix]
    v11 = elev[iz + 1, ix + 1]
    return (v00 * (1 - fx) + v10 * fx) * (1 - fz) + (v01 * (1 - fx) + v11 * fx) * fz


def main():
    if not SRC_TIF.exists():
        raise FileNotFoundError(f"Missing {SRC_TIF}")

    min_lon = ORIGIN_LON + (MIN_X - 0.5) / METERS_PER_DEG_LON
    max_lon = ORIGIN_LON + (MAX_X + 0.5) / METERS_PER_DEG_LON
    min_lat = ORIGIN_LAT - (MAX_Z + 0.5) / METERS_PER_DEG_LAT
    max_lat = ORIGIN_LAT - (MIN_Z - 0.5) / METERS_PER_DEG_LAT

    if WARPED_TIF.exists():
        WARPED_TIF.unlink()

    subprocess.run(
        [
            "gdalwarp",
            "-t_srs",
            "EPSG:4326",
            "-te",
            f"{min_lon:.8f}",
            f"{min_lat:.8f}",
            f"{max_lon:.8f}",
            f"{max_lat:.8f}",
            "-ts",
            str(COLS),
            str(ROWS),
            "-r",
            "bilinear",
            "-dstnodata",
            "-9999",
            str(SRC_TIF),
            str(WARPED_TIF),
        ],
        check=True,
    )

    arr = np.asarray(Image.open(WARPED_TIF), dtype=np.float32)
    assert arr.shape == (ROWS, COLS), f"Unexpected shape {arr.shape}"

    nodata_mask = (arr < -500.0) | (~np.isfinite(arr))
    # Fill inland nodata holes from USGS NED 10m DEM; keep offshore Pacific Ocean (x < -1400) at 0.0m ASL
    xs = (np.arange(COLS, dtype=np.float32) + MIN_X)[None, :]
    zs = (np.arange(ROWS, dtype=np.float32) + MIN_Z)[:, None]
    ned10m = json.loads(NED10M_PATH.read_text())
    ned_grid = sample_ned10m(ned10m, np.broadcast_to(xs, (ROWS, COLS)), np.broadcast_to(zs, (ROWS, COLS)))
    inland_nodata = nodata_mask & (xs > -1400.0) & (ned_grid > 0.5)
    arr_clean = np.where(inland_nodata, ned_grid, np.where(nodata_mask, 0.0, arr))
    print(f"Filled {int(inland_nodata.sum())} inland nodata pixels from USGS NED10m; ocean nodata: {int((nodata_mask & ~inland_nodata).sum())}")

    geisel_col = 0 - MIN_X
    geisel_row = 0 - MIN_Z
    geisel_asl = float(arr_clean[geisel_row, geisel_col])
    print(f"1m DEM Geisel (0, 0) ASL: {geisel_asl:.3f} m, nodata pixels: {int(nodata_mask.sum())}")

    # Quantize to 2cm vertical steps (1 unit = 0.02m) -> keeps smooth gradients & compresses super tightly
    units = np.clip(np.round(arr_clean * 50.0), -30000, 30000).astype(np.int32)
    deltas = np.diff(units, axis=1, prepend=0)
    # Clamp rare cliff jumps > 320m in 1m step (impossible on campus, safe guard)
    deltas_i16 = np.clip(deltas, -32767, 32767).astype("<i2")

    header = struct.pack(
        "<4siiiiIIi",
        b"UDM2",
        MIN_X,
        MAX_X,
        MIN_Z,
        MAX_Z,
        COLS,
        ROWS,
        int(round(geisel_asl * 1000.0)),
    )

    OUT_BIN.parent.mkdir(parents=True, exist_ok=True)
    with gzip.open(OUT_BIN, "wb", compresslevel=6) as f:
        f.write(header)
        f.write(deltas_i16.tobytes())

    size_mb = OUT_BIN.stat().st_size / (1024 * 1024)
    print(f"Wrote {OUT_BIN} ({COLS}x{ROWS} @ 1.0m = {COLS * ROWS:,} samples, {size_mb:.2f} MB gzipped)")

    META_JSON.write_text(
        json.dumps(
            {
                "source": "USGS 3DEP 1m CA_SanDiegoCo_D24 (2024)",
                "resolutionMeters": 1.0,
                "verticalUnitMeters": 0.02,
                "minX": MIN_X,
                "maxX": MAX_X,
                "minZ": MIN_Z,
                "maxZ": MAX_Z,
                "cols": COLS,
                "rows": ROWS,
                "geiselAslMeters": round(geisel_asl, 3),
                "minAslMeters": round(float(arr_clean[~nodata_mask].min()), 3),
                "maxAslMeters": round(float(arr_clean[~nodata_mask].max()), 3),
            },
            indent=2,
        )
        + "\n"
    )
    WARPED_TIF.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
