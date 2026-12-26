#!/usr/bin/env python3
"""
Converts USGS NAIP NaturalColor (RGB) + FalseColorComposite (NIR, R, G) + USGS NED10m DEM
+ OSM footprints into runtime textures and per-building rooftop/canopy features:
  - public/textures/ucsd_splatmap.png (2048x2048 RGB weights: Lawn, Hardscape, Chaparral, Sand/Bluff)
  - public/textures/ucsd_canopy_mask.png (512x512 L tree canopy mask)
  - public/textures/ucsd_shore_dist.png (512x512 L nearshore distance field for surf shader)
  - data/raw/satellite_building_features.json (per-OSM-building roof color, roof kind, solar flag)
"""

import gzip
import json
import math
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from naip import open_naip

ROOT = Path(__file__).resolve().parent.parent
NATURAL_PATH = ROOT / "data/raw/naip_ucsd_natural.png"
FALSE_PATH = ROOT / "data/raw/naip_ucsd_falsecolor.png"
META_PATH = ROOT / "data/raw/naip_ucsd_meta.json"
DEM_PATH = ROOT / "data/raw/usgs_ned10m_dem.json"
OSM_PATH = ROOT / "data/raw/osm_ucsd.json"

TEX_OUT_DIR = ROOT / "public/textures"
FEATURES_OUT = ROOT / "data/raw/satellite_building_features.json"

ORIGIN_LAT = 32.88116
ORIGIN_LON = -117.23765
METERS_PER_DEG_LAT = 110900.0
METERS_PER_DEG_LON = 93480.0


def geo_to_world(lat: float, lon: float):
    return (
        (lon - ORIGIN_LON) * METERS_PER_DEG_LON,
        -(lat - ORIGIN_LAT) * METERS_PER_DEG_LAT,
    )


def world_to_px(x: float, z: float, bounds: dict, size: int):
    u = (x - bounds["minX"]) / bounds["sizeMeters"]
    v = (z - bounds["minZ"]) / bounds["sizeMeters"]
    return u * (size - 1), v * (size - 1)


def sample_dem_grid(dem: dict, xs: np.ndarray, zs: np.ndarray):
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


def sample_terrain(dem, wx, wz, size):
    xs, zs = np.broadcast_arrays(wx, wz)
    coarse = sample_dem_grid(dem, xs, zs)
    raw = gzip.decompress((ROOT / "public/data/ucsd_dem_1m.bin.gz").read_bytes())
    magic, min_x, max_x, min_z, max_z, cols, rows = struct.unpack_from("<4s4i2I", raw)
    if magic != b"UDM2" or cols != max_x - min_x + 1 or rows != max_z - min_z + 1:
        raise ValueError("Unsupported 1 m elevation grid")
    units = np.frombuffer(raw, dtype="<i2", offset=32).reshape(rows, cols).cumsum(axis=1, dtype=np.int32)
    x = (wx - min_x).clip(0, cols - 1.001)
    z = (wz - min_z).clip(0, rows - 1.001)
    ix, iz = x.astype(np.int32), z.astype(np.int32)
    fx, fz = x - ix, z - iz
    north = units[iz, ix] * (1 - fx) + units[iz, ix + 1] * fx
    south = units[iz + 1, ix] * (1 - fx) + units[iz + 1, ix + 1] * fx
    fine = (north * (1 - fz) + south * fz) * 0.02
    distance = np.minimum(np.minimum(wx - min_x, max_x - wx), np.minimum(wz - min_z, max_z - wz))
    blend = np.clip(distance / (size * 5), 0, 1)
    return coarse * (1 - blend) + fine * blend


def main():
    meta = json.loads(META_PATH.read_text())
    dem = json.loads(DEM_PATH.read_text())
    osm = json.loads(OSM_PATH.read_text())
    bounds = meta["worldBounds"]

    nat_img = open_naip(NATURAL_PATH)
    fal_img = open_naip(FALSE_PATH)

    SPLAT_SIZE = 2048
    nat_1k = nat_img.resize((SPLAT_SIZE, SPLAT_SIZE), Image.Resampling.BILINEAR)
    fal_1k = fal_img.resize((SPLAT_SIZE, SPLAT_SIZE), Image.Resampling.BILINEAR)

    rgb = np.asarray(nat_1k, dtype=np.float32) / 255.0
    nir = np.asarray(fal_1k, dtype=np.float32)[:, :, 0] / 255.0  # Band 4 is R in FalseColorComposite

    r_ch = rgb[:, :, 0]
    g_ch = rgb[:, :, 1]
    b_ch = rgb[:, :, 2]

    # Vegetation & Water Spectral Indices
    ndvi = (nir - r_ch) / (nir + r_ch + 1e-4)
    ndwi = (g_ch - nir) / (g_ch + nir + 1e-4)
    lum = 0.299 * r_ch + 0.587 * g_ch + 0.114 * b_ch
    max_c = np.maximum(np.maximum(r_ch, g_ch), b_ch)
    min_c = np.minimum(np.minimum(r_ch, g_ch), b_ch)
    sat = (max_c - min_c) / (max_c + 1e-4)

    # World coordinates & DEM elevation + slope at each 1024x1024 pixel
    us = (np.arange(SPLAT_SIZE, dtype=np.float32) + 0.5) / SPLAT_SIZE
    vs = (np.arange(SPLAT_SIZE, dtype=np.float32) + 0.5) / SPLAT_SIZE
    wx = bounds["minX"] + us[None, :] * bounds["sizeMeters"]
    wz = bounds["minZ"] + vs[:, None] * bounds["sizeMeters"]

    step_m = bounds["sizeMeters"] / SPLAT_SIZE
    elev_asl = sample_terrain(dem, wx, wz, step_m)
    dz_dy, dx_dy = np.gradient(elev_asl, step_m)
    slope = np.hypot(dx_dy, dz_dy)

    TEX_OUT_DIR.mkdir(parents=True, exist_ok=True)

    # Semantic Splatmap as opaque RGB (R=Lawn, G=Hardscape, B=Sand/Bluff; Chaparral = 1 - R - G - B)
    # Irrigated lawn: healthy NDVI (>0.16), smooth texture (low local luminance std), gentle slope (<0.22)
    blur_lum = np.asarray(nat_1k.convert("L").filter(ImageFilter.GaussianBlur(radius=6)), dtype=np.float32) / 255.0
    tex_var = np.abs(lum - blur_lum)

    is_west_bluff = np.clip((-760.0 - wx) / 220.0, 0.0, 1.0)
    bluff_sand_signal = np.clip(0.35 + (r_ch - b_ch) * 2.5 + slope * 1.6, 0.0, 1.0)
    coastal_beach = np.clip((18.0 - elev_asl) / 14.0, 0.0, 1.0) * np.clip((-1180.0 - wx) / 180.0, 0.0, 1.0)
    seabed_mask = np.clip((1.5 - elev_asl) / 1.5, 0.0, 1.0) * np.clip((-1220.0 - wx) / 150.0, 0.0, 1.0)

    w_lawn = np.clip((ndvi - 0.14) / 0.18, 0.0, 1.0) * np.clip((0.25 - slope) / 0.15, 0.0, 1.0) * (1.0 - seabed_mask)
    w_chap = np.clip((ndvi - 0.02) / 0.18, 0.0, 1.0) * np.clip((slope - 0.08) / 0.18 + tex_var * 4.5, 0.0, 1.0) * (1.0 - seabed_mask)
    w_sand = np.maximum(
        seabed_mask,
        np.maximum(
            coastal_beach * (1.0 - np.clip((ndvi - 0.10) / 0.12, 0.0, 1.0)),
            is_west_bluff * bluff_sand_signal * np.clip((0.14 - ndvi) / 0.12 + slope * 1.5, 0.0, 1.0),
        ),
    )
    w_hard = np.clip((0.13 - ndvi) / 0.15, 0.0, 1.0) * np.clip((0.18 - sat) / 0.12 + 0.35, 0.0, 1.0) * (1.0 - w_sand * 0.9) * (1.0 - seabed_mask)

    # A pale slope is usually soil or duff. Authored paved routes supply
    # their own surface even where the aerial classification is ambiguous.
    w_hard *= 1.0 - np.clip((slope - 0.14) / 0.27, 0.0, 0.94)

    # Ensure non-zero baseline weights and normalize across 4 classes, then write RGB (R, G, B)
    w_chap = np.maximum(w_chap, 0.08)
    total_w = w_lawn + w_hard + w_chap + w_sand + 1e-5
    splat_rgb = np.stack([w_lawn / total_w, w_hard / total_w, w_sand / total_w], axis=-1)
    splat_u8 = np.clip(splat_rgb * 255.0, 0, 255).astype(np.uint8)
    Image.fromarray(splat_u8, "RGB").save(TEX_OUT_DIR / "ucsd_splatmap.png")

    if "--land-cover-only" in sys.argv:
        return

    # 3. Tree Canopy Mask (512x512): tall high-NDVI textured crowns minus buildings & roads
    CANOPY_SIZE = 512
    # Canopy = vegetated (NDVI > 0.18) AND textured/dark-crowned (tex_var > 0.025 or dark green NIR contrast)
    canopy_raw = np.clip((ndvi - 0.16) / 0.20, 0.0, 1.0) * np.clip((tex_var * 9.0 + np.clip(0.32 - lum, 0.0, 0.2) * 3.2), 0.0, 1.0)
    canopy_raw *= (elev_asl > 3.0).astype(np.float32)  # Exclude ocean & wet beach

    canopy_img = Image.fromarray(np.clip(canopy_raw * 255.0, 0, 255).astype(np.uint8), "L").resize(
        (CANOPY_SIZE, CANOPY_SIZE), Image.Resampling.BILINEAR
    )
    draw = ImageDraw.Draw(canopy_img)
    # Mask out OSM buildings and paved roads/paths
    for b in osm["buildings"]:
        pts = [world_to_px(*geo_to_world(p["lat"], p["lon"]), bounds, CANOPY_SIZE) for p in b["polygon"]]
        if len(pts) >= 3:
            draw.polygon(pts, fill=0)
    for p in osm["paths"]:
        if p.get("highway") in ("primary", "secondary", "tertiary", "residential", "service", "pedestrian", "footway", "cycleway") or p.get("railway") == "light_rail":
            pts = [world_to_px(*geo_to_world(pt["lat"], pt["lon"]), bounds, CANOPY_SIZE) for pt in p["points"]]
            if len(pts) >= 2:
                draw.line(pts, fill=0, width=2)
    canopy_img.save(TEX_OUT_DIR / "ucsd_canopy_mask.png")

    # Save compact 128x128 canopy density grid for synchronous foliage placement
    canopy_128 = np.asarray(canopy_img.resize((128, 128), Image.Resampling.BILINEAR), dtype=np.uint8)
    (ROOT / "data/raw/satellite_canopy_grid.json").write_text(
        json.dumps(
            {
                "size": 128,
                "worldBounds": bounds,
                "values": canopy_128.flatten().tolist(),
            }
        )
    )
    import base64
    b64_canopy = base64.b64encode(canopy_128.tobytes()).decode("ascii")
    ts_canopy = f"""// Auto-generated from USGS NAIP 4-band RGB+NIR by scripts/process_satellite_ucsd.py
const CANOPY_SIZE = 128;
const CANOPY_MIN_X = {bounds["minX"]};
const CANOPY_MIN_Z = {bounds["minZ"]};
const CANOPY_SPAN = {bounds["sizeMeters"]};
const CANOPY_B64 = "{b64_canopy}";

let decodedGrid: Uint8Array | null = null;

function decodeBase64(b64: string): Uint8Array {{
  if (typeof atob === 'function') {{
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }}
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const lookup = new Int16Array(128).fill(-1);
  for (let i = 0; i < chars.length; i++) lookup[chars.charCodeAt(i)] = i;
  const clean = b64.replace(/=+$/, '');
  const out = new Uint8Array((clean.length * 3) >> 2);
  let p = 0;
  for (let i = 0; i < clean.length; i += 4) {{
    const a = lookup[clean.charCodeAt(i)];
    const b = lookup[clean.charCodeAt(i + 1)];
    const c = i + 2 < clean.length ? lookup[clean.charCodeAt(i + 2)] : 0;
    const d = i + 3 < clean.length ? lookup[clean.charCodeAt(i + 3)] : 0;
    const n = (a << 18) | (b << 12) | (c << 6) | d;
    out[p++] = (n >> 16) & 255;
    if (i + 2 < clean.length) out[p++] = (n >> 8) & 255;
    if (i + 3 < clean.length) out[p++] = n & 255;
  }}
  return out;
}}

function getGrid(): Uint8Array {{
  if (decodedGrid) return decodedGrid;
  decodedGrid = decodeBase64(CANOPY_B64);
  return decodedGrid;
}}

/** Samples satellite-derived tree canopy density [0, 1] at metric world (x, z). */
export function sampleSatelliteCanopy(x: number, z: number): number {{
  const u = (x - CANOPY_MIN_X) / CANOPY_SPAN;
  const v = (z - CANOPY_MIN_Z) / CANOPY_SPAN;
  if (u < 0 || u > 1 || v < 0 || v > 1) return 0;
  const gx = Math.min(CANOPY_SIZE - 1.001, Math.max(0, u * (CANOPY_SIZE - 1)));
  const gz = Math.min(CANOPY_SIZE - 1.001, Math.max(0, v * (CANOPY_SIZE - 1)));
  const ix = Math.floor(gx);
  const iz = Math.floor(gz);
  const fx = gx - ix;
  const fz = gz - iz;
  const g = getGrid();
  const v00 = g[iz * CANOPY_SIZE + ix];
  const v10 = g[iz * CANOPY_SIZE + ix + 1];
  const v01 = g[(iz + 1) * CANOPY_SIZE + ix];
  const v11 = g[(iz + 1) * CANOPY_SIZE + ix + 1];
  const val = (v00 * (1 - fx) + v10 * fx) * (1 - fz) + (v01 * (1 - fx) + v11 * fx) * fz;
  return val / 255;
}}
"""
    (ROOT / "src/world/satelliteCanopyData.ts").write_text(ts_canopy)

    # 4. Nearshore Water Distance Field (512x512) for Ocean Surf Shader
    SHORE_SIZE = 512
    water_raw = np.logical_and(wx < -1250.0, np.logical_or(elev_asl <= 0.6, np.logical_and(ndwi > 0.05, lum < 0.45)))
    water_small = Image.fromarray((water_raw.astype(np.uint8) * 255), "L").resize((SHORE_SIZE, SHORE_SIZE), Image.Resampling.NEAREST)
    water_arr = np.asarray(water_small) > 128
    # Approximate distance to shoreline (distance transform via iterative box/max propagation inside ocean)
    land_edge = np.logical_and(~water_arr, np.roll(water_arr, 1, axis=1) | np.roll(water_arr, -1, axis=1) | np.roll(water_arr, 1, axis=0) | np.roll(water_arr, -1, axis=0))
    ys, xs_idx = np.where(land_edge)
    dist_px = np.full((SHORE_SIZE, SHORE_SIZE), 255.0, dtype=np.float32)
    if len(xs_idx) > 0:
        wy_grid, wx_grid = np.mgrid[0:SHORE_SIZE, 0:SHORE_SIZE]
        # Compute fast chunked distance to shoreline pixels
        pts_y = ys.astype(np.float32)
        pts_x = xs_idx.astype(np.float32)
        min_d2 = np.full((SHORE_SIZE, SHORE_SIZE), 1e9, dtype=np.float32)
        for start in range(0, len(pts_x), 128):
            py = pts_y[start : start + 128][:, None, None]
            px = pts_x[start : start + 128][:, None, None]
            d2 = (wy_grid[None, :, :] - py) ** 2 + (wx_grid[None, :, :] - px) ** 2
            min_d2 = np.minimum(min_d2, d2.min(axis=0))
        dist_m = np.sqrt(min_d2) * (bounds["sizeMeters"] / SHORE_SIZE)
        # Encode 0..160m offshore distance into 0..255 (land=0)
        dist_norm = np.where(water_arr, np.clip(dist_m / 160.0, 0.01, 1.0), 0.0)
        dist_px = dist_norm * 255.0
    Image.fromarray(dist_px.astype(np.uint8), "L").save(TEX_OUT_DIR / "ucsd_shore_dist.png")

    # 5. Per-Building Satellite Roof Feature Extraction (at full 2048x2048 resolution)
    nat_2k = np.asarray(nat_img, dtype=np.uint8)
    fal_2k = np.asarray(fal_img, dtype=np.uint8)
    IMG_SIZE = nat_2k.shape[0]
    features = {}
    solar_count = 0
    terracotta_count = 0

    for b in osm["buildings"]:
        poly_w = [geo_to_world(p["lat"], p["lon"]) for p in b["polygon"]]
        if len(poly_w) < 3:
            continue
        cx = sum(p[0] for p in poly_w) / len(poly_w)
        cz = sum(p[1] for p in poly_w) / len(poly_w)
        # Shrink polygon 22% toward centroid to sample roof interior cleanly
        eroded = [world_to_px(cx + (px - cx) * 0.78, cz + (pz - cz) * 0.78, bounds, IMG_SIZE) for px, pz in poly_w]
        xs_b = [p[0] for p in eroded]
        ys_b = [p[1] for p in eroded]
        min_x = max(0, int(math.floor(min(xs_b))))
        max_x = min(IMG_SIZE - 1, int(math.ceil(max(xs_b))))
        min_y = max(0, int(math.floor(min(ys_b))))
        max_y = min(IMG_SIZE - 1, int(math.ceil(max(ys_b))))
        if max_x <= min_x or max_y <= min_y:
            continue

        patch_w = max_x - min_x + 1
        patch_h = max_y - min_y + 1
        mask_img = Image.new("L", (patch_w, patch_h), 0)
        ImageDraw.Draw(mask_img).polygon([(x - min_x, y - min_y) for x, y in eroded], fill=255)
        mask_arr = np.asarray(mask_img) > 0
        if mask_arr.sum() < 6:
            continue

        sub_rgb = nat_2k[min_y : max_y + 1, min_x : max_x + 1][mask_arr].astype(np.float32) / 255.0
        sub_nir = fal_2k[min_y : max_y + 1, min_x : max_x + 1, 0][mask_arr].astype(np.float32) / 255.0

        # Filter out self-shadowed roof pixels (keep top 65% brightest pixels)
        sub_lum = 0.299 * sub_rgb[:, 0] + 0.587 * sub_rgb[:, 1] + 0.114 * sub_rgb[:, 2]
        thresh = np.percentile(sub_lum, 35)
        lit_rgb = sub_rgb[sub_lum >= thresh]
        if len(lit_rgb) == 0:
            lit_rgb = sub_rgb

        med_r, med_g, med_b = np.median(lit_rgb, axis=0)
        med_ndvi = float(np.median((sub_nir - sub_rgb[:, 0]) / (sub_nir + sub_rgb[:, 0] + 1e-4)))

        # Detect solar panel pixels (cool blue-indigo dark panels)
        solar_px = np.logical_and(sub_rgb[:, 2] > sub_rgb[:, 0] + 0.04, sub_lum < 0.36)
        solar_frac = float(solar_px.mean())
        has_solar = solar_frac > 0.16

        if has_solar:
            roof_kind = "solar"
            solar_count += 1
        elif med_r > med_b + 0.10 and med_r > 0.42:
            roof_kind = "terracotta"
            terracotta_count += 1
        elif float(np.median(sub_lum)) > 0.62 and med_ndvi < 0.12:
            roof_kind = "membrane"
        else:
            roof_kind = "gravel"

        # Clamp roof tint to realistic architectural material range
        tint_r = int(np.clip(med_r * 255.0, 75, 225))
        tint_g = int(np.clip(med_g * 255.0, 75, 222))
        tint_b = int(np.clip(med_b * 255.0, 75, 218))
        roof_hex = (tint_r << 16) | (tint_g << 8) | tint_b

        features[b["osmId"]] = {
            "roofHex": f"0x{roof_hex:06x}",
            "roofKind": roof_kind,
            "hasSolar": has_solar,
            "solarFraction": round(solar_frac, 3),
        }

    FEATURES_OUT.write_text(
        json.dumps(
            {
                "source": "USGS NAIP 4-band RGB+NIR",
                "stats": {
                    "buildingsExtracted": len(features),
                    "solarRoofs": solar_count,
                    "terracottaRoofs": terracotta_count,
                },
                "features": features,
            },
            indent=2,
        )
    )
    print(
        f"Processed satellite maps -> {TEX_OUT_DIR} & {FEATURES_OUT} "
        f"(buildings={len(features)}, solar={solar_count}, terracotta={terracotta_count})"
    )


if __name__ == "__main__":
    main()
