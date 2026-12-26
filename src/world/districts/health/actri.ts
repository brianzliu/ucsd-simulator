import type { FacadeBuilder, FacadeEdge } from '../facadeKit';
import { Build, type Ring } from './kit';

const TOP = 15.8;

/** Altman Clinical and Translational Research Institute: blue glass bars around a sunken court. */
export const actri: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p;
  const north: Ring = [[961.4, 197.7], [1020, 165], [1026.8, 177.2], [1018.5, 182], [998, 201], [969, 216.4]];
  const east: Ring = [[998, 201], [1018.5, 182], [1049, 223.9], [1017.5, 245.6], [1008, 232]];
  const west: Ring = [[938.5, 249.4], [961.4, 197.7], [969, 216.4], [977, 222.4], [959, 245.6]];
  const entry: Ring = [[990.3, 257.3], [1014.1, 241], [1007, 230.8], [980, 250.6]];
  const bar: Ring = [[938.5, 249.4], [944, 237], [999.4, 261.2], [994, 273.7]];
  const hall: Ring = [[944, 271.2], [951.2, 254.7], [980.6, 267.7], [962.5, 279.4]];

  /** White mullions over navy glass, with a lighter vision strip on every floor. */
  const curtain = (e: FacadeEdge, y0: number, y1: number, floor = 4.7) => {
    for (let y = y1 - 0.9; y > y0 + 2; y -= floor) {
      b.on(p.glass, e, 0.2, e.length - 0.2, y - 2.6, y - 1.5, 0, 0.05);
      b.on(p.slate, e, 0, e.length, y - 0.06, y + 0.06, 0, 0.14);
      b.on(p.slate, e, 0, e.length, y - 3.4, y - 3.28, 0, 0.14);
    }
    b.uprights(p.white, e, y0, y1, 1.55, 0.09, 0.24);
  };
  /** Concrete base with scattered slot windows below the glazed storeys. */
  const base = (e: FacadeEdge, foot: number, top: number) => {
    b.clad(p.concrete, e, foot, top, 0, e.length, 0.25);
    for (let j = 0, y = top - 3.4; y > foot + 1.5; y -= 4.7, j++) for (let u = 1.6 + (j % 2) * 0.8; u < e.length - 2; u += 2.5) b.on(p.glassDark, e, u, u + (Math.round(u * 3) % 3 ? 0.8 : 1.5), y, y + 1.9, 0.24, 0.05);
  };

  for (const [ring, top, sill] of [[north, TOP, -3.2], [east, TOP, -3.2], [west, TOP, -3.2], [entry, 10.9, -8.6]] as const) {
    const foot = b.body(p.glassNavy, ring, top, { roof: p.roofWhite });
    for (const e of b.edges(ring)) {
      if (foot < sill - 1) base(e, foot, sill);
      curtain(e, Math.max(foot, sill), top);
      b.clad(p.white, e, top - 0.1, top + 0.9, 0, e.length, 0.3);
    }
  }
  // Projecting bar: white portal frame around its glazed end, hung over the forecourt from concrete walls.
  const under = -3.2;
  b.prism(p.roofWhite, p.glassNavy, bar, under, TOP);
  b.blockRing(bar, under, TOP);
  for (const e of b.edges(bar)) {
    const end = e.length < 16;
    curtain(e, under, TOP, 4.75);
    b.clad(p.white, e, TOP - 0.2, TOP + 0.9, 0, e.length, end ? 1.3 : 0.3);
    b.clad(p.white, e, under - 0.5, under, 0, e.length, end ? 1.3 : 0.3);
    if (end) for (const u of [0, e.length - 0.7]) b.on(p.white, e, u, u + 0.7, under - 0.5, TOP + 0.9, 0, 1.3);
  }
  const stem: Ring = [[938.5, 249.4], [944, 237], [979, 252.4], [973.5, 264.8]];
  b.body(p.concrete, stem, under);
  const road = b.face(bar, 966, 261.6);
  b.clad(p.concrete, road, b.foot(hall), 13.6, road.dir[0] > 0 ? 20 : road.length - 34, road.dir[0] > 0 ? 34 : road.length - 20, 0.9);

  b.body(p.concrete, hall, 0.4, { roof: p.gravel });
  for (const e of b.edges(hall)) b.clad(p.concretePale, e, 0.2, 0.9, 0, e.length, 0.2);

  forecourt(b, b.face(entry, 1002, 249));
  // Glazed stair standing in the court.
  const stair: Ring = [[1000, 234], [1006.6, 229.4], [1010, 234.4], [1003.4, 239]];
  b.prism(p.roof, p.glassGreen, stair, b.foot(stair), 17.4);
  for (const e of b.edges(stair)) { b.uprights(p.frame, e, -7, 17.4, 1.5, 0.1, 0.14); b.courses(p.frame, e, -7, 17.4, 2.4, 0.1, 0.14); }
  for (const [x, z, w, d, yaw] of [[978, 200, 40, 6, 0.51], [955, 226, 34, 6, 1.15], [968, 256, 40, 6, -0.41], [1016, 206, 34, 12, -0.95]] as const) {
    b.box(p.rib, x, z, TOP, TOP + 1.4, w, d, yaw);
    b.box(p.unit, x, z, TOP + 1.4, TOP + 2.5, w * 0.7, d * 0.6, yaw);
  }
  return b.done();
};

/** Entrance colonnade with the lettered beam, benches and doors. */
function forecourt(b: Build, e: FacadeEdge) {
  const p = b.p, [x, z] = b.at(e, e.length / 2, 3), g = b.ground(x, z), beam = g + 4.1;
  b.on(p.white, e, -2, e.length + 5, beam, beam + 1.15, 4.6, 0.6);
  b.on(p.wood, e, -1, e.length + 4, beam + 0.5, beam + 0.7, 0, 4.7);
  b.on(p.white, e, -1, e.length + 4, beam + 0.7, beam + 1.1, 0, 4.7);
  for (let u = 1; u < e.length + 4; u += 7) {
    const [cx, cz] = b.at(e, u, 4.9);
    b.mass(p.concretePale, cx, cz, b.ground(cx, cz) - 0.6, beam, 1, 1, e.yaw);
  }
  b.on(p.glassDark, e, 0.4, e.length - 0.4, g - 0.4, beam, 0.02, 0.1);
  b.uprights(p.charcoal, e, g - 0.4, beam, 1.6, 0.1, 0.24);
  b.doors(e, 11.5, g, 4.6, 2.7, 0.2);
  b.sign('ALTMAN CLINICAL AND TRANSLATIONAL RESEARCH INSTITUTE', e, e.length / 2 + 1, beam + 0.58, 0.95, '#4a5156', 5.24, '700 88px Arial, sans-serif');
  for (const u of [4.5, 18.5, 25]) { const [bx, bz] = b.at(e, u, 8.6), h = b.ground(bx, bz); b.mass(p.concretePale, bx, bz, h - 0.2, h + 0.45, 2.4, 0.6, e.yaw); }
}
