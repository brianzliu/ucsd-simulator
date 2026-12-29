# Inspect the world in a live session

Run `node scripts/world_live.mjs` from the repository root. It starts a localhost Vite server and a headless Chrome tab, then keeps the same campus scene loaded for successive commands. Use Node 22 or newer. Set `CHROME_PATH` if Chrome or Chromium is installed outside its usual location. Pass optional viewport dimensions after the script name.

Once the script prints `{"ready":true,...}`, send one JSON object per line. Replies are JSON lines with `ok` and either `result` or `error`. Add an optional `id` to correlate each reply with its command.

```jsonl
{"op":"cam","position":[9,6,83],"target":[7,4,34],"fov":56}
{"op":"shot","out":"/tmp/geisel-approach.png","grid":true,"labels":true,"colliders":true}
{"op":"pick","x":635,"y":350}
{"op":"probe","x":6.5,"z":77,"ceiling":5}
{"op":"walk","points":[[6.5,77],[6.5,69],[6.5,55],[6.5,45]]}
{"op":"reload"}
{"op":"quit"}
```

Positions and distances use world metres. Camera vectors use `[x,y,z]` and screen coordinates use pixels from the top-left of the **full** viewport. `shot` takes the same camera options as `cam` and can crop with `"clip":{"x":320,"y":180,"width":640,"height":400}`. The overlays persist until toggled off. The grid labels X/Z coordinates, labels identify portals, and outlines identify walkable (green) and obstructing (orange) colliders.

A camera or screenshot command can also set the time with `"hour":21`, leave out parts of the scene by group or mesh name with `"hide":["ucsd_foliage"]`, and use `"final":true` to draw through the game's own post-processing. Use that last option for night views. Add `"seconds":40` to run the world clock to that moment, which moves waves and surfers, and `"follow":"surfer_0"` to measure `position` and `target` from a moving object. `{"op":"perf"}` reports frame time, triangles, mesh count and load time for the current camera.

`pick` raycasts against visible meshes and returns the source tag, source file when available, position, world normal, geographic coordinates, material and optional instance index. Precise tags link to recipe parts, survey nodes or mapped paths. Some assets share a tag at module or building level. Since it uses mesh geometry, the ray can hit a transparent surface. `probe` gives survey, sculpted and final terrain heights plus the walkable surface. Probes and terrain picks list which sculpt features affect the coordinates. Use the probe's `ceiling` to distinguish overlapping decks. `walk` uses game physics in a straight line between each pair of waypoints without jumping. Provide a three-dimensional waypoint as `[x,y,z]` or `{"x":1,"z":2,"y":3}` when the tested route must reach a particular level.

After editing a source file, use `reload` to load the updated world in the same tab. It keeps the last camera and overlays. A camera move or screenshot only redraws the current scene. End with `quit` or close stdin to shut down the tab and server.

For scripted use, import `openWorldSession` from `scripts/world_live.mjs`, call `session.request(command)` and close it in a `finally` block. The browser bridge is available as `window.ucsdWorld(command)` under the dev-only `?worldInspect=1` flag. File capture and reload are handled by the CLI.

## Check an area

```sh
node scripts/world_lint.mjs --area geisel --out /tmp/geisel-review --screenshots 5
node scripts/world_lint.mjs --bounds=-565,16,-274,179 --limit 15
```

Area presets cover Geisel, Sixth and Marshall. Bounds are `minX,minZ,maxX,maxZ`, in metres. Use `{"op":"lint","bounds":[-59,-44,89,94],"limit":15}` to check an area in an open session.

The checker walks entrance approaches and known stair routes with player physics. It also reports walkable collider edges with drops and samples meshes for ground intersecting paving, near-coplanar paving and large opaque wall faces. Prop checks use collider heights. Each finding identifies a source tag and world coordinates. `--out` writes a JSON report and `--screenshots` adds cropped views for the first findings.

Treat the geometry findings as review leads. Intentional layers, windowless service walls and colliders that simplify irregular walkable surfaces can flag. The checker samples known surfaces and routes, so a clear report applies to those checks. Use `--strict` to exit with an error when findings remain. On a heavily loaded machine, set `WORLD_LIVE_TIMEOUT_MS` (normally 40000 ms, or 180000 ms for a whole-area audit) to give each browser command longer before it times out.

## Check that people can get there

```sh
node scripts/walk_check.mjs
node scripts/walk_check.mjs --bounds=-565,200,-430,360 --only=door,climb --out=/tmp/walks.json
```

It walks every footpath, then looks for a way on foot from the paths to every door, stair, ramp and sloping bridge, without jumping. It lists footpaths with something across them, doors and stairs that cannot be reached, and stairs with hardly any room at the top. The whole campus takes some minutes. It exits with an error when a door cannot be reached. It needs no browser: `scripts/world_solids.mjs` builds the campus in Node in about 20 seconds, with blank pictures. Use `--walk="64,173 74,1.5,174"` to try one route.
