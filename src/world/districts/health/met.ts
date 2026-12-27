import type { FacadeBuilder } from '../facadeKit';
import { box, Build, type Ring } from './kit';

const ROOF = 10.6;
/** Paving of the passage and the court, and the two gallery levels. */
const G = -2.6, SECOND = 1.9, THIRD = 6;

/** Medical Education and Telemedicine: a floating roof with glass fins on the lawn, over a passage into a red courtyard. */
export const medicalEducation: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p;
  const court = box(253, 270.5, 653, 669.5);
  /** The passage from the lawn runs into the court between two glazed pavilions. */
  const plan: Ring = [[243, 634.4], [297.8, 634.4], [297.8, 687], [243, 687], [243, 666], [253, 666], [253, 669.5], [270.5, 669.5], [270.5, 653], [253, 653], [253, 646], [243, 646]];
  const foot = b.body(p.glassDark, plan, ROOF - 0.5), y0 = 0.9;
  b.prism(p.white, p.glassDark, box(243, 253, 646, 666), y0 - 0.1, ROOF - 0.5);
  b.collide(248, 656, y0 - 0.1, ROOF - 0.5, 10, 20);

  // White roof plane oversailing the mall side.
  b.prism(p.roofWhite, p.white, box(236.6, 298.6, 633, 687.8), ROOF - 0.5, ROOF + 0.25, [court]);
  b.box(p.concretePale, 239.9, 660.4, ROOF - 0.62, ROOF - 0.5, 6.4, 54);

  const west = b.run([237.4, 634.6], [237.4, 686.6]), bays = 11, step = west.length / bays;
  for (let i = 0; i <= bays; i++) {
    const [x, z] = b.at(west, i * step, -0.35);
    b.box(p.white, x, z, y0 - 0.2, ROOF - 0.5, 0.3, 0.55, 0);
    b.box(p.white, 240.2, z, y0 - 0.2, y0 + 0.15, 5.6, 0.24);
  }
  for (const y of [y0, y0 + 3.1, y0 + 6.2]) b.on(p.white, west, 0, west.length, y - 0.1, y + 0.16, -0.25, 0.22);
  for (let u = 0.32; u < west.length; u += 0.62) b.on(p.veil, west, u - 0.26, u + 0.26, y0 - 0.25, ROOF - 0.9, 0.05 + (Math.round(u / 0.62) % 3) * 0.05, 0.03);
  b.uprights(p.steel, west, y0 - 0.1, ROOF - 0.9, step / 3, 0.05, 0.05, 0.02);
  b.sign('MEDICAL EDUCATION AND TELEMEDICINE', west, west.length * 0.42, y0 + 0.5, 1.05, '#ffffff', 0.26);

  // Glazed front behind square concrete columns.
  const face = b.run([243, 634.4], [243, 687]);
  b.uprights(p.black, face, y0, ROOF - 0.6, 1.1, 0.07, 0.32);
  b.courses(p.charcoal, face, y0, ROOF - 0.6, 3.1, 0.4, 0.16);
  for (const [z0, z1] of [[634.4, 646], [666, 687]] as const) {
    const pavilion = b.run([243, z0], [243, z1]);
    b.uprights(p.charcoal, pavilion, foot, y0, 1.63, 0.07, 0.14);
    b.on(p.charcoal, pavilion, 0, pavilion.length, G - 0.4, G + 0.15, 0, 0.12);
  }
  for (const e of [b.run([243, 646], [253, 646]), b.run([253, 666], [243, 666])]) {
    b.uprights(p.charcoal, e, foot, y0, 1.63, 0.07, 0.12);
    b.on(p.charcoal, e, 0, e.length, G + 2.5, G + 2.62, 0, 0.12);
    b.doors(e, e.length / 2, G, 3.4, 2.5, 0.1);
  }
  for (let i = 1; i < bays; i++) for (const x of i > 2 && i < 7 ? [240.8, 251.6] : [240.8]) b.mass(p.concrete, x, 634.6 + i * step, G - 2, y0 - 0.1, 0.6, 0.6);

  // South: dark horizontal louvres. East and north: concrete with ribbon windows (not photographed).
  const south = b.face(plan, 270, 687);
  b.uprights(p.charcoal, south, foot, ROOF - 0.5, 3, 0.14, 0.7, 0, 0, south.length * 0.5);
  b.courses(p.charcoal, south, -2.5, ROOF - 0.7, 0.34, 0.07, 0.45, 0.25, 0, south.length * 0.5);
  b.clad(p.red, south, foot, ROOF - 0.5, south.length * 0.5, south.length, 0.3);
  for (const [x, z] of [[297.8, 660], [270, 634.4]] as const) {
    b.openings(p.concrete, b.face(plan, x, z), foot, ROOF - 0.5, { rows: [[-1.8, 0.4], [2.6, 4.6], [6.4, 8.4]], bay: 5, pier: 1.2, frame: p.frame, lites: 3 });
  }

  // Paving, then curtain walls with amber spandrels on three sides of the court and red panels on the east.
  for (const [x, z, w, d] of [[246.6, 656, 12.8, 20], [261.75, 661.25, 17.5, 16.5]] as const) b.mass(p.paving, x, z, Math.min(foot, G - 1), G, w, d, 0, true);
  b.mass(p.concretePale, 239.4, 656, G - 1.4, G - 0.24, 1.6, 20, 0, true);
  const [x0, x1, z0, z1] = [253, 270.5, 653, 669.5];
  for (const [e, low] of [[b.run([x0, z0], [x1, z0]), G], [b.run([x1, z1], [x0, z1]), G], [b.run([x0, z1], [x0, z0]), y0]] as const) {
    b.uprights(p.black, e, low, ROOF - 0.5, 1.46, 0.08, 0.16);
    for (const y of [SECOND, THIRD]) { b.on(p.orange, e, 0, e.length, y - 0.75, y - 0.1, 0, 0.06); for (const dy of [-0.8, -0.08, 2.4]) b.on(p.black, e, 0, e.length, y + dy, y + dy + 0.07, 0, 0.14); }
    if (low === G) b.doors(e, e.length * 0.35, G, 2, 2.4, 0.12);
  }
  const red = b.run([x1, z1], [x1, z0]).normal[0] < 0 ? b.run([x1, z1], [x1, z0]) : b.run([x1, z0], [x1, z1]);
  b.on(p.red, red, 0, red.length, G, ROOF - 0.5, 0, 0.1);
  for (let u = 1.65; u < red.length; u += 1.65) b.on(p.black, red, u - 0.015, u + 0.015, G, ROOF - 0.5, 0.1, 0.012);
  for (const y of [G, SECOND, THIRD]) b.doors(red, red.length / 2, y, 2, 2.3, 0.12);

  const guard = (from: readonly [number, number, number], to: readonly [number, number, number]) => {
    b.bar(p.balustrade, [from[0], from[1] + 0.5, from[2]], [to[0], to[1] + 0.5, to[2]], 0.03, 0.95);
    b.bar(p.wood, [from[0], from[1] + 1.05, from[2]], [to[0], to[1] + 1.05, to[2]], 0.07);
    b.fence(from, to);
  };
  // Galleries, joined by a stair in the north corner of the court.
  const edge = 268.4, half = 3.95;
  for (const y of [SECOND, THIRD]) {
    b.mass(p.concretePale, (edge + x1) / 2, (z0 + z1) / 2, y - 0.32, y, x1 - edge, z1 - z0, 0, true);
    guard([edge + 0.05, y, 657.9], [edge + 0.05, y, z1]);
  }
  guard([edge + 0.05, THIRD, z0], [edge + 0.05, THIRD, 655.9]);
  b.stair(p.concretePale, [260.6, G, 656.9], [edge, SECOND, 656.9], 1.8, true);
  b.stair(p.concretePale, [edge, SECOND, 654.6], [264.8, half, 654.6], 1.8, true);
  b.mass(p.concretePale, 263.8, 655.75, half - 0.3, half, 2, 4.1, 0, true);
  b.stair(p.concretePale, [264.8, half, 656.9], [edge, THIRD, 656.9], 1.8, true);
  guard([260.6, G, 657.85], [edge, SECOND, 657.85]);
  guard([260.6, G, 655.95], [264.8, G + (4.2 / 7.8) * 4.5, 655.95]);
  guard([edge, SECOND, 655.7], [264.8, half, 655.7]);
  guard([264.8, half, 657.85], [edge, THIRD, 657.85]);
  guard([262.85, half, 653.7], [262.85, half, 657.8]);
  guard([262.85, half, 657.8], [264.8, half, 657.8]);
  b.mass(p.concrete, 263.8, 654.4, G, half - 0.3, 0.45, 0.45);

  // An olive in a round bed with a curved bench.
  b.cylinder(p.concretePale, 259, 663.6, G, G + 0.42, 2, 2, 28);
  b.cylinder(p.wood, 259, 663.6, G + 0.42, G + 0.5, 2.06, 2.06, 28);
  b.cylinder(p.soil, 259, 663.6, G + 0.5, G + 0.56, 1.5, 1.5, 20);
  for (const yaw of [0, Math.PI / 4]) b.collide(259, 663.6, G, G + 0.5, 3.2, 3.2, yaw);
  for (const [dx, dz] of [[-0.35, 0.1], [0.3, -0.15]]) b.bar(p.bronzeFrame, [259 + dx * 0.3, G + 0.5, 663.6 + dz], [259 + dx * 1.6, G + 1.9, 663.6 + dz * 2], 0.16);
  b.shrub(259, 663.6, 1.55, 2.8, G + 1.35);

  for (const [x, z, w, d] of [[275, 644, 12, 7], [285, 654.5, 6, 9], [265, 677, 10, 6]] as const) b.box(p.unit, x, z, ROOF, 13.5, w, d);
  return b.done();
};
