/** The food court on level 1: four kitchens under the east wing, tables under the galleries, study rooms and a market to the west. */
import * as THREE from 'three';
import { poster } from '../finishes';
import type { Sitter } from '../../world/campusLife/pastimes';
import { F1, type Build } from './kit';

const FONT = '"Helvetica Neue", Arial, sans-serif';
const SHOPS = [
  { name: 'bakery', z: 130, color: 0x8a5a3c, ink: '#f3e6d2', menu: ['Pan dulce  2.75', 'Croissant  3.50', 'Avocado toast  7.25', 'Drip coffee  2.95', 'Latte  4.75', 'Hot chocolate  4.25'] },
  { name: 'grill', z: 137, color: 0x8c3528, ink: '#fbeee2', menu: ['Burger  7.95', 'Veggie burger  7.95', 'Chicken strips  8.50', 'Fries  3.25', 'Sweet potato fries  3.95', 'Shake  4.95'] },
  { name: 'noodles & rice', z: 144, color: 0x2e6a63, ink: '#eef6ee', menu: ['Pho  10.95', 'Bun bowl  10.50', 'Garlic noodles  9.25', 'Tofu rice plate  9.75', 'Spring rolls  5.50', 'Iced tea  2.95'] },
  { name: 'tea bar', z: 151, color: 0x4b466f, ink: '#f4ecfa', menu: ['Milk tea  5.25', 'Taro milk tea  5.50', 'Mango green tea  5.25', 'Popcorn chicken  6.75', 'Boba  0.75', 'Grass jelly  0.75'] },
] as const;
const [FRONT, BACK] = [181.6, 187.4];

export function buildFood(b: Build): Sitter[] {
  const { room, m, f } = b, people: Sitter[] = [];
  SHOPS.forEach((shop, i) => kitchen(b, shop, i, people));
  room.wall(m.white, [FRONT, 129.9], [BACK, 129.9], F1, 3.3); room.wall(m.white, [FRONT, 158], [BACK, 158], F1, 3.3);

  // Queues at two of the counters.
  for (const [u, v, pose] of [[180.5, 139.6, 'stand'], [179.5, 139.9, 'phone'], [180.6, 146.3, 'talk'], [180.4, 153.2, 'stand']] as const) people.push({ at: { u, v }, heading: Math.PI / 2 + (v % 1 - 0.5) * 0.4, kind: 'queuing', pose, look: v % 2 > 1 ? {} : { bag: 0x2d3d57 } });

  // Dark steel counters with bins, napkins and microwaves, set askew as in the photographs.
  const dark = 0x33373b;
  for (const [x, z, w] of [[174.4, 141.4, 5.4], [170.2, 154.6, 4.6]] as const) {
    f.counter(x, z, 1.32, w, dark, 0x4a4e52, F1, 1.02, 0.85);
    for (let k = -1; k <= 1; k++) { const u = x + k * w * 0.3 * Math.cos(1.32), v = z - k * w * 0.3 * Math.sin(1.32); room.block(k ? m.steel : m.dark, u, F1 + 1.02, v, 1.32, k ? 0.2 : 0.5, k ? 0.16 : 0.3, k ? 0.16 : 0.36); }
  }
  f.bins(164.2, 157.4, 0, F1); f.bins(178.9, 128.1, -Math.PI / 2, F1);

  const at = (x: number, z: number, chairs: number, turn: number, who: readonly (readonly [seat: number, pose: 'sit' | 'sitPhone' | 'laptop', chat?: boolean])[], food = 0xb86a34): void => {
    const places = b.cafe(x, z, F1, chairs, turn);
    who.forEach(([k, pose, chat], i) => {
      const p = places[k], a = p.heading + Math.PI, tx = x + Math.sin(a) * 0.24, tz = z + Math.cos(a) * 0.24;
      people.push({ at: p, heading: p.heading, kind: pose === 'laptop' ? 'studying' : 'student', pose, seat: 0.45, chat });
      if (pose === 'laptop') f.laptop(tx, F1 + 0.74, tz, p.heading); else if (i % 2 === 0) f.tray(tx, F1 + 0.74, tz, a, food); else f.cup(tx + 0.05, F1 + 0.74, tz);
    });
  };
  // The well-lit middle, clear of the way from the drive doors to the stair.
  at(158.2, 129.4, 4, 0.4, [[0, 'sit', true], [2, 'sit', true]]); at(161.4, 131.6, 4, 0.9, [[1, 'laptop']]); at(158, 133.6, 4, 0.1, [[0, 'sitPhone']]); at(161.2, 136.1, 4, 0.6, [[0, 'sit', true], [1, 'sit', true]], 0xd1a24a);
  at(157.6, 137.9, 3, 0, []); at(171.6, 129.3, 4, 0.7, [[2, 'sit']]); at(171.2, 133.4, 4, 0.2, [[3, 'laptop']]); at(174, 131.4, 3, 0.5, []);
  at(169.4, 144.6, 4, 0.5, [[0, 'sit', true], [3, 'sit', true]], 0x7b8f4a); at(171.8, 147.6, 4, 0.1, []); at(174.7, 146.8, 4, 0.8, []); at(168.2, 148.6, 3, 0.3, [[0, 'laptop']]);
  at(166.4, 152.6, 4, 0.6, []); at(174.6, 159.6, 4, 0.2, [[0, 'sit', true], [2, 'sit', true]], 0xc65b3b); at(178.2, 162.6, 4, 0.6, []); at(175, 164.6, 4, 0, []); at(181.6, 160.2, 3, 0.4, []);
  at(182, 166, 4, 0.9, [[3, 'sit']]);
  // Bakery seats in the glazed corner by the drive.
  at(179.6, 125.6, 3, 0.4, [[1, 'sit', true], [2, 'sit', true]], 0xd9b36b); at(182.8, 126.6, 3, 1, []); at(185.8, 125.6, 3, 0.2, []);
  for (const [x, z] of [[177.2, 124.6], [186.7, 128.6], [156.4, 127.3], [183.4, 169.6], [163.6, 169.4]] as const) f.plant(x, z, 1.9, F1, 0x3c4a50);

  studyRooms(b, people); market(b, people);
  return people;
}

function kitchen({ room, m, f }: Build, shop: (typeof SHOPS)[number], i: number, people: Sitter[]): void {
  const { z, color, ink, name, menu } = shop, z1 = z + 7, hex = `#${color.toString(16).padStart(6, '0')}`;
  const wall = new THREE.MeshStandardMaterial({ color, roughness: 0.85 });
  room.wall(m.white, [FRONT - 0.2, z1 - 0.05], [BACK, z1 - 0.05], F1, 3.3, 0.24);
  room.wall(m.tile, [BACK, z], [BACK, z1], F1, 3.3, 0.1);
  room.box(wall, FRONT - 0.25, FRONT + 0.05, 1.95, 2.96, z + 0.08, z1 - 0.18); room.box(m.slot, FRONT - 0.3, FRONT - 0.25, 1.9, 1.95, z + 0.08, z1 - 0.18);
  room.box(m.tile, FRONT, FRONT + 0.1, F1, F1 + 1, z + 0.08, z1 - 1.3); room.box(m.oak, FRONT - 0.3, FRONT + 0.75, F1 + 1, F1 + 1.05, z + 0.08, z1 - 1.3);
  room.solid(FRONT - 0.3, FRONT + 0.75, F1, F1 + 1.05, z, z1 - 1.3, { tag: 'furniture' }); room.solid(FRONT, FRONT + 0.2, F1, F1 + 1.05, z1 - 1.3, z1); room.box(m.steel, FRONT, FRONT + 0.05, F1 + 0.1, F1 + 0.95, z1 - 1.28, z1 - 0.18);
  // Food behind curved glass, tills and cups.
  room.box(m.steel, FRONT + 0.05, FRONT + 0.7, F1 + 1.05, F1 + 1.12, z + 1, z + 4); room.box(m.glass, FRONT - 0.05, FRONT - 0.03, F1 + 1.05, F1 + 1.5, z + 1, z + 4); room.box(m.glass, FRONT - 0.05, FRONT + 0.4, F1 + 1.5, F1 + 1.515, z + 1, z + 4);
  for (let k = 0; k < 6; k++) f.make(`dish${i}_${k % 3}`, (kit) => kit.box(0.44, 0.05, 0.4, 0, 0.02, 0, 0xc9cccb).box(0.38, 0.05, 0.34, 0, 0.045, 0, [[0xb98247, 0xd6b27a, 0x7a4a2a], [0x9b5a34, 0xd8b04c, 0x6f8a3c], [0xc98a3e, 0xe6dcc2, 0x5f8a45], [0xb77ab0, 0xd9a24a, 0x4b3428]][i][k % 3]), FRONT + 0.36, F1 + 1.12, z + 1.25 + k * 0.5);
  f.make('till', (kit) => kit.box(0.3, 0.03, 0.34, 0, 0.015, 0, 0x202226).box(0.03, 0.24, 0.34, 0.02, 0.2, 0, 0x202226, 0).box(0.005, 0.2, 0.3, 0.038, 0.2, 0, 0x7fb0c8).box(0.1, 0.05, 0.16, -0.26, 0.03, 0.1, 0x2b2d31), FRONT + 0.25, F1 + 1.05, z + 4.7);
  // Kitchen: hood, stove, shelves of pots.
  room.box(m.steel, BACK - 0.95, BACK - 0.1, F1, F1 + 0.92, z + 0.4, z1 - 0.6, true); room.box(m.steel, BACK - 1.1, BACK - 0.1, 1.35, 1.95, z + 0.4, z + 4.6); room.box(m.steel, BACK - 0.4, BACK - 0.08, F1 + 1.55, F1 + 1.58, z + 4.8, z1 - 0.6);
  for (let k = 0; k < 4; k++) f.make(`pot${k % 2}`, (kit) => kit.post(0.17, 0.16, k % 2 ? 0.16 : 0.3, 0, 0, 0, 0xb7babb, 14), BACK - 0.5, F1 + 0.92, z + 0.9 + k * 0.9);
  for (let k = 0; k < 5; k++) f.make(`jar${k % 3}`, (kit) => kit.post(0.07, 0.07, 0.22, 0, 0, 0, [0xc9a86a, 0x7c8f5c, 0xb5533c][k % 3], 10), BACK - 0.24, F1 + 1.58, z + 5 + k * 0.26);
  for (const v of [z + 1.4, z + 3.4, z + 5.4]) room.box(m.lamp, FRONT + 1.6, FRONT + 1.75, 3, 3.04, v - 0.6, v + 0.6);
  // One picture holds the sign and the three menu boards.
  const board = (x: number, y: number, v: number, w: number, h: number, glow: number, draw: (ink: CanvasRenderingContext2D, w: number, h: number) => void): void => { room.board(poster(Math.round(w * 190), Math.round(h * 190), draw, glow), x, y, v, -Math.PI / 2, w, h); };
  board(FRONT - 0.265, 2.46, z + 3.45, 5.4, 0.78, 0, (c, w, h) => { c.fillStyle = hex; c.fillRect(0, 0, w, h); c.fillStyle = ink; c.font = `700 ${h * 0.68}px ${FONT}`; c.textBaseline = 'middle'; c.fillText(name, h * 0.2, h * 0.5); });
  board(BACK - 1.13, 1.64, z + 2.5, 4, 0.62, 0.75, (c, w, h) => {
    for (let k = 0; k < 3; k++) {
      const x = k * w / 3; c.fillStyle = '#1b1d20'; c.fillRect(x + 4, 0, w / 3 - 8, h); c.fillStyle = hex; c.fillRect(x + 4, 0, w / 3 - 8, h * 0.12);
      c.fillStyle = '#f1ece0'; c.font = `500 ${h * 0.17}px ${FONT}`; c.textBaseline = 'middle';
      for (let j = 0; j < 2; j++) { const [dish, price] = menu[k * 2 + j].split('  '); c.textAlign = 'left'; c.fillText(dish, x + 16, h * (0.38 + j * 0.34)); c.textAlign = 'right'; c.fillText(price, x + w / 3 - 18, h * (0.38 + j * 0.34)); }
    }
    c.textAlign = 'left';
  });
  people.push({ at: { u: FRONT + 1.3, v: z + 4.7 }, heading: -Math.PI / 2, kind: 'cafe', pose: i % 2 ? 'talk' : 'stand', look: { top: color, bag: null, cap: 0x24262a, headphones: null } });
  if (i === 1) people.push({ at: { u: BACK - 1.35, v: z + 1.7 }, heading: Math.PI / 2, kind: 'cafe', pose: 'work', look: { top: 0xe8e4da, bag: null, cap: 0x24262a, headphones: null } });
}

/** Blue boxes with a big number on the front of each, between the lounge and the stair. */
function studyRooms({ room, m, f }: Build, people: Sitter[]): void {
  const [x0, x1] = [139.9, 144], top = 1.75, deep = 3.8;
  room.sheet(m.dark, [[x0, 125.8], [x1, 125.8], [x1, 125.8 + deep * 4], [x0, 125.8 + deep * 4]], F1 + 0.01);
  room.box(m.blue, x0 - 0.1, x1 + 0.15, top - 0.35, top, 125.7, 125.9 + deep * 4); room.wall(m.blue, [x0, 125.8], [x0, 125.8 + deep * 4], F1, top, 0.16);
  for (let i = 0; i <= 4; i++) room.wall(m.blue, [x0, 125.8 + i * deep], [x1, 125.8 + i * deep], F1, top, 0.14);
  for (let i = 0; i < 4; i++) {
    const z = 125.8 + i * deep, mid = z + deep / 2;
    room.wall(m.smoke, [x1, z + 1.1], [x1, z + deep], F1, top - 0.3, 0.02, false); room.solid(x1 - 0.05, x1 + 0.05, F1, top, z, z + deep);
    room.box(m.trim, x1 - 0.05, x1 + 0.06, F1, top - 0.3, z + 1.06, z + 1.12); room.box(m.blue, x1 - 0.03, x1 + 0.03, F1, top - 0.3, z + 0.06, z + 1.06);
    room.box(m.cool, x0 + 1.2, x0 + 2.6, top - 0.38, top - 0.35, mid - 0.08, mid + 0.08);
    f.table(142, mid, 0, 1.6, 0.9, 0xd9d6cd, 0x9da2a5, F1);
    f.sign(`${i + 1}`, x1 + 0.045, F1 + 1.2, z + 0.56, Math.PI / 2, 1.7, '#dfe7ea', null, 0, 800);
    for (const [u, v, yaw] of [[141.5, mid - 0.72, 0], [142.5, mid - 0.72, 0], [141.5, mid + 0.72, Math.PI], [142.5, mid + 0.72, Math.PI]] as const) f.chair(u, v, yaw, 0xcfcfc9, F1);
    room.board(m.white, x0 + 0.09, F1 + 1.5, mid, Math.PI / 2, 1.9, 1);
    if (i % 2 === 0) { people.push({ at: { u: 141.5, v: mid - 0.72 }, heading: 0, kind: 'studying', pose: 'laptop', seat: 0.45 }, { at: { u: 142.5, v: mid + 0.72 }, heading: Math.PI, kind: 'studying', pose: 'sit', seat: 0.45 }); f.laptop(141.5, F1 + 0.74, mid - 0.2, 0); f.books(142.4, F1 + 0.74, mid + 0.2, 0.3, 3); }
  }
  // A long steel table with power in it, facing the rooms.
  for (const z of [129.4, 135.4]) {
    f.table(148.6, z, Math.PI / 2, 4.6, 1.1, 0x3b3f43, 0x2a2d31, F1);
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) f.chair(148.6 + s * 0.86, z - 1.7 + k * 1.13, -s * Math.PI / 2, 0xcfcfc9, F1);
    for (const k of [-0.9, 0.9]) f.make('sockets', (kit) => kit.box(0.12, 0.05, 0.3, 0, 0.025, 0, 0x17181a), 148.6, F1 + 0.74, z + k);
  }
  for (const [x, z, s, pose] of [[149.46, 127.7, -1, 'laptop'], [147.74, 129.96, 1, 'laptop'], [149.46, 134.83, -1, 'sitPhone'], [147.74, 136.0, 1, 'laptop']] as const) { people.push({ at: { u: x, v: z }, heading: s * Math.PI / 2, kind: 'studying', pose, seat: 0.45 }); if (pose === 'laptop') f.laptop(x + s * 0.55, F1 + 0.74, z, s * Math.PI / 2); }
  room.seat(147.74, F1, 134.83, Math.PI / 2, [146.6, 134.8], 0.45, 'Sit down to study');
}

/** The convenience shop in the south-west corner, and the way through to Price Center West. */
function market({ room, m, f }: Build, people: Sitter[]): void {
  const z = 161.4;
  room.wall(m.white, [137.6, z], [142, z], F1, 3); room.wall(m.white, [149.6, z], [155.4, z], 1.3, 3, 0.2, false); room.wall(m.white, [155.4, z], [155.4, 170.7], F1, 3); room.wall(m.ochre, [142, z], [149.6, z], 1.4, 3, 0.22, false);
  room.wall(m.glass, [149.6, z], [155.4, z], F1, 1.3, 0.02); for (let x = 149.6; x < 155.5; x += 1.45) room.bar(m.frame, [x, F1, z], [x, 1.3, z], 0.06, true, false);
  f.sign('MARKET', 145.8, 2.2, z - 0.14, Math.PI, 0.95, '#f6efdf'); room.box(m.slot, 142, 149.6, 1.36, 1.4, z - 0.12, z + 0.12);
  // Fridges along the back, shelves of snacks, fruit by the door, a till.
  room.box(m.dark, 138, 151, F1, 1.2, 169.7, 170.6, true); room.box(m.cool, 138.1, 150.9, 0.95, 1.05, 169.6, 169.7);
  for (let k = 0; k < 9; k++) { const x = 138.8 + k * 1.43; room.box(m.glass, x - 0.66, x + 0.66, F1 + 0.1, 0.95, 169.62, 169.64); goods({ f } as Build, `drinks${k % 3}`, x, F1 + 0.1, 169.66, Math.PI, 1.25, [0x6b8a70, 0x9a5a4c, 0x5a748c, 0xb89a62, 0xd4d3cc], 0.09); }
  for (const x of [140.4, 143.6, 146.8, 150]) for (const s of [0, Math.PI]) goods({ f } as Build, `snacks${(x * 5 + s) % 3 | 0}`, x + (s ? -0.24 : 0.24), F1, 165.8, Math.PI / 2 + s, 4.2, [0xa8654e, 0xb89a62, 0x5f7f69, 0x77657f, 0x56728a, 0xd6d1c4], 0.2, true);
  for (const x of [140.4, 143.6, 146.8, 150]) room.solid(x - 0.45, x + 0.45, F1, F1 + 1.7, 163.7, 167.9, { tag: 'furniture' });
  f.counter(153.4, 164.4, -Math.PI / 2, 3, 0x8a6a45, 0xd9d6cd, F1); people.push({ at: { u: 154.3, v: 164.6 }, heading: -Math.PI / 2, kind: 'cafe', pose: 'phone', look: { top: 0x3f5f4c, bag: null } });
  // Doors to the west building.
  room.box(m.red, 137.7, 137.75, F1, 3, 151, 160.8); for (const v of [154.4, 156.2]) { room.box(m.smoke, 137.76, 137.8, F1 + 0.1, F1 + 2.4, v, v + 1.7); room.box(m.frame, 137.76, 137.84, F1, F1 + 2.5, v - 0.06, v); } room.box(m.frame, 137.76, 137.84, F1, F1 + 2.5, 157.9, 157.96);
  f.sign('Price Center West  ›', 137.82, 1.9, 156.2, Math.PI / 2, 0.42, '#f5e9e2');
}
/** Shelves filled with coloured packets, open towards `yaw`. */
export function goods({ f }: Pick<Build, 'f'>, key: string, x: number, y: number, z: number, yaw: number, w: number, colors: readonly number[], size: number, frame = false): void {
  f.make(`goods_${key}_${w}`, (kit) => {
    const seed = key.charCodeAt(key.length - 1);
    if (frame) kit.box(w, 1.7, 0.04, 0, 0.85, -0.22, 0xcfccc2).box(0.03, 1.7, 0.44, -w / 2, 0.85, 0, 0xcfccc2).box(0.03, 1.7, 0.44, w / 2, 0.85, 0, 0xcfccc2);
    for (let r = 0; r < 4; r++) {
      const base = 0.12 + r * 0.42;
      if (frame) kit.box(w, 0.025, 0.42, 0, base, 0, 0xcfccc2);
      for (let u = -w / 2 + size, i = 0; u < w / 2 - size * 0.4; i++) { const n = 1 + (i * 7 + r * 5 + seed) % 3, run = size * n; if (u + run > w / 2) break; kit.box(run - 0.015, 0.2 + ((i * 3 + r + seed) % 4) * 0.035, 0.26, u + run / 2 - size * 0.5, base + 0.13, 0.02, colors[(i * 3 + r * 2 + seed) % colors.length]); u += run; }
    }
  }, x, y, z, yaw);
}
