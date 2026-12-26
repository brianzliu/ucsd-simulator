import type { FacadeBuilder } from '../facadeKit';
import { box, Build, type Ring } from './kit';

const FLOORS = [-4.2, 1.4, 6.6, 11.8, 17];
const ROOF = 22.3;

/** Biomedical Research Facility II: a travertine portal around the atrium and a shaded laboratory wing. */
export const brf2: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p;
  const head: Ring = [[221.7, 717.7], [267.2, 717.6], [267.2, 727.2], [270.3, 727.2], [270.3, 735.5], [256.6, 735.5], [256.6, 748], [229.4, 748], [229.4, 724.6], [221.7, 724.6]];
  const labs = box(225.4, 256.2, 748, 808.4);
  const foot = b.body(p.glass, head, ROOF), labFoot = b.body(p.glass, labs, ROOF - 0.2);
  const at = (ring: Ring, x: number, z: number) => b.face(ring, x, z);

  // The great stone frame on the mall: two piers, a lintel, and stacked shelves down each side.
  b.mass(p.travertine, 225.6, 721.1, foot, ROOF + 0.4, 8.4, 7.2);
  b.box(p.travertine, 225.6, 736, 20.2, ROOF + 0.4, 8.4, 25);
  b.mass(p.travertine, 225.6, 747.4, foot, ROOF + 0.4, 8.4, 1.8);
  for (let y = -1.2; y < 20; y += 1.45) {
    b.box(p.concretePale, 222.7, 725.7, y, y + 0.14, 2.4, 2);
    b.box(p.concretePale, 223.2, 745.7, y, y + 0.14, 3, 1.6);
  }
  b.box(p.travertine, 221.9, 726.9, foot, ROOF, 0.6, 0.45);
  const atrium = at(head, 229.4, 736);
  b.uprights(p.frame, atrium, foot, 20.2, 1.55, 0.09, 0.24);
  b.courses(p.frame, atrium, -4, 20.2, 2.6, 0.12, 0.14);
  for (let z = 733; z < 744; z += 1.05) b.box(p.steel, 223, z, 5.9, 20.2, 0.6, 0.12);
  for (let z = 725; z < 746; z += 1.1) b.box(p.steel, 225.6, z, ROOF - 0.1, ROOF + 0.15, 7.6, 0.14);
  // Terrace hung over the entrance.
  b.box(p.wood, 225.4, 734.6, 5.1, 5.35, 8, 15.6);
  b.box(p.concretePale, 225.4, 734.6, 5.35, 5.85, 8.2, 15.8);
  b.box(p.balustrade, 221.4, 734.6, 5.85, 6.95, 0.05, 15.8);
  b.box(p.rail, 221.4, 734.6, 6.95, 7.02, 0.1, 15.8);
  b.box(p.wood, 227.6, 729, 9, 9.3, 3.6, 5);
  const g = b.ground(226, 736);
  b.mass(p.charcoal, 223.6, 740.6, g - 0.6, 5.1, 0.9, 1.6);
  b.doors(atrium, atrium.length / 2 + 1, g, 4.6, 2.8, 0.26);
  b.box(p.steel, 227.6, 736, g + 3.2, g + 3.4, 3.6, 7);

  // North face: dark upright fins with a notch window.
  const north = at(head, 244, 717.6);
  b.clad(p.travertine, north, foot, -0.6, 0, north.length, 0.35);
  b.on(p.charcoal, north, 0, north.length, -0.6, ROOF - 0.3, 0, 0.12);
  for (let u = 0.6; u < north.length; u += 1.15) b.on(p.aluminium, north, u - 0.05, u + 0.05, -0.6, ROOF + 0.7, 0.1, 0.75);
  for (const y of FLOORS.slice(1)) {
    b.on(p.travertine, north, 0, north.length, y - 0.4, y + 0.3, 0.1, 0.12);
    for (let u = 4; u < north.length - 3; u += 6.9) b.on(p.glassDark, north, u, u + 2.2, y + 0.8, y + 3.7, 0.12, 0.05);
  }
  for (const [x, z] of [[267.2, 722], [268.7, 727.2], [270.3, 731], [263, 735.5], [256.6, 742]] as const) {
    b.openings(p.travertine, at(head, x, z), foot, ROOF + 0.3, { rows: FLOORS.map((y): [number, number] => [y + 1.2, y + 3.4]), bay: 3.6, pier: 2, end: 1.6 });
  }

  // Laboratory wing: punched windows behind white steel shelves on both long sides.
  for (const x of [225.4, 256.2]) {
    const e = at(labs, x, 778), n = 17, step = e.length / n, lab = FLOORS.slice(1);
    b.openings(p.travertine, e, labFoot, ROOF + 0.2, { rows: [[-3.4, -0.4], ...lab.map((y): [number, number] => [y + 0.9, y + 3.5])], bay: step, pier: step * 0.5, end: step * 0.25, frame: p.frame, lites: 2 });
    for (const y of lab) {
      b.on(p.steel, e, 0, e.length, y + 4.05, y + 4.18, 0.3, 0.16);
      b.courses(p.steel, e, y + 4.1, y + 4.12, 1, 0.07, 1.9, 1.1);
      for (let k = 0; k < 5; k++) b.on(p.steel, e, 0, e.length, y + 4.1, y + 4.18, 0.6 + k * 0.5, 0.2);
    }
    b.uprights(p.steel, e, 1.2, ROOF - 1, step * 2, 0.12, 0.14, 2.9);
    for (let i = 0; i <= n; i += 2) for (const y of lab) b.on(p.steel, e, i * step - 0.05, i * step + 0.05, y + 4.0, y + 4.12, 0.3, 2.7);
  }
  const south = at(labs, 240, 808.4);
  b.openings(p.travertine, south, labFoot, ROOF + 0.2, { rows: FLOORS.map((y): [number, number] => [y + 1, y + 3.6]), bay: 4.4, pier: 2.4, end: 3 });

  b.plant(p.white, box(231, 253, 725, 747), ROOF, 4.2);
  b.plant(p.steel, box(233, 252, 752, 802), ROOF, 3.6);

  // Covered walk along the lawn.
  for (let z = 739; z <= 768; z += 4.8) for (const x of [217.6, 220.8]) b.box(p.steel, x, z, b.ground(x, z) - 0.4, 0.3, 0.14, 0.14);
  for (const x of [217.6, 220.8]) b.box(p.steel, x, 753.4, 0.15, 0.4, 0.16, 29.6);
  for (let z = 739; z <= 768; z += 0.6) b.box(p.steel, 219.2, z, 0.4, 0.5, 3.8, 0.12);
  return b.done();
};
