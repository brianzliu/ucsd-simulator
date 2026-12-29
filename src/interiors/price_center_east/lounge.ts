/** The 24-hour lounge by the drive, the den under The Loft and the dance studio above the lounge. */
import * as THREE from 'three';
import type { Sitter } from '../../world/campusLife/pastimes';
import { DEN, F2, LOUNGE, type Build } from './kit';

export function buildLounge(b: Build): Sitter[] {
  const { room, m, f } = b, y = LOUNGE, people: Sitter[] = [], orange = 0x94604d, teal = 0x567378, stone = 0x8b8a83;
  // Two islands of sofas on rugs, study tables at the west glass, a bar along the east.
  for (const [x, z, c] of [[142.4, 114.6, 0x35505a], [148.6, 116.4, 0x6b4a38]] as const) { room.block(new THREE.MeshStandardMaterial({ color: c, roughness: 1 }), x, y, z, 0, 4.6, 0.015, 4.2, false, false); f.roundTable(x, z, 1.05, 0xa08a6c, y, 0.42); f.books(x + 0.2, y + 0.42, z, 0.6, 2); f.cup(x - 0.3, y + 0.42, z + 0.1); }
  f.sofa(142.4, 116.4, Math.PI, 3, orange, y); f.sofa(142.4, 112.8, 0, 3, teal, y); f.sofa(140.2, 114.6, Math.PI / 2, 1, stone, y);
  f.sofa(148.6, 118.2, Math.PI, 3, teal, y); f.sofa(146.5, 116.4, Math.PI / 2, 1, orange, y); f.sofa(150.7, 116.4, -Math.PI / 2, 1, orange, y);
  for (const z of [111.6, 115.4, 119.2]) { const x = 136.95 - (z - 111) * 0.12; f.table(x + 0.6, z, Math.PI / 2, 1.8, 0.8, 0xa08a6c, 0x2a2d31, y); for (const s of [-0.45, 0.45]) f.chair(x + 1.35, z + s, -Math.PI / 2, 0xcfcfc9, y); }
  for (let z = 110.2; z < 115; z += 1.1) f.stool(152.4, z, 0, 0xa08a6c, y); room.box(m.oak, 152.75, 153.25, y + 1, y + 1.05, 109.4, 115.4); room.solid(152.75, 153.3, y, y + 1.05, 109.4, 115.4);
  for (const [x, z] of [[151.9, 109.6], [145.6, 110], [152.4, 120.2], [139.2, 120.2]] as const) f.plant(x, z, 2, y, 0x50585a);
  // Oak canopy with lamps, and timber fins that separate the steps.
  for (const [x, z, r] of [[142.4, 114.6, 2.6], [148.6, 116.4, 2.4]] as const) { room.round(m.oak, x, 2.6, z, r, 0.08, false, false); room.round(m.lamp, x, 2.57, z, r - 0.3, 0.035, false, false); for (const s of [-1, 1]) room.bar(m.dark, [x + s, 2.66, z], [x + s, 2.95, z], 0.02, false, false); }
  for (let z = 111; z < 121; z += 2.2) for (const x of [138.4, 146, 151.6]) if (Math.abs(x - 146) > 0.1 || z < 113) room.round(m.lamp, x, 2.94, z, 0.2, 0.025, false, false);
  const sit = (u: number, v: number, heading: number, pose: Sitter['pose'], seat = 0.42, chat = false): void => { people.push({ at: { u, v }, heading, kind: pose === 'laptop' ? 'studying' : 'student', pose, seat, chat }); };
  sit(141.8, 116.28, Math.PI, 'sit', 0.42, true); sit(143.1, 116.28, Math.PI, 'sitPhone'); sit(142.4, 112.92, 0, 'sit', 0.42, true); sit(148.0, 118.08, Math.PI, 'laptop'); 
  sit(138.23, 111.15, -Math.PI / 2, 'laptop', 0.45); f.laptop(137.65, y + 0.74, 111.15, -Math.PI / 2); sit(137.77, 114.95, -Math.PI / 2, 'laptop', 0.45); f.laptop(137.2, y + 0.74, 114.95, -Math.PI / 2);
  sit(152.4, 111.3, Math.PI / 2, 'laptop', 0.76); f.laptop(152.95, y + 1.05, 111.3, Math.PI / 2);
  room.seat(149.2, y, 118.1, Math.PI, [147.2, 119.4], 0.42, 'Sink into the sofa');
  return people;
}

export function buildDen(b: Build): Sitter[] {
  const { room, m, f } = b, y = DEN, people: Sitter[] = [], [blue, rust, moss] = [0x4a6070, 0x8c5a48, 0x70765c];
 // Table tennis between the food court and the booths, and rugs under the chairs.
  f.make('tennis', (k) => { k.box(2.74, 0.04, 1.525, 0, 0.74, 0, 0x2f5560).box(2.74, 0.004, 0.03, 0, 0.763, 0, 0xe8e8e2).box(0.02, 0.15, 1.7, 0, 0.83, 0, 0xd4d8d6); for (const s of [-1, 1]) for (const q of [-1, 1]) k.box(0.06, 0.72, 0.06, s * 1.1, 0.36, q * 0.6, 0x2a2d31); }, 165.6, -1.05, 174.6, 0.2);
  room.solidAt(165.6, -1.05, 174.6, 0.2, 2.74, 0.76, 1.525, { tag: 'furniture' }); room.ground(165.6, -1.05, 174.6, 2.6, 1.4, 0.2);
  people.push({ at: { u: 163.7, v: 175 }, heading: Math.PI / 2 + 0.2, kind: 'student', stance: 'racket', look: { bag: null } }, { at: { u: 167.5, v: 174.2 }, heading: -Math.PI / 2 + 0.2, kind: 'student', stance: 'racket', look: { bag: null } });
  for (const [x, z, w, d, c] of [[159.8, 190, 5, 5.4, 0x5d5348], [163.4, 185.2, 7, 4.2, 0x44535a], [164.6, 195, 4.4, 3.4, 0x5d5348]] as const) room.block(new THREE.MeshStandardMaterial({ color: c, roughness: 1 }), x, y, z, 0, w, 0.014, d, false, false);
  for (const [x, z, yaw, c] of [[169.4, 184.6, -1.2, moss], [168.6, 189.4, -1.9, blue]] as const) { f.sofa(x, z, yaw, 2, c, y); f.roundTable(x - 1.3, z + (z > 186 ? 0.5 : -0.4), 0.7, 0xa08a6c, y, 0.42); }
  // Booths against the concrete, a long table, armchairs by the south glass, and stripes of colour on the wall.
  room.wall(m.oak, [155.7, 171.2], [155.7, 179.4], -1.05, 1.6, 0.08, false);
  for (const z of [172.5, 175.1, 177.7]) { f.sofa(156.4, z, Math.PI / 2, 2, [blue, rust, moss][Math.round((z - 172.5) / 2.6)], -1.05); f.table(157.6, z, Math.PI / 2, 1.4, 0.7, 0xa08a6c, 0x2a2d31, -1.05); for (const s of [-0.35, 0.35]) f.chair(158.35, z + s, -Math.PI / 2, 0xcfcfc9, -1.05); }
  [m.teal, m.ochre, m.red, m.blue, m.green].forEach((material, i) => room.box(material, 155.62, 155.66, 1.75 + (i % 2) * 0.25, 2.8, 171.4 + i * 1.6, 172.7 + i * 1.6));
  f.table(163.4, 185.2, 0.32, 4.8, 1.2, 0x9b7a50, 0x2a2d31, y); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const u = -1.7 + k * 1.13, c = Math.cos(0.32), q = Math.sin(0.32), dz = s * 0.88; f.chair(163.4 + u * c + dz * q, 185.2 - u * q + dz * c, s > 0 ? Math.PI + 0.32 : 0.32, [0xcfcfc9, 0x4a6070][k % 2], y); if ((k + (s > 0 ? 1 : 0)) % 3 === 0) { people.push({ at: { u: 163.4 + u * c + dz * q, v: 185.2 - u * q + dz * c }, heading: s > 0 ? Math.PI + 0.32 : 0.32, kind: 'studying', pose: 'laptop', seat: 0.45 }); f.laptop(163.4 + u * c + s * 0.34 * q, y + 0.74, 185.2 - u * q + s * 0.34 * c, s > 0 ? Math.PI + 0.32 : 0.32); } }
  for (const [x, z, yaw, c] of [[158.6, 188.4, 0.9, rust], [161, 189, -0.9, blue], [158.4, 191.8, 2.1, moss], [161.2, 191.4, -2.2, rust]] as const) f.sofa(x, z, yaw, 1, c, y);
  f.roundTable(159.8, 190.1, 0.9, 0xa08a6c, y, 0.42); f.cup(159.6, y + 0.42, 190.2);
  f.sofa(164.6, 196.4, Math.PI, 3, blue, y); f.sofa(159, 197.2, Math.PI, 2, moss, y); f.roundTable(164.6, 194.7, 0.9, 0xa08a6c, y, 0.42);
  for (const [x, z] of [[156.6, 197.3], [167.4, 195.8], [173.2, 180.6], [156.6, 182.6]] as const) f.plant(x, z, 2, z < 180 ? -1.05 : y, 0x4c5254);
  people.push({ at: { u: 158.6, v: 188.4 }, heading: 0.9, kind: 'student', pose: 'sit', seat: 0.42, chat: true }, { at: { u: 161, v: 189 }, heading: -0.9, kind: 'student', pose: 'sit', seat: 0.42, chat: true }, { at: { u: 169.1, v: 184.4 }, heading: -1.2, kind: 'student', pose: 'sitPhone', seat: 0.42 }, { at: { u: 156.5, v: 175.4 }, heading: Math.PI / 2, kind: 'studying', pose: 'laptop', seat: 0.42 });
  f.laptop(157.4, -1.05 + 0.74, 175.4, Math.PI / 2);
  for (let i = 0; i < 9; i++) { const z = 183 + (i % 3) * 5, x = 158.4 + Math.floor(i / 3) * 4.6; if (x < 173 - (z - 180) * 0.33) b.pendant(m.warm, x, 0.7, z, 3.2, 0.5, 0.22); }
  for (const z of [172.5, 175.1, 177.7]) b.pendant(m.warm, 157.5, 0.85, z, 3.2, 0.34, 0.2);
  for (const [x, z] of [[164, 174], [169, 174], [173, 172.4], [164, 178], [169, 178]] as const) room.box(m.cool, x - 0.9, x + 0.9, 2.93, 2.97, z - 0.07, z + 0.07);
  room.seat(161.2, y, 191.4, -2.2, [162.4, 190.4], 0.42, 'Sit by the window');
  return people;
}

export function buildStudio(b: Build): Sitter[] {
  const { room, m, f } = b, y = F2, people: Sitter[] = [];
  // Mirrors stand in for a real reflection: pale glass panels with bright edges.
  for (let i = 0; i < 6; i++) { room.box(m.trim, 137.5 + i * 2.4, 139.86 + i * 2.4, y + 0.3, y + 2.9, 123.5, 123.58); room.box(m.smoke, 137.54 + i * 2.4, 139.82 + i * 2.4, y + 0.34, y + 2.86, 123.46, 123.49); }
  for (const h of [0.85, 1.1]) room.bar(m.oak, [137.5, y + h, 123.2], [151.8, y + h, 123.2], 0.045);
  for (let x = 138; x < 152; x += 2.3) room.bar(m.steel, [x, y + 1.1, 123.2], [x, y + 1.1, 123.5], 0.03);
  room.box(m.red, 136.52, 136.56, y, 9.2, 108.8, 123.6); room.box(m.ochre, 153.84, 153.88, y, 9.2, 108.8, 123.6);
  for (let i = 0; i < 5; i++) for (const z of [111.4, 116, 120.6]) { room.box(m.slot, 138.4 + i * 3, 140.4 + i * 3, 8.6, 8.66, z - 0.05, z + 0.05); for (const s of [0.2, 1.8]) room.bar(m.dark, [138.4 + i * 3 + s, 8.66, z], [138.4 + i * 3 + s, 9.25, z], 0.012, false, false); }
  room.box(m.dark, 136.7, 137.4, y, y + 1.1, 110, 111, true); for (const z of [109.6, 111.4]) room.box(m.black, 136.7, 137.2, y, y + 1.4, z - 0.25, z + 0.25);
  f.sign('dance studio', 153.8, y + 3.4, 116.4, -Math.PI / 2, 0.8, '#f4ead6'); room.block(m.blue, 152.8, y, 114, 0, 1, 0.45, 5, true);
  [[142, 113, 'warrior'], [145.4, 112.2, 'tree'], [148.6, 113.2, 'warrior'], [143.6, 117.6, 'mountain']].forEach(([u, v, stance], i) => people.push({ at: { u: +u, v: +v }, heading: 0, kind: 'yogi', stance: stance as Sitter['stance'], look: { wear: ['leggings', 'shorts'], bag: null, cap: null, headphones: null, masculine: i % 3 === 2 } }));
  people.push({ at: { u: 145.2, v: 121.4 }, heading: Math.PI, kind: 'yogi', stance: 'warrior', look: { wear: ['leggings'], top: 0x7d2f35, bag: null } }, { at: { u: 152.75, v: 112.4 }, heading: -Math.PI / 2, kind: 'student', pose: 'sitPhone', seat: 0.45 });
  return people;
}
