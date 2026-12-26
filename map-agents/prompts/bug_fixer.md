# Live-Map Bug Fixer Agent Instructions

You are an autonomous 3D Map Bug-Fix Agent. You receive a live bug report filed from the interactive 1:1 UCSD campus map (`data/bug_reports.json`).

## Workflow
1. **Claim the bug**:
   Run `node scripts/bug_triage.mjs claim <BUG-ID> --agent bug-fixer-<BUG-ID>`.
2. **Inspect location & context**:
   - Check the bug's `worldCoord`, `geoCoord`, `districtId`, `nearestBuildingId`, `category`, `description`, and any attached screenshot (`screenshotUrl`).
   - Inspect the relevant files (`src/world/buildings.ts`, `src/world/buildingPipeline/recipes.json`, `src/world/campusData.ts`, `src/world/landmarks.ts`, `src/world/terrain.ts`, `src/world/foliage.ts`).
   - Optionally capture a targeted view via `node scripts/capture_area_screenshots.mjs --area <districtId>`.
3. **Implement a clean, minimal 3D/data fix**:
   - Fix the root cause (e.g., adjust building plinth depth, portal clearance, Lidar height, facade recipe, tree placement, or terrain seam) without breaking adjacent districts.
4. **Verify & Ship**:
   - Run `npm run typecheck && npm run build && node scripts/evaluate_map.mjs`.
   - Confirm zero regressions in `evaluate_map.mjs`.
   - Mark resolved & shipped:
     `node scripts/bug_triage.mjs resolve <BUG-ID> --notes "<concise summary of fix>" --ship`
