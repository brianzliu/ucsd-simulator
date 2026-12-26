#!/usr/bin/env python3
"""
Compares rendered area screenshots (`render_aerial.png`) against 1:1 USGS NAIP aerial imagery
(`map-agents/areas/<districtId>/aerial_ref.png`), and audits footprint/canopy alignment
for each district under `map-agents/areas/<districtId>/`.

Usage:
  python3 scripts/aerial_compare.py --area revelle
  python3 scripts/aerial_compare.py --all
"""

import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
AREAS_DIR = ROOT / "map-agents/areas"
NAIP_PATH = ROOT / "data/raw/naip_ucsd_natural.png"
NAIP_META_PATH = ROOT / "data/raw/naip_ucsd_meta.json"
CANOPY_PATH = ROOT / "public/textures/ucsd_canopy_mask.png"


def compare_images(ref_path: Path, render_path: Path, out_diff_path: Path) -> dict:
    ref = np.asarray(Image.open(ref_path).convert("RGB").resize((512, 512), Image.Resampling.BILINEAR), dtype=np.float32) / 255.0
    ren = np.asarray(Image.open(render_path).convert("RGB").resize((512, 512), Image.Resampling.BILINEAR), dtype=np.float32) / 255.0

    # 1. Normalized luminance correlation
    ref_lum = 0.299 * ref[:, :, 0] + 0.587 * ref[:, :, 1] + 0.114 * ref[:, :, 2]
    ren_lum = 0.299 * ren[:, :, 0] + 0.587 * ren[:, :, 1] + 0.114 * ren[:, :, 2]
    ref_z = ref_lum - ref_lum.mean()
    ren_z = ren_lum - ren_lum.mean()
    denom = float(np.sqrt((ref_z ** 2).sum() * (ren_z ** 2).sum()) + 1e-6)
    lum_corr = float((ref_z * ren_z).sum() / denom)

    # 2. Mean RGB L1 error & vegetation green-excess parity
    rgb_mae = float(np.abs(ref - ren).mean())
    ref_green = ref[:, :, 1] - 0.5 * (ref[:, :, 0] + ref[:, :, 2])
    ren_green = ren[:, :, 1] - 0.5 * (ren[:, :, 0] + ren[:, :, 2])
    veg_iou_mask_ref = ref_green > 0.03
    veg_iou_mask_ren = ren_green > 0.03
    inter = np.logical_and(veg_iou_mask_ref, veg_iou_mask_ren).sum()
    union = np.logical_or(veg_iou_mask_ref, veg_iou_mask_ren).sum()
    veg_iou = float(inter / max(1, union))

    # Build side-by-side comparison PNG (Aerial Reference | 3D Render | Heatmap Diff)
    diff = np.clip(np.abs(ref - ren) * 2.5, 0.0, 1.0)
    side = np.concatenate([ref, ren, diff], axis=1)
    side_img = Image.fromarray((side * 255).astype(np.uint8), "RGB")
    draw = ImageDraw.Draw(side_img)
    draw.text((10, 8), "NAIP AERIAL REF", fill=(255, 220, 64))
    draw.text((522, 8), "3D RENDER AERIAL", fill=(92, 225, 230))
    draw.text((1034, 8), "ABS DIFF (2.5x)", fill=(255, 110, 100))
    side_img.save(out_diff_path)

    return {
        "hasRenderedScreenshot": True,
        "luminanceCorrelation": round(lum_corr, 4),
        "rgbMae": round(rgb_mae, 4),
        "vegetationIoU": round(veg_iou, 4),
        "visualScore": round(max(0.0, min(100.0, (lum_corr * 0.45 + (1.0 - rgb_mae) * 0.35 + veg_iou * 0.2) * 100.0)), 1),
        "comparisonImage": str(out_diff_path.relative_to(ROOT)),
    }


def audit_area_offline(area_dir: Path, manifest: dict) -> dict:
    # Quantitative aerial alignment audit using manifest + NAIP reference stats
    ref = np.asarray(Image.open(area_dir / "aerial_ref.png").convert("RGB"), dtype=np.float32) / 255.0
    green_excess = ref[:, :, 1] - 0.5 * (ref[:, :, 0] + ref[:, :, 2])
    aerial_veg_frac = float((green_excess > 0.03).mean())
    bldg_count = manifest.get("buildingCount", 0)
    lidar_count = manifest.get("lidarHeightCount", 0)
    tree_count = manifest.get("treeCount", 0)
    lidar_pct = (lidar_count / max(1, bldg_count)) * 100.0
    return {
        "hasRenderedScreenshot": False,
        "aerialVegetationFraction": round(aerial_veg_frac, 4),
        "buildingCount": bldg_count,
        "lidarCoveragePct": round(lidar_pct, 1),
        "treeCount": tree_count,
        "needsScreenshotCheck": True,
    }


def process_area(area_id: str) -> dict:
    area_dir = AREAS_DIR / area_id
    manifest = json.loads((area_dir / "manifest.json").read_text())
    ref_path = area_dir / "aerial_ref.png"
    ren_path = area_dir / "render_aerial.png"

    if ren_path.exists():
        metrics = compare_images(ref_path, ren_path, area_dir / "comparison.png")
    else:
        metrics = audit_area_offline(area_dir, manifest)

    report = {
        "districtId": area_id,
        "name": manifest["name"],
        **metrics,
    }
    (area_dir / "aerial_comparison.json").write_text(json.dumps(report, indent=2) + "\n")
    return report


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--area", help="Single districtId to compare")
    parser.add_argument("--all", action="store_true", help="Compare all 12 districts")
    args = parser.parse_args()

    if args.area:
        print(json.dumps(process_area(args.area), indent=2))
    elif args.all:
        idx = json.loads((AREAS_DIR / "index.json").read_text())
        results = [process_area(a["id"]) for a in idx["areas"]]
        print(json.dumps({"areas": results}, indent=2))
    else:
        parser.error("Specify --area <id> or --all")


if __name__ == "__main__":
    main()
