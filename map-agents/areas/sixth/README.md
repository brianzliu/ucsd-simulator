# Sixth College area

Area lint: `node scripts/world_lint.mjs --area sixth` (bounds `[-565, 16, -274, 179]`).

## Lint waivers

These findings remain on purpose. Each one names its source and the reason it is not fixed.

| Finding | Source | Reason |
| --- | --- | --- |
| blank-wall (12) | `building:tenaya_hall`, `building:applied_physics_math` | These are Muir College buildings that fall inside the south edge of the Sixth lint bounds, not Sixth buildings. Their window bands are texture-mapped on unnamed materials, so the checker's glass/window label test cannot see them. Fix them when Muir is surveyed. |
| overlapping-surfaces (6) | `osmPaths#osm_muir_lane_5980397` vs `northCampusGroundSurvey.json#site_sixth_mosaic_west_landing` | The OSM Muir Lane centreline and width carry the road edge up to the Mosaic north facade, so the road covers part of the surveyed landing plaza. Road sits at 0.075 m and the plaza at 0.055 m, 2 cm apart. That is visually stable but under the 2.4 cm audit threshold. The road edge needs re-tracing from the aerial before it can be trimmed. |
| overlapping-surfaces (about 78) | north-corridor `osm_footway_*` T-joins, step ends, a few road/road samples | These are 1-2 sample wedges where an oblique walk meets another at a joint the cut-at-host logic in `buildCampusPaths` (`cutCorridorJoins`, `corridorEdgeClip`) cannot square off without leaving a gap. Each covers well under 1 m². |

## Removed mapped stairs

`SIXTH_UNMODELLED_UPPER_STAIRS` in `src/world/campusData.ts` drops five OSM step ways (`987878128`, `987878130`, `1164023397`, `1164023346`, `1164023348`). Each is mapped with 14-28 risers, but the 1 m DEM changes by under 0.3 m along it. The flights sit against the Jeannie and academic walls and climb to upper decks that are not modelled. Restore them when those levels exist.

## Inferred placements

- The Social Sciences (SSPEB) lobby entry in `src/world/buildingMeshes/northCampusSurvey.ts` is at `[-303.15, 29.82]`, on the angled north face of academic podium 2 under the tower overhang. No OSM entrance node or lobby photo fixes this point. It is placed where the podium meets the Ridge Walk, and the area lint reports no blocked entrance for its portal.
- Tower end caps (the short edges of each tower in `src/world/buildingSpecs/*.json`) are marked `photo-fitted` from `sixth_at_ucsd_2.jpg`, with `web/commons_sixth_kaleidoscope.png` as a second reference. Both photos show the same end-cap profile on the Sixth towers: terracotta panels around a central glazed strip, slab bands, and white long faces with grey punched-window bays. The photos do not fix which tower each one shows, so the long faces stay `inferred`.
