# Muir College and Mandeville references

The photographs stay in the git-ignored `map-agents/building-runs/muir/refs/`. This file records where each came from, what it shows and what it was used for.

## Photographs and documents

| Source | Shows | Used for |
| --- | --- | --- |
| https://plandesignbuild.ucsd.edu/_files/plans/MuirHistResInv.pdf | 2008 historic resources inventory: exterior photographs of every original Muir building and quad, plus 1969 to 1971 construction aerials | Main reference for AP&M, Biology, Humanities & Social Sciences, McGill, Mandler, Tioga, Tenaya, Tuolumne, Stewart Commons, the arcades and the three quads |
| https://designboom.com/?p=1088633 | Recent architectural photographs of AP&M, the Humanities tower, McGill, the waffle arcades | Window and waffle-slab proportions, concrete colour |
| https://davidi16.blogspot.com/2015/04/a-quincy-jones-designs-college-campus.html | Mandeville Center south court and Erickson Hall | Floating bar with slot windows, rust timber boxes, roof monitors, sunken courts |
| https://mandeville.ucsd.edu/pictures/index.html | Mandeville Auditorium entrance | Cantilevered band, recessed entrance, lettering, benches |
| https://mandevilleartgallery.ucsd.edu/about/renovations.html | Renovated art gallery | Mesh frame and concrete entrance box |
| https://www.kpbs.org/news/local/2023/03/01/after-a-rocky-decade-uc-san-diegos-art-gallery-is-back | Gallery and west timber box from the south-west | Frame, lettering, concrete transfer floor |
| https://sdarchitecture.org/?p=11799 | Gallery front | Door and frame bays |
| https://muir.ucsd.edu/about/muircampus.html | Current photographs of McGill, Tenaya, Tioga, Tamarack, Ledden Auditorium, Stewart Commons | Present-day condition and signs |
| https://www.sosbrutalism.org/cms/16817278 | Main Gym front, AP&M from the south-east, oblique aerial of the college | Gym fins and folded eaves, roof layout |
| https://recreation.ucsd.edu/facilities/main-gym/ | Main Gym from above | Direction and number of roof folds |
| https://recreation.ucsd.edu/facilities/natatorium/ | Inside of the Natatorium looking north-west; six lanes of 7 ft by 25 yd, spa and patio to the south | Posts, glazing bars, timber beams, skylight ridges, lane ropes |
| https://www.delawie.com/portfolio/muir-tamarack-apartments-university-of-california-san-diego/ | Tamarack Apartments | Window strips, stair tower, bridges |
| https://sundt.com/projects/university-of-california-san-diego-tamarack-apartments | Tamarack Apartments | Side elevations |

## Survey data

| Source | Used for |
| --- | --- |
| USGS 3DEP lidar, 2014 `CA_SanDiegoQL2_2014` (public `usgs-lidar-public` bucket) | Roof levels, towers, penthouses, courts, decks and parapets |
| 1 m DEM (`public/data/ucsd_dem_1m.bin.gz`) | Ground levels |
| USGS NAIP orthoimagery | Roof colour, monitors, paving, furniture positions |

## Photographs and records added in December 2026

| Source | Used for |
| --- | --- |
| https://www.heritagearchitecture.com (Tuolumne Apartments renovation) | Tuolumne dark steel balcony rails, board marks, window bands |
| https://muir.ucsd.edu and Wikimedia Commons (Tioga, Tenaya, Tamarack, Main Gym, McGill) | Overhanging corner rooms, roof guard posts, Tamarack canopy, terrace and sign, gymnasium front |
| UC San Diego historic resources inventory for Muir College (PDF, 2020s) | Dates, materials and plans of Tuolumne, Tioga, Tenaya, Mandler, McGill and Biology |
| Esri World Imagery export | White roofs of the housing, plant and skylight positions |

## Inferred

- Entrances of Tioga, Tenaya and the Tuolumne houses: position, canopy and planters.
- Roof plant: position from the aerial, shape estimated.
- McGill: stair doors at the foot of the end towers, pour strips and downpipes.
- Rec Gym (in the Revelle area): everything but plan and heights. No outside photograph was found; the column bays follow an indoor one.

- Mandeville: north and service-court elevations, plaza-level rooms under the upper floors, print lab walls, and the stair into the north court.
- Mandeville Auditorium: east, south and west elevations continue the photographed north side.
- AP&M: north side of the bar and north wing, from distant photographs and the south side.
- Biology: west ground-floor service door. Humanities: tower base door and auditorium south doors.
- Tioga, Tenaya and Tamarack: sides away from the quads repeat the photographed strips.
- Tuolumne: window and balcony order on individual houses. The two street flights, the galleries and the openings of the stair tower are in the renovation photographs, and the USGS lidar (`CA_SanDiegoQL2_2014`) gives the tower and the raised court. The course of the stair inside the tower, the lift and the doors on the galleries are estimated.
- Stewart Commons: north and east walls, annex elevations, terrace canopy shape.
- Main Gym: north, south and west walls, including the columns on the end walls.
- Natatorium: the east wall is taken as solid, the south wall repeats the glass of the west and north walls, and the doors stay closed.
- Quads: exact table, bench and mulch-bed positions where trees hide them from above. The Middle Quad paving module is estimated.

## West field and courts

| Source | Shows | Used for |
| --- | --- | --- |
| OpenStreetMap pitches 1353960180 to 1353960190, 331459772 and 38089681 | Outline and sport of each court | Positions in `src/world/sportsCourts.ts` |
| USGS NAIP at 0.5 m | Red and green tennis courts, blue basketball courts, sand courts, turf field, floodlight shadows | Colours, slab extents and markings |
| 1 m USGS DEM | Level court and field platforms | Heights |

Inferred: fence, net, hoop, goal and floodlight sizes, the floodlights on the west side, and the gate positions.

## Sun God Lawn, Mandeville garden and the grove to Library Walk

Modelled as it stood on 17 April 2026, the date of the newest clear aerial.

| Source | Shows | Used for |
| --- | --- | --- |
| Campus GIS basemap, ground polygons | Walks, roads, lawns, beds and car parks | Outlines in `src/world/sunGod/site.json` |
| Esri World Imagery at 0.1 m, 17 April 2026 | Drop-off loop, new walk and bike path, crossings, tree canopy | Parts the basemap leaves blank, paint, tables, plant beds |
| Public photographs of Sun God | Shape, colours, arch and boulders | `sunGod/statue.ts` |
| Public photographs and the plan of Two Running Violet V Forms | V plan, poles and mesh | `sunGod/violet.ts` |
| 1 m USGS DEM and lidar | Ground, roof monitors of Mandeville's lower studios | Heights |

Inferred: single tree positions in the grove (the canopy is measured), plants in the beds, bollards, furniture heights, the cafe hut, the trellis details, the heights of the two mesh bands of the violet fences, and the glazing on the sides of the studio monitors.
