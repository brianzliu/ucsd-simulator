import type { FacadeBuilder } from '../facadeKit';
import { box, Build, type Ring } from './kit';

/** Medical Teaching Facility: a plain precast laboratory block linked to a low brick-clad teaching wing. */
export const medicalTeaching: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p;
  const north = box(190.6, 221.6, 534.6, 588), south = box(191.2, 221.9, 600.3, 633.2), slot = box(201, 207.4, 602.5, 625.8);
  const nf = b.body(p.glassDark, north, 14.8);
  for (const e of b.edges(north)) {
    const long = e.length > 40;
    b.openings(p.sand, e, nf, 15.2, { rows: long ? [[-6, -4.4], [-1.2, 0.4], [2.9, 4.5], [7, 8.6], [11.1, 12.7]] : [[-1.2, 0.4], [7, 8.6]], bay: 5.9, pier: 2.4, end: 2.6, frame: p.frame, lites: 3, depth: 0.45 });
    b.uprights(p.concretePale, e, nf, 15.2, 5.9, 0.5, 0.35, 0.45);
  }
  const top = b.face(north, 206, 588);
  b.sign('School of Medicine', top, top.length * (top.dir[0] > 0 ? 0.24 : 0.76), 13.9, 0.9, '#55524d', 0.5);
  b.plant(p.sand, box(194, 218, 556, 584), 14.8, 2.5);
  b.body(p.sand, box(202, 211.6, 588, 600.3), 11);

  const sf = b.body(p.glassDark, south, 6.2, { holes: [slot] });
  const bands = [[-2.4, -1], [2.2, 3.1], [5.7, 7]] as const;
  for (const e of b.edges(south)) {
    b.on(p.brick, e, 0, e.length, sf, -2.2, 0, 0.3);
    for (const [y0, y1] of bands) { b.clad(p.brick, e, y0, y1, 0, e.length, 0.75); b.clad(p.concretePale, e, y1, y1 + 0.18, 0, e.length, 0.85); }
    b.uprights(p.brick, e, sf, 6, 7.4, 1.1, 0.6);
    b.uprights(p.charcoal, e, -1, 5.7, 1.24, 0.07, 0.12);
  }
  for (const e of b.court(slot)) for (const [y0, y1] of bands) b.on(p.brick, e, 0, e.length, y0, y1, 0, 0.3);
  b.box(p.paver, 204.2, 614.2, sf, -1.85, 6.4, 23.3);
  for (const z of [606, 611.5, 617, 622]) { b.box(p.rail, 204.2, z, -1.9, 0.9, 0.07, 0.07); b.cylinder(p.yellow, 204.2, z, 0.5, 1.1, 1.5, 0.08, 8); b.cylinder(p.steel, 204.2, z, -1.2, -1.12, 0.5); }
  const door = b.face(south, 191.2, 616);
  b.doors(door, door.length / 2, b.ground(189.5, 616.7), 4, 2.5, 0.62);
  b.plant(p.brick, box(210, 219, 604, 628), 6.2, 2);
  return b.done();
};

/** Central Research Services: plain two-level service building with docks on the low side. */
export const researchServices: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p;
  const ring: Ring = [[120.3, 827.9], [142.9, 828.2], [143.7, 889.1], [137.1, 888.9], [137.1, 892.1], [120.9, 892.1]];
  b.body(p.plaster, ring, 2.4, { roof: p.roofWhite });
  for (const e of b.edges(ring)) {
    b.clad(p.concretePale, e, 1.9, 2.8, 0, e.length, 0.2);
    if (e.length > 15) for (let u = 4; u < e.length - 4; u += 6.4) b.on(p.glassDark, e, u, u + 2.6, -2.6, -1, 0, 0.05);
  }
  const dock = b.face(ring, 120.6, 860), g = b.ground(118, 860);
  for (let i = 0; i < 6; i++) b.on(p.rib, dock, 8 + i * 8.4, 12 + i * 8.4, g + 0.9, g + 4.4, 0, 0.08);
  b.on(p.steel, dock, 5, dock.length - 6, g + 4.9, g + 5.2, 0, 3.4);
  const door = b.face(ring, 143.3, 858);
  b.doors(door, door.length / 2, b.ground(145, 858), 2.6, 2.4, 0.04);
  b.plant(p.unit, box(131, 142, 834, 884), 2.4, 3.2);
  return b.done();
};
