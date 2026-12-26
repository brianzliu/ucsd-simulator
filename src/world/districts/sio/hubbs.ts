import { edgesOf } from '../facadeKit';
import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { offsetRing, rect, Site } from './kit';

/** Hubbs Hall: four stacked concrete trays over recessed redwood and glass, cut into the bluff. */
export const buildHubbs: FacadeBuilder = (context) => {
  const site = Site.facade(context), { m } = site;
  const concrete = site.pattern('boardForm', 0xc3b19a), beam = site.tone(0xb4a38e);
  const redwood = site.pattern('boardsV', 0x7a4a30), sash = m.plain(0x4a3226, 0.8), slat = m.plain(0x8a5a3c, 0.85);
  const soffit = site.tone(0x93897b), roof = site.tone(0xa7a29a);
  const X0 = -1491.2, X1 = -1457.6, Z0 = 1488, Z1 = 1550.8;
  const ring = rect(X0, Z0, X1, Z1), inner = offsetRing(ring, -1.7), tray = offsetRing(ring, 0.5);
  const floors = [11.1, 15.1, 19.1, 23.1], top = 27.2;

  // Recessed walls: concrete columns, then sashes with one redwood panel per bay.
  site.walls(inner, top, redwood, (edge) => {
    const bays = Math.max(1, Math.round(edge.length / 5.9)), bay = edge.length / bays;
    return floors.flatMap((floor, level) => Array.from({ length: bays }, (_, i) => {
      const u = bay * i + 0.5, wide = bay * 0.74;
      // East side meets the upper terrace at the third floor: main door there.
      const door = edge.normal[0] > 0.9 && level === 2 && i === Math.floor(bays / 2);
      return door ? { u0: u, u1: u + wide, y0: floor + 0.02, y1: floor + 2.7, cols: 4, frame: sash, door }
        : { u0: u, u1: u + wide, y0: floor + (level ? 0.75 : 0.15), y1: floor + 3.05, cols: 4, rows: 1, frame: sash };
    }));
  }, { y0: 9.4, depth: 0.22, glass: site.glazing(0x232c2c, 0xffcf7a) });
  for (const edge of edgesOf(inner)) {
    const bays = Math.max(1, Math.round(edge.length / 5.9));
    for (let i = 0; i <= bays; i++) site.onEdge(beam, edge, Math.max(0, edge.length * i / bays - 0.25), Math.min(edge.length, edge.length * i / bays + 0.25), 9.4, top, 0, 0.35);
  }

  // Trays: floor slab, concrete upstand, and paired beam ends beneath.
  const level = (y: number, upstand: number, outline: PlanPoint[]) => {
    site.prism(soffit, offsetRing(outline, -0.12), y - 0.4, y);
    for (const edge of edgesOf(outline)) {
      const gap = y === floors[2] && edge.normal[0] > 0.9 ? edge.length / 2 : 0;
      site.onEdge(concrete, edge, 0, edge.length, y - 0.45, y, -0.22, 0.22);
      // The third-floor tray opens where the upper walk meets the door.
      for (const [a, b] of gap ? [[0, gap - 4.6], [gap + 4.6, edge.length]] : [[0, edge.length]]) site.onEdge(concrete, edge, a, b, y, y + upstand, -0.22, 0.22);
      const count = Math.round(edge.length / 2.95);
      for (let i = 0; i <= count; i++) {
        const u = 0.3 + (edge.length - 0.6) * i / count;
        site.onEdge(beam, edge, u - 0.14, u + 0.14, y - 0.78, y - 0.45, -2.2, 2.6);
      }
    }
  };
  for (const floor of floors.slice(1)) level(floor, 0.85, tray);
  level(top, 1.05, offsetRing(ring, 1.1));
  site.prism(roof, offsetRing(ring, 0.8), top, top + 0.35);
  // The lowest floor stands on a plinth above the west path.
  site.band(concrete, offsetRing(ring, -0.6), 9.2, 11.1, -0.3, 0.3);
  site.prism(soffit, offsetRing(ring, -0.8), 10.8, 11.08);

  // South balconies: upright redwood balusters above the tray edge.
  for (const floor of floors.slice(1)) for (let x = X0 + 0.2; x < X1; x += 0.17) site.box(slat, x, Z1 + 0.42, floor + 0.85, floor + 1.3, 0.09, 0.05);

  // Angular stair tower against the south end.
  const profile: PlanPoint[] = [[-1487, 9], [-1474.5, 9], [-1474.5, 27], [-1478, 27], [-1482.6, 23.2], [-1487, 23.2]];
  site.slabWall(concrete, profile, Z1 + 0.6, Z1 + 6);
  site.collide(-1480.7, Z1 + 3.3, 9, 23.2, 12.5, 5.4);
  site.box(site.glazing(0x232c2c), -1480.5, Z1 + 6, 10, 12.3, 1.8, 0.06);
  for (const y of [15.5, 19.5]) site.box(site.glazing(0x232c2c), -1476.6, Z1 + 6, y, y + 1.8, 1.1, 0.06);

  // Roof plant behind louvred timber screens.
  const plant = rect(-1483, 1493.5, -1471, 1537);
  site.prism(m.plain(0xd9d9d3, 0.7), offsetRing(plant, -1.2), top + 0.3, top + 2.6);
  for (let y = top + 0.5; y < top + 3; y += 0.24) site.band(slat, plant, y, y + 0.13, -0.05, 0.05);
  for (const edge of edgesOf(plant)) for (let u = 0; u <= edge.length; u += 3) site.onEdge(sash, edge, u - 0.07, u + 0.07, top, top + 3.05, -0.2, 0.14);

  // Upper entrance walk from the east terrace, and the building name.
  site.box(concrete, X1 + 1.6, 1519.4, 18.2, 19.08, 2.4, 9, 0);
  site.collide(X1 + 0.8, 1519.4, 17.6, 19.08, 4.6, 9, 0, true, 'sio_deck');
  site.text('Hubbs Hall', X1 + 0.56, 23.35, 1519.4, Math.PI / 2, 0.55, '#3a3029');
  return site.finish();
};
