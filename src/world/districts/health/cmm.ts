import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { box, Build, type Ring } from './kit';

const FLOORS = [2.1, 6.3, 10.5];
const EAVE = 14.5, RIDGE = 17.8;
const mix = (a: PlanPoint, b: PlanPoint, t: number): PlanPoint => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Cellular and Molecular Medicine: block wings under twin green roofs, plus the concrete west laboratories. */
export const cellularMedicine: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p;
  const block = (ring: Ring, top: number, blank = false) => {
    const foot = b.body(p.glassDark, ring, top);
    for (const e of b.edges(ring)) {
      const rows = FLOORS.map((y): [number, number] => [y + 1.1, y + 3]).filter(([, h]) => h < top - 0.6);
      b.openings(p.block, e, foot, top, { rows: blank ? [] : rows, bay: 4, pier: 1.3, end: 1.3, frame: p.frame, lites: 3 });
      if (!blank) for (const y of FLOORS.slice(1)) if (y < top) b.on(p.concretePale, e, 0, e.length, y - 0.25, y + 0.15, 0.3, 0.1);
    }
    return foot;
  };
  /** Wing between two long sides; its roof falls outwards from a plant spine. */
  const wing = (a: PlanPoint, a1: PlanPoint, c: PlanPoint, c1: PlanPoint, roof = p.copper) => {
    block([a, a1, c1, c], EAVE - 0.3);
    const strip = (t0: number, t1: number, y0: number, y1: number) => {
      const ring = [mix(a, c, t0), mix(a1, c1, t0), mix(a1, c1, t1), mix(a, c, t1)];
      const [u, v] = [ring[0], ring[1]], len = Math.hypot(v[0] - u[0], v[1] - u[1]);
      const width = Math.abs((ring[3][0] - u[0]) * (v[1] - u[1]) - (ring[3][1] - u[1]) * (v[0] - u[0])) / len;
      const height = (x: number, z: number) => y0 + (y1 - y0) * Math.abs((x - u[0]) * (v[1] - u[1]) - (z - u[1]) * (v[0] - u[0])) / len / width;
      b.sheet(roof, ring, 0.22, height);
      const n = Math.round(len / 1.4);
      for (let i = 0; i <= n; i++) {
        const [s, e] = [mix(ring[0], ring[1], i / n), mix(ring[3], ring[2], i / n)];
        b.bar(roof, [s[0], y0 + 0.05, s[1]], [e[0], y1 + 0.05, e[1]], 0.06, 0.1);
      }
    };
    strip(-0.04, 0.4, EAVE - 0.2, RIDGE);
    strip(1.04, 0.6, EAVE - 0.2, RIDGE);
    const [s, e] = [mix(a, c, 0.5), mix(a1, c1, 0.5)];
    b.bar(p.unit, [s[0], EAVE + 1.2, s[1]], [e[0], EAVE + 1.2, e[1]], 1.8, 1.8);
    for (let i = 1; i < 8; i++) { const [x, z] = mix(s, e, i / 8); b.box(p.rail, x, z, EAVE, EAVE + 2.6 + (i % 3) * 0.3, 1.6, 2.4); }
  };

  wing([-14.6, 535.6], [-14.6, 568], [13.4, 535.6], [13.4, 568]);
  wing([-28.7, 490], [-22.6, 520], [-1.6, 485], [5.4, 516]);
  wing([-70, 486.6], [-77.6, 523], [-43.4, 492], [-50.8, 527]);
  wing([-85.6, 530], [-85.4, 570], [-58.2, 530], [-58, 570]);
  block([[-63.4, 482.2], [-9, 482.2], [-8.6, 490.4], [-69.4, 490.4]], 16);
  block(box(-16.6, 15.4, 568, 577.6), 15.6);
  block(box(-87, -52, 569.6, 576.6), 16.4);
  block(box(-26.6, 14.4, 519, 535.6), 11.6);
  block(box(-92, -58, 522.6, 530.4), 10.8);
  b.plant(p.aluminium, box(-10, 5, 520, 534), 11.6, 5);
  b.plant(p.unit, box(-14, 13, 569.5, 576), 15.6, 1.6);
  b.plant(p.unit, box(-85, -54, 570.6, 576), 16.4, 1.6);
  b.plant(p.unit, box(-62, -10, 483.4, 489.4), 16, 1.4);
  block(box(-52.6, -44.6, 528, 534), 17.2);

  tower(b);
  galleries(b);

  // Bridge to the west laboratories, cast concrete over a stepped terrace.
  b.body(p.concrete, box(-64.4, -52.8, 576.6, 597), 10.5);
  const west = box(-84, -53, 597, 628);
  const foot = b.body(p.glassDark, west, 14.6);
  for (const e of b.edges(west)) {
    b.openings(p.concrete, e, foot, 14.9, { rows: [[2.4, 4], [6.6, 8.2], [10.8, 12.4]], bay: 5.2, pier: 2, end: 2.2, frame: p.frame, lites: 2 });
    b.uprights(p.concrete, e, foot, 14.9, 10.3, 0.6, 0.6, 0.3);
  }
  b.body(p.concrete, box(-83.6, -53.8, 628, 643), 6.6, { roof: p.paver });
  b.prism(p.roof, p.concrete, box(-72, -67, 628, 643), 6.6, 10.4);
  for (const [x, z] of [[-60, 639], [-57, 634], [-63, 634]] as const) b.cylinder(p.glassBlue, x, z, 8.6, 9.3, 1.8, 0.1, 8), b.box(p.rail, x, z, 6.6, 9, 0.08, 0.08);
  const porch = box(-74.4, -62, 643, 652);
  const pf = b.body(p.glassDark, porch, 7);
  for (const e of b.edges(porch)) b.openings(p.concrete, e, pf, 7.2, { rows: [[2.2, 5]], bay: 4, pier: 1.2, end: 1.4 });
  genetics(b);
  return b.done();
};

/** Tan and terracotta corner tower on the plaza. */
function tower(b: Build) {
  const p = b.p, ring = box(4, 14.7, 508.6, 519.4), foot = b.body(p.glassDark, ring, 17);
  for (const e of b.edges(ring)) {
    b.openings(p.block, e, foot, 6.2, { rows: [[2.6, 5]], bay: 5, pier: 2, end: 2.6, frame: p.copperDark, lites: 4 });
    b.openings(p.terracotta, e, 6.2, 14.4, { rows: [[7, 9.7], [11, 13.6]], bay: 3, pier: 0.8, end: 2, frame: p.copperDark, lites: 2 });
    b.clad(p.sand, e, 6.1, 6.6, 0, e.length, 0.45);
    b.clad(p.charcoal, e, 14, 14.4, 0, e.length, 0.38);
    b.clad(p.terracotta, e, 14.4, 17.2, 0, e.length, 0.32);
    b.clad(p.sand, e, 17.2, 17.6, 0, e.length, 0.6);
    b.clad(p.sand, e, 17.6, 18, 0, e.length, 0.95);
  }
}

/** Two open galleries under the plaza eave, a block end wall and the name wall. */
function galleries(b: Build) {
  const p = b.p, e = b.face([[-28.7, 490], [-1.6, 485], [5.4, 516], [-22.6, 520]], 1.9, 500), last = e.length - 7.5;
  const [a, c] = e.dir[1] > 0 ? [2, last] : [e.length - last, e.length - 2];
  for (const y of [6.3, 10.5]) {
    b.on(p.concretePale, e, a, c, y - 0.35, y, 0, 2.6);
    b.courses(p.rail, e, y + 0.12, y + 1.1, 0.95, 0.06, 0.06, 2.5, a, c);
    for (let u = a; u < c; u += 0.18) b.on(p.rail, e, u - 0.012, u + 0.012, y + 0.1, y + 1.05, 2.52, 0.025);
  }
  b.courses(p.aluminium, e, 9.2, 10.2, 0.14, 0.07, 0.05, 2.55, a, c);
  b.on(p.glassDark, e, a, c, 2.2, 13.8, 0.32, 0.05);
  b.uprights(p.copperDark, e, 2.2, 14, 1.8, 0.08, 0.1, 0.36, a, c);
  b.uprights(p.steel, e, 2, 14.2, 4.4, 0.2, 0.2, 2.45, a, c);
  b.on(p.copper, e, a, c, 14.1, 14.35, 0, 3.3);
  const [x, z] = b.at(e, e.dir[1] > 0 ? 1 : e.length - 1, 1.7);
  b.mass(p.block, x, z, 1, 15, 2.1, 3.6, e.yaw);
  const [lobby] = [e.dir[1] > 0 ? 18.4 : e.length - 18.4];
  b.doors(e, lobby, b.ground(3.4, 503), 2.6, 2.6, 0.45);
  const wall = b.run(e.dir[1] > 0 ? [9.2, 488.6] : [11.4, 504.4], e.dir[1] > 0 ? [11.4, 504.4] : [9.2, 488.6]);
  const g = b.ground(10.5, 496);
  b.on(p.block, wall, 0, wall.length, g - 0.8, g + 1.55, -0.45, 0.45);
  b.on(p.concretePale, wall, 0, wall.length, g + 1.55, g + 1.65, -0.5, 0.55);
  b.block(wall, g - 0.5, g + 1.6);
  b.sign('CELLULAR AND MOLECULAR MEDICINE EAST', wall, wall.length / 2, g + 1.2, 0.5, '#55585a', 0.02, '500 92px Arial, sans-serif');
}

/** Center for Molecular Genetics: interlocking windowless concrete-block volumes above a lawn. */
function genetics(b: Build) {
  const p = b.p;
  const parts = [
    [-53, -38, 596, 609.6, 10.6], [-38, -27.6, 597, 613, 8.4], [-44.6, -30.4, 584, 597, 6.9], [-28, -24.8, 601.6, 614, 6.9],
    [-46.6, -32, 609, 618, 6.1], [-41, -35.4, 617, 630, 6.1], [-40.6, -34, 581, 584.4, 5.4],
  ] as const;
  for (const [x0, x1, z0, z1, top] of parts) {
    const ring = box(x0, x1, z0, z1);
    b.body(p.block, ring, top);
    for (const e of b.edges(ring)) b.clad(p.concretePale, e, top, top + 0.14, 0, e.length, 0.06, -0.03);
  }
  const front = b.face(box(-44.6, -30.4, 584, 597), -30.4, 590), g = b.ground(-29, 599);
  b.sign('Center for Molecular Genetics', front, front.length / 2, 5.2, 0.85, '#46484a', 0.05);
  const porch = b.face(box(-38, -27.6, 597, 613), -27.6, 599.4);
  const u = porch.dir[1] > 0 ? 2.3 : porch.length - 2.3;
  b.on(p.black, porch, u - 2, u + 2, g, g + 2.8, 0.01, 0.05);
  b.doors(porch, u, g, 1.9, 2.4, 0.06);
  b.on(p.block, porch, u - 2.1, u + 2.1, g + 2.8, g + 3.7, 0, 1.6);
}
