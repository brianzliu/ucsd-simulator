/** The hall: long tables under woven lamps, a bench along the courtyard and booths along the walk. */
import * as THREE from 'three';
import type { Sitter } from '../../world/campusLife/pastimes';
import { seededRandom } from '../../game/people/wardrobe';
import { plain } from '../finishes';
import { SEAT } from '../furniture';
import { BASKETS, grain, weaving } from './graphics';
import { POT } from './lobby';
import { CLOTH, wave, type Fit } from './shell';

const CLOTHS = Object.values(CLOTH);
/** A stuffed square, 44 cm wide, thin at the seams. */
function pillow(): THREE.BufferGeometry {
  const shape = new THREE.BoxGeometry(0.44, 0.44, 0.02, 6, 6, 1), at = shape.getAttribute('position');
  for (let i = 0; i < at.count; i++) { const u = at.getX(i) / 0.22, v = at.getY(i) / 0.22; at.setXYZ(i, at.getX(i) * (1 - 0.1 * (1 - v * v)), at.getY(i) * (1 - 0.1 * (1 - u * u)), at.getZ(i) * (1 + 6.5 * (1 - u * u) * (1 - v * v))); }
  shape.computeVertexNormals();
  return shape.rotateX(-0.22);
}

/** A plank with the edges of the tree left on, `l` long along z. */
export function plank(l: number, w: number, thick: number, key: string): THREE.BufferGeometry {
  const random = seededRandom(key), n = 22, side = (s: number): THREE.Vector2[] => { let a = 0; return Array.from({ length: n + 1 }, (_, i) => { a = a * 0.7 + (random() - 0.5) * 0.05; return new THREE.Vector2(s * (w / 2 + a), (i / n - 0.5) * l); }); };
  const shape = new THREE.Shape([...side(1), ...side(-1).reverse()]);
  return new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }).rotateX(Math.PI / 2).translate(0, thick, 0);
}

export function hall({ room, f, m }: Fit): Sitter[] {
  const people: Sitter[] = [], wood = grain(0x9c7d5e), sit = (x: number, z: number, heading: number, seat: number, pose: Sitter['pose'] = 'sit', chat = true): void => { people.push({ at: { u: x, v: z }, heading, kind: pose === 'laptop' ? 'studying' : 'student', pose, seat, chat }); };
  const pendant = (shape: keyof typeof BASKETS, x: number, y: number, z: number, scale = 1): void => {
    room.thing(BASKETS[shape], m.weave, x, y, z, (x + z) % 3, scale, false);
    room.round(m.lamp, x, y + 0.1 * scale, z, 0.13 * scale, 0.14 * scale, false, false);
    room.box(m.dark, x - 0.008, x + 0.008, y + 0.5 * scale, wave(x, z) + 0.2, z - 0.008, z + 0.008);
  };

  // Two long tables.
  const top = plank(6.1, 1.05, 0.065, 'long'), food = [0x9c5a30, 0x5f7c3e, 0x9c5a30, 0x5f7c3e];
  for (const [i, z] of [-14.6, -21.9].entries()) {
    room.thing(top, wood, -8.95, 0.69, z, i * Math.PI);
    for (const s of [-2.2, 2.2]) { room.box(m.frame, -9.35, -8.55, 0, 0.06, z + s - 0.05, z + s + 0.05); room.box(m.frame, -9.35, -8.55, 0.62, 0.69, z + s - 0.05, z + s + 0.05); for (const u of [-9.25, -8.65]) room.box(m.frame, u - 0.04, u + 0.04, 0.05, 0.64, z + s - 0.04, z + s + 0.04); }
    room.solid(-9.5, -8.4, 0, 0.75, z - 3.05, z + 3.05, { tag: 'furniture' }); room.ground(-8.95, 0, z, 1.1, 6.1);
    for (let k = 0; k < 8; k++) for (const s of [-1, 1]) {
      const at = z - 2.62 + k * 0.75, n = k + i * 8 + (s > 0 ? 3 : 0), x = -8.95 + s * 0.78;
      f.chair(x, at, -s * Math.PI / 2, CLOTHS[(n * 7) % 5], 0, 0x3b3f40);
      if (n % 5 === 0) { sit(x, at, -s * Math.PI / 2, SEAT, n % 3 === 1 ? 'laptop' : 'sit'); if (n % 3 === 1) f.laptop(-8.95 + s * 0.24, 0.755, at, -s * Math.PI / 2); else f.tray(-8.95 + s * 0.27, 0.755, at, Math.PI / 2, food[n % 4]); }
      else if (n % 5 === 2) f.tray(-8.95 + s * 0.27, 0.755, at, Math.PI / 2, food[n % 4]);
      else if (n % 5 === 3) f.cup(-8.95 + s * 0.2, 0.755, at + 0.1, 0xb96450);
    }
    for (const s of [-1.7, 1.7]) f.make('sauces', (k) => k.box(0.3, 0.05, 0.14, 0, 0.03, 0, 0x6b4c30).post(0.025, 0.03, 0.15, -0.09, 0.04, 0, 0x8c2f24, 8).post(0.025, 0.03, 0.15, 0, 0.04, 0, 0xc29a3e, 8).post(0.03, 0.03, 0.1, 0.09, 0.04, 0, 0xe3dfd4, 8), -8.95, 0.755, z + s, 0.2);
    for (const [k, s] of [-2, 0, 2].entries()) pendant(k === 1 ? 'bowl' : 'bell', -8.95 + (k - 1) * 0.12, 2.5 + (k % 2) * 0.35, z + s, 1.25);
  }

  // A bench runs the length of the courtyard side, with small tables in front.
  const cloth = plain(CLOTH.teal, 0.95), seatWood = m.oak;
  room.box(seatWood, -13.78, -13.12, 0, 0.36, -25.4, -10.9); room.box(cloth, -13.6, -13.08, 0.36, SEAT, -25.4, -10.9); room.box(cloth, -13.66, -13.54, SEAT, 0.95, -25.4, -10.9);
  room.solid(-13.8, -13.08, 0, 0.5, -25.4, -10.9, { tag: 'furniture' });
  for (let i = 0; i < 9; i++) {
    const z = -11.8 - i * 1.58;
    f.table(-12.62, z, Math.PI / 2, 0.75, 0.62, 0xab8c6b, 0x3b3f40); f.chair(-11.98, z, -Math.PI / 2, CLOTHS[(i * 3 + 1) % 5], 0, 0x3b3f40);
    if (i === 2 || i === 4) { sit(-13.3, z, Math.PI / 2, SEAT, i % 4 === 2 ? 'laptop' : 'sit', false); if (i % 4 === 2) f.laptop(-12.78, 0.74, z, Math.PI / 2); else f.tray(-12.76, 0.74, z, Math.PI / 2, food[i % 4]); }
    if (i === 4 || i === 7) { sit(-11.98, z, -Math.PI / 2, SEAT); f.tray(-12.45, 0.74, z, Math.PI / 2, food[(i + 1) % 4]); }
    if (i % 2) pendant('drop', -12.62, 2.35, z, 0.72);
  }
  // Loose cushions.
  const cushion = pillow(), covers = CLOTHS.map((c) => plain(c, 0.97));
  for (let i = 0; i < 13; i++) room.thing(cushion, covers[1 + i * 2 % 3], -13.4, 0.67, -11 - i * 1.08, Math.PI / 2 + (i % 3 - 1) * 0.25);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) if ((i * 5 + r * 3) % 4) room.box(covers[(i + r * 2) % 3], -13.5 + i * 0.95, -12.98 + i * 0.95, 0.425 * (r + 1), 0.425 * (r + 1) + 0.055, -10.42 + r * 0.95, -9.92 + r * 0.95);
  room.seat(-10.9, 0.85, -9.1, Math.PI, [-10.9, -9.9], 0.45, 'Sit on the steps');
  people.push({ at: { u: -12.3, v: -10.1 }, heading: Math.PI, kind: 'studying', pose: 'laptop', seat: 0.46 });

  // Booths along the walk, back to back.
  const backs = weaving(1024, 256, [0x5c3a3c, CLOTH.coral, CLOTH.sand, CLOTH.mustard, CLOTH.teal], 'booth'), pad = plain(0x7c4a3c, 0.93);
  f.plant(-13.1, -25.45, 1.7, 0, POT);
  for (let i = 0; i <= 7; i++) {
    const z = -10.95 - i * 2.08;
    room.box(m.oak, -2.55, -0.45, 0, 1.28, z - 0.04, z + 0.04, true); room.box(m.brass, -2.57, -0.45, 1.28, 1.3, z - 0.05, z + 0.05);
    for (const s of [-1, 1]) {
      if ((s > 0 && !i) || (s < 0 && i === 7)) continue;
      const inner = z + s * 0.07, front = z + s * 0.56;
      room.box(m.oak, -2.5, -0.45, 0, 0.35, Math.min(inner, front - s * 0.05), Math.max(inner, front - s * 0.05)); room.box(pad, -2.5, -0.45, 0.35, SEAT, Math.min(inner, front), Math.max(inner, front));
      room.solid(-2.5, -0.45, 0, 0.46, Math.min(inner, front), Math.max(inner, front), { tag: 'furniture' });
      room.block(backs, -1.48, 0.49, z + s * 0.055, 0, 2.05, 0.77, 0.07, false, false);
    }
    if (i === 7) continue;
    const middle = z - 1.04;
    f.table(-1.42, middle, 0, 1.65, 0.72, 0xab8c6b, 0x3b3f40);
    pendant('drop', -1.42, 2.15, middle, 0.8);
    if (i === 2) { room.seat(-1.9, 0, z - 0.34, Math.PI, [-2.9, z - 0.7], SEAT, 'Take the booth'); f.cup(-1, 0.74, middle, 0xb96450); }
    else if (i === 0 || i === 6) {
      sit(-1.75, z - 0.36, Math.PI, SEAT, i % 2 ? 'sit' : 'sitPhone'); sit(i % 2 ? -1.1 : -1.75, z - 1.72, 0, SEAT);
      f.tray(-1.75, 0.74, middle + 0.2, 0, food[i % 4]); f.tray(i % 2 ? -1.1 : -1.75, 0.74, middle - 0.18, Math.PI, food[(i + 2) % 4]);
    } else { f.tray(-1.4, 0.74, middle, 0.5, 0x9c5a30); f.cup(-1.9, 0.74, middle + 0.1); }
  }

  // High tables stand between the columns.
  for (const [i, z] of [-15.1, -20.1, -25.4].entries()) {
    const high = plank(3.2, 0.62, 0.06, 'high');
    if (i < 2) {
      room.thing(high, wood, -4.5, 1, z); room.solid(-4.8, -4.2, 0, 1.06, z - 1.6, z + 1.6, { tag: 'furniture' }); room.ground(-4.5, 0, z, 0.7, 3.2);
      for (const s of [-1.3, 1.3]) { room.box(m.frame, -4.54, -4.46, 0, 1, z + s - 0.04, z + s + 0.04); room.box(m.frame, -4.75, -4.25, 0, 0.04, z + s - 0.06, z + s + 0.06); }
      for (let k = 0; k < 4; k++) for (const s of [-1, 1]) f.stool(-4.5 + s * 0.52, z - 1.15 + k * 0.76, 0, 0xb08a58);
      f.cup(-4.6, 1.06, z + 0.6, 0xe9e4da); f.laptop(-4.36, 1.06, z - 0.4, -Math.PI / 2); f.books(-4.6, 1.06, z - 1, 0.3, 2);
      for (const s of [-1.05, 0, 1.05]) pendant('drop', -4.5, 2.6, z + s, 0.62);
      room.seat(-5.02, 0, z + (i ? 0.37 : -0.39), Math.PI / 2, [-5.7, z], 0.76, 'Take a stool');
    } else {
      room.box(m.clay, -5, -4, 0, 0.62, z - 1.5, z + 1.5, true);
      for (const s of [-1.05, -0.2, 0.75]) f.plant(-4.5, z + s, 1.7, 0.42, POT);
    }
  }
  people.push({ at: { u: -3.55, v: -16.2 }, heading: -Math.PI / 2, kind: 'student', pose: 'talk', chat: true }, { at: { u: -5.55, v: -21.3 }, heading: Math.PI / 2, kind: 'student', pose: 'phone' });

  // Long woven cloths between the two rows of windows.
  const one = weaving(2048, 170, [CLOTH.sand, 0x8c4a3e, CLOTH.teal, CLOTH.mustard, CLOTH.plum, 0xd9ccb2], 'west'), two = weaving(2048, 170, [CLOTH.sand, CLOTH.teal, CLOTH.coral, 0x4a5a48, CLOTH.mustard, 0xd9ccb2], 'east');
  for (const z of [-14.6, -21.8]) { room.block(one, -13.77, 2.88, z, Math.PI / 2, 6.8, 0.56, 0.02, false, false); room.block(two, -0.31, 2.88, z, Math.PI / 2, 6.8, 0.56, 0.02, false, false); }
  // The wall under the lobby faces the hall.
  room.box(m.clay, -4.7, -2.75, 0, 0.5, -8.6, -7.8, true);
  for (const x of [-4.3, -3.6, -3]) f.plant(x, -8.2, 1.7, 0.2, POT);
  return people;
}
