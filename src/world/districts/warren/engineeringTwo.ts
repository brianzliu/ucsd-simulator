import { edgesOf, type FacadeBuilder, type PlanPoint } from '../facadeKit';
import { Site } from './kit';

/** Campus survey outline (facility 6132): outer wall, then the octagonal courtyard, joined by the mall passage. */
const OUTER: PlanPoint[] = [
  [371.7, 9.5], [372.6, 9.5], [372.7, 13.7], [385.9, 26.9], [390.2, 26.9], [391.7, 28.3], [397.6, 28.3], [401.6, 24.1], [403.8, 26.3],
  [397.1, 33.2], [418.1, 53.8], [425, 46.7], [420.6, 42.4], [449.8, 12], [438.5, 0.9], [436.2, 1], [436.1, -3.5], [438.5, -3.5],
  [449.7, -15], [419.7, -44.4], [424.1, -49.1], [417.2, -55.9], [396.5, -35], [403.5, -28.3], [401.1, -26.1], [397, -30.1],
  [391.4, -30.2], [389.7, -28.6], [385.5, -28.5], [372.5, -15.1], [372.4, -10.7], [371.6, -10.8],
];
const COURT: PlanPoint[] = [
  [383.4, -7.5], [396.7, -21], [398.9, -18.9], [401.7, -21.7], [405.4, -21.7], [406.3, -22.5], [425.2, -3.9], [424.6, 0.7],
  [425.4, 1.5], [406.7, 20.5], [405.8, 19.8], [402, 19.9], [399.3, 17.2], [397.3, 19.2], [383.6, 6],
];
const PASS = [-4.4, 3.2] as const;
const TOP = 21.34;

export const engineeringTwo: FacadeBuilder = (c) => {
  const s = new Site(c);
  const { b, m } = s;
  const cream = m.masonry(0xf0e6d2);
  const ribbed = m.masonry(0xe2d9c7);
  const pink = m.masonry(0xf0b8a8, 0.6);
  const band = m.plain(0x8a7674, 0.6);
  const teal = m.glass(0x3f7276);
  const dark = m.plain(0x30383a, 0.5, 0.3);
  const steel = m.plain(0x8b979a, 0.5, 0.4);
  const roof = m.masonry(0xe0ddd4);
  const solar = m.plain(0x1c2a42, 0.25, 0.6);

  const body = s.ring([...OUTER, [371.6, PASS[0]], [383.4, PASS[0]], ...COURT, [383.5, PASS[1]], [371.7, PASS[1]]]);
  const foot = s.foot(body);
  b.prism([roof, teal], body, foot, TOP - 0.4);
  s.walls(body, foot, TOP);
  const rows = [[5.2, 7.6], [9.4, 11.8], [13.6, 16], [17.8, 20.2]] as const;
  for (const e of edgesOf(body)) {
    const x = (e.a[0] + e.b[0]) / 2 + c.origin.x;
    const z = (e.a[1] + e.b[1]) / 2 + c.origin.z;
    const court = x > 383.3 && x < 425.6 && z > -22.6 && z < 20.6 && Math.abs(x - 404.5) + Math.abs(z + 1) < 34;
    const passage = z > PASS[0] - 0.2 && z < PASS[1] + 0.2 && x > 371.8 && x < 383;
    if (passage) { s.solid(pink, e, foot, 9.2, 0, e.length, 0.2); continue; }
    s.windowWall(e, {
      y0: foot, y1: TOP + 0.35, wall: cream, frame: steel, bay: court ? 5.2 : 7.4, pier: court ? 0.7 : 1.3, lites: 4,
      rows: e.length > 6 ? court ? [[0.4, 3.4], ...rows] : rows : [], end: e.length > 20 ? 1.8 : 0.8,
    });
    // Ground storey is board-ribbed concrete that runs down the bank to the service yard.
    if (!court) {
      s.solid(ribbed, e, foot, 4.6, 0, e.length, 0.42);
      if (e.length > 6) for (let y = -4; y < 4.4; y += 0.5) b.onEdge(m.masonry(0xb9b09f), e, 0, e.length, y, y + 0.07, 0.42, 0.015);
    } else if (e.length > 12) for (const [, head] of rows) b.onEdge(steel, e, 0.8, e.length - 0.8, head, head + 0.07, 0.32, 0.6);
  }
  // Bridge over the passage carries the upper storeys of the portal block.
  s.box(cream, 377.6, (PASS[0] + PASS[1]) / 2, 9.1, TOP - 0.4, 11.6, PASS[1] - PASS[0] + 0.4);
  s.box(teal, 383.5, -0.6, 9.6, 20, 0.3, 6.8);
  for (const y of [4.4, 8.6]) {
    s.box(steel, 379, -0.6, y - 0.3, y, 2.2, 7.4);
    for (const x of [377.9, 380.1]) s.box(teal, x, -0.6, y, y + 1.9, 0.06, 7.4);
  }

  // Pink granite portal, drawn as three nested frames stepping back to the opening.
  const slabX = 371.3;
  const frame = (depth: number, z0: number, z1: number, holeZ0: number, holeZ1: number, y1: number, holeTop: number) => {
    const x = slabX - depth;
    s.box(pink, x, (z0 + holeZ0) / 2, foot, y1, 0.9, holeZ0 - z0);
    s.box(pink, x, (holeZ1 + z1) / 2, foot, y1, 0.9, z1 - holeZ1);
    s.box(pink, x, (z0 + z1) / 2, holeTop, y1, 0.9, z1 - z0);
  };
  frame(1.4, -11.2, 9.9, -7.3, 6.1, TOP + 1.1, 18);
  frame(0.6, -7.3, 6.1, PASS[0], PASS[1], 14.2, 13.1);
  for (const y of [8.4, 12.9, TOP + 0.55]) for (const [z0, z1] of y > 20 ? [[-11.25, 9.95]] : [[-11.25, -7.28], [6.08, 9.95]]) {
    for (const k of [0, 0.42]) s.box(band, slabX - 1.4, (z0 + z1) / 2, y + k, y + k + 0.16, 0.96, z1 - z0);
  }
  s.box(teal, slabX - 0.05, -0.6, 14.2, 18, 0.3, 13.4);
  s.box(steel, slabX - 0.5, -0.6, 14.2, 15.2, 0.05, 13.4);
  s.box(teal, slabX - 0.05, -0.6, 10.6, 13.1, 0.3, PASS[1] - PASS[0]);
  for (let z = -7; z < 6.2; z += 1.6) s.box(dark, slabX - 0.24, z, 14.2, 18, 0.08, 0.07);
  for (let z = PASS[0]; z <= PASS[1]; z += 1.27) s.box(dark, slabX - 0.24, z, 10.6, 13.1, 0.08, 0.07);
  s.box(pink, slabX - 0.55, -0.6, 9.1, 10.7, 1, PASS[1] - PASS[0]);
  const lintel = { index: 0, a: s.at(slabX - 1.06, PASS[0]), b: s.at(slabX - 1.06, PASS[1]), length: PASS[1] - PASS[0], dir: [0, 1] as const, normal: [-1, 0] as const, yaw: -Math.PI / 2 };
  s.sign('Engineering-II', lintel, lintel.length / 2, 9.85, 1.05, '#3a2c2a', 0.02);
  for (const [z0, z1] of [[-11.2, PASS[0]], [PASS[1], 9.9]]) {
    const [px, pz] = s.at(slabX - 0.7, (z0 + z1) / 2);
    s.collide(px, pz, foot, TOP, 2.2, z1 - z0);
  }

  // Office bays beside the portal: a stair-step of square rooms, each with west light and a dark brow.
  for (const [x0, z0, x1, z1] of [[373.6, -16.2, 384.4, -27.4], [373.7, 14.7, 384.9, 25.9]]) for (let i = 0; i < 6; i++) {
    const x = x0 + (x1 - x0) * i / 5;
    const z = z0 + (z1 - z0) * i / 5;
    const out = Math.sign(z);
    for (const [f, y] of [4.7, 8.9, 13.1, 17.3].entries()) {
      s.box(cream, x, z, y - 0.4, y + 0.75, 2.7, 2.7);
      s.box(teal, x, z, y + 0.75, y + 3, 2.5, 2.5);
      s.box(cream, x + 0.95, z + out * 0.95, y + 0.75, y + 3, 0.85, 0.85);
      s.box(dark, x - 0.35, z, y + 2.95, y + 3.12, 3.2, 3.1);
      if (f === 3) s.box(cream, x, z, y + 3.1, TOP + 0.3, 2.7, 2.7);
    }
  }

  // Roof: photovoltaic rows on the laboratory wings and octagonal plant screens at the elbows.
  for (const [x, z, len] of [[412, -27, 26], [418, -30.5, 26], [426, -32, 26], [401, -23, 9]] as const) s.box(solar, x, z, TOP + 0.5, TOP + 0.62, len, 2.6, -Math.PI / 4);
  for (const [x, z] of [[405, 39], [410, 34], [416, 29], [421, 23], [427, 17]] as const) s.box(solar, x, z, TOP + 0.5, TOP + 0.62, 13, 3.6, -Math.PI / 4);
  for (const [x, z] of [[432.5, -11], [434.5, 8]] as const) {
    s.box(cream, x, z, TOP - 0.4, TOP + 2.4, 11, 11);
    s.box(cream, x, z, TOP - 0.4, TOP + 2.4, 11, 11, Math.PI / 4);
    s.box(dark, x, z, TOP + 2.4, TOP + 2.5, 8.5, 8.5);
  }
  s.box(dark, 377.5, -0.6, TOP - 0.4, TOP + 0.7, 5, 15);
  return s.done();
};
