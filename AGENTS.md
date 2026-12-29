# AGENTS.md — UCSD 1:1 Campus Simulator

Developer & AI-agent onboarding guide for `ucsd-simulator`. Everything here reflects the exact implemented modules, coordinate math, shader pipeline, and extension contracts in the repository.

---

## 1. Coordinate System & 1:1 Scale Math

All campus geometry, physics, traffic routes, radar blips, and portal markers operate in **true 1:1 metric East-North-Up (ENU) world coordinates** defined in `src/world/projection.ts`:

- **World Origin `(0, 0, 0)`**: Center of **Geisel Library** (`ORIGIN_GEO = { lat: 32.88116, lon: -117.23765 }`), at `ORIGIN_ASL_METERS = 112.608` m above sea level.
- **Axes**:
  - `+X` = **East** (`METERS_PER_DEG_LON = 93480` m/deg at `32.88116° N`)
  - `-Z` = **North**, `+Z` = **South** (`METERS_PER_DEG_LAT = 110900` m/deg)
  - `+Y` = **Up** (`y = 0` is `112.608 m` ASL at Geisel plaza).
- **Pacific Ocean Elevation**: `OCEAN_Y = -112.608` (`src/world/shoreline.ts`), representing sea level at La Jolla Shores / Scripps Pier.
- **Conversion Helpers** (`src/world/projection.ts`):
  - `geoToWorld(coord: GeoCoord, y = 0): WorldCoord`
  - `worldToGeo(x: number, z: number): GeoCoord`
  - `distanceMeters2D(a: WorldCoord, b: WorldCoord): number`
- **Terrain Sampling** (`src/world/terrain.ts`):
  - `sampleElevation(x, z): number` returns deterministic elevation in meters (mesa plateaus, Geisel canyon north of Geisel, Pepper Canyon transit trench, La Jolla Shores coastal bluff descent, and ocean floor).
  - `sampleTerrainNormal(x, z)` returns central-difference surface normal.
  - `sampleSurveyElevation(x, z)` is the ground before any sculpt edit (1 m DEM + lidar + a few hand fits). `sampleBaseElevation` = survey + the **sculpt layer** (`src/world/terrainSculpt.json`, see §3a). Everything (physics, foliage, paths, props, the mesh) reads the same heightfield. It is read tens of millions of times while loading, so nothing on that path may create objects or arrays.
  - The ground has **no repeating bitmaps**. `src/world/terrainMaterial.ts` colours it from `public/data/ucsd_land_cover.bin.gz` (signed distances to the lawn, paving, bed and bare-soil outlines of the campus survey, so edges are lines) and adds CC0 scans sampled with a random offset and rotation per cell (`src/engine/groundDetail.ts`). `public/textures/ucsd_splatmap.png` only serves the ground outside that window. Do not reintroduce tiled ground textures, nor a generic grid of joints or tiles over concrete: plain paving is plain; if a surface needs a specific pattern (pavers, stairs), model it as geometry on top (paths/landscape modules).
- **LIDAR Baseline (required)**: Always use the USGS 3DEP LIDAR data as the baseline for terrain elevation and building placement/heights, not hand-tuned or OSM-only values. Sources: `public/data/ucsd_dem_1m.bin.gz` (1 m bare-earth DEM, metadata in `public/data/ucsd_dem_1m_meta.json`), `data/raw/usgs_3dep_1m_nw.tif`, `data/raw/ucsd_dem_1m_utm.tif`, and `data/raw/lidar_building_heights.json`. Building footprints should be checked against `data/raw/ucsd_footprints.geojson` (kept locally). Use OSM only for names and tags, and treat any mismatch with LIDAR as a placement bug to fix.
- **Player Spawn**: Library Walk at `{ x: 0, y: 0, z: 75 }` (snapped to walkable surface via `teleportTo`), `player.yaw = Math.PI` (facing `-Z` North toward Geisel Library), `FollowCameraController` initialized with `initialYaw = 0` (camera positioned South of player looking North `-Z`).
  - Note on yaw conventions:
    - Character mesh local forward is `+Z`; `rootGroup.rotation.y = Math.PI` faces `-Z` (North).
    - `FollowCameraController` offsets camera by `(+sin(yaw), +sin(pitch), +cos(yaw)) * dist` from the player; therefore `cameraYaw = 0` places the camera at `+Z` (South) looking `-Z` (North), and `StudentController` moves along `forward = (-sin(cameraYaw), -cos(cameraYaw))`.

---

## 2. File Map & Module Responsibilities

| File | Responsibility |
| --- | --- |
| `index.html` | App mount `#app` and full-viewport dark styling. |
| `src/main.ts` | Application bootstrap: initializes `CampusRenderer`, textures, `buildUcsdWorld`, `LightingRig`, `createSkyDome`, `StudentController`, `FollowCameraController`, `CampusTrafficManager`, `StoryDirector`, `StoryUi`, `CampusAudio`, `CampusHud`, startup splash, `[F]` portal bridge, resize & clamped `dt` loop. |
| `src/types/world.ts` | `GeoCoord`, `WorldCoord`, `DistrictId`, `ArchitecturalStyle`, `LandmarkKind`, `DoorPortalSpec`, `DoorPortalWorld`, `BuildingSpec`, `PathSurface`, `PathSpec`, `DistrictZone`, `StuartArtworkSpec`, `GroveSpec`, `ColliderBox`. |
| `src/types/game.ts` | `LocomotionMode`, `QuestMarker`, `ObjectiveView`, `StudentState`, `TrafficVehicleState`, `PedestrianState`. |
| `src/types/engine.ts` | `GraphicsSettings`, `TimeOfDayLighting`. |
| `src/engine/textures.ts` | `UcsdTextureSet`, `createTextureSet()`, `disposeTextureSet()` — 15 procedural canvas textures (board-formed concrete, tan stucco, bronze glass + emissive, modern curtain glass + emissive, Sixth timber/teal, Library Walk red pavers, Snake Path slate mosaic, asphalt road, eucalyptus bark, Scripps pier concrete/timber, coastal sandstone, campus grass, sidewalk concrete). |
| `src/engine/vehicleMaterials.ts` | `getVehicleMaterialLibrary()`, `createVehiclePaintMaterial()`, `createChromeMaterial()`: car paint, chrome, glass, lamps and wheels, and the sky picture (`/textures/vehicle_env.jpg`) that they and the buildings' glass reflect. |
| `src/engine/lighting.ts` | `computeTimeOfDayLighting(hour)` (24h SoCal solar/lunar curve + fog + window emissive intensity) and `LightingRig` (player-centered texel-snapped `2048x2048` directional shadow frustum, hemisphere sky/ground bounce, ambient fill, distance-scaled `THREE.Fog`). |
| `src/engine/skyShader.ts` | `createSkyDome()`: camera-centred dome with the scattered sky, cirrus and altocumulus lit by the low sun, a sun that flattens and sets into the sea, moon and stars. Colours come from `skyColours.ts`. |
| `src/engine/atmosphere.ts` + `skyColours.ts` + `noiseTexture.ts` | Scattering tables for the clear sky, and the shared uniforms and `SKY_GLSL` used by the dome, the water and the fog of every material. |
| `src/engine/renderer.ts` + `colourGrade.ts` | `CampusRenderer`: smoothing, bloom, ACES tone mapping and `ColourGrade` (a tint per time of day, blue shade against warm light, darker corners). |
| `src/engine/quality.ts` | Light, Balanced (default) and Full graphics, chosen on the start screen or with `[O]`. `drawn.quality` holds the numbers that plants, grass, people and the renderer read. `viewMeters` is 680, 1000 and 1250. On a slow machine `CampusRenderer` brings the haze closer. It never lowers the resolution, because that made the background look pixelated. |
| `src/engine/device.ts` | `handheld`: true on a phone or tablet. Such devices start on Light graphics and draw at most two pixels per page pixel. |
| `src/engine/canvasRelease.ts` + `letGo.ts` | Memory. `releaseCanvases` (phones only) sends canvas textures to the graphics card and empties the canvas. It runs at every pause of the build, not only at the end, so finish painting a canvas before its texture joins the scene, call `markRedrawn` on a texture you paint again later, and do not clone a texture that is already in the scene (the shared set of `textures.ts` may be cloned until the build ends). `letGo` frees arrays at once instead of leaving them to the garbage collector. Code that runs every frame must not `clear()` or churn a long-lived `Set` or `Map`: Safari can keep every old table alive, which Chrome never shows. Measure Safari's memory for at least 150 seconds and several times, because only some visits leak. A function that runs during the game, such as an `animatedCallbacks` entry, keeps every variable its builder shares with it, so make it in a function of its own when the builder has collider or clearance grids. Phones also hold the clothes and faces at half size and batch normals in 8 bits. |
| `src/engine/blockTexture.ts` + `phoneTextures.ts` + `scripts/build_phone_textures.py` | On phones (`graphics.packed` in `device.ts`) textures are ASTC blocks, a quarter of the memory or less. `blockTexture.ts` packs canvases while the campus loads; the script packs the scans, the people sheet, the splatmap and the coast masks into `public/textures/phone` with Xcode's `TextureConverter`. Rerun it after changing one of those pictures, or phones keep the old one. Never pack the outlines of `landCover.ts`: small errors open slivers of concrete and soil along paths. Compare pictures of a phone before and after any change here. `drawsPacked` tries one small texture first: the iPhone simulator leaves the smaller sizes blank, and such a device gets the original pictures. |
| `src/engine/lightVolume.ts` | Light that hangs in the air: `createBeacon` (a lamp seen from afar, with a smallest size on screen), `createLightCones` (under downward lamps) and `createDrumHalo`. Each is one additive quad through the middle of the light, solved in closed form in the shader, so it costs no extra pass. `updateAir` sets the shared clock, night level and haze every frame, indoors too. Mark any mesh that is only light with `asLight`. |
| `src/engine/hazeCulling.ts` | Skips every mesh the haze hides completely, by taking it off layer 0, and tells `PagedMesh` how far to draw. |
| `src/engine/pagedMesh.ts` | `PagedMesh`: map squares of one material in one buffer. Before each draw it picks the squares in view and nearer than the haze, leaves out pieces under a pixel long, and draws the rest with `WEBGL_multi_draw`. Changing meshes costs more than triangles, so this is what pays for the view distance. The ground and then the sky are drawn after everything solid (`renderOrder` 1 and 10), so that their costly shaders run only where nothing covers them. |
| `src/engine/packed.ts` | `fetchPacked` reads gzip files whether or not the host unpacks them. |
| `src/engine/download.ts` + `packFormat.ts` + `build/packAssets.ts` | `fetchCampus` fetches what the campus is built from, retries a quiet connection and reports bytes to the loading screen. The build reorders this data without loss, compresses it with Brotli (cached in `node_modules/.cache`) and fails if a file does not unpack to the same bytes. `vercel.json` must send `.br` files with `Content-Encoding: br`. Add new files to `campusAssets`. |
| `src/world/projection.ts` | WGS84 lat/lon <-> 1:1 ENU metric conversion around Geisel origin. |
| `src/world/terrain.ts` | `OCEAN_Y`, USGS DEM + coastal mesa elevation `sampleElevation(x, z)`, `createTerrainMesh` (error-driven adaptive heightfield mesh: a quadtree of 1-16 m cells per 128 m patch, split where it would miss the 1 m DEM, tightest beside paving; the mesh is lowered under roads; procedural non-tiled ground shader). |
| `src/world/ocean/` | The Pacific. `surf.ts` is the wave formula, shared by the shader and the CPU: `surfaceAt`, `faceAt` and `breakAge` give the height and state of the water anywhere. `waterMesh.ts` lays rows of vertices that travel with the crests, `waterMaterial.ts` draws water, breaking lip, foam and swash, `surfers.ts` puts people on real waves, and `index.ts` (`createOcean`) joins them. Change a wave constant only in `surf.ts`. |
| `src/world/terrainSculpt.ts` + `terrainSculpt.json` | Declarative sculpt layer (`pad`, `polygon`, `corridor`, `mound`, `plateau`, `grid`) applied over the survey ground. Edit the JSON, not TypeScript. Inspect with `node scripts/terrain_sculpt.mjs probe|profile|map|validate|stats`. |
| `scripts/capture_terrain_views.mjs` | Headless-Chrome screenshots from explicit cameras: `node scripts/capture_terrain_views.mjs <out-dir> id=x,y,z,tx,ty,tz@fov ...`. |
| `src/world/terrainData.ts` | Auto-generated USGS NED 10m DEM grid (`DEM_GRID`, `DEM_ELEVATIONS_REL`) sampled across UCSD. |
| `src/world/campusData.ts` | Declarative campus catalog combining curated landmarks with `OSM_BUILDINGS` and `OSM_PATHS`: `DISTRICTS` (11 zones), `BUILDINGS` (with `doorPortals`), `PATHS`, `STUART_ARTWORKS`, `GROVES`. |
| `src/world/osmBuildings.ts` | Auto-generated OpenStreetMap UCSD building footprints (`OSM_BUILDINGS`). |
| `src/world/osmPaths.ts` | Auto-generated OpenStreetMap UCSD road/path segments (`OSM_PATHS`). |
| `src/world/landmarks.ts` | Hand-crafted 1:1 Three.js builders for `geisel`, `price_center`, `rimac`, `jacobs_fallen_star`, `epstein_amphitheater`, `york_arcade`, `galbraith`, `scripps_pier`, and `buildStuartArtwork` (`sun_god`, `bear`, `snake_path`, `lead_trees`, `violet_v`). |
| `scripts/build_road_alignments.mjs` + `src/world/roadAlignments.json` | Smooth full-resolution road centrelines from OpenStreetMap nodes, with NAIP widths, bridge spans, one-way flags and lane counts. `campusData.ts` applies them to `PATHS` by id. |
| `src/world/campusGround.ts` + `roadNetwork.ts` | `prepareCampusGround` registers foundation pads, then `RoadNetwork` fits a lengthwise grade and cross-fall for every road and joins them at junctions. `sampleElevation` includes this grade. `dropBeds` runs once the terrain is joined, so `bedAt` and `coverAt` are only for the terrain mesh. |
| `src/world/roadSurface.ts` | `buildRoadSurfaces`: one mesh per road with corner flares, kerbs, shader-drawn lane markings, and bridge decks with parapets, piers and colliders. |
| `scripts/build_road_islands.mjs` + `src/world/roadIslands.{ts,json}` | Rounds median noses and fills slivers between carriageways. Takes about 5 minutes. Rerun it after `build_road_alignments.mjs`: fills made for an older alignment are ignored. |
| `scripts/build_walk_alignments.mjs` + `src/world/walkAlignment.ts` + `walkAlignments.json` | Smooth footpath centrelines, sidewalks held against their kerb, and cuts where a walk would cross a building. Rerun it after changing a path, a road or a footprint. |
| `src/world/blueLineAlignment.ts`, `guideway.ts`, `trolleyStation.ts` | The Blue Line: the surveyed track with its grade (`sampleBlueLine(s, side)`), the viaduct with rails and wires, and the three stations. Platforms are 0.5 m above the rails, level with the train floor. |
| `src/world/scooterLanes/` | The scooter and bicycle lanes beside Ridge Walk: ground, paint, planted strips and `ridgeRide`, the route riders take. `lanes.json` is written by `map-agents/areas/ridge_walk/trace/build_lanes.py`. A path with `wheels` is for riders, and walkers keep off it. `roadLanes.json` holds the one-way green lanes against both kerbs of Scholars Drive and Voigt Drive in metres along the road; `roadLanes.ts` paints them and gives `roadRides`, the loops that riders follow with the traffic. `streets.ts` paints the Hopkins track and single marks. |
| `src/world/walkSurface.ts` | `WalkNetwork`: the footpath ribbons, their rounded junctions and which walk lies on top. |
| `src/world/marshallSite.ts`, `marshallSteps.ts`, `marshallPlanting.ts` + `marshallSite.json`, `marshallWalks.json` | Ridge Walk North as built: one paving mesh with beds, lawns, retaining walls, guards, stairs and planting. Generated by [trace/site](map-agents/areas/marshall/trace/site/README.md). A path with `onPaving` guides walkers over this paving and draws no ribbon. |
| `src/world/districts/marshall/` | Cognitive Science, Communication, `solisHall.ts`, the nine `residenceHalls.ts` (one builder, data per hall) and the Extension offices in `extension.ts`, with their grounds. Entrances are in `MARSHALL_DOORS` (`grid.ts`). |
| `src/world/sunGod/` + `site.json` | Everything between Ridge Walk and Library Walk round Sun God Lawn. `ground.ts` lays paving, lawns, beds and service roads as draped outlines with kerbs and paint, `furniture.ts` and `planting.ts` fill them, `statue.ts` and `violet.ts` are the two Stuart artworks, `paths.ts` swaps the mapped walks for `onPaving` guides, and `cover.ts` lowers the drawn terrain 0.35 m below, so the land-cover map does not show there. Outlines are generated: run `dump_game.mjs`, then `build_site.py` in [trace/sun_god](map-agents/areas/muir/trace/sun_god). |
| `src/world/drape.ts`, `groundPatches.ts` | `Drape` lays a polygon over uneven ground and breaks it along walls. `groundPatch` unpacks the measured height grids used by the sculpt op `grid`. |
| `src/world/geiselTower.ts`, `geiselEntrance.ts`, `geiselMaterials.ts` | Geisel Library built at load from the 1987 section drawing: floors, piers, roofs and glass; the south entrance, court glass, garden-stair walls and creeping fig; the board-formed concrete and mirror-glass shaders. No mesh file. |
| `src/world/geiselCourtRim.ts` | Snaps terrain vertices onto the walls of the sunken Geisel courts. |
| `src/world/sportsCourts.ts` | Tennis, basketball and volleyball courts and the west field, from OSM pitches and NAIP. |
| `scripts/naip.py` + `process_satellite_ucsd.py --land-cover-only` + `clean_land_cover.py` | Land cover from the aerial. Always open a NAIP raster with `open_naip`: the first export is squeezed north to south. Run the cleaner, then `apply_splat_overrides.py`. |
| `src/world/coast/` | Gliderport, bluffs and Black's Beach. `coastMaterial.ts` shades rock, sand, scrub and lawn (hooked at the end of the terrain shader's `onBeforeCompile`), `coastGround.ts` adds the 1 m ground north of the campus DEM, `flight.ts`/`flights.ts`/`gliders.ts` fly the paragliders, `folk.ts` lists the people, `cast.ts` gives them bodies when the player first comes within 700 m and updates them, `acts.ts` holds their routines and their ball and disc games, and `routes.ts` reads the trail and access road from the sculpt layer. After changing a flight run `node scripts/coast_flights.mjs`, which measures the gaps between aircraft. |
| `scripts/build_coast_dem.py` + `build_coast_masks.py` | Rebuild the coastal ground tile, the survey masks (`public/textures/coast_*.webp`) and the shrubs (`coast/plants.json`) from USGS data. |
| `src/world/walkingGround.ts` | `sampleWalkingGround`: the drawn ground for feet, which is the terrain plus walks and thin district paving. |
| `scripts/road_audit.mjs` | Measures every road against the drawn terrain, physics ground and footprints. `--walks` audits walks, `--root` audits another checkout. |
| `src/world/buildings.ts` | `buildCampusPaths` (roads via `roadSurface.ts`, walk ribbons, crossings and the elevated trolley viaduct) and `buildCampusBuildings` (dispatches landmarks vs styled architectural/OSM polygon buildings, and `placeDoorPortals`). |
| `src/world/landCover.ts` + `scripts/{build_land_cover,build_planting}.py` + `dump_modelled_ground.mjs` | The land-cover map and the plant positions. On phones `thinLandCover` leaves the full map to the graphics card after the build and keeps cells of two metres for `groundAt`. Order: dump, land cover, planting. Raw files live in `data/raw/land_cover/` (not committed). |
| `scripts/patch_west_ground.py` + `public/data/ucsd_asphalt.bin.gz` | Splices corrected boxes of the west and central campus into the published land cover and plants, and writes the asphalt outlines that keep car parks and drives sharp. Rerun it after `build_land_cover.py`, `build_planting.py` or `patch_east_side_ground.py`; then run `build_asphalt.py`. Running both twice changes nothing. A site outline that is only ground needs `height` 0.45 or less, or the land cover treats it as a building. |
| `src/world/marshallField/` + `scripts/patch_marshall_field.py` | Marshall Field as reopened in 2026. `site.json` holds the outlines, `index.ts` builds the gravel garden, benches, beds and racks. The script lays the lawn into the land cover and removes the plants and trees of the demolished hall. Run it last, after `build_asphalt.py` and after anything that rewrites the land cover, plants or trees. Full brightness in the land cover marks new turf, which is shaded evenly. |
| `scripts/build_south_ground.py` + `src/world/coast/southGround.json` | USGS 3DEP ground at 8 m for the hills south of the campus DEM, used by `sampleSurveyElevation`. |
| `scripts/patch_east_side_ground.py`, `scripts/build_asphalt.py` | The first runs after the planting script and finds paving from infrared aerials where the campus survey ends (`--only 5,6,7` redoes only those `REGIONS` and leaves the rest untouched). The second runs last, after `patch_west_ground.py`, and redraws the north and east (`MAPPED`) of `ucsd_asphalt.bin.gz`, the sharp line between asphalt and concrete. |
| `src/world/parkedCars.ts` | `parkCars(rows, ...)`: stall lines, parked cars and lamps from rows traced on the aerial. A car is one shared geometry, tinted per instance. Rows are in `surfaceLots.ts` (west and centre), `districts/health/lots.ts` (campus lots and garage decks) and `districts/eastSide/parking.ts`. |
| `src/world/districts/triton/` + `src/world/tritonCenterSurvey.json` | Triton Center. One file per building, and `terrace.ts` for the seat steps in front of Jacobs Celebration Hall. The JSON holds footprints, heights, doors, beds and furniture, and `tritonCenterLandscape.ts` draws the plaza around them. The lidar is older than the buildings, so heights come from photographs. See [the sources](map-agents/areas/triton_center/refs/SOURCES.md). |
| `src/world/districts/triton/mediaMesh.ts` | The LED mesh round the Alumni and Welcome Center. Discs and pictures are worked out in the shader. A scene is one function in `PICTURES` and one row in `SCENES`, whose three colours are the average light it throws on the plaza and into the air. |
| `src/world/districts/revelle/morse.ts` | The telegram that the lamp of *What Hath God Wrought* blinks, as lit and dark units. |
| `src/world/districts/sio/{kit,metalBuilding,seaweedCanyon}.ts` | `Site` is a small kit in plan metres and heights above sea level: walls with openings, prisms, decks, stairs, rails and their colliders. `metalBuilding.ts` holds ribbed metal walls and roofs. Used by the Seaweed Canyon stores and by `districts/north/{rimacAnnex,soccerStadium,softball}.ts`, `districts/health/officeBuilding.ts` and `districts/pepperCanyon/commons.ts`. |
| `scripts/plain_buildings.mjs` | Lists buildings that still have little detail for their size, nearest to the busy walks first. |
| `src/world/districts/health/mesaBridge.ts` | The Mesa Housing pedestrian and bicycle bridge. `cutAtBridge` in `walkAlignment.ts` keeps the mapped paths off the canyon floor below it. |
| `scripts/build_ground_textures.py`, `scripts/build_plant_textures.py` | Pack CC0 scans into `public/textures/ground` and `public/textures/plants`. |
| `src/world/foliage.ts` + `vegetation/` | `buildCampusFoliage` places the surveyed trees. `vegetation/archetypes.ts` grows each species shape, `atlas.ts` loads the scanned leaf and bark textures, `plantMaterial.ts` shades them (leaf relief, gloss, light through leaves, bark in metres), and `field.ts` instances everything with a detailed set near the camera and culled tiles beyond it. Plants are kept as eleven numbers each (`PlantStand`), and the matrices of a tile are worked out when the tile is first drawn, so do not read `instanceMatrix` of a plant mesh. `groundCarpet.ts` draws grass blades and litter around the camera from an overhead capture of the finished ground. `authoredPlants.ts` swaps the placeholder balls and cones of the landscape modules for real plants. Trunks keep out of buildings, doorways, pools and paving. |
| `src/world/understory.ts` | Places the plants of `public/data/ucsd_plants.bin.gz`, clear of walks, walls, doors, props and traced plazas. |
| `src/world/outdoorSurvey.json` | Call boxes, bike racks, kiosks, scooter hubs, shuttle stops and plant positions. |
| `src/world/props.ts` | `buildCampusProps` runs last and places street furniture and lamps clear of every collider. Shapes are in `streetFurniture.ts` and `streetLamps.ts`, built with `propKit.ts`. |
| `src/world/spotFinder.ts` & `outdoorClearance.ts` | `SolidGrid.groundAt` gives the paving height to stand objects on, with `GroundCover` supplying the collider-free paving of the district modules. `SpotFinder.claim` finds the nearest clear spot. `campusClearance` measures distance to buildings, pools, doors and paths. |
| `src/world/worldBuilder.ts` | `buildUcsdWorld(textures)` returning `BuiltUcsdWorld` (`group`, `colliders`, `portals`, `emissiveWindowMaterials`, `animatedMeshes`, `dispose()`). Every part is finished before the next is built: call `finish(part)` once a new part, its glowing materials and its animation callbacks are registered. This copies the triangles near doors, the paving and the shrubs that later parts need, then sends the geometry to the graphics card. Holding all parts until the end put 700 MB in memory at once, and phones reloaded the page. |
| `src/world/priceCenterWest.ts` + `priceCenter/` | Price Center outside the survey mesh. `plaza.ts` lays the plaza, pergolas, planters and curved steps, `terraces.ts` the ground-floor fronts and terraces, and `east.ts` is all of Price Center East. The plaza walls of the West mesh are moved back by `scripts/setback_price_west.mjs`, which must run again after that mesh is republished. |
| `src/world/staticBatches.ts` | Joins static meshes by material for the played game into pages (`src/engine/pagedMesh.ts`), and terrain patches by 300 m. A page holds many 96 m squares in one buffer and draws those in view in one call. Moving, bending and see-through objects stay apart; movement is found by sampling `animatedMeshes`, so change a mesh over time only through those callbacks. If they only move things while the player is near, set `userData.moves` on the group. Joined geometry goes to the graphics card as soon as it is made, and the page's copy is freed, because phones and Safari reload a tab that uses too much memory. Nothing may read the vertices of a part after `StaticBatcher.add` has taken it, not even later in the build; copy what you need in `finish` in `worldBuilder.ts`. World inspection keeps meshes apart. `?batched=0` turns joining off for comparison. A material that a callback changes (colour, opacity or glow) keeps its own mesh, found by the same samples. For something that must go on while the player is in a room, set it in `onBeforeRender` from `air.uTime`, since `animatedMeshes` rest indoors. |
| `src/world/campusLife/` | Matches and pastimes on the real fields. `athlete.ts` (a player, a ball, a flat field), `game.ts` (`Scene`: people exist only near the player), `soccer.ts`, `diamond.ts`, `rally.ts`, `hoops.ts`, `match.ts` (clock and rules of a college basketball game), `pastimes.ts` (frisbee, yoga, stalls, tours), `kits.ts` (team uniforms) and `grounds.ts` (`claimGround` keeps passers-by off a pitch). Places are listed in `index.ts`. |
| `src/interiors/interiorStage.ts` | `InteriorStage` swaps the campus for a room and back: colliders, doors, light, haze and the saved position. |
| `src/interiors/outlook.ts` + `liveOutside.ts` | The campus seen from inside a room: a photograph with distances, and on computers the nearest 60 m drawn live over the glass in view. |
| `src/interiors/liontree/` | LionTree Arena with UC San Diego v USC, loaded at its door. `hall.ts` is the room, `graphics.ts` the painted court and banners, `show.ts` the animated video board, `spirit.ts` the cheer squad, benches and confetti, `stands.ts` the crowd, and `index.ts` ties them to the game. Sound is `src/game/arenaSound.ts`. |
| `src/interiors/{site,sites,catalog,room,finishes,furniture}.ts` | What campus rooms share: `sites.ts` lists doors and windows as plain data, `catalog.ts` loads a room, `room.ts` (`Room`) builds one. Each room is a folder beside them. See [docs/interiors.md](docs/interiors.md). |
| `src/interiors/windowViews.ts` + `liveRoom.ts` | Rooms seen through the glass from outside: the real room drawn by a second camera close by, a baked picture from `public/interiors/` farther off and on Light graphics. Bake again after changing a room. |
| `src/interiors/outlook.ts` | The campus seen from inside a room, photographed as the player walks in. |
| `scripts/interior_lab.mjs` + `src/dev/interior-lab.html` | One room without the campus: pictures, plans, a check for holes and blocked doors, and the window pictures (`bake`). |
| `scripts/interior_visit.mjs` | In and out by each named door in the real game. |
| `src/world/interiorBridge.ts` | `InteriorCellHandler`, `InteriorCellHandle`, `InteriorSceneRegistry`, `interiorSceneRegistry`, `registerInteriorCell()`, `enterBuildingPortal()` — exterior-to-interior transition contract. |
| `src/game/physics.ts` | `ColliderSpatialHash` (25m grid), `sampleWalkableElevation`, `resolvePlayerPhysics` (capsule vs terrain + rotated OBB walls/walkable roofs/ramps + step-up + ocean water clamping), `raycastCameraObstruction`. |
| `src/game/people/` | Everyone's body. `assets.ts` (`preloadPeople()`, needed before any `Person`), `body.ts` (skeleton held in one small texture per person, two-bone IK), `gait.ts` (distance-driven steps, planted feet, pelvis height, pace on stairs), `foothold.ts` (where a foot can stand on treads, kerbs and slopes), `poses.ts` (attitude table), `person.ts` (`Person`: pose, gaze, blinks, speech, sitting), `wardrobe.ts` (`Look` to dressed template), `material.ts` (shared shader), `riding.ts`, `surfing.ts`, `props.ts` and `jetpack.ts`. See [docs/people.md](docs/people.md). |
| `src/game/crowd/` | Passers-by. `corridor.ts` finds the clear width and ground height of a path, `walker.ts` is one person (steering, avoidance, pauses, chats, glances), `crowd.ts` spawns everyone, seats people on benches and updates distant ones less often. |
| `src/game/characterAppearance.ts` | `createPedestrianIdentity()`: name and family of a passer-by, shared by the crowd and NPC chat. |
| `src/game/routes.ts` | `compileRoute()` and `sampleRoute()` for shuttles, cars and walkers. |
| `public/people/` + `scripts/build_people.py` | Generated bodies, clothes and textures made from CC0 MakeHuman data. Sources and licence are in [docs/people.md](docs/people.md). `scripts/build_beachwear.py` makes `beachwear.bin.gz`, which `beachwear.ts` turns into swimwear for a `Look` with `swim`. |
| `scripts/world_solids.mjs` | `buildSolidWorld` builds the finished campus in Node in some 20 seconds, without a browser, for checks that need colliders and doors but no picture. |
| `scripts/walk_check.mjs` + `src/dev/walkCheck.ts` | Walks every footpath, door, stair, ramp and sloping bridge with the physics of the player and lists what cannot be reached. `--bounds=minX,minZ,maxX,maxZ` checks one area. Run it after adding stairs, decks, railings or doors. |
| `scripts/people_lab.mjs` + `src/dev/people-lab.html` | `measure` reports foot slide, foot height, crowd contacts and frame time. `film <dir>` writes contact sheets. Both include real campus stairs. Run it after changing people, paths or walking ground. |
| `scripts/gait_bench.mjs` + `src/dev/gaitBench.ts`, `gaitScenes.ts` | The gait alone in Node, without a browser: `measure`, `cycle` (against published joint angles), `trace`, `time` and `film`. |
| `src/game/player.ts` | `StudentController` — input, movement physics, sprint, `[1/2/3/4/Tab]` foot, skateboard, scooter and jetpack, `[F]` portal trigger, district & portal proximity tracking. Shows a `Person`; `idle(dt)` keeps it breathing while input is paused. |
| `src/game/storyActor.ts` | `createStoryActor(look)`: one named story character built on `Person`, with poses, speech, look-at and walking. Each `look.id` gets its own face while templates last. |
| `src/game/camera.ts` | `FollowCameraController` — pointer-lock look + drag-to-orbit fallback, scroll zoom, `[C]` preset cycle (`close`, `medium`, `far`, `overhead`), OBB & terrain obstruction clamping that closes in at once and eases back out. |
| `src/game/traffic.ts` | `CampusTrafficManager(colliders?)` owns the `Crowd` (`findNearestPedestrian` for `[E]` chat), the `Transit` and the sedans and carts, which keep their distance from buses. |
| `src/game/transit/` | The Blue Line and the two Triton Transit loops, which you can ride. `coachwork.ts` cuts window and door openings through an outer and an inner skin, `bodies.ts` models the S700 car and the bus with their seats, `lines.ts` gives the way, stops and speed of each line, `vehicle.ts` drives one train or bus, `transit.ts` runs the fleet, `passengers.ts` seats people in the nearest one, `boards.ts` shows live arrival times on a post at each bus stop and on the platform screens (from `Vehicle.due`, so nothing may speed a vehicle up out of sight), `rider.ts` handles `[F]`, seats, view and prompts, and `sounds.ts` makes rail, horn, bell and door sounds. Buses stop only when someone gets on or off. `scripts/build_announcements.py` records the station announcements. Run `node scripts/transit_check.mjs` after moving a road, a stop or a platform. |
| `scripts/build_bus_routes.py` + `src/game/transit/busRoutes.json` | The real Triton Transit loops and stops (GTFS), matched to the kerb lane of our roads. Rerun it after `build_road_alignments.mjs`. |
| `src/game/npcChat.ts` | `generateNpcPersona()`, `OpenRouterNpcChatClient` — UCSD NPC personas, quick prompts, custom messages, OpenRouter API integration (`localStorage` key/model), and offline UCSD fallbacks. |
| `src/game/bystanders.ts` + `localTalk.ts` | People placed by a world module, such as pilots, cafe guests, bathers and surfers on the sand. A `Bystander` gives them a name, turns them to the player and stops walkers during a talk. `localTalk.ts` holds what each kind says. Set `who` on an `Extra` in `coast/folk.ts` to choose the kind. |
| `src/game/story/` | Quest engine, quest data, cast, places, save and director for the *Low Tide* story. See [docs/story.md](docs/story.md). |
| `src/game/landmarkDiscovery.ts` | `LandmarkDiscovery` pays `+$25` the first time the player nears a building or artwork. |
| `src/game/audio.ts` | `CampusAudio` — zero-asset WebAudio synthesizer (footsteps, surf by distance and wave, skateboard wheel noise, scooter hum, jump/land, portal ping, landmark chime, quest cues and the sounds the story asks the player to listen to, `[M]` mute). |
| `src/ui/story/` | Story interface: tracker, conversation panel, prompts, journal, act cards, phone viewfinder, code, retry and ending panels. |
| `src/boot.ts` + `src/ui/loading/` | First code on the page: opens the loading screen, then imports `src/main.ts`. `loadingScreen.ts` names the stages and moves the bar, `view.worker.ts` draws a small campus model in plain WebGL on its own thread (building the world blocks the page), and `shots.ts` holds its camera moves. `trouble.ts` words every failure (`loading.fail({ kind })` shows it, stops the build at its next pause and offers Reload), and notices when the browser killed the page last time, so that a phone asks before loading again. Any new way to fail must go through `loading.fail`. The model grows with the real stages (`onStage` of `buildUcsdWorld`). Safari queues the worker's frames until the page is free and frees nothing while it is busy, so the worker waits for `seen` and the build awaits `rest` often, which also makes Safari collect its garbage (`sweep`). Loading once took 13 GB there; measure in Safari, not only Chrome. |
| `scripts/build_loading_model.mjs` | Writes that model, `public/data/loading_model.json.gz`. Rerun it after moving a building or a road. |
| `src/ui/startCamera.ts` | Camera of the start screen. It carries on `arrival` from `loading/shots.ts`, so the loading model fades into the real campus at the same pose, then tours the views in `SHOTS`. |
| `src/ui/changelog.json` + `changelog.ts` | The updates. The start screen lists the `highlights` of the latest three releases and opens all of them; they are also below the controls. Add a line in plain words, with the GitHub names of those who made it, for every change a player would notice. |
| `src/ui/startScreen.ts` | Start screen. Free roam is the large button and the Enter key; Story (marked Alpha), New story and Controls are below it. |
| `src/ui/credits.ts` + `contributors.json` | The Credits page, on the start screen and below the controls. Contributors add themselves if they want to; never add someone who has not asked. |
| `src/ui/campusMapModal.ts` | `CampusMapModal` — interactive pannable/zoomable 1:1 campus map (`[G]` or click radar) with DEM contours, OSM footprints, hover tooltips (including Lidar heights & tree species), live bug report pins, GPS waypoint placement, and Fast Travel. |
| `src/ui/bugReportPanel.ts` & `src/ui/bugReportClient.ts` | `BugReportModal` & `BugReportClient` — `[B]` in-game & `[G]` map-pin bug reporting with live canvas screenshots persisted to `/api/bug-reports` (`data/bug_reports.json`). |
| `src/world/surveyDataLoader.ts` | Preloads `public/data/ucsd_dem_1m.bin.gz` (1m USGS bare-earth DEM) and `public/data/ucsd_trees.json` (~8,500 real-species trees) before world generation. |
| `src/world/libraryWalk.ts` | Library Walk’s 6 ft class-year stones on the survey pads, lamp positions, banners, hedge and the Price Center fountain. The stones follow the 1 m DEM. |
| `src/world/buildingPipeline/{catalog.json,recipe.ts,recipes.json,reviewViews.json,runtime.ts}` | Parametric exterior building recipe schema, catalog, runtime `InstancedMesh` + OBB builder (`from`/`to` endpoints, `envMap` glass, stairs/ramps/galleries/octagons), and live applied recipes. |
| `scripts/vggt_to_recipe.py` | RANSAC ground-leveling, OSM `way/159385495` alignment, VGGT color/texture sampling, and metric parametric seed fitting from raw/clean VGGT-Omega `.glb` clouds. |
| `scripts/building_pipeline.mjs` & `scripts/capture_building_draft.mjs` | Building authoring CLI (`plan`, `revise`, `iterate`, `validate`, `apply`, `--start-proposal`, `--geometry` 2 m `.glb` slicing, `--reasoning max`) and headless Chrome `?buildingDraft=` capture harness. |
| `scripts/evaluate_map.mjs` | Automated campus gate checking TypeScript/Vite build, 1 m DEM elevation accuracy, pilot portal walkability (`checkApproach`), building heights, traffic routes, and satellite textures. |
| `src/ui/hud.ts` | `CampusHud`: minimap with clock and district (click or `[G]` for the map), ways of moving, key prompts, notices (`showToast(title, text, 'info' \| 'good' \| 'warn')`), passer-by chat and the controls sheet. |
| `src/ui/touch.ts`, `touchControls.ts`, `touch.css` | Play by touch. The page has the class `touch` while fingers are in use (`isTouch()`), and a mouse or keyboard takes it away. `TouchControls` has the stick, looking, pinching and the round buttons, laid out as in Roblox: jump in the right corner, ways of moving along the bottom. Buttons and prompts send the same key events as a keyboard (`sendKey`), so a new prompt `<span><kbd>E</kbd>Talk</span>` in a `.key-prompt` can be tapped without more code. Name keys in help text only when `isTouch()` is false. A second finger makes no `click`: listen for `pointerdown` on anything used while walking. |
| `scripts/touch_check.mjs` | Plays the game in an emulated phone with real touches, portrait and landscape: `node scripts/touch_check.mjs [screenshot folder]`. Run it after changing the HUD, prompts, panels or controls. |
| `src/ui/startup.css` | Shared look of the interface: font, colour tokens, `.tape` strips, buttons, keys and the focus ring. Text over the campus sits on `.tape`; longer reading uses `.sheet` (right edge), `.strait` (across the screen) or `.talk` (bottom band) from `gameUi.css`. Nothing floats, so no rounded cards, shadows or `backdrop-filter`. Pink is the main story, orange a side quest and blue a choice, on screen and in `mapPalette.ts`. |

---

## 3. Adding New Buildings, Roads, Stuart Artworks & Terrain Features

### Adding a Standard Building
1. Append a `BuildingSpec` entry to `BUILDINGS` in `src/world/campusData.ts`:
   - Choose `coord` using real WGS84 `{ lat, lon }` (check alignment with `geoToWorld` or existing neighbors).
   - Pick `style`: `'brutalist' | 'stucco_modern' | 'glass_tech' | 'coastal_wood' | 'athletic_metal' | 'residential_tower' | 'midcentury_modern'`.
   - Attach one or more `DoorPortalSpec` entries via the `portal(buildingId, suffix, label, localOffset, facingYawRad)` helper.
     - `localOffset` is `[x, y, z]` in **building-local meters** before `rotationDeg` is applied; place entrance portals ~`0.5m` outside the wall (`width/2 + 0.5` or `depth/2 + 0.5`) so the mat lies clear of the wall. Set `floorY` when the floor outside the door is a deck, a porch or a sunken court and not the ground.
2. If the building footprint sits on sloping terrain and needs a flat foundation, add a `pad` (or `polygon`) feature to `src/world/terrainSculpt.json` (see §3a).
3. `LandmarkDiscovery` (`src/game/landmarkDiscovery.ts`) and `CampusHud` (`src/ui/hud.ts`) automatically pick up entries in `BUILDINGS` for landmark discovery and radar footprints.

### Adding a Custom Landmark Building
1. Add the new `LandmarkKind` literal to `src/types/world.ts`.
2. Write a dedicated `buildMyLandmark(spec, baseY, textures): LandmarkBuildResult` in `src/world/landmarks.ts` (pushing `ColliderBox` entries for walls/ramps/walkable terraces and pushing any window `MeshStandardMaterial`s into `emissiveMaterials` so they glow at night).
3. Wire it in `buildLandmarkBuilding` inside `src/world/landmarks.ts`.
4. Set `landmarkKind` on the building in `src/world/campusData.ts`.

### Adding Roads, Walkways, or Trolley Spurs
- Append a `PathSpec` to `PATHS` in `src/world/campusData.ts` with `surface: 'asphalt' | 'red_paver' | 'concrete' | 'snake_slate' | 'trolley_track' | 'boardwalk'`.
- `CampusTrafficManager` (`src/game/traffic.ts`) compiles routes by `path.id`; for cars on a new path, include its `id` in `CampusTrafficManager`'s route lists. Walkers pick long paths by themselves; busy ones are in `MAIN_ROUTES` in `src/game/crowd/crowd.ts`.
- Roads are not hand-graded. After adding or moving one, set its kerb-to-kerb width in `WIDTHS` (and its route in `REROUTED` if the mapped line is wrong) in `scripts/build_road_alignments.mjs`, run that script (it reads `data/raw/osm_ucsd.json`), then run `node scripts/road_audit.mjs`. Do not add `corridor` sculpt features to fix a road.
- A divided road is two one-way roads, such as `north_torrey_pines_rd` and `north_torrey_pines_rd_northbound`.

### Adding Stuart Collection Artworks
1. Add the `kind` to `StuartArtworkSpec['kind']` in `src/types/world.ts` if introducing a new sculpture type.
2. Add the metadata entry to `STUART_ARTWORKS` in `src/world/campusData.ts`.
3. Add its `case` to `buildStuartArtwork` in `src/world/landmarks.ts`.

When a building or a district module already draws the work, use the kind `elsewhere` and skip steps 1 and 3. The entry then only puts it on the map and lets people find it, within `radiusMeters` (26 if left out).

### 3a. Sculpting the Terrain (agent workflow)
The ground is the 1 m lidar DEM. To change it (flatten a building pad, grade a walk or stair bank, dig a swale, raise a berm or a terrace), append a feature to `src/world/terrainSculpt.json`. No TypeScript edit is needed, and physics, foliage, paths and the mesh all pick it up.

| `op` | Use it for | Key fields |
| --- | --- | --- |
| `pad` | flat or gently graded shelf (building pad, plaza, field) | `center`, `halfSize:[hx,hz]`, `yawDeg`, `shape` (`rect`/`ellipse`), `y` (number, `'dem'`, `'dem10'`), `grade:[dy/dx,dy/dz]`, `blend` |
| `polygon` | flatten or plane-fit an arbitrary footprint | `ring:[[x,z],...]`, `y` (number, `'dem'`, `{plane:[[x,z,y]x3]}`), `blend` |
| `corridor` | grade along a road, walk, stair bank, swale | `points:[[x,z,y?],...]` (missing y = survey ground), `halfWidth`, `blend` |
| `mound` | add or dig (negative `height`) a smooth bump or basin | `center`, `radii:[rx,rz]`, `yawDeg`, `height`, `shape` (`cosine`/`gaussian`) |
| `grid` | ground measured after the lidar flight, as a packed grid of height differences | `patch` (a name in `groundPatches.ts`) |
| `plateau` | legacy elliptical foundation (blended together); prefer `pad` | `center`, `coreRx`, `coreRz`, `blend`, `y`, `strength` |

Every feature has a unique lowercase `id`, an optional `note`, and an optional `detail` (finest mesh spacing in metres under it, default 2; use 1 for sharp edges). Features apply in file order after the plateaus. Workflow:
1. `node scripts/terrain_sculpt.mjs probe <x> <z>` and `profile <x1> <z1> <x2> <z2>` to read the current ground (they also list which sculpt features touch a point).
2. Add the feature, then `node scripts/terrain_sculpt.mjs validate`.
3. `node scripts/terrain_sculpt.mjs map <minX> <minZ> <maxX> <maxZ> --out out.png [--res 1] [--base]` renders a hillshade with 0.5 m contours and red feature outlines; `--base` omits sculpt so you can diff.
4. `node scripts/capture_terrain_views.mjs <dir> id=x,y,z,tx,ty,tz@fov` for in-game screenshots, then re-run `node scripts/evaluate_map.mjs` (portal approaches must stay `reached: true`).
**Land-cover overrides:** where the aerial-derived splatmap misclassifies a spot (a mulched bank painted hardscape, a lawn painted scrub), add a rect to `src/world/splatOverrides.json` (`bounds:[minX,minZ,maxX,maxZ]`, `class`: `lawn|hardscape|sand|scrub|bed`) and run `build_land_cover.py`, then `build_planting.py`. For ground outside the land-cover window run `python3 scripts/apply_splat_overrides.py`. Row 0 of the splatmap is north. After `process_satellite_ucsd.py` regenerates it, run `clean_land_cover.py` and then this script again.

Mesh resolution is automatic (§2 `terrain.ts`): you do not list detail zones. Hand-fitted geometry that the DEM cannot describe (Geisel light courts) is still in `sampleSurveyElevation`; prefer a sculpt feature for anything new.

---

## 4. Building Interiors

Eleven interiors can be entered: LionTree Arena and the ten rooms in `src/interiors/sites.ts`. Follow [docs/interiors.md](docs/interiors.md) for a new room. It is laid out inside the real walls and drawn 100 m higher, which is what lets the windows show it.

### How Exterior Portals Work Today
1. `BuildingSpec.doorPortals` (`src/types/world.ts`) defines each doorway:
   ```ts
   export interface DoorPortalSpec {
     id: string;                 // e.g. 'geisel_south_forum'
     buildingId: string;         // e.g. 'geisel'
     label: string;              // e.g. 'Geisel Library Main Entrance (Forum Level)'
     localOffset: [number, number, number];
     facingYawRad: number;
     interiorSceneId: string;    // e.g. 'geisel_interior'
     spawnPointId: string;       // e.g. 'main_foyer'
     status: 'coming_soon' | 'ready';
   }
   ```
2. `placeDoorPortals` (`src/world/buildings.ts`) converts `DoorPortalSpec` into `DoorPortalWorld` (`worldPos`, `worldYawRad`). `buildDoorMats` (`src/world/doorMats.ts`) lays a mat with the building's name there, moved clear of the walls as drawn. Its edge lights up when the player is near. A `'ready'` door keeps its edge lit and has an "Open" board. Doors on stairs or steep ground have no mat, only the key prompt. Nothing floats or spins.
3. `StudentController.updateNearbyPortal` (`src/game/player.ts`) sets `state.nearbyPortal` within `4.6m` horizontal and `4.5m` vertical; pressing `[F]` fires `hooks.onPortalInteract(portal)`.
4. `src/main.ts` delegates `[F]` to `enterBuildingPortal(portal)` in `src/world/interiorBridge.ts`, and `InteriorStage` enters the room when there is one.

### Adding an Interior
Rooms listed in `src/interiors/sites.ts` need no code outside their folder, `sites.ts` and `catalog.ts`. The steps below are for a room that does not use `Room`, like LionTree Arena (`src/interiors/liontree/`). `InteriorStage` (`src/interiors/interiorStage.ts`) does the swapping, so a new room needs three things:
1. A module that returns an `InteriorCellHandle` (`src/world/interiorBridge.ts`): a `title`, the `group`, `colliders`, `exitPortals`, the spawn point, and `dispose()`. Everything is in world coordinates. The arena stands 100 m above its building, where nothing outdoors shows. Optional parts are `interact` for markers that are not the way out, such as seats, `hint` for a key worth pressing, `lighting` and `update`.
2. `registerInteriorCell({ interiorSceneId, load })` in `src/main.ts`, next to the arena. Use a dynamic `import()` in `load`, so the room costs nothing until someone goes in.
3. `status: 'ready'` and the `interiorSceneId` on the `DoorPortalSpec` in `src/world/campusData.ts`.

`StudentController.takeSeat` sits the player down. While they are inside, a save keeps the door outside (`StoryDirector.shelter`), and fast travel leaves the room first.

---

## 5. Graphics Pipeline

- **Post-Processing Chain** (`src/engine/renderer.ts`): `RenderPass` -> `EffectPass(SMAAEffect, BloomEffect, ToneMappingEffect[ACES_FILMIC], ColourGrade)`. `ColourGrade` (`src/engine/colourGrade.ts`) multiplies the picture by the `tint` of the current time of day. Keep the blue shade when changing it.
- **Day/Night & Window Glow** (`src/engine/lighting.ts`):
  - Edit `KEYFRAMES` in `src/engine/lighting.ts` to adjust sunrise (`~06:15`), noon (`12:30`), golden hour (`18:00`), or night (`20:30–05:00`) colors, fog distances, `tint`, and `windowEmissiveIntensity`.
  - Every lit window material collected in `world.emissiveWindowMaterials` automatically receives `lighting.windowEmissiveIntensity` each frame in `src/main.ts`.
- **Procedural Textures** (`src/engine/textures.ts`):
  - All 15 textures are deterministic (`mulberry32` PRNG) 512px/256px canvas textures—no external image assets required.

---

## 6. Build, Dev Server & Verification Commands

```bash
# Install dependencies
npm install

# Start Vite dev server (hot reload)
npm run dev

# TypeScript strict check only
npm run typecheck

# Full verification: TypeScript check + Vite production bundle
npm run build

# Preview production bundle locally
npm run preview
```

Expected clean verification: `npm run build` (`tsc --noEmit && vite build`) exits with code `0` and produces `dist/index.html` and `dist/assets/*.js`. After moving a story point, or a building, path or artwork near one, run `node scripts/story_playtest.mjs places trips`. Also run `node scripts/evaluate_map.mjs` (exits `0` when DEM, builds, all 6 pilot portal approaches, traffic routes, and textures pass).

---

## 7. VGGT-Omega Reconstruction & Building Pipeline Workflow

Building hero structures (e.g., Geisel Library) combines **VGGT-Omega 3D vision reconstruction** with the **parametric `buildingPipeline` recipe engine** so landmarks retain real-world proportions, sharp geometry, 24 h relighting, emissive night windows, and walkable colliders without baking raw photogrammetry lighting or noisy vertices into the runtime scene.

### Stage 1: Multi-View VGGT-Omega Reconstruction (Apple Silicon / MPS)
- **Model & Weights**: Official [`facebookresearch/vggt-omega`](https://github.com/facebookresearch/vggt-omega) `VGGTOmega` architecture paired with ungated `bfloat16` weights (`mlx-community/VGGT-Omega-1B-512-bf16` / `model.safetensors`, `2.29 GB`) converted from MLX channel-last conv layouts (`nn.Conv2d`: `(O, H, W, I) -> (O, I, H, W)`; `nn.ConvTranspose2d`: `(O, H, W, I) -> (I, O, H, W)`).
- **Hardware Envelope (16 GB M1 Pro)**: Run the aggregator in `bfloat16` on `mps` with `camera_head` and `dense_head` in `float32`. `8–16` images at `512 px` (`[14, 3, 592, 688]`) fit comfortably within `16 GB` unified memory (`~2.7 GB` allocated MPS tensors, `~12.1 GB` peak Metal driver pool, `~61 s` inference). Avoid feeding `> 20` frames simultaneously without chunking.
- **Usage Note**: Raw unprojected depth `.glb`/`.ply` outputs reflect baked photo lighting and glass reflection artifacts, so use VGGT-Omega outputs as metric geometric/palette evidence (or for organic Stuart sculptures) rather than dropping raw scans directly over architectural buildings.

### Stage 2: Metric Alignment, Palette Sampling & Seed Fitting (`scripts/vggt_to_recipe.py`)
1. Strips sky/overcast fringes and runs kNN statistical outlier removal (`SOR`) + RANSAC ground-plane leveling.
2. Auto-detects normalized vs. metric point scales and aligns yaw/scale against OpenStreetMap tower geometry (`data/raw/osm_ucsd.json`, `way/159385495`), writing `<building>_vggt_metric_clean.{ply,glb}`, `<building>_vggt_metric_views.png`, and `<building>_vggt_proposal.json`.
3. Samples sunlit concrete, soffit, plaza, and glazing clusters (`vggt-*` textures in `public/textures/building-library/` & `catalog.json`), and fits a structured cruciform/stepped parametric seed recipe (`max 180 parts`).
   ```bash
   python3 scripts/vggt_to_recipe.py \
     --glb <raw_or_metric_clean.glb> \
     --building geisel \
     --out-dir map-agents/building-runs/<run-dir>
   ```

### Stage 3: Recipe Geometry Rules (`src/world/buildingPipeline/`)
- An existing polygon shell can set `roofHeights` to one height above the shell base per vertex of the primary survey footprint, in footprint order. This fits the roof cap and fascia to the scan. Adjust authored skylights, trims, and facade parts to follow the fitted surface.
- **Y-Anchor Rules (`runtime.ts`)**:
  - `walkable-slab`, `octagon-slab`, and `gallery`: `position[1]` is the **top** walkable surface (`centerY = -height / 2`).
  - `solid-wall`, `octagon-solid`, `octagon-glass`, `glass-panel`, `trim-strip`, `fabric-awning`, `round-column`, `concrete-bent`, `steel-beam`, `stair-flight`, and `walkable-ramp`: `position[1]` is the **bottom** Y (`stair-flight` / `walkable-ramp` climb `+Y` along local `+Z`).
- **Prefer 3D `from` / `to` Endpoints**: Any `box` or `column` asset (`concrete-bent`, `steel-beam`, `solid-wall`, `trim-strip`, `round-column`) accepts `"from": [x1, y1, z1]` and `"to": [x2, y2, z2]` (`recipe.ts` + `runtime.ts`), computing the midpoint, twist-free radial orientation, exact span length, and 3-segment OBB colliders automatically—avoiding `YXZ` Euler trig mistakes (`pitch`/`roll`/`yaw`).
- **Grounding (`groundProfile`)**: `position[1]` is measured from the **ground at the site origin**, not from the paving under a part. Campus sites slope (Price Center East drops to −7.3 m relative to its datum), so a solid part whose bottom stops at `Y=0` visibly hovers. Every pipeline request now carries `groundProfile` (`datumMetersAboveSea`, `minOffsetMeters`, `maxOffsetMeters`, sampled 9×9 across the site) and both the builder and evaluator are told to carry solid bottoms at least `abs(minOffsetMeters) + 0.5` below `Y=0`.
- **Shaded Glazing**: `runtime.ts` binds `getVehicleMaterialLibrary().vehicleTextures.envMap` (`envMapIntensity: 1.25`) to glass materials so shadowed curtain bands under deep overhangs reflect coastal sky instead of rendering black.

### Stage 4: Iterative VLM Critique, Validation, & Live Application (`scripts/building_pipeline.mjs`)
Always seed revisions from a metric/VGGT proposal (`--start-proposal`) rather than `--replace-shell` from scratch, pass `--geometry <clean.glb>` so the model sees explicit 2 m elevation slice widths (`geometrySummary`) rather than 2D images alone, and keep `--reasoning max` enabled (openRouter uses `max_tokens: 65536` with fallback across `max -> xhigh -> high` reasoning effort so long CoT doesn't truncate JSON).

```bash
# Single max-reasoning revision seeded from a VGGT-fitted recipe (writes draft only)
node scripts/building_pipeline.mjs revise \
  --building geisel \
  --start-proposal map-agents/building-runs/<run>/geisel_vggt_proposal.json \
  --geometry map-agents/building-runs/<run>/geisel_vggt_metric_clean.glb \
  --reasoning max --model deepseek/deepseek-v4.1-flash-1017 --json-mode \
  --reference <photo1..6> --out map-agents/building-runs/<run>/revised-proposal.json \
  --brief "<focused structural/detail changes>"

# Multi-pass closed loop (renders via headless Chrome + Metal on macOS)
node scripts/building_pipeline.mjs iterate \
  --building geisel --start-proposal <seed.json> --geometry <clean.glb> \
  --reasoning max --model deepseek/deepseek-v4.1-flash-1017 --json-mode --passes 2 \
  --views <views.json> --reference <photo1..6> --out map-agents/building-runs/<run> \
  --brief "<revision brief>"

# Validate against site bounds & catalog, then apply to src/world/buildingPipeline/recipes.json
npm run building -- validate --proposal <proposal.json>
npm run building -- apply --proposal <proposal.json>

# Verify full build and campus portal walkability
npm run build && node scripts/evaluate_map.mjs
```

- Draft captures (`scripts/capture_building_draft.mjs`) use `http://127.0.0.1:<port>/?buildingDraft=<token>` with `--use-angle=metal` on macOS (`~45 s` per view, `150 s` process timeout) and SwiftShader fallback on Linux; `npm run building -- apply` enforces a matching `baseHash` against `BUILDINGS` and current `recipes.json` state.
- A review camera can list 1-based `references` indices to pair its screenshot with specific source images. To resume an interrupted `iterate` command, rerun it with the original options and output directory plus `--resume`. Completed renders and model replies are read from that directory.
- Add `--backend opencode-session --model 'openrouter/~deepseek/deepseek-flash-latest'` to let a single OpenCode session build and review consecutive drafts. It receives fresh in-game captures after every accepted revision. The session ID is checkpointed alongside the proposals, and the last pass reviews the final render.
- When replacing a curated landmark in `PILOT_MODELS` with `shell: "recipe"`, verify `scripts/evaluate_map.mjs` checks `building_recipe_<id>` and that all `doorPortals` in `campusData.ts` remain clear of stairs/slabs (`reached: true`).

## Photo-referenced campus design

For exterior or public-space work based on reference photos, follow the [photo-referenced campus design skill](skills/photo-referenced-campus-design/SKILL.md). It covers measured feature fitting, entrances, ground surfaces, and matched visual checks before publishing.

## Live world inspection

Use [the world inspection commands](docs/world-inspection.md) to keep one game session open while editing. Pick a mesh to find its source, probe a terrain or deck grade, and walk proposed routes with player physics. Run `node scripts/world_lint.mjs --area geisel|sixth|marshall` for an area report. Add `--out <directory> --screenshots <count>` to capture cropped views for findings.

## Surveyed building specs

Catalyst, Kaleidoscope, Mosaic and Tapestry use [declarative building specs](docs/building-specs.md). The survey mesh commands compile facade profiles, entrances and collision into the existing GLB asset format.

## Authored districts

Marshall (Cognitive Science and Communication), Muir, Revelle, Warren, Scripps, central campus, Pepper Canyon, health sciences, north campus, Theatre District and east side (La Jolla Village, the Aventine and Scripps Memorial) exteriors live in `src/world/districts/<id>`. `facades` maps a building ID to a builder that replaces its generic shell, using the plan-space footprint, wall edges and instanced batch in [facadeKit.ts](src/world/districts/facadeKit.ts). `buildLandscape` adds outdoor objects in world coordinates. A survey GLB or a recipe with `shell: "recipe"` takes precedence over a facade for the same ID. The houses west of North Torrey Pines Road and the plainer campus halls are data in `districts/westMesa/*.json`, drawn by `mass.ts` with colours in the vertices so that a map square shares one mesh per surface. The data must never hold names or house numbers. See [the west mesa sources](map-agents/areas/west_mesa/refs/SOURCES.md).

## Open source rules

The repository is public. Never commit reference photographs, plans or renders: git ignores images in `map-agents/`, and `refs/SOURCES.md` records where each came from. Add every new asset or data source to `CREDITS.md`, and use only code and assets whose license allows it. No university logos. Keep the "unofficial" footer on the loading and start screens.

Raw survey files and photogrammetry stay out of the repository. A few scripts that rebuild published data need them and only run on a maintainer's machine. The game and `npm run build` don't.

## Commit cadence

Commit regularly at coherent, verified milestones. Use scoped Conventional Commit subjects such as `feat(world): connect the Geisel garden stairs`, `fix(terrain): align the landing with the path`, and `docs(agents): document the inspection workflow`.
