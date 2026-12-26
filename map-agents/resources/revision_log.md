# UCSD Map Agent Revision Log

## Iteration 0 — Pre-Agent Baseline (Procedural Terrain + 40 Hand-Placed Buildings)
- `typecheckOk`: true, `buildOk`: true, `usesMaterialCache`: false
- `elevationMetrics`: `originAslMeters = 100`, `oceanY = -100`, `rmseLandMeters = 21.97 m`, `rmseAllMeters = 20.82 m`, `maxAbsErrorMeters = 75.19 m`
- `buildingMetrics`: `totalBuildings = 40`, `buildingsWithPolygonFootprint = 0 (0%)`, `osmNamedMatched = 52 / 384 (13.5%)`, `meanCentroidErrorMeters = 35.87 m`, `unmatchedNotableCount = 196`, `steepSlopeRiskCount = 1`
- `pathMetrics`: `totalPaths = 16`, `totalPathKm = 13.42 km`

## Iteration 2 + Satellite Imagery Integration
- **Multi-Agent Workflow Score**: Average Evaluator Score rose from **72.0** (Iter 1: Geospatial 76, Elevation/Physics 62, Gameplay/Render 78) to **85.0** (Iter 2: Geospatial 76, Elevation/Physics 91, Gameplay/Render 88), followed by targeted fixes for `rimac_arena` plinth depth, neighbor-aware OBB portal clearance, `eighth_theatre` fast-travel spawn, `worldBuilder.ts` 240 segments, and dynamic radar shoreline LUT.
- **Satellite Imagery Pipeline (`scripts/fetch_satellite_ucsd.mjs` + `scripts/process_satellite_ucsd.py`)**:
  - Downloaded 2048×2048 4-band USGS NAIP orthoimagery (`NaturalColor` RGB + `FalseColorComposite` NIR/R/G) 1:1 aligned to the 4200 m × 4200 m terrain mesh.
  - Generated `public/textures/ucsd_splatmap.png` (opaque RGB: Lawn / Hardscape / Coastal Sand-Bluff / Canyon Chaparral), `public/textures/ucsd_ortho_macro.png` (shadow-normalized macro albedo), `public/textures/ucsd_shore_dist.png` (NDWI/DEM surf distance field), `src/world/satelliteCanopyData.ts` (128×128 tree canopy density grid), and `data/raw/satellite_building_features.json` (1,623 building roofs: 254 solar, 344 terracotta).
  - Upgraded `src/world/terrain.ts` with multi-splat + macro-albedo + triplanar sandstone cliff shaders and animated surf-zone ocean shader; upgraded `src/world/foliage.ts` with NAIP canopy-driven instanced trees; upgraded `src/world/buildings.ts` + `scripts/generate_osm_world.mjs` with shared satellite-tinted roof materials and rooftop solar arrays.


## Iteration 1 — Post-OSM & USGS DEM Integration (Evaluator Avg Score: 72.0 / 100)
- **Evaluator Scores**: `01_geospatial_evaluator` = 76 (`passed: false`), `02_elevation_physics_evaluator` = 62 (`passed: false`), `03_gameplay_render_evaluator` = 78 (`passed: true`)
- **Build & Contracts**: `typecheckOk: true`, `buildOk: true`, `usesMaterialCache: true`, `missingRequiredBuildings: 0`, `missingTrafficRoutes: 0`, `missingHudQuickJumpIds: 0`, `missingMissionIds: 0`
- **Elevation & Physics Metrics**:
  - `originAslMeters = 112.608`, `geiselOriginY = 0`, `oceanY = -112.608`
  - `rmseLandMeters = 0.27 m` (down from 21.97 m), `rmseAllMeters = 0.91 m` (down from 20.82 m), `maxAbsErrorMeters = 5.62 m`
  - `obbMisalignedPolygonBuildingsGt1m = 301` (`maxObbOverflowMeters = 40.02 m`)
  - `colliderGapBuildingsGt3_28m = 44`, `steepSlopeRiskCount = 46`, `steepUpBuildingsGt3_2m = 31`
  - `portalsObbInsideCount = 46 / 391`, `portalsSlopeMismatchGt2_5m = 17` (`>3.5m`: 5)
  - `outOfPhysicsBoundsBuildings = 18` (`WORLD_MAX_X = 1200` vs `DEM_GRID.maxX = 1300`)
- **Geospatial & Render Metrics**:
  - `totalBuildings = 490`, `buildingsWithPolygonFootprint = 450 (91.8%)`, `namedBuildings = 385`, `meanCentroidErrorMeters = 3.47 m`
  - `totalPaths = 276`, `totalPathKm = 97.5 km`
  - Material cache counts: `65 wall + 48 window + 38 accent + 2 base = 153` materials (`buildPortalBeacons`: 782 individual meshes)

### Root Causes Identified by Evaluators
1. **Polygon/OBB center asymmetry (`buildings.ts` & `generate_osm_world.mjs`)**: `buildPolygonColliders()` assumed `localPoly` was centered at `[-width/2..width/2, -depth/2..depth/2]` around `spec.coord` (vertex centroid), misaligning 301/450 building colliders (up to 40.02 m) and trapping 46 building portals inside solid `ColliderBox`es.
2. **Downhill plinth collider & awning height gaps (`buildings.ts`)**: Visual plinths extended down to `minCornerY - baseY - 1.5`, while `ColliderBox` bottom stayed fixed at `baseY - 1.5`, leaving 44 steep-slope buildings walkable through downhill plinths; entry canopies were also hardcoded at `y = 3.6/3.8` relative to `baseY`.
3. **Curated-vs-OSM deduplication & swallowed notable buildings (`generate_osm_world.mjs` & `campusData.ts`)**: Proximity-only `24m` / `1m` OBB dedupe swallowed ~17 named OSM buildings (`Scholars Parking Structure`, `Tuolumne Apartments`, `Stewart Commons`, `Argo Hall`, `Oceanview Terrace Lounge`, etc.), while 6–7 offset non-landmark curated buildings (`Mandeville Center` 300 m, `Atkinson Hall` 572 m, `Gilman Parking` 575 m, `Pepper Canyon Hall` 202 m, `ERC Great Hall` 178 m, `SME` 150 m, `Rady/Otterson` 148 m, `Canyonview` 41 m) exceeded the 120 m name-match cutoff and duplicated.
4. **Missing `east_campus` district & off-campus budget leak**: 204/450 buildings sat outside core campus (`warren`, `eighth`, `pepper_canyon` absorbed hospitals, UTC retail, and off-campus apartments), crowding out 29 SIO buildings `>= 90 m²`.
5. **Style & height mapping bugs**: First-match `keywordOverrides` put `lab|...` and `hall|...` before SIO/coastal and lacked retail/commercial/hotel/civic/arts rules; `Wells Fargo Hall` (`levels: null`, `heightMeters: 109`) became a 28-story tower.
6. **Terrain plateau over-smoothing & `WORLD_MAX_X` clip**: `LANDMARK_PLATEAU_BLEND_RADIUS = 52` + wide `CAMPUS_PLATEAUS` flattened terrain up to 5.62 m (including Hubbs Hall encroaching on the beach at `x=-1544`), and `WORLD_MAX_X = 1200` blocked 18 East Campus buildings.
7. **Path cap, missing highway links, curated overlap & minor render/UI drift**: `maxOsmPaths = 260` truncated interior footways while `primary_link`/`secondary_link`/`living_street` were omitted and same-name segments (`Gilman Dr`, `N Torrey Pines Rd`, `Voigt Dr`, `Ridge Walk`, etc.) survived `trimPathAgainstCurated`; `buildPortalBeacons()` used 782 meshes instead of `InstancedMesh`; `campusMapModal.ts:283` still displayed `-93m Bluffs`.

### Iteration 1 Prompt & Resource Revisions Made
- **`map-agents/resources/build_config.json` (v2)**:
  - Lowered `terrain.landmarkPlateauBlendRadius` from `52` to `26` and added `terrain.worldBounds` (`maxX: 1320`).
  - Raised `buildings.maxBuildings` from `450` to `750`, added `campusCoreBounds`, `prioritizeCoreCampus: true`, `maxOffCampusUnnamedBuildings: 60`, `maxUnleveledOsmHeightMeters: 36`, `curatedNameDedupeRadiusMeters: 650`, `requireNameMatchForNamedProximityDedupe: true`, `preferOsmGeometryForNonLandmarks: true`, and `enableInstancedPortalBeacons: true`.
  - Raised `paths.maxOsmPaths` from `260` to `420`, added `prioritizeCoreCampus: true`, and added `primary_link`, `secondary_link`, and `living_street` to `includeHighwayTypes`.
- **`map-agents/resources/style_mapping_rules.json` (v2)**:
  - Added `east_campus` under `districtRules` and added `buildingTypeOverrides` (`hospital`, `parking`, `dormitory`, `apartments`, `residential`, `commercial`, `retail`, `hotel`).
  - Reordered `keywordOverrides` so `hospital` & `parking` run before SIO (`coastal_wood`), SIO runs before `lab|...`, added explicit `hotel`, `retail/commercial/dining`, `temple/church`, and `theater/arts` rules, and narrowed residential keywords (removing bare `hall`) so academic halls keep district styles.
- **`map-agents/prompts/builders/01_terrain_elevation_builder.md`**:
  - Added requirements to sync `LANDMARK_PLATEAU_BLEND_RADIUS = 26`, tighten `CAMPUS_PLATEAUS` core radii (especially Geisel, RIMAC, and Hubbs Hall), and expand `WORLD_MAX_X` in `src/game/physics.ts` to `1320`.
- **`map-agents/prompts/builders/02_buildings_osm_builder.md`**:
  - Added requirements for `east_campus` (`DistrictId`, `DISTRICTS`, `DISTRICT_SHORT_LABELS`, `assignDistrict`), OBB-local min/max bounds in `buildPolygonColliders()`, full-depth downhill plinth colliders (`boxBottomWorld = baseY + plinthBottomLocalY`), terrain-aligned entry canopies, full-campus curated name/alias deduplication + aligning non-landmark curated footprints, preserving distinct named OSM buildings (`requireNameMatchForNamedProximityDedupe`), clamping unleveled anomalous OSM heights (`Wells Fargo Hall`), skipping `cloneTex(..., 1, 1)`, respecting `primaryColor` on Sixth residential towers, sharing unit `BoxGeometry` for canopies/penthouses, and instancing portal beacons.
- **`map-agents/prompts/builders/03_paths_transit_builder.md`**:
  - Added requirements for `maxOsmPaths: 420`, `primary_link`/`secondary_link`/`living_street` mapping, tighter same-name curated path trimming in `trimPathAgainstCurated()`, dynamic `OCEAN_Y`-derived subtitle replacing `-93m Bluffs` in `src/ui/campusMapModal.ts`, and `east_campus` label check.

## November 30, 2026 exterior pilot

- Added a campus survey and OSM inventory that distinguishes confirmed source IDs from nearby candidates.
- Used mapped ground parts and an elevated volume for Catalyst. Preserved the open space and separate West parts at Price Center. Recorded the East–West hallway as an interior connection.
- Added photo-referenced material textures and USGS terrain patches for Price Center and Catalyst.
- Added evaluator checks for the mapped volumes, source-based model heights, material assets, six portal approaches, and crossing Price Center West plaza. The pilot record includes the remaining survey gaps.

## Price Center West visual review

The footprint and texture first pass missed the curved ballroom, terraces, stairs, and open-air storefronts. Replaced the generic West window ribbons with named courtyard geometry, separated the two wing heights, and shaped the plaza around the walkable stairs. Added two fixed game-renderer camera views and evaluator checks for the courtyard components and stair approaches. Future landmark batches now require both a source-photo comparison and the automated geometry and physics checks.
