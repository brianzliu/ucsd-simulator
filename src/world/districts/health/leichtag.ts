import type { FacadeBuilder } from '../facadeKit';
import { box, Build, type Ring } from './kit';

/** Floor lines of the five laboratory storeys (roof 23.3 m in the LiDAR). */
const FLOORS = [2.2, 6.4, 10.6, 14.8, 19.0];
const ROOF = 23.3;

/** Limestone laboratory slab with open steel galleries, and the curved timber canopy at its west end. */
export const leichtag: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p;
  const slab: Ring = [[45, 483.6], [110.6, 483.7], [110.6, 509.5], [45, 509.5]];
  const west: Ring = [[30.1, 484.1], [45, 484], [45, 498], [33.4, 498.9]];
  const stair: Ring = [[27.4, 499.9], [45, 497.6], [45, 516], [55.5, 516], [55, 517.6], [34.6, 519.6], [33, 512.7], [29.8, 513.4]];
  const tower = box(95, 109.3, 509.5, 523);

  for (const [ring, top] of [[slab, ROOF], [west, 21.8], [stair, 22.1], [tower, 21.6]] as const) b.body(p.glass, ring, top);

  // Galleries along the plaza and the north side, under a deep metal roof edge.
  for (const [e, out, u0, u1] of [[b.face(slab, 78, 509.5), 3.6, 15.6, 45], [b.face(slab, 78, 483.6), 2.6, 5, 61]] as const) {
    const [lo, hi] = [Math.min(e.length - u0, e.length - u1), Math.max(e.length - u0, e.length - u1)];
    const [a, c] = e.dir[0] > 0 ? [10.6, 50] : [lo, hi];
    for (const y of [...FLOORS.slice(1), ROOF - 0.1]) b.on(p.concretePale, e, a, c, y - 0.3, y, 0, y > ROOF - 1 ? 0.4 : out - 0.5);
    b.uprights(p.charcoal, e, b.foot(slab), ROOF, 5.6, 0.24, 0.24, out - 0.5, a, c);
    b.uprights(p.steel, e, FLOORS[0], ROOF - 0.4, 1.4, 0.06, 0.1, 0, a, c);
    for (const y of FLOORS.slice(1)) {
      b.on(p.charcoal, e, a, c, y - 0.42, y + 0.02, out - 0.5, 0.16);
      b.courses(p.rail, e, y + 0.35, y + 1.15, 0.26, 0.05, 0.05, out - 0.42, a, c);
      b.on(p.wood, e, a, c, y + 1.12, y + 1.18, out - 0.46, 0.12);
      b.courses(p.aluminium, e, y + 2.35, y + 3.5, 0.2, 0.05, 0.42, out - 0.55, a, c);
    }
    b.on(p.charcoal, e, a - 0.6, c + 0.6, ROOF, ROOF + 0.18, -0.4, out + 1.1);
    b.on(p.steel, e, a - 0.6, c + 0.6, ROOF + 0.18, ROOF + 0.26, -0.4, out + 1.2);
    b.uprights(p.charcoal, e, ROOF - 0.5, ROOF, 5.6, 0.16, out + 0.4, 0.2, a, c);
  }

  // Stone walls with paired rectangular windows.
  const rows = FLOORS.map((y): [number, number] => [y + 1.35, y + 2.65]);
  const stone = (ring: Ring, x: number, z: number, top: number, bay: number, end = 2, u0 = 0, u1?: number) => {
    const e = b.face(ring, x, z);
    b.openings(p.limestone, e, b.foot(ring), top, { rows: rows.filter(([, head]) => head < top - 0.8), bay, pier: bay * 0.42, end, frame: p.frame, lites: 2, u0, u1: u1 ?? e.length });
    b.clad(p.concretePale, e, top, top + 0.16, u0, u1 ?? e.length, 0.4, -0.05);
    return e;
  };
  // East end: four small windows to a floor, and a blank bay beside the galleries.
  const end = b.face(slab, 110.6, 497), north = end.dir[1] < 0, blank = 8.2, tall = 5;
  const [w0, w1] = north ? [tall, end.length - blank] : [blank, end.length - tall];
  b.openings(p.limestone, end, b.foot(slab), 24.4, { rows: FLOORS.map((y) => [y + 1.45, y + 2.55]), bay: 3.25, pier: 1.25, end: 0.4, u0: w0, u1: w1, frame: p.frame, lites: 2 });
  b.clad(p.limestone, end, b.foot(slab), north ? 25.4 : 24.6, 0, w0);
  b.clad(p.limestone, end, b.foot(slab), north ? 24.6 : 25.4, w1, end.length);
  b.clad(p.concretePale, end, 24.4, 24.52, w0, w1, 0.35);
  b.sign('Leichtag Biomedical Research', end, (w0 + w1) / 2, 23.2, 1.15, '#4b4a48', 0.34, '600 92px Georgia, serif');
  stone(slab, 78, 483.6, ROOF, 4.4, 2, 0, 4.4);
  const south = b.face(slab, 78, 509.5);
  b.clad(p.limestone, south, b.foot(slab), ROOF, 50, south.length, 0.3);
  for (const [x, z] of [[30, 491], [38, 484]] as const) stone(west, x, z, 22.2, 3.6);
  for (const [x, z] of [[28.6, 506], [34, 516], [45, 518.6], [30, 499.5], [31, 513]] as const) stone(stair, x, z, 22.6, 3.4, 1.2);
  for (const [x, z] of [[95, 516], [102, 523], [109.3, 516]] as const) stone(tower, x, z, 22, 3.8, 1.5);
  // Glazed corner bay between the stone block and the galleries.
  const bay = box(52.6, 55.8, 509.5, 516.6);
  b.prism(p.roof, p.glassBlue, bay, 1, 23);
  for (const e of b.edges(bay)) {
    b.courses(p.charcoal, e, 2.2, 23, 1.4, 0.09, 0.1);
    b.uprights(p.charcoal, e, 2.2, 23, 1.6, 0.09, 0.1);
  }

  // Fan plant, stair heads and the photovoltaic field.
  b.plant(p.aluminium, box(80, 106, 488, 501), ROOF, 3.3);
  for (let i = 0; i < 7; i++) b.cylinder(p.unit, 83 + i * 3.4, 494.5, ROOF, ROOF + 4.4, 0.8, 0.6);
  b.prism(p.roof, p.limestone, box(35, 45, 499.5, 509), 21.5, 24.9);
  b.prism(p.roof, p.limestone, box(99, 106.5, 509.8, 515), 21, 25.6);
  b.solar(62, 496, ROOF, 19, 18);

  canopy(b);
  const g = b.ground(52, 541);
  b.mass(p.concretePale, 55.6, 536.4, g - 0.5, g + 0.75, 6.2, 1.1, 0.5);
  b.box(p.black, 55.6, 536.4, g + 0.75, g + 2.2, 5.9, 0.7, 0.5);
  const [sx, sz] = [55.6 + Math.sin(0.5) * 0.37, 536.4 + Math.cos(0.5) * 0.37];
  b.label('THE LEICHTAG FAMILY FOUNDATION', sx, g + 1.72, sz, 0.5, 0.42, '#f2f0ea', '500 88px Georgia, serif');
  b.label('BIOMEDICAL RESEARCH BUILDING', sx, g + 1.18, sz, 0.5, 0.42, '#f2f0ea', '500 88px Georgia, serif');
  return b.done();
};

/** Auditorium pavilion: stone walls under a rising timber roof carried by raking steel struts. */
function canopy(b: Build) {
  const p = b.p;
  const roof: Ring = [[32.1, 523.7], [35.4, 523], [34.5, 518.8], [53.4, 518], [57, 523], [59.7, 528.2], [55.4, 531.2], [50.1, 534.6], [44, 537.6], [38, 539.6], [37.6, 535.3], [34.7, 535.3]];
  const top = (x: number, z: number) => 6.2 + Math.max(0, (x - 34) * 0.075 + (z - 520) * 0.055);
  b.sheet(p.steel, roof, 0.12, top);
  b.sheet(p.wood, roof, 0.3, (x, z) => top(x, z) - 0.12);
  for (const e of b.edges(roof)) if (e.length > 1.2) {
    const [c, d] = [b.at(e, 0), b.at(e, e.length)];
    b.bar(p.charcoal, [c[0], top(...c as [number, number]) - 0.16, c[1]], [d[0], top(...d as [number, number]) - 0.16, d[1]], 0.14, 0.4);
  }
  for (let i = 0; i < 8; i++) {
    const x = 36.5 + i * 2.7, z1 = 537.5 - Math.max(0, x - 44) * 0.62;
    b.bar(p.wood, [x, top(x, 519.5) - 0.6, 519.5], [x, top(x, z1) - 0.6, z1], 0.16, 0.4);
  }
  const hall: Ring = [[34, 519.5], [48.5, 519], [49.5, 529], [36.6, 531.5]];
  b.prism(p.limestone, p.limestone, hall, 0.8, 6.2);
  b.blockRing(hall, 0.8, 6.2);
  const front = b.face(hall, 49, 524);
  b.on(p.glassDark, front, 1.2, front.length - 1.2, 2, 5.4, 0, 0.08);
  b.doors(front, front.length / 2, b.ground(50, 524), 3.4, 2.7, 0.08);
  for (const [x, z] of [[41, 534.6], [48.4, 532.2], [54.8, 526.4]] as const) {
    const g = b.ground(x, z), h = top(x, z);
    b.cylinder(p.limestone, x, z, g - 0.6, g + 2.2, 0.42);
    b.cylinder(p.concretePale, x, z, g + 2.2, g + 2.5, 0.42, 0.62);
    b.collide(x, z, g, g + 2.4, 0.8, 0.8);
    for (const [dx, dz] of [[-2.6, -1.6], [2.6, -2], [-1.2, 2], [1.8, 1.6]] as const) {
      b.bar(p.charcoal, [x, g + 2.4, z], [x + dx, Math.min(h, top(x + dx, z + dz)) - 0.5, z + dz], 0.17);
    }
  }
}
