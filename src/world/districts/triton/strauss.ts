import type { FacadeBuilder, FacadeEdge, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { Site, offsetRing, type Opening, type Vec3 } from '../sio/kit';
import { along, doors, leaf, openStair, point } from '../central/shell';
import { airHandler, curtain, letters, palette, run, UP, type TritonPalette } from './kit';

/** World heights: the hall floor, the hall roof, the gallery's glazed corner and its roof. */
export const FLOOR = 0.65;
const HALL_TOP = 12.2, CORNER = 3.4, TOP = 18, BACK_TOP = 17;
const y = (h: number) => UP + h;
const NE: PlanPoint = [227.9, 307.4], NW: PlanPoint = [181.6, 315.1], SW: PlanPoint = [184, 330.5], SE: PlanPoint = [230.2, 322.4];
export const HALL_NW: PlanPoint = [184.4, 331], HALL_SW: PlanPoint = [191, 372];
const HALL: PlanPoint[] = [HALL_NW, [212.5, 325.5], [215.1, 340.2], [231.8, 337], [238.2, 365.2], HALL_SW];

/** Open joints between the metal sheets, storey-high and set out from the north-east corner. */
function joints(s: Site, p: TritonPalette, e: FacadeEdge, low: number, high: number, clear: (u: number, h: number) => boolean) {
  const n = Math.round(e.length / 1.55), rows = 5, step = (TOP - CORNER) / rows;
  for (let k = 0; k <= rows + 1; k++) {
    const h = CORNER + step * (k - 1);
    if (h < low || h > high - 0.2) continue;
    let from: number | undefined;
    for (let i = 0; i <= n; i++) {
      const u = e.length * i / n, open = i < n && clear(u + 0.7, h);
      if (open) from ??= u;
      else if (from !== undefined) { s.onEdge(p.joint, e, from, u, y(h - 0.018), y(h + 0.018), 0, 0.035); from = undefined; }
    }
  }
  for (let i = 1; i < n; i++) for (let k = 0; k <= rows; k++) {
    const a = Math.max(low, CORNER + step * (k - 1)), b = Math.min(high, CORNER + step * k), u = e.length * i / n;
    if (b > a && clear(u, (a + b) / 2)) s.onEdge(p.joint, e, u - 0.018, u + 0.018, y(a), y(b), 0, 0.035);
  }
}

export const strauss: FacadeBuilder = (context) => {
  const s = Site.facade(context), p = palette(s.m);
  gallery(s, p);
  hall(s, p);
  return s.finish();
};

function gallery(s: Site, p: TritonPalette) {
  const north = run(NE, NW), east = run(SE, NE), cut = 9.4, inset = 1.5;
  const on = (e: FacadeEdge, u: number, out = 0): PlanPoint => { const [x, , z] = point(e, u, 0, out); return [x, z]; };
  const upper = [NE, NW, SW, SE], lower = [on(north, cut), NW, SW, on(run(SW, SE), 46.2 - cut)];
  const window: Opening = { u0: 22.3, u1: north.length - 0.5, y0: y(-1.7), y1: y(10.4), cols: 15, rows: 5, frame: p.mullion, door: true };
  const isNorth = (e: FacadeEdge) => e.normal[1] < -0.9;
  s.walls(upper, y(TOP), p.silver, (e) => isNorth(e) ? [{ ...window, y0: y(CORNER), rows: 3 }] : [], { y0: y(CORNER), depth: 0.35, glass: p.glassBlue });
  s.walls(lower, y(CORNER), p.silver, (e) => isNorth(e) ? [{ ...window, u0: window.u0 - cut, u1: window.u1 - cut, y1: y(CORNER), rows: 2 }] : [], { depth: 0.35, glass: p.glassBlue });
  s.prism(p.charcoal, offsetRing(orientRing(upper), -0.05), y(CORNER), y(CORNER + 0.12));
  s.prism(p.roofWhite, offsetRing(orientRing(upper), -0.3), y(TOP - 0.8), y(TOP - 0.55));
  s.band(p.silver, upper, y(TOP), y(TOP + 0.06), -0.3, 0.32);
  s.deck(orientRing(upper), y(TOP - 1.2), y(TOP - 0.55), 3);
  joints(s, p, north, -2.6, TOP, (u, h) => !(h < CORNER - 0.01 && u < cut) && !(u > window.u0 - 0.1 && u < window.u1 + 0.1 && h < 10.6));
  joints(s, p, east, CORNER, TOP, () => true);
  joints(s, p, run(NW, SW), -1.4, TOP, () => true);

  // Glazed lobby under the overhanging north-east corner.
  const lobby = orientRing([on(north, cut, -0.1), on(north, inset, -inset), on(run(SE, NE), 0.2, -inset), on(run(SW, SE), 46.2 - cut)]), base = y(-2.35);
  s.prism(p.glassDark, lobby, base, y(CORNER));
  s.collideRing(lobby, base, y(CORNER));
  const glassNorth = run(on(north, inset, -inset), on(north, cut, -inset)), glassEast = run(on(east, 0.2, -inset), on(east, east.length - inset, -inset));
  for (const e of [glassNorth, glassEast]) {
    curtain(s, e, 0, e.length, base, y(CORNER), { glass: p.glassDark, frame: p.dark, pane: 1.9, bars: [y(0.8)] });
    for (let i = 0; i < 4; i++) { const [x, z] = on(e, e.length * (i + 0.5) / 4, 0.8); s.column(p.lamp, x, z, y(CORNER - 0.03), y(CORNER), 0.18); }
  }
  s.prism(p.silver, orientRing([on(north, cut), on(north, cut, -inset), on(north, cut - 0.25, -inset), on(north, cut - 0.25)]), base, y(CORNER));
  // Low plinth with steps on the north side and a rail beside them.
  s.prism(p.grey, orientRing([on(north, 0, 0.6), on(north, cut, 0.6), on(north, cut, -inset), on(north, inset, -inset), on(east, 0.2, -inset), on(east, 0.2, 0.6), on(east, east.length, 0.6)]), y(-3.4), y(-2.02));
  s.deck(orientRing([on(north, -0.6, 0.6), on(north, cut, 0.6), on(north, cut, -inset), on(north, -0.6, -inset)]), y(-2.6), y(-2.02), 0.5);
  s.deck(orientRing([on(east, 0.2, 0.6), on(east, 0.2, -inset), on(east, east.length, -inset), on(east, east.length, 0.6)]), y(-3.2), y(-2.02), 0.5);
  doors(s, p.dark, p.glassDark, glassNorth, along(glassNorth, 222.2, 309.9), y(-2), 2.1, 2.6);
  const rail = (e: FacadeEdge, u: number) => { const [ax, az] = on(e, u, 0.5), [bx, bz] = on(e, u, 1.7); s.rail([[ax, y(-2.02), az], [bx, y(-2.3), bz]] as Vec3[], p.rail, { infill: 'none', height: 0.9, collide: false }); };
  for (const u of [3, 8.6]) rail(north, u);
  s.rail([[...on(east, 0.4, 0.5)], [...on(east, 10.5, 0.5)]].map(([x, z]): Vec3 => [x, y(-2.02), z]), p.rail, { infill: 'rails', rails: 2, height: 1 });

  // Names as on the building.
  letters(s, 'STRAUSS', east, east.length - 5.2, y(7.6), 1.3, '#3c4146', 0.1, '700 100px "Arial Narrow", "Helvetica Neue", Arial, sans-serif');
  letters(s, 'STRAUSS', north, 5.2, y(7.6), 1.3, '#3c4146', 0.1, '700 100px "Arial Narrow", "Helvetica Neue", Arial, sans-serif');
  letters(s, 'THE STRAUSS FAMILY GALLERY', north, 4.6, y(4), 0.32, '#3c4146', 0.08);
  letters(s, '9560', east, east.length - 2.2, y(16.4), 0.85, '#3c4146', 0.08);

  // Dark corrugated block behind.
  const block: PlanPoint[] = [[212.5, 325.5], [215.1, 340.2], [231.8, 337], [229.4, 322.6]], dark = s.pattern('seam', 0x3a4146, 0.6, 0.2);
  s.walls(block, y(BACK_TOP), dark, (e) => e.normal[0] > 0.9 ? [{ u0: 6.4, u1: 7.1, y0: y(9), y1: y(12.5), frame: p.dark }, { u0: 10, u1: 11.2, y0: y(-3.1), y1: y(-0.6), fill: p.charcoal, door: true }] : [], { depth: 0.25, glass: p.glassDark });
  s.prism(p.roofWhite, offsetRing(orientRing(block), -0.25), y(BACK_TOP - 0.7), y(BACK_TOP - 0.45));
  airHandler(s, p, (u, v) => [222.5 + v, 331.5 + u], Math.PI / 2, y(BACK_TOP - 0.45), 5.5, 3);
  s.box(p.unit, 212, 319, y(TOP - 0.55), y(TOP + 0.9), 5, 1.1, 0.17); s.box(p.unit, 209.8, 321.4, y(TOP - 0.55), y(TOP + 0.9), 1.1, 5, 0.17);
}

function hall(s: Site, p: TritonPalette) {
  const ring = orientRing(HALL), west = run(HALL_NW, HALL_SW), U0 = 2.6, U1 = 39.6, bay = (U1 - U0) / 6;
  s.walls(ring, y(HALL_TOP), p.wallTan, (e) => {
    if (e.normal[0] < -0.9 && e.length > 40) return Array.from({ length: 6 }, (_, i) => ({ u0: U0 + bay * i + 0.18, u1: U0 + bay * (i + 1) - 0.18, y0: y(FLOOR), y1: y(9.7), cols: 4, rows: 1, frame: p.dark, door: true }));
    if (e.normal[0] > 0.9 && e.length > 20) return Array.from({ length: 11 }, (_, i) => ({ u0: 1.6 + i * 2.5, u1: 2.7 + i * 2.5, y0: y(i % 3 === 1 ? 6.4 : 2.2), y1: y(i % 3 === 1 ? 7.5 : 3.3), frame: p.dark }));
    return [];
  }, { depth: 0.4, glass: p.glassDark });
  s.prism(p.roofWhite, offsetRing(ring, -0.3), y(HALL_TOP - 0.6), y(HALL_TOP - 0.35));
  s.band(p.cream, ring, y(HALL_TOP), y(HALL_TOP + 0.08), -0.3, 0.34);
  s.deck(ring, y(HALL_TOP - 0.9), y(HALL_TOP - 0.35), 3);
  // Champagne metal on the alley side.
  const alley = edgesOf(ring).find((e) => e.normal[0] > 0.9 && e.length > 20)!;
  for (let u = 1.5; u < alley.length; u += 1.5) s.onEdge(p.joint, alley, u - 0.012, u + 0.012, y(-4), y(HALL_TOP), 0, 0.035);

  // Horizontal shades over the upper two thirds of the glass, doors below them.
  for (let i = 0; i < 6; i++) {
    const a = U0 + bay * i + 0.2, b = U0 + bay * (i + 1) - 0.2;
    for (let h = 4.35; h < 9.7; h += 0.36) s.onEdge(p.bronzeFrame, west, a, b, y(h), y(h + 0.07), 0.05, 0.24);
    for (const t of [0.02, 0.5, 0.98]) { const u = a + (b - a) * t; s.onEdge(p.dark, west, u - 0.03, u + 0.03, y(4.2), y(9.7), 0.02, 0.1); }
    s.onEdge(p.dark, west, a, b, y(3.55), y(3.8), -0.05, 0.14);
    if (i % 2 === 1) doors(s, p.dark, p.glassDark, west, (a + b) / 2, y(FLOOR + 0.02), 2, 2.6, 0.02);
  }

  // Steel stair in the gap between the hall and the gallery, with a door at every landing.
  const x0 = 179.95, z0 = 322.9, dir: PlanPoint = [0.153, 0.988], over: PlanPoint = [0.988, -0.153];
  const at = (u: number, v: number, h: number): Vec3 => [x0 + dir[0] * u + over[0] * v, y(h), z0 + dir[1] * u + over[1] * v], steel = p.rail;
  const yaw = Math.atan2(-dir[1], dir[0]);
  const slab = (u0: number, u1: number, v0: number, v1: number, h: number) => { const [x, , z] = at((u0 + u1) / 2, (v0 + v1) / 2, h); s.box(p.slab, x, z, y(h - 0.18), y(h), u1 - u0, v1 - v0, yaw, true, true); };
  const rise = 2.775;
  for (let k = 0; k < 4; k++) {
    const h = FLOOR + rise * k, down = k % 2 === 0, v = down ? 2.05 : 0.75;
    openStair(s, p.slab, steel, at(down ? 6.6 : 1.4, v, h), at(down ? 1.4 : 6.6, v, h + rise), 1.15);
    for (const side of [-0.62, 0.62]) s.rail([at(down ? 6.6 : 1.4, v + side, h), at(down ? 1.4 : 6.6, v + side, h + rise)], steel, { rails: 3, spacing: 1.4 });
    if (down) { slab(0, 1.4, 0.1, 2.7, h + rise); s.rail([at(1.4, 0.1, h + rise), at(0.05, 0.1, h + rise), at(0.05, 2.7, h + rise)], steel, { rails: 3 }); }
    else { slab(6.6, 7.9, 0.1, 2.7, h + rise); if (k < 3) s.rail([at(6.6, 0.1, h + rise), at(7.9, 0.1, h + rise)], steel, { rails: 3 }); }
  }
  for (const h of [FLOOR + rise, FLOOR + rise * 3]) leaf(s, p.charcoal, p.dark, run([181.7, 315.6], [184, 330.5]), 8.2, y(h), 0.95, 2.1, 0.02);
  s.rail([at(6.6, 0.1, FLOOR + rise * 4), at(7.9, 0.1, FLOOR + rise * 4), at(7.9, 1.2, FLOOR + rise * 4)], steel, { rails: 3 });
  for (const [u, v] of [[0.1, 0.1], [7.8, 0.1], [0.1, 2.65]] as const) { const [x, , z] = at(u, v, 0); s.box(steel, x, z, y(-1.4), y(FLOOR + rise * 4 + 1), 0.16, 0.16, yaw); }

  // Plant between the hall and the parking structure.
  s.prism(p.wallTan, orientRing([[191.4, 372.2], [191.9, 375.2], [233.9, 375.2], [237, 365.6]]), y(-7), y(8.6));
  for (const [x, w] of [[202, 7], [216, 9]] as const) airHandler(s, p, (u, v) => [x + u * 0.99 + v * 0.14, 372.2 - (x - 191) * 0.06 - u * 0.14 + v * 0.99], 0.14, y(8.6), w, 1.8);
}
