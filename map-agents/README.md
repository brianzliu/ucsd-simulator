# UCSD Map Multi-Agent Build, Evaluate & Resource-Revision System

This directory implements a closed-loop multi-agent workflow for building, evaluating, and iteratively improving the 1:1 UC San Diego 3D campus map (`ucsd-simulator`) using real **OpenStreetMap** geometry and **USGS NED 10m** bare-earth elevation data.

## Architecture

1. **Real-World Data Ingestion (`scripts/`)**
   - `scripts/fetch_osm_ucsd.mjs`: Downloads real OpenStreetMap buildings, polygons, heights, levels, roads, walkways, trolley tracks, parks, and trees across UCSD & Scripps Institution of Oceanography into `data/raw/osm_ucsd.json`.
   - `scripts/fetch_elevation_ucsd.mjs`: Downloads a 55×50 (2,750-sample) USGS NED 10m bare-earth DEM grid across UCSD, Torrey Pines coastal bluffs, and La Jolla Shores into `data/raw/usgs_ned10m_dem.json`.
   - `scripts/fetch_satellite_ucsd.mjs` & `scripts/process_satellite_ucsd.py`: Downloads 2048×2048 4-band USGS NAIP aerial imagery (NaturalColor RGB + FalseColor NIR) and produces `public/textures/ucsd_splatmap.png`, `public/textures/ucsd_ortho_macro.png`, `public/textures/ucsd_canopy_mask.png`, `public/textures/ucsd_shore_dist.png`, `src/world/satelliteCanopyData.ts`, and `data/raw/satellite_building_features.json`.
   - `scripts/evaluate_map.mjs`: Quantitative evaluation harness that compiles the TypeScript world modules via `esbuild` and computes DEM RMSE, OSM named-building match rate, polygon coverage, centroid error, duplicate overlaps, steep-slope corner seating risk, satellite asset/roof coverage, traffic route integrity, and `tsc`/`vite` build status.

2. **Builder Team (`map-agents/prompts/builders/`)**
   - `01_terrain_elevation_builder.md`: Integrates the USGS NED 10m DEM into `src/world/terrainData.ts` & `src/world/terrain.ts` and aligns `ORIGIN_ASL_METERS` & `OCEAN_Y`.
   - `02_buildings_osm_builder.md`: Generates real OSM polygon buildings (`src/world/osmBuildings.ts`) via `scripts/generate_osm_world.mjs`, implements `THREE.ExtrudeGeometry` polygon buildings + shared material caching in `src/world/buildings.ts`, and deduplicates against custom landmarks.
   - `03_paths_transit_builder.md`: Generates OSM roads, walkways, and trolley corridors (`src/world/osmPaths.ts`), merges them into `src/world/campusData.ts`, and updates the radar minimap in `src/ui/hud.ts` to render polygon footprints.

3. **Evaluator Team (`map-agents/prompts/evaluators/`)**
   - `01_geospatial_evaluator.md`: Audits OSM coverage, polygon accuracy, overlaps, and path completeness.
   - `02_elevation_physics_evaluator.md`: Audits DEM RMSE, Geisel origin alignment, coastal bluffs, and steep-slope building plinth seating.
   - `03_gameplay_render_evaluator.md`: Audits TypeScript/Vite build health, material caching, door portals, and mission/traffic/fast-travel contracts.

4. **Prompt & Resource Reviser (`map-agents/prompts/reviser/prompt_reviser.md`)**
   - Inspects all three evaluator reports and updates the shared workspace resources (`map-agents/resources/build_config.json`, `map-agents/resources/style_mapping_rules.json`) and builder prompts (`map-agents/prompts/builders/*.md`), documenting changes in `map-agents/resources/revision_log.md`.

5. **Iterative Closed-Loop Orchestrator (`map-agents/workflow.py`)**
   - Executed via `run_workflow`:
     - **Phase 1**: Builder Team (Iteration 1)
     - **Phase 2**: Evaluator Team (Iteration 1, parallel)
     - **Phase 3**: Prompt & Resource Reviser
     - **Phase 4**: Builder Team (Iteration 2, reading revised prompts & resources)
     - **Phase 5**: Evaluator Team (Iteration 2, parallel verification)

## Photo-guided building recipes

Use the [building pipeline](building_pipeline.md) to draft or revise a building from paired real photos and simulator renders. The default iteration records five visual critiques and keeps a reviewed candidate for explicit application.

## 1m DEM, Lidar Heights, 8,500 Real-Species Trees, Area Builders & Live Bug-Fix Pipeline

1. **1m Elevation Model & USGS/UCSD Lidar Heights (`scripts/fetch_rockyweb_1m.mjs`, `scripts/build_1m_dem_asset.py`)**:
   - `public/data/ucsd_dem_1m.bin.gz`: 2951×2801 (8,265,751 samples) 1.0m bare-earth DEM from USGS 3DEP `CA_SanDiegoCo_D24` (with USGS NED 10m fill for inland voids).
   - `data/raw/lidar_building_heights.json`: 606 campus survey Lidar building extrusions (`bldght`, `levels`) fused with OSM footprints in `scripts/generate_osm_world.mjs`.
2. **8,500 Real-Species Trees**:
   - `public/data/ucsd_trees.json`: Fuses 2,636 campus survey planted trees, 875 deduplicated OSM tree nodes, and 4,989 NAIP/canopy-peak placements across 13 real UCSD species, rendered via GPU-instanced botanical archetypes in `src/world/foliage.ts`.
3. **Area-Splitting Orchestrator & Aerial Screenshot Verification (`map-agents/area_orchestrator.py`)**:
   - `scripts/prepare_area_worksheets.py`: Splits the campus into 12 districts (`map-agents/areas/<districtId>/`), generating `manifest.json` and 1:1 `aerial_ref.png` crops from NAIP orthoimagery.
   - `scripts/capture_area_screenshots.mjs` & `scripts/aerial_compare.py`: Captures deterministic `?areaReview=<id>&view=aerial|oblique` renders and produces `comparison.png` + `aerial_comparison.json`.
   - `map-agents/area_orchestrator.py` + `map-agents/prompts/area_builder.md`: Runs parallel Area Builder Agents that model facades, inspect screenshots against NAIP aerial imagery, and iterate.
4. **Live Map Bug Reports & Autonomous Fix/Ship Loop (`map-agents/bug_fix_orchestrator.py`)**:
   - Live map (`[G]`) and in-game (`[B]`) bug reporting (`src/ui/bugReportPanel.ts` -> `vite.config.ts` `/api/bug-reports` -> `data/bug_reports.json`), displaying live color-coded pins (`open`, `in_progress`, `fixed`, `shipped`).
   - `scripts/bug_triage.mjs` & `map-agents/bug_fix_orchestrator.py`: Claims open bugs, dispatches parallel bug-fix agents (`map-agents/prompts/bug_fixer.md`), verifies with `evaluate_map.mjs` + `npm run build`, and ships resolved pins back to the live map.
