import type * as THREE from 'three';
import type { FacadeContext, FacadeEdge, FacadeResult, PlanPoint } from '../facadeKit';
import { Build, type Ring } from '../health/kit';
import { tones } from './kit';
import { downlights } from './parts';

const NW: PlanPoint = [277.2, 1076.1], LONG = 57.33, DEEP = 41.4;
/** Point `u` metres east and `v` metres south of the north-west corner, along the walls. */
const at = (u: number, v: number): PlanPoint => [NW[0] + u * 0.99949 - v * 0.0338, NW[1] + u * 0.0314 + v * 0.99943];
const plan = (u0: number, u1: number, v0: number, v1: number): Ring => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
const DECK = -22.6, LOWER = -18.6, MID = -10.4, TOP = -1.2;

/** Tall slot windows of uneven width and spacing, cut through a stone wall. */
function slots(b: Build, stone: THREE.Material, glass: THREE.Material, e: FacadeEdge, y0: number, y1: number, floors: number, u0: number, u1: number, seed: number, out = 0) {
  const p = b.p, storey = (y1 - y0) / floors, depth = 0.5;
  for (let f = 0; f < floors; f++) {
    const base = y0 + f * storey;
    b.clad(stone, e, base, base + 0.35, u0, u1, depth, out);
    b.clad(stone, e, base + storey - 0.45, base + storey, u0, u1, depth, out);
    b.on(glass, e, u0, u1, base + 0.35, base + storey - 0.45, out, 0.04);
  }
  let from = u0, i = seed;
  for (let u = u0 + 1.2; u < u1 - 1; i++) {
    const wide = [0.9, 1.3, 0.9, 1.7][i % 4], end = Math.min(u1 - 0.6, u + wide);
    b.clad(stone, e, y0, y1, from, u, depth, out);
    b.on(p.frame, e, (u + end) / 2 - 0.03, (u + end) / 2 + 0.03, y0, y1, out + 0.04, 0.06);
    from = end;
    u = end + [0.7, 0.7, 2.6, 0.8, 3.1, 0.7, 1.9][(i * 3) % 7];
  }
  b.clad(stone, e, y0, y1, from, u1, depth, out);
}

/** Extended Studies: two shifted stone frames over a recessed glass floor and a louvred car park. */
export function extendedStudies(context: FacadeContext): FacadeResult {
  const b = new Build(context), p = b.p, t = tones(b), stone = t.white;
  // Each frame: a stone tube open to the north and south, with the curtain wall set back inside it.
  for (const [u0, u1, v0, v1, y0, y1] of [[0.6, LONG - 0.9, 0.8, DEEP - 0.9, LOWER, MID], [0, LONG, 0, DEEP, MID, TOP]] as const) {
    const ring = plan(u0, u1, v0, v1), high = y1 - 0.75, low = y0 + 0.7, back = 1.7;
    b.body(p.glassGreen, plan(u0 + 0.5, u1 - 0.5, v0 + back, v1 - back), high, { foot: low });
    b.prism(stone, stone, ring, y0, low);
    b.prism(p.roofWhite, stone, ring, high, y1);
    const south = b.run(at(u0, v1), at(u1, v1)), north = b.run(at(u1, v0), at(u0, v0)), east = b.run(at(u1, v1), at(u1, v0)), west = b.run(at(u0, v0), at(u0, v1));
    for (const e of [south, north]) {
      const len = e.length, storey = (high - low) / 2;
      for (const [a, c] of [[0, 0.7], [len - 0.7, len]] as const) b.on(stone, e, a, c, low, high, -back, back);
      b.uprights(p.frame, e, low, high, 1.55, 0.07, 0.14, -back, 0.7, len - 0.7);
      for (const y of [low + storey - 0.3, low + storey + 0.3]) b.on(p.frame, e, 0.7, len - 0.7, y, y + 0.08, -back, 0.13);
      b.on(p.slate, e, 0.7, len - 0.7, low + storey - 0.25, low + storey + 0.3, -back, 0.06);
      // Sunshade shelf on brackets at mid height, and a glass balustrade at the edge.
      b.on(p.panel, e, 0.7, len - 0.7, low + storey + 0.5, low + storey + 0.6, -back + 0.1, 1);
      b.uprights(p.panel, e, low + storey + 0.3, low + storey + 0.5, 6.2, 0.08, 0.9, -back + 0.1, 2, len - 2);
      b.on(p.balustrade, e, 0.7, len - 0.7, low, low + 1.05, -0.2, 0.03);
      b.on(p.steel, e, 0.7, len - 0.7, low + 1.05, low + 1.1, -0.22, 0.06);
    }
    if (y1 === TOP) {
      // The north-east part of the top frame steps forward round a finned loggia.
      const split = east.length * 0.52, end = east.length;
      slots(b, stone, p.glassDark, east, low, high, 2, 0, split, 2);
      const out = 1.5;
      b.on(stone, east, split, end, y0, low, 0, out); b.on(stone, east, split, end, high, y1, 0, out);
      for (const u of [split, end - 0.6]) b.on(stone, east, u, u + 0.6, low, high, 0, out);
      b.on(p.glassGreen, east, split + 0.6, end - 0.6, low, high, 0, 0.06);
      b.uprights(p.slate, east, low, high, 1.1, 0.09, 0.7, 0.06, split + 0.6, end - 0.6);
      b.on(p.balustrade, east, split + 0.6, end - 0.6, low, low + 1.05, out - 0.15, 0.03);
    } else slots(b, stone, p.glassDark, east, low, high, 2, 0, east.length, 5);
    slots(b, stone, p.glassDark, west, low, high, 2, 0, west.length, 9);
    // Level timber boards fill parts of the south front.
    for (const [k0, k1] of [[0.405, 0.462], [0.515, 0.585], [0.603, 0.626]] as const) {
      const [a, c] = [(k0 * LONG - u0) * south.length / (u1 - u0), (k1 * LONG - u0) * south.length / (u1 - u0)];
      b.on(t.boards, south, a, c, low, high, -back + 0.05, 0.3);
      b.courses(t.timberDark, south, low, high, 0.42, 0.05, 0.03, -back + 0.35, a, c);
    }
  }
  // Recessed floor on the podium: glass behind round columns.
  const inner = plan(4, LONG - 4, 4, DEEP - 4);
  b.body(p.glassDark, inner, LOWER, { foot: DECK });
  for (const e of b.edges(inner)) { b.uprights(p.frame, e, DECK, LOWER, 1.9, 0.08, 0.12); b.on(p.frame, e, 0, e.length, DECK + 2.9, DECK + 3, 0, 0.12); }
  for (let u = 1.8; u < LONG; u += 7.65) for (const v of [1.9, DEEP - 2]) b.cylinder(stone, ...at(u, v), DECK, LOWER, 0.36, 0.36, 12);
  for (let v = 9; v < DEEP - 6; v += 7.6) for (const u of [1.8, LONG - 2.2]) b.cylinder(stone, ...at(u, v), DECK, LOWER, 0.36, 0.36, 12);
  podium(b);
  // Screened plant and panels on the roof.
  b.plant(p.panel, plan(8, 44, 14, 25), TOP - 0.4, 2.6);
  for (const v of [4, 30]) b.solar(...at(26, v + 3) as [number, number], TOP + 0.1, 40, 6);
  return b.done();
}

function podium(b: Build) {
  const p = b.p, t = tones(b), stone = t.white;
  const base = plan(0.3, LONG - 0.3, 0.3, DEEP - 0.6), foot = b.body(p.charcoal, base, DECK, { roof: p.concretePale });
  const south = b.run(at(0, DEEP - 0.6), at(LONG, DEEP - 0.6)), north = b.run(at(LONG, 0.3), at(0, 0.3)), east = b.run(at(LONG - 0.3, DEEP), at(LONG - 0.3, 0)), west = b.run(at(0.3, 0), at(0.3, DEEP));
  // Dark metal screen that hides the car park and rises past the deck as its parapet.
  for (const [e, a, c] of [[north, 0, north.length], [east, 9, east.length], [west, 0, west.length]] as const) {
    b.on(p.panel, e, a, c, foot, -21.4, 0, 0.12);
    b.uprights(p.slate, e, foot, -21.25, 0.62, 0.09, 0.18, 0.12, a, c);
    for (const y of [-28, -24.8, -21.35]) b.on(p.slate, e, a, c, y, y + 0.14, 0.1, 0.22);
  }
  // Name in plain letters on a pale panel at the corner.
  b.on(p.white, east, east.length - 11, east.length - 2.4, -23.9, -22, 0.3, 0.12);
  b.sign('UC San Diego', east, east.length - 6.7, -22.95, 1.15, '#2b3c4c', 0.44, '600 90px Arial, sans-serif');

  // South front, from the left: car-park opening, entrance under its canopy, café in a block wall.
  const y = b.ground(...at(28, DEEP + 1) as [number, number]) + 0.05;
  b.on(p.concretePale, south, 0, 20.4, -25.6, -21.6, 0, 0.35);
  b.on(p.black, south, 0.8, 20.4, foot, -25.6, 0, 0.04);
  for (const u of [0, 6.5, 13.2, 19.8]) b.on(p.concretePale, south, u, u + 0.7, foot, -25.6, 0, 0.35);
  b.on(p.yellow, south, 1.4, 19.4, -25.9, -25.7, 0.2, 0.1);
  b.on(p.concretePale, south, 20.4, 39, foot, -23.6, 0, 0.3);
  for (const u of [24, 30.8, 35]) b.on(p.rail, south, u - 0.012, u + 0.012, y, -24.6, 0.3, 0.012);
  b.on(t.boards, south, 20.4, 22.6, y, -24.7, 0.3, 0.12); b.courses(t.timberDark, south, y, -24.7, 0.3, 0.04, 0.03, 0.42, 20.4, 22.6);
  b.on(p.glass, south, 25.4, 30.4, y, y + 3.1, 0.3, 0.05); b.uprights(p.dark, south, y, y + 3.1, 1.25, 0.08, 0.12, 0.3, 25.4, 30.4);
  b.on(p.dark, south, 25.3, 30.5, y + 3.1, y + 3.22, 0.3, 0.14); b.doors(south, 28, y, 2.4, 2.7, 0.38);
  // Timber runs down over the deck to the canopy, with a window in the middle.
  b.on(t.boards, south, 23.2, 26.5, -23.6, LOWER, -1.2, 0.4); b.on(t.boards, south, 29.5, 33.6, -23.6, LOWER, -1.2, 0.4);
  b.courses(t.timberDark, south, -23.6, LOWER, 0.42, 0.05, 0.03, -0.8, 23.2, 26.5); b.courses(t.timberDark, south, -23.6, LOWER, 0.42, 0.05, 0.03, -0.8, 29.5, 33.6);
  b.on(p.glass, south, 26.5, 29.5, -22.4, LOWER, -1.2, 0.3); b.uprights(p.dark, south, -22.4, LOWER, 1.5, 0.07, 0.1, -0.9, 26.5, 29.5);
  const roof = plan(20.2, 39.2, DEEP - 0.6, DEEP + 5);
  b.prism(p.roofWhite, t.boards, roof, -24.7, -23.95); b.prism(p.white, p.white, plan(20.5, 38.9, DEEP - 0.3, DEEP + 4.7), -24.74, -24.7);
  b.collide(...at(29.7, DEEP + 2.2) as [number, number], -24.7, -23.95, 19, 5.6, -0.0314);
  b.cylinder(p.steel, ...at(33.4, DEEP + 4.3), y - 0.4, -24.7, 0.17); b.collide(...at(33.4, DEEP + 4.3) as [number, number], y, -24.7, 0.4, 0.4);
  b.mass(t.boards, ...at(20.6, DEEP + 4.6) as [number, number], y - 0.5, -24.7, 0.7, 0.7, -0.0314);
  for (const [u, v, drop, r] of [[23.4, 2.6, 1.3, 0.42], [24.4, 3.4, 1.9, 0.34], [32.2, 2.4, 1.2, 0.44], [35.2, 3.2, 1.6, 0.36], [36.6, 2, 1.1, 0.46]] as const) {
    const [x, z] = at(u, DEEP + v);
    b.cylinder(t.wovenShade, x, z, -24.75 - drop - 0.45, -24.75 - drop, r, r * 0.8, 12); b.box(p.dark, x, z, -24.75 - drop, -24.75, 0.02, 0.02);
  }
  downlights(b, t.downlight, [at(26.6, DEEP + 2.2), at(29.4, DEEP + 2.2), at(36.4, DEEP + 3.8)], -24.75, 0.24);
  // Seat walls beside the way in.
  for (const [u, w] of [[22.7, 3.2], [35.2, 7]] as const) { const [x, z] = at(u, DEEP + 5.2); b.mass(p.concretePale, x, z, b.ground(x, z) - 0.5, y + 0.95, w, 0.35, -0.0314); }
  // Café: grey block, a long shopfront and a flat awning. The shop's own sign is left out.
  b.on(t.block, south, 39, LONG, foot, -21.6, 0, 0.35); b.on(t.block, east, 0, 9, foot, -21.6, 0, 0.3);
  for (let h = foot + 0.6; h < -21.8; h += 0.6) { b.on(p.concrete, south, 39, LONG, h, h + 0.02, 0.35, 0.01); b.on(p.concrete, east, 0, 9, h, h + 0.02, 0.3, 0.01); }
  b.on(p.glass, south, 42, 55, y + 0.1, y + 3, 0.35, 0.05); b.uprights(p.dark, south, y, y + 3, 1.6, 0.08, 0.14, 0.35, 42, 55);
  b.on(p.dark, south, 41.6, 55.4, y + 3, y + 3.18, 0.35, 1.5); b.doors(south, 50, y, 1.9, 2.4, 0.42);
  b.sign('CAFE', south, 48.4, y + 4, 0.6, '#f4f2ea', 0.42, '600 90px Arial, sans-serif');
  b.on(p.balustrade, south, 39.4, LONG, -21.6, -21.1, 0.1, 0.04);
  // Pale kerb of the deck over the entrance side.
  b.on(stone, south, 0, 20.4, -21.62, -21.5, -0.05, 0.45);
}
