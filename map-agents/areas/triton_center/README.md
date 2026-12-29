# Triton Center

The buildings are drawn in code in `src/world/districts/triton/`. Where each feature comes from is in [refs/SOURCES.md](refs/SOURCES.md).

| File | Building | Id |
| --- | --- | --- |
| `admin.ts` | Triton Administrative Services Building, with the trellis on Gilman Drive | `osm_student_success_building_1423937815` |
| `health.ts` | Triton Health and Wellness Building | `osm_student_health_and_well_being_buildi_1423937814` |
| `alumni.ts` | Triton Alumni and Welcome Center | `osm_triton_alumni_and_welcome_center_1423937817` |
| `strauss.ts` | The Strauss and Jacobs Celebration Hall | `osm_the_strauss_1423937816` |
| `canopy.ts` | Solar canopy | `osm_bldg_1423937819` |
| `garage.ts` | Parking structure | `osm_triton_parking_structure_1423937818` |
| `terrace.ts` | Seat steps, ramp, benches and bollards | |

- `src/world/tritonCenterSurvey.json` holds footprints, heights, doors, plaza paving, beds, furniture and trees. `applyTritonCenterSurvey` puts the first three on the building specs. `lift` on a door is its height above the terrain, for doors on a raised platform.
- `src/world/tritonCenterLandscape.ts` draws the herringbone plaza, beds, boulders, furniture and the Rojo Negro totems.
- The terrain data still shows the excavation. The `triton-*` features in `src/world/terrainSculpt.json` fill it. The service alley east of the parking structure is really lower and stays as surveyed.
- The buildings were six Blender meshes until December 2026. Their scripts and files are gone, because a survey mesh hides the authored exterior with the same id.
