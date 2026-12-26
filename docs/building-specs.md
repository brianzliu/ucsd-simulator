# Build a surveyed exterior from a spec

Catalyst, Kaleidoscope, Mosaic and Tapestry use the JSON files in [buildingSpecs](../src/world/buildingSpecs). The survey supplies footprint rings, height tiers and entrance locations. The 1 m DEM supplies local ground samples. Edit facade and entrance controls in the building spec.

- A volume sets a facade profile, evidence level and roof parapet. Use its `edges` object to override individual edges by their zero-based index in the resolved survey ring. The build report lists the endpoints and the source ID for each edge. Profiles include residential bays, podium, storefront, curtain wall and solid wall.
- Set `reference` to an entry in the spec's `references` list when an edge is photo-fitted. The Sixth references are in [the area reference folder](../map-agents/areas/sixth/refs). The pilot uses inferred profiles for faces where the photos do not establish enough detail.
- Declare how the lower wall meets the ground wherever a tower extends beyond its podium. `extend-to-grade` builds a facade and matching colliders under the exposed edge, with `porchRadius` preserving clearance around surveyed entrances. `covered` retains an open overhang.
- Each door references an existing campus portal and surveyed opening. A landing is emitted when sampled grades fit the door threshold. If the build reports `landing-grade`, inspect the approach and retain the existing walkable paving or fit the grade before adding a landing.

```sh
npm run building-mesh -- build --building sixth_tapestry --out /tmp/tapestry-draft
npm run building-mesh -- validate --building sixth_tapestry --out /tmp/tapestry-draft
npm run building-mesh -- review --building sixth_tapestry --out /tmp/tapestry-draft
npm run building-mesh -- publish --building sixth_tapestry --out /tmp/tapestry-draft
```

Set `BLENDER_BIN` if Blender is outside its usual location. The compiler writes the regular runtime GLB and collider manifest, plus a `facadeReview` table and `findings` in `report.json`. Review the draft at street and aerial viewpoints before publishing. Run the [live world audit](world-inspection.md) after publishing and pick any suspect facade to find the edge or volume that generated it.

## Facade parts

Volumes and edges can add parts from a shared library ([facade_parts.mjs](../scripts/facade_parts.mjs)). The parts use the same material palette as the profiles. Their colliders come from the same boxes as their geometry.

| `part` | What it builds | Collision | Main fields |
| --- | --- | --- | --- |
| `slab-edge` | Projecting floor bands, also down the tower faces that extend to grade | none | `everyFloors`, `depth`, `thickness` |
| `fin` | Vertical aluminum fins from the floor base to the roof | blocks where a fin comes within 2.4 m of the ground | `spacing`, `depth`, `width` |
| `arcade` | Round columns and a beam under an elevated volume | columns block | `span: "overhang"` (open overhang runs only) or `height`, `spacing`, `radius`, `inset`, `clearance` |
| `canopy` | Slab, fascia and two tie rods. `at: "door"` replaces the built-in lobby canopy | none | `depth`, `thickness`, `height` or `at: "door"` |
| `guard-rail` | Rail, posts and pickets or a glass panel on a roof or at a set level | blocks | `at` (`"roof"` or a height), `style` (`picket`, `glass`), `height`, `inset` |

Put parts in a volume's `parts` list, optionally limited with `edges: [indices]`, or in an edge override's `parts` list. Every part also accepts `range: [start, end]` as fractions of the edge, `material` (`concrete`, `panel`, `shadow`, `glass`, `aluminum`, `seam`, `rail`), `evidence`, `reference` and `note`. Guard rails skip lengths under a taller volume and lengths that continue onto a neighbouring roof at the same level. Arcade columns stay `clearance` metres from surveyed entries and portals. The report's `facadeReview` lists the parts on each edge, and each part is a separate pickable mesh (`<volume>_part_<k>`).

On the Sixth buildings, every podium has a door canopy and glass rails on its roof, and every tower has floor bands every third storey and central fins on its end caps, plus a picket rail on its roof. All of these are `inferred`: the photos show the elements, but not on a building or edge we can identify, so the placement is ours. No arcade is used, since the Sixth towers extend to grade (`extend-to-grade`) and leave no open overhang. Photos such as `web/ntplln_3.jpg` show a tower raised on columns. If a tower is confirmed as open underneath, change its `overhang.treatment` to `covered` and add an `arcade` part with `span: "overhang"`.

## Footprint and height checks

`build` and `validate` compare each spec building with the campus survey and LiDAR data ([survey_data_checks.mjs](../scripts/survey_data_checks.mjs)). The results go into `report.json` as `dataChecks` plus any `findings`. `validate --strict` exits non-zero when a `footprint-mismatch` or `height-mismatch` finding remains.

- **Footprint.** The ground-level volumes, as a union, are compared with the matching facility outline in `data/raw/ucsd_footprints.geojson`. Both use the projection in `src/world/projection.ts`. A finding is reported when IoU falls below 0.95 or when any outline vertex lies more than 1.0 m from the other outline. Elevated volumes (towers) have no ground outline, so they are compared with their own extrusion polygon at the same 0.95 IoU.
- **Height.** Each volume's roof is measured from the building's base grade and compared with `data/raw/lidar_building_heights.json`. The towers have no OSM way, so for them the check falls back to the NTPLLN extrusion layer that file was built from. The base grade is the median 1 m DEM elevation sampled 2 m outside the facility outline. The DEM is bare earth and interpolated under roofs, so samples are taken outside it. A finding is reported when the roof is more than 1.0 m off.

The thresholds come from measuring the four Sixth buildings:

| Building | Footprint IoU | Largest offset | Roof vs LiDAR before the fix | After |
| --- | --- | --- | --- | --- |
| Catalyst | 0.999 | 0.28 m | +0.07 m | 0.00 m |
| Kaleidoscope | 0.999 | 0.27 m | +0.40 m | 0.00 m |
| Mosaic | 1.000 | 0.31 m | +2.43 m | 0.00 m |
| Tapestry | 0.999 | 0.30 m | +1.26 m | 0.00 m |

The surveyed rings follow the survey to about 0.3 m. A 1.0 m offset limit leaves three times that margin and matches the 1 m DEM grid. An IoU of 0.95 still allows about 1 m of drift along one side of a 40 m building. The survey heights are recorded in whole feet (0.3 m), and the DEM is good to about 0.2 m, so a roof more than 1.0 m off is a genuine error.

Mosaic and Tapestry failed. The survey measured every roof from the DEM sample at the site origin, which lies under the roof on sloping ground. All four specs now set `"heightBase": "facility-grade"`, which moves every roof and elevated floor base by the difference between that sample and the measured base grade. The default `"survey-datum"` keeps the old behaviour.

If the data itself is wrong for a building, record a waiver in its spec instead of loosening a threshold:

```json
"dataWaivers": {
  "footprint": { "reason": "Survey outline predates the 2024 lobby addition; checked against the 2025 aerial." },
  "heights": { "sixth_mosaic_tower_1": { "reason": "Extrusion height includes the rooftop stair penthouse." } }
}
```

A waived check still appears in `dataChecks` with a `waived` note. None of the Sixth specs needs a waiver.
