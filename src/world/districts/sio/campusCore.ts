import * as THREE from 'three';
import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { block, own, plant } from './blocks';
import { Fittings, Grid } from './grid';
import { groundAsl, Site, turned } from './kit';
import type { Vec3 } from './kit';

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
    // Deep beams cross every tray, so the roof reads as a grid from the hill.
    for (let k = -4; k <= 4; k++) site.box(smooth, x + 0.302 * k * 4.2, z - 0.953 * k * 4.2, y + 0.5, y + 1.4, 0.4, 6.1, yaw);
  }
  const east: PlanPoint[] = [[-1380.5, 1506.5], [-1369.1, 1509.6], [-1375.8, 1533], [-1372, 1536.1], [-1385.5, 1576.7], [-1396.3, 1572.3], [-1393.9, 1564.1], [-1380.8, 1523], [-1387.3, 1521.1]];
  block(site, {
    ring: east, floors: [38.4], top: 42.6, wall: aggregate, windows: 'ribbon', frame, sill: 0.9, head: 2.8, pitch: 1.5, end: 1.2, shortest: 5, roof: pale,
    band: { material: smooth, out: 0.4, below: 0.4, above: 0.7 }, doors: [{ ...door, width: 2.4, height: 2.5, canopy: smooth }],
  });
  // White roof with the walled plant yard at its north end.
  const g = new Grid(site, [-1380.5, 1506.5], [-0.302, 0.953]), f = new Fittings(g);
  for (const [s, t] of [[[1, 12.6], [-10.4, -10]], [[12.4, 12.8], [-10.4, -1]], [[1, 1.4], [-10.4, -1]]] as [[number, number], [number, number]][]) g.box(smooth, s, t, [42.5, 44.6]);
  f.handler([2.4, 6.4], [-8.4, -5], 42.55, 1.8, 3); f.handler([7.6, 11.4], [-8.6, -6], 42.55, 1.6, 2); g.box(f.metal, [3, 11.6], [-3.6, -2.8], [43, 43.7]);
  f.vents(42.55, [[30, -4, 0.5, 0.3], [38, -3, 0.5, 0.3], [47, -5, 0.6, 0.3], [56, -4, 0.5, 0.3]]);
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
