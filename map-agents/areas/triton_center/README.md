# Triton Center trace (Blender survey-mesh rebuild)

Status tags: **surveyed** (survey/LiDAR DEM / OSM, measured), **photo-fitted** (position or size read from a photograph), **unverified** (no source, best guess).
Generated data: `src/world/tritonCenterSurvey.json`. Plot of rings, doors, paving, beds and cleared trees: `trace/triton_center_trace.png`.

## Pipeline
- Meshes: `scripts/model_triton_blender.py` -> `scripts/build_triton_center.mjs build|publish|review` -> `public/building-meshes/index.json` (six assets, ids below).
- Runtime: `src/world/buildingMeshes/tritonCenterSurvey.ts` (volumes, doors, portals), `src/world/tritonCenterLandscape.ts` (plaza, terrace, planting, furniture), hooked in `worldBuilder.ts`, `campusData.ts` (path trim) and `foliage.ts` (stale trunk removal). The old `triton_center_a/_b/_d` and `TRITON_CENTER_REPLACEMENTS` recipes are gone; each building exists once.

## Buildings (all `pepper_canyon`, grade = entrance floor, survey heights measured above finished floor)
| Id | Volumes | Source |
| --- | --- | --- |
| `osm_student_success_building_1423937815` (A, Admin Services) | two 6.1 m wings (outline 1), 4-floor glass block on pilotis from 6.1 m to 18.29 m (obj 7-9, ring of the 60 ft tier) | rings and heights surveyed; 29 round pilotis, passage columns photo-fitted |
| `osm_student_health_and_well_being_buildi_1423937814` (B) | 17.07 m frame (obj 3) | surveyed; frame, braces, LED screens, stairs, lettering photo-fitted |
| `osm_triton_alumni_and_welcome_center_1423937817` (C) | 18.29 m cylinder (obj 2), 6 floors; south entrance notch in the ring respected | surveyed; veil, blade wall, trident graphic photo-fitted, external stair unverified as built |
| `osm_the_strauss_1423937816` (D) | Strauss cube 17.07 m, Celebration Hall 8.53 m, slate block 12.8 m | rings surveyed (Hall ring hand-cut from obj 4); cladding photo-fitted |
| `osm_triton_parking_structure_1423937818` | 17.07 m, 5 decks, stair tower at the west door | ring surveyed; louvers and level labels photo-fitted |
| `osm_bldg_1423937819` (solar canopy) | roof at 9.2 to 10.9 m, 33 cream steel columns as small ground volumes | OSM outline surveyed; height photo-fitted, unverified vs LiDAR |

Grade (`gradeY`): A -1.31, B -0.91, C -1.05, Strauss 0.65 (DEM -0.25 plus 0.9 m lift to the Hall floor), parking -1.25, canopy -0.19. The DEM still shows the construction pit under D and the parking (-4 to -6 m), so grades are fixed at door/plaza level rather than read from the pit floor. Doors: A west/east lobby, B lobby, C plaza door, Strauss lobby and Celebration Hall, garage stair (all photo-fitted; two marker standoffs set by another session to clear colliders). Beacons of the two Strauss doors ride the terrace landing (`localOffset` y from the traced `groundY`).

## Surroundings (`surroundings` in the JSON)
- Paving: herringbone pavers (photo-fitted material and extent, `today-Carlos-Malamud-Plaza-2000.jpg`), 1 m cells clipped against survey rings, OSM walks and the terrace (87 merged rectangles). Joins the OSM north diagonal and the Gilman sidewalk. Procedural shader, no bitmaps.
- Hall terrace: three stone tiers (0.15 m risers, 1.6 m treads, landing to the wall) with walkable colliders; stainless handrails; CARLOS MALAMUD PLAZA stone block (photo-fitted). Tier heights unverified: the DEM is flat at about -0.3 m there and the Hall floor is 0.65 m; tiers are capped so the portal approach audit (start 4 m out at DEM + 0.5 m) still passes.
- Beds: six oval beds with kerbs, grasses, succulents and agave, plus boulders (photo-fitted, `today-plaza_large_crop.jpg`; positions along the B frontage and A north face).
- Furniture: long stone benches (photo-fitted); bike racks at doors, pole lights, trash trios (unverified positions); Rojo Negro totems in the A passage (photo-fitted look, position unverified).
- Trees: five stale inventory points in the plaza, terrace and garage footprint removed (foliage.ts reads `clearTrees`); the preserved New Zealand Christmas tree pair at (169, 330/334) kept; four street trees (Brisbane Box, Chinese Elm from the campus inventory) added, unverified.
- Paths: `rupertus_lane` (a stale 11 m road drawn straight through B, the plaza, the Hall and the garage) now ends at x = 86 (`conformTritonPaths`). No new `PathSpec` was needed.
- Terrain: no `terrainSculpt.json` feature added. The DEM at the plaza is within about +/-0.4 m and every walk, stair and approach passes the audits without grading.

## Photo sources
All saved in `refs/`.
- tritoncenter.ucsd.edu images (`https://tritoncenter.ucsd.edu/_images/<path>`): `homepage/hero.jpg`, `buildings-and-spaces/{admin-services-building,alumni-welcome-center,carlos-malamud-plaza,health-wellness-building,jacobs-celebration-hall,strauss-family-gallery}.jpg`, `homepage/news/{gateway,health-building}.jpg`; saved as `tc-*`.
- today.ucsd.edu news images (`https://today.ucsd.edu/news_uploads/<name>`): `TAWC_large_crop.jpg`, `Triton-Health-and-Wellness-Building-Exterior-small_crop.jpg`, `Triton_Administrative_Services_Building_Hero_crop.jpg`, `plaza_large_crop.jpg`, `705px231206TeachingLearningCommonsDSC_5848ErikJepsenUCSanDiego180.jpg`, `cac2Triton-Center-Camp-Matthews-aerial-53587946158_0201b5316d_o-copy.jpg`, `cac3Triton-Alumni-and-Welcome-Center-rendering-53586746620_fefbbea4b5_o-copy.jpg`, `cac4-triton-center-rendering.jpg`, `TritonCenter_Teaser1200_Credit_LMN_Architects-min.jpg`, `rojonegro_sculpture.png`, `Carlos-Malamud-Plaza-2000.jpg` and `Strauss-corner-2000.jpg` (same directory), `terrace-705.jpg`, `Triton-Alumni-Welcome-Center1.jpg`, `caclead54414132581_c1b779129a_6k.jpg`; teaser images `https://today.ucsd.edu/teaser_uploads/{Gateway_hero_crop.jpg,TodayHero_strauss_1.png}`. Saved as `today-*`.
- Story pages read for descriptions and dates: `https://today.ucsd.edu/story/{a-celebration-with-heart,new-campus-gateway-nears-completion,four-ways-to-connect-with-art-at-triton-center,triton-center,triton-health-and-well-being-building-to-open-in-2026,striking-alumni-tower-planned-for-uc-san-diego-center}`; building pages `https://tritoncenter.ucsd.edu/{student-success-building,alumni-welcome-center,buildings-and-spaces/*}/index.html`; FAQ (175 garage spaces) `https://plandesignbuild.ucsd.edu/_files/projects/TritonCenter-FAQ.pdf`.
- Data: `data/raw/ucsd_building_extrusions_triton.geojson` (campus survey tiered roofs, feet), `public/data/ucsd_dem_1m.bin.gz` (USGS 3DEP 1 m), `data/raw/osm_ucsd.json` (names and walks), `public/data/ucsd_trees.json`.

## Review (renders in `map-agents/building-runs/survey-mesh/triton_center/*-review.png`)
Fourteen neutral-daylight views (aerial NW/SE/top, plaza from A and C, east terraces, west to B, Gilman to A, passage, C south, Strauss north and NE corner, parking west, Hall door). Iterations: envelope fixes (canopy ring order and ground columns, C entrance notch, roof plant and penthouse heights), black glazing fixed by sky env-map on Triton glass in `runtime.ts`, paver hue and bike wheels tuned, terrace lowered after the portal audit, three camera positions moved out of columns and walls.

## Unresolved
- Strauss and A wing facades read very dark (dark glass and black panels under overhangs); the photos show lighter reflective slate and panels.
- Interiors are `coming_soon`; exact door locations of the Strauss lobby face are unverified.
- Terrace tier heights and street-tree positions are unverified; no lawns built (none visible in the photos); canopy height not checked against LiDAR.
- Chrome capture is occasionally flaky on the first attempt of a view; rerun it.
