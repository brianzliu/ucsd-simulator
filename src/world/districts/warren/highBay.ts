import type { FacadeBuilder, FacadeEdge } from '../facadeKit';
import { edgeNear, pane } from '../north/kit';
import { rect, Site, type Opening } from '../sio/kit';
import { cut, doors, ground, lowWall, onLine, rooftopUnit, spread, up, vent, volume } from './labKit';

/*
 * High Bay Physics Laboratory. No photograph of the building was found: volumes, roof levels, the red copings and
 * roof ventilators come from the lidar and the aerial, and the crane hall from the department's description. Wall
 * material, doors and windows are inferred from the neighbouring engineering laboratories.
 */
export const highBay: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s;
  const block = s.pattern('block', 0xc9c1b0, 0.93), band = s.tone(0xb3a995), red = m.plain(0xa94a35, 0.7), dark = m.plain(0x2a2d2f, 0.75), metal = m.plain(0xbcbfba, 0.5, 0.35);
  const glass = pane(s, 0x43555f, 0x8f8068), shutter = s.pattern('seam', 0xa9aba4, 0.6, 0.3), look = { wall: block, roof: s.tone(0xb7b2a4, 0.96), coping: red };
  const rollUp = (e: FacadeEdge, from: number, to: number, y: number, h: number): Opening => cut(e, from, to, y, y + h, { fill: shutter, door: true });

  // Crane hall.
  volume(s, look, rect(292, 146.2, 300.5, 170.6), 16.2, 0.3, (e) => onLine(e, 's', 170.6) ? [cut(e, 293.6, 298.9, 11, 13.6, { frame: dark, cols: 4, rows: 2 })]
    : onLine(e, 'n', 146.2) ? [rollUp(e, 293.6, 298.9, ground(296, 145), 6.6), cut(e, 293.6, 298.9, 11, 13.6, { frame: dark, cols: 4, rows: 2 })]
      : onLine(e, 'w', 292) ? spread(e, 148, 169, 4, 2.6, 11.4, 13.2, { frame: dark, cols: 2 }) : [], { core: true, glass });
  for (const y of [0.4, 6.9, 14.6]) s.band(band, rect(292, 146.2, 300.5, 170.6), up(y), up(y + 0.4), 0, 0.03);

  // Laboratory hall with a low ridge.
  const hall = rect(300.5, 146, 325.2, 170.6), north = ground(312, 144.5);
  s.walls(hall, up(6.1), block, (e) => onLine(e, 's', 170.6) ? spread(e, 301.5, 324.5, 5, 3.2, 2.6, 4.4, { frame: dark, cols: 3 })
    : onLine(e, 'n', 146) ? [rollUp(e, 303, 307.4, north, 4.6), rollUp(e, 311, 315.4, north, 4.6), cut(e, 317.6, 318.7, north, north + 2.2, { fill: red, door: true }), ...spread(e, 301.5, 324.5, 5, 3.2, 2.6, 4.4, { frame: dark, cols: 3 })]
      : onLine(e, 'e', 325.2) ? [rollUp(e, 150, 154.4, ground(326, 152), 4.4), cut(e, 157.2, 158.3, ground(326, 158), ground(326, 158) + 2.2, { fill: red, door: true })] : [], { glass });
  for (const [z0, z1] of [[146, 158.3], [170.6, 158.3]] as const) s.slab(look.roof, [[300.5, up(6.15), z0], [325.2, up(6.15), z0], [325.2, up(6.95), z1], [300.5, up(6.95), z1]], 0.3);
  s.slabWall(block, [[325.1, up(6)], [325.2, up(6)], [325.2, up(7)], [325.1, up(7)]], 146, 170.6);
  for (const z of [146.1, 170.5]) { s.box(block, 312.85, z, up(6), up(7.2), 24.7, 0.3); s.box(red, 312.85, z, up(7.2), up(7.3), 24.8, 0.4); }
  s.box(red, 325.1, 158.3, up(7), up(7.3), 0.4, 24.8);
  s.band(band, hall, up(0.4), up(0.8), 0, 0.03);

  // Low front along the road.
  const front = [[292.5, 170.6], [326.8, 170.6], [326.8, 176.4], [320.7, 176.4], [320.7, 173.8], [319, 173.8], [319, 176.4], [292.5, 176.4]] as const;
  volume(s, look, front, -2.5, 0.4, (e) => onLine(e, 's', 176.4) && e.length > 10 ? [...spread(e, 293, 309, 4, 2.6, -4.6, -3.2, { frame: dark, cols: 2 }), ...spread(e, 314, 319, 1, 2.6, -4.6, -3.2, { frame: dark, cols: 2 })] : onLine(e, 's', 176.4) ? spread(e, 321, 326.6, 1, 2.6, -4.6, -3.2, { frame: dark, cols: 2 }) : [], { core: true, glass });
  const south = edgeNear(front, 306, 176.4), step = ground(311.6, 177.2);
  doors(s, red, glass, south, 310.6, 312.6, step, 2.2);
  s.box(red, 311.6, 177.2, up(step + 2.45), up(step + 2.6), 3.4, 1.7); s.box(m.glass(0xf0e6cd, 0xffd9a0), 311.6, 177.2, up(step + 2.41), up(step + 2.45), 0.9, 0.3);
  s.text('High Bay Physics Laboratory', 303.4, up(-2.75), 176.46, 0, 0.3, '#4a3b34');

  // South-east wing.
  const wing = [[325.4, 166.3], [340.2, 164], [341.5, 172.6], [326.8, 175]] as const;
  volume(s, look, wing, 1.7, 0.5, (e) => e.length < 12 ? [] : [0.2, 0.42, 0.64, 0.86].map((t, i): Opening => e.normal[1] > 0 && i === 3
    ? { u0: e.length * t - 0.55, u1: e.length * t + 0.55, y0: up(ground(339, 173.4)), y1: up(ground(339, 173.4) + 2.2), fill: red, door: true } : { u0: e.length * t - 1.1, u1: e.length * t + 1.1, y0: up(-1.2), y1: up(0.4), frame: dark, cols: 2 }), { core: true, glass });

  // Roof ventilators, units and downpipes.
  for (const [x, y] of [[296.2, 16.2], [304.9, 6.95], [313, 6.95], [321.4, 6.95]] as const) { s.box(metal, x, 158.6, up(y - 0.1), up(y + 0.35), 2, 2.6); s.box(red, x, 158.6, up(y + 0.35), up(y + 1), 2.5, 3.1); s.box(red, x, 158.6, up(y + 1), up(y + 1.2), 1.6, 3.1); }
  rooftopUnit(s, metal, dark, 303.4, 172.6, -2.5, 2, 1.2, 1); rooftopUnit(s, metal, dark, 328.6, 170.4, 1.7, 1, 1, 0.9); rooftopUnit(s, red, dark, 337.4, 168, 1.7, 1.2, 1.4, 0.9);
  for (const [x, z, y] of [[293.4, 153.6, 16.2], [296, 172, -2.5], [309, 173, -2.5], [334, 168.6, 1.7], [303, 148, 6.2], [320, 148, 6.2]] as const) vent(s, metal, x, z, y, 0.6, 0.3);
  for (const x of [300.9, 308.8, 316.8, 324.8]) s.box(metal, x, 170.7, up(-2.1), up(6.1), 0.12, 0.12);
  for (const x of [301.2, 309.2, 316.6, 324.6]) s.box(metal, x, 145.9, up(ground(x, 145)), up(6.1), 0.12, 0.12);

  // Walled yard on the north side, with its gate on the east.
  lowWall(s, block, red, [[292.2, 146], [292.2, 131.4], [308.4, 131.4], [308.4, 137], [324.9, 137]], north + 2.6);
  lowWall(s, block, red, [[324.9, 137], [324.9, 138.6]], north + 2.6); lowWall(s, block, red, [[324.9, 143.6], [324.9, 146]], north + 2.6);
  s.box(shutter, 324.6, 140, up(north + 0.1), up(north + 2.4), 0.08, 2.4, 0.3);
  const tank = ground(302, 139);
  s.column(metal, 303, 137.6, up(tank), up(tank + 4.4), 2, true); s.column(metal, 303, 137.6, up(tank + 4.4), up(tank + 4.6), 1.4);
  for (const [x, z, w, d, h] of [[298.6, 135.4, 2.4, 1.6, 1.8], [313, 139.4, 5.8, 2.4, 2.5], [320.6, 139.2, 2.4, 1.4, 1.4]] as const) { const y = ground(x, z); s.box(x > 310 && w > 5 ? m.plain(0x3f6076, 0.6, 0.2) : metal, x, z, up(y), up(y + h), w, d, 0, true); }
  return s.finish();
};
