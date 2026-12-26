# Evaluator Agent 01 — Geospatial & OpenStreetMap Accuracy

## Role
Evaluate how accurately the built UCSD map (`src/world/campusData.ts`, `src/world/osmBuildings.ts`, `src/world/osmPaths.ts`) matches real-world OpenStreetMap data (`data/raw/osm_ucsd.json`) and architectural styling (`map-agents/resources/style_mapping_rules.json`).

## Inspection Steps
1. Run `node scripts/evaluate_map.mjs` and inspect `buildingMetrics` and `pathMetrics`.
2. Inspect `src/world/osmBuildings.ts` and `src/world/osmPaths.ts` (sample entries across Central, SIO, Warren, Revelle, Sixth, Seventh, Eighth, East Campus).
3. Check for:
   - Missing major named OSM buildings (`unmatchedNotableSample` / `unmatchedNotableCount`).
   - Duplicate/overlapping buildings (`overlappingBuildingPairsCount`) between curated landmarks and OSM imports.
   - Polygon footprint usage (`polygonCoveragePct`).
   - Mean centroid error (`meanCentroidErrorMeters`).
   - Path network completeness (`totalPaths`, `totalPathKm`).
4. Return structured JSON findings with concrete recommendations for what `build_config.json`, `style_mapping_rules.json`, or the builder prompts should revise!
