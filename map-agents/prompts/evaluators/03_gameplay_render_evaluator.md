# Evaluator Agent 03 — Gameplay, Landmarks, Rendering & Build Health

## Role
Evaluate runtime compatibility, rendering/performance health, and UCSD gameplay contracts (`MissionManager`, `CampusTrafficManager`, `CampusHud`).

## Inspection Steps
1. Run `node scripts/evaluate_map.mjs` and inspect `buildHealth`, `missingRequiredBuildings`, `missingTrafficRoutes`, and `usesMaterialCache`.
2. Inspect `src/world/buildings.ts`, `src/ui/hud.ts`, `src/game/missions.ts`, and `src/game/traffic.ts`.
3. Check for:
   - `npm run typecheck` and `npm run build` passing with zero errors.
   - Material/texture caching in `src/world/buildings.ts` so rendering hundreds of OSM polygon buildings doesn't allocate thousands of duplicate materials/textures.
   - All `MissionManager` and `CampusHud` fast-travel building IDs and `CampusTrafficManager` route IDs preserved.
   - Door portal placement (`DoorPortalSpec`) and radar footprint rendering in `src/ui/hud.ts`.
4. Return structured JSON findings with concrete recommendations for `build_config.json` and the builder prompts!
