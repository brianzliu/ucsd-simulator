import type { FacadeBuilder, FacadeEdge } from '../facadeKit';
import { box, Build, type Ring } from './kit';

/** Court paving, upper gallery, and the level both timber galleries carry their roof. */
const COURT = -1.52, UPPER = 2.35, ROOF = 6.4;
const NORTH: Ring = box(190.6, 221.6, 534.6, 585.4);
/** The low wing around its open court. The rooms stand 2.4 m behind the court galleries. */
const WEST: Ring = [[191.6, 600.7], [200.6, 600.7], [200.6, 628.2], [203, 628.2], [203, 632.8], [191.6, 632.8]];
const EAST: Ring = [[211.6, 600.7], [221.5, 600.7], [221.5, 632.8], [209.2, 632.8], [209.2, 628.2], [211.6, 628.2]];
const PLAN: Ring = box(191.2, 221.9, 600.3, 633.2), SLOT: Ring = box(203, 209.2, 604.6, 627.6);

/** Medical Teaching Facility (Robert Mosher and Roy Drew, 1978): a concrete block and a redwood wing with galleries round a court. */
export const medicalTeaching: FacadeBuilder = (context) => {
  const b = new Build(context);
  northBlock(b);
  timberWing(b);
  return b.done();
};

function northBlock(b: Build) {
  const p = b.p, foot = b.body(p.glassDark, NORTH, 14.6);
  const floors = [UPPER, 6.45, 10.65], plan = box(190.6, 221.6, 534.6, 588);
  b.prism(p.gravel, p.concrete, plan, 14.1, 15);
  for (const e of b.edges(NORTH)) {
    if (e.normal[1] > 0.9) continue;
    const long = e.length > 40;
    b.openings(p.concrete, e, foot, 15.4, {
      rows: long ? [[-0.4, 1.2], [3.5, 5.3], [7.7, 9.5], [11.9, 13.7]] : [[3.5, 5.3], [7.7, 9.5], [11.9, 13.7]],
      bay: long ? 6.3 : 7.2, pier: long ? 1.7 : 3.4, end: 3.4, frame: p.bronzeFrame, lites: 4, depth: 0.5,
    });
    for (const y of floors) b.on(p.concretePale, e, 0, e.length, y - 0.5, y - 0.4, 0.5, 0.06);
  }
  // Open galleries on the south front, with a solid bay at the east end.
  const front = b.run([190.6, 588], [221.6, 588]), solid = 21.6, bays = 5;
  b.on(p.concrete, front, solid, front.length, foot, 15.4, -2.6, 2.6);
  b.block(front, foot, 15.4, solid, front.length);
  b.on(p.concrete, front, 0, solid, 13.6, 15.4, -2.6, 2.6);
  for (const y of floors) {
    b.on(p.concrete, front, 0, solid, y - 0.45, y, -2.6, 2.6);
    // The first gallery opens onto the two bridges.
    for (const [u0, u1] of y === UPPER ? [[0, 12], [14.6, 19.8]] : [[0, solid]]) {
      b.on(p.concrete, front, u0, u1, y - 0.75, y + 0.55, -0.35, 0.3);
      b.guard(p.rail, [190.6 + u0, y + 0.5, 587.85], [190.6 + u1, y + 0.5, 587.85], { step: 0.2, height: 0.62 });
    }
    b.on(p.timber, b.run([190.6, 585.4], [212, 585.4]), 0, 21, y, y + 1.1, 0, 0.06);
    b.on(p.timber, b.run([190.6, 585.4], [212, 585.4]), 0, 21, y + 2.5, y + 3.2, 0, 0.06);
  }
  b.collide(201.4, 586.7, UPPER - 0.45, UPPER, solid, 2.6, 0, true);
  for (let i = 0; i <= bays; i++) {
    const x = 191.05 + (solid - 0.9) * i / bays;
    b.mass(p.concrete, x, 587.65, foot, 13.7, 0.8, 0.8);
  }
  const back = b.run([190.6, 585.4], [221.6, 585.4]);
  b.doors(back, 16, b.ground(206.6, 587), 3.2, 2.5);
  b.uprights(p.bronzeFrame, back, foot, 13.6, 1.4, 0.07, 0.08, 0, 0, solid);
  // The service yard is a floor lower on the west side.
  const yard = b.face(NORTH, 190.6, 560), y = b.ground(188.6, 562);
  for (const u of [12, 18, 24]) b.on(p.rib, yard, u, u + 4, y + 0.1, y + 3.6, 0.42, 0.12);
  // Laboratory plant behind a dark ribbed screen.
  const screen = box(195, 217.5, 568.5, 583.5);
  b.plant(p.rib, screen, 15, 2.5);
  for (const e of b.edges(screen)) b.on(p.charcoal, e, 0, e.length, 15, 17.5, 0, 0.1);
  for (const [x, z, w, d, h] of [[199, 545, 3.4, 5, 1.6], [207, 552, 4.4, 3, 2], [214, 543, 2.6, 4.4, 1.5], [203, 560, 5, 2.4, 1.4]] as const) b.box(p.unit, x, z, 15, 15 + h, w, d);
}

function timberWing(b: Build) {
  const p = b.p, foot = Math.min(b.foot(WEST), b.foot(EAST));
  for (const ring of [WEST, EAST]) {
    b.prism(p.soffit, p.glassDark, ring, foot, 5.9);
    b.blockRing(ring, foot, ROOF);
  }
  b.prism(p.brownRoof, p.timber, PLAN, 5.9, ROOF, [SLOT]);
  b.prism(p.soffit, p.soffit, PLAN, 5.8, 5.9, [SLOT]);
  // Walkable upper gallery round the court, joined by a bridge at each end.
  const decks = [[200.6, 203, 604.6, 627.6], [209.2, 211.6, 604.6, 627.6], [200.6, 211.6, 600.3, 604.6], [203, 209.2, 627.6, 633.2]] as const;
  for (const [x0, x1, z0, z1] of decks) {
    const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
    b.mass(p.concretePale, x, z, UPPER - 0.35, UPPER, x1 - x0, z1 - z0, 0, true);
    b.box(p.soffit, x, z, UPPER - 0.42, UPPER - 0.35, x1 - x0, z1 - z0);
  }

  const boards = (e: FacadeEdge, out = 0, depth = 0.14) => {
    for (const [y0, y1] of [[1.55, 2.6], [4.95, 6.45]]) b.on(p.timber, e, 0, e.length, y0, y1, out, depth);
    for (const y of [2.6, 6.45]) b.on(p.timber, e, 0, e.length, y, y + 0.14, out - 0.06, depth + 0.14);
    b.on(p.bronzeFrame, e, 0, e.length, 1.48, 1.55, out, depth + 0.03);
  };
  const posts = (e: FacadeEdge, inset = 0.12) => {
    const n = Math.max(1, Math.round(e.length / 3.7));
    for (let i = 0; i <= n; i++) {
      const [x, z] = b.at(e, Math.min(e.length - 0.16, Math.max(0.16, e.length * i / n)), -inset);
      b.mass(p.timber, x, z, foot, 5.9, 0.3, 0.3, e.yaw);
    }
  };
  // Court fronts: boards, posts, pickets and dark glazing behind.
  const rail = UPPER + 0.02;
  for (const e of b.court(SLOT)) {
    boards(e, -0.1);
    if (e.length > 10) posts(e);
    const [u0, u1] = [[0, 0], [e.length, 0]].map(([u]) => b.at(e, u, -0.2));
    const stair = e.normal[1] > 0.9;
    // The stair arrives in the north bridge on its east side.
    if (stair) b.guard(p.rail, [203, rail, u0[1]], [206.9, rail, u0[1]]);
    else b.guard(p.rail, [u0[0], rail, u0[1]], [u1[0], rail, u1[1]]);
  }
  for (const [a, z] of [[203, 602.4], [209.2, 602.4]] as const) b.mass(p.timber, a, z, foot, 5.9, 0.3, 0.3);
  for (const [x, sign] of [[200.6, 1], [211.6, -1]] as const) {
    const wall = sign > 0 ? b.run([x, 628.2], [x, 600.7]) : b.run([x, 600.7], [x, 628.2]);
    b.uprights(p.timber, wall, foot, 5.8, 3.7, 0.22, 0.12);
    b.uprights(p.bronzeFrame, wall, foot, 5.8, 1.23, 0.06, 0.09);
    for (const y of [COURT, UPPER]) {
      b.on(p.timber, wall, 0, wall.length, y, y + 0.75, 0, 0.05);
      b.on(p.bronzeFrame, wall, 0, wall.length, y + 2.2, y + 2.28, 0, 0.09);
      for (const u of [5.5, 16.6, 23.9]) b.doors(wall, u, y, 1.9, 2.2, 0.1);
    }
  }
  // Paved court with a stair to the bridge and square seats round the trees.
  b.prism(p.paving, p.concretePale, box(200.6, 211.6, 600.4, 633.6), -2.4, COURT);
  b.collide(206.1, 617, -2.4, COURT, 11, 33.2, 0, true);
  b.stair(p.concretePale, [208, COURT, 611.8], [208, UPPER, 604.7], 1.7, true);
  for (const x of [207.12, 208.88]) b.guard(p.rail, [x, COURT, 611.8], [x, UPPER, 604.7], { step: 0.2 });
  for (const z of [607.4, 616.2, 622.6]) {
    const x = 205;
    for (const [dx, dz, w, d] of [[0, -0.85, 2.2, 0.5], [0, 0.85, 2.2, 0.5], [-0.85, 0, 0.5, 1.2], [0.85, 0, 0.5, 1.2]] as const) b.mass(p.timber, x + dx, z + dz, COURT + 0.3, COURT + 0.44, w, d);
    b.box(p.bronzeFrame, x, z, COURT, COURT + 0.3, 1.5, 1.5);
    b.shrub(x, z, 0.95, 3, COURT + 0.4);
  }
  b.mass(p.rail, 207.4, 619.6, COURT, COURT + 0.05, 0.7, 0.7);
  b.box(p.rail, 207.4, 619.6, COURT, COURT + 2.5, 0.06, 0.06);
  b.cylinder(p.yellow, 207.4, 619.6, COURT + 2.1, COURT + 2.6, 1.35, 0.06, 8);
  b.cylinder(p.steel, 207.4, 619.6, COURT + 0.7, COURT + 0.75, 0.5);

  // Street fronts.
  for (const e of b.edges(PLAN)) {
    const [south, north] = [e.normal[1] > 0.9, e.normal[1] < -0.9];
    if (south) {
      // Boarded front, open in the middle to the court.
      for (const [u0, u1] of [[0, 11.8], [18, e.length]] as const) {
        b.on(p.timber, e, u0, u1, foot, 6.45, -0.42, 0.44);
        b.block(e, foot, ROOF, u0, u1);
      }
      b.on(p.timber, e, 11.8, 18, 1.75, 2.45, -0.3, 0.32);
      b.on(p.timber, e, 11.8, 18, 5.2, 6.45, -0.3, 0.32);
      b.guard(p.rail, [203, UPPER, 633], [209.2, UPPER, 633]);
      b.on(p.timber, e, -0.1, e.length + 0.1, 6.45, 6.6, -0.42, 0.56);
      b.sign('Medical Teaching Facility', e, 24.4, 0.9, 0.85, '#f3f0e8', 0.05);
      continue;
    }
    if (north) {
      for (const [u0, u1] of [[0, 10.3], [21.3, e.length]] as const) {
        b.on(p.timber, e, u0, u1, foot, 6.45, -0.42, 0.44);
        b.block(e, foot, ROOF, u0, u1);
      }
      b.on(p.timber, e, 10.3, 21.3, 1.55, UPPER, 0, 0.14);
      b.on(p.timber, e, 10.3, 21.3, 4.95, 6.45, 0, 0.14);
      for (const [x0, x1] of [[200.7, 202.6], [205.2, 210.4]]) b.guard(p.rail, [x0, UPPER, 600.45], [x1, UPPER, 600.45]);
      continue;
    }
    boards(e);
    b.block(e, foot, ROOF);
    b.uprights(p.timber, e, foot, 5, 3.66, 0.3, 0.34, -0.3);
    b.uprights(p.bronzeFrame, e, foot, 5, 1.22, 0.06, 0.1, -0.36);
    // Ribbon glass over corrugated metal panels, some of them louvred.
    for (const y of [foot, UPPER + 0.25]) {
      const top = y === foot ? -0.7 : UPPER + 1.1;
      b.on(p.corrugated, e, 0, e.length, y, top, -0.38, 0.14);
      b.courses(p.steel, e, Math.max(y, -2.6), top, 0.14, 0.05, 0.05, -0.24);
    }
  }
  // Timber boxes hide the fans on the roof.
  for (const [x0, x1] of [[194, 200], [212, 218]]) {
    b.prism(p.unit, p.timber, box(x0, x1, 621, 631), ROOF, ROOF + 1.5);
    b.box(p.unit, (x0 + x1) / 2, 611, ROOF, ROOF + 1, 1.8, 3);
  }
  // Roofed bridges to the concrete block, clear of the trees between them.
  for (const [x0, x1] of [[202.6, 205.2], [210.4, 212.2]] as const) {
    const x = (x0 + x1) / 2, w = x1 - x0;
    b.mass(p.concretePale, x, 594.15, UPPER - 0.4, UPPER, w, 12.3, 0, true);
    b.box(p.brownRoof, x, 594.15, 5.9, ROOF, w + 0.3, 12.3);
    for (const s of [x0, x1]) {
      b.box(p.timber, s, 594.15, 1.6, 2.5, 0.14, 12.3);
      b.box(p.timber, s, 594.15, 5.1, 6.45, 0.14, 12.3);
      b.guard(p.rail, [s, UPPER, 588.1], [s, UPPER, 600.2]);
      for (const z of [591, 597]) b.mass(p.timber, s, z, foot, 5.9, 0.3, 0.3);
    }
  }
}
