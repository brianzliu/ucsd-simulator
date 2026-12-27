import * as THREE from 'three';
import type { ColliderBox } from '../../types/world';
import type { XZ } from '../drape';
import { createKitMaterial, PartKit, scatter, solid, type Spot } from '../propKit';
import * as furniture from '../streetFurniture';
import { sampleElevation } from '../terrain';
import { along, PAVING_LIFT, Strips } from './ground';

/**
 * Seats, walls and small structures seen on the aerial of 17 April 2026 (7 cm per pixel). Positions are measured there;
 * heights and details are estimated.
 */
const at = (x: number, z: number, yaw = 0, lift = PAVING_LIFT): Spot => ({ x, y: sampleElevation(x, z) + lift - 0.01, z, yaw });

/** Low concrete walls to sit on: line, width, height. */
const SEATS: ReadonlyArray<readonly [readonly XZ[], number, number]> = [
  [[[-278.4, 323.4], [-275.3, 326.5]], 0.45, 0.45],
  [[[-264.4, 326.7], [-260.6, 325.2]], 0.45, 0.45],
  [[[-244.8, 315.6], [-242.4, 320]], 0.45, 0.45],
  [[[-240.4, 322.9], [-242, 327.3]], 0.45, 0.45],
  [[[-264.2, 315.6], [-259, 318.6], [-254.1, 321.4]], 0.24, 0.35],
  [[[-226.2, 221.1], [-223.6, 222.4]], 0.6, 0.45],
  [[[-208.3, 235], [-206.4, 236.9]], 0.6, 0.45],
  // Auditorium lawn.
  [[[-160.2, 332.4], [-157.6, 328.8]], 0.4, 0.45],
];

/** Round table on one leg with two seats and an umbrella of the given colour. */
function shadedTable(cloth: number): THREE.BufferGeometry {
  const kit = new PartKit().post(0.024, 0.024, 2.45, 0, 0, 0, 0xc4c6c8, 6).post(0.26, 0.28, 0.05, 0, 0, 0, 0x6a6d70, 12).post(0.5, 0.5, 0.03, 0, 0.72, 0, 0xb9bbb9, 16)
    .add(new THREE.CylinderGeometry(0.04, 1.35, 0.46, 6, 1, true).translate(0, 2.32, 0), cloth).add(new THREE.CylinderGeometry(1.35, 0.04, 0.02, 6).translate(0, 2.08, 0), cloth);
  for (const [x, z] of [[-0.85, 0], [0.85, 0], [0, 0.85]]) kit.post(0.2, 0.2, 0.04, x, 0.43, z, 0x8b8e90, 10).post(0.03, 0.03, 0.43, x, 0, z, 0x55585b, 6);
  return kit.build();
}

/** Trellis over the bench walk east of Applied Physics: posts, two beams and close slats. */
function trellis(): THREE.BufferGeometry {
  const kit = new PartKit(), timber = 0x4b4038;
  for (const z of [-5.6, -1.9, 1.9, 5.6]) for (const x of [-1.5, 1.5]) kit.box(0.16, 3, 0.16, x, 1.45, z, timber);
  for (const x of [-1.5, 1.5]) kit.box(0.12, 0.26, 12.2, x, 2.93, 0, timber);
  for (let i = 0; i <= 26; i++) kit.box(3.7, 0.14, 0.05, 0, 3.12, -5.98 + i * 0.46, 0x5a4d43);
  return kit.build();
}

/** The cafe stand behind the auditorium: a timber hut under a hipped green roof. */
function cafe(): THREE.BufferGeometry {
  return new PartKit().box(3.6, 2.5, 3, 0, 1.2, 0, 0x7a5f47).box(2.6, 1.05, 0.06, 0, 1.6, 1.51, 0x2a2d2f).box(3, 0.08, 0.5, 0, 1.04, 1.72, 0xb9b2a2)
    .box(2.6, 0.32, 0.05, 0, 2.36, 1.52, 0x2f5d49).add(new THREE.CylinderGeometry(1.1, 3.35, 0.95, 4).rotateY(Math.PI / 4).scale(1, 1, 0.9).translate(0, 2.95, 0), 0x2c6650).build();
}

/** Stainless container for lawn care, and a cabinet for power: plain boxes. */
const cabinet = () => new PartKit().box(1.5, 1.35, 0.85, 0, 0.6, 0, 0x5f6e5c).box(1.56, 0.06, 0.9, 0, 1.3, 0, 0x556352).build();

/** Lamp standard of the car park, with two heads. */
const lotLamp = () => new PartKit().post(0.3, 0.3, 0.7, 0, -0.1, 0, 0xbdb8ad, 12).post(0.06, 0.09, 7.6, 0, 0.6, 0, 0x2b2e31, 8).box(0.1, 0.08, 2.4, 0, 8.1, 0, 0x2b2e31)
  .box(0.36, 0.1, 0.6, 0, 8.06, 1.3, 0x2b2e31).box(0.36, 0.1, 0.6, 0, 8.06, -1.3, 0x2b2e31).build();

export function buildSunGodFurniture(group: THREE.Group, colliders: ColliderBox[]): void {
  const paint = createKitMaterial(), stone = new THREE.MeshStandardMaterial({ name: 'sun god stone', vertexColors: true, roughness: 0.92 });
  const put = (name: string, geometry: THREE.BufferGeometry, spots: readonly Spot[], size?: readonly [number, number, number, boolean?], tint?: (i: number) => number, material: THREE.Material = paint) => {
    group.add(scatter(geometry, material, spots, `sun_god_${name}`, { tint }));
    if (size) spots.forEach((spot, i) => colliders.push(solid(spot, `sun_god_${name}_${i}`, name, size[0], size[1], size[2], size[3])));
  };

  const walls = new Strips();
  SEATS.forEach(([line, width, height], s) => {
    walls.bar(line, width, height + 0.04, 0xcfcabf, { step: 1 });
    const run = along(line, 2.5);
    run.slice(1).forEach((q, i) => {
      const p = run[i], y = sampleElevation((p.x + q.x) / 2, (p.z + q.z) / 2);
      colliders.push({ id: `sun_god_seat_${s}_${i}`, cx: (p.x + q.x) / 2, cy: y + height / 2, cz: (p.z + q.z) / 2, halfW: width / 2, halfH: height / 2 + 0.04, halfD: Math.hypot(q.x - p.x, q.z - p.z) / 2, rotY: Math.atan2(q.x - p.x, q.z - p.z), walkableTop: true, tag: 'bench' });
    });
  });
  const seats = walls.mesh('sun_god_seat_walls', stone);
  seats.castShadow = true;
  group.add(seats);

  // Mandeville garden: round concrete stools, and tables under blue and white umbrellas.
  put('stool', new PartKit().post(0.62, 0.58, 0.47, 0, -0.02, 0, 0xd2cdc2, 20).build(), [[-275, 324.4], [-265, 324.7], [-251.4, 324.4], [-243, 325.3], [-244.7, 319]].map(([x, z]) => at(x, z)), [0.5, 0.46, 0.5, true], undefined, stone);
  put('table_blue', shadedTable(0x4f9fd0), [at(-246.5, 317.2, 0.4), at(-249.2, 325.5, 1.1), at(-157.5, 407.9, 0.2), at(-150.3, 407.9, 0.9)], [0.5, 0.75, 0.5]);
  put('table_white', shadedTable(0xe8e6df), [at(-248.2, 323.4, 2), at(-246.8, 325.3, 0.3)], [0.5, 0.75, 0.5]);
  // Cafe terrace behind the auditorium.
  put('table_pink', shadedTable(0xe3bcd2), [[-153.9, 398.5], [-151.1, 397.5], [-152.1, 399.6], [-148.5, 397], [-147.3, 400]].map(([x, z], i) => at(x, z, i)), [0.5, 0.75, 0.5]);
  put('cafe', cafe(), [at(-145.4, 389.4, -0.84)], [1.8, 2.5, 1.5]);

  put('trellis', trellis(), [at(-271.2, 237.6)]);
  for (const z of [-5.6, -1.9, 1.9, 5.6]) for (const x of [-1.5, 1.5]) colliders.push(solid(at(-271.2 + x, 237.6 + z), `sun_god_trellis_${x}_${z}`, 'trellis', 0.09, 3, 0.09));

  // Slatted benches under the trees and beside the walks.
  put('bench', furniture.bench().body, [at(-271.9, 235, Math.PI / 2), at(-271.9, 240.4, Math.PI / 2), at(-218.5, 294.6, Math.PI), at(-139.5, 305.6, 0), at(-56, 339.2, Math.PI), at(-28, 339, Math.PI)], [0.88, 0.46, 0.28, true]);
  const racks = [at(-153.4, 337.6, 0.9), at(-155.2, 339.9, 0.9), at(-160.6, 310.6, Math.PI / 2)];
  put('bike_rack', furniture.bikeRack().body, racks, [1.3, 0.85, 0.35]);
  const bikes = racks.flatMap((rack, r) => [0, 1, 3].filter((i) => (i + r) % 4 !== 1).map((i) => {
    const u = (i - 1.5) * furniture.RACK_PITCH + 0.12;
    return at(rack.x + Math.cos(rack.yaw) * u, rack.z - Math.sin(rack.yaw) * u, rack.yaw + (i % 2 ? Math.PI : 0));
  }));
  put('bicycle', furniture.bicycle().body, bikes, undefined, (i) => [0x2f6f8f, 0x8b2a2c, 0xd9d6cc, 0x3b3f45, 0x4f7a4a][i % 5]);
  // Bollards on both sides of the lane through the raised crossing.
  put('bollard', furniture.bollard().body, [[-97, 325.2], [-95, 323.1], [-93.1, 321], [-98.2, 332.4], [-91, 323.6], [-89.4, 321.9]].map(([x, z]) => at(x, z)), [0.07, 0.95, 0.07]);
  put('cabinet', cabinet(), [at(-180.6, 291, 0.3), at(-208.5, 212.4, Math.PI / 2)], [0.75, 1.3, 0.43]);
  put('lot_lamp', lotLamp(), [at(-47.6, 356.3, 0), at(-47.4, 390.3, 0)], [0.3, 3, 0.3]);

  // Ring of pale boulders in the grass round the statue.
  const boulder = new THREE.SphereGeometry(0.34, 9, 6), corner = boulder.getAttribute('position');
  for (let i = 0; i < corner.count; i++) {
    const [x, y, z] = [corner.getX(i), corner.getY(i), corner.getZ(i)], k = 1 + 0.14 * Math.sin(x * 9 + z * 4) + 0.1 * Math.sin(y * 11 - x * 5);
    corner.setXYZ(i, x * k * 1.15, y * k * 0.62, z * k * 0.9);
  }
  boulder.computeVertexNormals();
  const ring: Spot[] = [];
  for (let i = 0; i < 48; i++) {
    const a = i / 48 * Math.PI * 2, x = -196.7 + Math.cos(a) * (6.6 + 0.5 * Math.sin(i * 2.7)), z = 285.5 + Math.sin(a) * (3.3 + 0.45 * Math.sin(i * 4.1));
    // Open to the west, where people step up to the arch.
    if (Math.abs(a - Math.PI) > 0.16) ring.push(at(x, z, i * 1.9, 0.06 + 0.08 * Math.sin(i * 3.3)));
  }
  put('boulder', boulder, ring, [0.3, 0.26, 0.26, true], (i) => [0xc9c2b2, 0xb8b1a2, 0xd3ccbd, 0xaea89b][i % 4], new THREE.MeshStandardMaterial({ name: 'sun god boulder', roughness: 0.95 }));
}
