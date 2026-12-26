# Marshall College (Ridge Walk North) reference photos and trace notes

Status key: SURVEYED = campus survey footprints + USGS LIDAR heights + 1 m DEM. PHOTO-FITTED = fitted to the photos below. UNVERIFIED = not visible in any reference; generic.

## Source URLs

- HMC Architects portfolio (21 images saved as `hmc_N*.jpg`): https://hmcarchitects.com/portfolio/higher-education/ucsd-ridge-walk-north-living-and-learning-neighborhood/ (images at https://hmcarchitects.com/wp-content/uploads/6001003000_N<id>_hmchigh.jpg; key exteriors N151, N153, N159, N162, N163, N164, N168)
- https://today.ucsd.edu/story/celebrating-our-newest-community-ridge-walk-north-living-and-learning-neighborhood
- https://today.ucsd.edu/story/new-malk-sunset-overlook-at-uc-san-diego-offers-sweeping-pacific-views
- https://today.ucsd.edu/story/marshall_college_unveils_new_sojourner_truth_statue (saved as `ucsdtoday_sojourner_truth.jpg`)
- https://today.ucsd.edu/slideshows/uc-san-diego-celebrates-opening-of-brian-c-malk-hall-and-glass-center
- https://www.sdbj.com/real-estate/ucsd-wrapping-up-ridge-walk-project/
- https://hh-marshall.ucsd.edu/res-life/finaltmcrwnlln.html
- https://marshall.ucsd.edu/res-life/your-home-at-marshall/index.html
- buildsd.pages.dev project page (text only: statue relocated, Voices mural, Something Pacific stays at Communication): https://buildsd.pages.dev/projects/ridge-walk-north-living-learning-neighborhood-lln
- Wikimedia Commons, Category:Thurgood_Marshall_College (saved as `wc_*.jpg`; CC BY 3.0 / CC BY 4.0, see each file page):
  - `File:Marshall_Apartments,_UCSD.jpg` (Upper Apartments: 2-storey flat-roofed pale stucco boxes, punched windows, diagonal stair walls)
  - `File:Peterson_Hall,_UCSD.JPG` (cream stucco, weathered-timber hood over entry, ribbon windows)
  - `File:Cognitive_Science_Building,_UCSD.jpg` (cream stucco, louvre canopies, glass-block panel)
  - `File:UCSD_RWNLLN_ramp.jpg` (accessible ramps with corrugated-panel and tube guard rails)
  - `File:UCSD_RWNLLN,_facing_Goody's_Marketplace.jpg`, `File:UCSD_RWNLLN,_facing_Umoja.jpg`
- Communication Building: `wc_something_pacific.jpg` (https://commons.wikimedia.org/wiki/File:Something_Pacific.jpg; cream textured stucco wall, dark-bronze glazed recess under a flat projecting roof edge, red-brown pavers, fig tree), `comm_something-pacific{1,3,-4}.jpg` and `buildsd_somethingpacific.jpg` (https://communication.ucsd.edu/about/sp-art-installation.html, https://buildsd.org/projects/ridge-walk-north-living-learning-neighborhood-lln; courtyard sculpture, lawn, bollard-style concrete pieces). No straight-on facade shot exists online, so only the stucco colour, dark glazing and roof overhang are photo-fitted.
- OceanView Terrace (facility 344): `archinect_ovt_1..6.jpg` (https://archinect.com/mmartinez5662/project/ocean-view-terrace-at-ucsd, Stenfors Associates Architects, photos Paul Turang; frame 5 is the exterior at dusk), `ucsdtoday_oceanview-2.jpg` (https://ucsdnews.ucsd.edu/feature/a_seat_at_the_table; floor-to-ceiling glass in dark frames). Dining level is a glass wall in charcoal frames between cream stucco piers under a deep flat roof slab with a pale soffit, with clerestory strips on the stucco levels below; X-braces seen inside are not modelled.
- Social Sciences Research Building (facility 151, ex Chemistry Research Building): no exterior photograph is reachable (the UCSD Library digital collections and Calisphere item pages are behind bot challenges, which I did not bypass; the Commons file "Social Sciences Building, UCSD" is the Roosevelt/ERC building, not this one). Stays on the Peterson/Cognitive Science cream stucco ribbon treatment and is UNVERIFIED.
- User-provided oblique aerial ("ref29") and Esri World Imagery overhead (`trace.png`).

## Buildings

| Feature | Status |
| --- | --- |
| Footprints, heights, roof breaks (all 4 buildings) | SURVEYED (`marshallGeometry.json`) |
| Facade palettes: Alianza cream aluminum, Umoja copper/tan, Coalition corten/terracotta, Malk orange-copper fins, Sage silver-teal link | PHOTO-FITTED (HMC N151, N153, N159, N162-N164, N168) |
| Rammed-earth plinth with strata bands | PHOTO-FITTED (N153, N163) |
| Malk recessed glazing with staggered fins | PHOTO-FITTED (N164, UCSD Today Malk slideshow) |
| Eyebrow hoods, stacked window panes, black cassettes | PHOTO-FITTED |
| Glazed amenity entrances | PHOTO-FITTED (N159) |
| Roof equipment (RTUs, fans, vents, skylights, overrun, sand membrane) | PHOTO-FITTED from the oblique aerial; positions seeded, capped at +1.45 m by validation |
| Malk open loggia: round columns, recessed glazed lobby and lift doors under the cantilevered upper floors | PHOTO-FITTED (N168) |
| Coalition rounded rammed-earth drums flanking Goody's, charcoal sign band, rust copper fin veil above it | PHOTO-FITTED (N151, N162, Commons `UCSD RWNLLN, facing Goody's Marketplace`) |

## Surroundings (`src/world/marshallLandscape.ts`)

| Feature | Status |
| --- | --- |
| Lawns, plazas, walks, stair edges, planting beds, groves (`northCampusGroundSurvey.json`, pushed out of building volumes by `trace/fix_survey_clearance.mjs`) | SURVEYED (aerial trace + DEM) |
| Benches, lamps along the four walks and Ridge Walk | PHOTO-FITTED (HMC N151, N162) |
| Door-front bike racks with bikes, bins | PHOTO-FITTED |
| Goody's cafe terrace (6 round tables with chairs) | PHOTO-FITTED (N159); about 17 m from the door because a wide walk occupies the ground |
| Curved timber pergola, sofas, string-light poles | PHOTO-FITTED (N162, N168) |
| Bronze statue at Coalition east stair: Sojourner Truth (Manuelita Brown, 2015), standing mid-stride, bonnet, shawl, long dress, book and bag | PHOTO-FITTED (N151 crop vs UCSD Today unveiling photo; buildsd.pages.dev says the statue was relocated into the neighbourhood) |
| Stair handrails, posts | PHOTO-FITTED; only one flight has treads that qualify |
| Planter walls with timber caps, agave, grass tufts, white flowers | PHOTO-FITTED |
| 26 staked young trees (Torrey Pine, Chinese Elm) from `ucsd_trees.json` species | SURVEYED species, PHOTO-FITTED placement |
| `marshall_res_1` placeholder box | REMOVED (no survey footprint or LIDAR height) |

## Other Marshall buildings (rebuilt from campus survey footprints + LIDAR extrusion heights)

| Building | Footprint / height | Facade |
| --- | --- | --- |
| Justice, Human Rights, Liberation, Knowledge, Movement, Grassroots (Marshall Upper Apartments J, H, L, K, M, G) | SURVEYED (facility 668, 667, 670, 669, 671, 346; 6.1 m, 2 levels) | PHOTO-FITTED (Commons Marshall Apartments) |
| Peterson Hall | SURVEYED (facility 423; LIDAR 4.27 m) | PHOTO-FITTED (Commons Peterson Hall) |
| Cognitive Science Building (`src/world/districts/marshall/cognitiveScience.ts`) | SURVEYED (facility 186 outline, lidar roof levels, department floor plans) | PHOTO-FITTED front, entrance and awnings; lab wing doors, windows and guards, classroom fronts, court layout and tree species UNVERIFIED |
| Communication Building (`src/world/districts/marshall/communication.ts`) | SURVEYED (facility 391 outline, lidar roof levels) | PHOTO-FITTED south corner, entrance and patio; windows on the other sides UNVERIFIED |
| OceanView Terrace | SURVEYED (facility 344; 12.8 m, 3 levels) | PHOTO-FITTED (Archinect/UCSD Today: glazed dining level, stucco piers, deep roof slab) |
| Social Sciences Research Building | SURVEYED (facility 151; 12.8 m, 3 levels) | UNVERIFIED (generic cream stucco ribbon windows) |

Data and generator: `src/world/buildingMeshes/marshallGeometry.json`. Marshall Residence Halls (Revolutionary, Truth, Peace, Narrative, Solidarity, Quest, Unity, Opportunity, Voice) exist in the survey footprints but are not in the simulator's building catalogue; not modelled.

## Surroundings added in the last round

- Goody's cafe tables moved to the plaza apron beside the doors (3 tables, 5 to 11 m from the door; the rest of the apron is occupied by mapped walks).
- Accessible upper walk (terrain-following 2.7 m ramp strips with walkable ramp colliders and tube rails) along the Coalition upper plaza walk, as in Commons `UCSD RWNLLN ramp` (PHOTO-FITTED rails).

## Terrain note (coalition east bank)

`marshall-coalition-east-bank` in `src/world/terrainSculpt.json` plane-fits the bank east of the Coalition east-forecourt stair flights (x -174..-158, z -146..-128; 14.4 m at the stair edge down to 12.0 m, about 8.5 degrees; the 1 m DEM there ripples by 0.1-0.3 m). Splatmap classes there are mixed hardscape/scrub cells on what is a planted bank, so the pale and tan blotches that remain are a land-cover issue (cell ranges reported to the coordinator).

## Stairs (December 2026, as built)

The earlier trace used a 0.3 m aerial and lidar flown before the site was finished. It missed most stairs, put the Goody's stair in the wrong place and left the terraces flat. OpenStreetMap gained these stairs on 21 to 23 December 2026, after the snapshot in `src/world/osmPaths.ts`. The stairs below are measured in the campus survey mesh of fall 2025 (see [SOURCES.md](SOURCES.md) and [trace/site](../trace/site/README.md)).

| Flight | Top x, z | Top y | Bottom y | Risers | Width | Rails | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `goody_descent_1` | -270.4, -140.4 | 20.71 | 19.85 | 6 x 143 mm | 1.8 m | both | osm 1596514087 |
| `goody_descent_2` | -265.2, -141.2 | 19.78 | 18.58 | 8 x 150 mm | 1.7 m | both | osm 1596514089 |
| `goody_descent_3` | -260.6, -139.4 | 18.53 | 17.40 | 8 x 141 mm | 1.5 m | both | osm 1596514091 |
| `goody_descent_4` | -255.3, -138.9 | 17.34 | 16.03 | 9 x 146 mm | 4.3 m | both | osm 1596514093 |
| `goody_terrace_upper` | -273.3, -115.8 | 26.81 | 23.92 | 18 x 161 mm | 2.4 m | both | osm 1596786327 |
| `goody_terrace_lower` | -274.1, -122.3 | 23.90 | 20.72 | 20 x 159 mm | 2.4 m | both | osm 1596786328 |
| `grand_stair_upper` | -209.7, -117.9 | 20.75 | 17.62 | 20 x 156 mm | 3.7 m | both | osm 1596230601 |
| `grand_stair_lower` | -203.6, -114.6 | 17.62 | 14.47 | 20 x 158 mm | 4.2 m | both | osm 1596230603 |
| `malk_garden_1` | -269.4, -176.4 | 20.77 | 19.72 | 7 x 150 mm | 2.8 m | both | osm 1596099462 |
| `malk_garden_2` | -266.6, -168.8 | 19.50 | 18.28 | 8 x 152 mm | 2.2 m | both | osm 1596099464 |
| `malk_garden_3` | -263.8, -161.2 | 18.17 | 17.53 | 4 x 160 mm | 2.4 m | both | osm 1596099467 |
| `malk_garden_4` | -260.3, -154.2 | 17.42 | 16.28 | 8 x 143 mm | 2.1 m | both | osm 1596099465 |
| `green_south_step` | -232.5, -135.1 | 15.93 | 15.30 | 4 x 157 mm | 2.1 m | both | osm 1596779118 |
| `plaza_step_1` | -230.1, -128.3 | 15.99 | 15.30 | 5 x 138 mm | 1.6 m | both | osm 1596515653 |
| `plaza_step_2` | -222.8, -127.1 | 15.25 | 14.50 | 5 x 150 mm | 2.1 m | both | osm 1596515654 |
| `green_seating_upper` | -225.8, -147.2 | 15.93 | 15.20 | 5 x 146 mm | 21.3 m | none | seating terraces |
| `green_seating_lower` | -220.6, -145.9 | 15.20 | 14.43 | 5 x 154 mm | 22.0 m | none | osm 1596515651 and seating terraces |
| `umoja_corner_steps` | -214.6, -170.6 | 16.05 | 14.53 | 10 x 152 mm | 4.6 m | both | osm 1596515646; the half by the building is hidden in the scan, so it runs to the wall |
| `coalition_garden_1` | -168.9, -96.0 | 14.52 | 13.95 | 4 x 143 mm | 2.1 m | both | osm 1596784758 |
| `coalition_garden_2` | -165.4, -95.5 | 13.85 | 13.28 | 4 x 143 mm | 2.1 m | both | osm 1596784760 |
| `coalition_south_lower` | -270.7, -58.3 | 23.94 | 20.38 | 22 x 162 mm | 1.4 m | both | osm 1596786338 |
| `coalition_south_upper` | -274.0, -62.0 | 26.82 | 23.94 | 18 x 160 mm | 1.5 m | both | osm 1596786339 |
| `coalition_east_upper` | -162.1, -69.2 | 20.80 | 17.72 | 19 x 162 mm | 1.8 m | both | osm 1596784769 |
| `coalition_east_lower` | -162.8, -63.7 | 17.72 | 14.50 | 20 x 161 mm | 1.8 m | both | osm 1596784767 |
| `coalition_east_lot` | -157.5, -70.0 | 14.42 | 12.97 | 9 x 161 mm | 2.0 m | both | osm 1596784765 |
| `alianza_step_1` | -227.4, -204.9 | 16.18 | 15.98 | 2 x 100 mm | 3.4 m | none | osm 1596093810 |
| `alianza_step_2` | -221.5, -205.7 | 15.95 | 15.63 | 2 x 160 mm | 3.4 m | none | osm 1596093813 |
| `alianza_step_3` | -213.1, -206.8 | 15.57 | 15.30 | 2 x 135 mm | 3.3 m | none | osm 1596093815 |
| `alianza_garden_step` | -210.8, -196.9 | 15.95 | 15.17 | 5 x 156 mm | 2.3 m | both | osm 1596099451 |
| `alianza_east_upper` | -159.0, -193.1 | 14.57 | 11.80 | 17 x 163 mm | 1.4 m | both | osm 1596093820 |
| `alianza_east_lower` | -152.8, -194.2 | 11.80 | 8.80 | 18 x 167 mm | 1.4 m | both | osm 1596093822 |
| `east_walk_203` | -181.2, -13.5 | 13.68 | 12.77 | 6 x 152 mm | 2.6 m | both | osm 1597134203 |
| `east_walk_212` | -174.2, -11.5 | 12.74 | 12.10 | 4 x 160 mm | 2.6 m | both | osm 1597134212 |
| `east_walk_205` | -167.8, -6.5 | 12.03 | 11.31 | 5 x 144 mm | 2.6 m | both | osm 1597134205 |
| `east_walk_207` | -163.2, 0.4 | 11.19 | 10.59 | 4 x 150 mm | 2.6 m | both | osm 1597134207 |

Stairs away from the site stay on OpenStreetMap ends and lidar heights, in `marshallStairs.json`:

| Flight | Top x, z | Top y | Bottom y | Risers | Width | Rails | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `oceanview_osm_1125905750` | -450.7, -248.0 | 11.94 | 10.35 | 10 x 159 mm | 2.2 m | both | OSM way/1125905750 |
| `oceanview_osm_1125905752` | -453.9, -237.5 | 13.68 | 12.79 | 5 x 178 mm | 2.2 m | both | OSM way/1125905752 |
| `oceanview_osm_1125907898` | -454.3, -191.7 | 12.63 | 12.21 | 3 x 140 mm | 2.2 m | none | OSM way/1125907898 |
| `oceanview_osm_1125907900_1` | -479.6, -197.8 | 10.93 | 9.22 | 10 x 171 mm | 2.2 m | both | OSM way/1125907900 |
| `oceanview_osm_1125907900_2` | -484.2, -197.8 | 9.22 | 7.87 | 8 x 169 mm | 2.2 m | both | OSM way/1125907900 |
| `oceanview_osm_1112668816` | -507.8, -247.9 | 7.31 | 4.77 | 15 x 169 mm | 2.2 m | both | OSM way/1112668816 |
| `oceanview_osm_1112668817` | -494.8, -162.6 | 10.77 | 8.05 | 16 x 170 mm | 2.2 m | both | OSM way/1112668817 |
| `marshall_osm_1131300933_1` | -226.0, 92.8 | 18.28 | 17.44 | 5 x 168 mm | 2.2 m | both | OSM way/1131300933 |
| `marshall_osm_1131300933_2` | -226.1, 89.8 | 19.04 | 18.28 | 5 x 152 mm | 2.2 m | both | OSM way/1131300933 |
| `marshall_osm_989744698` | -146.0, 102.4 | 14.46 | 14.23 | 2 x 115 mm | 2.2 m | none | OSM way/989744698 |
| `marshall_osm_989744700` | -138.0, 102.5 | 13.50 | 13.02 | 3 x 160 mm | 2.2 m | none | OSM way/989744700 |
| `marshall_osm_989744707` | -124.9, 102.7 | 12.02 | 11.44 | 4 x 145 mm | 2.2 m | both | OSM way/989744707 |
| `marshall_osm_1125905716` | -504.2, -273.2 | 7.36 | 6.05 | 8 x 164 mm | 2.2 m | both | OSM way/1125905716 |
| `marshall_osm_1125905719` | -484.1, -274.9 | 10.10 | 7.75 | 14 x 168 mm | 2.2 m | both | OSM way/1125905719 |
| `marshall_osm_1125942492` | -378.5, -276.3 | 19.10 | 17.42 | 10 x 168 mm | 2.2 m | both | OSM way/1125942492 |
| `marshall_osm_1125907912` | -514.9, -231.9 | 5.09 | 4.83 | 2 x 130 mm | 2.2 m | none | OSM way/1125907912 |
| `marshall_osm_964532661` | -559.0, -244.6 | 4.16 | 3.61 | 3 x 183 mm | 2.2 m | none | OSM way/964532661 |
| `marshall_osm_1274956668` | -490.1, -79.5 | 10.29 | 9.54 | 5 x 150 mm | 2.2 m | both | OSM way/1274956668 |
| `marshall_osm_1274956672` | -507.9, -44.4 | 10.06 | 9.01 | 6 x 175 mm | 2.2 m | both | OSM way/1274956672 |
| `marshall_osm_1581730808_1` | -561.8, -113.3 | 6.97 | 6.59 | 2 x 190 mm | 2.2 m | none | OSM way/1581730808 |
| `marshall_osm_1581730808_2` | -563.0, -114.3 | 6.59 | 6.41 | 0 x 0 mm | 2.2 m | none | OSM way/1581730808 |

Inferred, not measured:

- `umoja_corner_steps`: the half beside the building is hidden in the scan, so the steps run on to the wall.
- The yard east of Umoja: the wall line is from OpenStreetMap way 1596099459 and the heights are from the ground on both sides.
- The landing south of Malk Hall, which opened after the scan.
- `coalition_east_*`: turned a few degrees to run along the modelled wall. Its lower flight starts under the deck, where the scan sees nothing.
- Tree species and the planting mix.

## Surface layering and lint pass (December 2026)

`node scripts/world_lint.mjs --area marshall` went from 35 terrain-through-paving and 209 overlapping-surfaces findings to 1 and 15.

Fixes, at their source:

- Traced surfaces (`northCampusLandscape.ts`) are tessellated to about 1 m, down from 2.6 m, so they follow the sculpted stair banks. Layer offsets above the ground are lawn 0.03 m, plaza 0.055 m, north-corridor roads, walks at 0.105 / 0.135 / 0.165 m by width (under 2.2 m, 2.2 to 4 m, 4 m and up; `buildings.ts`), and beds 0.16 m. North-corridor walks follow the ground across their full width. Previously the centreline clamp lifted the downhill edge of the 6 m links up to 0.8 m.
- Marshall flights are now the only surface on their footprint. `clipOutsideMarshallFlights` (`marshallStairs.ts`) cuts traced plazas, lawns, beds and north-corridor walk ribbons exactly at the stair cheeks (stair legs) or just inside the deck edge (walk and landing legs). All flight surfaces sit 0.08 m above their design elevations (`LIFT`), which is 2.5 cm clear of both the plaza and the walk layers.
- `osm_pedestrian_1511793948` keeps only its first leg. Its second leg is the `coalition_east_promenade` flight on the same line, and its 6 m ribbon had buried the treads. The duplicate stub `osm_footway_1125942539` is removed because it lies inside `osm_footway_560589223`.
- The separate "accessible upper walk" strip in `marshallLandscape.ts` duplicated the `coalition_upper_plaza_walk` ribbon on the same line and z-fought with it. The strip and its ramp colliders are gone, and the tube rail stays.
- The road flicker at x -155..-150, z -140..-135 was the `east_walk_and_cross_campus_connection` plaza, 1.2 cm under the living street. With the new layering they are separated.
- The pale rough ground beside the Coalition east stair and the Goody's stair was bare, sculpted bank. Two traced beds now plant it: `coalition_east_stair_north_bank` (between the flight and the Umoja south face, Umoja survey footprint + 1 m) and `goody_stair_southwest_bank`. Both are photo-fitted to the planted terraces with walls in HMC N151 and match the planter (D) class of the campus Ground Level Basemap.
- Rails: stair rails now have guard colliders. Walk decks get a rail on any side where the ground 0.6 m past the edge falls more than 0.45 m (the OceanView top decks were 0.6 to 1.3 m above the slope). Rail guards are omitted where they would cross an adjoining flight at a dogleg, such as OceanView `1125907900_1/_2`. The checker's unguarded-drop detector skips stair, step and tread colliders, so every flight was sampled separately with session probes on both sides of every leg.

Waivers (remaining findings, with reasons):

| Finding | Where | Reason |
| --- | --- | --- |
| terrain-through-paving, central courtyard plaza | (-226.4, -141.1) | The ground on the `marshall-stair-gavel-southeast-stair` corridor blend rises 0.27 m within 1.6 m of the flight centreline, just outside the clip. The chord of a 1 m plaza triangle there dips 8 cm under it. Fixing it needs finer plaza tessellation everywhere for one sample. |
| overlapping-surfaces, `osm_pedestrian_1511793952` vs `ridge_walk` (5) | x -284..-282, z -142..-138 | A T-junction where the 6 m link ends inside the 8 m Ridge Walk, so both are in the same width layer. Raising Ridge Walk a further layer would lift its edges 0.195 m off the ground along its whole length. |
| overlapping-surfaces, `osm_steps_1511793947` vs `gavel_green_perimeter_walk` (4) | x -271..-269, z -171..-168 | The 3 m and 2.35 m walks meet at the perimeter corner in the same layer. |
| overlapping-surfaces, `east_garden_diagonals` vs `gavel_green_perimeter_walk` (2) | (-218, -163) | A junction of two traced 2.35 m walks. |
| overlapping-surfaces, 6 m links vs `coalition_upper_plaza_walk` (2) | (-249, -135), (-261, -133) | These are one layer (3 cm) apart, but on the rough lidar bank the 1 m triangulations differ by more than 0.6 cm at single samples. |
| overlapping-surfaces, Upper Apartments footway junctions (2) | (-300, -185), (-363, -182) | OSM 1.9 m footways joining each other. |

Not changed:

- The paved bank between the Ridge Walk link and the Coalition west face (x -276..-256, z -140..-124) is still bare terrain. It is pale and lumpy, but the basemap marks it as paving. It lies inside the deliberately skipped `west_ridge_walk_and_malk_landing` polygon, and the DEM predates its construction.
- The OceanView flight `oceanview_osm_1125905750` runs against the OceanView south facade. Its OSM position was kept.
