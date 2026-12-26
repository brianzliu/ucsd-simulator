# Building interiors

A room lives in `src/interiors/<site>/`: `site.ts` says which campus doors lead in and which windows show it, and `index.ts` exports `open(visit)`, which builds it. `src/interiors/sites.ts` and `catalog.ts` list every room. LionTree Arena is older and stands apart.

## The rule that makes the windows work

Lay a room out inside the real walls of its building, at true size. `new Room(SITE, { x, y, z, yaw })` puts the origin of the room at a point on the campus map; the room is then drawn 100 m higher (`LIFT`), out of sight. Moved straight down, it must fit the building: doors behind doors, glass behind glass, floors at the height of the floors outside.

What a passer-by sees through a pane is then one of two things (`src/interiors/windowViews.ts`):

- Within about 30 m on a computer, the real room, drawn by a second camera 100 m up (`liveRoom.ts`). One room at a time.
- Farther off, and on the Light setting (the usual one on phones), a picture taken all round from the `eye` of a `RoomView`, with the distance to everything. Nothing that was hidden from the eye can be shown, so furniture close to the glass smears when seen from far to one side. Use one view for every 6 to 10 m of glass, with the eye 1.5 to 3 m inside, at head height, and keep tall or thin things 1.5 m away from it.

`panes` are flat rectangles 1 to 3 cm in front of the glass as drawn, from left to right as seen from outside. Leave out mullions thicker than about 10 cm. `clear` is how much of the room gets through by day. Mirrored glass, as at Geisel, needs about 0.05: by day it shows the sky, after dark the room.

From inside, `room.outlook(x, y, z)` gives a material for the window panes. The campus is photographed from that point as the player walks in. Put the point just outside the glass. Two or three for a room are plenty.

## Building a room

- `Room` (`room.ts`): `box`, `block`, `wall`, `bar`, `round`, `sheet`, `board`, `stairs`, `thing`, `solid`, `ground`, `people`, `walkers`, `scene`, `spot`, `seat`, `lift`, `door`, `outlook`, `moving`, then `open`.
- `finishes.ts`: materials laid out in metres, so they never stretch. Make each once and reuse it: every pair of shape and material is one draw.
- `furniture.ts`: chairs, tables, sofas, shelves of books, counters, computers, plants, bins, rails, signs.
- Use no `THREE.Light`. Changing the number of lights makes every shader compile again. The light comes from `open(from, { ... })`; fittings are emissive (`lamp`). Ceilings and walls cast no shadows, because the main light comes from above.
- Repaint a canvas during the game only after `markRedrawn` (`src/engine/canvasRelease.ts`).

Aim for under 150 draws and 600,000 triangles, and close every edge: the ground is 100 m below.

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
