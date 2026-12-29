/** Furniture, student projects, lettering and people of the lobby and its halls. The maker space is in `maker.ts`. */
import * as THREE from 'three';
import type { Sitter } from '../../world/campusLife/pastimes';
import { SEAT, SOFA, STOOL, type Furniture } from '../furniture';
import type { Room } from '../room';
import { ATRIUM, FOURTH, LOUNGE, MALL, ROOF, SECOND, THIRD, WEST } from './plan';
import type { Prints } from './prints';
import * as P from './projects';
import type { Finishes } from './shell';

const W = Math.PI / 2, E = -Math.PI / 2, N = Math.PI, S = 0, PLY = 0xb8946a, RED = 0x8b3a32, INK = 0x2c3e55, SAND = 0xa39885;
const sit = (u: number, v: number, heading: number, pose: Sitter['pose'] = 'sit', chat = false): Sitter => ({ at: { u, v }, heading, kind: 'studying', pose, seat: SEAT, chat });

function atrium(room: Room, f: Furniture, m: Finishes, p: Prints): void {
  const { x0, x1, z0, edge } = ATRIUM, { paper } = p;
  // Stair to the second floor, red strings and glass on the open side.
  room.stairs(m.maple, -48.7, 0, -1.7, N, 2.1, SECOND, 0.29, true);
  for (const x of [-49.8, -47.62]) for (const h of [-0.26, -0.13]) room.bar(m.red, [x, h, -1.55], [x, SECOND + h, edge], 0.13, true);
  f.rail([-47.6, -1.7], [-47.6, edge], 0, SECOND, null, m.steel);
  room.bar(m.steel, [-49.93, 1, -1.7], [-49.93, SECOND + 1, edge], 0.045);
  room.box(m.concrete, x0, -47.7, 0, 0.45, -5.4, -3.6, true); room.solid(x0, -47.6, 0, 1.7, -7.5, -4.6);
  for (const z of [-3.9, -4.5, -5.1]) f.plant(-48.7, z, 0.9 + (z % 1) * 0.3, 0.3);
  for (const top of [SECOND, THIRD, FOURTH]) {
    f.rail([top === SECOND ? -47.6 : x0, edge + 0.05], [-43.8, edge + 0.05], top, top, m.glass, m.steel);
    paper.hang(p.sign(top === SECOND ? 'Floor 2' : top === THIRD ? 'Floor 3' : 'Floor 4', '#f3f1ea', '#74352f'), -45.6, top + 2.35, z0 + 0.03, S, 0.3);
    room.solid(-41.6, x1, top, top + 2, edge - 0.1, edge + 0.1);
  }
  // Work counter along the rail of each landing, with stools looking into the void.
  for (const top of [SECOND, THIRD, FOURTH]) { room.box(m.maple, -47.2, -44.2, top + 1.04, top + 1.08, edge - 0.45, edge - 0.02, false, true); room.solid(-47.2, -44.2, top, top + 1.08, edge - 0.4, edge); for (const x of [-46.7, -45.7, -44.7]) f.stool(x, edge - 0.72, 0, PLY, top); }
  f.roundTable(-48.5, -10.6, 1, 0xdad6cc, SECOND); f.chair(-48.5, -11.45, S, INK, SECOND); f.chair(-47.65, -10.6, E, RED, SECOND); f.plant(-42, -11.8, 1.6, SECOND);
  f.sofa(-42.3, -9.6, E, 2, 0x5e6e6a, SECOND); f.plant(-49.3, -11.9, 1.5, FOURTH); f.sofa(-48.9, -9.8, W, 2, 0x5e6e6a, FOURTH);
  f.sofa(-49.3, -10.4, W, 2, 0x8a5a45, THIRD); f.plant(-42, -11.8, 1.7, THIRD);

  // Two lifts in the north wall, and the glass one in the middle of the room that goes to the roof.
  for (const top of [0, SECOND, THIRD, FOURTH]) for (const x of [-45.9, -43.2]) {
    room.box(m.red, x - 0.72, x + 0.72, top, top + 2.3, z0, z0 + 0.09);
    for (const s of [-1, 1]) room.box(m.steel, x + s * 0.29 - 0.28, x + s * 0.29 + 0.28, top, top + 2.16, z0 + 0.09, z0 + 0.12);
    room.box(m.black, x + 0.83, x + 0.95, top + 0.95, top + 1.2, z0, z0 + 0.02); room.box(m.lamp, x + 0.87, x + 0.91, top + 1.06, top + 1.1, z0 + 0.02, z0 + 0.03);
  }
  const a = -43.7, b = -41.5, c = -7.4, d = -5.3;
  for (const x of [a, b]) for (const z of [c, d]) room.box(m.red, x - 0.06, x + 0.06, 0, ROOF + 0.24, z - 0.06, z + 0.06);
  for (const y of [2.45, SECOND, 5.6, THIRD, 9.8, FOURTH, 14, ROOF - 0.2]) { for (const z of [c, d]) room.box(m.red, a, b, y - 0.05, y + 0.05, z - 0.045, z + 0.045); for (const x of [a, b]) room.box(m.red, x - 0.045, x + 0.045, y - 0.05, y + 0.05, c, d); }
  room.box(m.glass, a, b, 0.05, ROOF, d - 0.01, d + 0.01); room.box(m.glass, a - 0.01, a + 0.01, 0.05, ROOF, c, d); room.box(m.glass, a, b, 2.45, ROOF, c - 0.01, c + 0.01);
  for (const s of [-1, 1]) { room.box(m.steel, (a + b) / 2 + s * 0.98 - 0.09, (a + b) / 2 + s * 0.98 + 0.09, 0, 2.4, c - 0.05, c + 0.05); room.box(m.glass, (a + b) / 2 + Math.min(0, s * 0.88), (a + b) / 2 + Math.max(0, s * 0.88), 0.03, 2.4, c - 0.02, c); room.box(m.steel, (a + b) / 2 + s * 0.03 - 0.02, (a + b) / 2 + s * 0.03 + 0.02, 0, 2.4, c - 0.04, c); }
  room.solid(a - 0.06, b + 0.06, 0, ROOF, c, d);
  p.screens.hang(p.strip, (a + b) / 2, 2.6, c - 0.07, N, 0.2);
  paper.hang(p.sign('Lift to the roof garden'), (a + b) / 2, 2.86, c - 0.07, N, 0.22);
  const car = new THREE.Group(), put = (x: number, y: number, z: number, w: number, h: number, l: number, material: THREE.Material): void => { const part = new THREE.Mesh(CAR, material); part.position.set(x, y, z); part.scale.set(w, h, l); car.add(part); };
  put(0, 0.05, 0, 1.9, 0.1, 1.8, m.dark); put(0, 2.35, 0, 1.9, 0.08, 1.8, m.dark); put(0, 2.29, 0, 1.4, 0.03, 1.3, m.lamp); put(0.9, 1.2, 0, 0.05, 2.2, 1.7, m.maple); put(0, 0.95, 0.85, 1.8, 0.05, 0.05, m.steel); put(0, 9, 0, 0.03, 13.3, 0.03, m.black);
  car.position.set((a + b) / 2, 0, (c + d) / 2); room.group.add(car);
  // Up with stops at the floors, a pause at the roof, and down again.
  room.moving.push((_, time) => { const t = (time + 4) % 60, k = t < 12 ? 0 : t < 28 ? (t - 12) / 16 : t < 40 ? 1 : t < 56 ? 1 - (t - 40) / 16 : 0; car.position.y = k * k * (3 - 2 * k) * 13.4; });

  // The wall of screens, as in the lobby since 2010, with a bench before it.
  room.box(m.black, x1 - 0.12, x1, 0.62, 3.38, -4.75, 1.75, true);
  p.screens.hang(p.wall, x1 - 0.13, 2, -1.5, E, 2.66, 6.4);
  room.box(m.maple, -43.75, -43.25, 0.4, 0.46, -3, 0, false, true); room.box(m.dark, -43.7, -43.3, 0, 0.4, -2.8, -2.7); room.box(m.dark, -43.7, -43.3, 0, 0.4, -0.3, -0.2); room.solid(-43.75, -43.25, 0, 0.46, -3, 0, { walkableTop: true });
  room.seat(-43.5, 0, -1, W, [-44.2, -1], 0.46, 'Sit by the screens');
  // Things the students made: a rocket beside the glass and an aeroplane in the air.
  f.make('rocket', P.rocket, -48.9, 0, 0.7); room.solidAt(-48.9, 0, 0.7, 0, 1.1, 5, 1.1); room.ground(-48.9, 0, 0.7, 1.3, 1.3);
  f.make('plane', P.plane, -45.6, 9.2, -1.6, 0.7); f.make('drone', P.drone, -44.1, 7.2, -3.6, 0.4);
  p.banners.forEach((banner, i) => paper.hang(banner, x0 + 0.03, 9.6, -5.9 + i * 2.9, W, 6.2));
  paper.hang(p.sign('JACOBS HALL', '#f3f1ea', '#74352f'), -45.5, 2.85, z0 + 0.02, S, 0.4);
  paper.hang(p.directory, -47.75, 1.6, z0 + 0.03, S, 1.7);
  room.box(m.black, -48.6, -43.98, 0, 0.012, 0.9, 2.55);
  f.plant(-42.2, 2.1, 1.9); f.bins(-41.62, -13 + 0.95, E);
  room.people('atrium', [
    { at: { u: -42.9, v: 0.9 }, heading: W, kind: 'visitor', pose: 'crossed' }, { at: { u: -42.8, v: -4.1 }, heading: 1.3, kind: 'visitor', pose: 'point', watch: { u: -41.2, v: -3.4 } },
    { at: { u: -43.5, v: -2.4 }, heading: W, kind: 'student', seat: 0.46, pose: 'sit' }, { at: { u: -44.6, v: -8.6 }, heading: 0.9, kind: 'student', pose: 'phone' },
    { at: { u: -46.9, v: -4.9 }, heading: E, kind: 'visitor', pose: 'talk', chat: true }, { at: { u: -46.2, v: -5.7 }, heading: -0.95, kind: 'visitor', pose: 'pocket' },
  ]);
  room.people('second', [{ at: { u: -48.5, v: -11.45 }, heading: S, kind: 'studying', pose: 'laptop', seat: SEAT }, { at: { u: -46.7, v: edge - 0.72 }, heading: S, kind: 'studying', pose: 'laptop', seat: STOOL }, { at: { u: -44.6, v: -8.9 }, heading: 0.3, kind: 'student', pose: 'talk', chat: true }, { at: { u: -44.1, v: -8.2 }, heading: 3.5, kind: 'student', pose: 'crossed', chat: true }], SECOND);
  f.laptop(-48.5, SECOND + 0.74, -10.85, S); f.laptop(-46.7, SECOND + 1.08, edge - 0.25, S);
  room.people('third', [{ at: { u: -45.7, v: edge - 0.72 }, heading: S, kind: 'studying', pose: 'laptop', seat: STOOL }], THIRD);
  room.people('fourth', [{ at: { u: -44.7, v: edge - 0.72 }, heading: S, kind: 'studying', pose: 'sit', seat: STOOL }], FOURTH);
  room.seat(-48.75, SECOND, -9.2, S, [-48.75, -8.7], SEAT, 'Sit on the landing'); f.chair(-48.75, -9.2, S, INK, SECOND);
  room.lift('Take the lift to the fourth floor', [-45.9, 0, -11.9], [-45.9, FOURTH, -11.4], S);
  room.lift('Take the lift to the lobby', [-45.9, FOURTH, -11.9], [-45.9, 0, -11.4], S);
  room.seat(-45.7, FOURTH, edge - 0.72, S, [-45.7, -8.8], STOOL, 'Sit at the rail');
}
const CAR = new THREE.BoxGeometry(1, 1, 1);

function passage(room: Room, f: Furniture, m: Finishes, p: Prints): void {
  const { paper } = p, z = -8.18;
  const show = [['robotArm', P.robotArm, 'Arm that sorts the recycling'], ['bridge', P.bridge, 'Bridge, 900 g. Held 210 kg'], ['turbine', P.turbine, 'Turbine for a rooftop']] as const;
  show.forEach(([key, shape, label], i) => {
    const x = -39.4 + i * 3.1; f.make('plinth', P.plinth, x, 0, z); room.solidAt(x, 0, z, 0, 1.6, 2, 0.7); room.ground(x, 0, z, 1.6, 0.7);
    room.box(m.glass, x - 0.79, x + 0.79, 0.81, 1.95, z - 0.335, z - 0.325); f.make(key, shape, x, 0.81, z + (i ? 0 : -0.1), i === 0 ? N + 0.5 : N); room.box(m.lamp, x - 0.6, x + 0.6, 1.93, 1.945, z - 0.05, z + 0.05);
    paper.hang(p.sign(label, '#26303b', '#ece8dc'), x, 0.62, z - 0.345, N, 0.1);
  });
  f.make('canoe', P.canoe, -27.6, 2.2, -8.15, N); paper.hang(p.sign('Concrete canoe, 6 m, 98 kg', '#26303b', '#ece8dc'), -27.6, 1.5, -7.82, N, 0.14);
  room.box(m.maple, -29.4, -25.8, 0.4, 0.46, -8.35, -7.85, 'walk', true); for (const x of [-29, -26.2]) room.box(m.dark, x - 0.05, x + 0.05, 0, 0.4, -8.3, -7.9);
  room.seat(-28, 0, -8.05, N, [-28, -8.9], 0.46, 'Sit and watch the maker space');
  p.posters.slice(0, 3).forEach((poster, i) => paper.hang(poster, -11.3 + i * 2.6, 1.35, -7.82, N, 1.15));
  paper.hang(p.sign('Maker space', '#f3f1ea', '#74352f'), -24.15, 2.72, -12.17, S, 0.3); p.screens.hang(p.status, -21.6, 1.7, -12.12, S, 0.75);
  paper.hang(p.sign('Lounge', '#f3f1ea', '#26292e'), -22.7, 2.3, -7.9, N, 0.2);
  room.people('passage', [{ at: { u: -36.3, v: -9.3 }, heading: S, kind: 'visitor', pose: 'think' }, { at: { u: -33.6, v: -11.5 }, heading: N, kind: 'visitor', pose: 'crossed' }, { at: { u: -26.4, v: -8.05 }, heading: N, kind: 'student', pose: 'sitPhone', seat: 0.46 }]);
  room.walkers('hall', [[-46.6, -9.9], [-40, -10.1], [-20, -10.1], [-4.5, -10]], 2);
}

function lounge(room: Room, f: Furniture, m: Finishes, p: Prints): void {
  const { x0, x1 } = LOUNGE;
  f.sofa(-20.9, -2.35, N, 3, 0x5e6e6a); f.sofa(-21.95, -4.4, W, 2, 0x8a5a45); f.table(-20.4, -4.2, 0, 1.2, 0.6, PLY, 0x23262b, 0, 0.42); f.books(-20.6, 0.42, -4.2, 0.3, 2); f.cup(-20.1, 0.42, -4.1);
  f.table(-15.8, -3.2, 0, 2.2, 0.95, PLY); f.table(-15.8, -5.9, 0, 2.2, 0.95, PLY);
  const seated: Sitter[] = [{ at: { u: -20.24, v: -2.3 }, heading: N, kind: 'student', pose: 'sitPhone', seat: SOFA }, { at: { u: -21.9, v: -4.75 }, heading: W, kind: 'student', pose: 'talk', seat: SOFA, chat: true }];
  [[-3.2, 0], [-5.9, 1]].forEach(([z, k]) => { for (const x of [-16.4, -15.2]) for (const s of [-1, 1]) { const heading = s > 0 ? N : S; f.chair(x, z + s * 0.78, heading, k ? INK : SAND); if ((x < -16) !== (s > 0) || k) { seated.push(sit(x, z + s * 0.78, heading, x < -16 ? 'laptop' : 'sit', x > -16)); if (x < -16) f.laptop(x, 0.74, z + s * 0.25, heading); else f.books(x, 0.74, z + s * 0.22, heading, 2); } } });
  room.people('lounge', seated);
  room.seat(-16.4, 0, -2.42, N, [-17.5, -2.4]);
  f.plant(x0 + 0.5, -6.9, 1.7); f.plant(x1 - 0.5, -2.3, 1.9); f.sofa(-18.4, -2.35, N, 1, 0x8a5a45); room.seat(-18.4, 0, -2.35, N, [-18.4, -3.3], SOFA, 'Sit in the armchair');
  // A sky of machines, for those outside to see over the sill.
  f.make('plane', P.plane, -18.6, 5.9, -4.3, -0.9); f.make('drone', P.drone, -15.2, 5.1, -4.8, 0.4); f.make('drone', P.drone, -21.2, 4.9, -3.4, 1.2); f.make('drone', P.drone, -14.6, 6.2, -3, 0.9);
  for (const [x, y, z] of [[-15.2, 5.1, -4.8], [-21.2, 4.9, -3.4], [-14.6, 6.2, -3]]) room.bar(m.black, [x, y + 0.2, z], [x, 7.6, z], 0.008, false, false);
  p.paper.hang(p.banners[1], x1 - 0.03, 5.2, -4.6, E, 4.2); p.paper.hang(p.banners[0], x0 + 0.03, 5.2, -4.6, W, 4.2);
  p.paper.hang(p.whiteboard, x1 - 0.03, 1.55, -4.6, E, 1.3);
}

function mall(room: Room, f: Furniture, m: Finishes, p: Prints): void {
  const { x0, x1, z0, y } = MALL, { paper } = p;
  // Help desk on the east side, with somebody behind it.
  f.counter(5.9, -8.6, E, 3.6, 0x74352f, 0xb8946a, y, 1.05, 0.75); room.box(m.maple, x1 - 0.06, x1, y, 3, -11.2, -6);
  paper.hang(p.sign('Student help desk', '#f3f1ea', '#74352f'), x1 - 0.08, 1.75, -8.6, E, 0.36); f.computer(5.95, y + 1.05, -9.3, E); f.bookcase(x1 - 0.2, -10.4, E, 0.9, 1.4, false, y, PLY); f.cup(5.8, y + 1.05, -7.7);
  p.notices.forEach((n, i) => paper.hang(n, x1 - 0.03, 0.75, -5.2 + i * 0.78, E, 0.9));
  paper.hang(p.history, 2.6, 1.4, z0 + 0.03, S, 1.25); paper.hang(p.directory, x0 + 0.03, 0.75, -5, W, 1.7);
  f.sofa(0.6, -11.5, S, 3, 0x5e6e6a, y); f.make('bag', P.bag, -0.75, y, -10.6, 1); f.sofa(3.6, -11.5, S, 2, 0x8a5a45, y); f.roundTable(2.15, -10.4, 0.7, 0xdad6cc, y, 0.45);
  f.plant(-0.6, -11.6, 1.9, y); f.plant(7.3, -3, 2, y); f.plant(-0.7, -3, 1.6, y); f.bins(-0.9, -6.9, W, y); room.box(m.black, 1.1, 5.7, y, y + 0.012, -4, -2.5);
  room.seat(0, y, -11.45, S, [0, -10.4], SOFA);
  room.people('mall', [{ at: { u: 6.75, v: -8.7 }, heading: E, kind: 'student', pose: 'talk', chat: true, look: { top: 0x2f4a6b } }, { at: { u: 4.95, v: -8.6 }, heading: W, kind: 'queuing', pose: 'stand' }, { at: { u: 4.1, v: -8.2 }, heading: W, kind: 'queuing', pose: 'phone' }, { at: { u: 1.25, v: -11.45 }, heading: S, kind: 'student', pose: 'sitPhone', seat: SOFA }, { at: { u: 3.3, v: -11.45 }, heading: S, kind: 'student', pose: 'sit', seat: SOFA }], y);
}

function west(room: Room, f: Furniture, m: Finishes, p: Prints): void {
  const { x0, z0, z1, y } = WEST, { paper } = p;
  f.rail([-69.5, -17.62], [-53.2, -17.62], y, 0, null, m.steel); f.rail([-55.5, -14.85], [-53.2, -14.85], y, 0, null, m.steel);
  room.bar(m.steel, [-69.5, y + 0.95, z0 + 0.08], [-53.2, 0.95, z0 + 0.08], 0.045);
  p.posters.forEach((poster, i) => { const x = -65.4 + i * 1.95; paper.hang(poster, x, y + 1.75, z1 - 0.03, N, 1.18); room.box(m.black, x - 0.5, x + 0.5, y + 2.62, y + 2.68, z1 - 0.3, z1 - 0.22); room.box(m.lamp, x - 0.46, x + 0.46, y + 2.61, y + 2.62, z1 - 0.3, z1 - 0.23); });
  p.banners.forEach((banner, i) => paper.lay(banner, new THREE.Matrix4().makeTranslation(-67.4 + i * 5.4, 1.35, z0 + 0.03).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)).multiply(new THREE.Matrix4().makeScale(1.5, 4.9, 1))));
  for (const x of [-71.6, -68.9]) { f.make('booth', P.booth, x, y, z1 - 0.65); room.solidAt(x, y, z1 - 0.65, 0, 2.3, 1.2, 1.2); room.ground(x, y, z1 - 0.65, 2.3, 1.2); }
  f.laptop(-71.7, y + 0.755, z1 - 0.7, E); f.cup(-68.8, y + 0.755, z1 - 0.5);
  room.people('west', [{ at: { u: -70.95, v: z1 - 0.65 }, heading: E, kind: 'studying', pose: 'laptop', seat: 0.45 }, { at: { u: -69.55, v: z1 - 0.65 }, heading: W, kind: 'studying', pose: 'sit', seat: 0.45, chat: true }, { at: { u: -68.25, v: z1 - 0.65 }, heading: E, kind: 'studying', pose: 'talk', seat: 0.45, chat: true }, { at: { u: -62.4, v: z1 - 1.35 }, heading: S, kind: 'visitor', pose: 'think' }, { at: { u: -61.5, v: z1 - 1.45 }, heading: -0.35, kind: 'visitor', pose: 'pocket' }], y);
  f.plant(-74.4, z1 - 0.6, 1.9, y); f.bins(-52.85, -11.1, W); f.plant(-52.6, -9.7, 1.6);
  f.bookcase(-51.6, z0 + 0.2, S, 1.8, 2.1, false, 0, PLY); p.notices.forEach((n, i) => paper.hang(n, LANDING_WALL, 1.6, -16.6 + i * 0.85, E, 0.95));
  room.box(m.black, x0 + 0.1, x0 + 1.7, y, y + 0.012, -18.9, -14.5);
}
const LANDING_WALL = -50.23;

export function furnish(room: Room, f: Furniture, m: Finishes, p: Prints): void { atrium(room, f, m, p); passage(room, f, m, p); lounge(room, f, m, p); mall(room, f, m, p); west(room, f, m, p); }
