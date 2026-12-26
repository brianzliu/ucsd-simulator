import { edgesOf, type FacadeBuilder, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { Site } from './kit';

/** Upper three floors in plan (cantilevered past the ground floor), clockwise from the north-west leg. */
const UPPER: PlanPoint[] = [
  [229, -294.7], [245.1, -298.9], [247.7, -290.6], [256.3, -293], [256, -319.6], [278.6, -319.8], [278.9, -268.3],
  [290, -230.1], [293.2, -220.6], [269.9, -213.6], [264.5, -233.7], [256.2, -234], [256.3, -220.1], [239.5, -220],
  [238.7, -262.3],
];
/** Ground floor from the campus survey extrusion (facility 7369). */
const GROUND: PlanPoint[] = [
  [232.3, -288.2], [238.8, -266.5], [242.5, -262.3], [240.6, -258.9], [239.7, -224.4], [254.1, -224.6], [253.9, -235.5],
  [266.5, -235.6], [269.3, -226.2], [267.2, -225.5], [269.7, -217.4], [291.6, -223.9], [280.1, -266.4],
  [279.4, -313.2], [255.6, -313], [256.4, -291.4], [246, -288.3], [244.9, -291.9],
];
const DECK = 4.5;
const TOP = 17.1;

export const franklinAntonio: FacadeBuilder = (c) => {
  const s = new Site(c);
  const { b, m } = s;
  const white = m.plain(0xeef0f0, 0.45, 0.15);
  const mesh = m.plain(0xdde1e2, 0.5, 0.2);
  const steel = m.plain(0x3a4347, 0.5, 0.4);
  const concrete = m.masonry(0xc4bcac);
  const glass = m.glass(0x4b6c76);
  const roof = m.plain(0xe6e6e2, 0.85);
  const screen = m.plain(0xb9bfc1, 0.55, 0.35);
  const solar = m.plain(0x1c2a42, 0.25, 0.6);

  const ground = s.ring(GROUND);
  const upper = s.ring(UPPER);
  const foot = s.foot(ground);
  b.prism(concrete, ground, foot, DECK);
  b.prism([roof, glass], upper, DECK, TOP);
  s.walls(ground, foot, TOP);
  s.walls(upper, DECK - 0.4, TOP);

  // Ends of the four legs are full-height glass; the two notches are the atrium.
  const at = (x: number, z: number) => s.face(upper, x, z).index;
  const south = [at(247.9, -220), at(281.5, -217.1)];
  const north = [at(237, -296.8), at(267.3, -319.7)];
  const atrium = [at(252, -291.8), at(260.3, -233.8)];
  const frame = (e: FacadeEdge, reach: number) => {
    // Trellis hood over the leg end, with white blades at both corners.
    for (const u of [0, e.length]) b.onEdge(white, e, u - 0.12, u + 0.12, DECK - 0.8, TOP + 0.3, 0.1, reach);
    for (let r = 0.5; r <= reach; r += 0.9) b.onEdge(white, e, -0.2, e.length + 0.2, TOP + 0.05, TOP + 0.25, r - 0.12, 0.3);
    b.onEdge(steel, e, 0, e.length, TOP - 1, TOP - 0.85, 0.4, reach - 0.5);
  };
  for (const e of edgesOf(upper)) {
    s.solid(white, e, TOP - 0.45, TOP + 0.25, 0, e.length, 0.22);
    s.solid(white, e, DECK - 0.25, DECK + 0.3, 0, e.length, 0.18);
    if (atrium.includes(e.index)) {
      b.onEdge(glass, e, 0, e.length, 0, DECK, -0.1, 0.1);
      s.curtain(e, 0, TOP, [4.4, 8.6, 12.8], 1.5, steel, steel, 0.35);
      continue;
    }
    if (south.includes(e.index)) {
      s.curtain(e, DECK, TOP - 0.4, [8.7, 12.9], e.length / 5, steel, steel, 0.25);
      for (let y = DECK + 0.5; y < TOP - 0.6; y += 0.45) b.onEdge(steel, e, 0.1, e.length - 0.1, y, y + 0.05, 0.35, 0.3);
      frame(e, 1.3);
      continue;
    }
    if (north.includes(e.index)) {
      s.curtain(e, DECK, TOP - 0.4, [8.7, 12.9], 1.6, white, steel, 0.4);
      frame(e, 3.1);
      continue;
    }
    // Long sides: 1.2 m perforated aluminium blades, split at mid height and set at an angle.
    s.curtain(e, DECK, TOP - 0.4, [8.7, 12.9], 3, steel, steel, 0.5);
    const n = Math.round(e.length / 1.32);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * e.length / n;
      for (const [y0, y1] of [[DECK - 0.7, 10.7], [10.78, TOP + 0.35]]) {
        b.box(mesh, e.a[0] + e.dir[0] * u + e.normal[0] * 0.75, (y0 + y1) / 2, e.a[1] + e.dir[1] * u + e.normal[1] * 0.75,
          1.2, y1 - y0, 0.05, e.yaw + 0.55);
      }
    }
  }

  // Ground floor glazing, and columns where the legs oversail.
  for (const e of edgesOf(ground)) {
    if (e.length < 6 || e.normal[1] > 0.8 && e.a[1] + c.origin.z > -230) continue;
    const glazed = e.normal[0] < -0.5 && e.a[1] + c.origin.z < -256;
    if (glazed) s.windowWall(e, { y0: 0, y1: 4.2, rows: [[0.2, 3.3]], wall: concrete, frame: steel, bay: 3.4, pier: 0.3, lites: 2, depth: 0.1 });
    if (glazed) b.onEdge(glass, e, 0.3, e.length - 0.3, 0.2, 3.3, 0, 0.05);
  }
  for (const [x, z] of [[258.5, -317.8], [267.5, -317.8], [276.4, -317.8], [231.5, -293.2], [238.5, -295], [244, -296.4]] as const) {
    s.box(concrete, x, z, s.ground(x, z) - 0.8, DECK, 0.7, 0.7);
    const [px, pz] = s.at(x, z);
    s.collide(px, pz, -2, DECK, 0.7, 0.7);
  }
  // Main doors from Voigt Drive, in the south atrium.
  const doors = s.face(ground, 260.2, -235.5);
  b.onEdge(glass, doors, 0.2, doors.length - 0.2, 0.05, 4.3, 0, 0.12);
  for (let u = 0.6; u < doors.length; u += 1.5) b.onEdge(steel, doors, u - 0.05, u + 0.05, 0, 4.3, 0.12, 0.08);
  b.onEdge(steel, doors, 0.2, doors.length - 0.2, 2.6, 2.75, 0.12, 0.1);
  s.sign('FRANKLIN ANTONIO HALL', s.face(upper, 260.3, -233.8), 4.1, 4.42, 0.5, '#f4f4f1', 0.2, '600 84px Arial, sans-serif');

  // Corrugated plant screens and roof photovoltaics.
  const slabs: [x: number, z: number, w: number, d: number, yaw: number][] = [
    [264, -294.5, 14.2, 43, 0], [247.5, -242.5, 11, 28.5, 0], [240, -281, 10.5, 25, 0.26],
    [272.5, -243, 13.5, 38, 0.29], [257, -266, 27, 12, 0.24],
  ];
  for (const [x, z, w, d, yaw] of slabs) {
    s.box(screen, x, z, TOP, TOP + 3.6, w, d, yaw);
    const rows = Math.floor(d / 2.3);
    for (let i = 0; i < rows; i++) {
      const t = (i + 0.5) * 2.3 - d / 2;
      s.box(solar, x + Math.sin(yaw) * t, z + Math.cos(yaw) * t, TOP + 3.75, TOP + 3.83, w - 1.4, 1.85, yaw);
    }
  }
  for (const [x, z, w, d, yaw] of [[266, -301, 5.4, 11.5, 0], [247.5, -238, 5.4, 11, 0], [241.4, -284, 4.5, 10, 0.26], [275.8, -237, 6, 11.5, 0.29]] as const) {
    s.box(white, x, z, TOP + 3.6, TOP + 4.6, w, d, yaw);
  }
  return s.done();
};
