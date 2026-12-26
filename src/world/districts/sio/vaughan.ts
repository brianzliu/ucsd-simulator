import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { block, plant } from './blocks';
import { groundAsl, Site } from './kit';
import type { Opening } from './kit';

const LEVELS = [13.7, 17.5, 21.3];

/** Vaughan Hall: three angled concrete-block office bars before a laboratory range, joined by a translucent-roofed atrium. */
export const buildVaughan: FacadeBuilder = (context) => {
  const site = Site.facade(context), { m } = site;
  const block8 = site.pattern('block', 0xb3ada2), concrete = site.tone(0xa9a69e), copper = m.plain(0x7d4a2c, 0.6);
  const shade = m.plain(0x8a6a4c, 0.8), steel = m.plain(0xa9afb1, 0.5, 0.25), roof = site.tone(0xd8d5cb), pale = m.plain(0xe8ebe6, 0.4);
  const frame = copper;

  // Laboratory range on the hill side.
  const labs: PlanPoint[] = [[-1439.4, 1719], [-1439.3, 1731.9], [-1425.5, 1731.4], [-1425.4, 1734.9], [-1421, 1734.9], [-1421, 1743.5],
    [-1414.8, 1743.5], [-1414.7, 1752], [-1427.5, 1752], [-1427.4, 1765.3], [-1427.4, 1786], [-1440.6, 1786], [-1440.6, 1719]];
  block(site, {
    ring: labs, floors: [...LEVELS, 25.1], top: 28.2, wall: block8, windows: 'punched', frame, sill: 1, head: 2.6, pitch: 4.2, width: 2.6, cols: 2, end: 0.8,
    shortest: 5, roof, coping: concrete, band: { material: concrete, out: 0.06, below: 0.35, above: 0.1 }, y0: 12.6,
    doors: [{ x: -1418, z: 1743.5, width: 1.8, height: 2.3, canopy: concrete }],
  });
  block(site, {
    ring: [[-1427.4, 1765.3], [-1414.4, 1765.3], [-1414.4, 1768.3], [-1410.1, 1768.3], [-1410.1, 1774.3], [-1404.6, 1776.1], [-1404.5, 1785.9], [-1415.5, 1785.9], [-1415.5, 1787.6], [-1427.4, 1787.6]],
    floors: [17.5, 21.3], top: 25, wall: block8, windows: 'punched', frame, sill: 1, head: 2.6, pitch: 4, width: 2.4, cols: 2, shortest: 4, roof,
    coping: concrete, band: { material: concrete, out: 0.06, below: 0.35, above: 0.1 },
  });
  plant(site, 28.2, [[-1434, 1740, 5, 7, 2.2], [-1433, 1760, 5, 9, 2.6], [-1420, 1747.5, 4, 4, 1.6]]);

  // Office bars, each turned to the sea, with copper-framed bays and hung sunshades.
  const bars: PlanPoint[][] = [
    [[-1453.3, 1722.5], [-1453.3, 1726.6], [-1447.8, 1741], [-1442, 1738.8], [-1447.6, 1722.5]],
    [[-1450.6, 1742], [-1453.6, 1746.1], [-1448.4, 1759.8], [-1442.2, 1757.4], [-1446.6, 1742.6]],
    [[-1450.7, 1760.6], [-1453.2, 1765.1], [-1447.8, 1779.3], [-1441.8, 1777], [-1446.6, 1761.4]],
  ];
  for (const ring of bars) {
    block(site, {
      ring, floors: LEVELS, top: 24.9, wall: block8, windows: 'none', frame, roof, coping: concrete, band: { material: concrete, out: 0.06, below: 0.35, above: 0.08 }, y0: 12.9,
      edge: (edge) => edge.normal[0] < -0.5 && edge.length > 8 ? LEVELS.flatMap((floor, i) => [0.3, 0.7].map((at): Opening => ({
        u0: edge.length * at - 2.2, u1: edge.length * at + 2.2, y0: floor + (i ? 0.08 : 0.9), y1: floor + 2.75, cols: 4, frame,
      }))) : [],
    });
    for (const edge of edgesOf(orientRing(ring))) if (edge.normal[0] < -0.5 && edge.length > 8) for (const [i, floor] of LEVELS.entries()) for (const at of [0.3, 0.7]) {
      const u = edge.length * at;
      for (let k = 0; k < 5; k++) site.onEdge(shade, edge, u - 2.5, u + 2.5, floor + 2.95, floor + 3.03, 0.12 + k * 0.24, 0.13);
      for (const s of [-2.2, 2.2]) site.onEdge(shade, edge, u + s - 0.05, u + s + 0.05, floor + 2.82, floor + 2.96, 0, 1.35);
      if (!i) continue;
      site.onEdge(steel, edge, u - 2.2, u + 2.2, floor + 1.02, floor + 1.08, 0.06, 0.05);
      for (let k = 1; k < 6; k++) site.onEdge(steel, edge, u - 2.2, u + 2.2, floor + k * 0.17, floor + k * 0.17 + 0.02, 0.07, 0.02);
    }
  }
  // Translucent saw-tooth roofs over the open atrium, with stair and gallery behind.
  for (const [i, z0] of [1721.5, 1742, 1761.5].entries()) {
    const z1 = z0 + 18;
    site.slab(pale, [[-1453.4 + (i ? 1.6 : 0), 26.1, z0], [-1440.4, 28.6, z0], [-1440.4, 28.6, z1], [-1446.6, 27.4, z1]], 0.12, steel);
    for (let k = 0; k <= 4; k++) { const z = z0 + (z1 - z0) * k / 4; site.beam(steel, [-1451 + k * 1.05, 26.4 + k * 0.2, z], [-1440.4, 28.4, z], 0.1, 0.18); }
  }
  for (const floor of LEVELS.slice(1)) {
    site.box(concrete, -1441.6, 1751, floor - 0.25, floor, 1.9, 58);
    site.rail([[-1442.4, floor, 1722.5], [-1442.4, floor, 1779.5]], steel, { rails: 5, collide: false });
  }

  // Entrance block: name, loggia with slatted trellis, tall copper-framed lights over double doors.
  const entrance: PlanPoint[] = [[-1457.3, 1787.3], [-1454.3, 1794.8], [-1444, 1790.8], [-1440.6, 1789.4], [-1440.6, 1779.3], [-1447.8, 1779.3], [-1451, 1779.3], [-1451.1, 1784.8]];
  const front = edgesOf(orientRing(entrance)).find((edge) => edge.normal[0] < -0.8 && edge.length > 7);
  block(site, {
    ring: entrance, floors: LEVELS, top: 26.2, wall: block8, windows: 'punched', frame, sill: 1, head: 2.6, pitch: 4, width: 2, cols: 2, shortest: 9, roof, coping: concrete, y0: 12.6,
    edge: (edge, usual) => edge.index !== front?.index ? usual : [
      { u0: edge.length / 2 - 2.6, u1: edge.length / 2 + 2.6, y0: 13.72, y1: 16.3, cols: 4, frame, door: true },
      { u0: edge.length / 2 - 2.6, u1: edge.length / 2 + 2.6, y0: 16.4, y1: 19.2, cols: 4, frame },
      { u0: edge.length / 2 - 2.6, u1: edge.length / 2 + 2.6, y0: 20.7, y1: 24, cols: 4, rows: 1, frame },
    ],
  });
  if (front) {
    const mid = front.length / 2;
    for (const y of [13.5, 16.8, 20.1, 23.9]) site.onEdge(concrete, front, 0, front.length, y - 0.14, y + 0.14, 0, 0.05);
    for (const y of [19.5, 23.3]) {
      for (let k = 0; k < 7; k++) site.onEdge(shade, front, mid - 3.1, mid + 3.1, y, y + 0.08, 0.1 + k * 0.2, 0.1);
      for (const s of [-2.9, 0, 2.9]) site.onEdge(shade, front, mid + s - 0.06, mid + s + 0.06, y - 0.14, y, 0, 1.5);
    }
    for (let k = 0; k <= 6; k++) site.onEdge(steel, front, mid - 2.6, mid + 2.6, 20.8 + k * 0.17, 20.83 + k * 0.17, 0.05, 0.03);
    const at = (u: number, out: number): PlanPoint => [front.a[0] + front.dir[0] * u + front.normal[0] * out, front.a[1] + front.dir[1] * u + front.normal[1] * out];
    const [sx, sz] = at(mid, 0.05);
    site.text('Vaughan Hall', sx, 25.2, sz, front.yaw, 0.62, '#43423f', '600 100px Palatino, Georgia, serif');
    const [px, pz] = at(mid, 2.2), g = groundAsl(px, pz);
    site.box(concrete, px, pz, g - 0.6, 13.7, 8.4, 4.2, front.yaw);
    site.collide(px, pz, g - 0.6, 13.7, 8.4, 4.2, front.yaw, true, 'sio_deck');
    for (const s of [-3.7, 3.7]) { const [bx, bz] = at(mid + s, 2.6); site.box(concrete, bx, bz, g - 0.4, 14.2, 1.2, 3, front.yaw, true); }
  }
  return site.finish();
};
