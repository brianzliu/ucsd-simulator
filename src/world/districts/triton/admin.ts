import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { Site, offsetRing, turned, type Opening } from '../sio/kit';
import { doors, point } from '../central/shell';
import { airHandler, curtain, letters, palette, run, UP } from './kit';

/** Entrance level of the passage. Heights below are metres above it. */
const GRADE = -1.25;
const y = (h: number) => UP + GRADE + h;
const WEST: PlanPoint[] = [[93.7, 413.2], [96.8, 433.8], [104.5, 432.6], [104.6, 433.5], [112.1, 432.3], [112.2, 433.2], [120.1, 432], [120.2, 432.9], [129.2, 431.5], [129.4, 432.8], [140.2, 431.2], [139.9, 429.5], [145, 428.8], [141.6, 406.6], [126.3, 409], [126.2, 408.3]];
const EAST: PlanPoint[] = [[159.8, 403.9], [163.2, 426], [168.3, 425.3], [168.5, 426.8], [201.5, 421.8], [197.9, 397.7], [173.8, 401.3], [173.8, 401.8]];
const NW: PlanPoint = [112.5, 406.8], NE: PlanPoint = [185.7, 395.8], SE: PlanPoint = [190.1, 426.6], SW: PlanPoint = [117.3, 437.8];
const COURT: PlanPoint[] = [[143, 413.2], [160.6, 410.6], [162.3, 421.2], [144.7, 423.9]];
const YAW = 0.15, WING = 9.2, SOFFIT = 12.6, ROOF = 26.4, TOP = 28, FLOORS = [17.1, 21.7, 26.3];
/** The middle of the south front stands back between these distances from the south-west corner. */
const BAY = [28.6, 46.9] as const;

export const admin: FacadeBuilder = (context) => {
  const s = Site.facade(context), p = palette(s.m);
  const glass = { glass: p.glassBlue, frame: p.mullion };

  // Two dark wings on the ground, with narrow windows set out unevenly and a glazed lobby beside the passage.
  for (const [k, ring] of [WEST, EAST].entries()) {
    const lobby = (nx: number) => k ? nx < -0.9 : nx > 0.9;
    s.walls(ring, y(WING), p.blackPanel, (e) => {
      if (lobby(e.normal[0]) && e.length > 15) return [{ u0: 0.4, u1: e.length - 0.4, y0: y(0), y1: y(8.5), cols: Math.round(e.length / 1.6), rows: 4, frame: p.mullion, door: true }];
      if (e.length < 5) return [];
      const holes: Opening[] = [];
      let u = 0.9, i = e.index * 3 + k;
      while (u < e.length - 1.2) {
        const step = [1.15, 1.9, 1.15, 3.1, 1.5][i % 5];
        for (const [low, sill] of [[0.9, 3], [5.3, 3]] as const) if ((i * 7 + low * 10) % 4 > 0.5) holes.push({ u0: u, u1: u + 0.5, y0: y(low), y1: y(low + sill), frame: p.dark });
        u += step; i++;
      }
      return holes;
    }, { glass: p.glassDark, depth: 0.28 });
    s.prism(k ? p.roof : p.gravel, offsetRing(orientRing(ring), -0.2), y(WING - 0.35), y(WING - 0.15));
    s.band(p.blackRib, ring, y(WING), y(WING + 0.08), -0.3, 0.34);
  }
  // Three rooflights on the west wing.
  for (const v of [-4.5, 0, 4.5]) { s.box(p.white, 105.6 + v * 0.15, 420 + v, y(WING - 0.2), y(WING + 0.25), 3, 1.5, YAW); s.box(p.glassPale, 105.6 + v * 0.15, 420 + v, y(WING + 0.25), y(WING + 0.32), 2.7, 1.2, YAW); }

  // Third floor: glass set back under the long block, open over the passage.
  for (const ring of [[[115.6, 409.6], [141.6, 405.8], [145.2, 430.6], [119.6, 434.6]], [[159.8, 403], [183.3, 399.5], [187, 423.9], [163.3, 427.4]]] as PlanPoint[][]) {
    s.prism(p.glassDark, orientRing(ring), y(WING - 0.2), y(SOFFIT));
    for (const e of edgesOf(orientRing(ring))) curtain(s, e, 0, e.length, y(WING - 0.2), y(SOFFIT), { ...glass, sheet: false, pane: 1.6, bars: [y(WING + 1.1)] });
  }

  // The long block.
  const south = run(SW, SE), north = run(NE, NW), east = run(SE, NE), west = run(NW, SW);
  const back = (u: number): PlanPoint => { const [x, , z] = point(south, u, 0, -2.1); return [x, z]; }, front = (u: number): PlanPoint => { const [x, , z] = point(south, u, 0); return [x, z]; };
  const body = orientRing([NW, NE, SE, front(BAY[1]), back(BAY[1]), back(BAY[0]), front(BAY[0]), SW]);
  s.prism(p.glassBlue, offsetRing(body, -0.12), y(SOFFIT + 0.3), y(ROOF - 0.05), [COURT]);
  s.prism(p.soffit, orientRing([NW, NE, SE, SW]), y(SOFFIT), y(SOFFIT + 0.3));
  s.prism(p.roofWhite, offsetRing(body, -0.2), y(ROOF - 0.05), y(ROOF + 0.1), [COURT]);
  s.deck(orientRing([NW, NE, SE, SW]), y(ROOF - 0.4), y(ROOF + 0.1), 3);
  for (const e of [south, north, east, west]) {
    const spans = e === south ? [[0, BAY[0]], [BAY[1], e.length]] : [[0, e.length]];
    for (const [u0, u1] of spans) {
      curtain(s, e, u0, u1, y(SOFFIT), y(TOP), { ...glass, sheet: false, pane: 1.52, fin: 0.3, width: 0.08, bars: [13.1, 15.2, 17.4, 19.5, 21.9, 24.1].map(y) });
      s.onEdge(p.mullion, e, u0, u1, y(SOFFIT), y(SOFFIT + 0.35), 0, 0.2);
    }
    // Sunshades run the whole length, also in front of the set-back bay: a solid nosing and open blades behind it.
    for (const level of FLOORS) {
      for (const [out, w] of [[0.05, 0.16], [0.35, 0.16], [0.65, 0.16], [0.92, 0.2]] as const) s.onEdge(p.blackRib, e, -0.9, e.length + 0.9, y(level), y(level + 0.1), out, w);
      s.onEdge(p.blackRib, e, 0, e.length, y(level - 0.18), y(level + 0.3), -0.05, 0.12);
    }
    // The glass goes on above the roof as a parapet.
    s.onEdge(p.glassBlue, e, 0, e.length, y(ROOF), y(TOP), -0.12, 0.1);
    s.onEdge(p.blackRib, e, -0.05, e.length + 0.05, y(TOP), y(TOP + 0.08), -0.16, 0.4);
  }
  s.rail([NW, NE, SE, SW, NW].map(([x, z]): [number, number, number] => [x + (150 - x) * 0.012, y(TOP - 0.2), z + (416 - z) * 0.03]), p.rail, { height: 1.2, rails: 1, spacing: 3, collide: false });

  // Set-back bay: darker glass, floor bands and two columns the full height of the front.
  const inner = run(back(BAY[0]), back(BAY[1]));
  curtain(s, inner, 0, inner.length, y(SOFFIT + 0.3), y(ROOF - 0.1), { glass: p.glassDark, frame: p.mullion, pane: 1.5, bars: [15.2, 19.5, 24.1].map(y) });
  for (const h of [17.1, 21.7]) s.onEdge(p.blackRib, inner, 0, inner.length, y(h - 0.35), y(h + 0.25), 0, 0.3);
  for (const u of [32.2, 43.6]) { const [x, , z] = point(south, u, 0, -0.95); s.column(p.cream, x, z, y(-1), y(FLOORS[2] - 0.05), 1.25, true); }
  for (const u of [4.7, 13.7, 22.5, 53.7, 62.7, 71]) { const [x, , z] = point(south, u, 0, -1.3); s.column(p.cream, x, z, y(-1.6), y(SOFFIT), 0.95, true); }
  for (const u of [2.8, 11.4, 34.4, 43.4, 52, 60.6, 69.3]) { const [x, , z] = point(north, u, 0, -1.3); s.column(p.cream, x, z, y(-1.2), y(SOFFIT), 0.95, true); }

  // Meeting-room box on the north side: timber underneath, terrace on top.
  const box = orientRing([[158.5, 395.4], [175.1, 392.8], [176.1, 398], [159.4, 400.6]]);
  s.prism(p.glassBlue, offsetRing(box, -0.12), y(SOFFIT + 0.3), y(17.2));
  s.prism(p.warmWood, box, y(SOFFIT), y(SOFFIT + 0.32));
  s.prism(p.gravel, box, y(17.2), y(17.45));
  s.band(p.blackPanel, box, y(17), y(17.6), -0.05, 0.12);
  for (const e of edgesOf(box)) { curtain(s, e, 0, e.length, y(SOFFIT + 0.3), y(17.2), { ...glass, sheet: false, pane: 1.7, bars: [y(14.9)] }); s.rail([e.a, e.b].map(([x, z]): [number, number, number] => [x, y(17.45), z]), p.rail, { rails: 3, collide: false }); }

  // Court over the passage, with strings of lights across it.
  s.prism(p.slab, orientRing(COURT), y(SOFFIT + 0.25), y(SOFFIT + 0.45));
  for (const e of edgesOf(orientRing(COURT))) {
    for (const h of [17.1, 21.7]) s.onEdge(p.blackPanel, e, 0, e.length, y(h - 0.3), y(h + 0.3), -0.1, 0.12);
    s.onEdge(p.white, e, 0, e.length, y(ROOF), y(ROOF + 0.45), -0.2, 0.25);
  }
  for (let i = 0; i < 5; i++) {
    const t = (i + 0.5) / 5, a: PlanPoint = [143 + 1.7 * t, 413.2 + 10.7 * t], b: PlanPoint = [160.6 + 1.7 * t, 410.6 + 10.6 * t];
    s.beam(p.dark, [a[0], y(22), a[1]], [b[0], y(22), b[1]], 0.02);
    for (let j = 1; j < 12; j++) s.box(p.lamp, a[0] + (b[0] - a[0]) * j / 12, a[1] + (b[1] - a[1]) * j / 12, y(21.8), y(21.98), 0.12, 0.12);
  }

  // Roof yards behind louvred screens.
  for (const [cx, cz, w, d] of [[130, 419.8, 17.5, 24], [175.8, 411.8, 20.5, 23.5]] as const) {
    const ring = turned(cx, cz, w, d, YAW), c = Math.cos(YAW), k = Math.sin(YAW);
    for (const e of edgesOf(ring)) {
      s.onEdge(p.roofSheet, e, 0, e.length, y(ROOF + 0.4), y(ROOF + 3.2), -0.04, 0.08);
      for (let u = 0; u <= e.length + 0.1; u += e.length / Math.round(e.length / 2.2)) s.onEdge(p.rib, e, u - 0.05, u + 0.05, y(ROOF), y(ROOF + 3.25), -0.16, 0.12);
      for (const h of [0.4, 1.8, 3.2]) s.onEdge(p.rib, e, 0, e.length, y(ROOF + h - 0.05), y(ROOF + h + 0.05), -0.06, 0.12);
    }
    const at = (ox: number, oz: number) => (u: number, v: number): PlanPoint => { const a = ox + v, b = oz + u; return [cx + a * c + b * k, cz - a * k + b * c]; };
    airHandler(s, p, at(-3.6, -1), YAW + Math.PI / 2, y(ROOF + 0.1), 11, 3.4);
    const [ex, ez] = at(4.6, 0)(0, 0);
    s.box(p.white, ex, ez, y(ROOF), y(ROOF + 3.4), 3.6, 9, YAW);
  }
  // Davit arms for the window-washing rig.
  for (const u of [20, 52]) { const [x, , z] = point(south, u, 0, -1.2); s.box(p.unit, x, z, y(ROOF), y(TOP + 1.9), 0.14, 0.14); s.beam(p.unit, [x - 1.4, y(TOP + 1.9), z + 0.2], [x + 0.8, y(TOP + 1.9), z - 0.1], 0.12); }

  // Passage: soffit lights and low lit plinths round the feet of the columns.
  for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) {
    const a = 146.4 + i * 5.4 + j * 0.72, b = 407.2 + j * 4.7 - i * 0.8;
    s.column(p.lamp, a, b, y(SOFFIT - 0.02), y(SOFFIT + 0.02), 0.22);
  }
  for (const [x, z] of [[147.4, 407.4], [158, 405.8], [151, 429.6], [161, 428]] as const) {
    s.box(p.lamp, x, z, y(0.02), y(0.12), 4.1, 1.5, YAW + Math.PI / 2);
    s.box(p.cream, x, z, y(0.12), y(0.5), 4.3, 1.7, YAW + Math.PI / 2, true, true);
  }
  doors(s, p.dark, p.glassDark, run([145, 428.8], [141.6, 406.6]), 4.85, y(0.05), 2, 2.5);
  doors(s, p.dark, p.glassDark, run([159.8, 403.9], [163.2, 426]), 17.3, y(0.05), 2, 2.5);

  // Names as on the building.
  const gallery = run([173.8, 401.3], [159.8, 403.9]);
  letters(s, 'TRITON ADMINISTRATIVE SERVICES BUILDING', gallery, 7, y(3.6), 0.28, '#e9ebea', 0.12);
  letters(s, 'TRITON ADMINISTRATIVE SERVICES BUILDING', south, 12.5, y(13.4), 0.5, '#eef0ef', 0.45);
  letters(s, '9500', south, 69.4, y(14.1), 1.15, '#eef0ef', 0.45);

  // Dark slatted trellis along Gilman Drive, from the east wing to the end of the parking structure.
  const line = run([169.4, 436.6], [225.4, 428.1]), inwards = (u: number) => u < 20.5 ? 3 : 5.6;
  for (let u = 0; u <= line.length; u += 0.42) s.onEdge(p.blackRib, line, u, u + 0.07, y(5.4), y(5.58), -inwards(u), inwards(u) + 0.3);
  s.onEdge(p.blackPanel, line, -0.2, line.length + 0.2, y(5.05), y(5.4), -0.1, 0.2);
  s.onEdge(p.blackPanel, line, -0.2, 20.5, y(5.05), y(5.4), -3, 0.2);
  s.onEdge(p.blackPanel, line, 20.5, line.length + 0.2, y(5.05), y(5.4), -5.6, 0.2);
  for (let i = 0; i <= 9; i++) {
    const u = 0.3 + (line.length - 0.6) * i / 9;
    for (const n of u < 20.5 ? [0] : [0, -5.5]) { const [x, , z] = point(line, u, 0, n); s.box(p.blackPanel, x, z, y(-4.4), y(5.1), 0.24, 0.24, line.yaw, true); }
    s.onEdge(p.blackPanel, line, u - 0.08, u + 0.08, y(5.1), y(5.4), -inwards(u), inwards(u));
  }
  return s.finish();
};
