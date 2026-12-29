/** Lecture hall 101: twelve rows stepping down from the lobby to the blackboards, in the middle of a physics class. */
import * as THREE from 'three';
import type { Sitter } from '../../world/campusLife/pastimes';
import { seededRandom } from '../../game/people/wardrobe';
import { lamp, plain } from '../finishes';
import type { Room } from '../room';
import { board } from './frame';
import { blackboards, boardShape, BOARDS, slides } from './lesson';
import { Kit, LOW } from './parts';

/** Outline: x runs from the back wall to the boards, z from the north wall to the south wall. */
export const HALL = { x0: 5.7, x1: 24.9, z0: 4, z1: 27 } as const;
const { x0, x1, z0, z1 } = HALL, MID = (z0 + z1) / 2, ROWS = 12, FIRST = 7.5, RISE = -LOW / ROWS, TOP = 4.75, SEATS = 0.56;
/** Aisles between three blocks of seats, and the doors at their heads. */
export const AISLES = [MID - 4.62, MID + 4.62] as const;
const AISLE = 1.4, PLATFORM = 21.3, STAGE = LOW + 0.3;
const FABRIC = 0x2f5a5e, FACING = Math.PI / 2;

const box = new THREE.BoxGeometry(1, 1, 1), m = new THREE.Matrix4();

export function buildHall(room: Room, kit: Kit, scrap: { dispose(): void }[]): void {
  const { f } = kit, random = seededRandom('hall 101');
  const teal = plain(0x3d6163, 0.98), clay = plain(0x8f5c4a, 0.98), cloud = plain(0xd8d2c4, 0.9), glow = lamp(0xfff0d4, 2.8), step = plain(0xb9a27a, 0.6);

  // Floors. The carpet runs over every step.
  room.box(kit.carpet, x0, FIRST, -0.3, 0, z0, z1, 'walk');
  for (let i = 0; i < ROWS; i++) {
    const y = -RISE * (i + 1), x = FIRST + i;
    room.box(kit.carpet, x, x + 1, y - 0.4, y, z0, z1, 'walk');
    for (const z of AISLES) {
      room.box(kit.carpet, x, x + 0.5, y, y + RISE / 2, z - AISLE / 2, z + AISLE / 2, 'walk');
      for (const [at, h] of [[x, y + RISE], [x + 0.5, y + RISE / 2]] as const) room.box(step, at - 0.05, at + 0.004, h - 0.03, h + 0.004, z - AISLE / 2, z + AISLE / 2);
      for (const k of [-1, 1]) room.box(glow, x + 0.7, x + 0.85, y + 0.1, y + 0.13, z + k * (AISLE / 2 + 0.012) - 0.008, z + k * (AISLE / 2 + 0.012) + 0.008);
    }
  }
  room.box(kit.carpet, FIRST + ROWS, x1, LOW - 0.3, LOW, z0, z1, 'walk');
  room.box(kit.stage, PLATFORM, x1, LOW, STAGE, z0 + 2.6, z1 - 1.5, 'walk');
  room.box(kit.stage, PLATFORM - 0.32, PLATFORM, LOW, LOW + 0.15, z0 + 2.6, z1 - 1.5, 'walk');
  room.box(step, PLATFORM - 0.02, PLATFORM + 0.03, STAGE - 0.03, STAGE + 0.004, z0 + 2.6, z1 - 1.5);

  walls(room, kit, teal, clay);
  // Ceiling: a dark void with pale reflectors hung in it, each turned to send the voice to the back rows.
  room.sheet(kit.dark, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], TOP, true);
  const reflector = (x: number, y: number, z: number, w: number, d: number, tilt: number, material: THREE.Material): void => room.put(box, material, m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), tilt), new THREE.Vector3(w, 0.06, d)), false);
  for (let i = 0; i < 6; i++) {
    const x = 7.6 + i * 2.75, y = 3.95 - i * 0.07, tilt = -0.05 - i * 0.035;
    for (const [z, d] of [[MID, 10.6], [MID - 8.45, 5.6], [MID + 8.45, 5.6]]) { reflector(x, y, z, 2.25, d, tilt, cloud); reflector(x - 1.1, y + 0.05, z, 0.07, d, tilt, kit.oak); reflector(x + 1.38, y + 0.12, z, 0.09, d - 0.6, 0, glow); }
    for (const z of [MID - 5.5, MID + 5.5]) for (const k of [-0.8, 0.8]) room.bar(kit.dark, [x + k, y, z], [x + k, TOP, z], 0.02, false, false);
    for (const z of AISLES) room.round(glow, x, y - 0.045 - 0.02, z - 0.05, 0.14, 0.02, false, false);
  }

  // Seats: tipped up when empty, with the tablet swung away.
  let taught = 0;
  const sat = (row: number): number => row < 2 ? 0.05 : row < 6 ? 0.13 : 0.11;
  for (let i = 0; i < ROWS; i++) {
    const x = FIRST + i + 0.36, y = -RISE * (i + 1), row: Sitter[] = [];
    for (const [from, n] of [[MID - 5.32 - 10 * SEATS, 10], [MID - 7 * SEATS, 14], [MID + 5.32, 10]] as const) {
      room.solid(x - 0.3, x - 0.2, y, y + 0.86, from, from + n * SEATS, { tag: 'furniture' });
      room.ground(x, y, from + n * SEATS / 2, 0.62, n * SEATS);
      for (let k = 0; k < n; k++) {
        const z = from + (k + 0.5) * SEATS, yours = i === 7 && n === 14 && k === 7, taken = !yours && !(n === 14 && i === 7 && (k === 6 || k === 8)) && random() < sat(i) && taught < 18;
        seat(kit, x, y, z, taken || yours);
        if (yours) { room.seat(x, y, z, FACING, [x + 0.42, z], 0.45); continue; }
        if (!taken) continue;
        const kind = random(), writes = kind < 0.35;
        taught++;
        row.push({ at: { u: x, v: z }, heading: FACING + (random() - 0.5) * 0.14, kind: 'studying', seat: 0.45, pose: writes || kind > 0.86 ? 'sit' : 'laptop' });
        if (writes) paper(kit, x + 0.38, y + 0.695, z - 0.05, random); else if (kind <= 0.86) f.laptop(x + 0.36, y + 0.695, z - 0.02, FACING, random() < 0.5 ? 0xb9bcc0 : 0x3a3d42);
        if (random() < 0.7) kit.bag(x + 0.32, z + 0.24, FACING + random(), y, [0x33445c, 0x7a3b36, 0x2b2d31, 0x4f6350][Math.floor(random() * 4)]);
        if (random() < 0.3) f.cup(x + 0.12, y + 0.0, z - 0.25);
      }
    }
    if (row.length) room.people(`row_${i}`, row, y);
  }

  front(room, kit, scrap);
}

function walls(room: Room, kit: Kit, teal: THREE.Material, clay: THREE.Material): void {
  // The back wall, seen from the lobby too, belongs to the lobby. This is its lining.
  const doors = AISLES.map((z) => [z - 0.95, z + 0.95] as const);
  let at: number = z0;
  for (const [a, b] of [...doors, [z1, z1] as const]) {
    room.box(kit.oak, x0, x0 + 0.05, 0, 2.5, at, a); at = b;
    if (b < z1) room.box(kit.sand, x0, x0 + 0.05, 2.36, 2.5, a, b);
  }
  room.box(clay, x0, x0 + 0.05, 2.5, TOP, z0, z1);
  // Window of the projection room, between the doors.
  room.box(kit.dark, x0 + 0.04, x0 + 0.07, 2.75, 3.45, MID - 1.6, MID + 1.6); room.box(kit.steel, x0 + 0.04, x0 + 0.1, 2.7, 2.75, MID - 1.7, MID + 1.7);
  // Side walls: plaster below, upholstered panels of two colours above, following the slope of the floor.
  const door: readonly [number, number] = [19.5, 21.1];
  for (const [z, out] of [[z0, -1], [z1, 1]] as const) {
    const wall = (xa: number, xb: number, y0: number, y1: number): void => room.box(kit.sand, xa, xb, y0, y1, Math.min(z, z + out * 0.25), Math.max(z, z + out * 0.25), true);
    if (out < 0) { wall(x0, door[0], LOW - 0.3, TOP); wall(door[1], x1, LOW - 0.3, TOP); wall(door[0], door[1], LOW + 2.3, TOP); wall(door[0], door[1], LOW - 0.3, LOW); } else wall(x0, x1, LOW - 0.3, TOP);
    const lie = (material: THREE.Material, xa: number, xb: number, y0: number, y1: number, thick: number): void => room.box(material, xa, xb, y0, y1, Math.min(z, z - out * thick), Math.max(z, z - out * thick));
    for (let i = 0; i < 13; i++) {
      const xa = x0 + 0.35 + i * 1.47, floor = -Math.max(0, Math.min(ROWS, Math.floor(xa + 1.4 - FIRST + 1))) * RISE, low = Math.max(floor + 2.45, -0.35);
      if (out > 0 || xa + 1.36 < door[0] || xa > door[1]) lie(kit.oak, xa, xa + 1.36, Math.max(LOW, floor) + 0.02, Math.max(LOW, floor) + 1.15, 0.04);
      lie(i % 3 === 1 ? clay : teal, xa, xa + 1.36, low, low + 1.0, 0.07); lie(i % 3 === 2 ? clay : teal, xa, xa + 1.36, low + 1.07, 3.62, 0.09);
    }
  }
}

/** One tip-up chair, seen from its own middle and facing +z. */
function seat(kit: Kit, x: number, y: number, z: number, down: boolean): void {
  kit.f.make(`tier${down}`, (k) => {
    k.box(0.5, 0.52, 0.05, 0, 0.62, -0.25, FABRIC, -0.14).box(0.46, 0.4, 0.03, 0, 0.6, -0.285, 0x8a6741, -0.14);
    if (down) k.box(0.48, 0.07, 0.44, 0, 0.42, 0.0, FABRIC); else k.box(0.48, 0.42, 0.07, 0, 0.6, -0.16, FABRIC, -0.2);
    k.box(0.05, 0.4, 0.09, 0.275, 0.2, -0.12, 0x2a2c30).box(0.05, 0.05, 0.36, 0.275, 0.64, -0.06, 0x2a2c30).box(0.05, 0.24, 0.06, 0.275, 0.5, -0.18, 0x2a2c30);
    if (down) k.box(0.42, 0.018, 0.28, -0.03, 0.685, 0.36, 0xb08a5a).box(0.03, 0.03, 0.4, 0.24, 0.665, 0.2, 0x2a2c30); else k.box(0.018, 0.3, 0.34, 0.24, 0.48, 0.0, 0xb08a5a);
  }, x, y, z, FACING);
}
function paper(kit: Kit, x: number, y: number, z: number, random: () => number): void { kit.f.make('paper', (k) => k.box(0.21, 0.006, 0.28, 0, 0.003, 0, 0xf4f1e6).box(0.006, 0.008, 0.14, 0.05, 0.01, 0.02, 0x24405f), x, y, z, FACING + (random() - 0.5) * 0.4); }

/** Boards, screens, lectern and the person who teaches. */
function front(room: Room, kit: Kit, scrap: { dispose(): void }[]): void {
  const { f } = kit, black = plain(0x15171a, 0.8), wall = x1 - 0.08;
  room.box(kit.sand, x1, x1 + 0.25, LOW - 0.3, TOP, z0 - 0.25, z1 + 0.25, true);
  room.box(kit.oak, wall, x1, LOW, 1.15, z0 + 0.6, z1 - 0.6);
  for (const z of [z0 + 0.35, z1 - 0.35]) room.box(kit.maroon, x1 - 0.14, x1, LOW, TOP, z - 0.12, z + 0.12);

  // Six blackboards in three pairs of sashes.
  const chalk = blackboards(), w = 3.5, h = 1.3;
  for (let i = 0; i < BOARDS; i++) {
    const row = Math.floor(i / 3), z = MID + (i % 3 - 1) * (w + 0.12), low = STAGE + 0.85 + (row ? 0 : h + 0.1), x = wall - (row ? 0.09 : 0.03);
    const mesh = new THREE.Mesh(boardShape(i, w - 0.08, h - 0.08), chalk);
    mesh.position.set(x - 0.022, low + h / 2, z); mesh.rotation.y = -Math.PI / 2; room.group.add(mesh);
    room.box(kit.steel, x - 0.02, x, low, low + h, z - w / 2, z + w / 2);
    if (row) room.box(kit.steel, x - 0.12, x, low - 0.03, low, z - w / 2, z + w / 2);
  }
  for (let i = 0; i < 4; i++) room.box(kit.steel, wall - 0.12, wall, STAGE + 0.7, STAGE + 0.85 + 2 * h + 0.3, MID + (i - 1.5) * (w + 0.12) - 0.05, MID + (i - 1.5) * (w + 0.12) + 0.05);
  f.make('erasers', (k) => k.box(0.05, 0.04, 0.14, 0, 0.02, 0, 0x3a3f45).box(0.015, 0.015, 0.09, 0, 0.01, 0.2, 0xf0eee6).box(0.015, 0.015, 0.06, 0.02, 0.01, 0.32, 0xe6d27f), wall - 0.15, STAGE + 0.85, MID - 1.2);

  // Two screens above them, changed from the lectern.
  const all = slides(), screens = [0, 1].map((k) => {
    const z = MID + (k ? 2.95 : -2.95), material = plain(0x000000, 0.7, { emissive: 0xffffff, emissiveMap: all[1][k], emissiveIntensity: 0.72 });
    room.box(black, wall - 0.05, wall, 1.24, 4.1, z - 2.3, z + 2.3); room.box(black, wall - 0.2, wall, 4.1, 4.28, z - 2.45, z + 2.45);
    // Seen by the class, the first screen hangs on the left.
    board(room, material, wall - 0.06, 2.67, z, -Math.PI / 2, 4.4, 2.75);
    return material;
  });
  let page = 1;
  room.spot('Next slide', 21.9, STAGE, MID + 6.6, () => { page = (page + 1) % all.length; screens.forEach((s, k) => { s.emissiveMap = all[page][k]; }); });
  scrap.push(...all.flat());
  for (const k of [-1, 1]) f.make('projector', (p) => p.box(0.5, 0.18, 0.42, 0, 0, 0, 0xdcdad4).post(0.06, 0.06, 0.06, 0.12, -0.02, 0.21, 0x17181b).post(0.02, 0.02, 0.9, 0, 0.08, 0, 0x8f959b), 13.6, 3.25, MID + k * 2.95, FACING);

  // Lectern, demonstration table with a mass on a spring, stool, and the lecturer at the board.
  f.make('lectern', (k) => k.box(0.95, 1.0, 0.6, 0, 0.5, 0, 0x8a6741).box(1.05, 0.05, 0.68, 0, 1.04, 0, 0x2a2c30, 0.12).box(0.4, 0.26, 0.02, 0.2, 1.23, 0.14, 0x17181b, -0.3).tube([[-0.4, 1.05, 0.1], [-0.4, 1.3, 0.1], [-0.34, 1.42, -0.02]], 0.008, 0x17181b, 8, 5).box(0.95, 0.08, 0.6, 0, 0.04, 0, 0x2a2c30), 21.9, STAGE, MID + 6.6, -FACING);
  room.solid(21.6, 22.2, STAGE, STAGE + 1.1, MID + 6.1, MID + 7.1);
  f.make('demo', (k) => {
    k.box(2.4, 0.06, 0.8, 0, 0.9, 0, 0x24272b).box(2.3, 0.84, 0.7, 0, 0.45, 0, 0x8a6741).box(0.3, 0.03, 0.24, 0.5, 0.945, 0, 0x5a6067).post(0.012, 0.012, 1.0, 0.5, 0.95, 0, 0xc3c7ca).box(0.4, 0.02, 0.02, 0.32, 1.92, 0, 0xc3c7ca);
    k.tube(Array.from({ length: 73 }, (_, i): [number, number, number] => [0.16 + Math.cos(i * Math.PI / 6) * 0.035, 1.91 - i * 0.0062, Math.sin(i * Math.PI / 6) * 0.035]), 0.004, 0xc3c7ca, 144, 4).post(0.055, 0.055, 0.13, 0.16, 1.33, 0, 0xb08a3a, 14).box(0.04, 0.6, 0.01, 0.32, 1.35, 0.05, 0xf0ead8).box(0.28, 0.03, 0.2, -0.7, 0.945, 0.08, 0x24405f).box(0.24, 0.03, 0.18, -0.68, 0.975, 0.06, 0x7a2e2b);
  }, 22, STAGE, MID - 5.2, -FACING);
  room.solid(21.6, 22.4, STAGE, STAGE + 0.95, MID - 6.4, MID - 4);
  f.stool(23.4, MID + 7.6, 0, 0xa67c4e, STAGE);
  room.people('lecturer', [{ at: { u: 23.3, v: MID + 2.2 }, heading: -FACING - 0.25, kind: 'studying', pose: 'talk', look: { mature: true, masculine: false, glasses: true, top: 0x34505c } }], STAGE);

  // Clock, way out, camera, bin.
  f.make('clock', (k) => k.add(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 28).rotateX(Math.PI / 2), 0x24272b).add(new THREE.CylinderGeometry(0.18, 0.18, 0.042, 28).rotateX(Math.PI / 2), 0xf1efe8).box(0.014, 0.12, 0.05, 0, 0.055, 0, 0x17181b).box(0.1, 0.012, 0.05, 0.045, 0, 0, 0x17181b), x1 - 0.1, 2.9, z1 - 2.2, -FACING);
  board(room, kit.exit, 20.3, LOW + 2.55, z0 + 0.02, 0, 0.42, 0.16);
  for (const z of AISLES) board(room, kit.exit, x0 + 0.08, 2.6, z, FACING, 0.42, 0.16);
  f.make('camera', (k) => k.box(0.12, 0.12, 0.2, 0, 0, 0, 0x24272b).post(0.05, 0.05, 0.1, 0, 0.06, -0.04, 0x24272b).box(0.02, 0.02, 0.02, 0.04, 0.04, 0.11, 0xd43a30), x0 + 0.25, 2.62, MID, FACING);
  f.make('bin', (k) => k.post(0.18, 0.15, 0.55, 0, 0, 0, 0x4a5058, 14), 20.6, LOW, z1 - 0.5);
}
