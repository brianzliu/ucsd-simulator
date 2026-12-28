/** The second floor: a gallery round the hall, two glass rooms and the desks of the doctoral students. */
import type { Sitter } from '../../world/campusLife/pastimes';
import { seededRandom } from '../../game/people/wardrobe';
import { board } from '../center_hall/frame';
import type { Room } from '../room';
import { COAL, GOLD, NAVY, OAK, TEAL, TOP, type Kit } from './kit';
import { BACK, E, EDGE, N, NOTCH, SOUTH, STAIR, W } from './lobby';
import type { Boards } from './screens';
import { UPPER as Y } from './site';

export function loft(room: Room, kit: Kit, boards: Boards): void {
  const { f } = kit;
  // Rails over the hall, open where the stair arrives.
  f.rail([EDGE + 0.06, STAIR.z1 + 0.05], [EDGE + 0.06, SOUTH], Y, Y, kit.clear, kit.steel); f.rail([W, BACK + 0.02], [EDGE, BACK + 0.02], Y, Y, kit.clear, kit.steel);
  for (const [x, z] of [[2.4, 3], [5.9, 3], [2.4, 6], [5.9, 6], [2.4, 9.2], [5.9, 9.2], [9.9, 14], [9.9, 17.6], [9.9, 21]]) kit.ring(x, TOP, z, 1.1);

  // Desks, back to back, with a screen each.
  const random = seededRandom('desks'), people: Sitter[] = [], { pages } = boards;
  for (const [r, z] of [2.6, 5.8, 9.0].entries()) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const x = 1.5 + i * 1.62, yaw = s > 0 ? Math.PI : 0, at = z + s * 0.4, sit = z + s * 1.02, yours = r === 2 && i === 2 && s > 0, here = !yours && random() < 0.34 && people.length < 4;
    f.table(x, at, 0, 1.56, 0.74, 0xe2dfd6, COAL, Y); f.computer(x, Y + 0.74, at - s * 0.06, yaw); f.deskChair(x, sit, yaw + (here || yours ? 0 : random() - 0.5), 0x39434b, Y);
    if (here || yours || random() < 0.4) board(room, pages, x, Y + 1.065, at - s * 0.137, yaw + Math.PI, 0.53, 0.31);
    if (random() < 0.5) f.books(x + 0.55, Y + 0.74, at + s * 0.1, random() * 3, 2 + Math.floor(random() * 3)); if (random() < 0.5) f.cup(x - 0.45, Y + 0.74, at + s * 0.15, random() < 0.5 ? TEAL : undefined);
    if (yours) room.seat(x, Y, sit, yaw, [x, z + 1.75], 0.45, 'Borrow a desk');
    if (here) people.push({ at: { u: x, v: sit }, heading: yaw, kind: 'studying', seat: 0.45, pose: 'laptop' });
  }
  for (const z of [2.6, 5.8, 9.0]) room.box(kit.teal, 0.75, 7.15, Y + 0.76, Y + 1.12, z - 0.02, z + 0.02);
  room.people('desks', people, Y);
  f.bookcase(EDGE + 0.9, N + 0.2, 0, 1.8, 2.1, false, Y);

  // Two glass rooms by the east windows.
  const x0 = 11.5, a = NOTCH[1], doors = [[1.0, 2.0], [4.9, 5.9]] as const, walls = [a, a + 3.85, a + 7.7] as const;
  kit.screen([x0, walls[2]], [x0, walls[0]], Y, TOP - Y, doors.map(([p, q]) => [p, q] as const));
  for (const z of walls.slice(1)) { room.box(kit.white, x0, E, Y, TOP, z - 0.06, z + 0.06, true); }
  for (const [i, z] of [a + 1.93, a + 5.78].entries()) {
    f.table((x0 + E) / 2 + 0.35, z, 0, 1.7, 1.0, OAK, COAL, Y); kit.ring((x0 + E) / 2 + 0.35, TOP, z, 1.0);
    for (const s of [-1, 1]) for (const k of [-0.42, 0.42]) f.chair((x0 + E) / 2 + 0.35 + k, z + s * 0.78, s > 0 ? Math.PI : 0, i ? GOLD : TEAL, Y);
    const m = i ? boards.tree : boards.bayes; kit.hang(m, (x0 + E) / 2, Y + 1.6, walls[i] + (i ? 0.08 : 0.03), 0, 2.9, 0.97);
  }
  for (const [i, z] of walls.slice(1).entries()) kit.pinned(i * 2, 12.6, Y + 1.6, z - 0.09, Math.PI, 0.8, 1.13);
  const mx = (x0 + E) / 2 + 0.35, mz = a + 1.93; f.laptop(mx - 0.42, Y + 0.74, mz + 0.28, Math.PI);
  room.people('meeting', [{ at: { u: mx - 0.42, v: mz + 0.76 }, heading: Math.PI, kind: 'studying', seat: 0.45, pose: 'laptop' }, { at: { u: mx + 0.42, v: mz + 0.76 }, heading: Math.PI, kind: 'studying', seat: 0.45, chat: true }], Y);

  // Places at the rail, a corner to sit in, and the doors of offices.
  for (const z of [15.3, 21.0]) { f.table(EDGE + 0.5, z, Math.PI / 2, 1.8, 0.5, OAK, COAL, Y, 1.05); for (const k of [-0.45, 0.45]) f.stool(EDGE + 1.1, z + k, -Math.PI / 2, OAK, Y); }
  f.laptop(EDGE + 0.55, Y + 1.05, 15.75, -Math.PI / 2, 0x3a3d42); f.cup(EDGE + 0.5, Y + 1.05, 15.2);
  room.box(kit.rug, E - 3.1, E - 0.15, Y, Y + 0.012, 12.6, 17.2); room.box(kit.teal, 11.44, E, Y, TOP, NOTCH[1] + 7.76, NOTCH[1] + 7.78);
  f.sofa(E - 0.6, 15.6, -Math.PI / 2, 3, NAVY, Y); f.sofa(E - 1.7, 13.0, 0, 2, GOLD, Y); f.roundTable(E - 1.9, 15.4, 0.9, OAK, Y, 0.4); f.books(E - 1.9, Y + 0.4, 15.3, 0.7, 3); kit.plant(E - 0.5, 17.7, 1.9, Y); kit.plant(E - 0.45, 12.4, 1.5, Y);
  for (const [x, z, yaw] of [[E - 0.03, 20.6, -Math.PI / 2], [11.4, SOUTH - 0.03, Math.PI], [13.4, SOUTH - 0.03, Math.PI]] as const) kit.shut(x, Y, z, yaw);
  room.box(kit.teal, 10.6, 14.1, Y + 2.35, TOP, SOUTH - 0.02, SOUTH); f.sign('Faculty and graduate studies', 12.35, Y + 2.72, SOUTH - 0.03, Math.PI, 0.26, '#eef3f0');
  room.people('gallery', [{ at: { u: EDGE + 1.1, v: 15.75 }, heading: -Math.PI / 2, kind: 'studying', seat: 0.76, pose: 'laptop' }, { at: { u: E - 0.7, v: 15.0 }, heading: -Math.PI / 2, kind: 'studying', seat: 0.42, pose: 'sitPhone' }, { at: { u: 9.2, v: 18.3 }, heading: -Math.PI / 2 - 0.3, kind: 'studying', chat: true }, { at: { u: 9.4, v: 19.2 }, heading: -Math.PI / 2 - 0.7, kind: 'visitor', pose: 'crossed', chat: true }], Y);
  room.seat(EDGE + 1.1, Y, 20.55, -Math.PI / 2, [EDGE + 1.75, 20.55], 0.76, 'Sit above the hall'); room.seat(E - 0.7, Y, 16.2, -Math.PI / 2, [E - 1.7, 16.9], 0.42);

  // The lift, on both floors.
  const x = 9.15; for (const [y, name] of [[0, '1'], [Y, '2']] as const) {
    room.box(kit.coal, x - 0.95, x + 0.6, y, y + 2.4, SOUTH - 0.03, SOUTH); for (const s of [-0.53, 0.02]) room.box(kit.steel, x + s - 0.17, x + s + 0.36, y + 0.02, y + 2.15, SOUTH - 0.06, SOUTH); f.sign(name, x - 0.1, y + 2.28, SOUTH - 0.05, Math.PI, 0.22, '#f0ece0');
  }
  room.lift('Lift to the second floor', [x, 0, SOUTH - 0.8], [x + 0.4, Y, SOUTH - 1.2], Math.PI); room.lift('Lift to the first floor', [x, Y, SOUTH - 0.8], [x + 0.4, 0, SOUTH - 1.2], Math.PI);
}
