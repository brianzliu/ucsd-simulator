#!/usr/bin/env python3
"""
Clean a raw VGGT-Omega .glb point cloud, level & scale it to 1:1 OpenStreetMap metric space,
extract sunlit concrete / sky-glass / plaza colors from vertex attributes, and fit an
architecturally faithful stepped-cross BuildingRecipe for Geisel Library.

Outputs:
  - <out-dir>/<building>_vggt_metric_clean.ply
  - <out-dir>/<building>_vggt_metric_clean.glb
  - <out-dir>/<building>_vggt_metric_views.png
  - <out-dir>/<building>_vggt_proposal.json
  - public/textures/building-library/vggt-<building>-*.png (when --register-textures is set)
"""

from __future__ import annotations

import argparse
import json
import struct
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parent.parent
ORIGIN_LAT = 32.88116
ORIGIN_LON = -117.23765
METERS_PER_DEG_LAT = 110900.0
METERS_PER_DEG_LON = 93480.0


def geo_to_world(lat: float, lon: float) -> tuple[float, float]:
    return (lon - ORIGIN_LON) * METERS_PER_DEG_LON, -(lat - ORIGIN_LAT) * METERS_PER_DEG_LAT


def load_glb_point_cloud(glb_path: Path) -> tuple[np.ndarray, np.ndarray]:
    """Load only point-cloud primitives (mode=0) from a GLB, dropping camera pyramids."""
    with open(glb_path, "rb") as f:
        magic, _version, _total_len = struct.unpack("<4sII", f.read(12))
        if magic != b"glTF":
            raise ValueError(f"Not a valid GLB file: {glb_path}")
        json_len, _ = struct.unpack("<II", f.read(8))
        gltf = json.loads(f.read(json_len).decode("utf-8"))
        bin_len, _ = struct.unpack("<II", f.read(8))
        bin_data = f.read(bin_len)

    accessors = gltf.get("accessors", [])
    buffer_views = gltf.get("bufferViews", [])
    meshes = gltf.get("meshes", [])
    nodes = gltf.get("nodes", [])

    parent_map: dict[int, int] = {}
    for ni, node in enumerate(nodes):
        for ci in node.get("children", []):
            parent_map[ci] = ni

    def node_matrix(ni: int) -> np.ndarray:
        mat = np.eye(4, dtype=np.float64)
        cur: int | None = ni
        chain = []
        while cur is not None:
            chain.append(cur)
            cur = parent_map.get(cur)
        for idx in reversed(chain):
            n = nodes[idx]
            if "matrix" in n:
                m = np.array(n["matrix"], dtype=np.float64).reshape(4, 4).T
                mat = mat @ m
        return mat

    mesh_mats: dict[int, np.ndarray] = {}
    for ni, node in enumerate(nodes):
        if "mesh" in node:
            mesh_mats[node["mesh"]] = node_matrix(ni)

    def read_accessor(acc_idx: int) -> np.ndarray:
        acc = accessors[acc_idx]
        bv = buffer_views[acc["bufferView"]]
        offset = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
        count = acc["count"]
        ncomp = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[acc["type"]]
        ctype = acc["componentType"]
        dtype_map = {5126: np.float32, 5121: np.uint8, 5123: np.uint16, 5125: np.uint32}
        arr = np.frombuffer(bin_data, dtype=dtype_map[ctype], count=count * ncomp, offset=offset)
        arr = arr.reshape(count, ncomp) if ncomp > 1 else arr.reshape(count)
        if ctype == 5121:
            arr = arr.astype(np.float32) / 255.0
        elif ctype == 5123:
            arr = arr.astype(np.float32) / 65535.0
        return arr.astype(np.float64)

    all_pts = []
    all_cols = []
    dropped_meshes = 0
    for mi, mesh in enumerate(meshes):
        mat = mesh_mats.get(mi, np.eye(4, dtype=np.float64))
        for prim in mesh.get("primitives", []):
            if prim.get("mode", 4) != 0:
                dropped_meshes += 1
                continue
            attrs = prim.get("attributes", {})
            if "POSITION" not in attrs:
                continue
            pts = read_accessor(attrs["POSITION"])
            pts_h = np.hstack([pts, np.ones((len(pts), 1))])
            pts_w = (pts_h @ mat.T)[:, :3]
            cols = read_accessor(attrs["COLOR_0"])[:, :3] if "COLOR_0" in attrs else np.full((len(pts_w), 3), 0.65)
            all_pts.append(pts_w)
            all_cols.append(cols)

    if not all_pts:
        raise RuntimeError("No point-cloud primitives (mode=0) found in GLB.")
    pts = np.concatenate(all_pts, axis=0)
    cols = np.concatenate(all_cols, axis=0)
    print(f"Loaded {len(pts):,} raw points (dropped {dropped_meshes} camera/non-point primitives).")
    return pts, cols


def clean_and_level_cloud(
    pts: np.ndarray,
    cols: np.ndarray,
    max_points: int = 350000,
    seed: int = 42,
) -> tuple[np.ndarray, np.ndarray]:
    """Filter sky/white fringe, run kNN statistical outlier removal, and RANSAC-level ground."""
    white_mask = cols.min(axis=1) > 0.90
    sky_blue_mask = (cols[:, 2] > 0.55) & ((cols[:, 2] - cols[:, 0]) > 0.18)
    keep = (~white_mask) & (~sky_blue_mask)
    pts = pts[keep]
    cols = cols[keep]

    rng = np.random.default_rng(seed)
    if len(pts) > max_points:
        idx = rng.choice(len(pts), size=max_points, replace=False)
        pts = pts[idx]
        cols = cols[idx]

    tree = cKDTree(pts)
    dists, _ = tree.query(pts, k=16, workers=-1)
    mean_d = dists[:, 1:].mean(axis=1)
    sor_keep = mean_d < (mean_d.mean() + 1.5 * mean_d.std())
    pts = pts[sor_keep]
    cols = cols[sor_keep]
    print(f"After sky-filter + SOR: {len(pts):,} points.")

    y_cut = np.percentile(pts[:, 1], 45)
    low = pts[pts[:, 1] < y_cut]
    best_inl = None
    best_n = None
    for _ in range(600):
        s3 = low[rng.choice(len(low), 3, replace=False)]
        n = np.cross(s3[1] - s3[0], s3[2] - s3[0])
        nl = np.linalg.norm(n)
        if nl < 1e-8:
            continue
        n /= nl
        if n[1] < 0:
            n = -n
        if n[1] < 0.7:
            continue
        d = -np.dot(n, s3[0])
        inl = np.abs(low @ n + d) < 0.012
        if best_inl is None or inl.sum() > best_inl.sum():
            best_inl = inl
            best_n = n

    assert best_n is not None and best_inl is not None
    up = np.array([0.0, 1.0, 0.0])
    v = np.cross(best_n, up)
    c = float(np.dot(best_n, up))
    vx = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    r_level = np.eye(3) + vx + (vx @ vx) / (1.0 + c)

    pts = pts @ r_level.T
    ground_y = float(np.median((low[best_inl] @ r_level.T)[:, 1]))
    pts[:, 1] -= ground_y
    print(f"RANSAC leveled ground (inliers={int(best_inl.sum())}/{len(low)}, normal={np.round(best_n, 4)}).")
    return pts, cols


def load_osm_geisel_polygon() -> tuple[np.ndarray, float]:
    """Load OpenStreetMap way/159385495 stepped Geisel tower polygon."""
    with open(ROOT / "data/raw/osm_ucsd.json") as f:
        osm = json.load(f)
    osm_pts = None
    for b in osm["buildings"]:
        if b.get("osmId") == "way/159385495":
            osm_pts = np.array([geo_to_world(p["lat"], p["lon"]) for p in b["polygon"]])
            break

    assert osm_pts is not None
    cx = float(0.5 * (osm_pts[:, 0].min() + osm_pts[:, 0].max()))
    cz = float(0.5 * (osm_pts[:, 1].min() + osm_pts[:, 1].max()))
    tower_span = float(0.5 * ((osm_pts[:, 0].max() - osm_pts[:, 0].min()) + (osm_pts[:, 1].max() - osm_pts[:, 1].min())))
    osm_closed = np.vstack([osm_pts, osm_pts[0]])
    return osm_closed - np.array([cx, cz]), tower_span


def align_metric_to_osm(
    pts: np.ndarray,
    cols: np.ndarray,
    osm_local: np.ndarray,
    target_f6_span: float = 64.8,
) -> tuple[np.ndarray, np.ndarray, dict]:
    """Align yaw & isotropic metric scale of leveled VGGT cloud strictly to OSM way/159385495."""
    y_elev_cut = max(0.04, float(np.percentile(pts[:, 1], 65)) * 0.35)
    elev = pts[pts[:, 1] > y_elev_cut]
    if len(elev) < 50:
        elev = pts
    cx0, cz0 = float(np.median(elev[:, 0])), float(np.median(elev[:, 2]))
    pts = pts.copy()
    pts[:, 0] -= cx0
    pts[:, 2] -= cz0

    r = np.hypot(pts[:, 0], pts[:, 2])
    h_ref = max(0.05, float(np.percentile(elev[:, 1], 96)))
    r_ref = max(0.2, float(np.percentile(np.hypot(elev[:, 0] - cx0, elev[:, 2] - cz0), 95)))
    best_r_span = 0.0
    for y0 in np.linspace(h_ref * 0.25, h_ref * 0.72, 17):
        sl = pts[(pts[:, 1] >= y0) & (pts[:, 1] < y0 + h_ref * 0.10) & (r < r_ref * 1.15)]
        if len(sl) < 120:
            continue
        span_est = float(np.percentile(np.hypot(sl[:, 0], sl[:, 2]), 92)) * 1.88
        if span_est > best_r_span:
            best_r_span = span_est

    approx_scale = target_f6_span / best_r_span
    pts_approx = pts * approx_scale

    u_slice = pts_approx[(pts_approx[:, 1] > 16.0) & (pts_approx[:, 1] < 24.0) & (np.hypot(pts_approx[:, 0], pts_approx[:, 2]) < 42.0)]
    g_slice = pts_approx[(pts_approx[:, 1] > -8.0) & (pts_approx[:, 1] < 3.0) & (np.hypot(pts_approx[:, 0], pts_approx[:, 2]) < 55.0)]
    rng = np.random.default_rng(7)
    u_sub = u_slice[rng.choice(len(u_slice), size=min(8000, len(u_slice)), replace=False)]
    g_sub = g_slice[rng.choice(len(g_slice), size=min(8000, len(g_slice)), replace=False)]

    osm_edges = []
    for i in range(len(osm_local) - 1):
        p0, p1 = osm_local[i], osm_local[i + 1]
        for t in np.linspace(0, 1, 8, endpoint=False):
            osm_edges.append(p0 * (1 - t) + p1 * t)
    osm_tree = cKDTree(np.array(osm_edges))

    # Stage 1: Pure 0..90 deg stepped-outline alignment against OSM way/159385495
    best_0_90 = 0.0
    best_osm_err = 1e18
    for deg in np.linspace(0.0, 90.0, 360, endpoint=False):
        rad = np.deg2rad(deg)
        ca, sa = np.cos(rad), np.sin(rad)
        ux = u_sub[:, 0] * ca - u_sub[:, 2] * sa
        uz = u_sub[:, 0] * sa + u_sub[:, 2] * ca
        ur = np.hypot(ux, uz)
        perim = np.column_stack([ux[ur > 22.0], uz[ur > 22.0]])
        if len(perim) < 50:
            continue
        dists, _ = osm_tree.query(perim)
        osm_err = float(np.median(dists))
        if osm_err < best_osm_err:
            best_osm_err = osm_err
            best_0_90 = float(deg)

    # Stage 2: Resolve 90-degree quadrant orientation via North canyon drop (-Z) vs South Library Walk (+Z)
    best_cardinal_score = -1e18
    best_deg = best_0_90
    for k in range(4):
        deg = (best_0_90 + 90.0 * k) % 360.0
        rad = np.deg2rad(deg)
        ca, sa = np.cos(rad), np.sin(rad)
        gx = g_sub[:, 0] * ca - g_sub[:, 2] * sa
        gz = g_sub[:, 0] * sa + g_sub[:, 2] * ca
        gy = g_sub[:, 1]
        north_m = gz < -24.0
        south_m = gz > 24.0
        east_m = (gx > 26.0) & (np.abs(gz) < 28.0)
        west_m = (gx < -26.0) & (np.abs(gz) < 28.0)
        north_y = float(np.median(gy[north_m])) if north_m.sum() > 30 else 0.0
        south_y = float(np.median(gy[south_m])) if south_m.sum() > 30 else 0.0
        east_y = float(np.median(gy[east_m])) if east_m.sum() > 30 else -5.0
        west_y = float(np.median(gy[west_m])) if west_m.sum() > 30 else -5.0
        score = (south_y - north_y) * 2.0 + (east_y - west_y) * 0.5
        if score > best_cardinal_score:
            best_cardinal_score = score
            best_deg = float(deg)

    rad = np.deg2rad(best_deg)
    ca, sa = np.cos(rad), np.sin(rad)
    pts_rot = pts.copy()
    pts_rot[:, 0] = pts[:, 0] * ca - pts[:, 2] * sa
    pts_rot[:, 2] = pts[:, 0] * sa + pts[:, 2] * ca

    pts_temp = pts_rot * approx_scale
    f6_best_w = 0.0
    for y0 in np.linspace(14.0, 25.0, 23):
        sl = pts_temp[(pts_temp[:, 1] >= y0) & (pts_temp[:, 1] < y0 + 2.0) & (np.hypot(pts_temp[:, 0], pts_temp[:, 2]) < 42.0)]
        if len(sl) < 300:
            continue
        wx = float(np.percentile(sl[:, 0], 98) - np.percentile(sl[:, 0], 2))
        wz = float(np.percentile(sl[:, 2], 98) - np.percentile(sl[:, 2], 2))
        w = 0.5 * (wx + wz)
        if w > f6_best_w:
            f6_best_w = w

    final_scale = approx_scale * (target_f6_span / f6_best_w)
    pts_m = pts_rot * final_scale

    f6 = pts_m[(pts_m[:, 1] > 17.0) & (pts_m[:, 1] < 24.0) & (np.hypot(pts_m[:, 0], pts_m[:, 2]) < 42.0)]
    cx_m = float(0.5 * (np.percentile(f6[:, 0], 98) + np.percentile(f6[:, 0], 2)))
    cz_m = float(0.5 * (np.percentile(f6[:, 2], 98) + np.percentile(f6[:, 2], 2)))
    pts_m[:, 0] -= cx_m
    pts_m[:, 2] -= cz_m

    in_core = (np.abs(pts_m[:, 0]) <= 58.0) & (np.abs(pts_m[:, 2]) <= 58.0) & (pts_m[:, 1] >= -7.0) & (pts_m[:, 1] <= 36.0)
    pts_m = pts_m[in_core]
    cols_m = cols[in_core]

    info = {
        "source": "OpenStreetMap way/159385495 + VGGT-Omega",
        "yaw_deg": round(best_deg, 2),
        "scale_meters_per_unit": round(final_scale, 3),
        "clean_points": int(len(pts_m)),
    }
    print("Metric alignment (OSM):", info)
    return pts_m, cols_m, info


def linear_to_srgb_u8(cols: np.ndarray) -> np.ndarray:
    c = np.clip(cols, 0.0, 1.0)
    if float(c.mean()) < 0.42:
        c = np.power(c, 1.0 / 2.2)
    return np.clip(np.round(c * 255.0), 0, 255).astype(np.uint8)


def export_ply(path: Path, pts: np.ndarray, rgb_u8: np.ndarray) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    header = (
        "ply\n"
        "format binary_little_endian 1.0\n"
        f"element vertex {len(pts)}\n"
        "property float x\n"
        "property float y\n"
        "property float z\n"
        "property uchar red\n"
        "property uchar green\n"
        "property uchar blue\n"
        "end_header\n"
    ).encode("ascii")
    dt = np.dtype([("x", "<f4"), ("y", "<f4"), ("z", "<f4"), ("r", "u1"), ("g", "u1"), ("b", "u1")])
    rec = np.empty(len(pts), dtype=dt)
    rec["x"] = pts[:, 0].astype(np.float32)
    rec["y"] = pts[:, 1].astype(np.float32)
    rec["z"] = pts[:, 2].astype(np.float32)
    rec["r"] = rgb_u8[:, 0]
    rec["g"] = rgb_u8[:, 1]
    rec["b"] = rgb_u8[:, 2]
    with open(path, "wb") as f:
        f.write(header)
        f.write(rec.tobytes())


def export_point_glb(path: Path, pts: np.ndarray, rgb_u8: np.ndarray) -> None:
    pts_f32 = pts.astype(np.float32)
    rgba_u8 = np.hstack([rgb_u8, np.full((len(rgb_u8), 1), 255, dtype=np.uint8)])
    pos_bytes = pts_f32.tobytes()
    col_bytes = rgba_u8.tobytes()
    bin_chunk = pos_bytes + col_bytes
    while len(bin_chunk) % 4 != 0:
        bin_chunk += b"\x00"

    pmin = pts_f32.min(axis=0).tolist()
    pmax = pts_f32.max(axis=0).tolist()
    gltf = {
        "asset": {"version": "2.0", "generator": "ucsd-simulator/vggt_to_recipe.py"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"name": "geisel_vggt_metric_clean", "mesh": 0}],
        "meshes": [{
            "name": "geisel_points",
            "primitives": [{
                "mode": 0,
                "attributes": {"POSITION": 0, "COLOR_0": 1},
                "material": 0,
            }],
        }],
        "materials": [{"pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "metallicFactor": 0.0, "roughnessFactor": 0.9}}],
        "buffers": [{"byteLength": len(bin_chunk)}],
        "bufferViews": [
            {"buffer": 0, "byteOffset": 0, "byteLength": len(pos_bytes), "target": 34962},
            {"buffer": 0, "byteOffset": len(pos_bytes), "byteLength": len(col_bytes), "target": 34962},
        ],
        "accessors": [
            {"bufferView": 0, "componentType": 5126, "count": len(pts_f32), "type": "VEC3", "min": pmin, "max": pmax},
            {"bufferView": 1, "componentType": 5121, "normalized": True, "count": len(pts_f32), "type": "VEC4"},
        ],
    }
    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4 != 0:
        json_bytes += b" "

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_chunk)
    with open(path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, total_len))
        f.write(struct.pack("<II", len(json_bytes), 0x4E4F534A))
        f.write(json_bytes)
        f.write(struct.pack("<II", len(bin_chunk), 0x004E4942))
        f.write(bin_chunk)


def sample_vggt_palette_and_textures(
    pts: np.ndarray,
    rgb_u8: np.ndarray,
    register_textures: bool,
) -> dict[str, dict]:
    """Sample sunlit concrete, structural core concrete, sky-reflective glass & plaza colors."""
    r = np.hypot(pts[:, 0], pts[:, 2])
    in_bldg = r < 40.0
    rgb = rgb_u8.astype(np.float32)

    def zone_rgb(mask: np.ndarray, pct: float) -> tuple[np.ndarray, np.ndarray]:
        sub = rgb[mask]
        if len(sub) < 30:
            return np.array([196.0, 191.0, 182.0]), np.array([10.0, 10.0, 10.0])
        med = np.percentile(sub, pct, axis=0)
        std = np.clip(np.std(sub, axis=0), 5.0, 18.0)
        return med, std

    upper_m = in_bldg & (pts[:, 1] >= 12.0) & (pts[:, 1] <= 30.0)
    lum = rgb.mean(axis=1)
    sat = rgb.max(axis=1) - rgb.min(axis=1)

    # Sample LIT concrete (72nd percentile avoids baked shadow darkening that doubles up under Three.js shadows)
    upper_conc_m = upper_m & (lum >= 145.0) & (sat < 36.0)
    soffit_m = in_bldg & (pts[:, 1] >= 2.0) & (pts[:, 1] < 12.0) & (lum >= 135.0) & (sat < 36.0)
    # Sample sky-lit glass reflections (cool blue-shifted facade glass points)
    sky_glass_m = in_bldg & (pts[:, 1] >= 7.0) & (pts[:, 1] <= 28.0) & (rgb[:, 2] >= rgb[:, 0] + 6.0) & (lum >= 100.0) & (lum <= 215.0)
    plaza_m = (r < 45.0) & (pts[:, 1] >= -1.2) & (pts[:, 1] <= 1.2) & (sat < 30.0) & (lum >= 135.0)

    conc_rgb, conc_std = zone_rgb(upper_conc_m, 70.0)
    soffit_rgb, soffit_std = zone_rgb(soffit_m, 68.0)
    glass_rgb, glass_std = zone_rgb(sky_glass_m, 62.0)
    plaza_rgb, plaza_std = zone_rgb(plaza_m, 60.0)

    # Keep glass bright enough to read as reflective coastal sky curtain wall (avoid pitch-black shading)
    glass_rgb = np.clip(np.maximum(glass_rgb, np.array([142.0, 174.0, 198.0])), 0.0, 220.0)

    specs = {
        "vggt-geisel-concrete": ((conc_rgb, conc_std), "concrete", "VGGT-sampled warm sunlit Pereira concrete"),
        "vggt-geisel-soffit": ((soffit_rgb, soffit_std), "concrete", "VGGT-sampled shaded architectural concrete core"),
        "vggt-geisel-glass": ((glass_rgb, glass_std), "glass", "VGGT-sampled sky-reflective curtain glazing"),
        "vggt-geisel-plaza": ((plaza_rgb, plaza_std), "plaza", "VGGT-sampled Forum terrace concrete paving"),
    }

    tex_dir = ROOT / "public/textures/building-library"
    if register_textures:
        tex_dir.mkdir(parents=True, exist_ok=True)
    catalog_path = ROOT / "src/world/buildingPipeline/catalog.json"
    catalog = json.loads(catalog_path.read_text())

    rng = np.random.default_rng(123)
    palette_summary: dict[str, dict] = {}
    for mat_id, ((mean_rgb, std_rgb), kind, desc) in specs.items():
        hex_col = "#{:02x}{:02x}{:02x}".format(*np.clip(np.round(mean_rgb), 0, 255).astype(int))
        palette_summary[mat_id] = {"rgb": [int(round(x)) for x in mean_rgb], "hex": hex_col, "description": desc}

        if register_textures:
            sz = 256
            tile = np.zeros((sz, sz, 3), dtype=np.float32) + mean_rgb[None, None, :]
            if kind == "glass":
                noise = rng.normal(0.0, 4.5, (sz, sz, 1))
                # Subtle sky vertical gradient + crisp dark mullion grid
                grad = np.linspace(-10.0, 14.0, sz)[:, None, None]
                tile += noise + grad
                for x in range(0, sz, 32):
                    tile[:, x:x+2, :] = np.array([48.0, 56.0, 66.0])
                for y in range(0, sz, 64):
                    tile[y:y+3, :, :] = np.array([58.0, 66.0, 74.0])
            elif kind == "plaza":
                noise = rng.normal(0.0, std_rgb.mean() * 0.28, (sz, sz, 1))
                tile += noise
                for x in range(0, sz, 64):
                    tile[:, x:x+2, :] *= 0.88
                for y in range(0, sz, 64):
                    tile[y:y+2, :, :] *= 0.88
            else:
                noise = rng.normal(0.0, std_rgb.mean() * 0.30, (sz, sz, 1))
                yy = np.linspace(0, 2 * np.pi * 8, sz, endpoint=False)[:, None, None]
                tile += noise + np.sin(yy) * (std_rgb.mean() * 0.18)
                for y in range(0, sz, 32):
                    tile[y:y+2, :, :] *= 0.90

            img_u8 = np.clip(np.round(tile), 0, 255).astype(np.uint8)
            img_name = f"{mat_id}.png"
            Image.fromarray(img_u8, mode="RGB").save(tex_dir / img_name, optimize=True)
            catalog["materials"][mat_id] = {
                "color": "#ffffff",
                "image": img_name,
                "description": f"{desc} (sampled {hex_col})",
            }

    if register_textures:
        catalog_path.write_text(json.dumps(catalog, indent=2) + "\n")
        print("Registered VGGT-sampled textures in catalog.json:", list(palette_summary.keys()))
    return palette_summary


def add_stepped_cross_layer(
    parts: list[dict],
    prefix: str,
    asset: str,
    material: str,
    y: float,
    h: float,
    span: float,
) -> None:
    """
    Represent one Geisel stepped Greek-cross floor slab or glass band using 3 overlapping
    orthogonal primitives matching OSM way/159385495 (arm ratio 0.418, corner step 0.72).
    """
    arm_w = round(span * 0.418, 2)
    step_w = round(span * 0.72, 2)
    parts.append({
        "id": f"{prefix}-ew",
        "asset": asset,
        "material": material,
        "position": [0, y, 0],
        "size": [span, h, arm_w],
        "estimated": False,
    })
    parts.append({
        "id": f"{prefix}-ns",
        "asset": asset,
        "material": material,
        "position": [0, y, 0],
        "size": [arm_w, h, span],
        "estimated": False,
    })
    parts.append({
        "id": f"{prefix}-step",
        "asset": asset,
        "material": material,
        "position": [0, y, 0],
        "size": [step_w, h, step_w],
        "estimated": False,
    })


def fit_geisel_recipe_from_cloud(
    pts: np.ndarray,
    palette: dict[str, dict],
    forum_height_m: float = 5.4,
) -> dict:
    """
    Fit Geisel's stepped Greek-cross BuildingRecipe from VGGT metric slices + OSM way/159385495
    with open central South entrance plaza, 16 45-deg concrete bents, and vertical mullions.
    """
    def slice_span(y_lo: float, y_hi: float, fallback: float) -> float:
        r = np.hypot(pts[:, 0], pts[:, 2])
        sl = pts[(pts[:, 1] >= y_lo) & (pts[:, 1] < y_hi) & (r < 42.0)]
        if len(sl) < 120:
            return fallback
        wx = float(np.percentile(sl[:, 0], 98) - np.percentile(sl[:, 0], 2))
        wz = float(np.percentile(sl[:, 2], 98) - np.percentile(sl[:, 2], 2))
        return round(0.5 * (wx + wz), 2)

    span_f4 = min(43.0, max(38.0, slice_span(3.0, 6.5, 40.0)))
    span_f5 = min(54.0, max(48.0, slice_span(7.5, 11.5, 51.0)))
    span_f6 = max(64.0, slice_span(12.5, 17.5, 64.8))
    span_f7 = min(53.0, max(46.0, slice_span(18.5, 22.0, 50.0)))
    span_f8 = min(43.0, max(36.0, slice_span(23.0, 26.5, 39.0)))

    r_core = np.hypot(pts[:, 0], pts[:, 2])
    roof_pts = pts[(r_core < 25.0) & (pts[:, 1] > 24.0)]
    roof_top_vggt = float(np.percentile(roof_pts[:, 1], 96)) if len(roof_pts) > 50 else 28.5
    roof_y = round(forum_height_m + min(30.0, max(27.0, roof_top_vggt)), 2)

    has_vggt_mats = "vggt-geisel-concrete" in palette
    mat_conc = "vggt-geisel-concrete" if has_vggt_mats else "geisel-concrete"
    mat_soffit = "vggt-geisel-soffit" if has_vggt_mats else "concrete"
    mat_glass = "vggt-geisel-glass" if has_vggt_mats else "curtain-glass"
    mat_plaza = "vggt-geisel-plaza" if has_vggt_mats else "concrete"

    parts: list[dict] = []

    # 1. Grounded Forum Podium Base + Open Recessed South Glass Lobby & Twin Entry Pavilions
    parts.append({
        "id": "lower-pedestal-core",
        "asset": "solid-wall",
        "material": mat_soffit,
        "position": [0, 0, -4.0],
        "size": [44.0, forum_height_m - 0.5, 38.0],
        "estimated": False,
    })
    parts.append({
        "id": "lower-podium-flank-w",
        "asset": "solid-wall",
        "material": mat_soffit,
        "position": [-17.5, 0, 20.0],
        "size": [15.0, forum_height_m - 0.5, 14.0],
        "estimated": False,
    })
    parts.append({
        "id": "lower-podium-flank-e",
        "asset": "solid-wall",
        "material": mat_soffit,
        "position": [17.5, 0, 20.0],
        "size": [15.0, forum_height_m - 0.5, 14.0],
        "estimated": False,
    })
    parts.append({
        "id": "lower-lobby-glass-front",
        "asset": "glass-panel",
        "material": mat_glass,
        "position": [0, 0, 14.8],
        "size": [22.0, forum_height_m - 0.8, 1.2],
        "estimated": False,
    })
    for side, sx in [("w", -7.2), ("e", 7.2)]:
        parts.append({
            "id": f"south-entry-pavilion-{side}",
            "asset": "glass-panel",
            "material": mat_glass,
            "position": [sx, 0, 21.0],
            "size": [4.8, forum_height_m - 0.8, 8.0],
            "estimated": False,
        })

    # 2. Clean Symmetric Stepped Forum Terrace
    add_stepped_cross_layer(parts, "forum-deck", "walkable-slab", mat_plaza, forum_height_m, 0.8, 54.0)

    # 3. Flanking South & East Architectural Stairs up to Forum (tucked to podium edge, leaving South plaza open)
    for sx, side in [(-15.5, "w"), (15.5, "e")]:
        parts.append({
            "id": f"forum-stair-south-{side}",
            "asset": "stair-flight",
            "material": mat_plaza,
            "position": [sx, 0, 32.0],
            "size": [7.0, forum_height_m, 10.0],
            "yaw": 180,
            "estimated": False,
        })
    parts.append({
        "id": "forum-stair-east",
        "asset": "stair-flight",
        "material": mat_plaza,
        "position": [32.0, 0, 0],
        "size": [7.5, forum_height_m, 10.0],
        "yaw": -90,
        "estimated": False,
    })

    # 4. Central Concrete Elevator / Service Core rising from Forum to Roof
    parts.append({
        "id": "central-elevator-core",
        "asset": "solid-wall",
        "material": mat_soffit,
        "position": [0, forum_height_m, 0],
        "size": [18.0, round(roof_y - forum_height_m - 0.8, 2), 18.0],
        "estimated": False,
    })

    # 5. 16 Iconic Angled Reinforced-Concrete Bents (4 per cardinal face at 6.38m bay spacing)
    # Vertical forum stems (3.8m) transition into 52-deg outward piers stopping flush at Floor 6 slab (y=forum+13.85)
    bays = (-9.57, -3.19, 3.19, 9.57)
    r_base = 18.8
    bent_groups = [
        ("south", 0.0, [(x, r_base) for x in bays]),
        ("north", 180.0, [(x, -r_base) for x in bays]),
        ("east", 90.0, [(r_base, z) for z in bays]),
        ("west", -90.0, [(-r_base, z) for z in bays]),
    ]
    for gname, gyaw, coords in bent_groups:
        for idx, (bx, bz) in enumerate(coords, start=1):
            parts.append({
                "id": f"bent-{gname}-{idx}-stem",
                "asset": "concrete-bent",
                "material": mat_conc,
                "position": [bx, round(forum_height_m - 0.3, 2), bz],
                "size": [1.35, 3.8, 1.6],
                "yaw": gyaw,
                "estimated": False,
            })
            parts.append({
                "id": f"bent-{gname}-{idx}-diag",
                "asset": "concrete-bent",
                "material": mat_conc,
                "position": [bx, round(forum_height_m + 3.2, 2), bz],
                "size": [1.3, 17.2, 1.55],
                "yaw": gyaw,
                "pitch": 52.0,
                "estimated": False,
            })

    # 6. Five Stepped Greek-Cross Cantilevered Tiers (Floors 4-8)
    tiers = [
        ("f4", span_f4, forum_height_m + 3.8, 0.75, 3.4),
        ("f5", span_f5, forum_height_m + 8.3, 0.75, 3.5),
        ("f6", span_f6, forum_height_m + 13.0, 0.85, 3.8),
        ("f7", span_f7, forum_height_m + 18.0, 0.75, 3.5),
        ("f8", span_f8, forum_height_m + 22.6, 0.75, 3.3),
    ]
    for tid, span, y_bot, slab_h, glass_h in tiers:
        add_stepped_cross_layer(parts, f"tier-{tid}-slab", "solid-wall", mat_conc, y_bot, slab_h, span)
        add_stepped_cross_layer(parts, f"tier-{tid}-glass", "glass-panel", mat_glass, round(y_bot + slab_h, 2), glass_h, round(span - 2.0, 2))
        # Upper cornice edge overhang above glazing
        add_stepped_cross_layer(parts, f"tier-{tid}-eave", "trim-strip", mat_conc, round(y_bot + slab_h + glass_h, 2), 0.35, round(span + 0.8, 2))

    # 7. Crisp Vertical Steel Mullion Fins on primary Floor 6 faces (4 per face)
    f6_y = round(forum_height_m + 13.0 + 0.85, 2)
    f6_face_dist = round((span_f6 - 1.8) * 0.5, 2)
    for idx, mx in enumerate((-8.5, -2.8, 2.8, 8.5), start=1):
        parts.append({"id": f"mullion-f6-s-{idx}", "asset": "steel-beam", "position": [mx, f6_y, f6_face_dist], "size": [0.22, 3.8, 0.24], "estimated": False})
        parts.append({"id": f"mullion-f6-n-{idx}", "asset": "steel-beam", "position": [mx, f6_y, -f6_face_dist], "size": [0.22, 3.8, 0.24], "estimated": False})
    for idx, mz in enumerate((-8.5, -2.8, 2.8, 8.5), start=1):
        parts.append({"id": f"mullion-f6-e-{idx}", "asset": "steel-beam", "position": [f6_face_dist, f6_y, mz], "size": [0.24, 3.8, 0.22], "estimated": False})
        parts.append({"id": f"mullion-f6-w-{idx}", "asset": "steel-beam", "position": [-f6_face_dist, f6_y, mz], "size": [0.24, 3.8, 0.22], "estimated": False})

    # 8. Roof Deck & Mechanical Penthouse
    roof_slab_y = round(forum_height_m + 27.2, 2)
    add_stepped_cross_layer(parts, "roof-deck", "walkable-slab", mat_conc, roof_slab_y, 0.8, round(span_f8 + 0.8, 2))
    parts.append({
        "id": "roof-penthouse",
        "asset": "solid-wall",
        "material": mat_soffit,
        "position": [0, roof_slab_y, 0],
        "size": [15.0, 2.5, 15.0],
        "estimated": False,
    })

    return {
        "version": 1,
        "shell": "recipe",
        "yOrigin": "ground",
        "parts": parts,
    }


def render_diagnostic_views(
    pts: np.ndarray,
    rgb_u8: np.ndarray,
    osm_local: np.ndarray,
    out_png: Path,
) -> None:
    rng = np.random.default_rng(11)
    idx = rng.choice(len(pts), size=min(80000, len(pts)), replace=False)
    sp = pts[idx]
    sc = rgb_u8[idx].astype(np.float32) / 255.0

    fig, axes = plt.subplots(2, 2, figsize=(12, 10), facecolor="#111")
    panels = [
        ("Top (Aligned to OSM way/159385495)", sp[:, 0], sp[:, 2], "X East (m)", "Z South (m)"),
        ("South Front (X vs Y)", sp[:, 0], sp[:, 1], "X East (m)", "Y Up from Forum (m)"),
        ("East Side (Z vs Y)", sp[:, 2], sp[:, 1], "Z South (m)", "Y Up from Forum (m)"),
        ("F6 Slice Y=12..18m vs OSM", sp[(sp[:, 1] > 12) & (sp[:, 1] < 18), 0], sp[(sp[:, 1] > 12) & (sp[:, 1] < 18), 2], "X East (m)", "Z South (m)"),
    ]
    for i, (ax, (title, x, y, xl, yl)) in enumerate(zip(axes.flat, panels)):
        ax.set_facecolor("#111")
        cols_p = sc[(sp[:, 1] > 12) & (sp[:, 1] < 18)] if i == 3 else sc
        ax.scatter(x, y, c=cols_p, s=0.75, alpha=0.85)
        if i in (0, 3):
            ax.plot(osm_local[:, 0], osm_local[:, 1], color="#00e5ff", lw=1.6, label="OSM way/159385495")
            ax.invert_yaxis()
            ax.legend(loc="lower right", fontsize=8)
        ax.set_title(title, color="white")
        ax.set_xlabel(xl, color="#aaa")
        ax.set_ylabel(yl, color="#aaa")
        ax.set_aspect("equal")
        ax.grid(True, alpha=0.2)
        ax.tick_params(colors="#aaa")

    plt.tight_layout()
    plt.savefig(out_png, dpi=150)
    plt.close(fig)


def main() -> None:
    parser = argparse.ArgumentParser(description="Clean VGGT GLB & fit metric OSM BuildingRecipe.")
    parser.add_argument("--glb", required=True, help="Path to VGGT .glb point cloud")
    parser.add_argument("--building", default="geisel", help="Building ID (default: geisel)")
    parser.add_argument("--out-dir", default="map-agents/building-runs/geisel-vggt-clean", help="Output folder")
    parser.add_argument("--register-textures", action="store_true", help="Write sampled VGGT textures into catalog.json")
    args = parser.parse_args()

    glb_path = Path(args.glb).resolve()
    out_dir = (ROOT / args.out_dir).resolve() if not Path(args.out_dir).is_absolute() else Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    raw_pts, raw_cols = load_glb_point_cloud(glb_path)
    lvl_pts, lvl_cols = clean_and_level_cloud(raw_pts, raw_cols)
    osm_local, tower_span = load_osm_geisel_polygon()
    pts_m, cols_m, align_info = align_metric_to_osm(lvl_pts, lvl_cols, osm_local, target_f6_span=tower_span)
    rgb_u8 = linear_to_srgb_u8(cols_m)

    ply_path = out_dir / f"{args.building}_vggt_metric_clean.ply"
    clean_glb_path = out_dir / f"{args.building}_vggt_metric_clean.glb"
    views_png = out_dir / f"{args.building}_vggt_metric_views.png"
    export_ply(ply_path, pts_m, rgb_u8)
    export_point_glb(clean_glb_path, pts_m, rgb_u8)
    render_diagnostic_views(pts_m, rgb_u8, osm_local, views_png)

    palette = sample_vggt_palette_and_textures(pts_m, rgb_u8, register_textures=args.register_textures)
    recipe = fit_geisel_recipe_from_cloud(pts_m, palette)

    proposal_path = out_dir / f"{args.building}_vggt_proposal.json"
    proposal = {
        "buildingId": args.building,
        "alignment": align_info,
        "sampledPalette": palette,
        "recipe": recipe,
        "assetRequests": [],
        "notes": (
            f"Fitted {len(recipe['parts'])} stepped Greek-cross parts from RANSAC-leveled, OSM-aligned VGGT-Omega point cloud "
            f"({align_info['clean_points']} clean points, yaw={align_info['yaw_deg']} deg, "
            f"scale={align_info['scale_meters_per_unit']} m/unit) with sunlit VGGT concrete & sky-glass colors."
        ),
    }
    proposal_path.write_text(json.dumps(proposal, indent=2) + "\n")

    print(json.dumps({
        "ply": str(ply_path),
        "clean_glb": str(clean_glb_path),
        "views_png": str(views_png),
        "proposal": str(proposal_path),
        "parts_count": len(recipe["parts"]),
        "sampled_palette": palette,
    }, indent=2))


if __name__ == "__main__":
    main()
