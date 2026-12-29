import * as THREE from 'three';
import type { Sitter } from '../../world/campusLife/pastimes';
import type { OpenRoom } from '../catalog';
import { boards, concrete, lamp, metal, plain, poster, tiles, veneer } from '../finishes';
import { Furniture } from '../furniture';
import { polished } from '../price_center_east/kit';
import { pack } from '../price_center_east/pack';
import { Room } from '../room';
import { DOORS, HEAD, LENGTH, PLACE, SILL, SITE, WINDOWS } from './site';
import { BLACK, BLUE, CREAM, GOLD, GREY, NAVY, OAK, RANGE, shopPaint, Stock } from './stock';

const [X0, X1, Z1] = [0.35, LENGTH - 0.35, 25.6], FLOOR = -0.02, LOW = 2.78, HIGH = 3.95, STEP = 4.8;

/**
 * One storey under the terrace: low along the plaza windows, then a tall shop floor with its pipes on show. Clothes to the west, tills to
 * the east, course books and computers at the back.
 */
export const open: OpenRoom = async ({ from, pause }) => {
  const room = new Room(SITE, { ...PLACE, y: FLOOR }), f = new Furniture(room), stock = new Stock(room, f), people: Sitter[] = [];
  const m = { ...shopPaint(), floor: polished(0xa19a8d), oak: boards(0x937c60), walnut: veneer(0x5c4638, 1.2), brick: tiles(0x7c5648, 0.24, 0x8f8175, true, 0.9), cast: concrete(0xa29c90), steel: metal(0xb5b8b8), duct: plain(0xa79c84, 0.6, { metalness: 0.15 }), lamp: lamp(0xfff0d8, 2.4), slot: lamp(0xfff3e0, 1.5) };
  const view = room.outlook(62, 1.5, 173.2), wall = (material: THREE.Material, a: readonly [number, number], b: readonly [number, number], y0 = 0, y1 = HIGH): void => room.wall(material, a, b, y0, y1);
  const sill = SILL - FLOOR, head = HEAD - FLOOR;

  // ---- Shell ----
  room.sheet(m.floor, [[0, 0], [LENGTH, 0], [LENGTH, Z1], [0, Z1]], 0); room.solid(-1, LENGTH + 1, -0.5, 0, -1, Z1 + 1, { walkableTop: true });
  room.box(m.oak, 1, 19.4, 0, 0.012, 5.4, 13.8);
  wall(m.walnut, [X0, 0], [X0, 14.2], 0, 3.1); wall(m.white, [X0, 0], [X0, 14.2], 3.1); wall(m.brick, [X0, 14.2], [X0, Z1]); wall(m.white, [X0, Z1], [X1, Z1]); wall(m.white, [X1, 0], [X1, 5]); wall(m.walnut, [X1, 5], [X1, 13], 0, 3.1); wall(m.navy, [X1, 5], [X1, 13], 3.1); wall(m.white, [X1, 13], [X1, Z1]);
  // Piers and windows towards the plaza.
  let last = 0;
  for (const [a, b, door] of [[...WINDOWS[3], 0], [...WINDOWS[2], 0], [...WINDOWS[1], 0], [...DOORS, 1], [...WINDOWS[0], 0]] as const) {
    if (a > last + 0.02) room.box(m.white, last, a, 0, LOW, 0.05, 0.4, true);
    if (!door) { room.box(m.white, a, b, 0, sill, 0.05, 0.5, true); room.box(m.stone, a, b, sill, sill + 0.03, 0.05, 0.52); }
    room.wall(view, [a, 0.28], [b, 0.28], door ? 0 : sill, head, 0.01, false); room.solid(a, b, 0, LOW, 0.1, 0.4); room.box(m.white, a, b, head, LOW, 0.05, 0.4);
    const n = Math.max(1, Math.round((b - a) / (door ? 1.7 : 1.15))), low = door ? 0 : sill;
    for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; room.bar(m.pale, [x, low, 0.3], [x, head, 0.3], 0.07, true, false); }
    for (let k = 0; k <= (door ? 1 : 4); k++) { const y = low + (head - low) * k / (door ? 1 : 4); room.bar(m.pale, [a, y, 0.3], [b, y, 0.3], 0.06, true, false); }
    if (door) for (const d of [0.86, 2.58]) { const x = b - d; for (const s of [-0.75, 0, 0.75]) room.bar(m.dark, [x + s, 0, 0.32], [x + s, 2.2, 0.32], 0.06, true, false); room.bar(m.dark, [x - 0.75, 2.2, 0.32], [x + 0.75, 2.2, 0.32], 0.08, true, false); room.bar(m.dark, [x - 0.75, 0.08, 0.32], [x + 0.75, 0.08, 0.32], 0.14, true, false); for (const s of [-0.12, 0.12]) room.bar(m.steel, [x + s, 0.85, 0.4], [x + s, 1.35, 0.4], 0.03); }
    last = b;
  }
  room.box(m.white, last, LENGTH, 0, LOW, 0.05, 0.4, true);
  room.box(m.dark, DOORS[0] + 0.1, DOORS[1] - 0.1, 0, 0.014, 0.5, 2.9);
  // Low ceiling by the glass, a bulkhead that carries lettering, and the open one behind it.
  room.sheet(m.white, [[0, 0], [LENGTH, 0], [LENGTH, STEP], [0, STEP]], LOW, true); room.box(m.navy, X0, X1, LOW, HIGH, STEP, STEP + 0.12);
  room.sheet(m.pale, [[0, STEP], [LENGTH, STEP], [LENGTH, Z1], [0, Z1]], HIGH, true);
  for (let x = 1.8; x < X1; x += 2.1) room.round(m.lamp, x, LOW - 0.025, 1.6, 0.17, 0.025, false, false);
  for (let x = 1.8; x < X1; x += 3.15) room.box(m.slot, x - 0.9, x + 0.9, LOW - 0.02, LOW, 3.55, 3.63);
  await pause(); services(room, m); lights(room, m);
  for (const x of [8.8, 17.4, 26]) for (const z of [5.4, 14.3]) { room.round(m.cast, x, 0, z, 0.62, HIGH, true, false); room.round(m.dark, x, 0, z, 0.66, 0.1, false, false); room.ground(x, 0, z, 0.9, 0.9); }
  for (const [z0, z1, x] of [[0.4, Z1, X0 + 0.12], [0.4, Z1, X1 - 0.12]] as const) room.box(m.dark, x - 0.02, x + 0.02, 0, 0.1, z0, z1);

  // ---- Windows ----
  for (const [i, [a, b]] of [WINDOWS[3], WINDOWS[2], WINDOWS[1]].entries()) {
    const mid = (a + b) / 2; room.box(m.oak, a + 0.3, b - 0.3, 0, 0.18, 1.75, 2.95, 'walk'); room.ground(mid, 0, 2.35, b - a - 0.6, 1.3);
    const outfits = [[NAVY, GREY], [GOLD, NAVY, CREAM], [GREY, NAVY, GOLD]][i];
    outfits.forEach((top, k) => stock.dummy(mid + (k - (outfits.length - 1) / 2) * (b - a) * 0.27, 0.18, 2.35 + (k % 2) * 0.2, Math.PI + (k - 1) * 0.22, top, k % 2 ? 0x3e4a58 : BLACK));
    room.solid(a + 0.3, b - 0.3, 0, 1.7, 1.9, 2.8);
    f.make(`crate${i}`, (k) => k.box(0.5, 0.34, 0.4, 0, 0.17, 0, OAK).box(0.44, 0.02, 0.34, 0, 0.345, 0, 0x6f5a3e), b - 0.75, 0.18, 2.6); stock.pile(b - 0.75, 0.54, 2.6, Math.PI, RANGE[i], 4);
  }

  // ---- Clothes ----
  await pause(); stock.table(22.2, 7.4, 0, 2.4, [NAVY, GOLD, CREAM, NAVY]); stock.dummy(20.6, 0, 7.6, Math.PI - 0.3, NAVY); stock.dummy(23.8, 0, 7.6, Math.PI + 0.3, GOLD, 0x3e4a58); room.solid(20.35, 20.85, 0, 1.7, 7.35, 7.85); room.solid(23.55, 24.05, 0, 1.7, 7.35, 7.85);
  for (const [x, z, set] of [[5, 7.2, [NAVY, GREY, BLUE]], [12.4, 7.2, [CREAM, NAVY, GOLD]], [5, 11.6, [GREY, BLACK, NAVY]], [12.4, 11.6, [NAVY, BLUE, CREAM]]] as const) stock.table(x, z, 0, 2.4, set);
  for (const [x, z, yaw, set] of [[8.7, 8.2, Math.PI / 2, [NAVY, NAVY, GREY]], [8.7, 11.2, Math.PI / 2, [GOLD, CREAM, NAVY]], [16, 7.8, Math.PI / 2, [GREY, NAVY, BLACK]], [16, 11, Math.PI / 2, [NAVY, BLUE, GOLD]], [18.4, 9.4, Math.PI / 2, [CREAM, GREY, NAVY]]] as const) stock.rail(x, z, yaw, 2.1, set);
  await pause(); capWall(room, stock, m); clothesWall(room, f, stock, m);
  f.sign('caps', X0 + 0.13, 3.5, 7.2, Math.PI / 2, 0.62, '#2b3d58', null, 0, 800); f.sign('sweatshirts', X0 + 0.13, 3.5, 11.6, Math.PI / 2, 0.62, '#2b3d58', null, 0, 800);
  f.sign('triton gear', 11, 3.36, STEP + 0.13, 0, 0.62, '#d9c58e'); f.sign('Welcome', 22.2, 3.36, STEP + 0.13, 0, 0.62, '#d9c58e');

  await pause(); tills(room, f, stock, m, people); await pause(); books(room, f, m, people); await pause(); computers(room, f, m, people);

  people.push(
    { at: { u: 5.4, v: 8.35 }, heading: Math.PI, kind: 'student', pose: 'think' }, { at: { u: 11.7, v: 8.35 }, heading: Math.PI, kind: 'visitor', pose: 'talk', chat: true, look: { mature: true } }, { at: { u: 12.8, v: 8.4 }, heading: Math.PI - 0.5, kind: 'student', pose: 'stand', chat: true },
    { at: { u: 17.2, v: 10.2 }, heading: Math.PI / 2, kind: 'student', pose: 'work' }, { at: { u: 1.55, v: 7.4 }, heading: -Math.PI / 2, kind: 'student', pose: 'think', look: { bag: 0x2d3d57 } }, { at: { u: 22.8, v: 8.6 }, heading: Math.PI, kind: 'visitor', pose: 'phone' },
    { at: { u: 7.6, v: 13.1 }, heading: Math.PI - 0.6, kind: 'cafe', pose: 'work', look: { top: BLUE, bag: null } },
  );
  room.people('shop', people);
  room.walkers('aisle', [[22.2, 3.6], [19.6, 4.4], [19.6, 13.6], [19.4, 23]], 2);
  room.door('price_center_west_bookstore', [22.2, 0, 1.7], 0);
  await pause(); const cell = room.open(from, { sunIntensity: 1.2, ambientIntensity: 1.6, ambientSkyColor: 0xfaf3e8, ambientGroundColor: 0xcfc3b0 });
  await pause(); pack(room.group, f.paint);
  return cell;
};
type Paint = ReturnType<typeof shopPaint> & Record<'floor' | 'oak' | 'walnut' | 'brick' | 'cast' | 'steel' | 'duct' | 'lamp' | 'slot', THREE.Material>;

/** Ducts, pipes and cable trays under the slab. */
function services(room: Room, m: Paint): void {
  for (const [z, d, end] of [[8.8, 0.5, 26.4], [18.8, 0.56, 32.8]] as const) { room.bar(m.duct, [0.5, 3.55, z], [end, 3.55, z], d, false, false); for (let x = 2.2; x < end; x += 2.4) room.bar(m.duct, [x, 3.55, z], [x + 0.06, 3.55, z], d + 0.05, false, false); for (let x = 5; x < end; x += 6.4) { room.bar(m.duct, [x, 3.5, z], [x, 3.5, z + 1.7], 0.3, false, false); room.box(m.white, x - 0.3, x + 0.3, 3.2, 3.3, z + 1.5, z + 2.1); } }
  for (const [x, c] of [[4.4, 'steel'], [4.6, 'steel'], [14.2, 'blue'], [28.6, 'steel']] as const) room.bar(m[c], [x, 3.86, STEP + 0.2], [x, 3.86, 25.4], 0.07, false, false);
  for (let x = 6.4; x < 32; x += 8.6) room.box(m.steel, x - 0.15, x + 0.15, 3.7, 3.74, STEP + 0.2, 25.4);
  for (let z = 6.6; z < 25; z += 6.2) room.box(m.pale, X0, X1, 3.72, HIGH, z - 0.14, z + 0.14);
}

/** Large hoops with crossed spokes and lamps, blue over the tables of computers and clothes, one in ochre, as in the shop itself. */
function lights(room: Room, m: Paint): void {
  for (const [x, y, z, r, c] of [[24.2, 3.02, 17.6, 2.1, 'blue'], [28.4, 3.24, 20.4, 1.7, 'gold'], [22.2, 3.1, 8.4, 1.6, 'gold'], [8.7, 3.06, 9.4, 2.3, 'blue'], [14.6, 3.26, 10, 1.5, 'gold']] as const) {
    room.thing(new THREE.TorusGeometry(r, 0.07, 6, 48).scale(1, 1, 1.9).rotateX(Math.PI / 2), m[c], x, y, z, 0, 1, false);
    for (let i = -2; i <= 2; i++) { const o = i * r * 0.36, l = Math.sqrt(r * r - o * o); room.bar(m[c], [x + o, y, z - l], [x + o, y, z + l], 0.045, true, false); room.bar(m[c], [x - l, y, z + o], [x + l, y, z + o], 0.045, true, false); }
    for (const [a, b] of [[0.36, 0.36], [-0.36, 0.36], [0.36, -0.36], [-0.36, -0.36], [0, 0]] as const) { room.round(m.lamp, x + a * r, y - 0.07, z + b * r, 0.38, 0.04, false, false); room.round(m.white, x + a * r, y - 0.03, z + b * r, 0.44, 0.08, false, false); }
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + x; room.bar(m.dark, [x + Math.sin(a) * r, y, z + Math.cos(a) * r], [x + Math.sin(a) * r * 0.8, HIGH, z + Math.cos(a) * r * 0.8], 0.012, false, false); }
  }
  for (const z of [16.4, 19.4, 22.4]) for (const x of [4.6, 10.4, 15.2]) room.box(m.slot, x - 1.3, x + 1.3, 3.1, 3.14, z - 0.06, z + 0.06);
  for (const z of [7, 10, 12.4]) { room.box(m.slot, 26.6, 28.6, 3.3, 3.34, z - 0.05, z + 0.05); room.box(m.slot, 1, 3, 3.3, 3.34, z - 0.05, z + 0.05); }
}

function capWall(room: Room, stock: Stock, m: Paint): void {
  const x = X0 + 0.12, colors = [NAVY, GOLD, CREAM, NAVY, GREY, BLUE, BLACK];
  for (let r = 0; r < 6; r++) {
    const y = 0.92 + r * 0.34; room.box(m.oak, x, x + 0.24, y - 0.03, y, 5.6, 8.9); room.box(m.slot, x + 0.01, x + 0.03, y - 0.05, y - 0.03, 5.6, 8.9);
    for (let i = 0; i < 12; i++) stock.cap(x + 0.13, y, 5.76 + i * 0.271, Math.PI / 2, colors[(r + Math.floor(i / 3) * 2) % colors.length]);
  }
  room.box(m.navy, x, x + 0.42, 0, 0.7, 5.6, 8.9, true); room.ground(x + 0.2, 0, 7.25, 0.5, 3.3);
}

/** Shelves of folded clothes with a row of them shown from the front above. */
function clothesWall(room: Room, f: Furniture, stock: Stock, m: Paint): void {
  const x = X0 + 0.12;
  f.make('shelves', (k) => { for (let r = 0; r < 4; r++) k.box(0.4, 0.03, 4, 0.2, 0.12 + r * 0.38, 0, OAK); for (let i = 0; i <= 4; i++) k.box(0.4, 1.4, 0.03, 0.2, 0.7, -2 + i, OAK); }, x, 0, 11.6);
  room.solid(x, x + 0.4, 0, 1.4, 9.6, 13.6);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 8; i++) stock.pile(x + 0.2, 0.135 + r * 0.38, 9.86 + i * 0.5, Math.PI / 2, RANGE[(Math.floor(i / 2) + r * 2) % RANGE.length], 3 + (i + r) % 4);
  [NAVY, GOLD, GREY, NAVY, CREAM].forEach((color, i) => stock.shown(x + 0.06, 2.55, 10 + i * 0.8, Math.PI / 2, color)); room.box(m.steel, x, x + 0.05, 2.62, 2.65, 9.6, 13.6);
}

function tills(room: Room, f: Furniture, stock: Stock, m: Paint, people: Sitter[]): void {
  const x = 30.2;
  f.counter(x, 9, -Math.PI / 2, 6.6, 0x2b3d58, 0xa88a62, 0, 1.02, 0.8);
  for (const [i, z] of [6.8, 9, 11.2].entries()) {
    f.make('till', (k) => k.box(0.36, 0.03, 0.4, 0, 0.015, 0, BLACK).box(0.03, 0.27, 0.4, 0.04, 0.24, 0, BLACK).box(0.004, 0.23, 0.36, 0.058, 0.24, 0, 0x86a9ba).box(0.12, 0.06, 0.18, -0.32, 0.03, 0.12, 0x3a3d41), x + 0.05, 1.02, z);
    f.sign(`${i + 1}`, x - 0.6, 2.42, z, -Math.PI / 2, 0.36, '#f1ead9', '#2b3d58'); room.bar(m.dark, [x - 0.59, 2.6, z], [x - 0.59, HIGH, z], 0.015, false, false);
    people.push({ at: { u: x + 0.78, v: z }, heading: -Math.PI / 2, kind: 'cafe', pose: i === 1 ? 'talk' : 'work', look: { top: i % 2 ? NAVY : BLUE, bag: null } });
  }
  f.make('bags', (k) => { for (let i = 0; i < 3; i++) k.box(0.3, 0.36, 0.14, 0, 0.18, i * 0.18, i % 2 ? 0xd8d1c0 : NAVY); }, x, 1.02, 7.7, Math.PI / 2); stock.pile(x - 0.05, 1.02, 10.1, -Math.PI / 2, NAVY, 2);
  // Wall behind: the name of the place, with mugs, bottles and pennants on shelves.
  f.sign('UC San Diego', X1 - 0.12, 3.5, 9, -Math.PI / 2, 0.74, '#e9dfc4', null, 0, 800);
  for (const y of [1.15, 1.6, 2.05]) { room.box(m.oak, X1 - 0.36, X1 - 0.1, y - 0.03, y, 5.6, 12.4); room.box(m.slot, X1 - 0.13, X1 - 0.1, y - 0.05, y - 0.03, 5.6, 12.4); for (let i = 0; i < 26; i++) stock.mug(X1 - 0.23, y, 5.75 + i * 0.255, [NAVY, CREAM, GOLD, BLUE][(Math.floor(i / 4) + Math.round(y * 5)) % 4]); }
  for (let i = 0; i < 9; i++) f.make(`pennant${i % 3}`, (k) => k.add(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0, 0.3), new THREE.Vector2(-0.66, 0.15)]), { depth: 0.01, bevelEnabled: false }).rotateY(-Math.PI / 2), [NAVY, GOLD, BLUE][i % 3]), X1 - 0.12, 2.5, 5.8 + i * 0.75);
  f.counter(X1 - 0.38, 9, -Math.PI / 2, 6.6, 0x4a3a30, 0xa88a62, 0, 0.9, 0.5);
  // The way to the tills, between posts with a band.
  const posts = [[27.6, 6.2], [27.6, 8.4], [27.6, 10.6], [27.6, 12.8]] as const;
  posts.forEach(([px, pz], i) => { f.make('post', (k) => k.post(0.16, 0.17, 0.03, 0, 0, 0, BLACK, 18).post(0.03, 0.03, 0.95, 0, 0, 0, 0xb5b8b8, 10), px, 0, pz); if (i) { room.box(m.navy, px - 0.006, px + 0.006, 0.84, 0.9, posts[i - 1][1], pz); room.solid(px - 0.04, px + 0.04, 0, 0.95, posts[i - 1][1], pz); } });
  people.push({ at: { u: 29.2, v: 6.8 }, heading: Math.PI / 2, kind: 'queuing', pose: 'stand' }, { at: { u: 29.2, v: 9 }, heading: Math.PI / 2, kind: 'queuing', pose: 'talk' }, { at: { u: 28.5, v: 10.9 }, heading: Math.PI + 0.2, kind: 'queuing', pose: 'phone', look: { bag: 0x3f5a4c } }, { at: { u: 28.55, v: 12 }, heading: Math.PI, kind: 'queuing', pose: 'crossed' }, { at: { u: 28.4, v: 13.1 }, heading: Math.PI, kind: 'queuing', pose: 'stand', look: { bag: 0x7a3b36 } });
  // Snacks and pens within reach of the queue, plants by the door.
  f.make('impulse', (k) => { k.box(0.5, 1.1, 1.6, 0, 0.55, 0, 0x4a3a30); for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) k.box(0.12, 0.14, 0.16, -0.26, 0.4 + r * 0.24, -0.7 + i * 0.2, [0xa8654e, 0xb89a62, 0x5f7f69, 0x56728a, 0xd6d1c4][(i + r * 2) % 5]); }, 27.1, 0, 7.4); room.solid(26.85, 27.4, 0, 1.1, 6.6, 8.2);
  f.plant(27, 1.7, 1.8, 0, 0x3a3f44); f.plant(32, 3.6, 2, 0, 0x3a3f44); f.bins(31.6, 14.4, -Math.PI / 2);
  f.sofa(30, 1.4, 0, 3, 0x4f6675); f.roundTable(30, 2.7, 0.7, OAK, 0, 0.42); f.books(30.1, 0.42, 2.7, 0.4, 3); people.push({ at: { u: 29.4, v: 1.52 }, heading: 0, kind: 'visitor', pose: 'sitPhone', seat: 0.42, look: { mature: true } });
  room.seat(30.66, 0, 1.52, 0, [30.7, 3.3], 0.42);
}

const SUBJECTS = ['Biology', 'Chemistry', 'Mathematics', 'Physics', 'Engineering', 'Computing', 'Economics', 'Writing', 'History', 'Languages'] as const;
function books(room: Room, f: Furniture, m: Paint, people: Sitter[]): void {
  // Four aisles of course books across the room, each end marked with its subject.
  for (let i = 0; i < 4; i++) {
    const z = 16 + i * 2.45;
    for (const [k, x] of [4.2, 9.8].entries()) { f.bookcase(x, z, 0, 4.5, 1.95, true, 0, 0x8c7352, 0.9); const name = SUBJECTS[i * 2 + k]; room.block(m.navy, x + 2.27, 1.35, z, 0, 0.03, 0.5, 0.56); f.sign(name, x + 2.3, 1.6, z, Math.PI / 2, 0.125, '#efe6cf'); }
    if (i % 2 === 0) { room.box(m.navy, 5.2, 8.8, 2.62, 3.02, z + 1.2, z + 1.24); for (const x of [5.6, 8.4]) room.bar(m.dark, [x, 3.02, z + 1.22], [x, HIGH, z + 1.22], 0.012, false, false); f.sign(i ? 'science & engineering' : 'course books', 7, 2.82, z + 1.19, Math.PI, 0.32, '#efe6cf'); f.sign(i ? 'arts & languages' : 'course books', 7, 2.82, z + 1.25, 0, 0.32, '#efe6cf'); }
  }
  for (const x of [2.4, 6.9, 11.4, 15.9]) f.bookcase(x, Z1 - 0.28, Math.PI, 3.6, 2.4, false, 0, 0x8c7352); room.box(m.navy, 0.6, 17.7, 2.52, 3.1, Z1 - 0.35, Z1 - 0.1); f.sign('books by our professors', 7, 2.82, Z1 - 0.36, Math.PI, 0.42, '#efe6cf');
  // New titles lie face up, and there is somewhere to read them.
  for (const z of [17, 20.4]) { f.table(15, z, Math.PI / 2, 2.2, 1.1, OAK, OAK, 0, 0.72); for (let k = 0; k < 10; k++) f.books(14.7 + (k % 2) * 0.6, 0.72, z - 0.85 + Math.floor(k / 2) * 0.42, (k % 3 - 1) * 0.12, 2 + (k * 5) % 5); }
  f.sofa(15.2, 23.6, Math.PI, 2, 0x8c5a48); f.roundTable(15.2, 22.5, 0.6, OAK, 0, 0.42); f.plant(17.2, 24.4, 2.1, 0, 0x3a3f44);
  people.push({ at: { u: 5, v: 17.25 }, heading: Math.PI, kind: 'student', pose: 'work', look: { bag: 0x23262c } }, { at: { u: 10.4, v: 17.2 }, heading: 0, kind: 'student', pose: 'phone', look: { bag: 0x5b6470 } }, { at: { u: 8.4, v: 22 }, heading: 0, kind: 'student', pose: 'think' }, { at: { u: 14, v: 18.4 }, heading: Math.PI / 2 + 0.5, kind: 'student', pose: 'stand' }, { at: { u: 14.87, v: 23.48 }, heading: Math.PI, kind: 'studying', pose: 'sit', seat: 0.42 });
  room.seat(15.53, 0, 23.48, Math.PI, [16.5, 22.6], 0.42, 'Sit down with a book');
}

function computers(room: Room, f: Furniture, m: Paint, people: Sitter[]): void {
  // Heavy oak benches with machines to try, boxes stacked underneath.
  for (const [x, z, w] of [[23.8, 16.6, 3.2], [23.8, 20, 3.2], [28.4, 17.8, 2.6]] as const) {
    f.make(`bench${w}`, (k) => { k.box(w, 0.09, 1.15, 0, 0.87, 0, OAK); for (const s of [-1, 1]) for (const q of [-1, 1]) k.box(0.13, 0.83, 0.13, s * (w / 2 - 0.07), 0.415, q * 0.5, OAK); for (let i = 0; i < 3; i++) k.box(0.62, 0.42, 0.24, (i - 1) * 0.72, 0.21, 0, 0xd4d0c6).box(0.4, 0.2, 0.004, (i - 1) * 0.72, 0.24, 0.123, [0x4f7f86, 0x8a5a78, 0xa8784a][i]); }, x, 0, z);
    room.solid(x - w / 2, x + w / 2, 0, 0.92, z - 0.57, z + 0.57, { tag: 'furniture' }); room.ground(x, 0, z, w, 1.2);
    for (let i = 0; i < Math.round(w); i++) { const u = x + (i - (Math.round(w) - 1) / 2) * 0.95; f.laptop(u, 0.915, z + 0.28, Math.PI, [0xb9bcc0, 0x3a3d42][i % 2]); f.laptop(u + 0.1, 0.915, z - 0.28, 0, [0x3a3d42, 0xb9bcc0][i % 2]); f.make('card', (k) => k.box(0.1, 0.14, 0.004, 0, 0.07, 0, 0xe8e4d8, -0.2), u + 0.36, 0.915, z + 0.4); }
  }
  // Help desk in front of a wall of accessories and screens.
  f.counter(27.2, 22.6, Math.PI, 5, 0x5c4638, 0xa88a62, 0, 1.02, 0.7); f.computer(26, 1.02, 22.7, Math.PI); f.computer(28.4, 1.02, 22.7, Math.PI);
  room.box(m.walnut, 19.4, X1 - 0.1, 0, 2.6, Z1 - 0.16, Z1 - 0.1); room.box(m.navy, 19.4, X1 - 0.1, 2.6, 3.2, Z1 - 0.2, Z1 - 0.1); f.sign('technology', 23.4, 2.9, Z1 - 0.21, Math.PI, 0.5, '#efe6cf', null, 0, 800); f.sign('repairs & advice', 29.4, 2.9, Z1 - 0.21, Math.PI, 0.36, '#d9c58e');
  f.make('accessories', (k) => { for (let r = 0; r < 5; r++) for (let i = 0; i < 26; i++) if ((i * 7 + r * 3) % 11) k.box(0.13, 0.2, 0.05, -2.5 + i * 0.2, 0.42 + r * 0.42, 0, [0xd9d5ca, 0x3a3d42, 0x6b7f8c, 0xa8784a, 0x4f6a5e][(Math.floor(i / 3) + r) % 5]).box(0.09, 0.07, 0.006, -2.5 + i * 0.2, 0.44 + r * 0.42, -0.028, [0x3a3d42, 0xb89a62, 0xd9d5ca][(i + r) % 3]); }, 22.3, 0, Z1 - 0.22);
  const screen = poster(512, 288, (c, w, h) => { const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#5b7f9c'); sky.addColorStop(0.62, '#d9a883'); sky.addColorStop(0.64, '#3f6272'); sky.addColorStop(1, '#1f3b48'); c.fillStyle = sky; c.fillRect(0, 0, w, h); c.fillStyle = '#e9d9b8'; c.beginPath(); c.arc(w * 0.68, h * 0.5, 26, 0, 7); c.fill(); }, 0.8);
  for (const x of [27.1, 29, 30.9]) { room.box(m.dark, x - 0.8, x + 0.8, 1.3, 2.24, Z1 - 0.24, Z1 - 0.16); room.board(screen, x, 1.77, Z1 - 0.25, Math.PI, 1.52, 0.86); }
  people.push({ at: { u: 27.2, v: 23.55 }, heading: Math.PI, kind: 'cafe', pose: 'talk', chat: true, look: { top: BLUE, bag: null } }, { at: { u: 27.4, v: 21.6 }, heading: 0, kind: 'student', pose: 'stand', chat: true, look: { bag: 0x23262c } }, { at: { u: 23.9, v: 15.65 }, heading: 0, kind: 'student', pose: 'work' }, { at: { u: 24.3, v: 21 }, heading: Math.PI, kind: 'student', pose: 'laptop' }, { at: { u: 28.8, v: 18.8 }, heading: Math.PI, kind: 'visitor', pose: 'crossed', look: { mature: true } });
}
