/** Starbucks in the north tip of the building: a bar set square to the diagonal windows, a long shared table and seats along the glass. */
import { plain } from '../finishes';
import { STOOL } from '../furniture';
import { SLAB, type Hall, type P } from './kit';
import { menuBoard } from './pictures';
import { wall } from './shell';

const TOP = 3.72;
/** Inner faces of the outer walls, from the food court round to the east side. */
const WEST = { a: [102.12, 125.08] as P, b: [106.7, 120.5] as P }, NORTH = { a: [107.525, 121.325] as P, b: [112.135, 116.585] as P };
const TIP = { a: [112.975, 117.425] as P, b: [115.25, 115.15] as P }, DOOR = { a: [116.65, 115.3] as P, b: [117.5, 116.65] as P }, EAST = { a: [117.5, 116.65] as P, b: [117.92, 130.9] as P };
/** Glass wall to the food court. */
const INNER = { a: [101.5, 124.45] as P, b: [107.2, 130.15] as P };
const BACK = { a: [117.8, 123.7] as P, b: [110.5, 131] as P }, BAR = { a: [115.2, 122.5] as P, b: [109.6, 128.1] as P };

export function buildCafe(h: Hall, say: (title: string, text: string) => void): void {
  const { room, m, f } = h, view = room.outlook(105.7, 1.8, 119.3), outline: P[] = [[101.72, 124.42], [106.6, 119.9], [107.5, 120.9], [112.1, 116.1], [112.9, 117], [115.3, 114.6], [117.1, 114.9], [118.1, 116.5], [118.35, 131.2], [108.45, 131.2]];
  room.sheet(m.oak, outline, 0.002); room.sheet(m.dusk, outline, TOP, true);

  // ---- Outer walls and windows ----
  const west = h.run(WEST.a, WEST.b), north = h.run(NORTH.a, NORTH.b), tip = h.run(TIP.a, TIP.b), door = h.run(DOOR.a, DOOR.b), east = h.run(EAST.a, EAST.b);
  const along = (x: number, from: number): number => (x - from) * Math.SQRT2;
  const w: [number, number] = [along(102.61, 102.12), along(106.3, 102.12)], n: [number, number] = [0.68, 5.99], t: [number, number] = [0.62, 2.64], d: [number, number] = [0.05, 1.55];
  wall(west, m.white, SLAB, [[...w, 1.02, 3.27]]); west.window(view, ...w, 1.02, 3.27, -0.18, 4, 2, m.bars);
  wall(north, m.white, SLAB, [[...n, 1.02, 3.27]]); north.window(view, ...n, 1.02, 3.27, -0.18, 4, 2, m.bars);
  wall(tip, m.white, SLAB, [[...t, 1.07, 3.54]]); tip.window(view, ...t, 1.07, 3.54, -0.19, 1, 1, m.bars);
  wall(h.run(WEST.b, NORTH.a), m.white); wall(h.run(NORTH.b, TIP.a), m.white); wall(h.run(TIP.b, DOOR.a), m.white);
  wall(door, m.white, SLAB, [[...d, 0, 2.83]]); door.window(view, ...d, 0, 2.83, -0.3, 2, 1, m.bars); door.box(m.bars, ...d, 2.27, 2.33, -0.3, -0.22);
  for (const s of [-0.12, 0.12]) door.box(m.bars, 0.8 + s - 0.012, 0.8 + s + 0.012, 0.9, 1.4, -0.2, -0.17);
  // Roller blinds against the morning sun, drawn most of the way down.
  const blind = plain(0xb9ad97, 0.95), panes = [117.15, 118.77, 120.39, 122.01].map((z) => [z - 116.65, z - 115.35] as const);
  wall(east, m.white, SLAB, panes.map(([u0, u1]) => [u0, u1, 1.07, 3.54] as const));
  for (const [u0, u1] of panes) { east.window(view, u0, u1, 1.07, 3.54, -0.27, 1, 1, m.bars); east.box(blind, u0 + 0.01, u1 - 0.01, 1.75, 3.54, -0.17, -0.155); east.box(m.walnut, u0 + 0.01, u1 - 0.01, 1.72, 1.75, -0.175, -0.15); }
  wall(h.run([110.7, 131], [107.2, 130.15]), m.fern);
  west.box(m.walnut, 0, west.length, 0.1, 0.96, 0, 0.02); north.box(m.walnut, 0, north.length, 0.1, 0.96, 0, 0.02);

  // ---- Glass wall to the food court, open in the middle ----
  const inner = h.run(INNER.a, INNER.b);
  inner.box(m.white, 0, inner.length, 2.75, SLAB, -0.18, 0);
  for (const [u0, u1] of [[0.92, 2.7], [5.3, inner.length]] as const) {
    inner.box(m.glass, u0, u1, 0.1, 2.75, -0.1, -0.09); inner.solid(u0, u1, 0, 2.75, -0.14, -0.04);
    for (const y of [0.05, 2.72]) inner.box(m.frame, u0, u1, y - 0.05, y + 0.05, -0.14, -0.04);
    for (let i = 0; i <= 2; i++) { const u = u0 + (u1 - u0) * i / 2; inner.box(m.frame, u - 0.05, u + 0.05, 0, 2.75, -0.15, -0.03); }
  }
  inner.box(m.white, 0, 0.92, 0, 2.75, -0.18, 0, true); inner.box(m.black, 0, 0.92, 0, 0.1, 0, 0.012);
  inner.sign('STARBUCKS COFFEE', 4, 3.08, 0.02, 0.5, '#2b2f31');
  h.run(INNER.b, INNER.a).sign('FOOD COURT', 4.06, 3.08, 0.2, 0.4, '#2b2f31');

  bar(h);
  // ---- Ceiling: oak fins square to the windows ----
  for (let s = 231; s < 242; s += 0.6) {
    const low = Math.max(-22.6, s - 261.4), high = Math.min(235.1 - s, 2.4), mid = (low + high) / 2;
    room.block(m.slat, (s + mid) / 2, TOP - 0.18, (s - mid) / 2, Math.PI / 4, (high - low) / Math.SQRT2, 0.14, 0.045, false, false);
  }

  // ---- Seats ----
  const shelf = (run: typeof west, u0: number, u1: number): void => { run.box(m.walnut, u0, u1, 0.97, 1.01, 0, 0.42, false, true); run.solid(u0, u1, 0, 1, 0, 0.36); for (let u = u0 + 0.3; u < u1; u += 1.6) run.box(m.black, u - 0.02, u + 0.02, 0.78, 0.97, 0, 0.34); };
  shelf(west, 0.4, 6.1);
  for (const [i, u] of [0.95, 1.85, 2.75, 3.65, 4.55, 5.45].entries()) {
    const [x, z] = west.at(u, 0.72); f.stool(x, z, 0, 0x7a5638);
    if (i === 1 || i === 4) { const [lx, lz] = west.at(u, 0.24); f.laptop(lx, 1.01, lz, west.yaw + Math.PI, i === 1 ? 0xb9bcc0 : 0x3a3d42); h.person(x, z, west.yaw + Math.PI, { kind: 'studying', pose: 'laptop', seat: STOOL }); }
  }
  const [sx, sz] = west.at(5.45, 0.72), out = west.at(5.45, 1.5);
  room.seat(sx, 0, sz, west.yaw + Math.PI, out, STOOL, 'Sit at the window');

  // Low armchairs under the second window.
  for (const [i, u] of [0.95, 3.15, 5.35].entries()) {
    const [x, z] = north.at(u, 0.75); f.sofa(x, z, north.yaw + (i - 1) * 0.12, 1, [0x5e4636, 0x3f5548, 0x5e4636][i]);
    if (i < 2) { const [tx, tz] = north.at(u + 1.1, 0.8); f.roundTable(tx, tz, 0.5, 0x6a4a31, 0, 0.5); f.cup(tx + 0.06, 0.5, tz, i ? 0x2f5a45 : 0xe9e4da); if (i) f.books(tx - 0.1, 0.5, tz + 0.06, 0.4, 2); }
    if (i === 0) h.person(x, z, north.yaw, { kind: 'studying', pose: 'sit', seat: 0.42 });
  }
  const chair = north.at(3.15, 0.75); room.seat(chair[0], 0, chair[1], north.yaw, north.at(3.15, 1.85), 0.42, 'Sit in the armchair');

  // Shared table.
  const table = h.run([105.35, 126.75], [108.2, 123.9]), centre = table.at(table.length / 2);
  f.table(centre[0], centre[1], table.yaw, 3.4, 0.95, 0x6f4c32, 0x23262b);
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) { const [x, z] = table.at(table.length / 2 + (i - 1.5) * 0.8, side * 0.68); f.chair(x, z, table.yaw + (side > 0 ? Math.PI : 0), side > 0 ? 0x2f3235 : 0x3f5548, 0, 0x2b2d30); }
  const sit = (i: number, side: number, pose: 'laptop' | 'sit' | 'sitPhone', chat = false): void => {
    const u = table.length / 2 + (i - 1.5) * 0.8, [x, z] = table.at(u, side * 0.68), yaw = table.yaw + (side > 0 ? Math.PI : 0), [tx, tz] = table.at(u, side * 0.24);
    if (pose === 'laptop') f.laptop(tx, 0.74, tz, yaw); else f.cup(tx, 0.74, tz, 0xe9e4da);
    h.person(x, z, yaw, { kind: 'studying', pose, seat: 0.45, chat });
  };
  sit(0, -1, 'laptop'); sit(1, 1, 'sit', true); sit(2, -1, 'sit', true);
  const [bx, bz] = table.at(1.4, 0.05); f.books(bx, 0.74, bz, 0.7, 3);
  for (const u of [0.9, 2, 3.1]) { const [x, z] = table.at(u); lampshade(h, x, 2.15, z, TOP); }
  h.f.plant(116.75, 121.6, 1.9, 0, 0x3a3d3b); f.plant(103.6, 125.3, 1.6, 0, 0x3a3d3b);

  const [ox, oz] = h.run(BAR.a, BAR.b).at(3.2, 1.1);
  room.spot('Order a coffee', ox, 0, oz, () => say('Starbucks', 'Tall drip, room for milk. They spelled your name almost right.'));
}

/** Shade of spun metal with a warm bulb. */
function lampshade({ room, m }: Hall, x: number, y: number, z: number, top: number): void {
  room.round(m.ink, x, y + 0.2, z, 0.1, 0.1, false, false); room.round(m.fern, x, y + 0.06, z, 0.3, 0.15, false, false); room.round(m.warm, x, y + 0.02, z, 0.22, 0.05, false, false); room.round(m.ink, x, y + 0.3, z, 0.014, top - y - 0.3, false, false);
}

function bar(h: Hall): void {
  const { m, f } = h, run = h.run(BAR.a, BAR.b), back = h.run(BACK.a, BACK.b), L = run.length, stone = plain(0xd8d4c8, 0.3);
  wall(back, m.fern, SLAB, [], 0.15, false);
  back.box(m.walnut, 0, back.length, 2.86, 3.5, 0, 0.12); back.sign('STARBUCKS', 5, 3.18, 0.135, 0.42, '#f3ecdc', null, 1.1, 600);
  // Menu, then shelves of cups and bags to each side.
  const menu = menuBoard({ ground: '#1b211e', ink: '#ece6d6', accent: '#2f5a45', panels: [
    { title: 'ESPRESSO', dish: '#8a5a36', items: [['Latte', '5.25'], ['Mocha', '5.75'], ['Flat white', '5.45'], ['Cortado, small and strong', '4.95'], ['Oat or almond milk', '+0.80']] },
    { title: 'COLD', dish: '#b98a5c', items: [['Cold brew', '5.15'], ['Iced chai', '5.65'], ['Refresher', '5.45'], ['Lemonade, shaken with tea', '4.95'], ['Extra ice is free', '']] },
    { title: 'BAKERY', dish: '#c9964f', items: [['Croissant', '3.95'], ['Banana loaf', '4.25'], ['Cake pop', '3.45'], ['Egg and cheddar, warmed', '5.45'], ['Until they are gone', '']] },
  ] }, 1.82);
  back.box(m.ink, 2.6, 7.4, 1.86, 2.76, 0.02, 0.07); back.board(menu, 5, 2.31, 0.08, 4.7, 0.86);
  for (const [u0, u1] of [[0.3, 2.3], [7.7, 9.9]] as const) for (const y of [1.5, 1.95, 2.4]) {
    back.box(m.walnut, u0, u1, y, y + 0.035, 0, 0.26);
    const [x, z] = back.at((u0 + u1) / 2, 0.13);
    f.make(`goods${y}`, (k) => { for (let i = 0; i < 11; i++) if (y === 1.95) k.box(0.12, 0.2, 0.09, -0.88 + i * 0.176, 0.1, 0, [0x7a4a2e, 0xb08a4a, 0x2f5a45, 0x8a3b30][i % 4]); else k.post(0.045, 0.035, 0.12 + (i % 2) * 0.03, -0.88 + i * 0.176, 0, 0, i % 3 ? 0xe9e4da : 0x2f5a45, 10); }, x, y + 0.035, z, back.yaw);
  }
  back.box(m.walnut, 0.2, back.length - 0.6, 0, 0.88, 0, 0.62, true); back.box(stone, 0.15, back.length - 0.55, 0.88, 0.92, 0, 0.66);
  for (const [i, u] of [1.2, 3.4, 4.6, 7, 8.6].entries()) { const [x, z] = back.at(u, 0.34); f.make(`brew${i % 2}`, (k) => { if (i % 2) k.box(0.5, 0.75, 0.5, 0, 0.375, 0, 0x2b2d30).box(0.4, 0.3, 0.01, 0, 0.5, 0.255, 0x7b8890); else for (const s of [-0.2, 0.2]) k.post(0.14, 0.15, 0.56, s, 0, 0, 0xb4b9bc, 16).post(0.06, 0.06, 0.1, s, 0.56, 0, 0x26282c, 10).box(0.05, 0.07, 0.1, s, 0.1, 0.17, 0x26282c); }, x, 0.92, z, back.yaw); }

  // Counter: pastry case, tills, coffee machine, hand-off.
  run.box(m.black, 0.05, L - 0.05, 0, 0.1, -0.7, -0.08); run.box(m.walnut, 0, L, 0.1, 0.98, -0.75, 0, true, true); run.box(stone, -0.05, L + 0.05, 0.98, 1.02, -0.8, 0.06, false, true);
  for (let u = 0.06; u < L; u += 0.12) if (u < 0.3 || u > 2.55) run.box(m.slat, u - 0.018, u + 0.018, 0.12, 0.96, 0, 0.03);
  for (const [u0, u1] of [[-0.05, 0.6], [L - 0.6, L]] as const) { run.box(m.walnut, u0, u1, 0.1, 0.98, u0 > 1 ? -2.05 : -1.2, -0.75, true); run.box(stone, u0 - 0.03, u1 + 0.05, 0.98, 1.02, u0 > 1 ? -2.05 : -1.2, -0.75); }
  run.solid(-0.6, 0, 0, 1, -2.7, -1.1);
  run.box(m.ink, 0.35, 2.5, 0.16, 0.24, -0.72, 0.03); run.box(m.felt, 0.35, 2.5, 0.24, 1.42, -0.72, -0.68);
  run.box(m.glass, 0.35, 2.5, 0.24, 1.42, 0.035, 0.045); for (const u of [0.35, 2.5]) run.box(m.glass, u - 0.006, u + 0.006, 0.24, 1.42, -0.7, 0.04); run.box(m.ink, 0.33, 2.52, 1.42, 1.46, -0.74, 0.06); run.box(m.warm, 0.45, 2.4, 1.395, 1.418, -0.1, -0.06);
  for (const [r, y] of [0.26, 0.64, 1.06].entries()) {
    run.box(m.steel, 0.38, 2.47, y - 0.012, y, -0.66, 0.02);
    const [x, z] = run.at(1.42, -0.3);
    f.make(`bakes${r}`, (k) => { for (let i = 0; i < 10; i++) { const at = -0.92 + i * 0.205, tone = [0xb9813f, 0x8a5a30, 0xd8b06a, 0x5b3a28, 0xc98a8f][(i * 2 + r) % 5]; for (const back of [0.12, -0.12]) if (r === 0) k.box(0.15, 0.09, 0.1, at, 0.05, back, tone); else if (r === 1) k.post(0.05, 0.065, 0.06, at, 0, back, tone, 12).post(0.045, 0.058, 0.03, at, 0.06, back, 0xd9b98a, 10); else k.tube([[at - 0.07, 0.03, back - 0.03], [at, 0.055, back + 0.03], [at + 0.07, 0.03, back - 0.03]], 0.035, tone, 6, 7); } }, x, y, z, run.yaw);
  }
  for (const u of [3.05, 3.95]) { const [x, z] = run.at(u, -0.42); f.make('till2', (k) => k.box(0.3, 0.03, 0.22, 0, 0.015, 0, 0x26282c).box(0.3, 0.24, 0.02, 0, 0.18, -0.04, 0x26282c, 0.3).box(0.27, 0.2, 0.004, 0, 0.184, -0.054, 0x9db8a8, 0.3).box(0.08, 0.05, 0.14, 0.03, 0.05, 0.24, 0x3b3f45, 0.4), x, 1.02, z, run.yaw); }
  const [ex, ez] = run.at(5.35, -0.38);
  f.make('espresso', (k) => {
    k.box(1.15, 0.12, 0.52, 0, 0.1, 0, 0xb4b9bc).box(1.2, 0.3, 0.42, 0, 0.42, 0.04, 0xc3c7c9).box(1.12, 0.22, 0.02, 0, 0.42, 0.26, 0x2f5a45).box(1.22, 0.03, 0.46, 0, 0.585, 0.04, 0x8d9396);
    for (const s of [-0.34, 0, 0.34]) k.post(0.05, 0.05, 0.08, s, 0.2, -0.16, 0x26282c, 12).tube([[s, 0.24, -0.18], [s, 0.23, -0.38]], 0.016, 0x26282c, 1, 6, true);
    for (let i = 0; i < 12; i++) k.post(0.036, 0.028, 0.07, -0.5 + (i % 6) * 0.2, 0.6 + Math.floor(i / 6) * 0.045, 0.04 + Math.floor(i / 6) * 0.07, 0xe9e4da, 10);
    k.post(0.09, 0.11, 0.42, 0.82, 0.04, 0, 0x26282c, 12).post(0.12, 0.07, 0.2, 0.82, 0.46, 0, 0x6b4a30, 12);
  }, ex, 1.02, ez, run.yaw);
  run.sign('ORDER HERE', 3.5, 0.78, 0.045, 0.12, '#f0e8d6', '#2f4a3d'); run.sign('PICK UP', L - 0.75, 0.78, 0.045, 0.12, '#f0e8d6', '#2f4a3d');
  for (const [u, d] of [[6.55, -0.2], [6.75, -0.35], [7.05, -0.18], [7.3, -0.4]] as const) { const [x, z] = run.at(u, d); f.cup(x, 1.02, z, u > 6.7 && u < 7.2 ? 0x2f5a45 : 0xe9e4da); }
  for (const u of [0.9, 2.3, 3.7, 5.1, 6.5]) { const [x, z] = run.at(u, -0.25); lampshade(h, x, 2.2, z, TOP); }

  const staff = { bag: null, headphones: null, top: 0x23262b } as const;
  for (const [u, d, turn, pose] of [[3.5, -1.15, 0, 'talk'], [5.5, -1.2, 0.2, 'laptop']] as const) { const [x, z] = run.at(u, d); h.person(x, z, run.yaw + turn, { kind: 'cafe', pose, look: { ...staff, bottom: 0x2f5a45 } }); }
  for (const [u, d, turn, pose] of [[3.4, 0.85, Math.PI, 'stand'], [1.7, 1.3, Math.PI - 0.8, 'straps']] as const) { const [x, z] = run.at(u, d); h.person(x, z, run.yaw + turn, { pose, look: { bag: pose === 'straps' ? 0x2d3d57 : null } }); }
}
