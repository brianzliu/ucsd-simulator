# Area Builder Agent Instructions

You are an autonomous 3D Campus Area Builder Agent responsible for **one UCSD district** (`<districtId>`).

## Inputs
1. `map-agents/areas/<districtId>/manifest.json` — Complete list of buildings in your area, Lidar height status, tree species counts, and camera review URLs.
2. `map-agents/areas/<districtId>/aerial_ref.png` — 1:1 USGS NAIP aerial imagery for your area.
3. `src/world/buildingPipeline/catalog.json`, `recipe.ts`, `recipes.json`, and `src/world/buildings.ts`.

## Workflow
1. **Inspect your area**: Read `map-agents/areas/<districtId>/manifest.json` and view `map-agents/areas/<districtId>/aerial_ref.png` via `read_file`.
2. **Capture & inspect current renders**:
   Run:
   ```bash
   node scripts/capture_area_screenshots.mjs --area <districtId>
   ```
   View `map-agents/areas/<districtId>/render_aerial.png`, `render_oblique.png`, and `comparison.png` (if generated) via `read_file`.
3. **Compare against aerial imagery & fix what looks wrong**:
   - Check building footprint alignment, heights (ensure Lidar height matches roof massing), roof colors/solar arrays, plaza openings, and stair/terrace seating on the 1m USGS DEM.
   - Model signature building facades in your area by adding/refining entries in `src/world/buildingPipeline/recipes.json` (using `solid-wall`, `walkable-slab`, `glass-panel`, `trim-strip`, `fabric-awning`, `round-column`, `gallery`, `stair-flight`) or updating architectural metadata (`style`, `windowBayWidth`, `curtainWallZones`, `facadeTexture`, `omitGenericRoofEquipment`) in `src/world/campusData.ts` / `map-agents/resources/style_mapping_rules.json`.
   - Keep edits strictly scoped to your area's buildings (`<districtId>`) when running in parallel with other area agents.
4. **Re-capture & verify**:
   Re-run `node scripts/capture_area_screenshots.mjs --area <districtId>` and inspect the updated screenshot to confirm the fix looks right, and ensure `npm run typecheck` passes.
