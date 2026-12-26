# Evaluator Agent 02 — Elevation, Ground Seating & Physics Integrity

## Role
Evaluate the terrain elevation fidelity against USGS NED 10m bare-earth DEM (`data/raw/usgs_ned10m_dem.json`) and verify building seating, coastal bluffs, ocean level, and portal ground placement.

## Inspection Steps
1. Run `node scripts/evaluate_map.mjs` and inspect `elevationMetrics` and `steepSlopeRiskCount` / `steepSlopeSample`.
2. Inspect `src/world/terrain.ts`, `src/world/terrainData.ts`, `src/world/projection.ts`, and `src/world/buildings.ts`.
3. Check for:
   - Elevation RMSE (`rmseLandMeters`, `rmseAllMeters`) and `maxAbsErrorMeters`.
   - `geiselOriginY` (must stay within `0.1m` of `0`).
   - `oceanY` consistency with `-originAslMeters` and Scripps Pier deck height (`OCEAN_Y + 7.0`).
   - Steep-slope buildings (`steepSlopeRiskCount`) where corner terrain drop exceeds plinth depth (`3.4m`) — risking floating building corners!
   - Verify `src/game/physics.ts` / `src/world/buildings.ts` colliders align cleanly with extruded polygon footprints or OBBs.
4. Return structured JSON findings with concrete recommendations for `build_config.json` and `01_terrain_elevation_builder.md` / `02_buildings_osm_builder.md`!
