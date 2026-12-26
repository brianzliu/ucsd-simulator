#!/usr/bin/env python3
"""
Splits the 1:1 UCSD campus into its 12 area districts for parallel Area Builder Agents:
  - Crops a 1:1 aligned NAIP aerial reference PNG (`aerial_ref.png`) per district
  - Exports each district's building list (with Lidar height status), tree species counts,
    and camera review URLs (`?areaReview=<id>&view=aerial` and `view=oblique`)
into `map-agents/areas/<districtId>/`.
"""

import json
import re
from pathlib import Path

from PIL import Image

from naip import open_naip

ROOT = Path(__file__).resolve().parent.parent
NAIP_PATH = ROOT / "data/raw/naip_ucsd_natural.png"
NAIP_META_PATH = ROOT / "data/raw/naip_ucsd_meta.json"
TREES_PATH = ROOT / "public/data/ucsd_trees.json"
OSM_BLDGS_TS = ROOT / "src/world/osmBuildings.ts"
CAMPUS_DATA_TS = ROOT / "src/world/campusData.ts"
AREAS_DIR = ROOT / "map-agents/areas"

ORIGIN_LAT = 32.88116
ORIGIN_LON = -117.23765
METERS_PER_DEG_LAT = 110900.0
METERS_PER_DEG_LON = 93480.0

DISTRICTS = [
    {"id": "central", "name": "Central Campus", "lat": 32.8803, "lon": -117.2374, "radius": 220},
    {"id": "revelle", "name": "Revelle College", "lat": 32.8748, "lon": -117.2410, "radius": 220},
    {"id": "muir", "name": "John Muir College", "lat": 32.8790, "lon": -117.2424, "radius": 200},
    {"id": "marshall", "name": "Thurgood Marshall College", "lat": 32.8814, "lon": -117.2408, "radius": 200},
    {"id": "warren", "name": "Earl Warren College", "lat": 32.8810, "lon": -117.2342, "radius": 270},
    {"id": "erc", "name": "Eleanor Roosevelt College", "lat": 32.8834, "lon": -117.2433, "radius": 190},
    {"id": "sixth", "name": "Sixth College (NTPLLN)", "lat": 32.8805, "lon": -117.2422, "radius": 155},
    {"id": "seventh", "name": "Seventh College & North Campus", "lat": 32.8860, "lon": -117.2412, "radius": 240},
    {"id": "eighth", "name": "Eighth College", "lat": 32.8718, "lon": -117.2412, "radius": 185},
    {"id": "pepper_canyon", "name": "Pepper Canyon & Transit", "lat": 32.8774, "lon": -117.2376, "radius": 190},
    {"id": "sio", "name": "Scripps Institution of Oceanography", "lat": 32.8673, "lon": -117.2542, "radius": 330},
    {"id": "east_campus", "name": "East Campus Health & Science", "lat": 32.8778, "lon": -117.2266, "radius": 280},
]


def geo_to_world(lat: float, lon: float):
    return (
        (lon - ORIGIN_LON) * METERS_PER_DEG_LON,
        -(lat - ORIGIN_LAT) * METERS_PER_DEG_LAT,
    )


def parse_all_buildings():
    import subprocess
    js = (
        "import { build } from 'esbuild';"
        "const r = await build({ stdin: { contents: \"export { BUILDINGS } from './src/world/campusData';\", resolveDir: process.cwd() }, bundle: true, format: 'esm', write: false, logLevel: 'silent' });"
        "const m = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));"
        "console.log(JSON.stringify(m.BUILDINGS));"
    )
    out = subprocess.check_output(["node", "--input-type=module", "-e", js], cwd=ROOT, text=True)
    return json.loads(out)


def main():
    naip_img = open_naip(NAIP_PATH)
    naip_meta = json.loads(NAIP_META_PATH.read_text())
    bounds = naip_meta["worldBounds"]
    w_px, h_px = naip_img.size

    osm_buildings = parse_all_buildings()
    trees_payload = json.loads(TREES_PATH.read_text()) if TREES_PATH.exists() else {"trees": [], "species": []}
    trees = trees_payload.get("trees", [])
    species_list = trees_payload.get("species", [])

    AREAS_DIR.mkdir(parents=True, exist_ok=True)
    summary = []

    for d in DISTRICTS:
        cx, cz = geo_to_world(d["lat"], d["lon"])
        r = d["radius"]
        area_dir = AREAS_DIR / d["id"]
        area_dir.mkdir(parents=True, exist_ok=True)

        # Crop 1:1 NAIP aerial reference tile covering [cx - r*1.2, cx + r*1.2] x [cz - r*1.2, cz + r*1.2]
        span = r * 1.25
        u0 = max(0.0, (cx - span - bounds["minX"]) / bounds["sizeMeters"])
        u1 = min(1.0, (cx + span - bounds["minX"]) / bounds["sizeMeters"])
        v0 = max(0.0, (cz - span - bounds["minZ"]) / bounds["sizeMeters"])
        v1 = min(1.0, (cz + span - bounds["minZ"]) / bounds["sizeMeters"])

        crop_box = (
            int(round(u0 * w_px)),
            int(round(v0 * h_px)),
            int(round(u1 * w_px)),
            int(round(v1 * h_px)),
        )
        crop = naip_img.crop(crop_box).resize((768, 768), Image.Resampling.BICUBIC)
        crop.save(area_dir / "aerial_ref.png")

        area_bldgs = [b for b in osm_buildings if b.get("district") == d["id"]]
        lidar_count = sum(1 for b in area_bldgs if b.get("heightSource") == "ucsd_lidar")

        area_trees = [
            t for t in trees
            if (t[0] - cx) ** 2 + (t[1] - cz) ** 2 <= (r * 1.15) ** 2
        ]
        sp_counts = {}
        for t in area_trees:
            name = species_list[t[4]]["common"] if t[4] < len(species_list) else "Unknown"
            sp_counts[name] = sp_counts.get(name, 0) + 1

        manifest = {
            "districtId": d["id"],
            "name": d["name"],
            "centerWorld": {"x": round(cx, 1), "z": round(cz, 1)},
            "radiusMeters": r,
            "aerialReference": f"map-agents/areas/{d['id']}/aerial_ref.png",
            "aerialWorldSpanMeters": round(span * 2, 1),
            "reviewUrls": {
                "aerial": f"http://localhost:5173/?areaReview={d['id']}&view=aerial",
                "oblique": f"http://localhost:5173/?areaReview={d['id']}&view=oblique",
            },
            "buildingCount": len(area_bldgs),
            "lidarHeightCount": lidar_count,
            "treeCount": len(area_trees),
            "topTreeSpecies": sorted(sp_counts.items(), key=lambda kv: -kv[1])[:8],
            "buildings": [
                {
                    "id": b["id"],
                    "name": b["name"],
                    "heightMeters": b["height"],
                    "stories": b["stories"],
                    "style": b["style"],
                    "heightSource": b.get("heightSource", "estimated"),
                }
                for b in area_bldgs[:60]
            ],
        }
        (area_dir / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
        summary.append({
            "id": d["id"],
            "buildings": len(area_bldgs),
            "lidar": lidar_count,
            "trees": len(area_trees),
        })

    (AREAS_DIR / "index.json").write_text(json.dumps({"areas": summary}, indent=2) + "\n")
    print("Prepared 12 area worksheets -> map-agents/areas/")
    for row in summary:
        print(" ", row)


if __name__ == "__main__":
    main()
