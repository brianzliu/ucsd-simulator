import * as THREE from 'three';
import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { block, own, plant } from './blocks';
import { groundAsl, offsetRing, rect, Site, turned } from './kit';
import type { Vec3 } from './kit';

/** Ritter Hall: stucco laboratories under a clay-tile skirt roof, joined to a five-storey concrete range. */
export const buildRitter: FacadeBuilder = (context) => {
  const { site, door } = own(context), { m } = site;
  const stucco = site.tone(0xe2d5bd), concrete = site.pattern('panels', 0xbdb8ac), frame = m.plain(0x4d5557, 0.6);
  const west = rect(-1516.9, 1752.7, -1482.6, 1769.4);
  block(site, {
    ring: west, floors: [10.2, 14, 17.8], top: 21.2, wall: stucco, windows: 'punched', frame, sill: 0.95, head: 2.6, pitch: 3.4, width: 1.9, cols: 2,
    roof: site.tone(0x8f8a80), parapet: 0.2, doors: [{ ...door, width: 2.4, height: 2.5, canopy: site.tone(0xd9cdb6) }],
  });
  // Clay-tile skirt around the mechanical well.
  const tile = site.pattern('tile', 0xa4573a), eave = offsetRing(west, 0.75), rim = offsetRing(west, -2.4);
  for (const [i, edge] of edgesOf(eave).entries()) {
    const c = rim[i], d = rim[(i + 1) % rim.length];
    site.slab(tile, [[edge.a[0], 21.1, edge.a[1]], [edge.b[0], 21.1, edge.b[1]], [d[0], 23.4, d[1]], [c[0], 23.4, c[1]]], 0.2, stucco);
  }
  site.band(stucco, rim, 21, 23.45, -0.2, 0.2);
  plant(site, 21.2, [[-1508, 1761, 6, 4, 2], [-1498, 1761, 5, 5, 1.7], [-1489, 1761, 4, 4, 2.1]]);

  const east = rect(-1480.2, 1735.6, -1466, 1768.4);
  block(site, {
    ring: east, floors: [10.3, 14.2, 18.1, 22, 25.9], top: 29.6, wall: concrete, windows: 'ribbon', frame, sill: 1, head: 2.6, pitch: 1.6, end: 1.1,
    roof: site.tone(0xd9d6cd), band: { material: site.tone(0xc9c4b8), out: 0.35, below: 0.3, above: 0.85 }, shortest: 6,
  });
  block(site, { ring: rect(-1481.8, 1765.7, -1470.7, 1772.2), floors: [10.4, 14.2, 18.1, 22, 25.9], top: 30.4, wall: stucco, windows: 'punched', frame, pitch: 9, width: 1.2, roof: site.tone(0xc9c4b8) });
  site.box(stucco, -1481.4, 1755.7, 9, 21, 4.6, 6);
  plant(site, 29.6, [[-1473, 1745, 7, 9, 2.4], [-1473, 1758, 5, 5, 1.8]]);
  site.text('Ritter Hall', -1490.9, 20.4, 1769.5, 0, 0.55, '#4b4136');
  return site.finish();
};

/** Eckart Building: aggregate concrete library stepping down the slope under rooflight trays. */
export const buildEckart: FacadeBuilder = (context) => {
  const { site, door } = own(context), { m } = site;
  const aggregate = site.tone(0xa79c8a), smooth = site.tone(0xbdb4a4), frame = m.plain(0x3b3a37, 0.6), pale = site.tone(0xe3dfd6);
  const west: PlanPoint[] = [[-1407, 1514.3], [-1419.8, 1554.8], [-1393.9, 1564.1], [-1380.8, 1523]];
  block(site, {
    ring: west, floors: [27, 31.2], top: 35.2, wall: aggregate, windows: 'ribbon', frame, sill: 1, head: 2.9, pitch: 1.5, end: 1.6, depth: 0.7,
    roof: smooth, band: { material: smooth, out: 0.5, below: 0.4, above: 0.7 }, posts: { material: aggregate, pitch: 5.6, size: 0.55 }, parapet: 0.8,
  });
  // Rooflight trays, each a step above the last towards the hill.
  const yaw = 1.265;
  for (let i = 0; i < 4; i++) {
    const x = -1410.6 + i * 6.3, z = 1535.4 + i * 1.7, y = 35.2 + i * 0.55;
    site.prism(smooth, turned(x, z, 35, 5.6, yaw), y - 0.4, y + 0.7);
    site.prism(site.glazing(0x4a5b61), turned(x - 1.7, z - 0.5, 32, 1.4, yaw), y + 0.7, y + 1.25);
  }
  const east: PlanPoint[] = [[-1380.5, 1506.5], [-1369.1, 1509.6], [-1375.8, 1533], [-1372, 1536.1], [-1385.5, 1576.7], [-1396.3, 1572.3], [-1393.9, 1564.1], [-1380.8, 1523], [-1387.3, 1521.1]];
  block(site, {
    ring: east, floors: [38.4], top: 42.6, wall: aggregate, windows: 'ribbon', frame, sill: 0.9, head: 2.8, pitch: 1.5, end: 1.2, shortest: 5, roof: pale,
    band: { material: smooth, out: 0.4, below: 0.4, above: 0.7 }, doors: [{ ...door, width: 2.4, height: 2.5, canopy: smooth }],
  });
  plant(site, 42.6, [[-1378, 1520, 4, 6, 1.8], [-1382, 1553, 5, 8, 2.2]], yaw);
  return site.finish();
};

/** Sverdrup Hall: white grid of mullions, turquoise spandrels and strip windows. */
export const buildSverdrup: FacadeBuilder = (context) => {
  const { site, ring, door } = own(context), { m } = site;
  const white = site.tone(0xe9e6db), aqua = m.plain(0x5fa6a4, 0.55), fin = m.plain(0xf0eee6, 0.6), floors = [13.8, 17.7, 21.6, 25.5], top = 29.2;
  block(site, {
    ring, floors, top, wall: white, windows: 'ribbon', frame: fin, sill: 1.05, head: 3.1, pitch: 1.6, end: 0.9, shortest: 9, roof: site.tone(0xdedbd2),
    parapet: 0.4, doors: [{ ...door, width: 2.6, height: 2.6, canopy: white }], depth: 0.22,
  });
  for (const edge of edgesOf(ring)) if (edge.length > 30) {
    for (const floor of floors) site.onEdge(aqua, edge, 0.9, edge.length - 0.9, floor + 0.05, floor + 1, 0, 0.05);
    const n = Math.round((edge.length - 1.8) / 3.2);
    for (let i = 0; i <= n; i++) { const u = 0.9 + (edge.length - 1.8) * i / n; site.onEdge(fin, edge, u - 0.08, u + 0.08, floors[0] - 1.4, top, 0, 0.26); }
  }
  plant(site, top, [[-1478, 1853, 8, 5, 2.4], [-1464, 1853, 11, 4, 1.8], [-1447, 1853, 9, 5, 2.5], [-1432, 1853, 7, 4, 1.7]]);
  site.text('SVERDRUP HALL', -1453.9, 17.05, 1868.75, 0, 0.42, '#3c4648');
  return site.finish();
};

/** Sumner Auditorium: fan-shaped hall and the open colonnade beside it. */
export const buildSumner: FacadeBuilder = (context) => {
  const { site } = own(context);
  const cream = site.tone(0xe3d6bb), roof = site.tone(0xe9e7df), dark = site.m.plain(0x474a48, 0.6);
  const hall: PlanPoint[] = [[-1427.4, 1794.4], [-1427.4, 1812.8], [-1439.7, 1807.4], [-1441.8, 1805.2], [-1441.8, 1802.1], [-1439.1, 1799.9]];
  site.walls(hall, 22.8, cream, (edge) => edge.normal[0] > 0.9 ? [{ u0: 6.2, u1: 12.2, y0: 18.05, y1: 20.8, cols: 4, frame: dark, door: true }] : [], { depth: 0.25 });
  const at = (p: PlanPoint, y: number): Vec3 => [p[0], y, p[1]];
  // Roof falls from the stage to the foyer.
  const top = offsetRing(orientRing(hall), 0.5).map((p) => at(p, 23.9 - (p[0] + 1442) * 0.07));
  site.slab(roof, top, 0.7, cream);
  for (const edge of edgesOf(orientRing(hall))) site.onEdge(cream, edge, 0, edge.length, 22, 22.95, -0.3, 0.3);
  // Colonnade: rectangular piers in two rows beneath one long canopy.
  const canopy = rect(-1428.4, 1792.3, -1417, 1841.4);
  site.prism(cream, canopy, 21.6, 22.3);
  site.prism(roof, offsetRing(canopy, -0.3), 22.3, 22.36);
  for (let i = 0; i <= 8; i++) {
    const z = 1793.2 + i * 5.9;
    for (const x of [-1427.4, -1418]) {
      if (x < -1420 && z > 1794 && z < 1813.5) continue;
      site.box(cream, x, z, groundAsl(x, z) - 0.6, 21.6, 0.75, 0.4, 0, true);
    }
    site.box(cream, -1422.7, z, 21.35, 21.6, 10, 0.4);
  }
  site.text('Sumner Auditorium', -1427.2, 21.1, 1803.6, Math.PI / 2, 0.38, '#5a5043');
  return site.finish();
};

/** Kaplan Laboratory and Experimental Aquarium. */
export const buildKaplan: FacadeBuilder = (context) => {
  const { site, ring, door } = own(context);
  block(site, {
    ring, floors: [11.1, 14.7], top: 18.2, wall: site.tone(0xddd0b8), windows: 'punched', frame: site.m.plain(0x4d5557, 0.6), pitch: 3.5, width: 2, cols: 2, shortest: 8,
    roof: site.pattern('seam', 0x93a2ad, 0.55, 0.15), eave: { out: 0.6, thick: 0.4, fascia: site.tone(0xcabfa9) }, doors: [{ ...door, width: 2, height: 2.4 }],
  });
  return site.finish();
};

/** Scholander Hall: sage-panelled tower with a tall glazed stair and a cream block whose upper floor leans out. */
export const buildScholander: FacadeBuilder = (context) => {
  const { site, door } = own(context), { m } = site;
  const sage = site.pattern('boardsV', 0x9aa793), cream = site.tone(0xe6d5ac), dark = m.plain(0x2b3133, 0.5), roof = site.tone(0xcfccc2);
  const tower: PlanPoint[] = [[-1518, 1679.1], [-1521.9, 1690.2], [-1507.4, 1695.6], [-1503.4, 1684.1]];
  const front = edgesOf(orientRing(tower)).reduce((best, edge) => edge.normal[0] < best.normal[0] ? edge : best);
  block(site, {
    ring: tower, floors: [10, 13.8, 17.6], top: 21.6, wall: sage, windows: 'ribbon', frame: dark, pitch: 1.6, shortest: 12, roof, y0: 8.4,
    edge: (edge, usual) => edge.index === front.index ? [{ u0: edge.length / 2 - 2.6, u1: edge.length / 2 + 2.6, y0: 9.9, y1: 20.8, cols: 3, rows: 6, frame: dark }] : usual,
  });
  const lower: PlanPoint[] = [[-1507.4, 1695.6], [-1519.3, 1691.1], [-1523.7, 1703.8], [-1520.6, 1704.8], [-1514.9, 1702.8], [-1509, 1703.1], [-1506.2, 1695.3]];
  block(site, { ring: lower, floors: [10], top: 13.6, wall: cream, windows: 'punched', frame: dark, sill: 1.2, head: 2.4, pitch: 3.6, width: 1.5, shortest: 6, roof });
  block(site, {
    ring: offsetRing(orientRing(lower), 0.9), floors: [13.9], top: 17.9, wall: cream, windows: 'ribbon', frame: dark, sill: 1, head: 2.5, pitch: 1.5, shortest: 6, roof, y0: 13.4,
  });
  const range: PlanPoint[] = [[-1503.4, 1684.1], [-1489.2, 1689], [-1493, 1699.9], [-1506.2, 1695.3]];
  block(site, { ring: range, floors: [13.4], top: 17.6, wall: cream, windows: 'punched', frame: dark, pitch: 3.4, width: 2, cols: 2, roof, doors: [{ ...door, width: 2, height: 2.4 }] });
  plant(site, 21.6, [[-1512, 1688, 5, 4, 1.8]], 0.35);
  return site.finish();
};

/** Center for Coastal Studies, stepping down the bluff beside the pier. */
export const buildCoastalStudies: FacadeBuilder = (context) => {
  const { site, ring, door } = own(context), { m } = site;
  const cream = site.tone(0xe5dcc6), slat = site.pattern('boardsH', 0x9a6a48), frame = m.plain(0x5c4a3b, 0.7);
  block(site, {
    ring, floors: [5.6, 9.3, 13], top: 16.4, wall: cream, windows: 'ribbon', frame, sill: 0.95, head: 2.6, pitch: 1.5, end: 1, roof: site.tone(0xefede6),
    eave: { out: 1.1, thick: 0.4, fascia: cream, soffit: slat }, posts: { material: slat, pitch: 5.4, size: 0.3 }, doors: [{ ...door, width: 2.2, height: 2.4, canopy: slat }],
  });
  for (const edge of edgesOf(ring)) for (const floor of [9.3, 13]) site.onEdge(slat, edge, 1, edge.length - 1, floor - 0.1, floor + 0.85, 0, 0.12);
  return site.finish();
};

/** New Scripps administration: single-storey dark board-and-batten offices around Old Scripps. */
export const buildAdministration: FacadeBuilder = (context) => {
  const { site } = own(context), { m } = site;
  const board = site.pattern('boardsV', 0x5d4636), trim = m.plain(0x3f3128, 0.8), roof = site.tone(0x84705f), soffit = site.pattern('boardsH', 0x6e5341);
  const common = { wall: board, windows: 'punched' as const, frame: trim, sill: 1, head: 2.3, pitch: 3.2, width: 1.6, cols: 2, depth: 0.16, roof, eave: { out: 0.9, thick: 0.34, fascia: trim, soffit } };
  block(site, { ...common, ring: rect(-1561, 1767.8, -1535.5, 1779.4), floors: [9.8], top: 12.6, doors: [{ x: -1546.2, z: 1767.8, width: 2, height: 2.2 }] });
  block(site, { ...common, ring: rect(-1561, 1779.4, -1546.9, 1804.9), floors: [9.8], top: 12.55 });
  block(site, { ...common, ring: rect(-1546.9, 1794.1, -1539, 1805.1), floors: [9.9], top: 12.5 });
  // White-roofed car shelter in the north-east corner.
  site.box(m.plain(0xe9e8e2, 0.7), -1532.6, 1775.6, 12.5, 12.75, 5.6, 7.2);
  for (const [x, z] of [[-1535, 1772.4], [-1530.2, 1772.4], [-1535, 1778.8], [-1530.2, 1778.8]]) site.box(trim, x, z, 9.4, 12.5, 0.15, 0.15, 0, true);
  return site.finish();
};

/** Director's Office: low flat-roofed pavilion with a railed sea deck. */
export const buildDirector: FacadeBuilder = (context) => {
  const { site, ring, door } = own(context), { m } = site;
  const board = site.pattern('boardsV', 0x6a5140), trim = m.plain(0x453529, 0.8), deck = site.pattern('boardsH', 0x9b8a76);
  block(site, {
    ring, floors: [9.75], top: 12.6, wall: board, windows: 'ribbon', frame: trim, sill: 0.4, head: 2.3, pitch: 1.4, shortest: 3, depth: 0.16, roof: site.tone(0xa3a29c),
    eave: { out: 0.7, thick: 0.34, fascia: trim }, doors: [{ ...door, width: 1.8, height: 2.2 }],
  });
  site.box(deck, -1561.4, 1806.6, 8.2, 9.78, 10.6, 3, 0, true, true);
  site.box(deck, -1566.4, 1813.2, 8.2, 9.78, 2.8, 14, 0, true, true);
  site.rail([[-1556.2, 9.78, 1805.2], [-1567.7, 9.78, 1805.2], [-1567.7, 9.78, 1820.1], [-1565.2, 9.78, 1820.1]], m.plain(0x6b5a4a, 0.85), { infill: 'pickets', height: 1 });
  return site.finish();
};

/** Marine Science Development Center sheds: low, brown-roofed, buff walls. */
const shed = (floor: number, top: number, metal: boolean, floors = [floor]): FacadeBuilder => (context) => {
  const { site, ring, door } = own(context), { m } = site;
  const buff = site.tone(0xcfbf9f), trim = m.plain(0x5b4a3c, 0.8);
  block(site, {
    ring, floors, top, wall: buff, windows: 'punched', frame: trim, sill: 1.1, head: 2.4, pitch: 3.8, width: 1.8, cols: 2, shortest: 5,
    roof: metal ? site.pattern('seam', 0xa9afb0, 0.5, 0.2) : site.tone(0x7c6756), eave: { out: 0.7, thick: 0.35, fascia: trim }, doors: [{ ...door, width: 2.4, height: 2.5 }],
    edge: (edge, usual) => metal && edge.length > 20 ? [...usual.filter((o) => o.u0 < edge.length * 0.5), { u0: edge.length * 0.58, u1: edge.length * 0.58 + 4, y0: 10.9, y1: 14.2, fill: m.plain(0x8b8f8d, 0.6), door: true }] : usual,
  });
  return site.finish();
};
export const buildMsdcA = shed(9.3, 15.6, false, [9.3, 12.6]);
export const buildMsdcB = shed(10, 13.4, false);
export const buildMsdcC = shed(11.6, 15, false);
export const buildMsdcD = shed(10.7, 15, true);

/** Seawater tank beside Scholander Hall: round wall, water moat and pleated conical cover. */
export const buildTank: FacadeBuilder = (context) => {
  const site = Site.facade(context), { m } = site, [x, z] = [-1514.7, 1712.8], g = groundAsl(x, z);
  const wall = site.tone(0xcfc6b2), canvas = m.plain(0xdccfb4, 0.8);
  const ring = (r: number) => Array.from({ length: 28 }, (_, i): PlanPoint => [x + r * Math.cos(i * Math.PI / 14), z + r * Math.sin(i * Math.PI / 14)]);
  site.prism(wall, orientRing(ring(8.3)), g - 1.4, g + 1.5, [ring(8)]);
  site.prism(m.plain(0x2d7c93, 0.15, 0.1), orientRing(ring(8)), g + 0.9, g + 1.1);
  site.collide(x, z, g - 1, g + 1.5, 14, 14, 0.4);
  const cover: Vec3[][] = [];
  for (let i = 0; i < 28; i++) {
    const p = (k: number, r: number, y: number): Vec3 => [x + r * Math.cos(k * Math.PI / 14), y, z + r * Math.sin(k * Math.PI / 14)];
    cover.push([p(i, 7.2, g + 1.75), p(i + 0.5, 7.2, g + 2.1), [x, g + 4.3, z]], [p(i + 0.5, 7.2, g + 2.1), p(i + 1, 7.2, g + 1.75), [x, g + 4.3, z]]);
  }
  site.faces(canvas, cover);
  site.solid(m.plain(0xf0eee6, 0.6), new THREE.SphereGeometry(0.45, 12, 8).translate(x, g + 4.4, z));
  return site.finish();
};
