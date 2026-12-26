import { edgesOf, type FacadeBuilder, type PlanPoint } from '../facadeKit';
import { Site } from './kit';

/** Campus survey outline (facility 6172) without the free-standing screens, plus its planted light court. */
const RING: PlanPoint[] = [
  [277, 28.6], [294.5, 28.6], [294.5, 29.6], [316.6, 29.4], [316.6, 26.9], [342, 26.7], [342, 44.8], [335.7, 44.9], [335.8, 52.4],
  [337.4, 52.4], [337.4, 61], [331.7, 61.1], [331.9, 80.2], [334.1, 80.1], [334.2, 85.8], [324.5, 86], [324.5, 91.1], [338.8, 90.8],
  [338.8, 100], [340.3, 100], [340.3, 105.9], [331.2, 106], [331.2, 104.9], [316, 104.9], [316, 103.8], [300.9, 103.8], [300.9, 100.8],
  [277.9, 101], [278.2, 49.9], [276.6, 49.9],
];
const COURT: PlanPoint[] = [[330.3, 30.1], [330.5, 49.6], [323, 49.6], [322.8, 30.2]];
const TOP = 8.53;

export const lectureHall: FacadeBuilder = (c) => {
  const s = new Site(c);
  const { b, m } = s;
  const concrete = m.masonry(0xd6d0c4);
  const joint = m.masonry(0xa9a397);
  const terracotta = m.masonry(0xbb6a4c);
  const glass = m.glass(0x39474c);
  const dark = m.plain(0x2b2c2b, 0.6);
  const roof = m.masonry(0xc9c4b8);

  const ring = s.ring(RING);
  const court = s.ring(COURT);
  const foot = s.foot(ring);
  b.prism([roof, concrete], ring, foot, TOP, [court]);
  s.walls(ring, foot, TOP);
  for (const e of edgesOf(ring)) {
    s.solid(concrete, e, TOP - 0.1, TOP + 0.55, 0, e.length, 0.12);
    if (e.length < 3) continue;
    for (const y of [1.6, 3.4, 5.6, 7.4]) b.onEdge(joint, e, 0, e.length, y, y + 0.05, 0, 0.012);
  }
  for (const e of edgesOf(court)) b.onEdge(terracotta, { ...e, normal: [-e.normal[0], -e.normal[1]] }, 0, e.length, 0, TOP - 0.6, 0, 0.12);

  // North front: a free-standing concrete screen with a long upper slot, terracotta foyer behind.
  const front = (z: number, x0: number, x1: number, y0: number, y1: number, d = 0.55) => s.box(concrete, (x0 + x1) / 2, z, y0, y1, x1 - x0, d);
  front(25.3, 276.6, 293.4, foot, TOP + 0.55);
  front(27.4, 293, 314.2, 3.1, 4.75, 0.7);
  front(27.4, 293, 314.2, 7.3, TOP + 0.55, 0.7);
  front(27.4, 313.2, 316.8, foot, TOP + 0.55, 1.2);
  front(25.9, 316.6, 320, foot, TOP + 0.55, 2.2);
  s.box(roof, 304.5, 28.3, TOP - 0.2, TOP, 24, 3);
  s.box(roof, 285, 27, TOP - 0.2, TOP, 17, 3.4);
  const back = s.face(ring, 305.5, 29.5);
  b.onEdge(terracotta, back, 0, back.length, 0, TOP - 0.3, 0, 0.1);
  s.box(concrete, 304.5, 28.6, 3.1, 3.5, 22, 2.2);
  for (const x of [297.5, 303, 308.5]) {
    s.box(terracotta, x, 28.3, 3.5, TOP - 0.2, 0.5, 1.6);
    s.box(dark, x - 2.6, 29.2, 0, 2.7, 3.2, 0.12);
    s.box(glass, x - 2.6, 29.12, 0.1, 2.5, 2.9, 0.1);
  }
  const plate = { ...back, a: s.at(293.4, 25.02), b: s.at(276.6, 25.02), length: 16.8, dir: [-1, 0] as const, normal: [0, -1] as const, yaw: Math.PI };
  s.sign('Warren College', plate, 4.6, 7.3, 0.85, '#33312e', 0.03);
  s.sign('Lecture Hall', plate, 4.6, 6.45, 0.85, '#33312e', 0.03);
  for (const [x, w] of [[285, 16.8], [317.6, 5.6]] as const) {
    const [px, pz] = s.at(x, 25.8);
    s.collide(px, pz, foot, TOP, w, 1.6);
  }

  // Classroom windows on the Matthews Lane and HDSI sides (inferred: no close photograph).
  for (const [x, z] of [[342, 35.8], [331.8, 70.6], [278, 75], [308, 103.8]] as const) {
    const e = s.face(ring, x, z);
    for (const [lo, hi] of [[1.3, 2.9], [5.7, 7.1]]) {
      const n = Math.floor((e.length - 2) / 5.5);
      for (let i = 0; i < n; i++) {
        const u = 1.6 + i * (e.length - 2) / n;
        b.onEdge(dark, e, u - 0.1, u + 3.7, lo - 0.1, hi + 0.1, 0, 0.05);
        b.onEdge(glass, e, u, u + 3.6, lo, hi, 0.05, 0.03);
      }
    }
    b.onEdge(concrete, e, 0.4, e.length - 0.4, 3, 3.6, 0, 0.5);
  }

  // Raised auditorium roofs, read from the orthophoto shadows.
  for (const [x0, z0, x1, z1, h] of [[277.4, 29.2, 295, 49.6, 1.4], [295.6, 30.4, 310.6, 47, 1], [300, 62, 318.4, 79, 2.6], [318.8, 61.6, 329.8, 82, 1.8], [300, 79.4, 315.4, 94.4, 2]]) {
    s.box(concrete, (x0 + x1) / 2, (z0 + z1) / 2, TOP - 0.2, TOP + h, x1 - x0, z1 - z0);
    s.box(roof, (x0 + x1) / 2, (z0 + z1) / 2, TOP + h - 0.25, TOP + h + 0.02, x1 - x0 - 0.7, z1 - z0 - 0.7);
  }
  for (const z of [66.5, 73, 80.5, 87, 92.5]) s.box(joint, 281.5, z, TOP, TOP + 1, 2.2, 1.4);
  return s.done();
};
