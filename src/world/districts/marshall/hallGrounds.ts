import type * as THREE from 'three';
import type { PlanPoint } from '../facadeKit';
import { groundAsl, type Site, type Vec3 } from '../sio/kit';
import { asl, laceStucco, PEACE_BRIDGE } from './plan';

/** Ground of the residence halls, traced from the aerial: the oval lawn, garden walls by the road and the footbridge. */
export function hallGrounds(site: Site): void {
  const { m } = site, wall = laceStucco(m, 0xe2dbcb), coping = m.plain(0xefece2, 0.6, 0.05), concrete = site.tone(0xb9b3a5), rail = m.plain(0x4c5254, 0.5, 0.4);
  const turf = site.ground('lawn', 0x5c7c39), bark = site.ground('mulch', 0x7a4f35);

  // The aerial shows turf where the land cover has bare soil.
  site.drape(turf, [[-549, -240.2], [-544, -241.4], [-540, -241.6], [-535, -239.9], [-530, -240.6], [-526, -240.6], [-522.6, -237.2], [-520.4, -233.4], [-519.4, -230], [-519.4, -225.6], [-520.6, -221.2],
    [-523, -218.8], [-526, -219.2], [-530, -221.8], [-535, -223], [-540, -222.4], [-544, -221.8], [-549, -221.6]], 0.09, 1.5);
  site.drape(bark, [[-563, -240.9], [-559.6, -240.9], [-559.6, -221.2], [-563, -221.2]], 0.05, 2);

  // White garden walls, stepped with the ground.
  const run = (points: readonly PlanPoint[], height: number) => {
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]], length = Math.hypot(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), parts = Math.max(1, Math.round(length / 6));
      for (let k = 0; k < parts; k++) {
        const at = (t: number): PlanPoint => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [x, z] = at((k + 0.5) / parts);
        const ends = [at(k / parts), at((k + 1) / parts)].map((p) => groundAsl(...p)), top = Math.max(...ends) + height;
        site.box(wall, x, z, Math.min(...ends) - 0.5, top, length / parts + 0.2, 0.2, yaw, true);
        site.box(coping, x, z, top, top + 0.05, length / parts + 0.22, 0.27, yaw);
      }
    }
  };
  run([[-561.9, -270], [-561.9, -252.2]], 1.6);
  run([[-559, -251.6], [-564.2, -251.6], [-564.2, -246.2], [-559, -246.2]], 1.6);
  run([[-558.8, -243.6], [-563.6, -243.6], [-563.6, -228.2]], 1.5);
  run([[-563.4, -227.8], [-562.4, -222.8]], 1.5);
  run([[-560.4, -213], [-560.4, -204], [-562.3, -204], [-562.3, -201]], 1.6);

  // Approaches to the entrances in the gaps between the halls.
  for (const [points, width] of [
    [[[-545.9, -253], [-545.9, -246.8]], 1.8], [[[-483.4, -257.3], [-482.3, -251.6]], 2], [[[-464, -257.6], [-462, -252.2]], 2], [[[-466, -258.2], [-463.6, -258.2]], 1.8],
    [[[-545.6, -214.4], [-544.4, -214.6], [-543.5, -215.6], [-543.5, -219.6]], 1.6], [[[-522.9, -205.2], [-522.9, -214]], 2], [[[-504.4, -198.8], [-500.6, -198.8]], 2.4],
  ] as [PlanPoint[], number][]) site.path(concrete, points, width, 0.075);

  peaceBridge(site, concrete, rail);
}

/** Footbridge from the second floor of Peace to Oceanview Terrace, wall to wall as in the aerial and the lidar, with doors at both ends. */
function peaceBridge(site: Site, concrete: THREE.Material, rail: THREE.Material): void {
  const { m } = site, { x, width, north, south, low, high } = PEACE_BRIDGE, half = width / 2, from: Vec3 = [x, asl(low), north], to: Vec3 = [x, asl(high), south];
  site.beam(concrete, [x, from[1] - 0.17, from[2]], [x, to[1] - 0.17, to[2]], width, 0.34);
  site.ramp(from, to, width, true);
  for (const side of [x - half + 0.08, x + half - 0.08]) site.rail([[side, from[1], north + 0.1], [side, to[1], south - 0.1]], rail, { infill: 'pickets', spacing: 2.3, size: 0.045, height: 1.1 });
  for (const z of [-251.4, -244.6]) {
    const y = from[1] + (to[1] - from[1]) * (z - from[2]) / (to[2] - from[2]), g = groundAsl(x, z);
    site.box(concrete, x, z, y - 0.75, y - 0.3, width - 0.2, 0.4);
    site.column(concrete, x, z, g - 0.6, y - 0.5, 0.5, true);
  }

  // Doors in the north wall of Oceanview Terrace. That the bridge meets the building here is certain; how the doors look is not.
  const glass = m.glass(0x6794a8, 0xffdfa8), dark = m.plain(0x3b3a37, 0.55, 0.35), y = asl(high);
  // The surveyed wall bulges out some 8 cm here.
  const wall = south - 0.09;
  site.box(dark, x, wall - 0.03, y - 0.02, y + 2.5, 2, 0.06);
  for (const off of [-0.48, 0.48]) {
    site.box(glass, x + off, wall - 0.07, y + 0.12, y + 2.32, 0.84, 0.03);
    site.beam(rail, [x + off * 0.28, y + 0.75, wall - 0.16], [x + off * 0.28, y + 1.35, wall - 0.16], 0.03);
  }
  site.box(dark, x, south - 0.6, y + 2.62, y + 2.76, width, 1.2);
}
