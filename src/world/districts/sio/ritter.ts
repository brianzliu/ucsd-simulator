import type { FacadeBuilder } from '../facadeKit';
import { edgesOf } from '../facadeKit';
import { Fittings, Grid, row, type Hole } from './grid';
import { offsetRing, rect, Site } from './kit';

/*
 * Ritter Hall: the 1931 laboratory under a skirt of clay tiles, joined to the white five-storey wing of 1956-60. The wing's
 * even rows of square windows come from the 1960s views off the hill, its hoods and both roofs from the aerial. The windows
 * of the 1931 part continue the same pattern as an estimate.
 */
export const buildRitter: FacadeBuilder = (context) => {
  const site = Site.facade(context), g = new Grid(site, [0, 0]), f = new Fittings(g), { m } = site;
  const stucco = site.tone(0xe6dac2), white = site.tone(0xe7e3d8), trim = m.plain(0xf0ebdd, 0.65), frame = m.plain(0x39474b, 0.55), tile = site.pattern('tile', 0xa8583a);
  const grey = site.tone(0xa9a8a2, 0.96), shade = m.plain(0xcfcabd, 0.7), door = m.plain(0x4a5e62, 0.55), concrete = f.concrete;

  // --- 1931 laboratory ------------------------------------------------------------------------------------------------------
  const X0 = -1516.9, X1 = -1482.6, N = 1752.7, S = 1769.4, floors = [10.95, 14.5, 18], TOP = 21.2, west = rect(X0, N, X1, S);
  const sash = { cols: 2, rows: 2, frame };
  const holes: Hole[] = floors.flatMap((y, level) => [
    ...row('s', S, [X0 + 0.7, -1494.2], [y + 0.85, y + 2.55], 7, 1.7, sash),
    ...(level ? row('s', S, [-1492.6, -1489.2], [y + 0.85, y + 2.55], 1, 2.2, { ...sash, cols: 3 }) : []),
    ...row('s', S, [-1488.2, X1 - 0.5], [y + 0.85, y + 2.55], 2, 1.7, sash),
    ...row('n', N, [X0 + 0.7, X1 - 0.6], [y + 0.85, y + 2.55], 11, 1.7, sash).filter((_, i) => level > 0 || (i !== 3 && i !== 7)),
    ...row('w', X0, [N + 0.8, S - 0.8], [y + 0.85, y + 2.55], 5, 1.7, sash),
  ]);
  const entrance: Hole = { side: 's', at: S, along: [-1492.2, -1489.6], y: [10.98, 13.4], cols: 2, rows: 1, frame, door: true };
  const yard: Hole[] = [
    { side: 'n', at: N, along: [-1506.8, -1504.4], y: [10.12, 12.9], frame, fill: door, door: true },
    { side: 'n', at: N, along: [-1494.6, -1492.6], y: [10.12, 12.4], cols: 2, frame, door: true },
  ];
  g.walls(west, [9.2, TOP], stucco, [...holes, entrance, ...yard], { depth: 0.32 });
  f.trims(holes, trim, undefined, 0.12);
  site.band(shade, west, 9.2, 11.55, 0, 0.07);
  site.band(trim, west, 14.2, 14.36, 0, 0.09);
  // Skirt of tiles with exposed rafter ends, round a sunken roof.
  const eave = offsetRing(west, 0.8), rim = offsetRing(west, -2.5);
  for (const [i, edge] of edgesOf(eave).entries()) {
    const c = rim[i], d = rim[(i + 1) % rim.length];
    site.slab(tile, [[edge.a[0], 21.05, edge.a[1]], [edge.b[0], 21.05, edge.b[1]], [d[0], 23.3, d[1]], [c[0], 23.3, c[1]]], 0.18, stucco);
    const n = Math.round(edge.length / 0.9);
    for (let k = 1; k < n; k++) site.onEdge(shade, edge, edge.length * k / n - 0.05, edge.length * k / n + 0.05, 20.82, 20.98, -0.8, 0.72);
  }
  site.band(trim, eave, 20.92, 21.08, -0.06, 0.1);
  site.band(stucco, rim, 21.4, 23.5, -0.22, 0.22);
  site.prism(grey, rim, 21.35, 21.5);
  // The two wells either side of the plant room, with the white ridge between the old roof slopes.
  g.box(m.plain(0xe8e8e2, 0.7), [-1514.2, -1503.6], [1760.8, 1761.7], [21.5, 22.6]); g.box(m.plain(0xe8e8e2, 0.7), [-1492.6, -1485.4], [1760.8, 1761.7], [21.5, 22.6]);
  site.walls(rect(-1502.8, 1755.6, -1492.8, 1763.8), 23.6, grey, () => [], { y0: 21.4, core: false });
  f.handler([-1502, -1497], [1756.4, 1758.8], 22.6, 1.7, 3); f.handler([-1496.4, -1493.4], [1756.4, 1760], 22.6, 1.4, 2); f.handler([-1501.6, -1495], [1760.6, 1762.8], 22.6, 1.3, 3);
  site.prism(grey, rect(-1502.8, 1755.6, -1492.8, 1763.8), 22.4, 22.6);
  f.vents(21.5, [[-1510, 1757.4, 2.6, 0.35], [-1506, 1765, 2.4, 0.35], [-1489, 1757.6, 2.5, 0.35], [-1487, 1765.4, 2.6, 0.25], [-1512, 1765.4, 2.3, 0.2]]);
  for (const c of [X0 + 0.35, -1493.4, -1488.6]) f.downpipe(trim, 's', S, c, [10.4, 20.8]);
  for (const c of [X0 + 0.35, -1500, X1 - 0.4]) f.downpipe(trim, 'n', N, c, [10, 20.8]);
  // Entrance: moulded surround, lamp each side, name above, and a wide step.
  g.onWall(trim, 's', S, [-1492.65, -1492.2], [10.4, 13.9], [0, 0.22]); g.onWall(trim, 's', S, [-1489.6, -1489.15], [10.4, 13.9], [0, 0.22]);
  g.onWall(trim, 's', S, [-1492.85, -1488.95], [13.4, 14.05], [0, 0.3]);
  g.text('Ritter Hall', 's', S, -1490.9, 13.72, 0.36, '#4b4136', '600 100px Palatino, Georgia, serif', 0.32);
  f.lamp('s', S, -1493, 12.5); f.lamp('s', S, -1488.8, 12.5); f.door('s', S, [-1492.2, -1489.6], 10.98, 0.32);
  g.box(concrete, [-1493.2, -1488.6], [S, S + 1.9], [10, 10.98], true, true);
  const step = g.ground(-1490.9, S + 2.6);
  if (step > 10.98) g.box(concrete, [-1493.2, -1488.6], [S + 1.9, S + 2.4], [10.2, (step + 10.98) / 2], true, true);
  site.path(site.pattern('paving', 0xc2b8a6), [[-1490.9, S + 1.8], [-1492.6, 1777.6]], 2.4, 0.11);
  f.bikes(-1487.4, S + 1.7, 3, 's');

  // --- Link and the white wing ------------------------------------------------------------------------------------------------------
  g.walls(rect(-1484.4, 1758.7, -1479, 1766), [9, 21.4], white, floors.map((y): Hole => ({ side: 'n', at: 1758.7, along: [-1482.4, -1480.6], y: [y + 0.9, y + 2.5], cols: 1, rows: 2, frame })));
  site.flatRoof(rect(-1484.4, 1758.7, -1479, 1766), 21.4, grey, white, 0.4, trim);
  f.handler([-1483.6, -1480.4], [1759.6, 1761.6], 21.4, 1.2, 2); f.handler([-1483.6, -1480.4], [1762.2, 1764.2], 21.4, 1.2, 2);

  const A0 = -1479.1, A1 = -1465, B0 = 1735.7, B1 = 1768.4, high = [10.3, 14.15, 18, 21.85, 25.7], CAP = 29.6, wing = rect(A0, B0, A1, B1);
  const square = { cols: 2, rows: 1, frame }, tall: Hole[] = [];
  high.forEach((y, level) => {
    if (level) tall.push(...row('e', A1, [B0 + 0.6, B1 - 0.6], [y + 1, y + 2.55], 12, 1.65, square));
    tall.push(...row('w', A0, [B0 + 0.6, level > 2 ? B1 - 3.4 : 1758], [y + 1, y + 2.55], level > 2 ? 10 : 8, 1.65, square));
    if (level > 1) tall.push(...row('n', B0, [A0 + 0.5, -1474.3], [y + 1, y + 2.55], 1, 1.65, square));
  });
  const back: Hole[] = [
    { side: 'w', at: A0, along: [1748.4, 1750.8], y: [10.12, 12.8], frame, fill: door, door: true },
    { side: 'e', at: A1, along: [1750.7, 1752.6], y: [13.62, 16], cols: 2, frame, door: true },
  ];
  const clear = tall.filter((h) => !back.some((d) => d.side === h.side && h.y[0] < d.y[1] + 0.1 && h.along[1] > d.along[0] - 0.1 && h.along[0] < d.along[1] + 0.1));
  g.walls(wing, [9, CAP], white, [...clear, ...back], { depth: 0.3 });
  // Sill courses tie each row together, and a metal hood shades every east and west window.
  for (const y of high) for (const [side, at] of [['e', A1], ['w', A0]] as const) if (y > 11 || side === 'w') g.onWall(trim, side, at, [B0, B1], [y + 0.88, y + 1], [0, 0.1]);
  for (const h of clear) if (h.side !== 'n') {
    g.onWall(shade, h.side, h.at, [h.along[0] - 0.12, h.along[1] + 0.12], [h.y[1] + 0.02, h.y[1] + 0.1], [0, 0.6]);
    for (const c of [h.along[0] - 0.09, h.along[1] + 0.09]) g.onWall(shade, h.side, h.at, [c - 0.03, c + 0.03], [h.y[1] - 0.5, h.y[1] + 0.04], [0, 0.5]);
  }
  site.flatRoof(wing, CAP, grey, white, 0.75, trim);
  // North stair bay and the taller stair tower on the south-west corner.
  const bay = rect(-1473.8, 1733.8, -1466.9, 1735.9);
  g.walls(bay, [9.5, CAP + 0.4], white, high.slice(1).map((y): Hole => ({ side: 'n', at: 1733.8, along: [-1471.2, -1469.5], y: [y - 0.6, y + 1.7], cols: 1, rows: 3, frame })));
  site.flatRoof(bay, CAP + 0.4, grey, white, 0.4, trim);
  const tower = rect(-1481.8, 1765.8, -1470.7, 1772.2), TT = 31;
  g.walls(tower, [9.8, TT], stucco, [
    ...high.slice(1).map((y): Hole => ({ side: 's', at: 1772.2, along: [-1475.2, -1474], y: [y + 0.2, y + 2.3], cols: 1, rows: 3, frame })),
    { side: 's', at: 1772.2, along: [-1473.6, -1471.4], y: [13.58, 15.95], cols: 2, frame, door: true },
    { side: 'w', at: -1481.8, along: [1769.9, 1771], y: [22.4, 24.6], rows: 3, frame }, { side: 'w', at: -1481.8, along: [1769.9, 1771], y: [26.2, 28.4], rows: 3, frame },
  ]);
  site.flatRoof(tower, TT, grey, stucco, 0.55, trim);
  g.box(grey, [-1477.2, -1471.4], [1766.6, 1769.6], [TT, TT + 1.5]);
  g.onWall(trim, 's', 1772.2, [-1474, -1471], [16.2, 16.36], [0, 1.5]); f.lamp('s', 1772.2, -1470.95, 15.4); f.door('s', 1772.2, [-1473.6, -1471.4], 13.58, 0.3);
  g.box(concrete, [-1474.2, -1470.8], [1772.2, 1773.9], [12.6, 13.6], true, true);
  g.text('Ritter Hall', 's', 1772.2, -1478.3, 28.6, 0.62, '#5b5348', '600 100px Palatino, Georgia, serif');
  // Garden door on the plaza side.
  g.onWall(trim, 'e', A1, [1750.3, 1753], [16.25, 16.4], [0, 1.4]); f.door('e', A1, [1750.7, 1752.6], 13.62, 0.3); f.lamp('e', A1, 1750.35, 15.3);
  for (const c of [B0 + 0.3, 1752.95, B1 - 0.3]) f.downpipe(trim, 'e', A1, c, [13, CAP + 0.3]);
  f.downpipe(trim, 'w', A0, B0 + 0.3, [10, CAP + 0.3]);

  // Wing roof, after the aerial: lift room, exhaust fans, ducts and tie-down rails.
  f.handler([-1478, -1475.2], [1749.6, 1752.6], CAP, 1.6, 2); f.handler([-1473.6, -1469.4], [1757.4, 1759.8], CAP, 1.8, 2); f.handler([-1474.4, -1471.6], [1763, 1765.4], CAP, 1.3, 1); f.handler([-1469.6, -1467.4], [1744, 1748], CAP, 1.4, 2);
  g.box(f.metal, [-1475.2, -1474.6], [1750.8, 1764], [CAP + 0.4, CAP + 0.95]); g.box(f.metal, [-1474.6, -1469.6], [1746, 1746.6], [CAP + 0.4, CAP + 0.95]);
  for (const s of [-1476.4, -1471.8, -1468.6]) g.box(shade, [s - 0.05, s + 0.05], [B0 + 1, B1 - 4], [CAP, CAP + 0.12]);
  f.vents(CAP, [[-1477.4, 1739, 1.6, 0.4], [-1475.2, 1741.6, 1.8, 0.4], [-1470.4, 1739.4, 1.5, 0.4], [-1467.6, 1752.4, 1.7, 0.4], [-1477.4, 1756, 1.4, 0.4], [-1467.4, 1760.6, 1.6, 0.35], [-1472.4, 1753.4, 2.2, 0.25], [-1468.4, 1764.8, 1, 0.3]]);
  return site.finish();
};

/*
 * Kaplan Laboratory and Experimental Aquarium: plain two-storey concrete, with seawater pipes along its grey roof.
 * Roof and yard are from the aerial. No clear picture of the walls was found, so their windows are an estimate.
 */
export const buildKaplan: FacadeBuilder = (context) => {
  const site = Site.facade(context), g = new Grid(site, [0, 0]), f = new Fittings(g), { m } = site;
  const wall = site.tone(0xdcd4c3), trim = m.plain(0xf0ebdd, 0.65), frame = m.plain(0x39474b, 0.55), roof = site.tone(0xadb6bd, 0.95), blue = m.plain(0x4f7f97, 0.5, 0.1), door = m.plain(0x4a5e62, 0.55);
  const X0 = -1513.8, X1 = -1479, N = 1724.1, S = 1737.6, TOP = 17.9, ring = rect(X0, N, X1, S), w = { cols: 3, rows: 2, frame };
  const holes: Hole[] = [
    ...row('s', S, [X0 + 0.6, X1 - 0.6], [14.7, 16.6], 9, 2.5, w), ...row('n', N, [X0 + 0.6, X1 - 0.6], [14.9, 16.6], 9, 2.5, w),
    ...row('w', X0, [N + 0.8, S - 0.8], [14.7, 16.6], 3, 2.5, w), ...row('w', X0, [N + 4.8, S - 0.8], [11.7, 13.3], 2, 2.5, w),
    ...row('s', S, [X0 + 0.6, -1506.2], [11.3, 13], 2, 2.5, w), ...row('s', S, [-1490.6, -1483], [11.3, 13], 2, 2.5, w),
    { side: 'n', at: N, along: [-1497.5, -1495.3], y: [12.72, 15 - 0.3], cols: 2, frame, door: true }, { side: 'w', at: X0, along: [1725.2, 1726.6], y: [11, 13.1], frame, fill: door, door: true },
  ];
  const high = holes.filter((h) => !(h.side === 'n' && !h.door && h.along[0] < -1495.2 && h.along[1] > -1497.6));
  g.walls(ring, [9.2, TOP], wall, high, { depth: 0.24 });
  f.trims(high, trim, undefined, 0.08);
  for (const y of [13.75, TOP - 0.5]) site.band(trim, ring, y, y + 0.12, 0, 0.05);
  // Shallow concrete piers between the bays.
  for (let i = 0; i <= 9; i++) for (const [side, at] of [['s', S], ['n', N]] as const) { const s = X0 + 0.6 + (X1 - X0 - 1.2) * i / 9; g.onWall(wall, side, at, [s - 0.16, s + 0.16], [9.4, TOP], [0, 0.14]); }
  site.flatRoof(ring, TOP, roof, wall, 0.35, trim);
  // Service doors to the yard.
  for (const [a, b] of [[-1505.4, -1502.4], [-1500.6, -1497.6], [-1495, -1492]] as const) f.shutter(site.m.plain(0xa8b0b1, 0.55, 0.2), 's', S, [a, b], [10, 12.9]);
  g.onWall(trim, 's', S, [-1506, -1491.4], [13.35, 13.5], [0, 1.8]);
  g.onWall(trim, 'n', N, [-1498.2, -1494.6], [15, 15.16], [0, 1.6]); f.door('n', N, [-1497.5, -1495.3], 12.72, 0.24); f.lamp('n', N, -1494.8, 14.3);
  g.box(f.concrete, [-1498.2, -1494.6], [N - 1.8, N], [11.6, 12.72], true, true);
  g.text('Kaplan Laboratory', 'n', N, -1496.4, 15.45, 0.3, '#4b4d4d');
  g.text('Experimental Aquarium', 's', S, -1498.7, 14.05, 0.32, '#4b4d4d');
  for (const s of [X0 + 0.3, -1501.9, X1 - 0.4]) f.downpipe(trim, 's', S, s, [10, TOP + 0.2]);

  // Pipe rack down the middle of the roof, with the seawater lines and the white return at its foot.
  for (let s = -1509.4; s <= -1482; s += 2.5) { g.box(f.dark, [s - 0.05, s + 0.05], [1728.6, 1728.7], [TOP, TOP + 1.1]); g.box(f.dark, [s - 0.05, s + 0.05], [1730.2, 1730.3], [TOP, TOP + 1.1]); g.box(f.dark, [s - 0.05, s + 0.05], [1728.5, 1730.4], [TOP + 0.95, TOP + 1.05]); }
  for (const [t, d, y] of [[1728.8, 0.22, 1.18], [1729.2, 0.3, 1.22], [1729.7, 0.16, 1.14], [1730, 0.2, 1.16]] as const) site.beam(t === 1729.2 ? blue : f.metal, g.p(-1509.8, TOP + y, t), g.p(-1481.8, TOP + y, t), d, d, 'cylinder');
  site.beam(f.pale, g.p(-1502.6, TOP + 0.3, 1731.2), g.p(-1484, TOP + 0.3, 1731.2), 0.36, 0.36, 'cylinder');
  site.beam(f.pale, g.p(-1512.4, TOP + 0.2, 1735.8), g.p(-1508.2, TOP + 0.2, 1731.8), 0.14, 0.14, 'cylinder');
  f.handler([-1509.4, -1508], [1728.2, 1730.6], TOP, 1.5, 1); f.skylight([-1482.4, -1481.4], [1725.2, 1726.2], TOP, 0.4);
  f.vents(TOP, [[-1501.4, 1726.8, 1.5, 0.3], [-1498.6, 1732.4, 0.7, 0.35], [-1493, 1732.2, 0.6, 0.4], [-1489, 1727, 1.3, 0.3], [-1484, 1734, 0.8, 0.3], [-1506, 1734.6, 0.5, 0.3], [-1511.6, 1726, 0.4, 0.15]]);
  // Timber bins and crates at the west end.
  const crate = site.pattern('boardsH', 0x8a5a43);
  for (const [s0, s1, t0, t1, h] of [[-1516, -1514.4, 1727.6, 1729.2, 1.2], [-1517, -1514.4, 1731, 1732.8, 1], [-1516.4, -1514.4, 1733.6, 1735.4, 1.4]] as const) { const y = g.ground((s0 + s1) / 2, (t0 + t1) / 2); g.box(crate, [s0, s1], [t0, t1], [y - 0.1, y + h], true); }
  const y = g.ground(-1477.2, 1727); f.handler([-1478, -1475.8], [1725.6, 1728.8], y - 0.1, 1.7, 2); g.block([-1478, -1475.8], [1725.6, 1728.8], [y, y + 1.7]);
  return site.finish();
};
