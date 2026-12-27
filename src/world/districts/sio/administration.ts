import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { Fittings, Grid, row, type Hole } from './grid';
import { Site } from './kit';

/*
 * New Scripps Building, 1950s offices wrapped round the old one: cream walls, long dark windows to the sea and a broad brown
 * gravel roof. Roof edges, the light well, the carport and the skylights are read from the aerial; walls from a view along the
 * beach. The Director's Office beside it is known from the air only, so its walls are an estimate.
 */
const FLOOR = 9.85, WALL = 12.55, ROOF = 13;

export const buildAdministration: FacadeBuilder = (context) => {
  const site = Site.facade(context), g = new Grid(site, [0, 0]), f = new Fittings(g), { m } = site;
  const cream = site.tone(0xe3d5b8), brown = m.plain(0x5a4031, 0.8), gravel = site.tone(0x84654f, 0.97), soffit = site.pattern('boardsH', 0x8a6a4e);
  const frame = m.plain(0x3a2e26, 0.65), base = site.tone(0xcdbd9e), white = f.pale, brick = site.pattern('block', 0x9c5a45, 0.92);
  const pair = { cols: 2, rows: 1, frame }, y = [FLOOR + 0.85, FLOOR + 2.4] as const;
  const ring: PlanPoint[] = [[-1557.8, 1763.5], [-1535.3, 1763.5], [-1535.3, 1779.3], [-1549.4, 1779.3], [-1549.4, 1794], [-1539, 1794], [-1539, 1805.1],
    [-1562.7, 1805.1], [-1562.7, 1796], [-1561, 1796], [-1561, 1767.9], [-1557.8, 1767.9]];
  const holes: Hole[] = [
    // Seaward offices: one long window between timber posts.
    ...row('w', -1561, [1768.2, 1795.8], [FLOOR + 0.5, FLOOR + 2.4], 8, 3.1, { cols: 3, rows: 1, frame }),
    ...row('w', -1562.7, [1796.6, 1804.6], [FLOOR + 0.5, FLOOR + 2.4], 2, 3.2, { cols: 3, rows: 1, frame }),
    ...row('n', 1763.5, [-1557, -1549.5], y, 2, 2.4, pair),
    { side: 'n', at: 1763.5, along: [-1548.6, -1546.8], y: [FLOOR + 0.02, FLOOR + 2.25], cols: 2, frame, door: true },
    ...row('n', 1763.5, [-1545.6, -1536], y, 3, 2.1, pair),
    { side: 'e', at: -1535.3, along: [1766.2, 1768.3], y: [FLOOR + 0.02, FLOOR + 2.3], cols: 2, frame, door: true },
    { side: 'e', at: -1535.3, along: [1764.3, 1765.5], y: [FLOOR + 0.4, FLOOR + 2.3], frame },
    { side: 'e', at: -1535.3, along: [1772.6, 1773.7], y: [FLOOR + 0.02, FLOOR + 2.15], frame, fill: brown, door: true },
    ...row('e', -1549.4, [1779.8, 1793.6], y, 4, 2.2, pair),
    ...row('e', -1539, [1794.6, 1804.6], y, 2, 2.4, pair),
    { side: 'e', at: -1539, along: [1799, 1800.2], y: [FLOOR + 0.02, FLOOR + 2.15], rows: 2, frame, door: true },
    ...row('s', 1805.1, [-1546.6, -1539.6], y, 2, 2, pair),
  ];
  g.walls(ring, [5.4, WALL], cream, holes, { depth: 0.2 });
  site.band(base, ring, 5.4, FLOOR - 0.12, 0, 0.09);
  f.trims(holes, brown, undefined, 0.07);
  // Timber posts and beam ends along the sea front.
  for (let i = 0; i <= 8; i++) {
    const t = 1768.2 + 27.6 * i / 8;
    g.onWall(brown, 'w', -1561, [t - 0.1, t + 0.1], [FLOOR - 0.1, WALL], [0, 0.22]);
    g.onWall(brown, 'w', -1561, [t - 0.08, t + 0.08], [WALL - 0.28, WALL], [0.1, 1.15]);
  }
  for (const t of [1770.5, 1777.4, 1784.3, 1791.2]) f.louvre(base, 'w', -1561.09, [t, t + 1.1], [8.75, 9.35]);

  // --- Roofs: main sheet, the lower strip over the sea windows with its white gutter, and the south link --------------------
  const eave = (points: PlanPoint[], y0: number, y1: number) => {
    site.prism(soffit, points, y0 - 0.05, y0); site.prism(brown, points, y0, y1 - 0.02); site.band(brown, points, y1 - 0.02, y1 + 0.05, -0.12, 0.12); site.prism(gravel, points, y1 - 0.02, y1 + 0.01);
  };
  eave([[-1559.1, 1762.6], [-1534.6, 1762.6], [-1534.6, 1779.4], [-1548.9, 1779.4], [-1548.9, 1794.2], [-1548.9, 1799.4], [-1559.1, 1799.4]], WALL + 0.05, ROOF + 0.1);
  eave([[-1562.3, 1767], [-1559.1, 1767], [-1559.1, 1796.2], [-1562.3, 1796.2]], WALL, ROOF - 0.12);
  eave([[-1563.4, 1796.2], [-1559.1, 1796.2], [-1559.1, 1799.4], [-1548.9, 1799.4], [-1548.9, 1794.2], [-1538.3, 1794.2], [-1538.3, 1805.4], [-1563.4, 1805.4]], WALL, ROOF - 0.05);
  g.box(white, [-1562.5, -1562.18], [1767, 1796.2], [WALL + 0.02, ROOF - 0.02]);
  for (let i = 0; i <= 7; i++) f.downpipe(white, 'w', -1561, 1768.8 + i * 3.8, [FLOOR - 1.5, WALL - 0.02]);

  // --- Roof fittings, placed from the aerial --------------------------------------------------------------------------------------
  const top = ROOF + 0.11;
  g.box(gravel, [-1556, -1553.6], [1782.2, 1784.8], [top, top + 0.35]);
  f.skylight([-1549, -1548.2], [1772.2, 1773.8], top); f.skylight([-1538.6, -1537.8], [1772.4, 1773.2], top, 0.2);
  f.vents(top, [[-1548.7, 1775.6, 0.5, 0.45], [-1536, 1774, 0.9, 0.5], [-1535.4, 1774.4, 0.6, 0.3], [-1549.8, 1765.7, 0.4, 0.25], [-1544.2, 1765.5, 0.4, 0.25], [-1546.8, 1766.4, 1, 0.3], [-1555, 1774.5, 0.4, 0.1], [-1552.2, 1790.5, 0.4, 0.1]]);
  g.box(f.metal, [-1550.8, -1546.4], [1767.5, 1767.9], [top, top + 0.35]); g.box(f.metal, [-1546.8, -1546.4], [1767.9, 1776.8], [top, top + 0.35]);
  g.box(brown, [-1558.7, -1558.6], [1767.5, 1795.5], [top, top + 0.1]);
  f.handler([-1547.4, -1546], [1796.6, 1799.3], ROOF - 0.03, 0.9, 1);
  f.vents(ROOF - 0.03, [[-1541.6, 1802.4, 0.4, 0.5], [-1560.8, 1798, 0.5, 0.15], [-1560.8, 1803.2, 0.5, 0.15], [-1561.4, 1774, 0.4, 0.12], [-1561.4, 1788, 0.4, 0.12]]);

  // --- Entrance on Kennel Way: canopy, name, brick path and planter -----------------------------------------------------------------
  g.box(brown, [-1535.3, -1532.6], [1765.6, 1768.9], [FLOOR + 2.55, FLOOR + 2.75]);
  for (const t of [1765.8, 1768.7]) g.box(brown, [-1532.85, -1532.7], [t - 0.07, t + 0.07], [9.4, FLOOR + 2.55], true);
  g.text('Scripps Administration', 'e', -1532.6, 1767.25, FLOOR + 2.65, 0.17, '#efe6d3', undefined, 0.02);
  g.text('8622', 'e', -1535.3, 1769.2, FLOOR + 2.1, 0.2, '#4b3a2e');
  site.path(brick, [[-1534.9, 1767.25], [-1531.2, 1767.25]], 1.9, 0.1); site.path(brick, [[-1531.4, 1768.2], [-1531.4, 1762]], 1.8, 0.11);
  f.door('e', -1535.3, [1766.2, 1768.3], FLOOR, 0.2); f.door('n', 1763.5, [-1548.6, -1546.8], FLOOR, 0.2);
  f.lamp('e', -1535.3, 1765.85, FLOOR + 1.9); f.lamp('n', 1763.5, -1546.4, FLOOR + 1.9); f.lamp('e', -1539, 1798.7, FLOOR + 1.9);
  g.box(f.concrete, [-1535.2, -1533.6], [1769.6, 1771.3], [9.2, 10.35], true); g.box(site.ground('mulch', 0x5f4a34), [-1535, -1533.8], [1769.8, 1771.1], [10.3, 10.36]);
  f.bench([-1533.1, -1532.65], [1763.4, 1765.2], g.ground(-1533, 1764.3), soffit);

  // --- Green carport between the offices and the road, on four posts --------------------------------------------------------------------
  const green = site.pattern('seam', 0x7f8c74, 0.6, 0.15);
  site.slab(green, [[-1535.3, 12.3, 1771.9], [-1529.6, 12, 1771.9], [-1529.6, 12, 1778.8], [-1535.3, 12.3, 1778.8]], 0.12, brown);
  for (const [s, t] of [[-1529.9, 1772.2], [-1529.9, 1778.5], [-1534.9, 1778.5]] as const) g.box(brown, [s - 0.06, s + 0.06], [t - 0.06, t + 0.06], [9.4, 12], true);

  // --- Walled yard facing the lawn on the north, with a gate and steps down to the coast path ----------------------------------------------
  const yard = site.pattern('boardForm', 0xcdbf9f);
  for (const [s, t] of [[[-1557.6, -1549.6], [1758.6, 1758.8]], [[-1557.8, -1557.6], [1758.6, 1763.4]]] as [readonly [number, number], readonly [number, number]][]) g.box(yard, s, t, [5, 10.85], true);
  g.box(f.concrete, [-1557.6, -1546.4], [1758.8, 1763.5], [5, FLOOR - 0.02], true, true);
  f.bench([-1556.6, -1554.6], [1759.2, 1759.7], FLOOR - 0.02, soffit); f.umbrella(-1552.4, 1761, site.m.plain(0xdfe3dc, 0.8), FLOOR - 0.02);

  // Light well against the Old Scripps Building.
  g.rail([[-1546.8, 9.6, 1794.1], [-1549.3, 9.6, 1794.1]], brown, { infill: 'pickets' });
  return site.finish();
};

/** Director's Office: a low gravel-roofed pavilion with a timber deck round its seaward corner. */
export const buildDirector: FacadeBuilder = (context) => {
  const site = Site.facade(context), g = new Grid(site, [0, 0]), f = new Fittings(g), { m } = site;
  const board = site.pattern('boardsV', 0x8a5f42), dark = m.plain(0x3a2e26, 0.65), fascia = m.plain(0xd5cbb8, 0.7), gravel = site.tone(0xb5aea1, 0.97), stone = site.tone(0xcdbd9e);
  const deck = site.pattern('boardsH', 0x9b8a76), timber = m.plain(0x7b5b41, 0.85), glass = site.glazing(0x223033, 0xffcf8a), floor = 9.75, wall = 12.45;
  const ring: PlanPoint[] = [[-1555.9, 1805.2], [-1548.9, 1805.2], [-1548.9, 1806.5], [-1547.9, 1806.5], [-1547.9, 1809.7], [-1549.9, 1809.7], [-1549.9, 1811.3], [-1547.2, 1811.3], [-1547.2, 1821.7],
    [-1555.5, 1821.6], [-1556.3, 1820.9], [-1558.9, 1820.9], [-1560, 1821.6], [-1564.9, 1821.5], [-1564.8, 1808.2], [-1562.9, 1808.2], [-1562.9, 1809.3], [-1557.9, 1809.3], [-1557.9, 1811.4], [-1555.9, 1811.4]];
  const tall = { cols: 1, rows: 1, frame: dark };
  const holes: Hole[] = [
    { side: 'e', at: -1549.9, along: [1809.75, 1811.25], y: [floor + 0.02, floor + 2.3], cols: 1, frame: dark, door: true },
    { side: 'n', at: 1809.3, along: [-1562.4, -1558.4], y: [floor + 0.05, floor + 2.35], cols: 4, frame: dark, door: true },
    ...row('w', -1564.85, [1809, 1821], [floor + 0.25, floor + 2.35], 4, 2.6, { cols: 2, frame: dark }),
    ...row('w', -1555.9, [1805.6, 1811], [floor + 0.6, floor + 2.3], 2, 1.5, tall),
    { side: 's', at: 1820.9, along: [-1558.7, -1556.5], y: [floor + 0.4, floor + 2.3], cols: 2, frame: dark },
    { side: 's', at: 1821.55, along: [-1564, -1561], y: [floor + 0.4, floor + 2.3], cols: 3, frame: dark },
    ...row('s', 1821.65, [-1555, -1547.6], [floor + 0.85, floor + 2.3], 2, 2.2, { cols: 2, frame: dark }),
    ...row('e', -1547.2, [1812, 1821], [floor + 0.85, floor + 2.3], 2, 2.2, { cols: 2, frame: dark }),
    { side: 'e', at: -1547.9, along: [1807.3, 1808.9], y: [floor + 0.85, floor + 2.3], cols: 2, frame: dark },
  ];
  g.walls(ring, [6.6, wall], board, holes, { depth: 0.18, glass });
  site.band(stone, ring, 6.6, floor - 0.1, 0, 0.08);
  f.trims(holes, fascia, undefined, 0.06);
  site.flatRoof(ring, wall + 0.12, gravel, fascia, 0.06);
  site.band(fascia, ring, wall - 0.05, wall + 0.17, 0, 0.55);
  site.band(gravel, ring, wall + 0.17, wall + 0.19, 0, 0.5);
  f.skylight([-1560.3, -1559.1], [1813.9, 1815.1], wall + 0.12, 0.3); f.skylight([-1552, -1550.8], [1807, 1808.4], wall + 0.12, 0.3);
  f.vents(wall + 0.12, [[-1554.6, 1819, 0.4, 0.15], [-1562.4, 1819.6, 0.4, 0.15], [-1553.2, 1806.6, 0.6, 0.2], [-1549.6, 1814, 0.3, 0.1]]);
  f.door('e', -1549.9, [1809.75, 1811.25], floor, 0.18); f.lamp('e', -1547.9, 1809.4, floor + 1.9);
  g.text('Director\'s Office', 'e', -1547.2, 1813.2, floor + 2.45, 0.2, '#efe6d3');
  g.text('8620', 'e', -1547.9, 1806.9, floor + 2, 0.18, '#efe6d3');
  // Entrance court: porch slab and a slatted trellis on the way to the administration building.
  const g0 = g.ground(-1546.6, 1810.5);
  g.box(f.concrete, [-1549.9, -1546.9], [1809.6, 1811.4], [8.8, floor - 0.02], true, true);
  g.box(f.concrete, [-1546.9, -1546.5], [1809.4, 1811.6], [8.8, (g0 + floor) / 2], true, true);
  for (let i = 0; i < 16; i++) g.box(timber, [-1546.7, -1543.6], [1805.6 + i * 0.5, 1805.72 + i * 0.5], [12, 12.14]);
  for (const s of [-1546.5, -1543.8]) { g.box(timber, [s - 0.06, s + 0.06], [1805.4, 1813.4], [11.8, 12]); for (const t of [1805.6, 1813.2]) g.box(timber, [s - 0.07, s + 0.07], [t - 0.07, t + 0.07], [9, 11.8], true); }

  // Sea deck, cut across its outer corner.
  const edge: PlanPoint[] = [[-1564.3, 1805.4], [-1555.95, 1805.4], [-1555.95, 1811.4], [-1557.9, 1811.4], [-1557.9, 1809.3], [-1562.9, 1809.3], [-1562.9, 1808.2], [-1564.85, 1808.2], [-1564.85, 1820.2], [-1566, 1820.2], [-1567, 1814], [-1566.9, 1809]];
  site.prism(deck, edge, floor - 0.1, floor - 0.02); site.deck(edge, floor - 0.4, floor - 0.02);
  site.band(timber, edge, floor - 0.36, floor - 0.08, -0.1, 0.12);
  for (const [s, t] of [[-1566.6, 1809.2], [-1566.7, 1813.8], [-1565.8, 1820], [-1564.2, 1805.7], [-1560, 1805.7]] as const) g.box(timber, [s - 0.09, s + 0.09], [t - 0.09, t + 0.09], [6, floor - 0.3]);
  g.rail([[-1556.2, floor, 1805.5], [-1564.25, floor, 1805.5], [-1566.8, floor, 1809.05], [-1566.9, floor, 1814], [-1565.95, floor, 1820.1], [-1564.95, floor, 1820.1]], timber, { infill: 'pickets', height: 1, size: 0.07 });
  f.umbrella(-1560.6, 1807.3, m.plain(0xdfe3dc, 0.8), floor - 0.02); f.bench([-1566.4, -1565.95], [1810, 1812.4], floor - 0.02, timber);
  return site.finish();
};
