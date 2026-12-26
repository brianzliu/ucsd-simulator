import { buildCenterHallCourtyard } from './courtyard';
import * as THREE from 'three';
import { FacadeBatch, type DistrictMaterials } from '../facadeKit';
import type { DistrictLandscape } from '../index';
import { CentralSite, surface } from './kit';
import { table } from './tables';

/** Grounds that belong to the central buildings: Center Hall's spheres, cafe tables and the club's planting. */
export function buildCentralLandscape(materials: DistrictMaterials): DistrictLandscape {
  const batch = new FacadeBatch();
  const s = new CentralSite(batch, materials, { x: 0, y: 0, z: 0 }, 'central_grounds');
  const stone = surface(0xb9b1a3), ball = new THREE.IcosahedronGeometry(1, 3), leaf = new THREE.IcosahedronGeometry(0.5, 1);

  // Loose concrete spheres on the Center Hall forecourt.
  for (const [x, z, r] of [[23.6, 336.4, 0.85], [25.6, 338.6, 0.55], [22.2, 339.6, 0.7], [27.2, 335.4, 0.5], [24.4, 342, 0.6], [20.8, 343.4, 0.85]] as const) {
    const y = s.ground(x, z);
    s.shape(ball, stone, x, y + r * 0.93, z, [r, r, r]);
    s.solid([x - r * 0.8, x + r * 0.8, z - r * 0.8, z + r * 0.8], y - 0.3, y + r * 1.8);
  }

  // Career Center patio: folded blue and yellow umbrellas over dark mesh tables.
  for (const [x, z, color] of [[-28.8, 292.2, 0x2d7fae], [-26.8, 289.4, 0xe0a648], [-21, 292, 0x2d7fae], [-22.4, 288.8, 0xe0a648]] as const) table(s, x, s.ground(x, z) + 0.03, z, { color, folded: true, dark: true });

  // Faculty Club: blue umbrellas on the south terrace, white tables below the trellis.
  s.drape(surface(0xb5a690), [-176.4, -156, 247.3, 252.2]);
  for (const x of [-174, -169.4, -164.8, -160.2]) table(s, x, s.ground(x, 250) + 0.06, 250, { color: 0x4b8fc0 });
  for (const [x, z] of [[-185, 202], [-182.2, 205], [-179.2, 201.8], [-185, 208.5], [-179.2, 208.6], [-182.2, 212], [-185, 215.6], [-179.2, 215.8]]) table(s, x, s.ground(x, z) + 0.06, z, {});

  // Mixed hedge with red-flowering shrubs in front of the club.
  const green = materials.plain(0x44602f, 1), dark = materials.plain(0x34502a, 1), red = materials.plain(0xa5402c, 1);
  const hedge = (x0: number, x1: number, z: number) => {
    for (let x = x0, i = 0; x < x1; x += 0.62, i++) {
      const wobble = Math.sin(x * 12.99 + z * 78.2), size = 1.2 + 0.3 * wobble, front = 0.75 + wobble * 0.15;
      s.shape(leaf, i % 2 ? green : dark, x, s.ground(x, z) + size * 0.3, z, [size, size * 0.85, size], [0, wobble * 3, 0]);
      s.shape(leaf, i % 3 ? dark : green, x, s.ground(x, z + front) + 0.2, z + front, [0.85, 0.65, 0.8], [0, wobble * 5, 0]);
      for (let k = 0; k < 4; k++) {
        const a = k * 1.7 + wobble * 4;
        s.shape(leaf, red, x + Math.cos(a) * 0.27, s.ground(x, z + front) + 0.42 - (k % 2) * 0.1, z + front + Math.sin(a) * 0.26, [0.24, 0.2, 0.24], [0, a, 0]);
      }
    }
    s.solid([x0 - 0.3, x1, z - 0.5, z + 0.9], s.ground((x0 + x1) / 2, z) - 0.8, s.ground((x0 + x1) / 2, z) + 0.75);
  };
  hedge(-175.8, -156.4, 253.2);

  buildCenterHallCourtyard(s, materials);

  const colliders = s.finish();
  const group = batch.finish();
  group.name = 'central_grounds';
  return { group, colliders };
}
