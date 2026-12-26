import type { FacadeBuilder, FacadeEdge, PlanPoint } from '../facadeKit';
import { boardMarked } from '../muir/kit';
import { bays } from '../revelle/site';
import { flat } from './lowRise';
import { CentralSite, lined, surface, type Vec3 } from './kit';
import { table } from './tables';

const F = 10.95;

/** Original Student Center: timber-sided two-storey blocks around a boardwalk court, plus the slatted south building. */
export const studentCenter: FacadeBuilder = (context) => {
  const s = CentralSite.on(context), c = s.c, m = context.materials;
  const siding = lined(m, 0x8d8071, { angle: Math.PI / 4 }), red = lined(m, 0xb4493a, { angle: Math.PI / 4 });
  const trim = m.plain(0x5a5048, 0.75), timber = m.plain(0x8a4f38, 0.8), deck = surface(0x94765a), galv = m.plain(0xa7aaa8, 0.5, 0.4);
  const style = { wall: siding, fascia: trim, frame: c.frame, fasciaHeight: 0.55, overhang: 0.45, bay: 4.2, fill: 0.68 };
  const two = (floor: number) => [[floor + 0.8, floor + 2.7], [floor + 4.6, floor + 6.4]] as const;

  flat(s, [[-281.2, 412.4], [-266.6, 412.4], [-266.6, 420.8], [-281.1, 420.9]], { ...style, top: 16.8, windows: [[13.6, 15.4]] });
  flat(s, [[-266.6, 412.6], [-237.6, 412.2], [-234.6, 411.5], [-234.8, 422.6], [-239, 423.8], [-266.6, 424]], { ...style, top: 19.6, windows: two(F + 0.9) });
  flat(s, [[-214.5, 414.8], [-203.7, 414.7], [-197.3, 419.8], [-182.5, 419.5], [-182.3, 431.7], [-193.4, 431.8], [-196, 429.3], [-204.5, 429.4], [-211.2, 423.4], [-214.5, 423.4]], { ...style, top: 18.9, windows: two(F) });
  flat(s, [[-236.6, 432.2], [-224.2, 432.1], [-223.8, 472.5], [-235.2, 472.5], [-236.5, 465]], { ...style, top: 18.7, windows: two(F) });
  flat(s, [[-219.7, 432], [-201, 431.8], [-201, 435], [-206.1, 440.8], [-206.1, 459.6], [-219.3, 456]], { ...style, top: 18.7, windows: two(F) });
  for (const [x, z] of [[-230, 440], [-230, 449], [-213, 438], [-212, 450], [-200, 424], [-247, 416], [-256, 417]]) s.unit([x - 1.1, x + 1.1, z - 1, z + 1], x < -240 ? 19.6 : 18.75, 0.9);

  const court = s.face('e', -206.1, 440.8, 459.6);
  s.on(trim, court, 11.9, 15.3, F - 0.5, F + 3, 0, 0.16);
  s.door(court, 13.6, s.ground(-205.4, 446) + 0.05, c.frame, 2, 0.17);

  // Red entrance tower with the Student Center panel, at the east end of the co-op building.
  s.box(red, [-187.4, -182, 419.2, 424.8], s.foot([-187.4, -182, 419.2, 424.8]), 20.8);
  s.box(trim, [-187.6, -181.8, 419, 425], 20.8, 20.95);
  s.solid([-187.4, -182, 419.2, 424.8], F - 1, 20.8);
  for (const e of [s.face('e', -182, 419.2, 424.8), s.face('n', 419.2, -187.4, -182)]) {
    const u = e.length / 2;
    s.on(galv, e, u - 2.1, u + 2.1, 15.7, 19.7, 0.05, 0.1);
    panel(s, e, u, 17.7, 3.9, 3.7, 0.12);
    s.sign('Student', e, u - 0.1, 18.15, 0.72, '#f0ece2', 0.24, '700');
    s.sign('Center', e, u + 0.2, 17.2, 0.72, '#f0ece2', 0.24, '700');
  }

  // Slatted south building over a board-formed base, with the concrete name wall.
  const G = [-214.1, -199.8, 461.2, 478.2] as const;
  flat(s, [[G[0], G[2]], [G[1], G[2]], [G[1], G[3]], [G[0], G[3]]], { wall: c.darkGlass, fascia: galv, frame: c.frame, top: 19.2, fasciaHeight: 0.3, overhang: 1.1 });
  for (const side of ['n', 's', 'e', 'w'] as const) {
    const e = s.faces([G[0], G[1], G[2], G[3]])[side];
    for (const [i, [u0, u1]] of bays(e.length, 4.6).entries()) {
      s.on(galv, e, u0, u0 + 0.14, F - 0.6, 19, 0.75, 0.14);
      const open = side === 'e' ? i === 1 : side === 's' && i === 0;
      for (let y = open ? 14.4 : 12.9; y < (open ? 15.6 : 18.7); y += 0.23) s.on(timber, e, u0, u1, y, y + 0.13, 0.9, 0.05);
      s.on(c.frame, e, u0, u1, 14.35, 14.7, 0, 0.8);
      s.on(siding, e, u0 + 0.2, u1 - 1.8, F - 1.5, 14.3, 0, 0.06);
    }
    s.on(galv, e, e.length - 0.14, e.length, F - 0.6, 19, 0.75, 0.14);
  }
  const wall = s.face('e', -196.6, 464, 477.4);
  s.on(c.concrete, wall, 0, wall.length, s.foot([-197, -196, 464, 478]), F + 1.75, -0.3, 0.3);
  s.sign('Student Center', wall, wall.length * 0.62, F + 1.05, 0.62, '#4b4a47', 0.03, '700');
  s.solid([-196.9, -196.6, 464, 477.4], F - 1.5, F + 1.75);

  // Boardwalk court and the umbrella deck above the west store.
  s.drape(deck, [-224, -219.7, 432, 461]);
  s.drape(deck, [-223.8, -214.2, 461.3, 472]);
  s.drape(deck, [-236, -214.5, 424, 432]);
  const patio: PlanPoint[] = [[-256.4, 424], [-239, 423.9], [-238.9, 439], [-256.4, 438.8]], level = 13.6;
  const low = s.footOf(patio);
  s.mass(siding, patio, low, level - 0.12);
  s.mass(deck, patio, level - 0.12, level);
  s.solid([-256.4, -238.9, 424, 439], low, level, true);
  s.rail(galv, [[-256.2, level, 424.6], [-256.2, level, 438.6], [-239.1, level, 438.6], [-239.1, level, 424.6]], 1.07, 5);
  for (const [x, z] of [[-253.6, 427], [-242.6, 426.2], [-251.4, 435.6], [-247.8, 431.6], [-242.2, 436.2], [-254, 432.4]]) table(s, x, level, z, { color: 0xc0392f });
  return { colliders: s.finish() };
};

/** Perforated Student Center sign: warm and teal fields split by pale sweeping strokes. */
function panel(s: CentralSite, e: FacadeEdge, u: number, y: number, w: number, h: number, out: number) {
  const m = s.materials, tint = [0xb0673a, 0x8a3a33, 0x9a7a3c, 0x456f6c];
  tint.forEach((color, i) => {
    const x = i % 2 ? 0 : -w / 2, z = i < 2 ? 0 : -h / 2;
    s.on(m.plain(color, 0.6), e, u + x, u + x + w / 2, y + z, y + z + h / 2, out, 0.04);
  });
  const at = (a: number, b: number): Vec3 => [e.a[0] + e.dir[0] * (u + a * w) + e.normal[0] * (out + 0.06), y + b * h, e.a[1] + e.dir[1] * (u + a * w) + e.normal[1] * (out + 0.06)];
  for (const line of [[[-0.06, -0.5], [-0.1, 0], [0.02, 0.35], [0.4, 0.48]], [[-0.46, -0.12], [-0.2, 0.3], [0.02, 0.35]], [[-0.1, 0], [0.18, -0.12], [0.34, -0.45]], [[-0.08, 0.05], [0.25, 0], [0.48, -0.16]]]) {
    for (let i = 1; i < line.length; i++) s.beam(s.c.steel, at(line[i - 1][0], line[i - 1][1]), at(line[i][0], line[i][1]), 0.02, 0.1);
  }
}

/** The Pub: single-storey boarded hall with a raised box and copper awnings. */
export const pub: FacadeBuilder = (context) => {
  const s = CentralSite.on(context), c = s.c, m = context.materials;
  const siding = lined(m, 0x857868, { angle: Math.PI / 4 }), trim = m.plain(0x514840, 0.75), copper = m.plain(0xc07a5a, 0.5, 0.35);
  const y = 10.6, ring: PlanPoint[] = [[-186.6, 469.5], [-186.5, 464.8], [-184.5, 462.4], [-184.5, 453.9], [-187.7, 451], [-187.6, 445.5], [-171.4, 445.6], [-164.5, 439], [-161.7, 439], [-161.4, 445], [-155.3, 451], [-155.3, 461.1], [-169.7, 461.2], [-169.7, 472.5], [-174.5, 472.6], [-176.8, 469.7]];
  flat(s, ring, { wall: siding, fascia: trim, frame: c.frame, top: y + 4, fasciaHeight: 0.35, overhang: 0.25, windows: [[y + 1, y + 2.5]], bay: 5.2, fill: 0.42 });
  s.box(siding, [-183, -172, 447.5, 460], y + 3.8, y + 5.2);
  s.box(trim, [-183.2, -171.8, 447.3, 460.2], y + 5.2, y + 5.35);
  s.unit([-168, -163.5, 452, 456], y + 4, 1.3);
  s.unit([-179, -175.4, 463, 466.5], y + 4, 1);
  // Copper-roofed bays along the seating side.
  for (const [side, at, lo, hi] of [['w', -186.6, 446, 450.6], ['s', 461.2, -168.5, -157]] as const) {
    const e = s.face(side, at, lo, hi), out = 1.5;
    const p = (u: number, n: number, h: number): Vec3 => [e.a[0] + e.dir[0] * u + e.normal[0] * n, h, e.a[1] + e.dir[1] * u + e.normal[1] * n];
    s.seamRoof(copper, copper, p(0, out, y + 2.7), p(e.length, out, y + 2.7), p(e.length, 0, y + 4.1), p(0, 0, y + 4.1), 0.5);
    s.on(siding, e, 0, e.length, y - 1, y + 0.9, 0, out - 0.15);
    s.on(c.darkGlass, e, 0.2, e.length - 0.2, y + 0.9, y + 2.65, 0, out - 0.2);
    for (const [u] of [...bays(e.length, 2.3), [e.length - 0.12]]) s.on(trim, e, u, u + 0.12, y + 0.9, y + 2.7, 0, out - 0.12);
  }
  const door = s.face('w', -184.5, 453.9, 462.4), sill = s.ground(-185.4, 458) + 0.05;
  s.on(trim, door, 2.4, 6.2, sill, y + 3.2, 0, 0.1);
  s.door(door, 4.3, sill, c.frame, 2.1, 0.1);
  s.on(c.steel, door, 2.1, 6.5, y + 2.7, y + 3.6, 0.05, 0.1);
  panel(s, door, 4.3, y + 3.15, 4.2, 0.74, 0.12);
  s.sign('The Pub', door, 4.3, y + 3.15, 0.6, '#f2efe6', 0.24, '700');
  return { colliders: s.finish() };
};

/** International Center: ochre plaster and ribbed panels under deep dark-brown trellised eaves. */
export const internationalCenter: FacadeBuilder = (context) => {
  const s = CentralSite.on(context), c = s.c, m = context.materials;
  const plaster = surface(0xc6af7e), ribbed = boardMarked(m, 0xb29d70, { board: 0.24, line: 0.35, tone: 0.04, stain: 0.04 }), brown = m.plain(0x5f5046, 0.8);
  const y = 8.5, ring: PlanPoint[] = [[-100.8, 414.5], [-100.7, 425.3], [-96.9, 429], [-90.9, 429], [-90.9, 442.5], [-98.4, 442.5], [-103.3, 437.7], [-106.6, 437.7], [-110.4, 441.6], [-110.4, 447.6], [-133.5, 447.9], [-133.6, 434.3], [-120.1, 434.1], [-114.2, 428], [-114.4, 414.5]];
  const placed = flat(s, ring, { wall: plaster, fascia: brown, frame: brown, top: y + 7.2, fasciaHeight: 0.6, overhang: 1.1 });
  for (const e of s.edges(placed)) {
    if (e.length < 4.5) continue;
    const pier = 0.9;
    s.on(ribbed, e, pier, e.length - pier, y + 2.7, y + 4.4, 0, 0.1);
    for (const [a, b] of [[y + 0.7, y + 2.7], [y + 4.4, y + 6.2]]) {
      const x = e.a[0] + e.dir[0] * e.length / 2 + e.normal[0], z = e.a[1] + e.dir[1] * e.length / 2 + e.normal[1];
      if (s.ground(x, z) < a - 0.1) s.glazing(e, pier, e.length - pier, a, b, { frame: brown, glass: c.darkGlass, bay: 1.35, rows: 1 });
    }
  }
  // Both inside corners carry an open trellis at the roof line. The grove side has the name over a dark
  // passage; the campus walk crosses to the upper floor on a footbridge.
  const grove = s.edge([-96.9, 429], [-100.7, 425.3]), walk = s.edge([-114.2, 428], [-120.1, 434.1]);
  for (const e of [grove, walk]) {
    const spread = e.length / 2 + 1.6;
    for (let k = 0; k < 7; k++) s.on(brown, e, e.length / 2 - spread - k * 0.28, e.length / 2 + spread + k * 0.28, y + 6.8, y + 7.05, 1.2 + k * 0.42, 0.12);
  }
  const mid = grove.length / 2;
  s.on(c.dark, grove, mid - 1.9, mid + 1.9, y - 0.8, y + 2.7, 0, 0.14);
  s.door(grove, mid, y + 0.03, brown, 2, 0.14);
  s.on(brown, grove, mid - 2.5, mid + 2.5, y + 2.75, y + 3.5, 0, 0.2);
  s.sign('International Center', grove, mid, y + 3.12, 0.4, '#efe9da', 0.23, '400');
  const upper = 12.05, half = walk.length / 2, out = (u: number, n: number): Vec3 => [walk.a[0] + walk.dir[0] * u + walk.normal[0] * n, upper, walk.a[1] + walk.dir[1] * u + walk.normal[1] * n];
  s.door(walk, half, upper + 0.02, brown, 1.9, 0.12);
  const [bx, , bz] = out(half, 3.6);
  s.turned(c.concrete, bx, bz, 2.2, 7.2, upper - 0.25, upper, Math.atan2(walk.normal[0], walk.normal[1]));
  s.solidTurned(bx, bz, 2.2, 7.2, upper - 0.25, upper, Math.atan2(walk.normal[0], walk.normal[1]), true);
  for (const k of [-1.05, 1.05]) s.rail(brown, [out(half + k, 0.1), out(half + k, 7.1)], 1.07, 4);
  for (const [x, z] of [[-107, 420], [-122, 441], [-97, 435]]) s.unit([x - 1.3, x + 1.3, z - 1, z + 1], y + 7.2, 0.9);
  return { colliders: s.finish() };
};
