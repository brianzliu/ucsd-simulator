/** The entrance hall behind the two-storey glass, its stair, and the commons under the gallery. */
import * as THREE from 'three';
import type { Room } from '../room';
import { CEILING, COAL, GOLD, NAVY, OAK, TEAL, TOP, type Kit } from './kit';
import { clusters, galton } from './exhibits';
import { banner, halftone, network, piece, plate, today } from './screens';
import { GLASS, PLACE, THICK, UPPER, WALL, X, Y, Z } from './site';

/** Inner faces of the walls round the north block, in the axes of the room. */
export const W = THICK, E = X(WALL.east) - THICK, N = THICK, NOTCH = [X(WALL.notch[0]) - THICK, Z(WALL.notch[1]) + THICK] as const, WING = Z(WALL.wingNorth), SOUTH = Z(WALL.tower[1]) - THICK;
/** Edge of the gallery, and the back of the room north of the hall. */
export const EDGE = 8.2, BACK = 11.5;
/** The stair climbs east along the wall of the seminar room. */
export const STAIR = { x0: EDGE - 21 * 0.29, z0: BACK + 0.2, z1: BACK + 2.3 } as const;
/** Way from the commons to the garden room, between the lift tower and the seminar hall. */
export const WAY = [X(WALL.tower[0]), 13.1] as const;

export function shell(room: Room, kit: Kit, outside: THREE.Material, above: THREE.Material, east: THREE.Material): void {
  const { white } = kit, half = [BACK, UPPER - 0.31] as const;
  const g = GLASS, west = WALL.west, corner = WALL.north + half[0] - 0.1, tower = WALL.tower[1];
  // West front: the seminar room, the loft over it, and the tall glass of the hall.
  kit.outer('w', west, WALL.north, corner, 0, half[1], [{ ...g.west, outlook: outside, panes: 5 }]); kit.outer('w', west, WALL.north, corner, half[1], TOP, [{ ...g.westUp, outlook: above, panes: 5 }]);
  kit.outer('w', west, corner, tower, 0, TOP, [{ ...g.entrance, outlook: outside, panes: 4, rows: [-2.3, -0.1] }, { a: g.above.a, b: g.above.b, y0: PLACE.y, y1: g.above.y1, outlook: outside, panes: 3, rows: [-2.3] }]);
  // Name board across the glass above the doors, as in the photograph of the entrance.
  room.box(kit.coal, 0.02, 0.14, 2.36, Y(g.above.y0) - 0.02, Z(g.above.a), Z(g.above.b));
  const doorZ = Z((g.door.a + g.door.b) / 2);
  for (const z of [Z(g.door.a), doorZ, Z(g.door.b)]) room.box(kit.steel, 0.1, 0.2, 0, 2.36, z - 0.05, z + 0.05);
  for (const side of [-1, 1]) { const z = doorZ + side * 0.52; room.box(kit.steel, 0.12, 0.18, 0, 0.26, z - 0.5, z + 0.5); room.box(kit.steel, 0.2, 0.25, 1.0, 1.05, z - 0.42, z + 0.42); }
  room.box(kit.coal, 0.35, 2.6, 0, 0.012, doorZ - 1.3, doorZ + 1.3);
  // North and east.
  kit.outer('n', WALL.north, west, WALL.notch[0], 0, half[1], [{ ...g.north, outlook: outside, panes: 4 }]); kit.outer('n', WALL.north, west, WALL.notch[0], half[1], TOP, [{ ...g.northUp, outlook: above, panes: 4 }]);
  kit.outer('e', WALL.notch[0], WALL.north, WALL.notch[1] + THICK, 0, TOP); kit.outer('n', WALL.notch[1], WALL.notch[0] - THICK, WALL.east, 0, TOP);
  kit.outer('e', WALL.east, WALL.notch[1], WALL.wingNorth, 0, half[1], [{ ...g.east, outlook: east, panes: 9 }]); kit.outer('e', WALL.east, WALL.notch[1], WALL.wingNorth, half[1], TOP, [{ ...g.eastUp, outlook: east, panes: 9 }]);
  room.box(white, E, E + THICK, half[1], TOP, WING, SOUTH + THICK, true);
  // The wall of the lift tower and what lies over the way south.
  room.box(white, W, WAY[0], 0, TOP, SOUTH, SOUTH + 0.2, true); room.box(white, WAY[0], E + THICK, half[1], TOP, SOUTH, SOUTH + 0.2, true);
  // Floors, ceilings and roof.
  room.box(kit.floor, 0, EDGE, -0.3, 0, BACK, SOUTH + 0.2, 'walk'); room.box(kit.floor, EDGE, X(WALL.east), -0.3, 0, 0, SOUTH + 0.2, 'walk'); room.box(kit.carpet, 0, EDGE, -0.3, 0, 0, BACK, 'walk');
  room.box(kit.ceiling, EDGE, E, CEILING, CEILING + 0.02, N, SOUTH); room.box(kit.tiles, W, EDGE, CEILING, CEILING + 0.02, N, BACK);
  room.box(kit.soffit, W, EDGE, TOP, TOP + 0.05, BACK, SOUTH); room.box(kit.ceiling, W, EDGE, TOP, TOP + 0.05, N, BACK); room.box(kit.ceiling, EDGE, E, TOP, TOP + 0.05, N, SOUTH);
  // The gallery floor and its edge.
  room.box(kit.slab, EDGE, E, CEILING + 0.02, UPPER - 0.01, N, SOUTH); room.box(kit.slab, W, EDGE, CEILING + 0.02, UPPER - 0.01, N, BACK);
  room.box(kit.rug, W, EDGE, UPPER - 0.2, UPPER, N, BACK, 'walk'); room.box(kit.floor, EDGE, E, UPPER - 0.2, UPPER, N, SOUTH, 'walk');
  room.box(white, EDGE - 0.04, EDGE, CEILING - 0.02, UPPER + 0.04, STAIR.z1 + 0.05, SOUTH); room.box(white, W, EDGE, CEILING, UPPER + 0.04, BACK, BACK + 0.04);
}

export async function lobby(room: Room, kit: Kit, pause: () => Promise<void>): Promise<void> {
  const { f } = kit, doorZ = Z((GLASS.door.a + GLASS.door.b) / 2);
  // Wall of light behind the doors, after the sign at the corner of the building.
  const wide = 7.1, tall = 6.1; room.box(kit.coal, 0.5, 0.5 + wide + 0.1, 0.3, 0.4 + tall, SOUTH - 0.08, SOUTH);
  kit.hang(halftone(wide, tall), 0.55 + wide / 2, 0.35 + tall / 2, SOUTH - 0.085, Math.PI, wide, tall, false);
  await pause();

  stair(room, kit);
  galton(room, kit, 7.1, STAIR.z1 + 0.1, 0);
  // Square column wrapped in a graph, up through the gallery.
  const column = 0.96, cx = EDGE + 0.1, cz = 18.6, sheet = network();
  room.solid(cx - column / 2, cx + column / 2, 0, TOP, cz - column / 2, cz + column / 2);
  for (let i = 0; i < 4; i++) { const yaw = i * Math.PI / 2, side = new THREE.Mesh(piece(i, 4).scale(column, TOP, 1), sheet); side.position.set(cx + Math.sin(yaw) * column / 2, TOP / 2, cz + Math.cos(yaw) * column / 2); side.rotation.y = yaw; room.group.add(side); }
  // Counter to stand at, along the edge of the commons.
  f.counter(EDGE + 0.1, 16.5, Math.PI / 2, 3, COAL, 0xe2dfd6, 0, 1.05, 0.62);
  for (const z of [15.5, 16.5, 17.5]) { f.stool(EDGE - 0.6, z, Math.PI / 2, OAK); f.stool(EDGE + 0.8, z, -Math.PI / 2, OAK); }
  f.laptop(EDGE, 1.05, 15.5, Math.PI / 2); f.cup(EDGE + 0.1, 1.05, 15.95); f.laptop(EDGE + 0.2, 1.05, 17.4, -Math.PI / 2, 0x3a3d42); f.books(EDGE + 0.1, 1.05, 16.6, 0.4, 2);

  // Rings of light on cords, as they hang outside under the teal ceiling.
  const hoop = new THREE.TorusGeometry(0.36, 0.022, 6, 32), glow = new THREE.TorusGeometry(0.345, 0.014, 5, 32);
  for (const [x, y, z, turn] of [[2.2, 4.9, 15.4, 0.4], [3.6, 5.5, 17.2, 1.5], [1.9, 5.3, 18.9, 2.4], [4.9, 4.7, 18.6, 0.9], [6.3, 5.4, 16.1, 2.9], [3.2, 4.5, 20.6, 1.9], [5.7, 5.1, 20.9, 0.2], [6.7, 4.6, 18.4, 1.2]] as const) {
    room.thing(hoop, kit.coal, x, y, z, turn, 1, false); room.thing(glow, kit.lamp, x, y, z, turn, 1, false);
    room.bar(kit.coal, [x, y + 0.36, z], [x, TOP, z], 0.012, false, false); room.round(kit.coal, x, TOP - 0.05, z, 0.14, 0.05, false, false);
  }
  kit.spots([1.4, 14.9], [7.2, 14.9], TOP, 4); kit.spots([1.4, 21.5], [7.2, 21.5], TOP, 4);

  // Seats by the glass, with the mural of the lecture hall for a view.
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.95, 48).rotateX(-Math.PI / 2), kit.carpet); rug.position.set(3.7, 0.006, 17); rug.receiveShadow = true; room.group.add(rug);
  f.sofa(5.5, 17, -Math.PI / 2, 3, NAVY); f.sofa(3.6, 15.5, 0, 2, TEAL); f.sofa(3.3, 18.5, Math.PI - 0.15, 1, GOLD); f.roundTable(3.6, 17, 1.0, OAK, 0, 0.4); f.books(3.45, 0.4, 16.85, 0.6, 3); f.cup(3.85, 0.4, 17.2);
  kit.plant(5.3, 15.3, 2.1, 0); kit.plant(2.2, 18.5, 1.7, 0);
  const roll = banner(); for (const z of [doorZ - 1.75, doorZ + 1.62]) { kit.hang(roll, 0.62, 1.06, z, Math.PI / 2, 0.84, 1.98, false); room.box(kit.steel, 0.5, 0.74, 0, 0.07, z - 0.44, z + 0.44); room.box(kit.coal, 0.6, 0.612, 0.07, 2.06, z - 0.42, z + 0.42); }
  room.people('lobby', [
    { at: { u: 5.4, v: 16.34 }, heading: -Math.PI / 2, kind: 'studying', seat: 0.42, pose: 'laptop' }, { at: { u: 3.27, v: 15.6 }, heading: 0, kind: 'studying', seat: 0.42, chat: true }, { at: { u: 3.32, v: 18.4 }, heading: Math.PI - 0.15, kind: 'studying', seat: 0.42, chat: true },
    { at: { u: EDGE - 0.6, v: 15.5 }, heading: Math.PI / 2, kind: 'studying', seat: 0.76, pose: 'laptop' }, { at: { u: EDGE + 0.8, v: 17.5 }, heading: -Math.PI / 2, kind: 'studying', seat: 0.76, pose: 'laptop' }, { at: { u: 6.6, v: 15.3 }, heading: 2.9, kind: 'visitor', pose: 'think' },
  ]);
  room.seat(5.4, 0, 17.66, -Math.PI / 2, [4.8, 18.8], 0.42, 'Sit by the glass');
  room.seat(EDGE - 0.6, 0, 17.5, Math.PI / 2, [EDGE - 1.2, 17.5], 0.76);
  await pause(); commons(room, kit);
}

function stair(room: Room, kit: Kit): void {
  const { f } = kit, { x0, z0, z1 } = STAIR, middle = (z0 + z1) / 2, wide = z1 - z0;
  room.stairs(kit.floor, x0, 0, middle, Math.PI / 2, wide, UPPER);
  // Boarded side, with a shallow seat under the flight.
  const side = new THREE.Shape([new THREE.Vector2(x0 - 0.05, 0), new THREE.Vector2(EDGE, 0), new THREE.Vector2(EDGE, UPPER + 0.12), new THREE.Vector2(x0 - 0.05, 0.2)]);
  for (const z of [z1, z0 - 0.06]) { const wedge = new THREE.Mesh(new THREE.ExtrudeGeometry(side, { depth: 0.06, bevelEnabled: false }), z === z1 ? kit.wood : kit.coal); wedge.position.z = z; wedge.receiveShadow = true; room.group.add(wedge); }
  room.solid(EDGE - 0.02, EDGE, 0, CEILING, z0, z1);
  f.rail([x0, z1 + 0.03], [EDGE, z1 + 0.03], 0.02, UPPER, kit.clear, kit.steel); room.bar(kit.steel, [x0, 0.95, BACK + 0.1], [EDGE, UPPER + 0.95, BACK + 0.1], 0.045);
  room.box(kit.lamp, x0, EDGE, CEILING - 0.04, CEILING, BACK + 0.005, BACK + 0.03);
}

function commons(room: Room, kit: Kit): void {
  const { f } = kit, high = CEILING;
  // Seminar room 116 behind glass.
  room.box(kit.white, EDGE - 0.1, EDGE, 0, high, N, 2.4, true); kit.screen([EDGE - 0.05, BACK], [EDGE - 0.05, 2.4], 0, high, [[6.4, 8.0]]);
  kit.hang(plate('116', 'Seminar room'), EDGE + 0.012, 1.55, 2.1, Math.PI / 2, 0.24, 0.24, false); f.make('leaf', (k) => k.box(0.05, 2.3, 1.5, 0, 1.15, 0, 0xa98a62).box(0.06, 1.4, 0.2, 0, 1.35, 0.4, 0x23282c).box(0.12, 0.3, 0.03, 0, 1.05, 0.62, 0xb4b9bb), EDGE + 0.7, 0, 3.43, Math.PI / 2);
  room.solid(EDGE, EDGE + 1.45, 0, 2.3, 3.4, 3.47);

  // The screen that sorts points, at the end of the room.
  const end = NOTCH[1]; room.box(kit.navy, NOTCH[0], E, 0, high, end, end + 0.04); clusters(room, kit, (NOTCH[0] + E) / 2, 1.7, end + 0.07, 0, 3.1);
  room.solid(NOTCH[0] - 0.02, NOTCH[0] + THICK, 0, high, N, end);
  // Coffee in the nook beside it.
  f.counter(9.35, N + 0.36, 0, 2, 0x5c6a70, 0xe2dfd6, 0, 0.92, 0.62); f.make('coffee', (k) => k.box(0.42, 0.44, 0.4, 0, 0.22, 0, 0x2a2d31).box(0.3, 0.02, 0.3, 0, 0.06, 0.08, 0x9aa0a4).box(0.26, 0.1, 0.02, 0, 0.34, 0.2, 0x6db3b0).post(0.06, 0.05, 0.13, 0, 0.07, 0.08, 0xe9e4da, 10), 9.7, 0.92, N + 0.3); f.cup(9.0, 0.92, N + 0.4); f.cup(8.85, 0.92, N + 0.3, TEAL); f.bins(9.4, 2.3, Math.PI);
  room.box(kit.wood, 8.4, 10.3, 1.6, 1.64, N, N + 0.28); f.books(8.8, 1.64, N + 0.15, 0, 4); kit.plant(10.05, 2.6, 1.3, 0);

  // Booths along the windows.
  for (const [i, z] of [6.4, 9.5, 12.6].entries()) {
    const tone = [TEAL, NAVY, GOLD][i];
    for (const k of [-1, 1]) f.make(`booth${tone}`, (b) => b.box(2.0, 0.34, 0.62, 0, 0.27, 0.06, tone).box(2.0, 1.02, 0.14, 0, 0.61, -0.3, tone, -0.05).box(2.0, 0.1, 0.64, 0, 0.05, 0, COAL), E - 1.25, 0, z + k * 1.05, k < 0 ? 0 : Math.PI);
    for (const k of [-1, 1]) { room.solid(E - 2.25, E - 0.25, 0, 1.12, z + k * 1.05 - 0.38, z + k * 1.05 + 0.38, { tag: 'furniture' }); room.ground(E - 1.25, 0, z + k * 1.05, 2, 0.75); }
    f.table(E - 1.25, z, 0, 1.7, 0.72, 0xe2dfd6, COAL); kit.ring(E - 1.25, high - 0.55, z, 0.8); for (const s of [-0.35, 0.35]) room.bar(kit.coal, [E - 1.25 + s, high - 0.55, z], [E - 1.25 + s, high, z], 0.012, false, false);
  }
  f.laptop(E - 1.7, 0.74, 6.2, 0); f.laptop(E - 0.9, 0.74, 6.65, Math.PI, 0x3a3d42); f.cup(E - 1.3, 0.74, 6.4); f.laptop(E - 1.6, 0.74, 9.7, Math.PI); f.books(E - 0.8, 0.74, 9.5, 0.3, 3); f.tray(E - 1.5, 0.74, 12.45, 0);
  // A long table in the middle, and paths of light over it.
  f.table(10.4, 9.2, Math.PI / 2, 4.2, 1.0, OAK, COAL); for (const z of [7.8, 9.2, 10.6]) { f.chair(9.62, z, Math.PI / 2, TEAL); f.chair(11.18, z, -Math.PI / 2, 0x5d6b73); } f.laptop(10.2, 0.74, 7.8, Math.PI / 2); f.laptop(10.62, 0.74, 10.6, -Math.PI / 2, 0x3a3d42); f.cup(10.5, 0.74, 9.4, TEAL); f.books(10.3, 0.74, 9.8, 1.2, 2);
  for (const z of [5.6, 9.2, 13.6, 17.2, 20.9]) { kit.ring(10.4, high, z); if (z > 13) kit.ring(E - 1.6, high, z); }
  // The day's programme, a low bed of plants across the room, and a second place to sit.
  kit.hang(today(), E - 0.03, 1.55, 18.6, -Math.PI / 2, 0.92, 1.64);
 
  f.sofa(13.9, 16.2, -Math.PI / 2, 2, TEAL); f.sofa(11.2, 16.2, Math.PI / 2, 2, NAVY); f.roundTable(12.55, 16.2, 0.8, OAK, 0, 0.4); f.cup(12.7, 0.4, 16.3); room.box(kit.rug, 10.9, 14.2, 0, 0.012, 14.9, 17.5);
  f.make('bed', (k) => k.box(2.9, 0.5, 0.44, 0, 0.25, 0, OAK).box(2.8, 0.02, 0.36, 0, 0.5, 0, 0x3a2c20), 12.75, 0, 14.35); room.solid(11.3, 14.2, 0, 1, 14.13, 14.57, { tag: 'furniture' }); for (let i = 0; i < 5; i++) f.plant(11.6 + i * 0.58, 14.35, 1.3, 0.2, 0x3a2c20);
  room.people('commons', [
    { at: { u: E - 1.7, v: 5.42 }, heading: 0, kind: 'studying', seat: 0.44, pose: 'laptop' }, { at: { u: E - 1.6, v: 10.48 }, heading: Math.PI, kind: 'studying', seat: 0.44, pose: 'laptop' },
    { at: { u: 13.8, v: 15.87 }, heading: -Math.PI / 2, kind: 'studying', seat: 0.42, pose: 'sitPhone' }, { at: { u: 9.62, v: 7.8 }, heading: Math.PI / 2, kind: 'studying', seat: 0.45, pose: 'laptop' }, { at: { u: 11.18, v: 10.6 }, heading: -Math.PI / 2, kind: 'studying', seat: 0.45, chat: true }, { at: { u: 9.62, v: 10.6 }, heading: Math.PI / 2, kind: 'studying', seat: 0.45, chat: true },
  ]);
  room.seat(E - 0.9, 0, 11.62, 0, [E - 2.7, 12.6], 0.44, 'Take a booth');
}
