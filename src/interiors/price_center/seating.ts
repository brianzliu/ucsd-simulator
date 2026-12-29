/** Tables, seats and the lunch crowd of the food court. */
import { STOOL } from '../furniture';
import type { PoseName } from '../../game/people/poses';
import { HIGH, type Hall } from './kit';
import { TOWER } from './shell';

const PALE = 0xc2c4c3, AMBER = 0xbe9034, SMOKE = 0x80868b;

export function buildSeating(h: Hall): void {
  const { room, m, f } = h;
  /** Long table with chairs along both sides; `guests` name the chair, the side and what they do. */
  const long = (x: number, z: number, yaw: number, w: number, seats: number, colors: readonly number[], guests: readonly (readonly [i: number, side: 1 | -1, pose: PoseName])[]): void => {
    const run = h.run([x - Math.cos(yaw) * w / 2, z + Math.sin(yaw) * w / 2], [x + Math.cos(yaw) * w / 2, z - Math.sin(yaw) * w / 2]), step = w / seats;
    h.high(x, z, yaw, w);
    for (const side of [1, -1] as const) for (let i = 0; i < seats; i++) { const [cx, cz] = run.at((i + 0.5) * step, side * 0.66); h.tall(cx, cz, yaw + (side > 0 ? Math.PI : 0), colors[(i + (side > 0 ? 0 : 1)) % colors.length]); }
    for (const [i, side, pose] of guests) {
      const u = (i + 0.5) * step, [px, pz] = run.at(u, side * 0.64), [tx, tz] = run.at(u, side * 0.22), facing = yaw + (side > 0 ? Math.PI : 0);
      if (pose === 'laptop') f.laptop(tx, HIGH, tz, facing); else f.tray(tx, HIGH, tz, facing, [0xb86a34, 0x7d8f3e, 0xc9a24a][i % 3]);
      h.person(px, pz, facing, { kind: pose === 'laptop' ? 'studying' : 'student', pose, seat: STOOL, chat: pose === 'sit' });
    }
  };
  long(93.35, 144.75, 0, 2.7, 3, [SMOKE, AMBER], [[0, -1, 'sit'], [1, 1, 'sit'], [2, -1, 'sitPhone']]);
  long(96.35, 144.75, 0, 2, 2, [SMOKE, AMBER], [[0, 1, 'laptop']]);
  long(96.1, 136.4, Math.PI / 4, 2, 2, [0x2b2d30], []);
  const stand = [94.3, 146.9] as const; room.seat(93.35 + 0.9, 0, 144.75 + 0.66, Math.PI, stand, STOOL);

  // Ledge between two of the columns, with stools towards the plaza side.
  room.box(m.black, 98.14, 98.5, HIGH - 0.05, HIGH - 0.02, 140.5, 145); room.box(m.slat, 98.1, 98.54, HIGH - 0.02, HIGH + 0.015, 140.45, 145.05, false, true); room.solid(98.14, 98.5, 0, HIGH, 140.4, 145.1);
  for (const z of [141.4, 143.9]) room.box(m.black, 98.28, 98.36, 0, HIGH - 0.05, z - 0.04, z + 0.04);
  for (const z of [141.1, 142.1, 143.1]) f.stool(97.72, z, 0, 0x6a4a31);
  for (const z of [141.6, 143.6]) f.stool(98.95, z, 0, 0x6a4a31);
  h.person(97.72, 142.1, Math.PI / 2, { kind: 'student', pose: 'sitPhone', seat: STOOL }); f.tray(98.26, HIGH + 0.015, 142.1, Math.PI / 2, 0xc9a24a); f.cup(98.32, HIGH + 0.015, 143.75, 0xd9473a);

  // Shelf along the diagonal windows.
  const sill = h.run([90.4, 136.55], [97.07, 129.87]);
  sill.box(m.slat, 1.5, 8.9, HIGH - 0.03, HIGH + 0.005, 0, 0.42, false, true); sill.solid(1.5, 8.9, 0, HIGH, 0, 0.36);
  for (let u = 1.9; u < 8.9; u += 1.6) sill.box(m.black, u - 0.02, u + 0.02, HIGH - 0.24, HIGH - 0.03, 0, 0.36);
  for (let i = 0; i < 6; i++) { const [x, z] = sill.at(2.2 + i * 1.18, 0.74); h.tall(x, z, sill.yaw + Math.PI, i % 2 ? AMBER : SMOKE); }
  for (const [i, pose] of [[1, 'laptop'], [4, 'sit']] as const) { const [x, z] = sill.at(2.2 + i * 1.18, 0.72), [tx, tz] = sill.at(2.2 + i * 1.18, 0.23); if (i === 1) f.laptop(tx, HIGH, tz, sill.yaw + Math.PI); else f.tray(tx, HIGH, tz, sill.yaw + Math.PI, 0x7d8f3e); h.person(x, z, sill.yaw + Math.PI, { kind: 'studying', pose, seat: STOOL }); }
  const [wx, wz] = sill.at(2.2 + 2 * 1.18, 0.74); room.seat(wx, 0, wz, sill.yaw + Math.PI, sill.at(2.2 + 2 * 1.18, 1.6), STOOL, 'Sit at the window');

  // Bench round the stair tower, under the painted wall.
  for (const i of [2, 3]) {
    const run = h.run(TOWER[i], TOWER[i + 1]), L = run.length;
    run.box(m.leather, -0.12, L + 0.12, 0.3, 0.45, 0.02, 0.56, true, true); run.box(m.leather, 0, L, 0.45, 0.92, 0.02, 0.12); run.box(m.ink, 0, L, 0, 0.3, 0.02, 0.46);
    const [x, z] = run.at(L / 2, 0.98), [cx, cz] = run.at(L / 2, 1.62), [bx, bz] = run.at(L / 2, 0.36);
    f.roundTable(x, z, 0.72, 0xe2e1dc); f.chair(cx, cz, run.yaw + Math.PI, i === 2 ? PALE : AMBER, 0, 0x34373b); f.tray(x, 0.74, z, run.yaw, 0xb86a34);
    h.person(bx, bz, run.yaw, { kind: 'student', pose: 'sit', seat: 0.45 });
  }

  // White tables on the gold floor.
  const sets: readonly (readonly [x: number, z: number, yaw: number, chairs: readonly (number | null)[]])[] = [
    [92.1, 153.6, 0.1, [PALE, AMBER, PALE, null]], [95.1, 153.5, -0.08, [AMBER, PALE, PALE, PALE]], [92.2, 156.4, 0.05, [PALE, PALE, AMBER, null]], [95.2, 156.5, 0.12, [PALE, AMBER, PALE, AMBER]],
    [91.9, 159.3, -0.1, [null, PALE, PALE, null]], [95, 159.4, 0, [PALE, PALE, AMBER, PALE]], [97.6, 154.9, 0.3, [PALE, null, AMBER, PALE]],
  ];
  for (const set of sets) h.set(...set);
  const guest = (table: number, side: number, pose: PoseName, food?: number, chat = false): void => {
    const [x, z, yaw] = sets[table], a = yaw + side * Math.PI / 2, tx = x + Math.sin(a) * 0.22, tz = z + Math.cos(a) * 0.22;
    if (pose === 'laptop') f.laptop(tx, 0.74, tz, a + Math.PI); else if (food) f.tray(tx, 0.74, tz, a + Math.PI, food);
    h.person(x + Math.sin(a) * 0.72, z + Math.cos(a) * 0.72, a + Math.PI, { kind: pose === 'laptop' ? 'studying' : 'student', pose, seat: 0.45, chat });
  };
  guest(0, 1, 'laptop'); guest(1, 0, 'sit', 0xb86a34, true); guest(1, 2, 'sit', 0xc9a24a, true); guest(3, 0, 'sit', 0xc2622a, true); guest(3, 2, 'sit', 0xc9a24a, true);
  room.seat(92.2, 0, 155.68, 0.05, [93.5, 155.1]);
  f.cup(97.7, 0.74, 154.8, 0xd9473a); f.books(91.9, 0.74, 156.5, 0.3, 2); f.cup(92.4, 0.74, 156.3, 0x2f5a45);
  h.backpack(92.85, 154.3, 0.5, 0x2d3d57); h.backpack(95.75, 157.35, -0.4, 0x7a3b36); h.backpack(94.8, 145.75, 2.6, 0x3f5a4c); h.backpack(91.35, 158.75, 1.2, 0x5b6470);

  // Bins at the column, a water filler, plants and a fire extinguisher.
  f.bins(98.33, 152.24, 0); f.bins(97.35, 160.88, Math.PI);
  f.make('filler', (k) => k.box(0.42, 1.25, 0.16, 0, 1.0, 0, 0xb4b9bc).box(0.44, 0.24, 0.36, 0, 0.92, 0.18, 0xc3c7c9).box(0.24, 0.3, 0.02, 0, 1.36, 0.08, 0x2f5f8a), 95, 0, 161.1, Math.PI);
  f.plant(91.1, 137.6, 1.9, 0, 0x3a3d40); f.plant(90.8, 160.5, 1.7, 0, 0x3a3d40);
  room.round(m.red, 98.55, 0.75, 161.05, 0.15, 0.45, false); room.round(m.ink, 98.55, 1.2, 161.05, 0.05, 0.1, false);

  queues(h);
  for (const [x, z, turn, across] of [[92.2, 144.4, 0.3, 1.3], [95.2, 145.2, 2, 1.15], [97.0, 143.9, 4, 1], [92.6, 149.2, 1.2, 1.2], [95.4, 148.6, 5, 1.35], [95.9, 136.9, 0.8, 1.2], [96.6, 138.6, 2.6, 1.15], [96.8, 132.4, 4.4, 1.1]] as const) h.rings(x, z < 141 ? 2.75 : 2.5, z, z < 141 ? 3.94 : z > 147.2 || z < 146 ? 3.36 : 2.95, across, turn);
  for (const [x, z, turn] of [[92.3, 160.2, 1], [96, 160.3, 3.6]] as const) h.rings(x, 2.62, z, 3.05, 1, turn);
}

function queues(h: Hall): void {
  const person: Hall['person'] = (...who) => h.person(...who), EAST = Math.PI / 2;
  h.tape([[102.35, 133.6], [102.35, 135.4], [102.35, 137.2], [102.35, 138.6]]); h.tape([[102.35, 145.6], [102.35, 147.4], [102.35, 149.2]]);
  person(103.72, 134.4, EAST, { pose: 'point' }); person(103.65, 135.7, EAST + 0.2, { pose: 'phone' });
  person(103.75, 139.68, EAST, { pose: 'point' });
  person(103.6, 148.3, Math.PI - 0.3, { pose: 'talk', chat: true }); person(103.5, 149.3, Math.PI, { pose: 'crossed', chat: true });
  const panda = h.run([105.35, 155.05], [100.75, 161.2]);
  h.tape([0.9, 2.6, 4.3, 5.9].map((u) => panda.at(u, 1.75)));
  for (const [u, d, turn, pose] of [[2.1, 0.8, 0, 'point'], [3.3, 0.85, 0.1, 'stand']] as const) { const [x, z] = panda.at(u, d); person(x, z, panda.yaw + Math.PI + turn, { pose }); }
  h.walk('lane', [[100.2, 128.6], [100.1, 137], [100, 148.6], [101.6, 152.9], [116, 152.9]], 2);
  h.walk('plaza', [[91.6, 148.4], [96.6, 148.3], [99.6, 150.6], [99.6, 154], [99.4, 164.5]], 1);
}
