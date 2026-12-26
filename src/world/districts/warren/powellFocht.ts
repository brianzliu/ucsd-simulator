import { edgesOf, type FacadeBuilder, type PlanPoint } from '../facadeKit';
import { Site } from './kit';

/** Ground outline from the campus survey (facility 6320); the two south slots separate the glazed bays. */
const RING: PlanPoint[] = [
  [289, -56.9], [289.3, -22.1], [299.3, -22.3], [299.2, -25.3], [301.2, -25.2], [301.3, -22.4], [306.7, -22.4],
  [306.9, -25.2], [308.6, -25.2], [308.8, -22.3], [318.6, -22.3], [318.1, -68.3], [320.3, -69], [282.2, -106.2],
  [266, -90.6], [294.8, -62.4], [297.1, -63.4], [298, -60.3], [298, -56.9],
];
const TOP = 17.1;
const ROWS = [[1.1, 3.1], [5.4, 7.3], [9.6, 11.5], [13.8, 15.7]] as const;

export const powellFocht: FacadeBuilder = (c) => {
  const s = new Site(c);
  const { b, m } = s;
  const stone = m.masonry(0xf5ead0);
  const precast = m.masonry(0xeae3d3);
  const teal = m.glass(0x5fa59a, 0xe6f0c8);
  const steel = m.plain(0x6e7070, 0.5, 0.4);
  const rail = m.plain(0xb9a27c, 0.6);
  const roof = m.masonry(0xdedbd2);
  const solar = m.plain(0x1c2a42, 0.25, 0.6);

  const ring = s.ring(RING);
  const foot = s.foot(ring);
  b.prism([roof, teal], ring, foot, TOP - 0.4);
  s.walls(ring, foot, TOP);
  for (const e of edgesOf(ring)) {
    const z = (e.a[1] + e.b[1]) / 2 + c.origin.z;
    const x = (e.a[0] + e.b[0]) / 2 + c.origin.x;
    if (z > -26 && e.normal[1] > 0.8 && e.length > 4) {
      // Warren Mall front: teal glazed bays between raking stone fins, screened by horizontal louvres.
      const top = x > 300 && x < 308 ? 20.6 : x < 300 ? 18.8 : 18;
      for (const y of [4.6, 8.8, 13]) b.onEdge(rail, e, 0, e.length, y - 0.2, y + 0.2, 0, 0.12);
      for (let y = 0.7; y < 16.6; y += 0.62) b.onEdge(steel, e, 0.2, e.length - 0.2, y, y + 0.06, 0.7, 0.14);
      for (let y = 16.7; y < top; y += 0.24) b.onEdge(steel, e, 0.1, e.length - 0.1, y, y + 0.09, 0.55, 0.12);
      const n = Math.round(e.length / 1.7);
      for (let i = 0; i <= n; i++) b.onEdge(steel, e, e.length * i / n - 0.04, e.length * i / n + 0.04, 0.2, top, 0.42, 0.12);
      for (const u of [0.2, e.length - 0.2]) {
        // Fins lean back: 1.9 m deep at the plaza, 0.8 m at the parapet.
        for (let k = 0; k < 9; k++) b.onEdge(stone, e, u - 0.32, u + 0.32, k ? k * top / 9 : foot, (k + 1) * top / 9, -0.3, 2.2 - k * 0.14);
      }
      continue;
    }
    if (z > -26 && x > 299 && x < 309) {
      s.windowWall(e, { y0: foot, y1: TOP, rows: e.normal[1] > 0.8 ? [[0.3, 3.4], [5, 7.8], [9.2, 12], [13.4, 16.2]] : [], wall: precast, bay: 2, pier: 0.15 });
      continue;
    }
    // Precast long sides with four strips of ribbon windows and thin sunshade ledges.
    s.windowWall(e, { y0: foot, y1: TOP + 0.3, rows: e.length > 7 ? ROWS : [], wall: precast, frame: steel, bay: 6.6, pier: 0.9, lites: 5, end: 1.4 });
    if (e.length > 7) for (const [, head] of ROWS) b.onEdge(steel, e, 1.4, e.length - 1.4, head, head + 0.08, 0.32, 0.5);
    if (e.length > 7) for (const y of [4.25, 8.5, 12.75]) b.onEdge(steel, e, 0, e.length, y, y + 0.03, 0.32, 0.012);
  }
  // East door to the bear courtyard.
  const east = s.face(ring, 318.3, -45);
  const door = east.a[1] < east.b[1] ? 6 : east.length - 6;
  b.onEdge(stone, east, door - 2.2, door + 2.2, foot, 3.7, 0.32, 0.5);
  b.onEdge(teal, east, door - 1.7, door + 1.7, 0.05, 3.1, 0.82, 0.05);
  for (const u of [-1.7, -0.05, 1.6]) b.onEdge(steel, east, door + u, door + u + 0.1, 0.05, 3.1, 0.84, 0.08);
  b.onEdge(steel, east, door - 2.6, door + 2.6, 3.2, 3.4, 0.6, 2);

  // Raised west roof with chillers, plant screens and photovoltaics.
  s.box(precast, 297.9, -39.6, TOP - 0.5, TOP + 1.9, 16.4, 33.6);
  s.box(solar, 301.5, -47, TOP + 1.9, TOP + 2.1, 7.8, 12.6);
  s.box(steel, 293.8, -47.4, TOP + 1.9, TOP + 3.2, 6.6, 15.6);
  s.box(roof, 295.5, -29.5, TOP + 1.9, TOP + 3.9, 8.6, 9.5);
  s.box(precast, 280.4, -83, TOP - 0.5, TOP + 1.7, 11.5, 36, Math.PI / 4);
  s.box(solar, 276.5, -86.8, TOP + 1.7, TOP + 1.85, 9.4, 17, Math.PI / 4);
  s.box(steel, 290.3, -73.5, TOP + 1.7, TOP + 3.3, 8.6, 14, Math.PI / 4);
  return s.done();
};
