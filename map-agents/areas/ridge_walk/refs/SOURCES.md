# Ridge Walk scooter lanes: sources

The photographs and plans are reference only and are not in the repository.

| Source | Used for |
| --- | --- |
| UC San Diego campus GIS basemap, "Bike Path" and "Sidewalk" outlines | Middle and width of each lane, and the middle of Ridge Walk beside it |
| Esri World Imagery, 2026 | Crossings, white bars, lane ends and the green crossing of Muir Lane, traced by hand |
| [OJB, Ridge Walk conceptual study](https://ojb-studios.com/work/uc-san-diego-ridge-walk-conceptual-study/) and [The Dirt, 25 May 2022](https://dirt.asla.org/2022/05/25/university-of-california-san-diego-densifies-to-protect-its-landscape/) | How walk, planted strip and lane sit side by side |
| [San Diego Architectural Foundation, Ridge Walk](https://sdarchitecture.org/project/ucsd-ridge-walk-landscape-improvements/) | Paving and planting |
| Esri World Imagery, tile level 20 (the newest pictures) and level 21 (older, sharper) | Every green field, block, white line, bicycle symbol, crosswalk and speed table of the lanes on Scholars Drive North, Scholars Drive South and Voigt Drive |

Level 21 still shows Ridge Walk at Marshall before it was rebuilt, and Sixth College as a building site. Level 20 shows the finished lane there, with its bars, arrows and crossings, so the lane is real.

Rebuild the plan with `trace/build_lanes.py`, which reads the basemap that `scripts/fetch_land_cover_sources.py` saves.

Inferred: the street lanes where trees or shadows hide them, the plants in the strips, the exact shape of the painted symbols, and the ramps at the lane ends.
