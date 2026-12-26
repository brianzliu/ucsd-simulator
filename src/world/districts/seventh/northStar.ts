import { edgesOf, type FacadeBuilder, type FacadeEdge } from '../facadeKit';
import { FLOOR, inset, Parts, SKIN, type Rect } from './kit';
import { numeral } from './letters';

/** North Star, the fifteen-storey tower of Seventh West: a concrete frame filled with windows, plum panels and slatted screens. */
type Role = 'grid' | 'balcony' | 'stair' | 'plain';
const WALLS: readonly (readonly [number, number, Role])[] = [
  [-429.1, -804.9, 'plain'], [-426.6, -810.2, 'plain'], [-427.2, -810.9, 'grid'], [-413.2, -838.9, 'plain'], [-417.8, -841.3, 'plain'],
  [-416.5, -843.7, 'plain'], [-420.8, -846.9, 'balcony'], [-428.9, -850.9, 'grid'], [-451, -806.5, 'balcony'], [-442.9, -802.5, 'plain'],
  [-442.5, -803.1, 'stair'], [-438.1, -800.7, 'plain'], [-436.9, -803.4, 'plain'], [-431.3, -800.5, 'plain'],
];
const ROWS = 14, STAIR = 2.7;

function grid(b: Parts, e: FacadeEdge, y0: number, y1: number) {
  const { p } = b, n = Math.round(e.length / 3.25), bay = (e.length - 0.6) / n, holes: Rect[] = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < ROWS; k++) {
    const u0 = 0.3 + i * bay + 0.19, u1 = 0.3 + (i + 1) * bay - 0.19, y = k * FLOOR, mid = u0 + (u1 - u0) * 0.62;
    if (y + 0.6 < b.ground(e, (u0 + u1) / 2)) continue;
    holes.push({ u0, u1, y0: y + 0.16, y1: y + 2.72 });
    b.box(p.plum, e, u0, u1, y + 0.16, y + 1.02, -SKIN, 0.2);
    b.window(e, { u0, u1: mid, y0: y + 1.02, y1: y + 2.72 }, 2);
    // A sliding slatted screen covers the rest of the bay.
    b.box(p.darkFrame, e, mid, u1, y + 0.75, y + 2.72, -0.2, 0.07);
    for (let s = 0; s < 3; s++) b.box(p.steel, e, mid + 0.12 + s * (u1 - mid) / 3, mid + 0.2 + s * (u1 - mid) / 3, y + 0.8, y + 2.68, -0.13, 0.03);
  }
  b.wall(p.cream, e, y0, y1, holes);
}

function balconies(b: Parts, e: FacadeEdge, y0: number, y1: number) {
  const { p } = b, holes: Rect[] = [];
  const doorU = e.length * 0.34, slitU = e.length * 0.76;
  for (let k = 0; k < ROWS; k++) {
    const y = k * FLOOR;
    if (y + 0.5 < b.ground(e, doorU)) continue;
    const door = { u0: doorU - 0.95, u1: doorU + 0.95, y0: y + (k > 7 ? 0.08 : 0.7), y1: y + 2.4 }, slit = { u0: slitU - 0.35, u1: slitU + 0.35, y0: y + 0.3, y1: y + 2.6 };
    holes.push(door, slit);
    b.window(e, door, 2);
    b.window(e, slit, 1);
    if (k <= 7) continue;
    b.box(p.cream, e, doorU - 1.35, doorU + 1.35, y - 0.16, y + 0.04, 0, 1.25);
    b.rail(e, doorU - 1.3, doorU + 1.3, y + 0.04, 1.2);
    for (const u of [doorU - 1.3, doorU + 1.3]) {
      b.box(p.steel, e, u - 0.03, u + 0.03, y + 1.06, y + 1.12, 0, 1.2);
      for (let s = 1; s < 5; s++) b.box(p.steel, e, u - 0.012, u + 0.012, y + 0.04, y + 1.06, s * 0.24, 0.024);
    }
  }
  b.wall(p.cream, e, y0, y1, holes);
}

/** The outdoor stair climbs in zigzags against the south wall. */
function stair(b: Parts, e: FacadeEdge, y1: number) {
  const { p } = b, low = b.ground(e, e.length / 2, -1);
  for (let k = 0; k < ROWS; k++) {
    const y = k ? k * FLOOR : low, top = (k + 1) * FLOOR, half = (y + top) / 2;
    b.flight(e, 1, e.length - 1.2, y, half, -1.25, 1.1, p.steel);
    b.box(p.steel, e, e.length - 1.2, e.length, half - 0.1, half, -STAIR + 0.1, STAIR - 0.15);
    b.flight(e, e.length - 1.2, 1, half, top, -STAIR + 0.1, 1.1, p.steel);
    b.box(p.steel, e, 0, 1, top - 0.1, top, -STAIR + 0.1, STAIR - 0.15);
    b.rail(e, 0, 1, top, -0.08, 0.34);
    b.rail(e, e.length - 1.2, e.length, half, -0.08, 0.34);
  }
  b.solid(e, 0, e.length, low - 1, y1, -STAIR, STAIR - 0.2);
}

export const northStar: FacadeBuilder = (c) => {
  const b = new Parts(c), { p } = b, ring = b.plan(WALLS.map(([x, z]) => [x, z]));
  const edges = edgesOf(ring), y0 = c.lowestGround(ring) - 0.7, top = c.spec.height, main = ROWS * FLOOR + 0.55;
  c.batch.prism(p.cream, inset(ring, WALLS.map(([, , role]) => role === 'stair' ? STAIR : SKIN)), y0, main - 0.35);
  c.batch.prism(p.roof, inset(ring, WALLS.map(([, , role]) => role === 'stair' ? STAIR : 0.2)), main - 0.42, main - 0.2);
  const door = b.door(edges);
  edges.forEach((e, i) => {
    const role = WALLS[i][2];
    if (role === 'grid') grid(b, e, y0, main);
    else if (role === 'balcony') balconies(b, e, y0, main);
    else if (role === 'stair') stair(b, e, main);
    else {
      const shear = i >= 11;
      b.wall(shear ? p.concrete : p.cream, e, y0, main);
      for (let k = 1; k < ROWS; k++) b.box(p.joint, e, 0, e.length, k * FLOOR - 0.02, k * FLOOR + 0.02, 0, 0.012);
    }
    if (role !== 'stair') b.box(p.frame, e, 0, e.length, main, main + 0.07, -SKIN, SKIN + 0.02);
  });
  b.entrance(door.edge, Math.min(door.edge.length - 1.2, Math.max(1.2, door.u)), b.ground(door.edge, door.u), 0);
  numeral(b, p.corten, edges[8], 1, edges[8].length - 0.75, 10 * FLOOR + 1.2, 2.6);

  // Top floor: a glazed lounge behind a terrace, its columns carrying a trellis that tips up over the edge.
  const lounge = inset(ring, WALLS.map(([, , role]) => role === 'grid' ? 3 : role === 'balcony' ? 1.6 : role === 'stair' ? STAIR : 0.9));
  c.batch.prism([p.roof, p.cream], lounge, main - 0.3, top);
  edges.forEach((e, i) => {
    if (WALLS[i][2] !== 'grid') return;
    const inner = edgesOf(lounge)[i], bays = Math.round(e.length / 6.3), bay = e.length / bays;
    const n = Math.floor(inner.length / bay);
    for (let k = 0; k < n; k++) b.storefront(inner, { u0: k * bay + 0.7, u1: Math.min(inner.length - 0.3, (k + 1) * bay - 0.5), y0: main, y1: top - 0.35 }, 1.4, 0.1, 0.5);
    b.rail(e, 0.3, e.length - 0.3, main, -0.4, 0.5);
    for (let k = 0; k <= bays; k++) {
      const u = Math.min(e.length - 0.6, Math.max(0.6, k * bay));
      b.box(p.cream, e, u - 0.32, u + 0.32, main, top + 0.1, -1.7, 0.75);
      b.beam(p.darkFrame, b.at(e, u, top - 0.2, -2.6), b.at(e, u, top + 1.25, 1.5), 0.16, 0.34);
    }
    for (let r = 0; r < 7; r++) {
      const t = r / 6;
      b.beam(p.steel, b.at(e, -0.6, top + 0.08 + t * 1.42, -2.3 + t * 3.7), b.at(e, e.length + 0.6, top + 0.08 + t * 1.42, -2.3 + t * 3.7), 0.2, 0.07);
    }
  });
  const core = edges[13];
  b.box(p.concrete, core, -1.2, core.length * 0.8, main - 0.2, top + 1.6, -6.5, 5.6);
  b.solidWalls(inset(ring, SKIN), y0, main + 0.4);
  b.solidRoof(inset(ring, 0.2), main - 0.2);
  return b.finish();
};
