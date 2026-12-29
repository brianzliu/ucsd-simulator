import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import * as THREE from 'three';
import { box, Build, type Openings, type Ring } from './kit';

type Rect = readonly [x0: number, x1: number, z0: number, z1: number];
type Side = 'n' | 'e' | 's' | 'w';

/** One hipped or shed roof. Sides not listed end in a gable wall. Slopes are rise over run. */
interface Slope { rect: Rect; sides: Partial<Record<Side, number>> }

interface Cottage {
  /** Outer walls, half a metre to a metre inside the eaves. */
  walls: Ring;
  eave: number;
  roofs: Slope[];
  /** Flat plant wells sunk into the shingles. */
  wells: ReadonlyArray<{ rect: Rect; floor: number; top: number }>;
  units: ReadonlyArray<readonly [x: number, z: number, w: number, d: number, h: number]>;
  windows: Pick<Openings, 'bay' | 'pier' | 'lites'>;
  door: { at: PlanPoint; width: number };
  sign: string;
}

/** Keeps the part of a convex polygon where `f` is positive. `f` must be linear. */
function clip(poly: PlanPoint[], f: (x: number, z: number) => number): PlanPoint[] {
  const out: PlanPoint[] = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length], fa = f(...a as [number, number]), fb = f(...b as [number, number]);
    if (fa >= 0) out.push(a);
    if (fa * fb < 0) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  });
  return out;
}

/** What is left of a convex polygon outside a rectangle, in convex pieces. */
function outside(poly: PlanPoint[], [x0, x1, z0, z1]: Rect): PlanPoint[][] {
  const pieces: PlanPoint[][] = [];
  let rest = poly;
  for (const f of [(x: number) => x - x0, (x: number) => x1 - x, (_: number, z: number) => z - z0, (_: number, z: number) => z1 - z]) {
    pieces.push(clip(rest, (x, z) => -f(x, z)));
    rest = clip(rest, f);
  }
  return pieces.filter((piece) => piece.length > 2);
}

const away: Record<Side, (r: Rect) => (x: number, z: number) => number> = {
  n: (r) => (_, z) => z - r[2], s: (r) => (_, z) => r[3] - z, w: (r) => (x) => x - r[0], e: (r) => (x) => r[1] - x,
};

/** Shingled slopes, their wells cut out, as one sheet. */
function roof(b: Build, { eave, roofs, wells }: Cottage) {
  const pos: number[] = [];
  for (const { rect: r, sides } of roofs) {
    const planes = (Object.entries(sides) as Array<[Side, number]>).map(([side, slope]) => { const d = away[side](r); return (x: number, z: number) => d(x, z) * slope; });
    const height = (x: number, z: number) => eave + Math.min(...planes.map((plane) => plane(x, z)));
    planes.forEach((plane, i) => {
      const facet = planes.reduce<PlanPoint[]>((poly, other, j) => i === j ? poly : clip(poly, (x, z) => other(x, z) - plane(x, z)), box(...r));
      const parts = wells.reduce<PlanPoint[][]>((list, well) => list.flatMap((poly) => outside(poly, well.rect)), [facet]);
      for (const part of parts) for (let k = 1; k < part.length - 1; k++) {
        const tri = [part[0], part[k], part[k + 1]], area = (tri[1][1] - tri[0][1]) * (tri[2][0] - tri[0][0]) - (tri[1][0] - tri[0][0]) * (tri[2][1] - tri[0][1]);
        const up = area > 0 ? tri : [tri[0], tri[2], tri[1]];
        for (const [x, z] of up) pos.push(x, eave + plane(x, z), z);
        // The underside makes the roof cast a shadow.
        for (const [x, z] of [...up].reverse()) pos.push(x, eave + plane(x, z) - 0.05, z);
      }
    });
    // Gable ends, boarded like the walls.
    for (const e of b.edges(box(...r))) {
      const side: Side = Math.abs(e.normal[0]) > 0.5 ? e.normal[0] > 0 ? 'e' : 'w' : e.normal[1] > 0 ? 's' : 'n';
      if (sides[side] === undefined) b.wall(b.p.redwood, e, () => eave - 0.1, (u) => height(...b.at(e, u) as [number, number]), -0.06, 0.05, 16);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  geometry.computeVertexNormals();
  b.geometry(b.p.shingle, geometry);
  for (const { rect, floor, top } of wells) {
    b.prism(b.p.roofWhite, b.p.roofWhite, box(...rect), floor - 0.1, floor);
    for (const e of b.edges(box(...rect))) {
      b.on(b.p.panel, e, -0.05, e.length + 0.05, floor, top, -0.14, 0.16);
      b.on(b.p.bronzeFrame, e, -0.08, e.length + 0.08, top, top + 0.06, -0.18, 0.24);
    }
  }
}

const inset = ([x0, x1, z0, z1]: Rect, d: number): Rect => [x0 - d, x1 + d, z0 - d, z1 + d];

/*
 * Roof plans are traced on the aerial and their heights read off the 2014 LiDAR. No photograph of the walls was
 * found, so they follow the boarded single-storey building that stood beside them in the 2000 planning study.
 */
const hip = (n = 0.52, e = n, s = n, w = n) => ({ n, e, s, w });
const COTTAGES: Record<string, Cottage> = {
  osm_school_of_medicine_building_1_31844239: {
    walls: [[315.6, 658.6], [326.6, 658.6], [326.6, 663.8], [333.3, 663.8], [333.3, 670.4], [335.3, 670.4], [335.3, 684.6], [333, 684.6], [333, 692.3], [312.2, 692.3], [312.2, 664.6], [315.6, 664.6]],
    eave: -0.7,
    roofs: [
      { rect: [311.2, 336.4, 664.4, 693.3], sides: { e: 0.5, s: 0.5, w: 0.37 } },
      { rect: [314.7, 327.4, 657.6, 665], sides: { n: 0.44 } },
      { rect: [327, 334.3, 662.8, 670.6], sides: { n: 0.42, e: 0.42 } },
    ],
    wells: [{ rect: [320, 330.1, 664.5, 686.6], floor: 0.95, top: 2.75 }],
    units: [[325.4, 667.6, 1.9, 1.3, 1.1], [327.5, 673, 1.8, 1.4, 1.2], [322, 677.2, 1.8, 1.6, 1.3], [327.8, 682.2, 1.7, 1.3, 1.1], [323.4, 676, 1.2, 1.4, 0.4], [323.4, 681.6, 1, 1.2, 0.4], [325.2, 681.6, 1, 1.2, 0.4]],
    windows: { bay: 2.7, pier: 1.2, lites: 2 }, door: { at: [330.6, 663.8], width: 1.9 }, sign: 'Building 1',
  },
  osm_school_of_medicine_building_2_31816463: {
    walls: [[320.4, 628.9], [326.9, 628.9], [326.9, 631.4], [328.6, 631.4], [328.6, 628.9], [341.3, 628.9], [341.3, 635], [348.4, 635], [348.4, 641.9], [341.3, 641.9], [341.3, 648.8], [328.7, 648.8], [328.7, 646.4], [326.7, 646.4], [326.7, 648.8], [320.4, 648.8], [320.4, 641.2], [316, 641.2], [316, 633], [320.4, 633]],
    eave: -0.75,
    roofs: [
      { rect: [319.6, 342, 627.8, 649.9], sides: { n: 0.51, s: 0.51 } },
      { rect: [341.9, 349.3, 634.1, 642.9], sides: { e: 0.47 } },
      { rect: [315, 319.7, 632.1, 642.1], sides: { w: 0.55 } },
    ],
    wells: [{ rect: [319.7, 341.9, 634.8, 643], floor: 1.6, top: 2.95 }, { rect: [326.9, 328.6, 627.5, 631.4], floor: -0.9, top: -0.8 }, { rect: [326.7, 328.7, 646.4, 650.2], floor: -0.9, top: -0.8 }],
    units: [[336, 637.3, 1.9, 1.3, 1.2], [332, 636, 0.7, 1.4, 0.5], [332, 640.4, 0.7, 1.2, 0.5], [336.4, 639.6, 1.4, 0.5, 0.4], [322.4, 638.6, 0.5, 0.5, 0.9]],
    windows: { bay: 2.2, pier: 1.05 }, door: { at: [327.7, 646.4], width: 1.6 }, sign: 'Building 2',
  },
  osm_school_of_medicine_building_4_31818737: {
    walls: [[339.4, 690.7], [343.4, 690.7], [343.4, 687], [346.2, 687], [346.2, 676.5], [348, 676.5], [348, 671], [351.2, 671], [351.2, 659.7], [359.2, 659.7], [359.2, 661.2], [377, 661.2], [377, 675.6], [367.3, 675.6], [367.3, 685.3], [365, 685.3], [365, 688.8], [356.7, 688.8], [356.7, 702.7], [339.4, 702.7]],
    eave: -1.05,
    roofs: [
      { rect: [350.3, 378, 660.2, 676.5], sides: hip() }, { rect: [350.3, 366, 660.2, 689.7], sides: hip() }, { rect: [350.3, 360, 658.7, 690], sides: hip() },
      { rect: [347, 368.2, 670, 686.1], sides: hip() }, { rect: [345.3, 366, 675.6, 689.7], sides: hip() }, { rect: [342.5, 366, 686.1, 689.7], sides: hip() },
      { rect: [342.5, 357.6, 686.1, 703.6], sides: hip() }, { rect: [338.4, 357.6, 689.8, 703.6], sides: hip() }, { rect: [347, 378, 670, 676.5], sides: hip() },
    ],
    wells: [
      { rect: [356.1, 369.6, 666.3, 671.9], floor: 0.9, top: 2.9 }, { rect: [359, 361.6, 671.9, 684], floor: 1.7, top: 3.5 }, { rect: [349, 354, 692, 698.6], floor: 0.6, top: 2.4 },
    ],
    units: [[358.4, 669, 2.3, 2.4, 1.6], [363.6, 668.8, 1.2, 1.2, 1.3], [367.6, 669, 2, 4.6, 1.5], [360.2, 674.2, 1.4, 4.6, 0.9], [360.4, 681, 1.4, 1.6, 1.2], [350.9, 695.4, 2, 4.4, 1.3], [352.9, 693.4, 0.9, 1.6, 0.8]],
    windows: { bay: 3.1, pier: 1.5, lites: 2 }, door: { at: [343.4, 688.8], width: 1.9 }, sign: 'Building 4',
  },
  osm_medical_genetics_31816878: {
    walls: box(357.6, 381.4, 629.4, 654.1),
    eave: -0.75, roofs: [{ rect: [356.7, 382.4, 628.5, 655], sides: hip(0.53) }],
    wells: [{ rect: [363.6, 374.6, 635.2, 646.6], floor: 1.3, top: 2.95 }, { rect: [374.6, 378, 635.2, 639.8], floor: 1.3, top: 2.95 }],
    units: [[366, 638, 1.8, 1.8, 1.4], [368.3, 636.4, 1.2, 2.2, 0.9], [370.6, 636.4, 1.2, 2.2, 0.9], [371.2, 639.4, 1.8, 1.1, 1.5], [366.6, 642.4, 2, 1.4, 1.5], [366.4, 644.8, 1, 1.4, 1.4], [370, 644.6, 1.4, 1.4, 1.4], [369.4, 642, 1.2, 1.6, 0.6], [373.4, 636.4, 1.6, 0.9, 1.1]],
    windows: { bay: 3.4, pier: 1.3, lites: 2 }, door: { at: [357.6, 641.7], width: 2 }, sign: 'Medical Genetics',
  },
};

const cottage: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p, c = COTTAGES[context.spec.id], { walls, eave, door } = c;
  const foot = b.body(p.glassDark, walls, eave - 0.05);
  const entry = b.edges(walls).reduce((best, e) => {
    const near = (w: typeof e) => Math.hypot(Math.max(0, Math.abs((door.at[0] - w.a[0]) * w.dir[0] + (door.at[1] - w.a[1]) * w.dir[1] - w.length / 2) - w.length / 2), (door.at[0] - w.a[0]) * w.normal[0] + (door.at[1] - w.a[1]) * w.normal[1]);
    return near(e) < near(best) ? e : best;
  });
  const u = (door.at[0] - entry.a[0]) * entry.dir[0] + (door.at[1] - entry.a[1]) * entry.dir[1], [dx, dz] = b.at(entry, u, 1), g = b.ground(dx, dz);
  for (const e of b.edges(walls)) {
    const [mx, mz] = b.at(e, e.length / 2, 0.6), low = Math.max(foot + 0.4, b.ground(mx, mz));
    const rows: Array<[number, number]> = e.length > 3.4 ? [[Math.max(low + 0.85, eave - 1.75), eave - 0.42]] : [];
    b.openings(p.redwood, e, foot, eave, { rows, ...c.windows, end: 0.9, depth: 0.16, frame: p.bronzeFrame });
    if (rows.length) for (const y of rows[0]) b.on(p.bronzeFrame, e, 0.8, e.length - 0.8, y - 0.05, y + 0.05, 0.1, 0.11);
    b.clad(p.concrete, e, foot, low + 0.16, 0, e.length, 0.2);
  }
  // Boarded soffit, rafter tails, gutter and downpipes.
  for (const [i, { rect }] of c.roofs.entries()) {
    b.prism(p.redwood, p.bronzeFrame, box(...inset(rect, -0.02)), eave - 0.09 - i * 0.006, eave - 0.03, c.wells.filter(({ top, rect: r }) => top < eave && r[0] > rect[0] && r[1] < rect[1]).map(({ rect: r }) => box(r[0], r[1], Math.max(r[2], rect[2] + 0.05), Math.min(r[3], rect[3] - 0.05))));
  }
  for (const { rect, sides } of c.roofs) for (const e of b.edges(box(...rect))) {
    const side: Side = Math.abs(e.normal[0]) > 0.5 ? e.normal[0] > 0 ? 'e' : 'w' : e.normal[1] > 0 ? 's' : 'n';
    if (sides[side] === undefined) continue;
    const [x, z] = b.at(e, e.length / 2, 0.3);
    if (c.roofs.some(({ rect: r }) => r !== rect && x > r[0] && x < r[1] && z > r[2] && z < r[3])) continue;
    const gap = c.wells.find(({ top, rect: r }) => top < eave && z > r[2] - 0.4 && z < r[3] + 0.4 && Math.abs(e.normal[1]) > 0.5);
    for (const [u0, u1] of gap ? [[0, 0], [0, 0]].map((_, i) => { const m = Math.abs((gap.rect[0] + gap.rect[1]) / 2 - e.a[0]); return i ? [m + 0.9, e.length] : [0, m - 0.9]; }) : [[0, e.length]]) {
      b.on(p.bronzeFrame, e, u0, u1, eave - 0.24, eave + 0.03, -0.03, 0.09);
      b.uprights(p.redwood, e, eave - 0.26, eave - 0.08, 1.2, 0.09, 0.85, -0.9, u0 + 0.1, u1 - 0.1);
    }
  }
  for (const e of b.edges(walls)) if (e.length > 6) for (const at of [0.3]) {
    const [x, z] = b.at(e, at, 0.26);
    b.box(p.bronzeFrame, x, z, b.ground(x, z) - 0.1, eave - 0.1, 0.09, 0.09);
  }
  roof(b, c);
  const wells = c.wells.filter(({ top }) => top > eave);
  for (const [x, z, w, d, h] of c.units) {
    const floor = wells.find(({ rect: r }) => x > r[0] && x < r[1] && z > r[2] && z < r[3])?.floor ?? eave;
    b.box(p.unit, x, z, floor + 0.12, floor + h, w, d);
    b.box(p.rail, x, z, floor + h, floor + h + 0.06, w * 0.55, d * 0.55);
  }

  // Entrance: a boarded surround, glazed doors, a concrete stoop and the name beside it.
  const half = door.width / 2;
  b.on(p.redwood, entry, Math.max(0, u - half - 0.25), Math.min(entry.length, u + half + 0.25), g - 0.2, eave, 0.12, 0.06);
  b.doors(entry, u, g + 0.06, door.width, 2.12, 0.18);
  const [sx, sz] = b.at(entry, u, 0.95);
  b.box(p.concretePale, sx, sz, g - 0.35, g + 0.05, door.width + (entry.length < 3 ? 0 : 1.6), 1.7, entry.yaw);
  // Beside a recessed door the name goes on the wall next to the recess.
  const plate = entry.length > 4 ? entry : b.edges(walls).filter((e) => e.length > 5 && e.normal[0] * entry.normal[0] + e.normal[1] * entry.normal[1] > 0.9)
    .reduce((best, e) => Math.min(Math.hypot(e.a[0] - dx, e.a[1] - dz), Math.hypot(e.b[0] - dx, e.b[1] - dz)) < Math.min(Math.hypot(best.a[0] - dx, best.a[1] - dz), Math.hypot(best.b[0] - dx, best.b[1] - dz)) ? e : best);
  const side = plate === entry ? (u + half + 3 < entry.length ? u + half + 1.5 : u - half - 1.5) : (Math.hypot(plate.a[0] - dx, plate.a[1] - dz) < Math.hypot(plate.b[0] - dx, plate.b[1] - dz) ? 1.6 : plate.length - 1.6);
  b.on(p.redwood, plate, side - 0.95, side + 0.95, g - 0.2, eave - 0.05, 0.12, 0.13);
  b.on(p.bronzeFrame, plate, side - 0.75, side + 0.75, g + 1.45, g + 1.8, 0.25, 0.03);
  b.sign(c.sign, plate, side, g + 1.625, 0.23, '#ece6d8', 0.29);
  return b.done();
};

export const cottages = Object.fromEntries(Object.keys(COTTAGES).map((id) => [id, cottage]));
