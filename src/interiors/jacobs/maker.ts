/** The maker space behind the glass of the passage. */
import * as THREE from 'three';
import { PartKit } from '../../world/propKit';
import type { Sitter } from '../../world/campusLife/pastimes';
import { SEAT, STOOL, type Furniture } from '../furniture';
import type { Room } from '../room';
import { MAKER } from './plan';
import type { Prints } from './prints';
import * as P from './projects';
import type { Finishes } from './shell';

const W = Math.PI / 2, E = -Math.PI / 2, N = Math.PI, S = 0, PLY = 0xb8946a, INK = 0x2c3e55;

export function buildMaker(room: Room, f: Furniture, m: Finishes, p: Prints): void {
  const { x0, x1, z0, z1 } = MAKER, { paper } = p, people: Sitter[] = [];
  const stand = (key: string, shape: (typeof P)['laser'], x: number, z: number, yaw: number, w: number, h: number, d: number): void => { f.make(key, shape, x, 0, z, yaw); room.solidAt(x, 0, z, yaw, w, h, d); room.ground(x, 0, z, w, d, yaw); };
  // Machines along the north wall.
  for (let i = 0; i < 4; i++) stand('printers', P.printers, -38.1 + i * 1.25, z0 + 0.34, S, 1.2, 2.1, 0.6);
  for (const x of [-31.6, -29.1]) stand('toolWall', P.toolWall, x, z0 + 0.36, S, 2.4, 1, 0.75);
  stand('laser', P.laser, -26.3, z0 + 0.6, S, 1.5, 1, 0.9); stand('laser', P.laser, -23.9, z0 + 0.6, S, 1.5, 1, 0.9);
  stand('router', P.router, -20.7, z0 + 0.95, S, 2.4, 2, 1.4);
  stand('stock', P.stock, -17.6, z0 + 0.42, S, 1.6, 1.4, 0.7); stand('lockers', P.lockers, -14.6, z0 + 0.28, S, 2.4, 2, 0.5); stand('lockers', P.lockers, -12.1, z0 + 0.28, S, 2.4, 2, 0.5);
  for (const [name, x] of [['3D printers', -36.2], ['Hand tools', -30.4], ['Laser cutters', -25.1], ['CNC router', -20.7], ['Material', -17.6], ['Lockers', -13.3]] as const) paper.hang(p.sign(name), x, 2.62, z0 + 0.03, S, 0.22);
  // Race car by the glass, where the passage can admire it.
  f.make('raceCar', P.raceCar, -34.6, 0.3, -14.1, W); for (const x of [-35.6, -33.6]) room.box(m.red, x - 0.06, x + 0.06, 0, 0.42, -14.35, -13.85); room.solidAt(-34.6, 0, -14.1, W, 1.3, 1.2, 3); room.ground(-34.6, 0, -14.1, 3, 1.4);
  stand('cart', P.cart, -37.4, -14.3, W, 0.75, 0.9, 0.5); stand('cart', P.cart, -30.9, -13.3, N, 0.75, 0.9, 0.5);
  people.push({ at: { u: -35.4, v: -15.35 }, heading: 0.25, kind: 'student', pose: 'work' }, { at: { u: -33.6, v: -15.3 }, heading: 0.1, kind: 'student', pose: 'think', chat: true });
  // Assembly tables.
  for (const [x, i] of [[-35.6, 0], [-28, 1]]) {
    f.table(x, -18.1, 0, 2.8, 1.2, PLY, 0x74352f, 0, 0.92);
    for (const [u, v] of [[-0.8, 0.95], [0.7, 0.95], [-0.2, -0.95], [1, -0.95]]) if (u !== 1 || i) f.stool(x + u, -18.1 + v, 0, 0x2c3e55);
    people.push({ at: { u: x - 0.8, v: -17.15 }, heading: N, kind: 'student', pose: 'work', seat: STOOL }, { at: { u: x - 0.2, v: -19.05 }, heading: S, kind: 'student', pose: 'talk', seat: STOOL, chat: true });
  }
  f.make('drone', P.drone, -35.4, 0.92, -18, 0.5); f.make('robotArm', P.robotArm, -27.4, 0.92, -18.2, -0.8); f.laptop(-36.4, 0.92, -17.85, N); f.laptop(-28.8, 0.92, -17.85, N); f.books(-34.6, 0.92, -18.3, 0.4, 2); f.cup(-28.2, 0.92, -18.5);
  f.make('scraps', P.scraps, -28, 0.92, -18.1); f.make('scraps', P.scraps, -35.2, 0.92, -18.35, 2.8); f.make('scraps', P.scraps, -20.9, 0.79, -20.6, 1);
  for (const [x, z, a] of [[-29.6, -17.2, 0.4], [-19.6, -15.6, 1.4], [-36.9, -17.3, 2.2], [-14.1, -18.9, 0.2]]) f.make('bag', P.bag, x, 0, z, a);
  // Electronics benches, two rows back to back.
  for (const x of [-20.4, -17.9, -14.9]) for (const s of [-1, 1]) {
    const z = -16.9 + s * 0.42, yaw = s > 0 ? N : S;
    f.table(x, z, 0, 2, 0.8, 0xcfcac0, 0x2b2e33); f.make('electronics', P.electronics, x - 0.35 * s, 0.74, z, yaw); f.deskChair(x - 0.35 * s, z + s * 0.78, yaw, INK);
    if ((x < -20) === (s > 0)) people.push({ at: { u: x - 0.35 * s, v: z + s * 0.78 }, heading: yaw, kind: 'studying', pose: 'work', seat: SEAT });
  }
  // Flight cage with a quadcopter that never tires.
  const cx = -11, cz = -14.3;
  for (const x of [cx - 1.9, cx + 1.9]) for (const z of [cz - 1.6, cz + 1.6]) room.box(m.steel, x - 0.03, x + 0.03, 0, 2.85, z - 0.03, z + 0.03);
  for (const s of [-1, 1]) {
    room.box(m.net, cx - 1.9, cx + 1.9, 0.04, 2.8, cz + s * 1.6 - 0.004, cz + s * 1.6 + 0.004); room.box(m.net, cx + s * 1.9 - 0.004, cx + s * 1.9 + 0.004, 0.04, 2.8, cz - 1.6, cz + 1.6);
    for (const y of [0.05, 1.4, 2.8]) { room.box(m.steel, cx - 1.9, cx + 1.9, y - 0.02, y + 0.02, cz + s * 1.6 - 0.02, cz + s * 1.6 + 0.02); room.box(m.steel, cx + s * 1.9 - 0.02, cx + s * 1.9 + 0.02, y - 0.02, y + 0.02, cz - 1.6, cz + 1.6); }
  }
  room.solid(cx - 1.95, cx + 1.95, 0, 2.9, cz - 1.65, cz + 1.65);
  const kit = new PartKit(); P.drone(kit);
  const flier = new THREE.Mesh(kit.build(), f.paint); room.group.add(flier);
  room.moving.push((_, t) => { flier.position.set(cx + Math.sin(t * 0.7) * 1.1, 1.35 + Math.sin(t * 1.1) * 0.35, cz + Math.sin(t * 0.93 + 1) * 0.85); flier.rotation.set(Math.cos(t * 0.93 + 1) * 0.12, t * 0.2, -Math.cos(t * 0.7) * 0.14); });
  people.push({ at: { u: -13.7, v: -14.9 }, heading: W, kind: 'student', pose: 'phone', watch: { u: cx, v: cz } });
  p.notices.forEach((n, i) => paper.hang(n, x0 + 0.03, 1.6, -19 + i * 0.85, W, 0.95)); paper.hang(p.whiteboard, x0 + 0.03, 1.65, -15.3, W, 1.5); paper.hang(p.posters[1], x1 - 0.03, 1.6, -18.6, E, 1.2);
  f.bins(-22.1, z1 - 0.4, N); room.box(m.steel, x0 + 0.02, x0 + 0.2, 1.2, 1.6, -20.7, -20.4);
  room.people('maker', people);
  room.seat(-15.25, 0, -15.7, N, [-14.4, -15.2], SEAT, 'Sit at the solder bench');
}
