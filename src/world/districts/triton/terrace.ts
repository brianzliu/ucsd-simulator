import type { DistrictMaterials, PlanPoint } from '../facadeKit';
import { orientRing } from '../facadeKit';
import { Site, groundAsl, type Vec3 } from '../sio/kit';
import { CANOPY } from './canopy';
import { palette, UP } from './kit';
import { FLOOR } from './strauss';

/** Seat steps between the plaza and the hall. s runs north along the canopy, t east from its edge. */
export const TERRACE = { south: 3, north: 45.5, edge: -1.6, stairs: [[8.6, 11.8], [33.2, 36.4]] as const };
const TIERS = [[-1.6, -0.302], [-0.55, 0.175], [0.5, FLOOR]] as const;
const y = (h: number) => UP + h;

export function terrace(materials: DistrictMaterials) {
  const s = Site.ground('triton_terrace', materials), p = palette(materials), { south, north, stairs } = TERRACE;
  const at = CANOPY.at.bind(CANOPY), yaw = CANOPY.yaw;
  // Platform under the canopy, as far as the glass of the hall.
  const deck: PlanPoint[] = orientRing([at(south, 0.5), at(north, 0.5), at(north, 11.5), at(54.6, 11.5), [184.2, 322.3], [184.4, 331], [191, 372.2], at(south, 17.6)]);
  s.prism(p.slab, deck, y(-1.9), y(FLOOR));
  s.deck(deck, y(-1.9), y(FLOOR), 0.8);
  // Seat blocks with slatted tops over a dark base, between the two stairs.
  const runs = [[south, stairs[0][0]], [stairs[0][1], stairs[1][0]], [stairs[1][1], north]] as const;
  for (const [a, b] of runs) TIERS.forEach(([t, top], k) => {
    const back = k < 2 ? TIERS[k + 1][0] + 0.02 : 1.4;
    CANOPY.box(s, p.bench, a, b, t + 0.12, back, y(-1.7), y(top - 0.1));
    CANOPY.box(s, p.cream, a - 0.02, b + 0.02, t, back, y(top - 0.1), y(top));
    for (let u = a + 0.35; u < b - 0.1; u += 0.7) CANOPY.box(s, p.precast, u, u + 0.05, t - 0.004, back, y(top - 0.11), y(top + 0.004));
    if (k < 2) { const [x, z] = at((a + b) / 2, (t + back) / 2); s.collide(x, z, y(-1.7), y(top), b - a, back - t, yaw, true); }
  });
  for (const [a, b] of stairs) {
    const u = (a + b) / 2, [gx, gz] = at(u, -1.9), low = groundAsl(gx, gz) + 0.1;
    s.stairs(p.slab, CANOPY.p(u, low, -1.85), CANOPY.p(u, y(FLOOR), 0.52), b - a - 0.04, 0.16, 0.5);
    for (const v of [a + 0.25, u, b - 0.25]) s.rail([CANOPY.p(v, low, -1.8), CANOPY.p(v, y(FLOOR), 0.52), CANOPY.p(v, y(FLOOR), 0.85)], p.rail, { infill: 'none', height: 0.92, collide: false });
  }
  // Sloped walk up to the platform at the south end, for wheels.
  const foot = at(-7.5, 5), ground = groundAsl(...foot) + 0.1;
  s.slab(p.slab, [[...at(-7.5, 4)], [...at(-7.5, 6)], [...at(south, 6)], [...at(south, 4)]].map(([x, z], i): Vec3 => [x, i < 2 ? ground : y(FLOOR), z]), 0.9);
  s.ramp([foot[0], ground, foot[1]], CANOPY.p(south + 0.1, y(FLOOR), 5), 2);
  for (const t of [4, 6]) s.rail([CANOPY.p(-7.3, ground, t), CANOPY.p(south, y(FLOOR), t)], p.rail, { rails: 2 });
  s.rail([CANOPY.p(south + 0.1, y(FLOOR), 0.6), CANOPY.p(south + 0.1, y(FLOOR), 4)], p.rail, { rails: 4 });
  s.rail([CANOPY.p(south + 0.1, y(FLOOR), 6), CANOPY.p(south + 0.1, y(FLOOR), 17.4)], p.rail, { rails: 4 });
  s.rail([CANOPY.p(north - 0.1, y(FLOOR), 0.6), CANOPY.p(north - 0.1, y(FLOOR), 11.4), CANOPY.p(54.5, y(FLOOR), 11.6)], p.rail, { rails: 4 });
  s.rail([CANOPY.p(54.5, y(FLOOR), 11.6), [184.1, y(FLOOR), 322.4]], p.rail, { rails: 4 });

  // Name stone at the corner by the north stair, facing the plaza.
  const [bx, bz] = at(41.5, 1.9);
  s.box(p.precast, bx, bz, y(FLOOR), y(FLOOR + 0.95), 3.8, 0.55, yaw, true);
  const [lx, lz] = at(41.5, 1.6);
  s.text('CARLOS MALAMUD PLAZA', lx, y(FLOOR + 0.55), lz, yaw + Math.PI, 0.42, '#4a4338', '700 100px "Helvetica Neue", Arial, sans-serif');

  // Long benches in front of the steps, and square light posts between them.
  for (const [u, length] of [[4.5, 5], [16.5, 6.5], [27, 6.5], [41, 6]] as const) {
    const [x, z] = at(u, -4.6), g = groundAsl(x, z) + 0.1;
    s.box(p.bench, x, z, g - 0.4, g + 0.34, length - 0.5, 0.55, yaw);
    s.box(p.cream, x, z, g + 0.36, g + 0.46, length, 0.95, yaw);
    s.collide(x, z, g - 0.4, g + 0.46, length, 0.95, yaw, true);
  }
  for (const u of [7.7, 21.8, 32.2, 47.5]) { const [x, z] = at(u, -3.4), g = groundAsl(x, z); s.box(p.dark, x, z, g - 0.3, g + 1.15, 0.24, 0.24, yaw, true); s.box(p.lamp, x, z, g + 0.96, g + 1.06, 0.25, 0.25, yaw); }

  // Concrete bollards along the Gilman Drive kerb.
  for (let i = 0; i < 26; i++) { const x = 122 + i * 3, z = 438.9 - (x - 122) * 0.004, g = groundAsl(x, z); s.column(p.precast, x, z, g - 0.3, g + 0.62, 0.52, true); s.column(p.precast, x, z, g + 0.62, g + 0.8, 0.36); }
  // Plain concrete below the Gilman Drive trellis, where the land cover still shows the building site.
  s.drape(s.ground('hard', 0xd6d0c4), orientRing([[190.5, 425.6], [203, 426], [226, 422.9], [226, 428.6], [190.5, 434.6]]), 0.07);
  s.finish();
  return { group: s.batch.finish(), colliders: s.colliders };
}
