import type { FacadeBuilder, FacadeEdge } from '../facadeKit';
import { box, Build, type Ring } from './kit';

/** Umbrella column grid of the 1969 library, read off the LiDAR roof. */
const COLS = [35.9, 49.7, 63.5, 77.3, 91], ROWS = [610.4, 624, 637.6];
const HALF = [6.9, 6.8] as const;

/** Hypar umbrellas: three middle shells dome up as skylights, the rest dip to their column. */
const shellHeight = (cx: number, cz: number, domed: boolean) => (x: number, z: number) => {
  const s = Math.min(1, Math.abs(x - cx) / HALF[0]), t = Math.min(1, Math.abs(z - cz) / HALF[1]);
  const rise = 1 - (1 - s) * (1 - t);
  return domed ? 11.8 - 2.9 * rise : 6.2 + 2.6 * rise;
};

const soffit = (x: number, z: number) => {
  const near = (list: readonly number[], v: number) => list.reduce((a, c) => Math.abs(c - v) < Math.abs(a - v) ? c : a);
  return shellHeight(near(COLS, x), near(ROWS, z), false)(x, z) - 0.22;
};

/** The addition's flat roof folds up to a point at its south-west corner. */
const fold = (x: number, z: number) => 8.4 + 3.4 * Math.max(0, 1 - (x - 42.6) / 16.4 - (697.4 - z) / 20.5);

export const wongAvery: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p;
  COLS.forEach((x, i) => ROWS.forEach((z, j) => {
    const domed = j === 1 && i > 0 && i < 4, h = shellHeight(x, z, domed);
    b.shell(domed ? p.roofWhite : p.concreteDark, p.concrete, [x - HALF[0], x + HALF[0], z - HALF[1], z + HALF[1]], 10, 0.22, h);
    if (!domed) b.box(p.concrete, x, z, b.ground(x, z) - 1, 6.3, 0.75, 0.75);
  }));

  // Walls stand on the column lines, so the shells overhang by half a bay.
  const hall = box(COLS[0], COLS[4], ROWS[0], ROWS[2]), foot = b.foot(hall);
  b.blockRing(hall, foot, 8.6);
  for (const e of b.edges(hall)) {
    const head = (u: number) => soffit(...b.at(e, u) as [number, number]);
    const joined = e.normal[1] > 0.5, g = Math.max(-1.7, foot + 0.8);
    b.wall(p.glass, e, () => 3.4, head, -0.15, 0.1, 24);
    b.on(p.concreteDark, e, 0, e.length, foot, g + 1.5, -0.1, 0.3);
    const step = 13.75, n = Math.round(e.length / step);
    for (let i = 0; i < n; i++) {
      const u0 = e.length * i / n, u1 = e.length * (i + 1) / n;
      const [x] = b.at(e, (u0 + u1) / 2);
      if (joined && x > 43 && x < 81) continue;
      if (i % 2 === 0) { lattice(b, e, u0 + 0.4, u1 - 0.4, g + 1.5, 3.4); continue; }
      // Screens alternate with solid exposed-aggregate panels.
      b.on(p.aggregate, e, u0 + 0.4, u1 - 0.4, g + 1.5, 3.4, -0.1, 0.2);
      for (let k = 1; k < 4; k++) { const u = u0 + 0.4 + (u1 - u0 - 0.8) * k / 4; b.on(p.concretePale, e, u - 0.05, u + 0.05, g + 1.5, 3.4, 0.1, 0.03); }
    }
    b.on(p.aluminium, e, 0, e.length, 3.4, 3.52, -0.1, 0.24);
    for (let u = 1.7; u < e.length; u += 1.72) b.on(p.frame, e, u - 0.04, u + 0.04, 3.5, head(u), -0.06, 0.1);
  }

  addition(b);
  link(b);
  return b.done();
};

/** Precast screen of small repeated openings. */
function lattice(b: Build, e: FacadeEdge, u0: number, u1: number, y0: number, y1: number) {
  const p = b.p, m = 5, n = Math.round((u1 - u0) / 0.95), w = (u1 - u0) / n, h = (y1 - y0) / m;
  b.on(p.concreteDark, e, u0, u1, y0, y1, -0.15, 0.12);
  for (let j = 0; j <= m; j++) b.on(p.concretePale, e, u0, u1, y0 + j * h - 0.1, y0 + j * h + 0.1, -0.05, 0.24);
  for (let i = 0; i <= n; i++) for (let j = 0; j < m; j++) {
    const u = u0 + (i + (j % 2 ? 0.5 : 0)) * w;
    if (u < u1) b.on(p.concretePale, e, u - 0.22, u + 0.22, y0 + j * h, y0 + (j + 1) * h, -0.05, 0.3);
  }
}

/** Two glazed reading floors behind horizontal louvres, under the folded concrete roof. */
function addition(b: Build) {
  const p = b.p;
  const roof: Ring = [[42.6, 646], [81.2, 646], [81.2, 697.4], [59, 697.4], [42.6, 697.4], [42.6, 676.9]];
  const plan: Ring = [[59, 697.4], [42.6, 697.4], [42.6, 676.9]];
  b.sheet(p.concretePale, [[42.6, 646], [81.2, 646], [81.2, 697.4], [59, 697.4], [42.6, 676.9]], 0.45, () => 8.4);
  b.sheet(p.concretePale, plan, 0.45, fold);
  for (const e of b.edges(roof)) b.wall(p.concretePale, e, (u) => fold(...b.at(e, u) as [number, number]) - 0.5, (u) => fold(...b.at(e, u) as [number, number]) + 0.12, -0.35, 0.4, 8);
  b.box(p.roofWhite, 62.5, 668, 8.4, 8.44, 33, 42);
  b.solar(57, 663, 8.45, 15, 34);
  b.solar(72, 675, 8.45, 9, 20);
  b.box(p.unit, 70, 654, 8.4, 9.6, 8, 10);

  const walls = box(45, 78.8, 645.4, 694.8), foot = b.foot(walls);
  b.prism(p.roofWhite, p.glass, walls, foot, 7.95);
  b.blockRing(walls, foot, 8);
  for (const e of b.edges(walls)) {
    if (e.normal[1] < -0.5) continue;
    const head = (u: number) => fold(...b.at(e, u) as [number, number]) - 0.45;
    const g = foot + 0.9;
    b.wall(p.glassPale, e, () => 5.2, head, 0, 0.06, 20);
    b.on(p.concreteDark, e, 0, e.length, foot, g + 0.35, 0, 0.25);
    b.on(p.concretePale, e, 0, e.length, 1.55, 2.0, 0, 0.12);
    const n = Math.round(e.length / 1.55);
    for (let i = 0; i <= n; i++) {
      const u = Math.min(e.length - 0.05, Math.max(0.05, e.length * i / n));
      b.on(p.aluminium, e, u - 0.05, u + 0.05, g, head(u), 0.04, 0.16);
      if (i % 2 === 0) b.on(p.aluminium, e, u - 0.04, u + 0.04, g + 0.4, 5.3, 0.2, 0.55);
    }
    // Louvres wrap the reading floors; clear glass runs above them to the soffit.
    for (let y = g + 0.7; y < 5.3; y += 0.46) b.on(p.aluminium, e, -0.6, e.length + 0.6, y, y + 0.055, 0.42, 0.34);
    b.on(p.aluminium, e, -0.7, e.length + 0.7, 5.25, 5.36, 0.1, 0.8);
  }
}

/** Glass entrance hall between the two halves, with its steel canopy facing the mall. */
function link(b: Build) {
  const p = b.p, hall = box(40.6, 46, 637.8, 646.2), foot = b.foot(hall), g = b.ground(38.5, 642);
  b.prism(p.roofWhite, p.glass, hall, foot, 7.4);
  const e = b.face(hall, 40.6, 642);
  b.block(e, foot, 7);
  b.uprights(p.frame, e, foot, 7.4, 1.4, 0.09, 0.14);
  b.courses(p.frame, e, g + 3, 7.4, 1.45, 0.09, 0.14);
  b.doors(e, e.length / 2, g, 4.4, 2.5, 0.06);
  const [x, z] = b.at(e, e.length / 2, 2.2);
  b.box(p.steel, x, z, g + 3.25, g + 3.6, 4.6, 7.4);
  b.box(p.frame, x, z, g + 3.15, g + 3.25, 4.2, 7);
  for (const dz of [-3.2, 3.2]) b.bar(p.steel, [x - 1.6, g + 3.6, z + dz], [40.6, g + 5.8, z + dz], 0.07);
  b.sign('Biomedical Library', e, e.length / 2, g + 3.95, 0.75, '#3b3e40', 4.3, '600 92px Arial, sans-serif');
}
