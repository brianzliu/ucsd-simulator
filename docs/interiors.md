# Building interiors

A room lives in `src/interiors/<site>/`: `site.ts` says which campus doors lead in and which windows show it, and `index.ts` exports `open(visit)`, which builds it. `src/interiors/sites.ts` and `catalog.ts` list every room. LionTree Arena is older and stands apart.

## The rule that makes the windows work

Lay a room out inside the real walls of its building, at true size. `new Room(SITE, { x, y, z, yaw })` puts the origin of the room at a point on the campus map; the room is then drawn 100 m higher (`LIFT`), out of sight. Moved straight down, it must fit the building: doors behind doors, glass behind glass, floors at the height of the floors outside.

What a passer-by sees through a pane is then one of two things (`src/interiors/windowViews.ts`):

- Within about 30 m on a computer, the real room, drawn by a second camera 100 m up (`liveRoom.ts`). One room at a time.
- Farther off, and on the Light setting (the usual one on phones), a picture. It is taken a few metres outdoors with the wall cut away (`standpoint` in `site.ts`) and hangs behind the glass like a backdrop, `deep` metres back (6 if left out), so the room moves against the window frames. Straight lines stay straight from everywhere. Use one view for every 6 to 15 m of glass and one for each storey. Wrap the list in `flatViews` where a view goes round a corner: each flat run of glass needs its own picture.

Geisel's tower is the exception. `like` lets floors 4, 5, 7 and 8 share the pictures of floor 6, which are taken from inside (`inside`) with the distance to everything. Those smear near the glass, so use them only for windows seen from afar.

`live` on a site changes the 30 m. Coated glass only gets the real room at that range after dusk.

`panes` are flat rectangles 1 to 3 cm in front of the glass as drawn, from left to right as seen from outside. Leave out mullions thicker than about 10 cm. `clear` is how much of the room gets through by day. Mirrored glass, as at Geisel, needs about 0.05: by day it shows the sky, after dark the room.

From inside, `room.outlook(x, y, z)` gives a material for the window panes. Put the point just outside the glass, outdoors of every wall it serves: a wall with the point behind it gets no live view, and its panes go white below the horizon. Two or three for a room are plenty.

- The campus is photographed from that point as the player walks in, with the distance to everything (`outlook.ts`). Each pane follows the line of sight into the photograph, so it shifts as the player moves. People and vehicles are left out, because they would stand still.
- On a computer, above the Light setting, what is within about 60 m is drawn for real through the glass, with people passing (`liveOutside.ts`). That happens only while a window is in view, only over the glass, and for at most three walls of glass at once. The photograph shows the rest. An outlook used on more than three walls, such as a round bay, keeps the photograph alone, so give each straight front its own.

While the player is inside, the campus is never drawn as a whole.

## Building a room

- `Room` (`room.ts`): `box`, `block`, `wall`, `bar`, `round`, `sheet`, `board`, `stairs`, `thing`, `solid`, `ground`, `people`, `walkers`, `scene`, `spot`, `seat`, `lift`, `door`, `outlook`, `moving`, then `open`.
- `finishes.ts`: materials laid out in metres, so they never stretch. Make each once and reuse it: every pair of shape and material is one draw.
- `furniture.ts`: chairs, tables, sofas, shelves of books, counters, computers, plants, bins, rails, signs.
- Use no `THREE.Light`. Changing the number of lights makes every shader compile again. The light comes from `open(from, { ... })`; fittings are emissive (`lamp`). Ceilings and walls cast no shadows, because the main light comes from above.
- Repaint a canvas during the game only after `markRedrawn` (`src/engine/canvasRelease.ts`).

Close every edge: the ground is 100 m below. Keep walls and furniture under 150 draws and 300,000 triangles. People count on top of that and lose detail with distance (`Room.open`), so a full room can draw about a million.

`open` is asynchronous. Put `await pause()` between the parts of a room, so that no part takes longer than about 30 ms. Rooms are built while people walk past, and `LiveRoom` spreads the work over the frames.

While the player is inside, the campus is taken out of the scene (`InteriorStage`), and the streets stand still (`CampusTrafficManager.rest`) unless a window shows them.

## Tools

```sh
node scripts/interior_lab.mjs shots <site> <out> id=x,y,z,tx,ty,tz@60   # pictures, in the axes of the room; 3 s
node scripts/interior_lab.mjs plan  <site> <out.png> 2.2                # from above, cut at that height
node scripts/interior_lab.mjs check <site>                              # holes, doors and seats out of reach, draws
node scripts/interior_lab.mjs bake  <site>                              # the pictures for the windows, public/interiors/<site>
node scripts/interior_lab.mjs peep  <site> <out> view=x,y,z,tx,ty,tz@55%21   # the panes from campus coordinates, next to the real room
node scripts/interior_visit.mjs <out> %13 <door-id> ...                 # in and out by each door in the real game
```

Bake again after every change to a room. To see the windows in place on the campus, use `scripts/world_live.mjs` with `"final":true` and `"hour"` ([world inspection](world-inspection.md)). Scripts that load the campus wait for one another.
