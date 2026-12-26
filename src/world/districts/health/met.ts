import type { FacadeBuilder } from '../facadeKit';
import { box, Build, type Ring } from './kit';

const ROOF = 10.6;

/** Medical Education and Telemedicine: a floating roof with glass fins on the lawn and a red courtyard. */
export const medicalEducation: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p;
  const plan: Ring = box(243, 297.8, 634.4, 687), court = box(255.5, 270.5, 652, 669);
  const foot = b.body(p.glassDark, plan, ROOF - 0.5, { holes: [court] });
  const g = -2.9;

  // White roof plane oversailing the mall side.
  b.prism(p.roofWhite, p.white, box(236.6, 298.6, 633, 687.8), ROOF - 0.5, ROOF + 0.25, [court]);
  b.box(p.concretePale, 239.9, 660.4, ROOF - 0.62, ROOF - 0.5, 6.4, 54);

  const west = b.run([237.4, 634.6], [237.4, 686.6]).normal[0] < 0 ? b.run([237.4, 634.6], [237.4, 686.6]) : b.run([237.4, 686.6], [237.4, 634.6]);
  const y0 = 0.9, bays = 11, step = west.length / bays;
  for (let i = 0; i <= bays; i++) {
    const [x, z] = b.at(west, i * step, -0.35);
    b.box(p.white, x, z, y0 - 0.2, ROOF - 0.5, 0.3, 0.55, 0);
    b.box(p.white, 240.2, z, y0 - 0.2, y0 + 0.15, 5.6, 0.24);
  }
  for (const y of [y0, y0 + 3.1, y0 + 6.2]) b.on(p.white, west, 0, west.length, y - 0.1, y + 0.16, -0.25, 0.22);
  for (let u = 0.32; u < west.length; u += 0.62) b.on(p.veil, west, u - 0.26, u + 0.26, y0 - 0.25, ROOF - 0.9, 0.05 + (Math.round(u / 0.62) % 3) * 0.05, 0.03);
  b.uprights(p.steel, west, y0 - 0.1, ROOF - 0.9, step / 3, 0.05, 0.05, 0.02);

  // Recessed glazed ground floor behind round concrete columns.
  const front = b.face(plan, 243, 660);
  b.uprights(p.charcoal, front, foot, ROOF - 0.6, 1.63, 0.07, 0.14);
  b.courses(p.charcoal, front, g + 3.4, ROOF - 0.6, 3.1, 0.35, 0.16);
  for (let i = 1; i < bays; i += 2) { const [x, z] = b.at(west, i * step, -3.4); b.cylinder(p.concrete, x, z, g - 1, y0, 0.3); b.collide(x, z, g, y0, 0.6, 0.6); }
  b.doors(front, front.length * 0.5, b.ground(241, 660), 6, 2.8, 0.15);
  b.sign('Medical Education & Telemedicine', front, front.length * 0.5, y0 - 0.6, 0.55, '#f4f3ee', 0.24);

  // South: dark horizontal louvres. East and north: concrete with ribbon windows (not photographed).
  const south = b.face(plan, 270, 687);
  b.uprights(p.charcoal, south, foot, ROOF - 0.5, 3, 0.14, 0.7, 0, 0, south.length * 0.5);
  b.courses(p.charcoal, south, g + 0.4, ROOF - 0.7, 0.34, 0.07, 0.45, 0.25, 0, south.length * 0.5);
  b.clad(p.red, south, foot, ROOF - 0.5, south.length * 0.5, south.length, 0.3);
  for (const [x, z] of [[297.8, 660], [270, 634.4]] as const) {
    b.openings(p.concrete, b.face(plan, x, z), foot, ROOF - 0.5, { rows: [[-1.8, 0.4], [2.6, 4.6], [6.4, 8.4]], bay: 5, pier: 1.2, frame: p.frame, lites: 3 });
  }

  for (const e of b.court(court)) {
    for (const y of [1.0, 5.2, 9.4]) b.on(p.concretePale, e, 0, e.length, y, y + 0.5, 0, 0.3);
    const glazed = Math.abs(e.normal[0]) > 0.5;
    if (glazed) b.uprights(p.charcoal, e, foot, ROOF - 0.6, 1.9, 0.08, 0.14);
    else for (const [a, c] of [[foot, 1], [1.5, 5.2], [5.7, 9.4]] as const) b.on(p.red, e, 0, e.length, a, c, 0, 0.16);
    for (const y of [1.5, 5.7]) b.on(p.balustrade, e, 0, e.length, y, y + 1.05, 0.9, 0.03), b.on(p.concretePale, e, 0, e.length, y - 0.3, y, 0, 0.95);
  }
  b.box(p.paving, 263, 660.5, foot, -2.6, 15, 17);
  for (const [z, a, c] of [[656, -2.6, 1.2], [658.4, 1.2, 5.4]] as const) b.bar(p.concretePale, [259, a, z], [267.5, c, z], 1.8, 0.35);

  for (const [x, z, w, d] of [[271, 645.5, 12, 7], [285, 654.5, 6, 9], [265, 676, 10, 6]] as const) b.box(p.unit, x, z, ROOF, 13.5, w, d);
  return b.done();
};
