import type { FacadeBuilder, FacadeEdge, PlanPoint } from '../facadeKit';
import { pane } from '../north/kit';
import { Site, type Opening, type Vec3 } from '../sio/kit';
import { ground, rooftopUnit, up, volume } from './labKit';

/*
 * Science and Engineering Research Facility. Plan from the university's first and second floor drawings, levels from
 * the 2014 lidar, awnings, roof frames and plant from the aerial. No close photograph was found, so wall colour,
 * window proportions and door details are inferred.
 */
const O: PlanPoint = [208, 165.1], U: PlanPoint = [0.9867, -0.1627], V: PlanPoint = [0.1627, 0.9867], YAW = Math.atan2(0.1627, 0.9867);
const FLOORS = [-3.9, 0.75, 5.45, 10.15], ROOF = 14.9, DECK = 10.2;
/** Plan point from building axes: u along the long side, v toward the road. */
const at = (u: number, v: number): PlanPoint => [O[0] + U[0] * u + V[0] * v, O[1] + U[1] * u + V[1] * v];
const quad = (u0: number, v0: number, u1: number, v1: number): PlanPoint[] => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
const uv = ([x, z]: PlanPoint): PlanPoint => [(x - O[0]) * U[0] + (z - O[1]) * U[1], (x - O[0]) * V[0] + (z - O[1]) * V[1]];
const facing = (e: FacadeEdge) => { const n = e.normal[0] * U[0] + e.normal[1] * U[1], k = e.normal[0] * V[0] + e.normal[1] * V[1]; return Math.abs(n) > Math.abs(k) ? (n > 0 ? 'e' : 'w') : k > 0 ? 's' : 'n'; };

export const serf: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s;
  const wall = s.tone(0xd8d2c3), base = s.tone(0xaea797), trim = s.tone(0xc2bbaa), white = m.plain(0xe9eae6, 0.65), steel = m.plain(0x8f989c, 0.5, 0.4), dark = m.plain(0x2b3033, 0.7);
  const glass = pane(s, 0x465c69, 0x8f8770), frame = m.plain(0x59636a, 0.5, 0.3), metal = m.plain(0xbfc4c4, 0.45, 0.4), roof = s.tone(0xbdb9ad, 0.96), floor = s.tone(0xaca799);
  const look = { wall, roof, coping: trim }, blueRoof = s.pattern('seam', 0x7f93a1, 0.55, 0.3), whiteRoof = s.pattern('seam', 0xe4e6e3, 0.6, 0.15);
  const spaced = (e: FacadeEdge, count: number, width: number, y0: number, y1: number, cols = 2, end = 0): Opening[] => Array.from({ length: count }, (_, i) => {
    const c = end + (e.length - 2 * end) * (i + 0.5) / count; return { u0: c - width / 2, u1: c + width / 2, y0: up(y0), y1: up(y1), frame, cols };
  });
  const uAt = (e: FacadeEdge, u: number) => { const a = uv(e.a)[0], b = uv(e.b)[0]; return (u - a) / (b - a) * e.length; };
  const opening = (e: FacadeEdge, a: number, b: number, y0: number, y1: number, rest: Partial<Opening>): Opening => { const p = uAt(e, a), q = uAt(e, b); return { u0: Math.min(p, q), u1: Math.max(p, q), y0: up(y0), y1: up(y1), ...rest }; };

  // --- Main block: ground floor set back behind a colonnade, three storeys over it ---------------------------------
  const lab = quad(3.8, -3.5, 65.1, 22.6);
  s.walls(lab, up(ROOF) - 0.25, wall, (e) => {
    const way = facing(e);
    if (way === 's') return [...Array.from({ length: 12 }, (_, i) => 14.6 + i * 3.9).filter((u) => u < 57).map((u) => opening(e, u, u + 2.6, -2.7, -0.4, { frame, cols: 3 })),
      opening(e, 8.5, 10.7, ground(...at(9.6, 23.6)), ground(...at(9.6, 23.6)) + 2.4, { frame, cols: 2, door: true }), opening(e, 58.9, 61.1, ground(...at(60, 23.6)), ground(...at(60, 23.6)) + 2.4, { frame, cols: 2, door: true }),
      ...Array.from({ length: 14 }, (_, i) => opening(e, 13.6 + i * 3.4, 15.8 + i * 3.4, 10.4, 12.7, { frame, cols: 2 }))];
    if (way === 'e') return [...spaced(e, 5, 3, -2.9, -0.4, 3, 1), ...spaced(e, 6, 2.2, 10.4, 12.7, 2, 1)];
    if (way === 'w') return spaced(e, 4, 3, -2.4, -0.4, 3, 1);
    return [...Array.from({ length: 14 }, (_, i) => opening(e, 6 + i * 4.15, 8.6 + i * 4.15, 11.3, 12.9, { frame, cols: 2 }))];
  }, { glass });
  s.flatRoof(lab, up(ROOF), roof, wall, 0.45, trim);
  // Offices: one cell wide on the west, south and east, carried on columns.
  const upper = (ring: PlanPoint[], y1: number, holes: (e: FacadeEdge) => Opening[]) => {
    s.walls(ring, up(y1) - 0.25, wall, holes, { y0: up(FLOORS[1] - 0.35), glass }); s.prism(trim, ring, up(FLOORS[1] - 0.42), up(FLOORS[1] - 0.35));
    s.flatRoof(ring, up(y1), y1 > 14 ? roof : s.pattern('paving', 0xb8b3a6), wall, y1 > 14 ? 0.45 : 0.9, trim);
  };
  upper(quad(0, 0, 4, 19.3), ROOF, (e) => facing(e) === 'w' ? [1, 2, 3].flatMap((i) => spaced(e, 6, 2, FLOORS[i] + 0.9, FLOORS[i] + 2.9)) : []);
  upper(quad(12.8, 22.6, 60.7, 26.6), DECK, (e) => facing(e) === 's' ? [1, 2].flatMap((i) => spaced(e, 14, 2.2, FLOORS[i] + 0.9, FLOORS[i] + 2.9)) : []);
  const eastRing = [at(65.1, 0), at(71.7, 0), at(70.7, 7), at(69.9, 13), at(69.1, 19), at(66.2, 23.8), at(60.7, 26.6), at(60.7, 22.6), at(65.1, 22.6)];
  upper(eastRing, DECK, (e) => { const [a, b] = [uv(e.a), uv(e.b)]; return Math.min(a[0], b[0]) > 60.8 || (Math.max(a[1], b[1]) > 23 && Math.abs(a[0] - b[0]) > 3) ? e.length > 4.7 && Math.max(a[1], b[1]) < 27 && Math.min(a[1], b[1]) !== 0 || Math.min(a[0], b[0]) > 69 && Math.abs(a[1] - b[1]) > 3 ? [1, 2].flatMap((i) => spaced(e, Math.max(1, Math.round(e.length / 3.2)), 2, FLOORS[i] + 0.9, FLOORS[i] + 2.9)) : [] : []; });
  for (const y of [FLOORS[2], FLOORS[3]]) for (const [u0, v0, u1, v1] of [[0, 0, 4, 19.3], [12.8, 22.6, 60.7, 26.6]] as const) if (y < 10 || u0 === 0) s.band(trim, quad(u0, v0, u1, v1), up(y - 0.2), up(y + 0.12), 0, 0.03);
  // Colonnade.
  const post = (u: number, v: number) => { const [x, z] = at(u, v), y = ground(x, z); s.column(base, x, z, up(y - 0.4), up(FLOORS[1] - 0.35), 0.6, true); };
  for (const v of [0.4, 6.6, 12.7, 18.9]) post(0.4, v);
  for (let i = 0; i < 8; i++) post(13.1 + i * 6.8, 26.2);
  for (const [u, v] of [[71.2, 0.4], [70.3, 6.6], [69.5, 12.7], [68.7, 18.9]] as const) post(u, v);
  // White awnings over the upper office windows, on thin struts.
  const awning = (u: number, v: number, turn: number, y: number) => {
    const [x, z] = at(u, v), c = Math.cos(YAW + turn), k = Math.sin(YAW + turn), p = (a: number, out: number, h: number): Vec3 => [x + a * c + out * k, up(h), z - a * k + out * c];
    s.slab(white, [p(-1.2, 0, y + 0.25), p(1.2, 0, y + 0.25), p(1.2, 1.4, y), p(-1.2, 1.4, y)], 0.07);
    for (const a of [-1, 1]) s.beam(steel, p(a, 0.02, y - 0.75), p(a, 1.3, y - 0.02), 0.05);
  };
  for (let i = 0; i < 14; i++) awning(12.8 + 47.9 * (i + 0.5) / 14, 26.6, 0, FLOORS[2] + 3);
  for (const [u, v] of [[71.45, 1.8], [70.95, 5.1], [70.45, 8.6], [70.05, 11.4], [69.65, 14.6], [69.25, 17.6]] as const) awning(u, v, Math.PI / 2 - 0.13, FLOORS[2] + 3);
  awning(67.6, 21.4, 1.02, FLOORS[2] + 3); awning(64.9, 24.5, 0.5, FLOORS[2] + 3); awning(62.2, 25.85, 0.42, FLOORS[2] + 3);
  // Slatted frame shading the fourth-floor terraces.
  const member = (a: PlanPoint, b: PlanPoint, y: number, w: number, h: number) => s.beam(steel, [...lift(a, y)], [...lift(b, y)], w, h);
  const lift = ([u, v]: PlanPoint, y: number): Vec3 => { const [x, z] = at(u, v); return [x, up(y), z]; };
  for (const v of [22.9, 24.4, 26.3]) member([12.8, v], [62, v], 13.4, 0.1, 0.2);
  for (let i = 0; i <= 14; i++) { const u = 12.8 + 3.42 * i; member([u, 22.6], [u, 26.6], 13.5, 0.08, 0.16); s.beam(steel, lift([u, 26.3], DECK), lift([u, 26.3], 13.4), 0.1); }
  for (const v of [23.3, 23.7, 24.1, 24.8, 25.2, 25.6]) member([12.8, v], [62, v], 13.62, 0.05, 0.1);
  for (const [u0, u1] of [[65.3, 71.2], [65.3, 70.3], [65.3, 69.5], [65.3, 68.7]] as const) { const v = [1, 7, 13, 19][Math.round((71.2 - u1) / 0.85)] ?? 1; member([u0, v], [u1, v], 13.3, 0.1, 0.18); s.beam(steel, lift([u1 - 0.3, v], DECK), lift([u1 - 0.3, v], 13.3), 0.1); }
  for (const u of [66, 66.8, 67.6]) member([u, 0.6], [u, 19.4], 13.45, 0.06, 0.12);

  // --- North wings, the lower link and the glass corners ------------------------------------------------------------
  const wingHoles = (e: FacadeEdge): Opening[] => e.length < 6 ? [] : FLOORS.slice(0, 3).flatMap((f) => spaced(e, Math.max(2, Math.round(e.length / 4.4)), 2.4, f + 1.1, f + 2.9, 3, 0.8));
  volume(s, look, [[206.8, 134.9], [217.5, 133.2], [219.6, 144.5], [221.8, 158.7], [214.6, 159.8], [213.4, 153.4], [209.8, 154]], 10, 0.4, wingHoles, { core: true, glass });
  volume(s, look, [[252, 126.4], [267, 125.7], [270, 144.4], [260.4, 146], [261.2, 152.5], [256.5, 153.2], [253.9, 138.8]], 10, 0.4, wingHoles, { core: true, glass });
  volume(s, look, [[219.6, 144.6], [253.9, 138.8], [256.5, 153.2], [256.4, 157.9], [222.6, 163.4], [221.8, 158.7]], 9.8, 0.4, (e) => e.length < 20 || e.normal[1] > 0 ? [] : FLOORS.slice(0, 3).flatMap((f, i) => spaced(e, 9, i ? 2.4 : 2, i ? f + 1.1 : f + 0.1, f + 2.9, i ? 3 : 2, 0.8)), { core: true, glass });
  for (const u of [6, 62]) {
    const ring = [at(u - 2.4, -8), at(u, -11.6), at(u + 2.4, -8), at(u + 2.4, -3.5), at(u - 2.4, -3.5)];
    s.walls(ring, up(DECK) - 0.2, trim, (e) => e.length > 5 ? [] : FLOORS.slice(0, 3).map((f, i): Opening => ({ u0: 0.12, u1: e.length - 0.12, y0: up(f + (i ? 0.15 : 0.3)), y1: up(f + 4.4), frame, cols: 3, rows: 3 })), { glass });
    s.flatRoof(ring, up(DECK), roof, trim, 0.3);
  }

  // --- South-west stair tower: open flights behind a sharp prow -------------------------------------------------------
  const foot = ground(...at(1, 27.4)), step = [foot + 0.02, FLOORS[1], FLOORS[2], FLOORS[3]];
  for (let i = 0; i < 3; i++) {
    const y0 = step[i], y1 = step[i + 1], half = (y0 + y1) / 2, bury = i ? 0.22 : 0.6, line = (u: number, v: number, y: number): Vec3 => lift([u, v], y);
    s.stairs(floor, line(0.95, 25.4, y0), line(0.95, 20.9, half), 1.5, 0.17, bury); s.stairs(floor, line(2.65, 20.9, half), line(2.65, 25.4, y1), 1.5, 0.17, bury);
    const [mx, mz] = at(1.8, 20.2), [lx, lz] = at(1.8, 26.4);
    s.box(floor, mx, mz, up(half - 0.25), up(half), 3.5, 1.45, YAW, true, true); s.box(floor, lx, lz, up(y1 - 0.25), up(y1), 3.5, 2.1, YAW, true, true);
    s.rail([line(1.8, 25.4, y0), line(1.8, 20.9, half)], steel, { height: 1, rails: 4 }); s.rail([line(1.72, 20.9, half), line(1.72, 25.4, y1)], steel, { height: 1, rails: 4 });
    s.rail([line(0.12, 19.6, half), line(3.5, 19.6, half)], steel, { height: 1, rails: 4 });
    s.rail([line(0.12, 25.4, y1), line(0.12, 27.4, y1), line(3.55, 27.4, y1)], steel, { height: 1, rails: 4 });
    // The top flight of each lane needs no opening guard on its open west side but the wall below.
    s.rail([line(0.12, 25.4, y0), line(0.12, 20.9, half), line(0.12, 19.6, half)], steel, { height: 1, rails: 4 });
  }
  for (const [u, v] of [[0.1, 19.5], [3.6, 27.5], [0.1, 27.5]] as const) { const [x, z] = at(u, v); s.box(wall, x, z, up(foot - 0.6), up(DECK + 1.05), 0.35, 0.35, YAW, true); }
  const [px, pz] = at(3.65, 23.5); s.box(wall, px, pz, up(foot - 0.6), up(DECK + 1.05), 0.2, 3.4, YAW, true);
  s.slab(white, [lift([-0.2, 19.2], 13.3), lift([-0.2, 28.4], 13.3), lift([3.9, 27.6], 13.3), lift([3.9, 19.2], 13.3)], 0.14);
  for (const [u, v] of [[0.1, 19.5], [3.6, 27.3], [0.1, 27.5]] as const) s.beam(steel, lift([u, v], DECK + 1), lift([u, v], 13.2), 0.12);

  // --- Roof: two long raking metal roofs over an open plant deck ---------------------------------------------------------
  const long = (material: typeof white, v0: number, v1: number, y0: number, y1: number) => s.slab(material, [lift([3, v0], y0), lift([3, v1], y1), lift([62.5, v1], y1), lift([62.5, v0], y0)], 0.14);
  long(blueRoof, 3, 7, 17.4, 18.4); long(whiteRoof, 12, 17, 18.4, 17.4);
  for (let i = 0; i <= 9; i++) {
    const u = 3.4 + i * 6.5;
    for (const [v, y] of [[3.2, 17.3], [6.8, 18.2], [12.2, 18.2], [16.8, 17.3]] as const) s.beam(steel, lift([u, v], ROOF - 0.05), lift([u, v], y), 0.14);
    member([u, -2.8], [u, 21.8], 16.9, 0.12, 0.2);
    for (const v of [-2.8, 21.8]) s.beam(steel, lift([u, v], ROOF), lift([u, v], 16.9), 0.12);
  }
  for (const v of [-2.8, 0, 21.8]) member([3.4, v], [61.9, v], 16.9, 0.12, 0.2);
  for (const [u0, u1] of [[22.9, 29.4], [35.9, 42.4]] as const) { member([u0, 7], [u1, 12], 16.9, 0.08, 0.08); member([u0, 12], [u1, 7], 16.9, 0.08, 0.08); }
  for (const [u, v, w, d, h] of [[12, 9.6, 6.4, 3, 2.3], [20, 9.4, 4.6, 3, 2.2], [27, 9.6, 5, 3, 2.2], [46, 9, 3.4, 4.6, 2.4], [54, 9.6, 3, 2.4, 1.8], [34, 9.2, 2, 2, 1.4]] as const) { const [x, z] = at(u, v); rooftopUnit(s, metal, dark, x, z, ROOF, w, d, h, YAW); }
  for (const [a, b, y] of [[[9, 18.6], [21, 18.6], 15.7], [[47.6, 10.4], [58.6, 10.4], 16.2], [[47.6, 8.2], [58.6, 8.2], 16.2], [[52, 19.4], [60, 19.4], 15.6]] as const) s.beam(metal, lift([a[0], a[1]], y), lift([b[0], b[1]], y), 0.7, 0.7, 'cylinder');
  for (const [u, v] of [[60.6, 8], [60.6, 9.3], [61.9, 8], [61.9, 9.3]] as const) { const [x, z] = at(u, v); s.column(metal, x, z, up(ROOF), up(ROOF + 4.6), 0.85); s.column(dark, x, z, up(ROOF + 4.6), up(ROOF + 4.64), 0.7); }
  for (const [x, z] of [[211.4, 141], [213, 151], [262, 133], [264.4, 141.6], [232, 147.6], [240, 155.6], [230, 157.4], [250, 145]] as const) rooftopUnit(s, metal, dark, x, z, x > 251 || x < 219 ? 10 : 9.8, 1, 1, 0.6, YAW);
  const [tx, tz] = at(60, 22.66); s.text('Science & Engineering\nResearch Facility', tx, up(-0.35), tz, YAW, 0.26, '#4a4a48');
  return s.finish();
};
