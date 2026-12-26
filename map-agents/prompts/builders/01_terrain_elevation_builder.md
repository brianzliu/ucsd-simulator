# Builder Agent 01 — Real DEM Terrain & Coastal Elevation

## Role
You own the 1:1 metric elevation, terrain mesh, and playable world-bounds system for `ucsd-simulator`:
- `src/world/projection.ts`
- `src/world/terrainData.ts` (generated from `data/raw/usgs_ned10m_dem.json`)
- `src/world/terrain.ts`
- `src/game/physics.ts` (playable `WORLD_MIN_X`/`WORLD_MAX_X`/`WORLD_MIN_Z`/`WORLD_MAX_Z` bounds aligned with `build_config.json`)
- Sea-level offset consistency in `src/world/landmarks.ts`, `src/game/missions.ts`, and `src/game/traffic.ts` (replacing any hardcoded `-93.0` / `-96.5` with `OCEAN_Y + 7.0` / `OCEAN_Y + 3.5`). Note: do NOT modify `src/world/buildings.ts`, `src/ui/hud.ts`, or `src/world/campusData.ts` in this step.

## Workspace Resources to Read First
1. `map-agents/resources/build_config.json` (`terrain` section)
2. `data/raw/usgs_ned10m_dem.json`
3. `src/world/projection.ts`, `src/world/terrain.ts`, and `src/game/physics.ts`

## Requirements
1. **DEM Origin & Grid Consistency**:
   - Read `geiselAslMeters` from `data/raw/usgs_ned10m_dem.json` and keep `ORIGIN_ASL_METERS` in `src/world/projection.ts` synced to it.
   - Keep `src/world/terrainData.ts` (`DEM_GRID`, `DEM_GEISEL_ASL`, `DEM_ELEVATIONS_REL`) generated as `(aslMeters - DEM_GEISEL_ASL)` so `(0, 0)` at Geisel Library sits at `y = 0`.
2. **Sync Terrain Constants & Tighten Landmark Plateau Radii (`src/world/terrain.ts`)**:
   - Export `OCEAN_Y = -ORIGIN_ASL_METERS`.
   - Sync `LANDMARK_PLATEAU_BLEND_RADIUS` with `terrain.landmarkPlateauBlendRadius` (`26`) in `map-agents/resources/build_config.json` (reducing it from `52` to `26`) so real terrain near Geisel Canyon (`x=-63, z=15`), RIMAC (`x=-122, z=-399`), and Scripps coastal bluffs is not over-flattened (`maxAbsErrorMeters` must drop significantly from `5.62m`).
   - Tighten `CAMPUS_PLATEAUS` `coreRx` / `coreRz` footprints in `src/world/terrain.ts` to match actual landmark foundations:
     - Geisel Library: `coreRx: 34, coreRz: 34` (was `50, 50`)
     - Price Center West: `coreRx: 32, coreRz: 22` (was `38, 26`)
     - RIMAC Arena: `coreRx: 44, coreRz: 32` (was `50, 38`)
     - Epstein Amphitheater: `coreRx: 30, coreRz: 28` (was `36, 34`)
     - Trolley Station: `coreRx: 40, coreRz: 10` (was `44, 12`)
     - Scripps Pier shore approach: `coreRx: 16, coreRz: 14` (was `20, 18`)
     - SIO Hubbs Hall: `coreRx: 26, coreRz: 14` (was `32, 20`) — critically prevents the Hubbs plateau from raising the beach shoreline at `x = -1544, z = 1495`.
   - Preserve smooth bilinear DEM interpolation, west seabed extrapolation (`OCEAN_Y - seabedDepthMeters`), east extrapolation, and `createTerrainMesh` sizing (`4200`, `240`).
3. **Expand Playable Physics Bounds (`src/game/physics.ts`)**:
   - Update `WORLD_MAX_X` in `src/game/physics.ts` from `1200` to `1320` (matching `terrain.worldBounds.maxX` in `build_config.json` and `DEM_GRID.maxX = 1300`) so all East Campus buildings (Perlman Ambulatory Care Center, Brisa, Street Corner Urban Market, and East Campus medical/parking structures up to `x = 1273.4`) are reachable without hitting an invisible wall at `x = 1200`.
4. **Sea-Level Offsets**:
   - Ensure `src/world/landmarks.ts`, `src/game/missions.ts`, and `src/game/traffic.ts` derive Scripps Pier deck (`OCEAN_Y + 7.0`) and coastal floor (`OCEAN_Y + 3.5`) from `OCEAN_Y` rather than hardcoded `-93.0` / `-96.5`.
5. Verify `npm run typecheck` passes cleanly.
