import { edgesOf, orientRing, type FacadeBuilder, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { bench, clumps, courtTree, doors, leaf, openStair, planter, point, unit } from '../central/shell';
import { groundAsl, lowest, offsetRing, Site, turned, type Vec3 } from '../sio/kit';
import { coolGlass, UP } from './shared';

const FLOOR = UP - 4.7, LEVELS = [0, 4.3, 7.9, 12.45, 17.07].map((y) => FLOOR + y);

/** Mapped outline and the court the wings stand around, open to Russell Lane under the west wing. */
const OUTLINE: PlanPoint[] = [[323.7, 290.1], [343.5, 287.2], [366.6, 283.7], [372.4, 319.4], [373.7, 319.2], [376.8, 334.5], [370.5, 335.7], [370.9, 338.6], [332.3, 344.8]];
const COURT: PlanPoint[] = [[337, 330], [354, 327.2], [350.9, 307.4], [333.9, 310.1]];
/** Open passage from the lane through to the court. */
const PASSAGE: PlanPoint[] = [[330.1, 331], [354, 327.2], [350.9, 307.4], [333.9, 310.1], [335.1, 316.9], [328.1, 318]];
/** Sunken plant wells in the roof, from the orthophoto. */
const WELLS = [turned(350.5, 296.4, 15.4, 10.3, 0.155), turned(361.2, 331.6, 14, 9.4, 0.155)] as const;

/** Pepper Canyon Hall: split-face block at the street, banded green fritted glass above. */
export const pepperCanyonHall: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s;
  const block = s.pattern('block', 0xb59c80), frit = m.plain(0xa5c4bb, 0.22, 0.12), joint = m.plain(0x7f9d97, 0.4, 0.3);
  const slat = m.plain(0x8c9490, 0.45, 0.45), dark = coolGlass(m, 0x1d2a2c), blue = coolGlass(m, 0x2d6480), steel = m.plain(0x6f7674, 0.5, 0.5);
  const concrete = s.tone(0xb5b0a5), roof = m.plain(0xcfccc2, 0.95), door = m.plain(0x82776c, 0.6), shrubs = [m.plain(0x4d6a35, 1), m.plain(0x6c8a42, 1), m.plain(0x3f5a2e, 1)] as const;
  const outline = orientRing(OUTLINE), court = orientRing(COURT), foot = lowest(outline) - 0.9;
  const [L1, L2, L3, L4, TOP] = LEVELS;
  const south = edgesOf(outline).find((e) => e.normal[1] > 0.9 && e.length > 30)!;
  const west = edgesOf(outline).find((e) => e.normal[0] < -0.9 && e.length > 30)!;

  // Street level: block walls, cut open from the lane to the court.
  const street = orientRing([[323.7, 290.1], [343.5, 287.2], [366.6, 283.7], [372.4, 319.4], [373.7, 319.2], [376.8, 334.5], [370.5, 335.7], [370.9, 338.6], [332.3, 344.8], ...PASSAGE]);
  s.prism(block, street, foot, L2);
  s.collideRing(street, foot, L2);
  s.drape(concrete, orientRing(PASSAGE), 0.05);
  courtyard();

  // Level two sits back behind the south terrace and opens around the court.
  const upper2 = orientRing([[323.7, 290.1], [343.5, 287.2], [366.6, 283.7], [372.4, 319.4], [373.7, 319.2], [376.4, 332], [332, 339.2], ...PASSAGE]);
  s.prism(dark, upper2, L2, L3);
  for (const e of edgesOf(upper2)) mullions(s, e, slat, L2, L3, 1.9);
  s.collideRing(upper2, L2, L3);
  // Fritted glass runs to the ground at the north end; blue glass sits on the block at the south.
  const north = edgesOf(upper2).filter((e) => e.normal[1] < -0.9 && e.a[1] < 292);
  for (const e of [...north]) panels(s, e, frit, joint, L1, L3, 0, e.length);
  panels(s, west, frit, joint, L1, L3, 0, 27.8);
  s.onEdge(blue, west, west.length - 14, west.length - 5.6, L2, L3, -0.1, 0.25);
  for (let u = west.length - 14; u < west.length - 5.5; u += 1.4) s.onEdge(slat, west, u - 0.04, u + 0.04, L2, L3, 0.1, 0.12);

  // South terraces: level two along the whole front, levels three and four at the east end.
  const terrace = (from: number, y: number, deep: number) => {
    s.onEdge(concrete, south, from, south.length, y - 0.35, y, -deep, deep + 0.9);
    s.onEdge(frit, south, from, south.length + 0.9, y - 0.75, y + 0.45, 0.9, 0.08);
    s.onEdge(slat, south, from, south.length + 0.9, y + 1.05, y + 1.15, 0.9, 0.12);
    for (let u = from; u <= south.length + 0.5; u += 1.9) s.onEdge(slat, south, u - 0.05, u + 0.05, y + 0.4, y + 1.1, 0.9, 0.08);
    for (let u = from + 0.4; u <= south.length; u += 3.8) s.onEdge(steel, south, u - 0.09, u + 0.09, y, y + 3.6, 0.2, 0.18);
  };
  terrace(0, L2, 5.4);
  const open = south.length - 9.5;
  for (const y of [L3, L4]) terrace(open, y, 0.4);

  // Levels three and four: alternating frit and sun-louvre bands on every street face.
  s.prism(dark, outline, L3, TOP - 2.7, [court]);
  s.prism(roof, outline, TOP - 2.7, TOP - 0.15, [court, ...WELLS]);
  s.prism(concrete, outline, L3 - 0.35, L3, [court]);
  s.prism(roof, offsetRing(outline, -0.2), TOP - 0.15, TOP, [court, ...WELLS]);
  s.band(slat, outline, TOP - 0.05, TOP + 0.08, 0, 0.42);
  for (const e of edgesOf(outline)) banded(e, e === south ? open : e.length);

  function banded(e: FacadeEdge, end: number) {
    for (const base of [L3, L4]) {
      const head = base === L3 ? L4 : TOP, sill = base + 1.45;
      panels(s, e, frit, joint, base, sill, 0, end);
      panels(s, e, frit, joint, sill + 0.95, sill + 1.2, 0, end);
      panels(s, e, frit, joint, sill + 2.05, head, 0, end);
      if (e.length < 5) continue;
      const lit = e === west ? 11 : 0; // the north end of the lane front has no sun louvres
      for (const y of [sill, sill + 1.2]) for (let k = 0; k < 3; k++) s.onEdge(slat, e, lit, end, y + 0.12 + k * 0.28, y + 0.17 + k * 0.28, 0.16, 0.2);
      for (let u = 0; u <= end; u += 3) s.onEdge(slat, e, u - 0.05, u + 0.05, sill, sill + 2.05, 0, 0.3);
    }
  }

  // Round columns carry the wing over the passage.
  for (const [x, z] of [[330.6, 329.4], [329, 319.4], [336.6, 328.4], [335, 318.4]]) s.column(concrete, x, z, foot, L3, 0.85, true);
  // White ducts stand in the two wells, a stair head and a small mast on the roof.
  const white = m.plain(0xeceae2, 0.7);
  for (const [i, [x, z]] of ([[350.5, 296.4], [361.2, 331.6]] as const).entries()) {
    const c = Math.cos(0.155), q = Math.sin(0.155), at = (u: number, v: number): [number, number] => [x + u * c + v * q, z - u * q + v * c];
    s.box(white, ...at(-3, 0), TOP - 2.7, TOP - 0.2, 3, 8.8, 0.155);
    s.box(white, ...at(5.2, 0.4), TOP - 2.7, TOP - 0.5, 2, 6.4, 0.155);
    s.box(white, ...at(2, 3.6), TOP - 2.7, TOP - 0.5, 7, 1.8, 0.155);
    unit(s, white, slat, ...at(2, -1.6), TOP - 2.7, 3, 2.4, 1.9, 0.155);
    s.band(slat, WELLS[i], TOP, TOP + 0.5, -0.12, 0.12);
  }
  s.box(s.pattern('seam', 0xb9bab5, 0.5, 0.3), 332.6, 301.2, TOP, TOP + 2.4, 4, 6.2, 0.155);
  // Slotted sun shade over the north front.
  const top = edgesOf(outline).filter((e) => e.normal[1] < -0.9 && e.a[1] < 292);
  for (const e of top) {
    s.onEdge(slat, e, 0.3, e.length, TOP - 0.3, TOP - 0.14, 0, 1.9);
    for (let u = 1; u + 4 < e.length; u += 6) for (const out of [0.5, 1.15]) s.onEdge(dark, e, u, u + 4, TOP - 0.14, TOP - 0.12, out, 0.32);
    for (let u = 0.6; u < e.length; u += 3) s.beam(steel, point(e, u, TOP - 1.6, 0.1), point(e, u, TOP - 0.3, 1.7), 0.08);
  }
  groundFloor(top);
  eastStair();
  // Doors and lettering on the block, court planting.
  for (const u of [8, 24, 32]) { s.onEdge(door, south, u, u + 1.8, groundAsl(350, 343) - 0.1, groundAsl(350, 343) + 2.3, 0, 0.06); }
  const sign = west.length - 4.8;
  s.text('Pepper Canyon Hall', west.a[0] + west.dir[0] * sign + west.normal[0] * 0.05, L1 + 3.5, west.a[1] + west.dir[1] * sign + west.normal[1] * 0.05, west.yaw, 0.85, '#f1eee4', '600 100px Georgia, serif');
  return s.finish();

  /** Doors, windows and planting at the foot of the north and east walls. */
  function groundFloor(northern: FacadeEdge[]) {
    const eastern = edgesOf(street).filter((e) => e.normal[0] > 0.9 && e.length > 14);
    for (const e of [...northern, ...eastern]) {
      const g = (u: number) => { const [x, , z] = point(e, u, 0, 0.9); return groundAsl(x, z); };
      const glazed = (u: number, w: number) => {
        s.onEdge(slat, e, u - w / 2, u + w / 2, L1 + 1, L1 + 3, 0, 0.06); s.onEdge(dark, e, u - w / 2 + 0.07, u + w / 2 - 0.07, L1 + 1.07, L1 + 2.93, 0.03, 0.05);
        for (let x = u - w / 2 + 1.1; x < u + w / 2 - 0.3; x += 1.1) s.onEdge(slat, e, x - 0.03, x + 0.03, L1 + 1, L1 + 3, 0.06, 0.05);
      };
      // The outside stair takes the south half of the long east wall.
      const long = e.length > 30 && e.normal[0] > 0.9, from = long && e.a[1] > e.b[1] ? e.length - 20.5 : 0, room = long ? 20.5 : e.length, way = from + 11.6;
      for (let u = from + 3; u < from + room - 2; u += long ? 5.8 : 5.6) if (!long || Math.abs(u - way) > 2.9) glazed(u, 3.3);
      if (long) { doors(s, slat, dark, e, way, g(way), 2, 2.4); s.onEdge(slat, e, way - 1.4, way + 1.4, g(way) + 2.7, g(way) + 2.82, 0, 1.3); }
      const beds = long ? [[from + 0.6, way - 1.8], [way + 1.8, from + room - 0.8]] : [[0.6, e.length - 0.6]];
      for (const [u0, u1] of beds) clumps(s, shrubs, u1 - u0, 0.9, (u, v) => { const [x, , z] = point(e, (u0 + u1) / 2 + u, 0, 1.1 + v); return [x, groundAsl(x, z), z]; }, 0.7);
    }
  }

  /** Outside stair on the east wall: two flights a storey between the ground and level four, screened in fritted glass. */
  function eastStair() {
    const e = edgesOf(outline).find((q) => q.normal[0] > 0.9 && q.length > 30)!, flip = e.a[1] < e.b[1];
    const at = (u: number, out: number, y: number) => point(e, flip ? u : e.length - u, y, out), span = (mat: typeof steel, u0: number, u1: number, y0: number, y1: number, out: number, deep: number) =>
      s.onEdge(mat, e, flip ? u0 : e.length - u1, flip ? u1 : e.length - u0, y0, y1, out, deep);
    const flat = (u0: number, u1: number, y: number) => {
      span(concrete, u0, u1, y - 0.2, y, 0.05, 3.45);
      const [x, , z] = at((u0 + u1) / 2, 1.8, 0); s.collide(x, z, y - 0.2, y, u1 - u0, 3.5, e.yaw, true, 'sio_deck');
    };
    const [NORTH, SOUTH] = [23, 34], [a, b] = [25.2, 31.4];
    for (const [i, base] of [L1, L2, L3].entries()) {
      const next = [L2, L3, L4][i], half = (base + next) / 2, start = i ? base : groundAsl(...flatten(at(b, 2.7, 0))) + 0.02;
      openStair(s, concrete, steel, at(b, 2.7, start), at(a, 2.7, half), 1.5, 0.17);
      openStair(s, concrete, steel, at(a, 0.95, half), at(b, 0.95, next), 1.5, 0.17);
      flat(NORTH, a, half); flat(b, SOUTH, next);
      s.rail([at(b, 3.48, start), at(a, 3.48, half), at(NORTH + 0.08, 3.48, half), at(NORTH + 0.08, 0.15, half)], steel, { rails: 4 });
      s.rail([at(a, 1.8, half), at(b, 1.8, next)], steel, { rails: 4 });
      s.rail([at(b, 3.48, next), at(SOUTH - 0.08, 3.48, next), at(SOUTH - 0.08, 0.15, next)], steel, { rails: 4 });
      if (i === 2) s.rail([at(b, 1.8, next), at(b, 3.48, next)], steel, { rails: 4 });
      const u = flip ? 32.7 : e.length - 32.7;
      s.onEdge(concrete, e, u - 1.25, u + 1.25, next, next + 2.7, 0, 0.32);
      leaf(s, door, steel, e, u, next, 1.1, 2.15, 0.32);
      span(frit, a, b, next - 0.9, next + 0.9, 3.62, 0.05);
    }
    for (const u of [NORTH + 0.15, a, b, SOUTH - 0.15]) { const [x, , z] = at(u, 3.55, 0); s.box(steel, x, z, groundAsl(x, z) - 0.5, L4 + 1.1, 0.16, 0.16, e.yaw, true); }
    span(slat, NORTH, SOUTH, L4 + 3, L4 + 3.15, 0, 3.8);
    for (const u of [NORTH + 0.15, SOUTH - 0.15]) { const [x, , z] = at(u, 3.55, 0); s.box(steel, x, z, L4 + 1.1, L4 + 3, 0.16, 0.16, e.yaw); }
  }

  /** The court: paving at lane level, a broad stair to level two, concrete galleries above, trees, lamps and benches. */
  function courtyard() {
    const ux: PlanPoint = [0.988, -0.157], vz: PlanPoint = [0.155, 0.988], P = (u: number, v: number, y = 0): Vec3 => [333.9 + ux[0] * u + vz[0] * v, y, 310.1 + ux[1] * u + vz[1] * v];
    const lens = coolGlass(m, 0xe8dcc0, 0xffd9a0), warm = m.plain(0x6b4a35, 0.8), yellow = m.plain(0xd9b02c, 0.6), low = groundAsl(338.5, 321.5) + 0.05;
    const topOf = P(3.2, 3.6, L2), base = P(3.2, 12, low);
    s.stairs(concrete, base, topOf, 5, 0.16);
    for (const u of [0.75, 3.2, 5.65]) s.rail([P(u, 12, low), P(u, 3.6, L2)], steel, { rails: 1, collide: u !== 3.2 });
    const [lx, , lz] = P(3.2, 1.8); s.box(concrete, lx, lz, L2 - 0.35, L2, 5.4, 3.7, 0.156, true, true);
    s.rail([P(0.6, 3.5, L2), P(0.6, 0.2, L2)], steel, { rails: 4 }); s.rail([P(5.8, 3.6, L2), P(5.8, 1.75, L2)], steel, { rails: 4 });
    for (const e of edgesOf([...court].reverse())) {
      const inner = e.normal[0] > 0.9; // the wing over the passage
      for (const y of [L3, L4]) {
        s.onEdge(concrete, e, 0, e.length, y - 0.35, y, 0, 1.5);
        s.onEdge(concrete, e, 1.4, e.length - 1.4, y - 0.45, y + 0.95, 1.4, 0.13);
        s.onEdge(concrete, e, 0, e.length, y, y + 0.9, 0, 0.08);
        s.onEdge(concrete, e, 0, e.length, y + 2.5, (y === L3 ? L4 : TOP) - 0.35, 0, 0.1);
        mullions(s, e, slat, y + 0.9, y + 2.5, 2.4);
        for (let u = 3; u < e.length - 1; u += 4.4) { s.onEdge(warm, e, u - 0.5, u + 0.5, y, y + 2.15, 0.08, 0.05); s.onEdge(lens, e, u + 0.9, u + 1.1, y + 2.2, y + 2.4, 0.1, 0.1); }
      }
      s.onEdge(concrete, e, 0, e.length, TOP - 0.9, TOP + 0.15, 0, 0.5);
      if (inner) continue;
      // Level two is a gallery you can walk round, from the head of the stair.
      s.onEdge(concrete, e, 0, e.length, L2 - 0.3, L2, 0, 1.7);
      const [x, , z] = point(e, e.length / 2, 0, 0.85); s.collide(x, z, L2 - 0.3, L2, e.length, 1.7, e.yaw, true, 'sio_deck');
      mullions(s, e, slat, L2, L3, 2.2);
      for (let u = 3; u < e.length - 1; u += 5) { leaf(s, warm, steel, e, u, L2, 1.05, 2.15, 0.02); s.onEdge(lens, e, u + 0.8, u + 1, L2 + 2.2, L2 + 2.4, 0.1, 0.1); }
      // Doors at lane level.
      for (const u of [e.length * 0.3, e.length * 0.68]) { const [gx, , gz] = point(e, u, 0, 0.6); doors(s, slat, dark, e, u, groundAsl(gx, gz) + 0.05, 2, 2.4); s.onEdge(slat, e, u - 1.3, u + 1.3, L1 + 3.05, L1 + 3.15, 0, 0.7); }
    }
    s.rail([P(5.8, 1.7, L2), P(15.5, 1.7, L2), P(15.5, 18.3, L2), P(0.4, 18.3, L2)], steel, { rails: 5 });
    s.rail([P(0.3, 18.3, L2), P(0.3, 19.9, L2)], steel, { rails: 4 });
    const [yx, , yz] = P(3.2, 0.04); s.box(yellow, yx, yz, L2, L2 + 2.7, 2.6, 0.12, 0.156);
    s.onEdge(dark, edgesOf([...court].reverse()).find((e) => e.normal[1] > 0.9)!, 0.1, 0.2, L2, L2 + 0.1, 0, 0.1);
    for (const u of [2.65, 3.75]) { const [x, , z] = P(u, 0.12); s.box(dark, x, z, L2 + 0.05, L2 + 2.15, 0.95, 0.06, 0.156); }
    // Trees, lamps and seats on the court floor.
    for (const [u, v, h] of [[9.2, 6.4, 6.4], [12.4, 9.6, 7], [9.4, 13, 6]] as const) { const [x, , z] = P(u, v); s.box(m.plain(0x4c3d30, 1), x, z, foot, groundAsl(x, z) + 0.08, 1.5, 1.5, 0.156); courtTree(s, m.plain(0x6a5a49, 1), shrubs, x, z, h, 1.9); }
    for (const [u, v] of [[7.4, 9.6], [12.6, 13.6]] as const) { const [x, , z] = P(u, v), y = groundAsl(x, z); s.column(steel, x, z, y, y + 3.3, 0.12, true); s.column(lens, x, z, y + 3.3, y + 3.75, 0.3); s.column(steel, x, z, y + 3.75, y + 3.85, 0.42); }
    for (const [u, v, turn] of [[10.6, 4, 0.156], [13.6, 7, 1.72], [11, 15.4, 0.156]] as const) { const [x, , z] = P(u, v); bench(s, warm, concrete, x, z, turn); }
    const [px, , pz] = P(13.6, 3.4); planter(s, concrete, m.plain(0x4c3d30, 1), shrubs, px, pz, 2.2, 1.2, 0.156);
  }
};
const flatten = ([x, , z]: Vec3): [number, number] => [x, z];

/** Flush panels three metres wide with metal joints. */
function panels(s: Site, e: FacadeEdge, face: Parameters<Site['onEdge']>[0], joint: Parameters<Site['onEdge']>[0], y0: number, y1: number, u0: number, u1: number) {
  s.onEdge(face, e, u0 <= 0 ? -0.3 : u0, u1 >= e.length ? e.length + 0.3 : u1, y0, y1, 0, 0.3);
  if (y1 - y0 < 0.6) return;
  for (let u = u0 + 3; u < u1 - 0.3; u += 3) s.onEdge(joint, e, u - 0.02, u + 0.02, y0, y1, 0.29, 0.03);
}

function mullions(s: Site, e: FacadeEdge, mat: Parameters<Site['onEdge']>[0], y0: number, y1: number, pitch: number) {
  const n = Math.max(1, Math.round(e.length / pitch));
  for (let i = 0; i <= n; i++) s.onEdge(mat, e, e.length * i / n - 0.04, e.length * i / n + 0.04, y0, y1, 0, 0.12);
}
