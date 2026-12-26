# East side survey

Builds `src/world/districts/eastSide/plans.json` and `survey.json`, and adds the off-campus trees. The scripts share a
scratch folder and are run from inside it. They need numpy, scipy, pillow, laspy, lazrs and pyproj.

`REPO` is the repository and `RAW` its `data/raw` folder with the cached aerial tiles.

1. In `REPO`: `node scripts/east_side/list.mjs <scratch>/list.json` lists buildings that still have a generic shell. Files under `districts/eastSide` are not counted as authored.
2. In `REPO`: `node scripts/east_side/extra.mjs <scratch>` lists OpenStreetMap buildings missing from the catalogue.
3. In `REPO`: `node scripts/east_side/ground.mjs <scratch>/ground.f32` samples the game's ground.
4. In the scratch folder: `python3 ept.py 10` downloads the 2014 USGS lidar around the buildings, then `dsm.py`, `plans.py RAW` and `compose.py REPO` measure and write the plans.
5. `doors.py REPO` writes heights and doors.
6. `trees.py REPO <infrared>` adds trees to `public/data/ucsd_trees.json`. Run it once.

`scripts/patch_east_side_ground.py` corrects the ground and also downloads the infrared tiles (`--fetch`).
Rerun it whenever `build_land_cover.py` or `build_planting.py` has been run.
