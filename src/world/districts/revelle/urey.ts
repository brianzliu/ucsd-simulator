import type { FacadeBuilder } from '../facadeKit';
import { orientRing } from '../facadeKit';
import { palette } from './palette';
import { bays, insetRing, Site } from './site';

const FLOORS = [13.9, 17.5, 21.1, 24.8, 28.4, 32, 35.7, 39.3];

/**
 * Urey Hall (Risley & Gould, 1963) and its office addition. Seven floors on piers between a white
 * striated stair tower and an open-balcony east end; roof 39.3 and tower 43.2 from lidar.
 */
export const ureyHall: FacadeBuilder = (context) => {
  const s = Site.of(context), p = palette(context.materials);
  const [x0, x1, z0, z1] = [-372.7, -313.2, 604, 633.5];
  const [top, soffit] = [FLOORS[7], FLOORS[1]];

  // Recessed ground floor, then a glass core dressed with slabs, piers and spandrels.
  s.box(p.darkGlass, [x0 + 2.5, x1 - 5, z0 + 3.4, z1 - 3], 9, soffit);
  s.box(p.white, [x0 + 2.4, x0 + 14, z0 + 3.2, z1 - 2.8], 9, soffit);
  s.box(p.glass, [x0 + 0.5, x1 - 4, z0 + 0.9, z1 - 2.2], soffit, top);
  s.box(p.glass, [x1 - 4, x1 - 0.4, z0 + 0.9, 622.6], soffit, top);
  for (const y of FLOORS.slice(1)) s.box(p.white, [x0, x1, z0, z1], y - 0.22, y + (y === top ? 0.5 : 0.14));
  s.box(p.roof, [x0 + 0.6, x1 - 0.6, z0 + 0.6, z1 - 0.6], top + 0.5, top + 0.55);

  const north = s.face('n', z0, x0, x1), south = s.face('s', z1 - 2.2, x0, x1);
  const run = bays(north.length, 5.95);
  for (let i = 1; i < 7; i++) {
    const [y0, y1] = [FLOORS[i] + 0.14, FLOORS[i + 1] - 0.22];
    s.on(p.spandrel, north, 0, north.length, y0, y0 + 1.35, -0.9, 0.12);
    s.on(p.spandrel, south, 0, south.length, y0, y0 + 0.95, -0.02, 0.1);
    for (const [u0, u1] of run) {
      for (let k = 1; k < 4; k++) {
        const u = u0 + (u1 - u0) * k / 4;
        s.on(p.frame, north, u - 0.04, u + 0.04, y0, y1, -0.92, 0.16);
        s.on(p.frame, south, u - 0.04, u + 0.04, y0 + 0.95, y1, 0, 0.1);
      }
      s.on(p.white, south, u0, u0 + 0.35, y0, y1, 0, 0.3);
    }
    // Cantilevered south corridors and the open east-end balconies.
    s.rail(p.frame, [[x0 + 0.2, y0, z1 - 0.12], [x1 - 0.12, y0, z1 - 0.12], [x1 - 0.12, y0, 622.8]], 1.05, 3);
  }
  for (const [u0] of [...run, [north.length - 0.45, 0]]) {
    s.on(p.white, north, u0, u0 + 0.45, soffit, top, -0.9, 0.82);
    s.on(p.white, north, u0, u0 + 0.45, 10, soffit, -0.9, 0.6);
    s.on(p.white, south, u0, u0 + 0.45, 9, soffit, 1.4, 0.6);
  }
  s.box(p.white, [x1 - 0.42, x1, z0, 622.6], soffit, top);
  s.box(p.white, [x1 - 1, x1, z0, z0 + 1.2], 13, soffit);
  s.box(p.white, [x0, x0 + 0.5, z0, z1 - 2.2], soffit, top);

  // Stair tower: blank striated walls, joined by a glazed lobby strip.
  const tower = [-311.4, -303.5, 607.8, 622] as const;
  s.box(p.white, tower, 13, 43.2);
  s.box(p.darkGlass, [x1, tower[0], 609.4, 621], 13, top + 0.2);
  for (const y of FLOORS.slice(1)) s.box(p.frame, [x1, tower[0], 609.3, 621.1], y - 0.12, y + 0.12);
  for (const side of ['n', 'e', 's'] as const) {
    const e = s.faces(tower)[side];
    for (let y = 14.6, row = 0; y < 43; y += 1.2, row++) {
      for (const [u0, u1] of bays(e.length, 2.4)) s.on(p.cream, e, u0 + 0.05, u1 - 0.05, y + (row % 2 ? 0 : 0.12), y + 0.16 + (row % 2 ? 0 : 0.12), 0, 0.035);
    }
  }
  s.sign('Urey Hall', s.faces(tower).n, 2.1, 18.2, 0.62, '#2c2c2c');
  s.box(p.frame, [-308, -306.4, 613, 614.6], 43.2, 45);

  // Service shaft, west stair and rooftop plant.
  s.box(p.white, [-363, -354.5, 616.5, 638], 10, 44);
  s.box(p.white, [-383.3, x0, 616.8, 622.2], 9, 39.3);
  s.box(p.roof, [-354.5, -315, 616, 620], top, 41.1);
  s.box(p.roof, [-352, -341, 623, 627], top, 41);

  // North lecture wing and the thin entrance canopy on posts.
  const wing = [-355.8, -327.7, 580, 603.4] as const;
  s.box(p.brick, wing, 11.5, 17.7);
  s.box(p.white, [wing[0] - 0.6, wing[1] + 0.6, wing[2] - 0.6, z0 + 0.9], 17.7, 18.35);
  s.on(p.glass, s.faces(wing).e, 1, 14, 13.9, 17.4, 0, 0.08);
  s.on(p.glass, s.faces(wing).n, 2, 15, 13.6, 17.4, 0, 0.08);
  for (const [e, u1] of [[s.faces(wing).e, 14], [s.faces(wing).n, 15]] as const) {
    for (let u = 2; u < u1; u += 1.6) s.on(p.frame, e, u, u + 0.08, 13.6, 17.4, 0.02, 0.12);
  }
  s.box(p.white, [wing[1], -313.8, 589.5, 604.9], 17.25, 17.75);
  for (const x of [-326, -320.4, -314.8]) for (const z of [590.6, 597, 603.2]) s.box(p.white, [x - 0.15, x + 0.15, z - 0.15, z + 0.15], 13, 17.25);

  // Low south laboratory wing.
  for (const low of [[-355, -327, z1, 645], [-364.4, -327, 645, 660]] as const) {
    s.box(p.precast, low, 9.5, 17.9);
    s.box(p.gravel, low, 17.9, 18.05);
    for (const side of ['s', 'w'] as const) {
      const e = s.faces(low)[side];
      if (side === 's' && low[3] < 660) continue;
      for (const [u0, u1] of bays(e.length, 3.4)) s.on(p.darkGlass, e, u0 + 0.7, u1 - 0.7, 14.6, 16.4, 0, 0.06);
    }
  }

  // Office addition: chamfered square windows in precast over a recessed glazed ground floor.
  const addition = orientRing([[-316.5, 633.8], [-309.5, 630.7], [-303.6, 630.7], [-303.6, 667.8], [-336, 667.8], [-325.5, 657.5], [-317, 652]]);
  const floors = [18, 21.9, 25.9];
  s.prism(p.darkGlass, insetRing(addition, 0.45), 18, 25.8);
  s.prism([p.gravel, p.precast], addition, 25.7, 26);
  s.prism(p.darkGlass, insetRing(addition, 1.9), 11, 17.7);
  s.prism(p.precast, addition, 17.55, 18.05);
  for (const e of s.edges(addition)) {
    s.punched(e, floors, { wall: p.precast, pitch: 3.15, width: 1.95, sill: 1.05, head: 0.8, depth: 0.45 });
    if (e.length > 12) {
      for (const [u0, u1] of bays(e.length, 3.15)) {
        const u = (u0 + u1) / 2;
        for (const y of floors.slice(0, 2)) {
          for (const x of [u - 1.32, u + 1]) s.on(p.tan, e, x, x + 0.32, y + 0.8, y + 3.35, 0, 0.03);
          s.on(p.tan, e, u - 0.3, u + 0.3, y + 3.2, y + 3.5, 0, 0.03);
        }
      }
      for (const [u0] of [...bays(e.length, 6.3), [e.length - 0.6, 0]]) s.on(p.precast, e, u0, u0 + 0.6, 11, 17.6, -0.6, 0.6);
    } else s.on(p.precast, e, 0, e.length, 11, 17.6, -0.4, 0.4);
  }

  s.solid([x0, x1, z0 + 0.5, z1 - 2], 9, top);
  s.solid(tower, 9, 43);
  s.solid([-383.3, x0, 616.8, 622.2], 8, 39);
  s.solid([-363, -354.5, 630, 638], 8, 44);
  s.solid(wing, 10, 18.3);
  s.solid([-355, -327, z1 - 2, 645], 8, 18);
  s.solid([-364.4, -327, 645, 660], 8, 18);
  s.solidRing(insetRing(addition, 1.5), 9, 26);
  return { colliders: s.finish() };
};
