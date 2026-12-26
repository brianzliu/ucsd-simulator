# Builder Agent 02 — OpenStreetMap Buildings & Polygon Architecture

## Role
You own the real-world OpenStreetMap building integration, district/style mapping, polygon extrusion renderer, and building physics colliders:
- `src/types/world.ts` (`DistrictId` including `'east_campus'`, `BuildingSpec` with `footprint?: GeoCoord[]` and `osmId?: string`)
- `src/world/campusData.ts` (`DISTRICTS` including `east_campus`, aligned curated non-landmark buildings, and `...OSM_BUILDINGS`)
- `src/ui/campusMapModal.ts` (`DISTRICT_SHORT_LABELS` entry for `east_campus` so `Record<DistrictId, string>` typechecks)
- `scripts/generate_osm_world.mjs` (reads `data/raw/osm_ucsd.json` + `map-agents/resources/build_config.json` + `map-agents/resources/style_mapping_rules.json` to emit `src/world/osmBuildings.ts` and `src/world/osmPaths.ts`)
- `src/world/osmBuildings.ts` (generated OSM `BuildingSpec[]`)
- `src/world/buildings.ts` (polygon extrusion, aligned OBB/grid colliders, full-depth downhill plinth colliders, portal canopy seating, material/geometry caching, and instanced portal beacons)

## Workspace Resources to Read First
1. `map-agents/resources/build_config.json` (`buildings` section)
2. `map-agents/resources/style_mapping_rules.json`
3. `data/raw/osm_ucsd.json`
4. `src/types/world.ts`, `src/world/buildings.ts`, `src/world/campusData.ts`, `scripts/generate_osm_world.mjs`

## Requirements

### 1. Add `east_campus` District & Fix District Assignment
- Add `'east_campus'` to `DistrictId` in `src/types/world.ts` and add `east_campus: 'EAST CAMPUS'` to `DISTRICT_SHORT_LABELS` in `src/ui/campusMapModal.ts`.
- Add the `east_campus` `DistrictZone` entry to `DISTRICTS` in `src/world/campusData.ts` (e.g., `id: 'east_campus'`, `name: 'East Campus & Medical Center'`, `center: { lat: 32.878, lon: -117.226 }`, `radiusMeters: 520`, `accentHex: '#1e5c78'`).
- In `scripts/generate_osm_world.mjs` `assignDistrict()`:
  - Route East Campus (east of I-5, e.g. `worldPt.x > 580` or `coord.lon > -117.2305`) to `'east_campus'` instead of letting `warren` absorb Jacobs Medical Center, Thornton Hospital, Campus Point, and Mesa Housing.
  - Route SIO buildings (`coord.lon < -117.247` or matching SIO marine keywords excluding East Campus hospitals/parking garages) to `'sio'`.
  - Ensure buildings in Pepper Canyon (e.g. `Pepper Canyon Hall`, `osm_pepper_canyon_hall_2076105`) map to `'pepper_canyon'` rather than `'warren'`.

### 2. Fix Curated-vs-OSM Deduplication, Missing Major Buildings & Curated Alignment
- **Keep every existing curated `id` in `BUILDINGS`** (`geisel`, `price_center_west`, `jacobs_hall`, `peterson_hall`, `sixth_tapestry`, `erc_great_hall`, `rimac_arena`, `scripps_pier`, `mandeville_center`, `atkinson_hall`, `gilman_parking`, `pepper_canyon_hall`, `rady_otterson`, `canyonview_aquatics`, etc.) intact so missions and fast-travel work.
- **Align non-landmark curated buildings to OSM**: For curated entries in `src/world/campusData.ts` that do NOT have `landmarkKind` (e.g. `mandeville_center`, `atkinson_hall`, `gilman_parking`, `pepper_canyon_hall`, `rady_otterson`, `erc_great_hall`, `erc_earth_hall`, `sme_building`, `canyonview_aquatics`, `sixth_catalyst`, `sixth_kaleidoscope`, `sixth_mosaic`, `sixth_tapestry`, `center_hall`, `urey_hall`, `hopkins_parking`, `cog_sci_building`, `peterson_hall`, `tenaya_hall`, `tioga_hall`, `solis_hall`, `cse_ebu3b`, `warren_hall`, `marshall_res_1`, `oceanview_terrace`, `applied_physics_math`, `seventh_tower`, `eighth_theatre_tower`, `pepper_canyon_west_tower`, `sio_hubbs_hall`, `price_center_east`), align their `coord` (within a few meters of the true OSM centroid) and attach their matching OSM `footprint` & `osmId` where a direct 1:1 OSM counterpart exists—or match them reliably in `isCuratedDuplicate()` across the entire campus (`curatedNameDedupeRadiusMeters: 650` from `build_config.json`, plus curated alias matching such as `rady` <-> `otterson hall`, `sme` <-> `structural and materials engineering`, `erc great hall` <-> `great hall`, `canyonview` <-> `canyonview aquatics`) so **0** curated buildings are double-spawned in `src/world/osmBuildings.ts`!
- **Never swallow distinct named OSM buildings by proximity alone**: In `isCuratedDuplicate()` (`scripts/generate_osm_world.mjs`), when `ob.name` is present and `requireNameMatchForNamedProximityDedupe` is true:
  - Do NOT drop a distinct named OSM building solely because its centroid is within `24m` of a curated centroid or `1m` of a non-landmark curated OBB if its normalized name does not share significant tokens with that curated building (unless it physically overlaps a `landmarkKind` building's footprint interior).
  - Recover all ~17 previously swallowed named buildings (`Scholars Parking Structure` 19,506 m², `Tuolumne Apartments` 2,123 m², `Stewart Commons` 1,608 m², `Argo Hall` 1,480 m², `Oceanview Terrace Lounge` 1,333 m², `Gildred Latin American Studies` 927 m², `International Center West`, `Triton Alumni and Welcome Center`, `North America Hall`, `Warren Administrative Module`, `Knowledge`, `Liberation`, `Unity`, `Truth`, `965 University Center`, etc.).

### 3. Building Budget, Core Campus Priority, Style & Height Sanity
- Read `maxBuildings` (`750`), `campusCoreBounds`, `prioritizeCoreCampus`, `maxOffCampusUnnamedBuildings` (`60`), and `maxUnleveledOsmHeightMeters` (`36`) from `map-agents/resources/build_config.json`.
- Prioritize buildings inside `campusCoreBounds` (Main Campus, SIO, East Campus) over off-campus UTC/La Jolla Village commercial/apartments so all 29 missing SIO buildings (`>= 90 m²`) and all core campus buildings are included within the `750` budget, while capping unnamed off-campus residential blocks.
- Apply `style_mapping_rules.json` `keywordOverrides` (in exact array order: hospital -> parking -> SIO coastal -> hotel -> retail/commercial/dining -> temple/church -> theater/arts -> athletic -> lab/science -> residential), falling back to `buildingTypeOverrides` (e.g. `commercial`, `retail`, `dormitory`, `apartments`, `residential`, `hotel`) and finally `districtRules[district].defaultStyle`.
- **Sanity-clamp anomalous OSM heights**: When `ob.levels` is null/missing and `ob.heightMeters > maxUnleveledOsmHeightMeters` (`36m`)—such as `Wells Fargo Hall` (`relation/15054707`, `areaSqM = 685`, `heightMeters = 109`)—discard the anomalous `heightMeters` and fall back to `kwStories` or `defaultStoriesByType` (`* defaultStoryHeightMeters`).

### 4. Fix Polygon/OBB Center Alignment & Door Portal Placement (`scripts/generate_osm_world.mjs` & `src/world/buildings.ts`) — CRITICAL
- **Polygon Collider Bounds (`src/world/buildings.ts`)**:
  - In `buildPolygonColliders(spec, wp, baseY, relPts)`, NEVER assume `localPoly` is centered at `(0, 0)` spanning `[-spec.width/2, spec.width/2] x [-spec.depth/2, spec.depth/2]`! Because `spec.coord` is a polygon vertex centroid, asymmetric L/U/irregular footprints extend past `+-width/2` on one side and leave `DoorPortalSpec` trapped inside the OBB collider (46 portals & 301 buildings affected in Iter 1).
  - Instead, transform `relPts` into the OBB-local frame (`rotY`) and compute actual `minLx`, `maxLx`, `minLz`, `maxLz` across `localPoly`:
    - Single-OBB fast path (`fillRatio >= 0.76 || relPts.length <= 5`): set `localCx = (minLx + maxLx) * 0.5`, `localCz = (minLz + maxLz) * 0.5`, `halfW = (maxLx - minLx) * 0.5`, `halfD = (maxLz - minLz) * 0.5`, and rotate `(localCx, localCz)` back into world `(cx, cz)`.
    - Concave strip-grid path: set `startX = minLx`, `startZ = minLz`, `cellW = (maxLx - minLx) / cols`, `cellD = (maxLz - minLz) / rows`.
- Also in `scripts/generate_osm_world.mjs`:
  - Consider using area-weighted centroid (verified inside polygon, or OBB center when inside) for `spec.coord`, and in `computePortalLocalOffset()` test candidate facade rays (`+Z`, `-Z`, `+X`, `-X`), verifying the portal point has `>= 1.4m` clearance outside the polygon and choosing the facade whose ground elevation `sampleElevation` is closest to `baseY` (or avoiding extreme cliffs) so portals stay reachable and aligned with awnings.

### 5. Fix Downhill Plinth Colliders & Entry Canopy Elevation (`src/world/buildings.ts`) — HIGH
- **Full-depth plinth colliders**: In BOTH `buildPolygonColliders()` (every collider path) and `buildStandardBuilding()` collider, compute `minCornerY` across footprint/corner points and extend the collider bottom down to `plinthBottomLocalY` (`Math.min(-3.5, minCornerY - baseY - 1.5)` for polygon buildings, `Math.min(-3.15, minCornerY - baseY - 1.5)` for standard buildings):
  - `boxBottomWorld = baseY + plinthBottomLocalY`
  - `boxTopWorld = baseY + h`
  - `cy = (boxBottomWorld + boxTopWorld) * 0.5`
  - `halfH = (boxTopWorld - boxBottomWorld) * 0.5`
  - This ensures players cannot walk into exposed downhill foundation walls on steep slopes (fixing all 44 steep-slope collider gaps).
- **Terrain-aligned entry canopies**: In `buildPolygonBuilding()` and `buildStandardBuilding()`, compute each portal's world `(wx, wz)`, sample `portalGroundY = sampleElevation(wx, wz)` (or `OCEAN_Y + 7.0` for `scripps_pier`), and set canopy `y = THREE.MathUtils.clamp((portalGroundY - baseY + p.localOffset[1]) + 3.4, 2.4, h - 0.25)` instead of hardcoded `3.6` / `3.8`.

### 6. Material/Geometry Caching & Instanced Portal Beacons (`src/world/buildings.ts`)
- Cache/share `MeshStandardMaterial`s in `BuildingMaterialCache`; in `getSharedWallMaterial()`, `getSharedWindowMaterial()`, and `getSharedPathMaterial()`, when `rx === 1 && ry === 1`, reuse the base texture directly instead of calling `cloneTex(tex, 1, 1)`.
- In `getSharedWallMaterial()`, when `district === 'sixth' && style === 'residential_tower'`, preserve/tint with `primaryColor` (e.g. `color: primaryColor` or blended warm tint) instead of ignoring `primaryColor`.
- Share a single unit `BoxGeometry(1, 1, 1)` (scaled per mesh) for penthouses and entry canopies instead of allocating per-building geometries.
- When `buildings.enableInstancedPortalBeacons` is true, render portal beacon rings and spinning diamonds in `buildPortalBeacons()` using `THREE.InstancedMesh` (e.g. cyan/gold ring + diamond `InstancedMesh`es updated via `setMatrixAt`) instead of ~782 individual `THREE.Mesh` objects.
- Also keep `OCEAN_Y + 7.0` for `scripps_pier` base & portal height.

Verify `node scripts/generate_osm_world.mjs` and `npm run typecheck` pass cleanly.

## Source-backed exterior batches

Read `map-agents/resources/building_pilot.md` before revising building geometry. Keep stable game IDs and review campus facility candidates against the footprint layer. Campus ground outlines, elevated volumes, and interior connections describe different parts of the same facility. Model each independently when the sources distinguish them. In particular, keep the Price Center West plaza open and preserve the separate Catalyst tower above its podium.

Collect exterior photos before authoring façade textures. Record the photo source and the specific period, elevation, or feature it supports. Use a repeatable base-color material and separate glass geometry where the photo shows curtain walls. Keep dimensions inferred from imagery separate from surveyed or published measurements. Run `node scripts/evaluate_map.mjs` after each batch.

For landmark exteriors, submit a feature list tied to dated ground-level photographs before implementation. Model distinctive volumes, level changes, glazing, and circulation as geometry before applying textures. Provide a fixed approach camera and an oblique camera using the game renderer. Use the Price Center West review views as the implementation example. Submit both captures for review alongside the evaluator report.
