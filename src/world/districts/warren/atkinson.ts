import { edgesOf, type FacadeBuilder, type PlanPoint } from '../facadeKit';
import { Site } from './kit';

/** Tower and auditorium/black-box wings from the campus survey extrusions (facilities 6661B and 6661). */
const TOWER: PlanPoint[] = [
  [261.7, -173.1], [253.1, -156.3], [228.6, -125.4], [233.2, -119.4], [247.6, -105.1], [283.9, -141.7],
  [285.7, -138.1], [290.3, -140.4], [292.5, -137.3], [298.7, -141.8], [315.2, -171.5], [287.5, -186.3],
  [284.7, -186.9], [282, -186.2], [264.6, -177],
];
const WEST_ROOF: PlanPoint[] = [[221.5, -178.8], [246, -147.6], [228.6, -125.4], [199.7, -155.8], [194.5, -160.8], [199.4, -170.8]];
const WEST_FLAT: PlanPoint[] = [[222.5, -177.6], [253.1, -156.3], [246, -147.6]];
const EAST_ROOF: PlanPoint[] = [[309.6, -161.6], [331.2, -121], [332.9, -119.3], [346, -132.1], [344, -134]];
const EAST_STREET: PlanPoint[] = [[316.1, -172.3], [309.6, -161.6], [344, -134], [349.4, -139.7]];
const EAST_FLAT: PlanPoint[] = [[299, -142.8], [326.9, -119.6], [329.4, -122.7], [331.2, -121], [309.6, -161.6]];
const TOP = 29.87;

export const atkinson: FacadeBuilder = (c) => {
  const s = new Site(c);
  const { b, m } = s;
  const panel = m.plain(0xdfe5ec, 0.42, 0.12);
  const seam = m.plain(0x8c97a5, 0.6);
  const slate = m.plain(0x5a6675, 0.4, 0.3);
  const fin = m.plain(0xc3d0d9, 0.4, 0.4);
  const blue = m.glass(0x527c9a, 0xffe2a4);
  const lit = m.glass(0xa9a17f, 0xffd884);
  const metalRoof = m.plain(0x97a2ae, 0.45, 0.35);
  const concrete = m.masonry(0xd8d6cf);
  const roof = m.masonry(0xd6d3ca);

  const tower = s.ring(TOWER);
  const foot = s.foot(tower);
  b.prism([roof, blue], tower, foot, TOP - 0.5);
  s.walls(tower, foot, TOP);
  const floors = [4.3, 8.55, 12.8, 17.1, 21.35, 25.6];
  const long = s.face(tower, 265.7, -123.4);
  const southwest = s.face(tower, 240.4, -112.2);
  const entry = s.face(tower, 295.6, -139.5);
  const stairBay = s.face(tower, 291.4, -138.8);
  const darkBay = s.face(tower, 288, -139.2);

  for (const e of edgesOf(tower)) {
    if (e.index === long.index || e.index === southwest.index) {
      // Horizontal composite panels with tall slot windows in projecting metal frames.
      s.solid(panel, e, foot, TOP);
      for (let y = 1.2; y < TOP - 0.4; y += 1.05) b.onEdge(seam, e, -0.3, e.length + 0.3, y, y + 0.035, 0.32, 0.012);
      const slots: [u: number, w: number, y0: number, y1: number][] = e.index === southwest.index
        ? [[5, 1.7, 5, 11.5], [12, 1.7, 14, 24]]
        // The four nearest the entry are photographed; the rest repeat their proportions.
        : [[47, 1.9, 13.4, 22.8], [41.4, 2.1, 15.6, 27], [35.4, 1.7, 5, 11.6], [32.4, 1.7, 6.6, 10.4],
          [27, 1.9, 13.8, 24.4], [20.5, 1.7, 4.8, 12], [15, 2, 17, 27], [8.6, 1.8, 8.8, 19]];
      for (const [u, w, y0, y1] of slots) {
        const at = e.a[0] > e.b[0] ? e.length - u : u;
        b.onEdge(blue, e, at - w / 2, at + w / 2, y0, y1, 0.32, 0.05);
        for (const side of [-1, 1]) b.onEdge(fin, e, at + side * w / 2 - 0.09, at + side * w / 2 + 0.09, y0, y1, 0.32, 0.5);
        for (const y of [y0, y1]) b.onEdge(fin, e, at - w / 2 - 0.09, at + w / 2 + 0.09, y - 0.09, y + 0.09, 0.32, 0.5);
        for (let y = y0 + 1.4; y < y1 - 0.5; y += 1.4) b.onEdge(slate, e, at - w / 2, at + w / 2, y, y + 0.07, 0.37, 0.04);
      }
      continue;
    }
    if (e.index === darkBay.index) {
      s.solid(slate, e, foot, TOP - 0.3);
      for (const [u, y0, y1] of [[1.2, 19, 27], [3.4, 14, 22], [2.2, 6, 12]] as const) {
        b.onEdge(blue, e, u - 0.35, u + 0.35, y0, y1, 0.32, 0.06);
      }
      continue;
    }
    const lobby = e.index === entry.index || e.index === stairBay.index;
    if (lobby) b.onEdge(lit, e, 0, e.length, 0, TOP - 1, 0, 0.06);
    s.curtain(e, foot, TOP - 0.5, floors, lobby ? 1.55 : 2.9, lobby ? fin : slate, lobby ? fin : slate, lobby ? 0.22 : 0.55, 0.12);
    if (!lobby) for (let u = 1.45; u < e.length; u += 2.9) b.onEdge(fin, e, u - 0.05, u + 0.05, 4.6, TOP - 1, 0.08, 0.22);
    s.solid(panel, e, TOP - 0.9, TOP + 0.35, 0, e.length, 0.45);
    if (lobby) s.solid(panel, e, 0, TOP, e.length - 0.45, e.length, 0.75);
  }
  s.solid(panel, entry, 3.35, 4.05, 0.6, entry.length - 0.6, 0.55);
  s.sign('ATKINSON HALL', entry, entry.length / 2, 3.72, 0.55, '#3b4654', 0.58, '600 88px Arial, sans-serif');
  for (const u of [2.4, 3.6, 4.8]) b.onEdge(slate, entry, u - 0.04, u + 0.04, 0.05, 3.2, 0.1, 0.1);

  // Penthouse rail and plant seen in the orthophoto.
  s.box(slate, 272, -146, TOP - 0.5, TOP + 2.8, 44, 17.5, Math.PI / 4);
  for (const [x, z] of [[279, -149], [264.5, -135.5]] as const) s.box(m.plain(0xd8cfa9, 0.6), x, z, TOP + 2.7, TOP + 4, 7, 13.5, Math.PI / 4);

  // Low wings: standing-seam roofs folding up from the lanes, flat strips beside the courts.
  const west = (x: number, z: number) => 7.4 + 5.4 * Math.min(1, Math.max(0, ((x - 197.5) * 0.71 + (z + 157.5) * -0.71) / 31));
  const ridge = (x: number, z: number) => 8.8 + 4 * Math.min(1, Math.max(0, ((x - 318) * 0.68 - (z + 132) * 0.73) / 20));
  const bodies: [PlanPoint[], (x: number, z: number) => number, typeof roof][] = [
    [WEST_ROOF, west, metalRoof], [WEST_FLAT, () => 9, roof], [EAST_ROOF, ridge, metalRoof],
    [EAST_STREET, (x, z) => x + z > 147 && z < -139 ? 9.6 : ridge(x, z), metalRoof], [EAST_FLAT, () => 8.6, roof],
  ];
  for (const [world, top, cap] of bodies) {
    const ring = s.ring(world);
    const low = s.foot(ring);
    s.wedge(cap, cap === roof ? panel : slate, world, low, top);
    s.walls(ring, low, 8);
    s.solid(concrete, s.face(ring, ...world[0]), low, 0.3);
  }
  // Courtyard side of the east wing: glazed doors in black frames under a pale fascia.
  const court = s.face(s.ring(EAST_FLAT), 312.9, -131.2);
  b.onEdge(blue, court, 1, court.length - 1, 0.1, 4, 0, 0.1);
  for (let u = 1; u < court.length - 1; u += 1.9) b.onEdge(m.plain(0x23282c), court, u, u + 0.12, 0, 4.05, 0.1, 0.1);
  s.solid(panel, court, 4.05, 8.75, 0, court.length, 0.35);
  // Voigt Drive side: dark ribbed panels over a concrete base.
  const street = s.face(s.ring(EAST_STREET), 332.8, -156);
  for (let u = 0.6; u < street.length; u += 2.4) b.onEdge(fin, street, u, u + 0.06, -1, 9.4, 0, 0.06);
  s.solid(concrete, street, s.foot(s.ring(EAST_STREET)), 1.2);

  // White steel pergola from the entry to the bear courtyard: one row of columns, cantilevered blades.
  const from: PlanPoint = [297.5, -138.5];
  const dir: PlanPoint = [0.466, 0.885];
  const side: PlanPoint = [-0.885, 0.466];
  const white = m.plain(0xe4e9ed, 0.5);
  const p = (t: number, o: number, y: number) => [from[0] + dir[0] * t + side[0] * o, y, from[1] + dir[1] * t + side[1] * o] as const;
  for (const o of [-0.4, 5]) s.bar(white, p(0.5, o, 3.95), p(31, o, 3.95), 0.16, 0.34);
  for (let t = 0.8; t < 31; t += 0.62) s.bar(white, p(t, -0.6, 3.9), p(t, 5.2, 3.9), 0.07, 0.24);
  for (let t = 1.2; t < 31; t += 3.7) {
    s.bar(white, p(t, -0.4, -0.6), p(t, -0.4, 4.1), 0.42, 0.42);
    const [x, , z] = p(t, -0.4, 0);
    const [px, pz] = s.at(x, z);
    s.collide(px, pz, -0.6, 4, 0.5, 0.5);
  }
  return s.done();
};
