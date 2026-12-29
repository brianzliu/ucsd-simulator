import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { Fittings, Grid, type Hole } from './grid';
import { offsetRing, Site } from './kit';
import type { Vec3 } from './kit';

/*
 * Sumner Auditorium, 1960: a fan-shaped hall of ribbed concrete panels under a sloping roof, entered through red doors from a long
 * open colonnade. Shapes follow the 1960s views off the hill, a photograph of the south end beside Sverdrup Hall, and the
 * aerial, which also shows the planted openings in the canopy.
 */
export const buildSumner: FacadeBuilder = (context) => {
  const site = Site.facade(context), g = new Grid(site, [0, 0]), f = new Fittings(g), { m } = site;
  const concrete = site.tone(0xe2dac7), panel = site.tone(0xd3c8b0), rib = m.plain(0xc5b99f, 0.85), roof = site.tone(0xdedcd4), dark = m.plain(0x3a3d3d, 0.55, 0.2), red = m.plain(0xa8342a, 0.5);
  const teal = m.plain(0x2f7f80, 0.55), coral = m.plain(0xc96f5b, 0.6), paving = site.pattern('panels', 0xc9bfa9);
  const FLOOR = 18.45;
  // The nose is a half round, as the roof shows.
  const hall: PlanPoint[] = [[-1427.4, 1794.4], [-1427.4, 1812.8], [-1439, 1807.7], [-1440.7, 1806.6], [-1441.6, 1805.2], [-1441.9, 1803.6], [-1441.6, 1802], [-1440.6, 1800.6], [-1439, 1799.7]];
  const holes: Hole[] = [
    { side: 'e', at: -1427.4, along: [1797.2, 1799.2], y: [FLOOR + 0.02, 20.75], frame: dark, fill: red, door: true }, { side: 'e', at: -1427.4, along: [1807.8, 1809.8], y: [FLOOR + 0.02, 20.75], frame: dark, fill: red, door: true },
    { side: 'e', at: -1427.4, along: [1801.8, 1805.4], y: [FLOOR + 0.02, 20.9], cols: 4, rows: 1, frame: dark, door: true },
  ];
  g.walls(hall, [13.6, 22.9], panel, holes, { depth: 0.25 });
  // Precast panels: a rib at each joint on the long sides and the nose.
  for (const edge of edgesOf(orientRing(hall))) {
    const n = Math.max(1, Math.round(edge.length / 1.25));
    for (let i = 0; i < n; i++) {
      const u = edge.length * i / n + 0.02, z = edge.a[1] + edge.dir[1] * u;
      if (edge.normal[0] > 0.9 && holes.some((h) => z > h.along[0] - 0.12 && z < h.along[1] + 0.12)) continue;
      site.onEdge(rib, edge, u, u + 0.1, 13.6, 22.9, 0, 0.07);
    }
  }
  const slope = (x: number) => 24.35 - (x + 1442) * 0.075;
  site.slab(roof, offsetRing(orientRing(hall), 0.6).map((p): Vec3 => [p[0], slope(p[0]), p[1]]), 0.42, concrete);
  for (const edge of edgesOf(orientRing(hall))) site.faces(panel, [[[edge.a[0], 22.85, edge.a[1]], [edge.b[0], 22.85, edge.b[1]], [edge.b[0], slope(edge.b[0]) - 0.4, edge.b[1]], [edge.a[0], slope(edge.a[0]) - 0.4, edge.a[1]]]]);
  for (const [x, z] of [[-1436, 1800.2], [-1434, 1807], [-1430.6, 1799], [-1429.4, 1808.6]] as const) { const y = slope(x); g.column(f.metal, x, z, [y - 0.05, y + 0.45], 0.4); g.column(f.metal, x, z, [y + 0.45, y + 0.55], 0.65); }
  for (const s of [1799.5, 1800.4, 1806.6, 1807.5]) f.lamp('e', -1427.4, s, 20.4);
  for (const h of holes) if (h.fill) { f.door('e', -1427.4, h.along, FLOOR, 0.25); g.onWall(dark, 'e', -1427.4, [(h.along[0] + h.along[1]) / 2 - 0.02, (h.along[0] + h.along[1]) / 2 + 0.02], h.y, [-0.2, -0.17]); }
  f.door('e', -1427.4, [1802.7, 1804.5], FLOOR, 0.25);
  g.text('Sumner Auditorium', 'e', -1427.4, 1803.6, 21.18, 0.32, '#4c463c');
  // Notice case and drinking fountain between the doors.
  g.onWall(dark, 'e', -1427.4, [1810.6, 1811.9], [19.4, 20.6], [0, 0.1]); g.onWall(f.pale, 'e', -1427.4, [1810.68, 1811.82], [19.48, 20.52], [0.1, 0.11]);
  g.onWall(f.metal, 'e', -1427.4, [1795.4, 1796.1], [19.1, 19.5], [0, 0.35]);

  // --- Colonnade ---------------------------------------------------------------------------------------------------------------------
  const X0 = -1428.4, X1 = -1417, Z0 = 1792.3, Z1 = 1840.9, UNDER = 21.72, canopy = g.rect([X0, X1], [Z0, Z1]);
  const wells = [1794.9, 1806.8, 1811.2, 1817, 1825.6].map((z) => Array.from({ length: 14 }, (_, i): PlanPoint => [-1419.9 + 0.62 * Math.cos(i * Math.PI / 7), z + 0.95 * Math.sin(i * Math.PI / 7)]));
  site.prism(concrete, canopy, UNDER, 22.18, wells); site.band(concrete, canopy, UNDER - 0.12, 22.3, -0.22, 0.22);
  site.prism(roof, offsetRing(canopy, -0.22), 22.18, 22.22, wells);
  for (const well of wells) site.band(concrete, well, 22.18, 22.34, 0, 0.1);
  for (let i = 0; i <= 9; i++) {
    const z = 1793.1 + i * 5.24;
    for (const x of [-1427.7, -1417.75]) {
      const inside = x < -1420 && z > 1794 && z < 1813.2;
      if (!inside) g.box(concrete, [x - 0.36, x + 0.36], [z - 0.19, z + 0.19], [Math.min(g.ground(x, z), FLOOR) - 0.7, UNDER], true);
    }
    g.box(concrete, [X0 + 0.2, X1 - 0.2], [z - 0.17, z + 0.17], [UNDER - 0.24, UNDER]);
    if (i < 9) for (const x of [-1424.6, -1421.6]) { g.column(f.pale, x, z + 2.62, [UNDER - 0.05, UNDER], 0.42); g.column(f.lit, x, z + 2.62, [UNDER - 0.065, UNDER - 0.05], 0.32); }
  }
  // Scored floor under the canopy, let into the terrace, and planters below the openings.
  const hall0 = g.rect([-1427.35, X1 - 0.1], [Z0 + 0.1, 1840]);
  site.drape(paving, hall0, 0.09, 1.8);
  for (const well of [wells[1], wells[3]]) {
    const [cx, cz] = [-1419.9, well[0][1]], y = g.ground(cx, cz);
    g.box(concrete, [cx - 0.75, cx + 0.75], [cz - 1.1, cz + 1.1], [y - 0.2, y + 0.45], true); g.box(site.ground('mulch', 0x5f4a34), [cx - 0.6, cx + 0.6], [cz - 0.95, cz + 0.95], [y + 0.4, y + 0.47]);
  }
  // Mosaic wall panels where the walk meets Sverdrup Hall.
  g.box(teal, [-1427.9, -1425.2], [1840.4, 1840.7], [17.6, UNDER - 0.12], true); g.box(coral, [-1420.4, -1417.6], [1840.4, 1840.7], [17.8, UNDER - 0.12], true);
  for (const z of [1799.8, 1832.4]) f.bench([-1418.9, -1418.35], [z - 1, z + 1], g.ground(-1418.6, z) + 0.05, m.plain(0x8b6a4c, 0.85));
  g.rail([[-1428, 18.4, 1814], [-1428, 18.4, 1819.6]], f.metal, { rails: 3 }); g.rail([[-1428, 18.5, 1830.6], [-1428, 18.5, 1839.6]], f.metal, { rails: 3 });
  return site.finish();
};
