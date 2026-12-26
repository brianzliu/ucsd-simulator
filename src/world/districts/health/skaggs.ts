import type { FacadeBuilder } from '../facadeKit';
import { box, Build, type Ring } from './kit';

const ROOF = 14.9;
const FLOORS = [-4.5, 0.4, 5.1, 9.8];

/** Skaggs School of Pharmacy: white panelled frame, louvred curtain wall and a double-skin road front. */
export const skaggs: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p;
  const plan: Ring = [[165.6, 724.6], [176, 724.4], [176, 720.9], [180.6, 720.9], [184, 738.9], [192.6, 739.1], [192.8, 800.5], [189.2, 800.8], [189, 807.8], [163.4, 807.9], [163.3, 798.4], [165.6, 798.4]];
  const foot = b.body(p.glass, plan, ROOF);
  const face = (x: number, z: number) => b.face(plan, x, z);

  // Mall front: a curtain wall held in a white frame, angled over the sunken court.
  const front = face(182.3, 730), len = front.length;
  const along = (u0: number, u1: number): [number, number] => front.dir[1] > 0 ? [u0, u1] : [len - u1, len - u0];
  const [g0, g1] = along(0.9, len - 0.3);
  b.clad(p.plaster, front, -0.9, 0.7, 0, len, 0.35);
  b.clad(p.plaster, front, 14.1, ROOF + 0.5, 0, len, 0.35);
  b.clad(p.plaster, front, foot, ROOF + 0.5, ...along(0, 0.9), 0.35);
  b.uprights(p.steel, front, 0.7, 14.1, 1.45, 0.07, 0.2, 0, g0, g1);
  b.courses(p.aluminium, front, 0.8, 14, 0.42, 0.04, 0.05, 0.03, g0, g1);
  for (const y of [5, 9.6]) b.on(p.white, front, g0, g1, y, y + 0.4, 0, 0.26);
  const g = b.ground(186, 734), [c0, c1] = along(4.5, len - 0.2);
  b.on(p.charcoal, front, c0, c1, -1.15, -0.8, 0.3, 2.6);
  b.uprights(p.charcoal, front, foot, -1.1, 1.45, 0.08, 0.16, 0, g0, g1);
  b.sign('Pharmaceutical Sciences', front, (along(2, 11)[0] + along(2, 11)[1]) / 2, -0.35, 0.85, '#5f5d55', 0.42, '500 92px Georgia, serif');
  b.doors(front, (along(11, 14.6)[0] + along(11, 14.6)[1]) / 2, g, 3.6, 2.6, 0.1);
  // Light court below the entrance, guarded by glass.
  const rail: Ring = [[181.4, 712.6], [191.8, 712.6], [191.8, 728.4], [183.4, 728.4]];
  for (const e of b.edges(rail)) {
    if (e.normal[0] < -0.9) continue;
    const y = b.ground(...(b.at(e, e.length / 2, 1.2) as [number, number]));
    b.on(p.concretePale, e, 0, e.length, foot, y + 0.15, -0.1, 0.25);
    b.on(p.balustrade, e, 0, e.length, y + 0.15, y + 1.15, 0, 0.04);
    b.on(p.steel, e, 0, e.length, y + 1.15, y + 1.21, -0.02, 0.08);
    b.collide(...b.at(e, e.length / 2) as [number, number], foot, y + 1.2, e.length, 0.3, e.yaw);
  }

  for (const [x, z] of [[170, 724.5], [176, 722.6], [178.3, 720.9]] as const) b.clad(p.plaster, face(x, z), foot, ROOF + 0.5);
  for (const y of FLOORS.slice(1)) b.on(p.glassBlue, face(170, 724.5), 3, 6.5, y + 0.9, y + 3.2, 0.27, 0.06);

  // Courtyard wing: white panel and a blue glass corner at the end, balcony bays above an arcade.
  const end = face(188.3, 739), outer = end.dir[0] > 0 ? [4.4, end.length] : [0, end.length - 4.4], inner = end.dir[0] > 0 ? [0, 4.4] : [end.length - 4.4, end.length];
  b.clad(p.plaster, end, foot, ROOF + 0.4, inner[0], inner[1], 0.3);
  b.on(p.glassBlue, end, outer[0], outer[1], FLOORS[1], ROOF, 0, 0.12);
  b.on(p.charcoal, end, outer[0], outer[1], foot, FLOORS[1] - 0.4, 0, 0.1);
  b.uprights(p.steel, end, FLOORS[1], ROOF, 2, 0.09, 0.2, 0, outer[0], outer[1]);
  for (const y of [FLOORS[1] - 0.4, 5, 9.7, ROOF - 0.2]) b.on(p.steel, end, outer[0], outer[1], y, y + 0.4, 0, 0.26);

  const east = face(192.5, 770);
  b.clad(p.rib, east, 0.1, 1.2, 0, east.length, 0.4);
  const n = 13, step = east.length / n, [s0, s1] = east.dir[1] > 0 ? [0, step * 2] : [east.length - step * 2, east.length];
  b.on(p.slate, east, s0, s1, 0.1, ROOF, 0, 1.52);
  b.courses(p.charcoal, east, 0.3, ROOF, 0.4, 0.05, 0.03, 1.52, s0, s1);
  for (const y of FLOORS.slice(1)) b.on(p.glassDark, east, s0 + 1.6, s1 - 1.6, y + 2, y + 2.5, 1.52, 0.05);
  for (const y of FLOORS.slice(1)) {
    b.on(p.steel, east, 0, east.length, y - 0.25, y + 0.1, 0, 1.5);
    b.on(p.slate, east, 0, east.length, y + 0.1, y + 1.15, 1.35, 0.08);
    b.courses(p.aluminium, east, y + 3, y + 4.2, 0.24, 0.06, 0.6, 0.85);
    b.uprights(p.frame, east, y, y + 4.6, 1.6, 0.08, 0.12);
  }
  b.on(p.steel, east, -0.3, east.length + 0.3, ROOF, ROOF + 0.3, -0.3, 2);
  for (let i = 0; i <= n; i++) {
    if (i * step < s0 + 0.2 || i * step > s1 - 0.2) b.on(p.steel, east, i * step - 0.14, i * step + 0.14, 0.1, ROOF, 1.3, 0.24);
    const [x, z] = b.at(east, Math.min(east.length - 0.3, Math.max(0.3, i * step)), 1.4);
    b.mass(p.concretePale, x, z, b.ground(x, z) - 0.8, 0.15, 0.5, 0.5);
  }
  const back = b.ground(194, 770);
  b.on(p.concretePale, east, 0, east.length, foot, back + 0.6, 0, 0.2);
  b.uprights(p.frame, east, back, 0, 2.2, 0.1, 0.14);
  b.doors(east, east.length / 2, back, 3.6, 2.5, 0.12);

  // Road front: tall blue double skin with staggered dark slots over a concrete base.
  const west = face(165.6, 761), v0 = 1.6, v1 = 13.2;
  b.on(p.concrete, west, 0, west.length, foot, -3.6, 0, 0.2);
  b.on(p.concrete, west, 0, west.length, -0.4, v0, 0, 0.35);
  b.uprights(p.concrete, west, foot, v0, 7.3, 0.7, 0.45);
  b.on(p.glassBlue, west, 0.6, west.length - 0.6, v0, v1, 0.35, 0.5);
  b.on(p.glassPale, west, 0.6, west.length - 0.6, v1, ROOF + 0.6, 0.35, 0.45);
  for (const y of [v0, 4.6, 8.9, v1]) b.on(p.steel, west, 0.6, west.length - 0.6, y - 0.05, y + 0.08, 0.35, 0.6);
  b.uprights(p.frame, west, v0, ROOF + 0.6, 1.45, 0.05, 0.08, 0.85, 0.6, west.length - 0.6);
  for (let i = 0, u = 2; u < west.length - 2; i++, u += 1.45) {
    if (i % 2) b.on(p.charcoal, west, u - 0.2, u + 0.2, 9.1, 12.4, 0.82, 0.08);
    else b.on(p.charcoal, west, u - 0.2, u + 0.2, 4.9, 8.2, 0.82, 0.08);
  }
  const wg = b.ground(163.5, 745);
  b.doors(west, west.length - 14, wg, 4, 2.6, 0.2);
  for (const [x, z] of [[163.4, 803], [164.5, 798.4], [189, 804.3], [191, 800.7]] as const) b.clad(p.plaster, face(x, z), foot, ROOF + 0.4);
  b.openings(p.plaster, face(176, 807.9), foot, ROOF + 0.4, { rows: FLOORS.map((y): [number, number] => [y + 1.1, y + 2.9]), bay: 5, pier: 3.2, end: 3 });

  // Plant screen with the school's name facing the road.
  const screen = box(170, 187, 743, 797);
  b.plant(p.rib, screen, ROOF, 3.2);
  b.courses(p.aluminium, b.face(screen, 170, 770), ROOF, ROOF + 3.2, 0.4, 0.06, 0.06);
  b.sign('Skaggs School of Pharmacy & Pharmaceutical Sciences', b.face(screen, 170, 770), 18, ROOF + 2, 1.1, '#5c6163', 0.1, '500 92px Georgia, serif');
  b.prism(p.roof, p.plaster, box(163.6, 173, 798.6, 805), ROOF, 18);
  return b.done();
};
