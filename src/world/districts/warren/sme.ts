import { edgesOf, type FacadeBuilder, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { Site } from './kit';

/** Campus survey extrusion (facility 6368). Short notches on the north arc are the louvred slots between glass bays. */
const RING: PlanPoint[] = [
  [499.2, 152.1], [495.9, 145.8], [492.6, 140.9], [491, 141.9], [489.3, 140], [490.7, 138.8], [482.9, 131.9], [480.5, 130.3],
  [479.6, 131.8], [477.2, 130.5], [478, 128.9], [468.8, 125.3], [465.7, 124.5], [465.3, 126.3], [462.6, 125.8],
  [462.8, 124.1], [452.9, 123.8], [449.7, 124.2], [449.9, 126], [447.3, 126.4], [447, 124.6], [434.1, 126.5],
  [434.6, 130.8], [361.1, 141.7], [363.3, 168], [373.9, 167], [439.2, 157.1], [447.7, 155.3], [457.1, 154.8], [464.6, 156.2],
  [463.9, 158.3], [469, 164.2], [472.4, 163.8], [473.8, 167.1], [483.6, 163.6], [487.6, 165.8], [498.3, 160.6], [496.5, 156.3],
];
const TOP = 17.07;
const LEVELS = [4.3, 8.55, 12.8] as const;

export const sme: FacadeBuilder = (c) => {
  const s = new Site(c);
  const { b, m } = s;
  const concrete = m.masonry(0xeee5d0);
  const slab = m.masonry(0xddd4c0);
  const bronze = m.plain(0x4d4541, 0.45, 0.45);
  const louvre = m.plain(0x6d5547, 0.6, 0.2);
  const glass = m.glass(0x436772);
  const timber = m.plain(0xb8682f, 0.7);
  const steel = m.plain(0x72716c, 0.5, 0.4);
  const roof = m.masonry(0xe4e2da);
  const solar = m.plain(0x242b37, 0.3, 0.5);
  const railGlass = m.plain(0xb7cbc9, 0.2, 0.3);

  const ring = s.ring(RING);
  const foot = s.foot(ring);
  b.prism([roof, glass], ring, foot, TOP - 0.3);
  s.walls(ring, foot, TOP);

  /** Horizontal bronze sun louvres on posts, standing off a run. */
  const screen = (e: FacadeEdge, u0: number, u1: number, y0: number, y1: number, out: number) => {
    for (let y = y0; y < y1; y += 0.42) b.onEdge(louvre, e, u0, u1, y, y + 0.13, out, 0.12);
  };
  /** Open-air gallery: slab, posts and glass guard in front of the wall. */
  const gallery = (e: FacadeEdge, reach: number, y: number) => {
    b.onEdge(slab, e, -0.2, e.length + 0.2, y - 0.38, y, 0, reach);
    b.onEdge(railGlass, e, 0, e.length, y + 0.12, y + 1.02, reach - 0.12, 0.04);
    b.onEdge(steel, e, 0, e.length, y + 1.04, y + 1.1, reach - 0.14, 0.08);
  };

  for (const e of edgesOf(ring)) {
    const x = (e.a[0] + e.b[0]) / 2 + c.origin.x;
    const z = (e.a[1] + e.b[1]) / 2 + c.origin.z;
    const arc = x > 434.5 && z < 153;
    if (arc && e.length > 4) {
      // Glass bays float past a concrete ground floor behind groups of bronze fins.
      s.solid(concrete, e, foot, 4.1);
      if (e.length > 7) {
        b.onEdge(glass, e, e.length / 2 - 2.6, e.length / 2 + 2.6, 0.1, 3.1, 0.3, 0.06);
        for (let i = 0; i <= 4; i++) b.onEdge(steel, e, e.length / 2 - 2.6 + i * 1.3 - 0.04, e.length / 2 - 2.52 + i * 1.3, 0.1, 3.1, 0.36, 0.06);
      }
      b.onEdge(glass, e, -0.12, e.length + 0.12, 4.1, 16.7, 0, 1.15);
      for (const y of [4.1, 8.2, 12.4, 16.6]) b.onEdge(bronze, e, -0.2, e.length + 0.2, y, y + 0.22, 0, 1.2);
      const n = Math.round(e.length / 1.35);
      for (let i = 0; i <= n; i++) {
        const u = e.length * i / n;
        b.onEdge(bronze, e, u - 0.03, u + 0.03, 4.2, 16.7, 1.15, 0.06);
        if (i % 4 === 3 || i % 4 === 0) for (const k of [-0.3, 0.05]) b.onEdge(bronze, e, u + k, u + k + 0.09, 3.9, 17, 1.15, 0.42);
      }
      for (const u of [0, e.length]) b.onEdge(bronze, e, u - 0.09, u + 0.09, 3.9, 17, 0.1, 1.5);
      continue;
    }
    if (arc) {
      s.solid(concrete, e, foot, 4.1);
      s.curtain(e, 4.1, TOP, [8.4, 12.6, 16.7], 1.4, bronze, bronze, 0.4);
      for (let y = 4.8; y < 16; y += 0.7) b.onEdge(steel, e, 0, e.length, y, y + 0.06, 0.15, 0.1);
      continue;
    }
    if (e.normal[1] > 0.7 && x < 436 && e.length > 40) {
      // West wing, south side: shallow galleries, timber panels and sun screens between concrete ends.
      s.windowWall(e, { y0: foot, y1: TOP, rows: [[0.3, 3.5], [4.5, 7.6], [8.75, 11.85], [13, 16.1]], wall: concrete, frame: steel, bay: 7.2, pier: 0.5, lites: 4, end: 2.4 });
      for (const y of [...LEVELS, TOP]) b.onEdge(slab, e, 2, e.length - 2, y - 0.34, y, 0.3, 1.35);
      const n = Math.round((e.length - 4.8) / 7.2);
      const step = (e.length - 4.8) / n;
      for (let i = 0; i < n; i++) {
        const u = 2.4 + i * step;
        b.onEdge(bronze, e, u - 0.08, u + 0.08, foot, TOP, 1.45, 0.16);
        for (const [f, y] of [0, ...LEVELS].entries()) {
          b.onEdge(timber, e, u + 0.5, u + 1.9, y + 0.3, y + 3.5, 0.02, 0.12);
          if (f) screen(e, u + ((i + f) % 2 ? 0.2 : step / 2), u + ((i + f) % 2 ? step / 2 : step - 0.2), y + 1.2, y + 3.4, 1.45);
        }
      }
      continue;
    }
    if (e.normal[1] > 0.6 && x > 436 && x < 464 && z < 157.5) {
      // Open court: concave galleries under the photovoltaic canopy, orange display boxes, tall doors.
      s.windowWall(e, { y0: foot, y1: TOP, rows: [[0.1, 3.3], [4.5, 7.5], [8.75, 11.75], [13, 16]], wall: concrete, frame: steel, bay: 4.4, pier: 0.8, lites: 3 });
      for (const y of LEVELS) {
        gallery(e, 2.3, y);
        if (e.length > 7 && x < 456) b.onEdge(timber, e, 1.3, 3, y + 0.5, y + 2.6, 0.32, 0.5);
      }
      const u = e.length / 2;
      const y = LEVELS[0];
      s.collide(e.a[0] + e.dir[0] * u + e.normal[0] * 1.15, e.a[1] + e.dir[1] * u + e.normal[1] * 1.15, y - 0.35, y, e.length + 0.3, 2.3, e.yaw, true);
      continue;
    }
    const louvred = e.normal[1] > 0.6 && x > 472 && e.length > 8;
    const windowed = e.normal[1] < -0.7 && x < 434;
    if (louvred) {
      // East block, south side: concrete frame filled with timber panels and louvre screens.
      s.windowWall(e, { y0: foot, y1: TOP + 0.3, rows: [[0.4, 3.9], [4.7, 8.1], [8.95, 12.4], [13.2, 16.6]], wall: concrete, frame: steel, bay: 3.6, pier: 0.18, lites: 2, end: 0.5 });
      for (const y of [0, ...LEVELS]) {
        b.onEdge(slab, e, 0, e.length, y - 0.2 + (y ? 0 : 0.3), y + 0.12 + (y ? 0 : 0.3), 0.3, 1.1);
        b.onEdge(timber, e, e.length * 0.3, e.length * 0.45, y + 0.6, y + 3.8, 0.02, 0.2);
        screen(e, 0.2, e.length * 0.46, y + 0.6, y + 4, 1.25);
        screen(e, e.length * 0.62, e.length - 0.2, y + 1.6, y + 4, 1.25);
      }
      for (const k of [0, 1, 2, 3]) b.onEdge(bronze, e, e.length * k / 3 - 0.09, e.length * k / 3 + 0.09, 0, TOP + 0.5, 1.35, 0.18);
      continue;
    }
    s.windowWall(e, { y0: foot, y1: TOP + 0.5, wall: concrete, frame: steel, bay: 7.4, pier: 1.1, lites: 4,
      rows: windowed ? [[0.9, 3.3], [5.2, 7.7], [9.4, 11.9], [13.7, 16.2]] : e.length > 7 ? [[5.2, 7.7], [9.4, 11.9]] : [],
      end: windowed ? 1.4 : 2.4 });
  }

  // Canopy over the court: photovoltaic roof on raking bronze beams and slender columns.
  const rim: [number, number][] = [[439.2, 162.2], [446.6, 160.6], [453.2, 159.9], [459.6, 160.6], [465.4, 162.4]];
  rim.forEach(([x, z], i) => {
    s.bar(bronze, [x, -0.6, z], [x, 17.6, z], 0.26);
    s.bar(bronze, [x, 17.8, z + 0.9], [x + (452 - x) * 0.18, 19.3, z - 13], 0.24, 0.5);
    for (const k of [-1, 1]) s.bar(bronze, [x, 14.6, z], [x + k * 2.6, 17.5, z + 0.3], 0.13);
    const [px, pz] = s.at(x, z);
    s.collide(px, pz, -1, 6, 0.4, 0.4);
    const next = rim[i + 1];
    if (!next) return;
    s.bar(bronze, [x, 17.6, z], [next[0], 17.6, next[1]], 0.18, 0.36);
    s.wedge(solar, slab, [[x, z + 1.1], [next[0], next[1] + 1.1], [next[0] + (452 - next[0]) * 0.18, next[1] - 12.6], [x + (452 - x) * 0.18, z - 12.6]], 17.6,
      (_, pz) => 18.05 + Math.max(0, (161.5 - pz) * 0.11));
  });
  const stair = s.face(ring, 443.5, 156.2);
  b.onEdge(railGlass, stair, 0.4, 5.2, 0.1, 16.6, 3.4, 0.05);
  for (let i = 0; i <= 5; i++) b.onEdge(steel, stair, 0.4 + i * 0.96, 0.46 + i * 0.96, 0.1, 16.8, 3.45, 0.08);

  // Ground entrance and name under the first gallery.
  const doors = s.face(ring, 452.4, 155);
  b.onEdge(bronze, doors, 0.6, 4.8, 0, 3.3, 0.32, 0.08);
  b.onEdge(glass, doors, 0.75, 4.65, 0.05, 3.15, 0.4, 0.04);
  for (const u of [1.7, 2.7, 3.7]) b.onEdge(steel, doors, u - 0.05, u + 0.05, 0.05, 3.15, 0.42, 0.06);
  s.sign('STRUCTURAL & MATERIALS ENGINEERING', doors, doors.length / 2, 4.1, 0.42, '#4b443d', 2.33, '600 80px Arial, sans-serif');

  // Upper bridge to the hill, with its long timber bench, and the terraced seating below it.
  const deck: [number, number, number][] = [[458.2, 4.2, 156.9], [454.9, 4.75, 173.2]];
  s.bar(slab, deck[0], deck[1], 2.8, 0.3);
  for (const o of [-1.35, 1.35]) {
    s.bar(railGlass, [deck[0][0] + o, 4.9, 156.9], [deck[1][0] + o, 5.45, 173.2], 0.04, 0.9);
    s.bar(steel, [deck[0][0] + o, 5.42, 156.9], [deck[1][0] + o, 5.97, 173.2], 0.08);
  }
  s.bar(timber, [457.2, 4.75, 159], [454.5, 5.2, 171.6], 0.55, 0.42);
  for (let i = 0; i < 6; i++) {
    const t = (i + 0.5) / 6;
    const [px, pz] = s.at(458.2 - 3.3 * t, 156.9 + 16.3 * t);
    s.collide(px, pz, 3.9 + 0.55 * t, 4.36 + 0.55 * t, 2.8, 2.9, -0.2, true);
  }
  for (let r = 0; r < 5; r++) for (let k = 0; k < 14; k++) {
    // Five curved seat tiers climb the bank, centred on the court.
    const a = 0.62 + k * 0.142;
    if (k > 5 && k < 9) continue;
    const radius = 9.2 + r * 1.15;
    const x = 458.5 + Math.cos(a) * radius;
    const z = 155.5 + Math.sin(a) * radius;
    s.box(concrete, x, z, -1.5, 0.6 + r * 0.48, 0.45, radius * 0.146, Math.PI / 2 - a + Math.PI / 2);
  }

  // Roof plant: photovoltaic rows, air handlers and exhaust stacks.
  for (const [x, z, w, d, yaw] of [[367.5, 153.7, 5.4, 12, 0.15], [431, 141, 11.5, 9.5, 0.15], [446, 138.5, 10.5, 9, 0.08],
    [459.5, 138.2, 11, 9, -0.06], [473.5, 143, 11, 10.5, -0.5]] as const) s.box(solar, x, z, TOP + 0.9, TOP + 1.05, w, d, yaw);
  for (const [x, z, w, d, h] of [[374, 147, 4, 8, 2.6], [379, 147, 4, 8, 2.6], [399, 151, 26, 4.5, 2.2], [417, 144, 5.5, 4, 2.8],
    [483.5, 149, 6.5, 6, 2.6]] as const) s.box(steel, x, z, TOP - 0.3, TOP + h, w, d, 0.15);
  for (const [x, z] of [[396, 143.5], [387.5, 157.5], [402.5, 155.2]] as const) s.box(roof, x, z, TOP, TOP + 4.6, 1.4, 1.4, 0.4);
  return s.done();
};
