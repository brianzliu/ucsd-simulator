import type { FacadeBuilder, FacadeEdge, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { boardMarked } from '../muir/kit';
import { coolGlass } from '../pepperCanyon/shared';
import { groundAsl, offsetRing, Site, type Opening, type Vec3 } from '../sio/kit';
import { lined } from './kit';
import { along, bench, clumps, doors, eaveSlats, holds, leaf, picnic, planter, point, repeat, shell, unit, UP, wallAt, type Mat } from './shell';

const label = (s: Site, e: FacadeEdge, u: number, y: number, out: number, text: string, height: number, color: string, font?: string) => {
  const [x, , z] = point(e, u, y, out);
  s.text(text, x, y, z, e.yaw, height, color, font);
};

/**
 * Former Student Health Services. A photograph from Library Walk shows one tall storey of ribbed siding with timber
 * posts, hung ribbed screens and a trellis on the south side of the east wing. The two-storey block is the north one.
 */
export const studentHealth: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s, floor = UP + 6.55;
  const siding = boardMarked(m, 0xaa9e88, { board: 0.2, line: 0.4, tone: 0.05, stain: 0.05 }), timber = m.plain(0xb8946a, 0.8), post = m.plain(0xcbb892, 0.8);
  const roof = s.tone(0x8f8a7e), bronze = m.plain(0x3a332c, 0.5, 0.4), glass = coolGlass(m, 0x34454e, 0x8c8470), dark = m.plain(0x2a2623, 0.8), white = m.plain(0xe9e6db, 0.6);
  const plant = m.plain(0xbab9b2, 0.6, 0.2), lattice = m.plain(0x5b4c3e, 0.8), concrete = s.tone(0xb7b0a2), leaves = [m.plain(0x4f6b35, 1), m.plain(0x3f5a2e, 1)] as const, soil = m.plain(0x4c3d30, 1);
  const o = { wall: siding, roof, coping: timber, glass, depth: 0.26 };
  const slots = (e: FacadeEdge, rows: readonly (readonly [number, number])[]) => rows.flatMap((y) => repeat(0.9, e.length - 0.9, 3.4, 1.5, y, { cols: 2, frame: bronze }));

  // --- One-storey clinic: a taller north half and a cross of wings to the south.
  const upper = shell(s, [[-37.2, 169], [-41.3, 169], [-41.2, 174.1], [-56.4, 174.2], [-56.2, 186.4], [-44.3, 186.5], [-44.1, 191.1], [-26.9, 191.1], [-26.9, 181.4], [-25.7, 181.4], [-25.9, 172.4], [-37.2, 172.4]],
    { ...o, top: floor + 6 }, (e) => e.length < 4 || holds(e, -35, 191.1) ? [] : slots(e, [[floor + 0.9, floor + 3.1]]));
  const wings = shell(s, [[-44.1, 191.1], [-56.1, 191.2], [-56.1, 203.3], [-42.2, 203.3], [-42.2, 206.7], [-44.4, 206.7], [-44.3, 221.6], [-22.9, 221.5], [-23, 206.4], [-25.6, 206.5], [-25.6, 203.2], [-11.6, 203], [-11.5, 190.7], [-26.9, 190.9]],
    { ...o, top: floor + 5.35 }, (e) => {
      if (e.length < 4 || holds(e, -35, 191.1)) return [];
      if (holds(e, -11.55, 197)) return [{ u0: along(e, -11.5, 196.6) - 0.7, u1: along(e, -11.5, 196.6) + 0.7, y0: floor + 0.02, y1: floor + 3.2, frame: bronze, rows: 2, door: true }];
      if (holds(e, -18, 203.1) || holds(e, -49, 203.3)) return [{ u0: 0.5, u1: e.length - 0.5, y0: floor + 0.05, y1: floor + 3.5, cols: 9, rows: 2, frame: bronze, door: true }];
      return slots(e, [[floor + 0.9, floor + 3.1]]);
    });
  // Timber cap boards and a shadow line below the parapet.
  for (const [ring, top] of [[upper, floor + 6], [wings, floor + 5.35]] as const) { s.band(timber, ring, top - 0.16, top, 0, 0.06); s.band(dark, ring, top - 1.62, top - 1.56, 0, 0.015); }

  // Porches: posts, hung screens and a trellis. The east one holds the entrance beside the steps from Library Walk.
  const porch = (e: FacadeEdge, entry?: number) => {
    const n = 5, pitch = e.length / n;
    s.onEdge(timber, e, 0, e.length, floor + 3.5, floor + 3.75, 0, 0.72);
    for (let i = 0; i <= n; i++) {
      const u = Math.min(e.length - 0.12, Math.max(0.12, i * pitch));
      s.onEdge(post, e, u - 0.09, u + 0.09, floor - 0.6, floor + 3.6, 0.5, 0.18);
      s.onEdge(timber, e, u - 0.05, u + 0.05, floor + 3.72, floor + 3.92, 0, 2.7);
    }
    for (let i = 0; i < n; i++) if (i !== entry) s.onEdge(siding, e, i * pitch + 0.42, (i + 1) * pitch - 0.42, floor + 0.95, floor + 3.05, 0.55, 0.08);
    for (let k = 0; k < 13; k++) s.onEdge(timber, e, -0.2, e.length + 0.2, floor + 3.92, floor + 3.98, 0.15 + k * 0.2, 0.09);
    if (entry !== undefined) {
      const u = (entry + 0.5) * pitch;
      doors(s, bronze, glass, e, u, floor + 0.02, 1.9, 2.35, 0.02);
      s.onEdge(dark, e, u - 1.3, u + 1.3, floor + 2.6, floor + 3.05, 0.5, 0.1);
      label(s, e, u, floor + 2.83, 0.62, 'Entrance', 0.26, '#efe9da');
    }
  };
  porch(wallAt(wings, -18, 203.1), 2);
  porch(wallAt(wings, -49, 203.3));
  s.drape(concrete, [[-25.4, 203.1], [-11.6, 203.1], [-11.6, 206.6], [-22.9, 206.8], [-25.4, 206.4]], 0.05);
  const end = wallAt(wings, -11.55, 197);
  label(s, end, along(end, -11.5, 200), floor + 3.55, 0.05, 'Student Health', 0.95, '#f2eee2');
  bench(s, timber, concrete, -14.4, 205.6, 0);
  planter(s, concrete, soil, leaves, -20, 208.6, 4.6, 1.2);

  // South entrance.
  const south = wallAt(wings, -33.6, 221.6), u = along(south, -33.6, 221.6);
  doors(s, bronze, glass, south, u, floor + 0.02, 1.9, 2.35, 0.02);
  s.onEdge(timber, south, u - 2.6, u + 2.6, floor + 2.9, floor + 3.1, 0, 2.2);
  for (const k of [-2.4, 2.4]) s.onEdge(post, south, u + k - 0.09, u + k + 0.09, floor - 0.6, floor + 2.9, 1.9, 0.18);
  label(s, south, u, floor + 3.8, 0.04, 'Student Health', 0.7, '#f2eee2');
  s.drape(concrete, [[-37, 221.6], [-30.2, 221.6], [-30.2, 225.6], [-37, 225.6]], 0.05);

  // --- Two-storey north block, joined by the narrow link.
  const rows = [[floor + 0.9, floor + 2.7], [floor + 4.5, floor + 6.2]] as const;
  const north = [shell(s, [[-37.1, 158], [-52, 158], [-52, 169.1], [-37.1, 168.9]], { ...o, top: UP + 13.9 }, (e) => e.length < 4 ? [] : slots(e, rows)),
    shell(s, [[-52, 157], [-65.6, 157], [-65.6, 169.3], [-52, 169.1]], { ...o, top: UP + 15.4, well: 0.9 }, (e) => slots(e, rows))];
  for (const ring of north) s.band(timber, ring, floor + 3.6, floor + 3.8, 0, 0.05);
  unit(s, plant, dark, -54.6, 161.6, UP + 14.5, 3, 6.4, 1.8);

  // Lattice screens round the roof plant, and the glazed monitor with its copper back.
  for (const [x0, x1, z0, z1, deck] of [[-43.6, -33.6, 177, 183, 5.5], [-54.4, -41.6, 194, 200, 4.85], [-28.4, -15.6, 194, 200, 4.85], [-43, -31.6, 212, 218, 4.85]]) {
    const y = floor + deck, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    unit(s, plant, dark, cx - 2.2, cz, y, 4, 2.6, 1.7); unit(s, plant, dark, cx + 2.4, cz, y, 3, 2.2, 1.3);
    for (const x of [x0, (x0 + cx) / 2, cx, (x1 + cx) / 2, x1]) for (const z of [z0, z1]) s.box(lattice, x, z, y - 0.1, y + 2.5, 0.12, 0.12);
    for (const h of [0.75, 1.15, 1.55, 1.95, 2.4]) { for (const z of [z0, z1]) s.box(lattice, cx, z, y + h, y + h + 0.1, x1 - x0, 0.06); for (const x of [x0, x1]) s.box(lattice, x, cz, y + h, y + h + 0.1, 0.06, z1 - z0); }
  }
  const deck = floor + 4.85, copper = m.plain(0xc08a62, 0.6, 0.2);
  s.slab(copper, [[-41.4, deck + 0.3, 202.2], [-31.4, deck + 0.3, 202.2], [-31.4, deck + 1.5, 203.6], [-41.4, deck + 1.5, 203.6]], 0.1);
  s.slab(glass, [[-41.4, deck + 1.5, 203.6], [-31.4, deck + 1.5, 203.6], [-31.4, deck + 0.3, 207], [-41.4, deck + 0.3, 207]], 0.08);
  for (let i = 0; i <= 4; i++) s.beam(bronze, [-41.4 + i * 2.5, deck + 1.56, 203.6], [-41.4 + i * 2.5, deck + 0.36, 207], 0.12, 0.1);
  s.box(s.tone(0xc49a80), -33, 189.2, floor + 5.5, floor + 5.62, 8, 3.2);
  eaveSlats(s, timber, wallAt(upper, -25.8, 177), 0.4, 8.6, floor + 3.4, 2.4);

  // Staff terrace between the two halves.
  s.drape(concrete, [[-57.6, 169.4], [-41.6, 169.2], [-41.4, 174], [-57.6, 174.1]], 0.05);
  const blue = m.plain(0x2f74c8, 0.8);
  for (const x of [-54.6, -49.8]) picnic(s, { top: timber, leg: dark }, x, 171.6, { cloth: blue });
  planter(s, concrete, soil, leaves, -45, 172.8, 4, 1.1);
  s.onEdge(white, wallAt(upper, -41.25, 171.5), 0.2, 4.6, floor + 3.2, floor + 3.3, 0, 0.9);
  return s.finish();
};

/** Career Center: pale square block, a gridded two-storey entrance window, two plain drums and a sunny back terrace. */
export const careerCenter: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s, y = UP + 5.5;
  const block = lined(m, 0xd0ccc0, { pitch: 0.3, grid: true, line: 0.2 }), black = m.plain(0x232628, 0.5, 0.4), glass = coolGlass(m, 0x34454e, 0x8c8470), roof = s.tone(0xdfdcd2), coping = m.plain(0xb9b7ae, 0.6, 0.2);
  const mech = m.plain(0xbfbeb7, 0.6, 0.2), louvre = m.plain(0x85867f, 0.6, 0.3), concrete = s.tone(0xc2bbac), leaves = [m.plain(0x58733c, 1), m.plain(0x47632f, 1)] as const, soil = m.plain(0x4c3d30, 1);
  const o = { wall: block, roof, coping, glass, depth: 0.32 };
  const tall = (e: FacadeEdge) => repeat(0.9, e.length - 0.9, 3.6, 2.4, [y + 0.62, y + 3.02], { cols: 2, rows: 2, frame: black });
  const long = shell(s, [[-34.2, 305.3], [-51.8, 305.3], [-57.6, 309.2], [-63, 314.7], [-57.5, 320.1], [-52.2, 314.8], [-28.8, 314.4], [-28.8, 305.3]], { ...o, top: UP + 11.4 }, (e) => e.length < 5 || holds(e, -28.8, 310) ? [] : tall(e));
  const east = shell(s, [[-28.8, 307.5], [-15, 307.5], [-15.1, 320.7], [-24.6, 320.7], [-24.6, 319.5], [-28.6, 319.5]], { ...o, top: UP + 11 }, (e) => e.length < 5 || holds(e, -22, 307.5) || holds(e, -28.7, 312) ? [] : tall(e));
  const wing = shell(s, [[-18.9, 307.6], [-18.9, 293.4], [-16.7, 291], [-10.2, 288.5], [-6.9, 288.5], [-6.8, 293.8], [-5, 293.8], [-5, 298.8], [-5.9, 308.6]], { ...o, top: UP + 10.6 }, (e) => {
    if (holds(e, -18.9, 296)) return [{ u0: along(e, -18.9, 294), u1: along(e, -18.9, 297.8), y0: y + 0.9, y1: y + 3.6, cols: 3, rows: 3, frame: black }];
    return e.length < 5 || holds(e, -12, 307.6) ? [] : repeat(0.9, e.length - 0.9, 3.6, 2.2, [y + 1, y + 2.8], { cols: 2, frame: black });
  });
  for (const [x, z, r, top] of [[-32.2, 297.9, 3.9, 13.6], [-53.9, 308, 3.8, 14.6]] as const) {
    const drum = orientRing(Array.from({ length: 32 }, (_, i): PlanPoint => [x + r * Math.cos(i * Math.PI / 16), z + r * Math.sin(i * Math.PI / 16)])), foot = groundAsl(x, z) - 1.2;
    s.prism(block, drum, foot, UP + top);
    s.prism(coping, offsetRing(drum, 0.06), UP + top, UP + top + 0.08);
    s.prism(roof, offsetRing(drum, -0.3), UP + top + 0.02, UP + top + 0.1);
    for (const t of [0, Math.PI / 4]) s.collide(x, z, foot, UP + top, r * 1.75, r * 1.75, t);
  }
  s.box(coolGlass(m, 0x34454e, 0x8c8470), -31.4, 297.4, UP + 13.6, UP + 14, 1.5, 1.5, 0.5);
  unit(s, mech, louvre, -55, 306.6, UP + 14.65, 3, 1.8, 1.4, 0.5); unit(s, mech, louvre, -53, 309.4, UP + 14.65, 2.4, 1.6, 1.2, 0.5);

  // Entrance hall, a storey taller, with its black-framed window wall and pyramid rooflight.
  const hall = shell(s, [[-30.6, 298.4], [-18.9, 298.4], [-18.9, 308], [-30.6, 308]], { ...o, top: UP + 14.7 }, (e) => holds(e, -24.7, 298.4) ? [{ u0: e.length / 2 - 3.8, u1: e.length / 2 + 3.8, y0: y + 0.05, y1: y + 6.6, cols: 6, rows: 6, frame: black, door: true }] : []);
  const front = wallAt(hall, -24.7, 298.4), mid = front.length / 2;
  for (const k of [-1.35, 1.35]) s.onEdge(black, front, mid + k - 0.2, mid + k + 0.2, y - 0.3, y + 2.75, -0.2, 0.9);
  s.onEdge(black, front, mid - 1.55, mid + 1.55, y + 2.4, y + 2.75, -0.2, 0.9);
  doors(s, black, glass, front, mid, y + 0.02, 1.95, 2.3, 0.3);
  label(s, front, mid, y + 7.7, 0.04, 'Career Services Center', 0.82, '#45474a', '400 100px "Palatino Linotype", Palatino, Georgia, serif');
  s.pitched(glass, -24.8, 303.6, 3.6, 3.6, 0, UP + 14.25, 1.5, true, black, undefined, 0.08);
  const lamp = m.plain(0xf3e3c0, 0.5);
  for (const [k, h] of [[-3, 5.1], [-2, 4.6], [2.6, 5], [3.1, 4.5]]) { s.onEdge(black, front, mid + k - 0.01, mid + k + 0.01, y + h, y + 6.5, -0.29, 0.02); s.onEdge(lamp, front, mid + k - 0.09, mid + k + 0.09, y + h - 0.24, y + h, -0.3, 0.05); }
  for (const x of [-49, -43, -37]) { s.box(coping, x, 309.4, UP + 10.8, UP + 11.35, 1.5, 1.5); s.box(glass, x, 309.4, UP + 11.35, UP + 11.45, 1.3, 1.3); }
  unit(s, mech, louvre, -31.4, 307.2, UP + 10.9, 2.4, 2.2, 1.3); unit(s, mech, louvre, -16.6, 305, UP + 10.1, 2, 2.4, 1.2);
  s.box(coping, -21.5, 315.4, UP + 10.5, UP + 11, 1.6, 1.6);

  // Forecourt: a fan of paving scored in arcs, with a concrete drum planter by the corner window.
  const fan = (r: number, from: number, to: number): PlanPoint[] => Array.from({ length: 13 }, (_, i) => { const a = from + (to - from) * i / 12; return [-24.7 + r * Math.cos(a), 299 + r * Math.sin(a)]; });
  s.drape(concrete, orientRing([...fan(12.4, Math.PI * 1.02, Math.PI * 1.98), [-19, 298.3], [-30.6, 298.3]]).filter(([x, z]) => !(x > -19 && z > 289.5) && Math.hypot(x + 32.2, z - 297.9) > 3.9), 0.05);
  for (const r of [5.5, 8, 10.5]) { const arc = fan(r, Math.PI * 1.08, Math.PI * 1.6); for (let i = 0; i + 1 < arc.length; i++) s.path(louvre, [arc[i], arc[i + 1]], 0.05, 0.065); }
  s.column(concrete, -19.8, 292.6, y - 0.3, y + 0.75, 0.9, true);

  // South terrace: trellis along the wall, tables, beds and a low wall to the lane.
  s.drape(concrete, [[-52, 315], [-28.9, 314.6], [-28.9, 319.8], [-24.8, 319.8], [-24.8, 321], [-15.2, 321], [-15.2, 325.6], [-52, 325.6]], 0.05);
  const timber = m.plain(0x8f7a60, 0.8), wood = m.plain(0x9b7650, 0.8);
  for (let k = 0; k <= 34; k++) s.box(timber, -49 + k * 0.5, 318.4, y + 2.75, y + 2.9, 0.07, 3.2);
  for (const z of [317, 319.8]) { s.box(timber, -40.5, z, y + 2.58, y + 2.75, 17.6, 0.12); for (const x of [-48.8, -44.6, -40.5, -36.4, -32.2]) s.box(timber, x, z, y - 0.4, y + 2.6, 0.14, 0.14, 0, true); }
  const cloths = [m.plain(0x2d7fae, 0.85), m.plain(0xe0a648, 0.85), m.plain(0xe4e0d4, 0.85)];
  [[-46.6, 318.4], [-38.4, 318.4], [-25.4, 323.4], [-19.4, 323.4]].forEach(([x, z], i) => picnic(s, { top: black, leg: black }, x, z, i > 1 ? { cloth: cloths[i - 2] } : {}));
  for (const [x, w] of [[-47, 6], [-33.6, 7]] as const) planter(s, concrete, soil, leaves, x, 324.4, w, 1.5);
  for (const [x, w] of [[-34, 11], [-20.4, 10]] as const) s.box(block, x, 325.8, y - 0.8, y + 0.85, w, 0.25, 0, true);
  const back = wallAt(long, -40, 314.6), rear = wallAt(east, -20, 320.7);
  s.onEdge(black, back, along(back, -31.4, 314.5) - 1.2, along(back, -31.4, 314.5) + 1.2, y, y + 2.6, 0, 0.05);
  doors(s, black, glass, back, along(back, -31.4, 314.5), y + 0.02, 1.9, 2.3, 0.05);
  leaf(s, black, coping, rear, 1.2, y + 0.02);
  bench(s, wood, concrete, -10.4, 287, 0.37); clumps(s, leaves, 9, 1, (u, v) => { const x = -12 + u, z = 310 + v; return [x, groundAsl(x, z), z]; });
  void wing;
  return s.finish();
};

/** International Center: ochre plaster under flat roofs with deep brown trellised eaves; the link carries the name. */
export const internationalCenter: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s, y = UP + 8.5, top = y + 7;
  const plaster = s.tone(0xc3ac79), ribbed = boardMarked(m, 0xb8a273, { board: 0.16, line: 0.4, tone: 0.03, stain: 0.03 }), brown = m.plain(0x574940, 0.8), glass = coolGlass(m, 0x34454e, 0x8c8470), roof = s.tone(0xd2cdbf);
  const dark = m.plain(0x2c2825, 0.8), concrete = s.tone(0xaaa496), mech = m.plain(0xc3c1b9, 0.6, 0.2), leaves = [m.plain(0x4d6a34, 1), m.plain(0x3b5529, 1), m.plain(0x64813f, 1)] as const;
  const points: PlanPoint[] = [[-100.8, 414.5], [-100.7, 425.3], [-96.9, 429], [-90.9, 429], [-90.9, 442.5], [-98.4, 442.5], [-103.3, 437.7], [-106.6, 437.7], [-110.4, 441.6], [-110.4, 447.6], [-133.5, 447.9], [-133.6, 434.3], [-120.1, 434.1], [-114.2, 428], [-114.4, 414.5]];
  const ring = orientRing(points), isLink = (e: FacadeEdge) => holds(e, -98.8, 427.15) || holds(e, -117.15, 431.05);
  s.walls(ring, top, plaster, (e) => {
    if (e.length < 4.5) return [];
    if (holds(e, -98.8, 427.15)) return [{ u0: 0.6, u1: e.length - 0.6, y0: y + 4.6, y1: y + 6.2, cols: 3, frame: brown }, { u0: 0.9, u1: e.length - 0.9, y0: y + 0.02, y1: y + 2.75, frame: brown, cols: 1, door: true }];
    if (isLink(e)) return [{ u0: 0.6, u1: 2.4, y0: y + 4.6, y1: y + 6.2, frame: brown }];
    const [a, b] = [1, e.length - 1], cols = Math.max(2, Math.round((b - a) / 1.5));
    return [{ u0: a, u1: b, y0: y + 0.6, y1: y + 2.75, cols, frame: brown }, { u0: a, u1: b, y0: y + 4.4, y1: y + 6.2, cols, frame: brown }] satisfies Opening[];
  }, { glass, depth: 0.3 });
  for (const e of edgesOf(ring)) {
    if (e.length < 4.5) continue;
    const [a, b] = [isLink(e) ? 0.5 : 0.85, e.length - (isLink(e) ? 0.5 : 0.85)];
    // The ribbed band between the floors stands proud and so shades the lower windows.
    s.onEdge(ribbed, e, a, b, y + 2.75, y + 4.4, 0, isLink(e) ? 0.12 : 0.42);
    s.onEdge(brown, e, a, b, y + 4.36, y + 4.46, 0, isLink(e) ? 0.16 : 0.47);
    if (isLink(e)) continue;
    // Dark fins beside the glass.
    for (const u of [0.5, e.length - 0.5]) for (const k of [-0.18, 0, 0.18]) s.onEdge(brown, e, u + k - 0.05, u + k + 0.05, y + 2.3, y + 6.4, 0, 0.14);
  }
  // Flat roof with a deep fascia; its corners open into a square lattice.
  s.prism(roof, offsetRing(ring, 0.75), top + 0.32, top + 0.36);
  s.prism(brown, offsetRing(ring, 0.8), top, top + 0.32);
  for (const e of edgesOf(ring)) {
    if (e.length < 8) continue;
    const reach = 1.9;
    for (const [u0, u1] of [[-0.8, 2.2], [e.length - 2.2, e.length + 0.8]]) {
      for (let k = 0; k < 4; k++) s.onEdge(brown, e, u0, u1, top + 0.1, top + 0.2, 0.85 + k * (reach - 0.9) / 3, 0.09);
      for (let k = 0; k < 7; k++) s.onEdge(brown, e, u0 + k * (u1 - u0 - 0.09) / 6, u0 + k * (u1 - u0 - 0.09) / 6 + 0.09, top + 0.02, top + 0.12, 0.8, reach - 0.8);
    }
  }
  // Grove side of the link: name board, and the covered passage below with its stair.
  const grove = wallAt(ring, -98.8, 427.15), mid = grove.length / 2;
  s.onEdge(brown, grove, 0.7, grove.length - 0.7, y + 3.2, y + 3.95, 0.12, 0.1);
  label(s, grove, mid, y + 3.57, 0.24, 'International Center', 0.52, '#efe9da', '400 100px "Palatino Linotype", Palatino, Georgia, serif');
  doors(s, brown, glass, grove, mid + 0.9, y + 0.03, 1.8, 2.25, 0);
  for (let i = 0; i < 7; i++) s.onEdge(dark, grove, mid - 1.6 + i * 0.16, mid - 0.35 + i * 0.1, y + 0.2 + i * 0.33, y + 0.26 + i * 0.33, 0, 0.05);
  s.drape(concrete, [point(grove, 0.4, 0, 0), point(grove, grove.length - 0.4, 0, 0), point(grove, grove.length - 0.4, 0, 6), point(grove, 0.4, 0, 6)].map(([x, , z]): PlanPoint => [x, z]), 0.05);

  // Upper-floor footbridge to the campus walk.
  const walk = wallAt(ring, -117.15, 431.05), half = walk.length / 2, upper = UP + 12.05;
  doors(s, brown, glass, walk, half, upper + 0.02, 1.9, 2.25, 0.02);
  s.onEdge(brown, walk, half - 1.5, half + 1.5, upper + 2.55, upper + 2.7, 0, 1.6);
  const [bx, , bz] = point(walk, half, 0, 3.6);
  s.box(concrete, bx, bz, upper - 0.28, upper, 2.2, 7.2, walk.yaw, true, true);
  for (const k of [-1.05, 1.05]) s.rail([point(walk, half + k, upper, 0.1), point(walk, half + k, upper, 7.1)] as Vec3[], brown, { rails: 4 });
  // Hedges under the windows.
  for (const [x0, x1, z] of [[-90, -90, 436], [-107.6, -107.6, 0]] as const) if (z) clumps(s, leaves, 1.2, 11.5, (u, v) => { const x = (x0 + x1) / 2 + u, w = z + v; return [x, groundAsl(x, w), w]; }, 0.7);
  clumps(s, leaves, 1.2, 9, (u, v) => { const x = -99.8 + u, z = 419.4 + v; return [x, groundAsl(x, z), z]; }, 0.7);
  for (const [x, z] of [[-107, 420], [-97, 435], [-105, 431]]) unit(s, mech, brown, x, z, top + 0.36, 2, 1.7, 0.9);
  for (const [x, z] of [[-122, 441], [-117, 438]]) s.box(glass, x, z, top + 0.36, top + 0.6, 1.8, 1.4);
  return s.finish();
};

/** Ribbed-siding offices under thin flat roofs: white louvred windows, slim posts and tan doors. */
export interface OfficeWing { ring: PlanPoint[]; floor: number; height?: number }
export function officeWings(s: Site, rings: readonly OfficeWing[], plantAbove = 260) {
  const { m } = s, siding = boardMarked(m, 0xa29689, { board: 0.24, line: 0.36, tone: 0.05, stain: 0.05 }), fascia = m.plain(0x4b4641, 0.75), white = m.plain(0xe6e5df, 0.6), glass = coolGlass(m, 0x34454e, 0x8c8470);
  const post = m.plain(0x5f5a54, 0.6, 0.2), tan = m.plain(0xc6b596, 0.75), roof = s.tone(0xc9c6bb), soffit = m.plain(0xc9bfac, 0.9), duct = m.plain(0xd8d8d2, 0.5, 0.3), slab = s.tone(0xb9b2a4), mech = m.plain(0xb9b8b1, 0.6, 0.2);
  for (const [w, { ring: points, floor: level, height = 3.3 }] of rings.entries()) {
    const floor = UP + level, top = floor + height - 0.28, ring = orientRing(points);
    const isDoor = (e: FacadeEdge) => e.length > 8.5;
    s.walls(ring, top, siding, (e) => {
      if (e.length < 3) return [];
      const u = e.length / 2, windows = repeat(0.6, e.length - 0.6, 4.2, 1.9, [floor + 0.75, floor + 2.55], { cols: 1, rows: 5, frame: white });
      if (!isDoor(e)) return windows;
      return [...windows.filter((o) => o.u1 < u - 1.3 || o.u0 > u + 2.2), { u0: u + 0.65, u1: u + 1.75, y0: floor + 0.1, y1: floor + 2.55, frame: white, door: true }];
    }, { glass, depth: 0.16 });
    s.prism(soffit, offsetRing(ring, 0.98), top - 0.02, top + 0.02);
    s.prism(fascia, offsetRing(ring, 1), top + 0.02, top + 0.28);
    s.prism(roof, offsetRing(ring, 0.85), top + 0.28, top + 0.31);
    for (const e of edgesOf(ring)) {
      if (!isDoor(e)) continue;
      const u = e.length / 2, [gx, , gz] = point(e, u, 0, 1), ground = groundAsl(gx, gz);
      if (ground > floor + 0.5) continue;
      leaf(s, tan, white, e, u, Math.max(floor, ground), 0.95, 2.1);
      s.onEdge(slab, e, 0.2, e.length - 0.2, ground - 0.6, Math.max(floor, ground) + 0.02, 0, 1.3);
      s.collide(...flat(point(e, u, 0, 0.65)), ground - 0.6, Math.max(floor, ground) + 0.02, e.length - 0.4, 1.3, e.yaw, true);
      for (const [a] of Array.from({ length: Math.round(e.length / 4.2) + 1 }, (_, i) => [0.3 + (e.length - 0.6) * i / Math.round(e.length / 4.2)])) if (Math.abs(a - u) > 0.8) s.onEdge(post, e, a - 0.05, a + 0.05, ground - 0.3, top, 0.88, 0.1);
    }
    const xs = ring.map(([x]) => x), zs = ring.map(([, z]) => z), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2, along = Math.max(...xs) - Math.min(...xs);
    if (along * (Math.max(...zs) - Math.min(...zs)) < plantAbove) continue;
    unit(s, mech, fascia, cx - 3, cz + (w % 2 ? 1.5 : -1.5), top + 0.31, 2.6, 2, 1.1);
    for (const v of [-2.6, 1.6]) { s.beam(duct, [cx - along * 0.3, top + 0.62, cz + v], [cx + along * 0.28, top + 0.62, cz + v], 0.45, 0.4); s.beam(duct, [cx - along * 0.12, top + 0.62, cz + v], [cx - along * 0.12, top + 0.62, cz + v + 2.6], 0.4, 0.36); }
  }
}
export const flat = ([x, , z]: Vec3): [number, number] => [x, z];
export type { Mat };
