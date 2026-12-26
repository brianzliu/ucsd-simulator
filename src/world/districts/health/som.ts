import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { box, Build, offsetRing, type Ring } from './kit';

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

/** Stein Clinical Research: a faceted laboratory wing, an open drum and a low clinic. No photograph found. */
export const stein: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p;
  const wing: Ring = [[339.3, 580.7], [328, 586], [324, 585.6], [321.8, 578], [317.7, 569.2], [311.4, 559.6], [313.4, 556.2], [320.3, 552.8], [324.8, 546.7], [334.5, 543.9], [345.6, 542.8], [350.7, 550.8], [353.9, 556.8], [358.4, 568.9], [356.2, 572.6], [346, 577.6]];
  const circle = (r: number): Ring => Array.from({ length: 20 }, (_, i) => [346 + Math.cos(i * Math.PI / 10) * r, 591.4 + Math.sin(i * Math.PI / 10) * r] as const);
  const clinic = box(326.4, 364.2, 603, 616.6);
  const parts: Array<[Ring, number, Array<[number, number]>]> = [
    [wing, 14.1, [[-3, -1], [1.3, 3.3], [5.6, 7.6], [9.9, 11.9]]], [clinic, 9.6, [[-3, -1], [1.3, 3.3], [5.6, 7.6]]],
  ];
  for (const [ring, top, rows] of parts) {
    const foot = b.body(p.glassDark, ring, top);
    for (const e of b.edges(ring)) b.openings(p.sand, e, foot, top + 0.4, { rows, bay: 3.8, pier: 1.4, end: 1, frame: p.frame, lites: 2 });
  }
  const drum = circle(10.8), foot = b.foot(drum);
  b.prism(p.sand, p.sand, drum, foot, 19.2, [circle(9.6)]);
  b.prism(p.roof, p.sand, circle(9.7), foot, 9.8);
  b.blockRing(drum, foot, 19);
  for (const e of b.edges(drum)) for (const y of [-2.8, 1.4, 5.6, 9.9, 14.1]) b.on(p.glassDark, e, 0.9, e.length - 0.9, y, y + 2.1, -0.02, 0.06);
  for (const y of [9.2, 18.4]) for (const e of b.edges(drum)) b.on(p.concretePale, e, -0.1, e.length + 0.1, y, y + 0.35, 0, 0.18);
  b.plant(p.unit, box(327, 343, 555, 571), 14.1, 2.2);
  const door = b.face(clinic, 345, 616.6);
  b.doors(door, door.length / 2, b.ground(345, 618.5), 3.4, 2.5, 0.32);
  b.on(p.concretePale, door, door.length / 2 - 3, door.length / 2 + 3, b.ground(345, 618.5) + 2.9, b.ground(345, 618.5) + 3.2, 0.3, 2.4);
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

/** Single-storey School of Medicine cottages: shingled skirt roofs rising to a flat plant well. */
const COTTAGES: Record<string, { ring: Ring; eave: number; ridge: number; door: PlanPoint }> = {
  osm_school_of_medicine_building_1_31844239: { ring: [[311.4, 658], [327.3, 657.6], [327.3, 663.5], [336.3, 663.5], [336.3, 685], [333.5, 693.3], [311.6, 693.3]], eave: -0.6, ridge: 2.8, door: [312.4, 675.6] },
  osm_school_of_medicine_building_2_31816463: { ring: [[320.6, 627.8], [341.8, 627.5], [349.2, 634.2], [349.2, 642.5], [342.2, 649.4], [319.6, 649.6], [315, 641.4], [315, 632.2]], eave: -0.4, ridge: 2.9, door: [331, 648.6] },
  osm_school_of_medicine_building_4_31818737: { ring: [[350.4, 659], [377.8, 660.2], [378, 676.5], [368.2, 676.5], [366, 689.6], [357.6, 690.2], [357.5, 703.5], [338.4, 703.7], [338.6, 689.8], [345.2, 685.8]], eave: -1, ridge: 2.4, door: [364, 660.5] },
  osm_medical_genetics_31816878: { ring: box(356.8, 382.4, 628.5, 655), eave: -0.7, ridge: 2.7, door: [357.7, 641.7] },
};

const cottage: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p, { ring, eave, ridge } = COTTAGES[context.spec.id];
  const walls = offsetRing(ring, -0.9), foot = b.body(p.glassDark, walls, eave);
  for (const e of b.edges(walls)) b.openings(p.sand, e, foot, eave, { rows: e.length > 5 ? [[eave - 2.2, eave - 0.75]] : [], bay: 3.4, pier: 1.5, end: 1.1, depth: 0.2 });
  const eaves = offsetRing(ring, 0.2), mid = offsetRing(ring, -3.2), well = offsetRing(ring, -3.6);
  b.skirt(p.shingle, eaves, mid, eave, ridge);
  b.skirt(p.shingle, mid, well, ridge, ridge - 0.9);
  b.prism(p.roofWhite, p.roofWhite, well, ridge - 1.1, ridge - 0.85);
  for (const e of b.edges(eaves)) b.on(p.wood, e, 0, e.length, eave - 0.22, eave + 0.05, -0.1, 0.1);
  const [x, z] = ring.reduce(([sx, sz], [px, pz]) => [sx + px / ring.length, sz + pz / ring.length], [0, 0]);
  b.box(p.unit, x, z, ridge - 0.9, ridge + 0.5, 3.4, 2.4);
  const door = b.face(walls, ...COTTAGES[context.spec.id].door), [dx, dz] = b.at(door, door.length / 2, 1);
  b.doors(door, door.length / 2, b.ground(dx, dz), 1.9, 2.1, 0.22);
  return b.done();
};

export const cottages = Object.fromEntries(Object.keys(COTTAGES).map((id) => [id, cottage]));
