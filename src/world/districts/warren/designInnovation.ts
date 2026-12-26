import { edgesOf, type FacadeBuilder, type PlanPoint } from '../facadeKit';
import { Site } from './kit';

/** Plaza-level podium (OSM outline) and the narrower building above it (campus survey facility 7368). */
const PODIUM: PlanPoint[] = [
  [507.9, 164], [509.4, 167.3], [504.4, 169.2], [513.3, 198.8], [517.7, 243.3], [500, 249.2], [498.9, 244.9], [492, 247],
  [489.8, 228.3], [477.3, 186.5], [480.9, 185.3], [478, 175.5],
];
const UPPER: PlanPoint[] = [
  [504.4, 169.2], [482.6, 178.2], [486, 193.2], [487.4, 212.7], [491.2, 218.1], [489.8, 219.8], [496, 232], [503.6, 240.4], [513.4, 239.9],
  [512.3, 207.5], [514.4, 205.4], [510.1, 200.4], [512.2, 199.2], [508.3, 194.6], [510.1, 192.6], [506.2, 187.3], [508.4, 186], [504.7, 181.1], [506.7, 179.4],
];
const NORTH_BLOCK: PlanPoint[] = [[507.9, 164], [509.4, 167.3], [482, 179.8], [478, 175.5]];
const DECK = 4.3;
const TOP = 17.07;

export const designInnovation: FacadeBuilder = (c) => {
  const s = new Site(c);
  const { b, m } = s;
  const concrete = m.masonry(0xe6e2d8);
  const metal = m.plain(0x4a4d50, 0.6, 0.25);
  const rib = m.plain(0x3b3e41, 0.6, 0.25);
  const white = m.plain(0xeceae4, 0.7);
  const glass = m.glass(0x54727c);
  const frame = m.plain(0x25292b, 0.5, 0.4);
  const rail = m.plain(0x6a6d6e, 0.5, 0.4);
  const roof = m.plain(0xe5e4df, 0.85);

  const podium = s.ring(PODIUM);
  const upper = s.ring(UPPER);
  const north = s.ring(NORTH_BLOCK);
  const foot = s.foot(podium);
  b.prism([concrete, glass], podium, foot, DECK - 0.05);
  b.prism([roof, glass], upper, DECK - 0.1, TOP - 0.3);
  b.prism(concrete, north, foot, TOP + 1.1);
  s.walls(podium, foot, DECK);
  s.walls(upper, DECK, TOP);
  s.walls(north, foot, TOP);

  for (const e of edgesOf(podium)) {
    const plaza = e.normal[0] < -0.8 && e.length > 30;
    const south = e.normal[1] > 0.7 && e.a[1] + c.origin.z > 235;
    if (plaza) s.windowWall(e, { y0: foot, y1: DECK, rows: [[0.1, 3.3]], wall: concrete, frame, bay: 7.4, pier: 1.6, lites: 4 });
    else if (south && e.length > 10) s.windowWall(e, { y0: foot, y1: DECK, rows: [[-1.8, 3]], wall: concrete, frame, bay: 6, pier: 2.6, lites: 2, end: 5 });
    else s.windowWall(e, { y0: foot, y1: DECK, rows: e.length > 30 ? [[0.4, 3.2]] : [], wall: concrete, frame, bay: 6.4, pier: 0.8, lites: 4, end: 3 });
    // White deck edge and steel guard; the north block closes its own side.
    if (e.normal[1] < -0.5) continue;
    b.onEdge(white, e, -0.4, e.length + 0.4, DECK - 0.55, DECK + 0.12, 0, 0.75);
    for (const y of [0.35, 0.65, 0.95, 1.2]) b.onEdge(rail, e, 0, e.length, DECK + y, DECK + y + 0.035, 0.5, 0.035);
    for (let u = 0; u < e.length; u += 1.6) b.onEdge(rail, e, u, u + 0.05, DECK, DECK + 1.22, 0.48, 0.06);
  }

  for (const e of edgesOf(upper)) {
    const wallX = (e.a[0] + e.b[0]) / 2 + c.origin.x;
    // Glazed terrace storey, then two storeys of dark ribbed metal with grouped windows.
    s.curtain(e, DECK, 8.5, [4.5], 1.5, frame, frame, 0.3);
    const rows = [[9.3, 11.4], [13, 15.4]] as const;
    if (e.length < 4 || e.normal[1] > 0.95) s.windowWall(e, { y0: 8.4, y1: TOP + 0.4, rows: e.length > 8 ? [[9.2, 15.8]] : [], wall: metal, frame, bay: 4, pier: 0.2, end: 0.6, lites: 2, depth: 0.36 });
    else s.windowWall(e, { y0: 8.4, y1: TOP + 0.4, rows, wall: metal, frame, bay: wallX < 495 ? 9.5 : 5.4, pier: wallX < 495 ? 2 : 1, end: 1.4, lites: 6, depth: 0.36 });
    for (let u = 0.4; u < e.length; u += 0.8) {
      b.onEdge(rib, e, u, u + 0.05, 8.4, 9.2, 0.36, 0.05);
      b.onEdge(rib, e, u, u + 0.05, 11.5, 12.9, 0.36, 0.05);
      b.onEdge(rib, e, u, u + 0.05, 15.9, TOP + 0.4, 0.36, 0.05);
    }
  }
  // Concrete stair block: form ties and one service door on the lane.
  for (const e of edgesOf(north)) for (let y = 3.6; y < TOP; y += 3.6) b.onEdge(m.masonry(0xc4bfb3), e, 0, e.length, y, y + 0.04, 0, 0.02);
  const lane = s.face(north, 480, 177.6);
  b.onEdge(frame, lane, 1.5, 3.6, 0, 3, 0, 0.08);

  // Roof pavilion at the south end, skylights and plant.
  s.wedge(roof, metal, [[495.6, 231.6], [505.6, 230], [512.8, 240.6], [503.4, 241.2]], TOP - 0.3, (x) => TOP + 2.6 + (x - 495) * 0.06);
  for (const [x, z] of [[493.5, 187.5], [497, 202.5]] as const) s.box(glass, x, z, TOP - 0.3, TOP + 0.5, 2.8, 8, 0.1);
  for (const [x, z, w, d] of [[497, 181, 4, 11], [501.5, 193, 4.5, 11], [505, 207, 10.5, 4.6], [503, 220, 4.4, 11.5], [508, 226, 4.5, 16]] as const) {
    s.box(rail, x, z, TOP - 0.3, TOP + 2, w, d, 0.3);
  }

  // Terrace deck is walkable, reached by the stair along the plaza.
  for (const [x, z, w, d, yaw] of [[483.6, 200, 7.5, 31, 0.29], [490.4, 224, 5, 18, 0.24], [499, 241.5, 18, 11.5, 0.3]] as const) {
    const [px, pz] = s.at(x, z);
    s.collide(px, pz, DECK - 0.4, DECK, w, d, yaw, true);
  }
  const steps = 26;
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const [x, z] = [474.6 + 3.8 * t, 172.4 + 13.5 * t];
    const y = DECK * (i + 1) / steps;
    s.box(concrete, x, z, -1.2, y, 1.9, 14.05 / steps + 0.03, 0.275);
    const [px, pz] = s.at(x, z);
    s.collide(px, pz, -1.2, y, 1.9, 14.05 / steps + 0.05, 0.275, true);
  }
  for (const o of [-0.95, 0.95]) s.bar(rail, [474.6 + o, 1, 172.4 - o * 0.3], [478.4 + o, DECK + 1, 185.9 - o * 0.3], 0.06);

  // Terrace umbrellas seen in the orthophoto.
  for (const [x, z] of [[493.5, 233.5], [497, 236.5], [494.5, 238.5], [498, 241], [495, 244], [500.8, 243.4]] as const) {
    s.bar(rail, [x, DECK, z], [x, DECK + 2.5, z], 0.06);
    s.box(white, x, z, DECK + 2.4, DECK + 2.55, 2.1, 2.1, 0.5);
  }
  return s.done();
};
