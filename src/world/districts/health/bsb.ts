import type { FacadeBuilder, FacadeEdge } from '../facadeKit';
import { box, Build, type Ring } from './kit';

const FLOORS = [-1.8, 2.3, 6.35, 10.4, 14.45];
const ROOF = 18.5;

/** Exposed-aggregate precast laboratories: arched slot windows, tall fins and a sculpted screen block. */
export const biomedicalSciences: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p;
  const main: Ring = box(124.6, 160.6, 515, 592), north = box(135, 148.3, 511.5, 517);
  const tall: Ring = box(124.2, 160, 592, 603.6);
  const podium: Ring = [[97.8, 639.9], [97.8, 606], [124, 606], [124, 603.6], [163.6, 603.6], [163.6, 666.4], [122, 666.4], [122, 639.9]];

  const foot = b.body(p.glassDark, main, ROOF);
  const rows = FLOORS.map((y): [number, number] => [y + 1.25, y + 2.95]);
  for (const e of b.edges(main)) {
    const side = Math.abs(e.normal[0]) > 0.5;
    b.openings(p.aggregate, e, foot, ROOF + 0.9, side
      ? { rows: e.normal[0] > 0 ? [[-5.2, -3.6], ...rows] : rows, bay: 2.2, pier: 1.12, end: 1.4, depth: 0.45, arch: true }
      : { rows: [], bay: 3, pier: 1, depth: 0.45 });
    if (!side) continue;
    for (const y of FLOORS.slice(1)) b.on(p.concretePale, e, 0, e.length, y - 0.32, y + 0.18, 0.45, 0.14);
    b.uprights(p.aggregate, e, foot, ROOF + 2.2, 15.4, 0.55, 1.25, 0.3);
  }
  b.prism(p.roof, p.aggregate, north, b.foot(north), 22.2);
  b.blockRing(north, b.foot(north), 22);

  const tallFoot = b.body(p.concreteDark, tall, 22.1);
  for (const e of b.edges(tall)) screen(b, e, tallFoot);

  const low = b.body(p.concrete, podium, 3.2, { roof: p.gravel });
  for (const e of b.edges(podium)) {
    b.clad(p.concretePale, e, 2.7, 3.5, 0, e.length, 0.35);
    if (e.length < 12 || e.normal[1] < -0.5) continue;
    b.openings(p.concrete, e, low, 2.7, { rows: [], bay: 3, pier: 1 });
    const at = e.normal[0] > 0 ? 0.2 : -5.2;
    for (let u = 3; u < e.length - 3; u += 4.4) b.on(p.glassDark, e, u, u + 1.5, at, at + 1.5, 0.27, 0.06);
  }
  // Loading dock doors on the service yard.
  const yard = b.face(podium, 122, 653);
  for (let i = 0; i < 4; i++) b.on(p.rib, yard, 4 + i * 5, 7.4 + i * 5, -6.4, -3, 0.3, 0.08);
  b.prism(p.roof, p.concrete, box(101, 114, 615, 628), 3, 4.8);
  b.prism(p.roof, p.concrete, box(135.6, 149, 606, 625.6), 3, 11.5);
  b.solar(142.3, 615.5, 11.5, 10, 17);
  b.solar(143, 646, 3.3, 38, 25);

  // Rooftop plant trench between two photovoltaic fields.
  b.box(p.charcoal, 142, 553, ROOF, ROOF + 0.25, 4.6, 72);
  for (let z = 520; z < 588; z += 3.4) b.box(z % 2 > 1 ? p.unit : p.rail, 142, z, ROOF, ROOF + 1.9 + (z % 3) * 0.5, 2.6, 2.2);
  for (const x of [139.2, 144.8]) b.box(p.aggregate, x, 553, ROOF, ROOF + 1.5, 0.25, 73);
  for (const x of [130, 153.6]) for (const z of [532, 561]) b.solar(x, z, ROOF, 4.2, 26);

  annex(b);
  entrance(b);
  return b.done();
};

/** Interlocking precast blocks standing proud of a dark recess. */
function screen(b: Build, e: FacadeEdge, foot: number) {
  const p = b.p, y0 = e.normal[1] < 0 ? 19 : 4.4, y1 = 21.4;
  b.clad(p.aggregate, e, foot, y0, 0, e.length, 0.35);
  b.clad(p.aggregate, e, y1, 22.7, 0, e.length, 0.45);
  for (const u of [0, e.length - 0.6]) b.clad(p.aggregate, e, y0, 23.3, u, u + 0.6, 0.7);
  if (e.normal[1] < 0) return;
  const n = Math.round((e.length - 1.2) / 1.25), w = (e.length - 1.2) / n, m = Math.round((y1 - y0) / 0.95), h = (y1 - y0) / m;
  for (let j = 0; j <= m; j++) b.on(p.concretePale, e, 0.6, e.length - 0.6, y0 + j * h - 0.1, y0 + j * h + 0.1, 0, 0.26);
  for (let j = 0; j < m; j++) for (let i = 0; i <= n; i++) {
    const u = 0.6 + i * w + (j % 2 ? w / 2 : 0);
    if (u > e.length - 0.7) continue;
    b.on(p.concretePale, e, Math.max(0.6, u - w * 0.26), Math.min(e.length - 0.6, u + w * 0.26), y0 + j * h, y0 + (j + 1) * h, 0, 0.42);
    b.on(p.aggregate, e, Math.max(0.6, u - w * 0.4), Math.min(e.length - 0.6, u + w * 0.4), y0 + j * h, y0 + (j + 0.42) * h, 0, 0.34);
  }
}

/** Low research annex south of the podium, stepped with the hill. Its elevations are not photographed. */
function annex(b: Build) {
  const p = b.p, hall = box(116.2, 157.3, 666.4, 686.8), front = box(112.6, 161.2, 686.8, 695);
  b.body(p.concrete, hall, 2.2, { roof: p.gravel });
  const foot = b.body(p.concrete, front, 0.5, { roof: p.gravel });
  const e = b.face(front, 137, 695);
  b.openings(p.concrete, e, foot, 0.5, { rows: [], bay: 4, pier: 2 });
  for (let u = 3; u < e.length - 3; u += 4.7) b.on(p.glassDark, e, u, u + 2.4, -2.4, -0.8, 0.28, 0.05);
  b.box(p.glassGreen, 137, 687.6, 0.5, 2.3, 46, 1.5);
  b.uprights(p.copperDark, b.run([114, 688.4], [160, 688.4]), 0.5, 2.4, 1.6, 0.1, 0.1);
  b.box(p.copperDark, 137, 687.6, 2.3, 2.45, 46.4, 1.8);
  for (const [x, z, w, d, h] of [[130, 673, 9, 8, 2.4], [140.6, 671, 6, 6, 2.6], [122.6, 671, 5, 4, 1.6]] as const) b.box(p.unit, x, z, 2.2, 2.2 + h, w, d);
}

/** Deep precast arch over the west entrance, with raking beams behind it. */
function entrance(b: Build) {
  const p = b.p, g = b.ground(110, 597);
  const e = b.run([111.2, 588.6], [111.2, 606.2]).normal[0] < 0 ? b.run([111.2, 588.6], [111.2, 606.2]) : b.run([111.2, 606.2], [111.2, 588.6]);
  const rise = (u: number) => g + 2.7 + 1.35 * (1 - ((u - e.length / 2) / (e.length / 2)) ** 2);
  b.wall(p.aggregate, e, rise, () => g + 6.1, 0, 0.7, 20);
  for (const u of [0, e.length]) {
    const [x, z] = b.at(e, u, 0.35);
    b.mass(p.aggregate, x, z, g - 1, g + 7, 1.5, 0.95, e.yaw + Math.PI / 2);
  }
  b.box(p.aggregate, 118, 597.4, g + 5.3, g + 5.7, 13, 16.6);
  for (let i = 0; i < 5; i++) b.bar(p.aggregate, [111, g + 4.4, 591 + i * 3.2], [124, g + 4.9, 591 + i * 3.2], 0.4, 0.8);
  const back = b.face(box(124.2, 160, 592, 603.6), 124.2, 598);
  b.on(p.glassDark, back, 1.2, back.length - 1.2, g, g + 3.4, 0.36, 0.06);
  b.doors(back, back.length / 2, g, 4.2, 2.6, 0.42);
  b.sign('Biomedical Sciences', e, e.length * 0.38, g + 5.1, 0.95, '#55524d', 0.74, '600 92px Georgia, serif');
}
