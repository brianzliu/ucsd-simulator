/** The seminar hall, Room 123, with its garden windows, and the two ways that lead past it. */
import * as THREE from 'three';
import type { Sitter } from '../../world/campusLife/pastimes';
import { seededRandom } from '../../game/people/wardrobe';
import { lamp } from '../finishes';
import type { Room } from '../room';
import { CEILING, COAL, NAVY, OAK, TEAL, type Kit } from './kit';
import { SOUTH, WAY, WING } from './lobby';
import { plate, slide } from './screens';
import { GARDEN_DOOR, GLASS, THICK, WALL, X, Z } from './site';

/** Inner faces of the hall. */
export const HALL = { x0: WAY[1] + 0.2, x1: X(WALL.wingEast) - THICK, z0: SOUTH - 0.5, z1: Z(WALL.garden) - THICK } as const;
/** Way in from the corridor, where the corridor ends, and where the corridor's own wall stands. */
const DOOR = [14.4, 16.6] as const, END = X(WALL.wingStep[0]) - THICK;

export function ways(room: Room, kit: Kit, garden: THREE.Material): void {
  const { f } = kit, high = CEILING, low = GLASS.wing, start = X(WALL.east) - THICK, z0 = WING + THICK, wall = HALL.z0;
  // East along the north side.
  room.box(kit.floor, X(WALL.east), END + 0.3, -0.3, 0, WING, wall + 0.1, 'walk'); room.box(kit.ceiling, start, END + 0.3, high, high + 0.02, WING, wall + 0.1);
  kit.outer('n', WALL.wingNorth, WALL.east - THICK, WALL.wingStep[0], 0, high, [{ ...low, outlook: garden, panes: 8 }]);
  room.box(kit.white, END, END + 0.3, 0, high, z0, wall + 0.1, true); kit.shut(END - 0.03, 0, (z0 + wall) / 2, -Math.PI / 2);
  kit.spots([start + 1.2, (z0 + wall) / 2], [END - 1.2, (z0 + wall) / 2], high, 8);
  for (const x of [19.5, 24.5]) { f.make('bench', (k) => k.box(1.9, 0.07, 0.4, 0, 0.42, 0, OAK).box(0.06, 0.39, 0.34, -0.75, 0.2, 0, COAL).box(0.06, 0.39, 0.34, 0.75, 0.2, 0, COAL), x, 0, z0 + 0.32); room.solid(x - 0.95, x + 0.95, 0, 0.46, z0 + 0.1, z0 + 0.52, { tag: 'furniture' }); }
  room.seat(24.1, 0, z0 + 0.34, 0, [24.1, z0 + 0.95], 0.44);
  f.make('bag', (k) => k.box(0.32, 0.42, 0.17, 0, 0.22, 0, 0x7a4038, -0.12).box(0.24, 0.2, 0.07, 0, 0.15, 0.12, 0x5f322c, -0.12), 25.6, 0, z0 + 0.3, 0.4);
  // South, between the lift tower and the hall.
  const [a, b] = WAY, z1 = Z(WALL.garden); room.box(kit.floor, a - 0.1, b + 0.1, -0.3, 0, SOUTH + 0.2, z1, 'walk'); room.box(kit.ceiling, a - 0.1, b + 0.1, high, high + 0.02, SOUTH, z1);
  room.box(kit.white, a - 0.2, a, 0, high, SOUTH, z1, true); room.box(kit.navy, a, a + 0.015, 0, high, z1 - 3.4, z1);
  for (const [z, name] of [[24.4, 'Stairs'], [26.3, 'Restroom']] as const) { kit.shut(a + 0.03, 0, z, Math.PI / 2); f.sign(name, a + 0.02, 1.6, z + 0.85, Math.PI / 2, 0.16, '#23405e'); }
  for (const [i, z] of [29.0, 30.1, 31.2].entries()) kit.pinned(i + 1, a + 0.05, 1.7, z, Math.PI / 2, 0.8, 1.13);
  for (const z of [24.2, 27.2, 30.2]) kit.ring((a + b) / 2, high, z, 0.8);
  f.sign('Garden room and tutors', a + 0.02, 2.55, 28, Math.PI / 2, 0.2, '#23405e');
}

export async function hall(room: Room, kit: Kit, garden: THREE.Material, pause: () => Promise<void>): Promise<void> {
  const { f } = kit, { x0, x1, z0, z1 } = HALL, high = CEILING, wall = z0 + 0.05;
  room.box(kit.carpet, WAY[1], X(WALL.wingEast), -0.3, 0, z0 + 0.1, Z(WALL.garden), 'walk'); room.box(kit.tiles, x0 - 0.2, x1 + 0.1, high, high + 0.02, z0, z1 + 0.1);
  // Glass to the corridor, oak slats towards the garden room, and the wall of windows.
  kit.screen([x0 - 0.1, wall], [END, wall], 0, high, [[DOOR[0] - x0 + 0.1, DOOR[1] - x0 + 0.1]]); room.box(kit.white, END, x1 + 0.1, 0, high, z0 - 0.1, z0 + 0.1, true);
  room.box(kit.white, WAY[1], x0, 0, high, z0, Z(WALL.garden), true); kit.slats(WAY[1], -1, z0 + 0.1, z1 + 0.2, 0, high); kit.slats(x0, 1, z0 + 0.1, z1, 0, high);
  f.sign('123  Seminar hall', DOOR[1] + 1.9, 2.66, wall - 0.06, Math.PI, 0.3, '#23405e'); kit.hang(plate('123', 'Seminar hall'), DOOR[1] + 0.3, 1.5, wall - 0.05, Math.PI, 0.24, 0.24, false);
  const [g0, g1] = GARDEN_DOOR; kit.outer('s', WALL.garden, WALL.east - 2, WALL.wingEast, 0, high, [{ ...GLASS.garden, b: g0 - 0.06, outlook: garden, panes: 5 }, { ...GLASS.garden, a: g1 + 0.06, outlook: garden, panes: 6 }, { a: g0, b: g1, y0: room.place.y, y1: GLASS.garden.y1, outlook: garden, panes: 2 }]);
  for (const s of [0.55, 1.45]) room.box(kit.steel, X(g0) + s - 0.4, X(g0) + s + 0.4, 1.0, 1.05, z1 - 0.02, z1 + 0.06);
  kit.outer('e', WALL.wingEast, WALL.wingStep[1], WALL.garden, 0, high, [{ ...GLASS.wingEast, outlook: garden, panes: 3 }]);
  await pause();

  // Oak cloud over the front, with a line of coloured light round it.
  const cx = 22, cloud = [16.6, 27.4, 26.4, 31] as const, glow = lamp(0x7a78e8, 1.1);
  room.box(kit.wood, cloud[0], cloud[1], high - 0.3, high - 0.22, cloud[2], cloud[3]);
  for (const [a0, a1, b0, b1] of [[cloud[0], cloud[1], cloud[2] - 0.03, cloud[2]], [cloud[0], cloud[1], cloud[3], cloud[3] + 0.03], [cloud[0] - 0.03, cloud[0], cloud[2], cloud[3]], [cloud[1], cloud[1] + 0.03, cloud[2], cloud[3]]]) room.box(glow, a0, a1, high - 0.27, high - 0.23, b0, b1);
  for (const x of [18, 20.7, 23.3, 26]) kit.spots([x, 27.3], [x, 30.2], high - 0.3, 3);
  for (const x of [15.4, 19.2, 23, 26.8, 31]) kit.ring(x, high, 24.4, 1.1); for (const z of [27.4, 30]) kit.ring(31, high, z, 1.1);
  room.box(kit.white, cx - 0.2, cx + 0.2, high - 0.48, high - 0.3, 26.7, 27.1);
  // The screen comes down before the windows.
  room.box(kit.white, cx - 2.35, cx + 2.35, high - 0.42, high - 0.3, z1 - 0.42, z1 - 0.28); room.box(kit.white, cx - 2.25, cx + 2.25, 0.6, high - 0.4, z1 - 0.34, z1 - 0.33); kit.hang(slide(), cx, 1.67, z1 - 0.35, Math.PI, 4.3, 2.03, false);
  f.make('lectern', (k) => k.box(0.62, 1.05, 0.46, 0, 0.53, 0, NAVY).box(0.7, 0.04, 0.54, 0, 1.1, 0.0, OAK, 0.18).box(0.03, 0.3, 0.03, 0.2, 1.26, -0.1, COAL), cx + 3.3, 0, z1 - 1.75, Math.PI); room.solid(cx + 2.95, cx + 3.65, 0, 1.1, z1 - 2, z1 - 1.5, { tag: 'furniture' });

  // Folding chairs in five rows, a good half of them taken.
  const random = seededRandom('seminar'), people: Sitter[] = [{ at: { u: cx + 3.25, v: z1 - 1.15 }, heading: Math.PI, kind: 'studying', pose: 'talk' }];
  for (let r = 0; r < 5; r++) for (let i = 0; i < 12; i++) {
    const x = cx + (i - 5.5) * 0.66 + (i < 6 ? -0.6 : 0.6), z = 27.55 - r * 0.98, yours = r === 2 && i === 6;
    f.make('folding', (k) => { k.box(0.44, 0.03, 0.4, 0, 0.44, 0.02, 0xe4e3dd).box(0.42, 0.2, 0.025, 0, 0.76, -0.24, 0xe4e3dd, -0.12); for (const s of [-1, 1]) k.tube([[s * 0.22, 0.86, -0.25], [s * 0.22, 0, 0.24]], 0.012, 0xc9cac6, 1, 5, true).tube([[s * 0.2, 0.44, 0.18], [s * 0.2, 0, -0.26]], 0.012, 0xc9cac6, 1, 5, true); }, x, 0, z, (random() - 0.5) * 0.1);
    room.ground(x, 0, z, 0.4, 0.4);
    if (yours) room.seat(x, 0, z, 0, [cx, z], 0.45, 'Listen to the seminar');
    else if (people.length < 11 && random() < 0.24 + r * 0.02) people.push({ at: { u: x, v: z }, heading: 0, kind: 'studying', seat: 0.45, pose: random() < 0.25 ? 'laptop' : random() < 0.2 ? 'sitPhone' : 'sit' });
  }
  room.people('seminar', people);

  // Posters on easels at the far end.
  for (const [i, [x, z, yaw]] of ([[33.9, 24.2, -Math.PI / 2], [33.9, 26.4, -Math.PI / 2], [29.9, z1 - 0.75, Math.PI], [32.2, z1 - 0.75, Math.PI]] as const).entries()) {
    kit.pinned(i, x, 1.42, z, yaw, 0.92, 1.3); f.make('easel', (k) => { for (const s of [-1, 1]) k.tube([[s * 0.06, 2.1, -0.06], [s * 0.42, 0, 0.12]], 0.014, COAL, 1, 5, true); k.tube([[0, 2.1, -0.06], [0, 0, -0.5]], 0.014, COAL, 1, 5, true).box(0.8, 0.03, 0.05, 0, 0.74, 0.0, COAL); }, x, 0, z, yaw); room.solidAt(x, 0, z, yaw, 0.9, 2, 0.3, { tag: 'furniture' });
  }
  f.make('cloth', (k) => k.box(2.4, 0.74, 0.76, 0, 0.37, 0, NAVY), 30.6, 0, z0 + 0.6); room.solid(29.4, 31.8, 0, 0.75, z0 + 0.2, z0 + 1, { tag: 'furniture' }); room.ground(30.6, 0, z0 + 0.6, 2.4, 0.8);
  for (const [i, x] of [29.8, 30.3, 31.5].entries()) f.tray(x, 0.74, z0 + 0.6, 0, [0xb86a34, 0xc79a4e, 0x7a9a52][i]); for (let i = 0; i < 6; i++) f.cup(30.75 + (i % 3) * 0.12, 0.74, z0 + 0.5 + Math.floor(i / 3) * 0.14, i % 2 ? TEAL : undefined);
  room.people('posters', [
    { at: { u: 33.1, v: 25.2 }, heading: Math.PI / 2 - 0.5, kind: 'studying', pose: 'point' }, { at: { u: 32.2, v: 24.4 }, heading: Math.PI / 2 - 0.1, kind: 'visitor', chat: true }, { at: { u: 30.7, v: 29.6 }, heading: 0.1, kind: 'visitor', pose: 'think' },
  ]);
  kit.plant(x0 + 0.6, z1 - 0.6, 1.7, 0);
}
