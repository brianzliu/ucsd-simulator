/** The basement: a common room at the foot of the stairs and lab B250 behind glass, on the night something is due. */
import * as THREE from 'three';
import type { Sitter } from '../../world/campusLife/pastimes';
import { seededRandom } from '../../game/people/wardrobe';
import { board } from '../center_hall/frame';
import { canvas, plain, tiles } from '../finishes';
import type { Room } from '../room';
import { STAIR, WIDE, type Kit } from './atrium';
import { desktops, plate, queue, whiteboard } from './screens';

const Y = -4.2, HIGH = 2.9, FRONT = 4.15, WEST = -13, BACK = 14.9, SOUTH = -2.4;
export const LIFT_AT = { x: WIDE - 0.02, z: 2 } as const;

export function labs(room: Room, kit: Kit): void {
  const { f } = kit, top = Y + HIGH, east = STAIR.x0 - 0.2, vinyl = tiles(0x8d9694, 0.6, 0x7b8482, false, 0.45), slab = plain(0x596066, 0.95), blue = plain(0x35566b, 0.9);
  // Common room.
  room.box(vinyl, WEST, WIDE, Y - 0.3, Y, SOUTH, FRONT, 'walk'); room.box(kit.carpet, WEST, STAIR.x0, Y - 0.3, Y, FRONT, BACK, 'walk'); room.box(vinyl, STAIR.x0, WIDE, Y - 0.3, Y, FRONT, STAIR.z1, 'walk');
  room.sheet(slab, [[WEST, SOUTH], [WIDE, SOUTH], [WIDE, STAIR.z0], [STAIR.x0, STAIR.z0], [STAIR.x0, BACK], [WEST, BACK]], top, true);
  room.box(kit.white, WEST, WIDE + 0.2, Y, top, SOUTH - 0.2, SOUTH, true); room.box(blue, WIDE, WIDE + 0.2, Y, top, SOUTH, 0, true); room.box(blue, WEST - 0.2, WEST, Y, top, SOUTH, BACK, true); room.box(kit.white, WEST, STAIR.x0, Y, top, BACK, BACK + 0.2, true);
  // Around the stair, up to the floor of the hall.
  room.box(kit.white, east, STAIR.x0, Y, 0, STAIR.z0 - 0.05, BACK, true); room.box(kit.white, STAIR.x0, WIDE, Y, -0.3, STAIR.z1, STAIR.z1 + 0.2, true); room.box(kit.white, STAIR.x0, WIDE, top, -0.3, STAIR.z0 - 0.15, STAIR.z0);

  // Glass between the common room and the lab, with an open door.
  const door = [0.6, 2.2] as const;
  for (const [a, b] of [[WEST, door[0]], [door[1], east]]) { room.box(kit.clear, a, b, Y + 0.9, top - 0.3, FRONT + 0.05, FRONT + 0.07); room.box(kit.white, a, b, Y, Y + 0.9, FRONT, FRONT + 0.12); room.box(kit.steel, a, b, Y + 0.88, Y + 0.95, FRONT - 0.02, FRONT + 0.14); room.solid(a, b, Y, top, FRONT, FRONT + 0.12); }
  room.box(kit.white, WEST, east, top - 0.3, top, FRONT, FRONT + 0.12);
  for (let x = WEST; x < door[0] - 0.2; x += 1.7) room.box(kit.steel, x - 0.03, x + 0.03, Y + 0.9, top - 0.3, FRONT, FRONT + 0.12);
  for (const x of door) room.box(kit.steel, x - 0.04, x + 0.04, Y, top - 0.3, FRONT - 0.02, FRONT + 0.14); room.box(kit.door, door[0] - 0.02, door[0] + 0.04, Y + 0.01, Y + 2.3, FRONT + 0.14, FRONT + 1.6);
  board(room, plate('B250', 'Computer lab'), 2.6, Y + 1.6, FRONT - 0.03, Math.PI, 0.36, 0.28);
  f.sign('Computer labs', -4, top - 0.15, FRONT - 0.02, Math.PI, 0.26, '#25414a');

  // Pipes, ducts and trays below the slab.
  room.bar(kit.steel, [WEST, top - 0.28, 1.6], [WIDE, top - 0.28, 1.6], 0.42, false, false); room.bar(blue, [WEST, top - 0.12, 0.7], [WIDE, top - 0.12, 0.7], 0.1, false, false); room.bar(kit.door, [WEST, top - 0.1, 0.5], [WIDE, top - 0.1, 0.5], 0.07, false, false);
  for (const z of [6.8, 12.2]) { room.box(kit.dark, WEST, east, top - 0.2, top - 0.16, z - 0.2, z + 0.2); for (const k of [-0.2, 0.2]) room.box(kit.steel, WEST, east, top - 0.2, top - 0.1, z + k - 0.01, z + k + 0.01); }
  for (const [x0, x1, z] of [[-12, -7, -0.6], [-6, -1, -0.6], [0, 5, -0.6], [-12, -5.6, 5.2], [-3.4, 3, 5.2], [-12, -5.6, 8.6], [-3.4, 3, 8.6], [-12, -5.6, 13.7], [-3.4, 3, 13.7]]) { room.box(kit.white, x0, x1, top - 0.36, top - 0.3, z - 0.09, z + 0.09); room.box(kit.lamp, x0 + 0.02, x1 - 0.02, top - 0.375, top - 0.36, z - 0.06, z + 0.06); for (const x of [x0 + 0.5, x1 - 0.5]) room.bar(kit.dark, [x, top - 0.3, z], [x, top, z], 0.015, false, false); }

  common(room, kit); machines(room, kit, east);

  // The lift, on both floors.
  for (const [y, name] of [[Y, 'B'], [0, '1']] as const) {
    const { x, z } = LIFT_AT, faced = plain(0x59666a, 0.5);
    room.box(faced, x - 0.05, x + 0.02, y, y + 2.4, z - 0.95, z + 0.95); for (const k of [-1, 1]) room.box(kit.steel, x - 0.08, x, y + 0.02, y + 2.15, Math.min(z + k * 0.01, z + k * 0.6), Math.max(z + k * 0.01, z + k * 0.6));
    room.box(kit.dark, x - 0.09, x, y + 0.95, y + 1.25, z + 0.72, z + 0.82); f.sign(name, x - 0.07, y + 2.28, z, -Math.PI / 2, 0.24, '#f0ece0');
  }
  room.lift('Lift to the first floor', [WIDE - 0.7, Y, 2], [WIDE - 1.1, 0, 2], -Math.PI / 2); room.lift('Lift to the basement labs', [WIDE - 0.7, 0, 2], [WIDE - 1.1, Y, 2], -Math.PI / 2);
}

function common(room: Room, kit: Kit): void {
  const { f } = kit;
  // Whiteboards the length of the wall.
  for (const [which, x] of [['memory', -3.6], ['hours', 2.2]] as const) { room.box(kit.steel, x - 2.66, x + 2.66, Y + 0.72, Y + 2.52, SOUTH, SOUTH + 0.03); board(room, whiteboard(which), x, Y + 1.62, SOUTH + 0.04, 0, 5.2, 1.73); room.box(kit.steel, x - 2.6, x + 2.6, Y + 0.7, Y + 0.72, SOUTH, SOUTH + 0.1); }
  f.sofa(-1.6, -1.4, 0, 3, 0x94664e, Y); f.sofa(-5.4, -1.4, 0, 3, 0x3f6e6a, Y); f.roundTable(-1.6, -0.1, 0.8, 0x9c7a5c, Y, 0.4); f.roundTable(-5.4, -0.1, 0.8, 0x9c7a5c, Y, 0.4); f.cup(-1.4, Y + 0.4, -0.2); f.cup(-5.6, Y + 0.4, 0); f.books(-1.8, Y + 0.4, 0, 0.6, 3);
  f.make('pizza', (k) => k.box(0.42, 0.04, 0.42, 0, 0.02, 0, 0xc9b08a).box(0.42, 0.42, 0.02, 0, 0.2, 0.22, 0xc9b08a, 0.25).post(0.18, 0.18, 0.012, 0, 0.04, 0, 0xcf8f3e, 20).box(0.05, 0.004, 0.05, 0.05, 0.053, 0.05, 0xa63d28).box(0.05, 0.004, 0.05, -0.07, 0.053, -0.03, 0xa63d28).box(0.05, 0.004, 0.05, 0.02, 0.053, -0.1, 0xa63d28), -5.2, Y + 0.4, -0.15, 0.4);
  room.people('common', [
    { at: { u: -2.2, v: -1.32 }, heading: 0, kind: 'studying', seat: 0.42, pose: 'laptop' }, { at: { u: -6, v: -1.32 }, heading: 0, kind: 'studying', seat: 0.42, chat: true }, { at: { u: -4.8, v: -1.32 }, heading: 0, kind: 'studying', seat: 0.42, chat: true },
    { at: { u: 1.7, v: -1.5 }, heading: Math.PI, kind: 'studying', pose: 'point' }, { at: { u: 3, v: -1.1 }, heading: Math.PI + 0.5, kind: 'studying', pose: 'think' },
  ], Y);
  room.seat(-1.0, Y, -1.32, 0, [-0.1, -0.2], 0.42);
  // Snack corner at the far end.
  const front = (title: string, base: string, cans: boolean): THREE.MeshStandardMaterial => plain(0x000000, 0.4, { emissive: 0xffffff, emissiveIntensity: 0.7, emissiveMap: canvas(384, 768, (ink, w, h) => {
    ink.fillStyle = base; ink.fillRect(0, 0, w, h); ink.fillStyle = '#10161c'; ink.fillRect(24, 96, 262, 560);
    for (let r = 0; r < 6; r++) { ink.fillStyle = '#e8edf0'; ink.fillRect(24, 180 + r * 93, 262, 5); for (let c = 0; c < 5; c++) { ink.fillStyle = ['#b8433a', '#d8a63a', '#3f7a56', '#2f5f97', '#d8d3c6', '#7d4a86'][(r * 5 + c * 2 + (cans ? 2 : 0)) % 6]; if (cans) ink.fillRect(38 + c * 50, 118 + r * 93, 30, 62); else ink.fillRect(32 + c * 50, 124 + r * 93, 42, 56); } }
    ink.fillStyle = '#ffffff'; ink.font = '700 54px "Helvetica Neue", Arial'; ink.fillText(title, 24, 70); ink.fillStyle = '#1a2026'; ink.fillRect(306, 230, 56, 90); ink.fillStyle = '#7fe0a4'; ink.fillRect(312, 240, 44, 22); ink.fillStyle = '#0c0f12'; ink.fillRect(24, 680, 262, 60);
  }) });
  for (const [z, title, base, cans] of [[-1.7, 'Snacks', '#5b3a2a', false], [-0.66, 'Drinks', '#1f4a57', true], [0.38, 'Coffee', '#3a2f2a', true]] as const) {
    f.make('machine', (k) => k.box(0.98, 1.86, 0.82, 0, 0.96, 0, 0x23282c).box(0.9, 0.06, 0.7, 0, 0.03, 0, 0x17181b), WEST + 0.43, Y, z, Math.PI / 2); board(room, front(title, base, cans), WEST + 0.846, Y + 0.98, z, Math.PI / 2, 0.9, 1.8); room.solid(WEST, WEST + 0.86, Y, Y + 1.9, z - 0.5, z + 0.5);
  }
  f.roundTable(-9.6, 0.4, 0.8, 0xe4e0d6, Y, 1.05); for (const k of [-1, 1]) f.stool(-9.6 + k * 0.7, 0.4, 0, 0x9c7a5c, Y); f.cup(-9.7, Y + 1.05, 0.5); f.bins(-10.6, SOUTH + 0.32, 0, Y);
  room.people('snacks', [{ at: { u: -11.5, v: -0.7 }, heading: -Math.PI / 2, kind: 'queuing', pose: 'think' }, { at: { u: -8.9, v: 0.4 }, heading: -Math.PI / 2, kind: 'studying', seat: 0.76, pose: 'sitPhone' }], Y);
  room.walkers('common', [[5.6, 2.9], [-7.6, 2.9]], 1, Y);
}

function machines(room: Room, kit: Kit, east: number): void {
  const { f } = kit, random = seededRandom('b250'), pictures = desktops(), people: Sitter[] = [], shells = [0x23282c, 0x7a3b36, 0x33445c, 0x4f6350];
  for (let r = 0; r < 5; r++) for (const [bank, from] of [-12, -3.7].entries()) {
    const z = 6.15 + r * 1.75, w = 6.4;
    f.table(from + w / 2, z, 0, w, 0.76, 0xd9d5ca, 0x3a4045, Y);
    room.box(kit.teal, from + 0.05, from + w - 0.05, Y + 0.76, Y + 1.12, z + 0.34, z + 0.37);
    for (let i = 0; i < 5; i++) {
      const x = from + 0.64 + i * 1.28, yours = r === 3 && bank === 1 && i === 2, here = !yours && people.length < 13 && random() < 0.36, on = here || yours || random() < 0.45;
      f.computer(x, Y + 0.74, z + 0.1, 0);
      if (on) board(room, pictures[Math.floor(random() * 3)], x, Y + 1.065, z + 0.177, Math.PI, 0.53, 0.31);
      f.deskChair(x + (here || yours ? 0 : (random() - 0.5) * 0.2), z - (here || yours ? 0.62 : 0.5 + random() * 0.3), here || yours ? 0 : (random() - 0.5) * 1.6, 0x2f3a40, Y);
      if (yours) { room.seat(x, Y, z - 0.6, 0, [x, z - 1.15], 0.45, 'Log in and get to work'); continue; }
      if (!here) continue;
      people.push({ at: { u: x, v: z - 0.6 }, heading: 0, kind: 'studying', seat: 0.45, pose: random() < 0.75 ? 'laptop' : random() < 0.5 ? 'sitPhone' : 'sit' });
      if (random() < 0.6) f.cup(x + 0.48, Y + 0.74, z - 0.05, random() < 0.5 ? 0xe9e4da : 0x8f3f36);
      if (random() < 0.7) { const color = shells[Math.floor(random() * 4)]; f.make(`bag${color}`, (k) => k.box(0.32, 0.4, 0.17, 0, 0.21, 0, color, -0.12).box(0.24, 0.2, 0.07, 0, 0.15, 0.12, color, -0.12), x + 0.5, Y, z - 0.35, random() * 3); }
    }
  }
  people.push({ at: { u: -4.7, v: 9.2 }, heading: Math.PI / 2 + 0.3, kind: 'studying', pose: 'talk', look: { top: 0x3f6e6a } });
  room.people('lab', people, Y);
  // Front of the lab: a screen with the help queue between two whiteboards.
  room.box(kit.dark, -6.1, -3.1, Y + 0.95, Y + 2.68, BACK - 0.05, BACK); board(room, queue(), -4.6, Y + 1.82, BACK - 0.06, Math.PI, 2.9, 1.63);
  room.box(kit.steel, -12.1, -6.9, Y + 0.9, Y + 2.7, BACK - 0.03, BACK); board(room, whiteboard('memory'), -9.5, Y + 1.8, BACK - 0.04, Math.PI, 5.1, 1.7);
  room.box(kit.steel, -2.3, 2.9, Y + 0.9, Y + 2.7, BACK - 0.03, BACK); board(room, whiteboard('trees'), 0.3, Y + 1.8, BACK - 0.04, Math.PI, 5.1, 1.7);
  // Printer and paper by the door.
  f.make('printer', (k) => k.box(0.6, 0.7, 0.55, 0, 0.35, 0, 0xd3d1ca).box(0.64, 0.28, 0.58, 0, 0.86, 0, 0x4a5258).box(0.4, 0.02, 0.3, 0, 1.0, 0.1, 0xf4f2ea).box(0.16, 0.1, 0.02, 0.18, 0.92, 0.3, 0x7fb6c8), east - 0.4, Y, 5.2, -Math.PI / 2); room.solid(east - 0.7, east, Y, Y + 1, 4.9, 5.5);
}
