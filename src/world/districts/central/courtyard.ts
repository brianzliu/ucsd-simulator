import * as THREE from 'three';
import type { AuthoredTree } from '../../foliage';
import type { DistrictMaterials } from '../facadeKit';
import { surface, type CentralSite } from './kit';

/**
 * Center Hall's courtyard: a planted corner behind a low block wall and a clipped hedge, and a yard of
 * decomposed granite with small trees. Lines and trees are read from 0.5 m NAIP, heights and materials from the
 * photographs in map-agents/areas/central/refs/SOURCES.md. The huts that closed the yard on the south and east
 * made way for Triton Center, so the yard now runs out to that building's walk.
 */
const WALL = [[47.2, 379.7], [57.1, 376.6], [65.3, 367.7], [63.6, 356.7]] as const;
const YARD = { east: 90.5, north: 355.4, south: 384.5 };

/** Shrubby trees in the gravel and the two flowering trees behind the hedge. Species inferred from the photographs. */
export const CENTER_HALL_TREES: AuthoredTree[] = [
  ...[[83.9, 358.6], [84.8, 363.6], [75, 360.0], [81.5, 368.1], [73.4, 372.4], [68, 375.5], [71, 364.1], [69, 382.6], [76.2, 383.5], [87.6, 378.4]]
    .map(([x, z], i) => ({ x, z, species: i % 4 === 2 ? 'sydney_golden_wattle' : 'chinese_elm', heightM: 2.9 + (i * 7 % 5) * 0.28 })),
  { x: 60.6, z: 363.1, species: 'sydney_golden_wattle', heightM: 6.2 }, { x: 54.6, z: 372.8, species: 'sydney_golden_wattle', heightM: 5.8 },
];

/** East edge of the planted corner at a given z. */
function wallAt(z: number): number {
  for (let i = 1; i < WALL.length; i++) {
    const [ax, az] = WALL[i - 1], [bx, bz] = WALL[i];
    if (z <= az && z >= bz) return ax + (bx - ax) * (az - z) / (az - bz);
  }
  return z > WALL[0][1] ? 50 : WALL[WALL.length - 1][0];
}

export function buildCenterHallCourtyard(s: CentralSite, materials: DistrictMaterials): void {
  const gravel = surface(0xc9b48f), lawn = surface(0x617b3c, 'lawn'), block = surface(0x8f8d85);
  const row = 0.5;
  for (let z = YARD.north; z < YARD.south; z += row) {
    const edge = wallAt(z + row / 2);
    s.drape(gravel, [Math.max(edge, z > WALL[0][1] ? 57 : 0), YARD.east, z, z + row], 0.1, 1);
    if (z < WALL[0][1] - row) s.drape(lawn, [47.4, edge, z, z + row], 0.1, 1);
  }

  const green = [materials.plain(0x3f5a28, 1), materials.plain(0x4c6930, 1), materials.plain(0x35501f, 1)];
  const bright = [materials.plain(0x7f9a3c, 1), materials.plain(0x8ea545, 1), materials.plain(0x6c8a35, 1)];
  const leaf = new THREE.IcosahedronGeometry(0.5, 1);
  for (let i = 1; i < WALL.length; i++) {
    const [ax, az] = WALL[i - 1], [bx, bz] = WALL[i], length = Math.hypot(bx - ax, bz - az);
    const tx = (bx - ax) / length, tz = (bz - az) / length, yaw = Math.atan2(-tz, tx);
    // The yard lies to the right of the line, the planting to the left.
    const at = (along: number, out: number) => [ax + tx * along - tz * out, az + tz * along + tx * out] as const;
    const bays = Math.ceil(length / 3);
    for (let k = 0; k < bays; k++) {
      const along = (k + 0.5) / bays * length, span = length / bays;
      const [wx, wz] = at(along, 0), [hx, hz] = at(along, -0.75), ground = s.ground(wx, wz);
      s.turned(block, wx, wz, span + 0.02, 0.3, ground - 0.6, ground + 0.58, yaw);
      s.turned(green[2], hx, hz, span + 0.02, 0.8, ground - 0.2, ground + 1.32, yaw);
      s.solidTurned((wx + hx) / 2, (wz + hz) / 2, span, 1.25, ground - 0.4, ground + 1.3, yaw);
    }
    for (let along = 0.2, n = 0; along < length; along += 0.42, n++) {
      const jitter = Math.sin(n * 12.99 + i * 78.2), [cx, cz] = at(along, -0.75 + jitter * 0.12), y = s.ground(cx, cz);
      // Leaves break up the clipped faces and the top of the hedge.
      s.shape(leaf, green[n % 3], cx, y + 1.22, cz, [0.75, 0.42, 1.02], [0, yaw + jitter, 0]);
      const [fx, fz] = at(along, -0.42);
      s.shape(leaf, green[(n + 1) % 3], fx, y + 0.95, fz, [0.6, 0.62, 0.36], [0, -yaw + jitter * 0.3, 0]);
      const size = 0.62 + jitter * 0.14, [gx, gz] = at(along, 0.5 + jitter * 0.12);
      if (n % 2) s.shape(leaf, bright[n % 3], gx, s.ground(gx, gz) + size * 0.22, gz, [size * 1.25, size * 0.8, size * 1.15], [0, jitter * 5, 0]);
    }
  }
}
