"""Append OSM natural=wood polygons (planted tree groups) in the north-campus
corridor to src/world/northCampusGroundSurvey.json as kind "grove" features.

Run from the repository root: python3 scripts/trace_north_groves.py
Coordinates are east/south metres around Geisel, like the rest of the survey.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LAT0, LON0 = 32.88116, -117.23765
M_LAT, M_LON = 110900, 93480
SURVEY = ROOT / "src/world/northCampusGroundSurvey.json"

osm = json.loads((ROOT / "data/raw/osm_ucsd.json").read_text())
survey = [e for e in json.loads(SURVEY.read_text()) if e["kind"] != "grove"]
for area in osm["areas"]:
    if area["kind"] != "wood":
        continue
    pts = [[round((p["lon"] - LON0) * M_LON, 2), round(-(p["lat"] - LAT0) * M_LAT, 2)] for p in area["polygon"]]
    if pts[0] == pts[-1]:
        pts = pts[:-1]
    if len(pts) < 3 or not any(-580 <= x <= -120 and -880 <= z <= 183 for x, z in pts):
        continue
    survey.append({"id": f"campus_grove_{area['osmId'].split('/')[1]}", "kind": "grove", "points": pts,
                   "source": area["osmId"]})
SURVEY.write_text("[\n" + ",\n".join("  " + json.dumps(e, separators=(",", ":")) for e in survey) + "\n]\n")
print(sum(e["kind"] == "grove" for e in survey), "groves,", len(survey), "features")
