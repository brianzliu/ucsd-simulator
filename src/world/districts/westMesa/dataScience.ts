import type { FacadeBuilder, FacadeEdge } from '../facadeKit';
import { box4, edgeNear, pane, type Ring } from '../north/kit';
import { Site, type Opening } from '../sio/kit';
import { cut, doors, onLine, rooftopUnit, spread, up, vent, volume, type Facing } from '../warren/labKit';

/*
 * Halıcıoğlu Data Science Institute, the former Literature Building: four storeys of white precast with long dark
 * ribbon windows under projecting spandrel boxes, blank stair towers and a lift tower. Wall lines come from the campus
 * survey and lidar, fronts from photographs (see map-agents/areas/warren/refs/SOURCES.md).
 */
const FLOORS = [-4.9, -1.05, 2.8, 6.65], ROOF = 10.55, SILL = 0.95, HEAD = 2.45, STOREY = 3.85;

/** Wall line behind the boxes. */
const RING: Ring = [[351, 32.4], [361.7, 32.4], [361.7, 35.8], [366.1, 35.8], [366.1, 51.5], [380, 51.5], [380, 54.1], [386, 54.1], [386, 64.3], [361.2, 64.3], [361.2, 99.4],
  [356.2, 99.4], [356.2, 98.2], [354.7, 98.2], [354.7, 102.5], [351.1, 102.5], [351.1, 96.5], [349.3, 96.5], [349.3, 63.6], [346.5, 63.6], [346.5, 55.3], [351, 55.3]];

/** Ribbon of windows on one wall line; with `out`, boxes project under and over it. */
interface Ribbon { face: Facing; line: number; from: number; to: number; floors: readonly number[]; lites: number; out?: number; box?: readonly [number, number]; boxFloors?: readonly number[] }
const ALL = [0, 1, 2, 3];
const RIBBONS: Ribbon[] = [
  { face: 'n', line: 32.4, from: 351.9, to: 357.4, floors: ALL, lites: 4, out: 1.05, box: [351, 356.7], boxFloors: [2, 3] },
  { face: 'w', line: 351, from: 36.6, to: 43.6, floors: ALL, lites: 5, out: 1.2, box: [36, 44.2], boxFloors: [1, 2, 3] },
  { face: 'w', line: 351, from: 44.9, to: 54.6, floors: [2, 3], lites: 7, out: 1.2, box: [44.2, 55.3], boxFloors: [2, 3] },
  { face: 'e', line: 366.1, from: 37.2, to: 50.4, floors: ALL, lites: 9 },
  { face: 'n', line: 51.5, from: 367.4, to: 378.8, floors: ALL, lites: 8 },
  { face: 'e', line: 386, from: 59.9, to: 63.6, floors: ALL, lites: 3, out: 1.4, box: [59.2, 64.3] },
  { face: 's', line: 64.3, from: 362, to: 383, floors: [1, 2, 3], lites: 14, out: 1.1, box: [361.2, 383.3] },
  { face: 's', line: 64.3, from: 383.6, to: 385.5, floors: ALL, lites: 1 },
  { face: 'e', line: 361.2, from: 66, to: 95.8, floors: ALL, lites: 20, out: 1.1, box: [65.4, 96.4] },
  { face: 's', line: 99.4, from: 356.7, to: 360.7, floors: ALL, lites: 3, out: 1.2, box: [356.2, 361.25] },
  { face: 'w', line: 349.3, from: 64.6, to: 73.8, floors: [1, 2, 3], lites: 6, out: 1.4, box: [63.6, 74.2] },
  { face: 'w', line: 349.3, from: 75, to: 95.8, floors: ALL, lites: 14, out: 1.1, box: [74.2, 96.5] },
];

export const dataScience: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s;
  const white = s.tone(0xf0efeb, 0.85), joint = m.plain(0xb9b8b3, 0.9), frame = m.plain(0x3d4144, 0.5, 0.3), glass = pane(s, 0x35444f, 0x8f8770), bronze = m.plain(0x24282b, 0.6, 0.2);
  const roof = s.tone(0xe9e8e4, 0.95), coping = m.plain(0xdedcd6, 0.7), grey = m.plain(0xb6bab9, 0.55, 0.3), teal = m.plain(0x35b5b0, 0.8), look = { wall: white, roof, coping };
  const lit = m.glass(0xf3ead2, 0xffe0b0);

  const openings = (e: FacadeEdge): Opening[] => [
    ...RIBBONS.filter((r) => onLine(e, r.face, r.line)).flatMap((r) => r.floors.map((i) => cut(e, r.from, r.to, FLOORS[i] + SILL, FLOORS[i] + HEAD, { frame, cols: r.lites }))),
    // Two-storey glass of the entrance hall under the teal soffit, and the dining side facing the garden.
    ...(onLine(e, 'w', 351) ? [cut(e, 45, 51.6, -4.5, 2.1, { frame, cols: 4, rows: 3 }), cut(e, 51.9, 54.6, -1.9, 2.1, { frame, cols: 2, rows: 2 })] : []),
    ...(onLine(e, 's', 64.3) ? [cut(e, 366.6, 383, -4.4, -2.3, { frame, cols: 11 })] : []),
    ...(onLine(e, 's', 98.2) ? [cut(e, 354.85, 356.05, -4.4, ROOF - 0.7, { frame, rows: 7 })] : []),
    ...(onLine(e, 'e', 354.7) ? [cut(e, 99.6, 100.5, FLOORS[0] + 0.1, FLOORS[0] + 2.2, { fill: grey, door: true })] : []),
  ];
  volume(s, look, RING, ROOF, 0.35, openings, { core: true, glass });

  // Projecting boxes: from the head of one storey to just above the next floor.
  for (const r of RIBBONS) {
    if (!r.out || !r.box) continue;
    const [a, b] = r.box, middle = (a + b) / 2, across = r.face === 'n' || r.face === 's', sign = r.face === 's' || r.face === 'e' ? 1 : -1;
    const put = (y0: number, y1: number) => {
      const at = r.line + sign * r.out! / 2;
      if (across) s.box(white, middle, at, up(y0), up(y1), b - a, r.out!); else s.box(white, at, middle, up(y0), up(y1), r.out!, b - a);
    };
    for (const i of r.boxFloors ?? r.floors) put(FLOORS[i] + HEAD + 0.02, i === 3 ? ROOF + 0.36 : FLOORS[i] + STOREY + 0.45);
  }
  // Panel joints on the blank walls.
  for (const [x, z, u0, u1] of [[352.9, 102.5], [354.7, 101.5], [351.1, 99], [350.2, 96.5], [386, 57], [383, 54.1], [380, 52.8], [363.9, 35.8], [359.8, 32.4, 0, 4.1], [361.7, 34], [351, 34, 0.02, 3.4]] as const) {
    const e = edgeNear(RING, x, z), length = Math.min(e.length, u1 ?? e.length);
    for (const f of FLOORS) for (const y of [f + 0.45, f + HEAD]) if (y > -4.4) s.onEdge(joint, e, u0 ?? 0, length, up(y - 0.012), up(y + 0.012), 0, 0.006);
  }

  // Lift and stair tower with the glass name strip.
  const tower = box4(346.5, 55.3, 361, 63.6);
  volume(s, look, tower, 14.35, 0.2, undefined, { y0: ROOF - 0.3, solid: false });
  s.box(m.plain(0x23767a, 0.4, 0.1), 347.45, 55.27, up(-1.1), up(9.2), 1.5, 0.06);
  s.box(pane(s, 0x3aa3a6, 0x9fe6e2), 347.45, 55.25, up(-1), up(9.1), 1.36, 0.06);
  for (let y = 0.9; y < 9; y += 2) s.box(frame, 347.45, 55.23, up(y - 0.02), up(y + 0.02), 1.5, 0.06);
  s.text('H\nD\nS\nI', 347.45, up(4), 55.18, Math.PI, 1.5, '#d8f4f0');

  // Entrance under the teal soffit.
  s.box(teal, 350.35, 49.75, up(5.18), up(5.24), 1.25, 11); s.box(teal, 351.02, 49.8, up(2.1), up(2.7), 0.06, 10.6);
  for (const z of [46.4, 49.6, 52.8]) s.box(lit, 350.35, z, up(5.15), up(5.18), 0.4, 0.4);
  const west = edgeNear(RING, 351, 45), floor = FLOORS[0] + 0.05;
  doors(s, bronze, glass, west, 52.1, 54.2, floor, 2.3, 2, 0.02);
  s.box(frame, 350.4, 53.15, up(-2.35), up(-2.2), 1.3, 3.2);

  // One-storey ledge on the west walk and the terrace over the garden room.
  volume(s, look, box4(344.85, 63.95, 349.3, 74.3), -0.9, 0.3, (e) => onLine(e, 'w', 344.85) ? spread(e, 65, 73.4, 3, 2.1, -3.6, -2.2, { frame, cols: 2 }) : [], { core: true, glass });
  const terrace = box4(361.2, 64.3, 366.05, 74.15);
  s.walls(terrace, up(-1), white, (e) => onLine(e, 'e', 366.05) ? [cut(e, 65.6, 73.4, -4.5, -2.3, { frame, cols: 6 })] : onLine(e, 's', 74.15) ? [cut(e, 362.8, 365.4, -4.5, -2.3, { frame, cols: 2, door: true })] : [], { glass });
  s.flatRoof(terrace, up(-0.95), s.pattern('paving', 0xb3afa6), white, 0.95, coping);
  const canvas = m.plain(0xe5e2d8, 0.9);
  s.column(grey, 363.8, 69.4, up(-0.95), up(1.5), 0.06); s.pitched(canvas, 363.8, 69.4, 2.7, 2.7, 0.4, up(1.35), 0.45, true, canvas, undefined, 0.04);
  s.column(grey, 363.8, 69.4, up(-0.25), up(-0.2), 1.1);
  for (const [x, z] of [[362.8, 68.7], [364.9, 70], [363.4, 70.5]] as const) s.box(bronze, x, z, up(-0.55), up(-0.48), 0.45, 0.45, 0.4);

  // Garden doors and their thin canopy.
  doors(s, bronze, glass, edgeNear(RING, 372, 64.3), 373.4, 375.4, floor, 2.3, 2, 0.02);
  s.box(frame, 374.8, 65.2, up(-2.25), up(-2.1), 17, 1.8);

  // Roof: white membrane, low plant, hatches.
  rooftopUnit(s, grey, bronze, 353.4, 59.4, 14.35, 2.4, 1.6, 0.9);
  for (const [x, z, w, d, h] of [[358.6, 43, 2.2, 1.6, 1], [371.6, 57.2, 2.4, 1.5, 0.9], [355.4, 78.4, 1.4, 2.2, 0.9], [355.2, 90, 1.2, 1.8, 0.8]] as const) rooftopUnit(s, grey, bronze, x, z, ROOF, w, d, h);
  for (const [x, z] of [[354, 39], [363, 47], [377, 60], [352.6, 71], [358, 85], [353, 94]] as const) vent(s, grey, x, z, ROOF, 0.55, 0.22);

  const font = '600 100px Helvetica, Arial, sans-serif', ink = '#4b4d50';
  s.text('DATA SCIENCE', 352.9, up(3.05), 102.55, 0, 0.5, ink, font);
  s.text('DATA SCIENCE', 386.05, up(5.2), 56.6, Math.PI / 2, 0.5, ink, font);
  s.text('DATA SCIENCE', 359.5, up(3.6), 32.35, Math.PI, 0.5, ink, font);
  return s.finish();
};
