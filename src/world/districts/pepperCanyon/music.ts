import { edgesOf, orientRing, type FacadeBuilder, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { groundAsl, lowest, offsetRing, Site, type Vec3 } from '../sio/kit';
import { coolGlass, UP } from './shared';

const FLOOR = UP - 4.4;
const PERGOLA = FLOOR + 9.7, BOX = FLOOR + 8.9, STUDIO = FLOOR + 12.6;

/** Rehearsal boxes behind the arcade, traced from the orthophoto, north to south. */
const BOXES: PlanPoint[][] = [
  [[274, 304.2], [295, 301], [297, 314.7], [276, 318.2]],
  [[277.8, 320.7], [295.4, 318], [297.3, 330.4], [280, 333.6]],
  [[279.6, 336.4], [297.9, 333.2], [300.2, 348.2], [281.8, 351.6]],
];
const HALL: PlanPoint[] = [[244.3, 320.7], [265, 317.9], [268.9, 342.9], [248, 346]];
const WEST: PlanPoint[] = [[243.2, 314.7], [274, 309.6], [284.3, 382], [282.6, 390.6], [255.7, 395.4], [248, 346]];
const STUDIOS: PlanPoint[] = [[280.7, 354.6], [307.5, 350], [313.6, 386], [306.4, 387.1], [305.9, 382.7], [302.3, 383.2], [298.2, 359.1], [281.8, 361.6]];

/** Conrad Prebys Music Center (LMN, 2009): cast concrete boxes, a concrete arcade and glazed studios. */
export const musicCenter: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s;
  const concrete = s.pattern('boardForm', 0xc6bda9), frame = s.tone(0xcfc8b8), dark = m.plain(0x3a3a3b, 0.5, 0.4);
  const glass = coolGlass(m, 0x25343d), frit = m.plain(0xc3d0cb, 0.25, 0.1), cap = m.plain(0x3d4042, 0.6, 0.3), roof = m.plain(0xe4e1d8, 0.95);
  const bamboo = m.plain(0x4b6a2c, 1), cane = m.plain(0x7d8a45, 0.9), steel = m.plain(0x8d9292, 0.45, 0.5), plant = m.plain(0x9ba0a1, 0.5, 0.4);

  const mass = (points: PlanPoint[], y1: number, solid = true) => {
    const ring = orientRing(points), foot = lowest(ring) - 0.9;
    s.prism(concrete, ring, foot, y1);
    s.prism(roof, offsetRing(ring, -0.35), y1, y1 + 0.03);
    s.band(cap, ring, y1, y1 + 0.4, -0.3, 0.33);
    if (solid) s.collideRing(ring, foot, y1);
    return ring;
  };
  const glazing = (e: FacadeEdge, u0: number, u1: number, y0: number, y1: number, pitch: number, rail = 0) => {
    s.onEdge(glass, e, u0, u1, y0, y1, 0, 0.08);
    const n = Math.max(1, Math.round((u1 - u0) / pitch));
    for (let i = 0; i <= n; i++) s.onEdge(dark, e, u0 + (u1 - u0) * i / n - 0.06, u0 + (u1 - u0) * i / n + 0.06, y0, y1, 0.05, 0.16);
    for (const y of rail ? [y0, y0 + rail, y1 - 0.1] : [y0, y1 - 0.1]) s.onEdge(dark, e, u0, u1, y, y + 0.1, 0.05, 0.14);
  };
  const longest = (ring: PlanPoint[], nx: number, nz: number) => edgesOf(ring).filter((e) => e.normal[0] * nx + e.normal[1] * nz > 0.9)
    .reduce((a, b) => a.length > b.length ? a : b);

  const boxes = BOXES.map((ring) => mass(ring, BOX));
  mass(HALL, FLOOR + 17.07);
  const west = mass(WEST, FLOOR + 11);
  mass([[265.7, 318.6], [275, 317.5], [284.3, 382], [276.4, 383]], FLOOR + 12.4, false);
  const studios = mass(STUDIOS, STUDIO);

  // The corner box is the experimental theatre: a tall glazed bay under a dark canopy on both streets.
  const northWall = longest(boxes[0], 0, -1), eastWall = longest(boxes[0], 1, 0);
  for (const [e, u0, u1] of [[northWall, 6.5, northWall.length], [eastWall, 0, 6]] as const) {
    glazing(e, u0, u1, FLOOR, FLOOR + 4.6, 1.45, 3.2);
    s.onEdge(cap, e, u0 - 0.3, u1 + 0.3, FLOOR + 4.6, FLOOR + 5.35, 0, 0.5);
  }
  s.onEdge(cap, eastWall, 0, eastWall.length, FLOOR + 4.6, FLOOR + 4.85, 0, 2.6);

  // Lobbies fill the slots between boxes, set back in two tall glazed storeys.
  const slots: PlanPoint[][] = [
    [[276, 317.4], [294.4, 314.6], [295, 318.9], [276.7, 321.6]],
    [[279, 333.2], [295.6, 330.4], [296.2, 334], [279.6, 336.9]],
    [[281.4, 351], [298.4, 348.1], [298.9, 352.2], [282, 355.4]],
  ];
  for (const [i, slot] of slots.entries()) {
    const ring = orientRing(slot), e = longest(ring, 1, 0);
    s.prism(glass, ring, FLOOR - 0.9, BOX + 1.6);
    s.prism(roof, ring, BOX + 1.6, BOX + 1.8);
    for (const y of [FLOOR + 4.4, BOX + 1.1]) s.onEdge(frame, e, -0.4, e.length + 0.4, y, y + 0.6, 0, 0.8);
    glazing(e, 0.1, e.length - 0.1, FLOOR, BOX + 1.1, 1.1, 2.6);
    s.collideRing(ring, FLOOR - 1, BOX);
    if (i === 1) {
      s.onEdge(cap, e, -2.2, e.length + 2.2, FLOOR + 3.55, FLOOR + 3.8, 0, 3.2);
      s.text('CONRAD PREBYS MUSIC CENTER', e.a[0] + e.dir[0] * e.length / 2 + e.normal[0] * 3.25, FLOOR + 4.05, e.a[1] + e.dir[1] * e.length / 2 + e.normal[1] * 3.25, e.yaw, 0.5, '#e8e4da', '500 100px Helvetica, Arial, sans-serif');
    }
  }

  // Free-standing concrete arcade along Rupertus Way and Russell Lane.
  const nw: PlanPoint = [241.8, 304.6], ne: PlanPoint = [298.4, 295.6], se: PlanPoint = [307, 349.8];
  const line = (a: PlanPoint, b: PlanPoint, t: number): PlanPoint => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const beam = (a: PlanPoint, b: PlanPoint) => s.beam(frame, [a[0], PERGOLA - 0.4, a[1]], [b[0], PERGOLA - 0.4, b[1]], 0.75, 0.8);
  const post = ([x, z]: PlanPoint) => s.box(frame, x, z, groundAsl(x, z) - 0.7, PERGOLA - 0.1, 0.85, 0.85, 0.158, true);
  beam(nw, ne); beam(ne, se); beam(nw, [243.2, 314.7]);
  const inner: PlanPoint[] = [[253.2, 312.9], [264, 311.1], [274, 304.2], [284.5, 302.5], [295, 301]];
  [0.18, 0.37, 0.55, 0.74, 0.93].forEach((t, i) => { const p = line(nw, ne, t); post(p); beam(p, inner[i]); });
  const back: PlanPoint[] = [[295.6, 305.6], [297, 314.7], [296, 322.5], [297.6, 332.3], [299.2, 341.5]];
  [0.165, 0.325, 0.49, 0.65, 0.81].forEach((t, i) => { const p = line(ne, se, t); post(p); beam(p, back[i]); });
  post(nw);
  // Bamboo between the arcade and the blank walls.
  const grove = (x0: number, z0: number, x1: number, z1: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count, x = x0 + (x1 - x0) * t + Math.sin(i * 5.1) * 0.35, z = z0 + (z1 - z0) * t + Math.cos(i * 3.7) * 0.35;
      const g = groundAsl(x, z), h = 3.4 + Math.sin(i * 7.7) * 0.9;
      s.column(cane, x, z, g - 0.2, g + h, 0.05);
      for (let k = 0; k < 22; k++) {
        const a = k * 2.4 + i, up = 0.35 + (h - 0.3) * ((k + 0.5) / 22), r = 0.5 - 0.25 * k / 22;
        const root: Vec3 = [x, g + up, z], tip: Vec3 = [x + Math.cos(a) * r, g + up + 0.12 - 0.3 * (k % 3) / 2, z + Math.sin(a) * r];
        s.beam(bamboo, root, tip, 0.24, 0.05);
      }
    }
  };
  grove(245, 308.2, 272, 303.9, 30); grove(297.8, 322, 299, 329.8, 9); grove(300, 336, 301.8, 347, 12); grove(275.5, 302.8, 280.5, 302, 5);

  // Faculty studios: three storeys of fritted glass with slot windows between concrete slab edges.
  for (const e of edgesOf(studios)) {
    if (e.length < 3) continue;
    const n = Math.max(1, Math.round(e.length / 3.05)), pitch = e.length / n;
    for (let f = 0; f < 3; f++) {
      const y0 = FLOOR + 0.35 + f * 4.15, y1 = y0 + 3.45;
      s.onEdge(frit, e, 0.3, e.length - 0.3, y0, y1, 0, 0.14);
      for (let i = 0; i < n; i++) {
        const u = i * pitch + (f % 2 ? 0.4 : 1.5);
        s.onEdge(f ? glass : dark, e, Math.max(0.4, u), Math.min(e.length - 0.4, u + (f ? 0.95 : 0.12)), y0 + (f ? 0.7 : 0), y1 - 0.02, 0.1, 0.07);
        if (i) s.onEdge(dark, e, i * pitch - 0.02, i * pitch + 0.02, y0, y1, 0.13, 0.03);
      }
    }
    for (const y of [FLOOR + 3.8, FLOOR + 7.95]) s.onEdge(frame, e, 0, e.length, y, y + 0.7, 0, 0.26);
    s.onEdge(cap, e, -0.2, e.length + 0.2, STUDIO - 0.35, STUDIO + 0.12, 0, 0.3);
  }

  // West and south sides are plain concrete with a few office windows.
  for (const e of edgesOf(west)) {
    if (e.length < 12 || (e.normal[0] > 0.7)) continue;
    const y = groundAsl(e.a[0] + e.dir[0] * e.length / 2 + e.normal[0], e.a[1] + e.dir[1] * e.length / 2 + e.normal[1]);
    for (let u = 5; u < e.length - 3; u += 7.5) for (const up of [1.1, 5]) glazing(e, u, u + 2.4, Math.max(y, FLOOR) + up, Math.max(y, FLOOR) + up + 2, 1.2);
  }

  // Stepped concrete court between the studios and the main block, open to the south.
  const court = (t: number, y: number): Vec3 => [294.8 - 3.8 * t * 0.157 + 4 * t * 0.157, y, 386 - 21 * t];
  s.stairs(frame, [292.6, groundAsl(292.6, 384.5), 384.5], [289.6, FLOOR + 2.1, 366.5], 9, 0.32);
  s.box(frame, 289.3, 364, FLOOR - 1, FLOOR + 2.1, 12.5, 4.4, 0.158, true, true);
  s.box(bamboo, 297.6, 370, FLOOR - 0.4, FLOOR + 0.9, 3, 12, 0.158);
  s.rail([court(0.02, groundAsl(295, 385.5)), [296.6, FLOOR + 2.1, 365.4]], steel, { collide: false });
  // Air handlers and ducts along the central roof strip.
  for (const [x, z, l] of [[270.4, 329, 14], [276.6, 346, 13], [279, 369, 17]]) s.box(plant, x, z, FLOOR + 12.4, FLOOR + 14.2, 3, l, 0.158);
  return s.finish();
};
