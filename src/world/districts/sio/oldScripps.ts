import type { FacadeBuilder } from '../facadeKit';
import { edgesOf } from '../facadeKit';
import { rect, Site } from './kit';
import type { Opening } from './kit';

/** Old Scripps Building (George H. Scripps laboratory, 1910): plain stucco box, pier strips, dark sash windows. */
export const buildOldScripps: FacadeBuilder = (context) => {
  const site = Site.facade(context), { m } = site;
  const stucco = site.tone(0xe9ddc4), trim = site.tone(0xf0e6d0), sash = m.plain(0x25282b, 0.6), iron = m.plain(0x21342f, 0.6, 0.3);
  const X0 = -1546.6, X1 = -1522.8, Z0 = 1779.7, Z1 = 1793.9, G = 10.2, TOP = G + 8.3;
  const ring = rect(X0, Z0, X1, Z1);
  const bays = (length: number) => length > 20 ? 7 : 5;
  site.walls(ring, TOP, stucco, (edge) => {
    const n = bays(edge.length), pitch = edge.length / n, width = edge.length > 20 ? 2.05 : 1.75;
    const east = edge.normal[0] > 0.9;
    return Array.from({ length: n }, (_, i): Opening[] => {
      const u = pitch * (i + 0.5), middle = east && i === 2;
      const sashes = { cols: 2, rows: 2, frame: sash };
      return [
        middle ? { u0: u - 0.8, u1: u + 0.8, y0: G + 0.02, y1: G + 2.6, cols: 2, rows: 1, frame: sash, door: true }
          : { u0: u - width / 2, u1: u + width / 2, y0: G + 0.95, y1: G + 3.05, ...sashes },
        middle ? { u0: u - 0.7, u1: u + 0.7, y0: G + 4.25, y1: G + 6.75, cols: 2, rows: 3, frame: sash }
          : { u0: u - width / 2, u1: u + width / 2, y0: G + 4.7, y1: G + 6.8, ...sashes },
      ];
    }).flat();
  }, { depth: 0.24, glass: site.glazing() });
  for (const edge of edgesOf(ring)) {
    const n = bays(edge.length);
    for (let i = 0; i <= n; i++) {
      const u = edge.length * i / n, wide = i % n ? 0.32 : 0.45;
      site.onEdge(stucco, edge, Math.max(0, u - wide), Math.min(edge.length, u + wide), 8.4, G + 7.15, 0, 0.09);
    }
    for (let i = 0; i < n; i++) for (const sill of [G + 0.95, G + 4.7]) {
      const u = edge.length * (i + 0.5) / n;
      if (edge.normal[0] > 0.9 && i === 2) continue;
      site.onEdge(trim, edge, u - 1.12, u + 1.12, sill - 0.1, sill, 0, 0.07);
    }
    site.onEdge(stucco, edge, 0, edge.length, G + 7.15, TOP, 0, 0.09);
  }
  site.flatRoof(ring, TOP - 0.7, site.tone(0x7d6c5c), stucco, 0.7, trim);
  for (const x of [-1539.5, -1532]) site.pitched(site.glazing(0x55666b), x, 1786.4, 3.6, 3.4, 0, TOP - 0.35, 0.8, true, sash);
  for (const x of [-1536, -1529.5]) site.box(m.plain(0xc4c2ba, 0.7), x, 1791, TOP - 0.7, TOP + 0.35, 1.3, 1.1);

  // Kennel Way entrance: moulded surround, bracketed balcony and iron rail.
  const zc = (Z0 + Z1) / 2;
  for (const s of [-1, 1]) {
    site.box(trim, X1 + 0.1, zc + s * 1.05, G - 0.2, G + 3.05, 0.34, 0.42);
    site.box(trim, X1 + 0.42, zc + s * 1.15, G + 3.35, G + 3.85, 0.7, 0.22);
    site.box(trim, X1 + 0.28, zc + s * 1.15, G + 3.05, G + 3.35, 0.42, 0.22);
  }
  site.box(trim, X1 + 0.12, zc, G + 2.62, G + 3.05, 0.4, 2.6);
  site.box(trim, X1 + 0.5, zc, G + 3.85, G + 4.1, 1.15, 3.3);
  site.rail([[X1 + 0.05, G + 4.1, zc - 1.55], [X1 + 1, G + 4.1, zc - 1.55], [X1 + 1, G + 4.1, zc + 1.55], [X1 + 0.05, G + 4.1, zc + 1.55]],
    iron, { infill: 'pickets', height: 0.95, spacing: 1.55, collide: false });
  site.box(site.tone(0xd8d2c4), X1 + 0.6, zc, 9, G + 0.02, 1.4, 2.4);
  site.text('George H. Scripps', X1 + 0.14, G + 7.55, zc + 0.6, Math.PI / 2, 0.55, '#2a2723', '500 100px Palatino, Georgia, serif');
  // Copper downpipes with hopper heads at the street corners.
  for (const z of [Z0 + 0.35, Z1 - 0.35]) {
    site.column(m.plain(0x6e7470, 0.6), X1 + 0.16, z, 9.6, G + 7.3, 0.11);
    site.box(m.plain(0x6e7470, 0.6), X1 + 0.17, z, G + 7.2, G + 7.55, 0.24, 0.3);
  }
  return site.finish();
};
