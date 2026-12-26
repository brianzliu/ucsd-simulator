import * as THREE from 'three';
import type { BuildingSpec } from '../../../types/world';
import { sampleElevation } from '../../terrain';
import { edgesOf, FacadeBatch, type DistrictMaterials, type FacadeContext, type PlanPoint } from '../facadeKit';
import { Site, lettering } from './kit';

/** Raised diamonds on the mall's dark aggregate cells: centre and half-diagonal, metres. */
const MALL_PLANTERS: [x: number, z: number, r: number][] = [
  [290.2, -6.8, 1.9], [308.2, -6.8, 1.9], [326.2, -6.8, 1.9], [290.2, 5.2, 1.9], [308.2, 5.2, 1.9], [326.2, 5.2, 1.9],
  [352.2, 3.3, 2.1], [356.9, -1.3, 1.9], [359, 6.8, 2.7], [361.7, -7.8, 2.7],
];
export const POOLS: { ring: PlanPoint[]; lanes: number; cross: number }[] = [
  { ring: [[498, 32], [520.4, 33.2], [517.6, 82.6], [495, 81.4]], lanes: 9, cross: 20 },
  { ring: [[554.6, 0.4], [577, -2.8], [583.4, 46.4], [561.4, 49.6]], lanes: 9, cross: 20 },
];

export function buildLandscape(_textures: unknown, m: DistrictMaterials) {
  const batch = new FacadeBatch();
  // World-space site: plan coordinates equal world coordinates and heights are absolute.
  const context: FacadeContext = {
    spec: { id: 'warren_site' } as BuildingSpec, origin: { x: 0, z: 0 }, baseY: 0, rings: [], materials: m, batch,
    groundAt: sampleElevation, toPlan: () => [0, 0], lowestGround: (ring) => Math.min(...ring.map(([x, z]) => sampleElevation(x, z))),
  };
  const s = new Site(context);
  const concrete = m.masonry(0xe8e2d4);
  const planting = m.plain(0x4c6236, 1);
  const steel = m.plain(0x9ca2a4, 0.45, 0.5);
  const bench = m.plain(0xc7cbcc, 0.5, 0.4);
  const navy = m.plain(0x1c3557, 0.6);
  const cover = m.plain(0x1f62b4, 0.6);
  const white = m.plain(0xf0efe9, 0.7);

  // Warren Mall: low concrete-curbed diamonds and long seat-wall beds.
  for (const [x, z, r] of MALL_PLANTERS) {
    const g = s.ground(x, z);
    const side = r * Math.SQRT2;
    s.box(concrete, x, z, g - 0.3, g + 0.4, side, side, Math.PI / 4);
    s.box(planting, x, z, g + 0.3, g + 0.52, side - 0.4, side - 0.4, Math.PI / 4);
    s.collide(x, z, g - 0.3, g + 0.5, side, side, Math.PI / 4);
  }
  for (const [x, z, w, d] of [[311.5, 12.4, 13, 2.2], [330.5, 12.4, 13, 2.2], [311.5, -14.2, 13, 2]]) {
    const g = s.ground(x, z);
    s.box(concrete, x, z, g - 0.5, g + 0.5, w, d);
    s.box(planting, x, z, g + 0.4, g + 0.68, w - 0.9, d - 0.9);
    s.collide(x, z, g - 0.5, g + 0.5, w, d, 0, true);
  }

  // CSE patio umbrellas and tables beside the café wall.
  for (const [x, z] of [[343, -61.5], [346, -65.5], [349, -69], [346.5, -61], [350.4, -65]]) {
    const g = s.ground(x, z);
    s.bar(steel, [x, g, z], [x, g + 2.5, z], 0.06);
    s.box(white, x, z, g + 2.35, g + 2.5, 1.9, 1.9, 0.6);
    s.box(steel, x, z, g + 0.7, g + 0.76, 0.9, 0.9, 0.6);
  }

  // Canyonview pools: water flush with a raised coping, black lane lines on the floor.
  const water = m.plain(0x49b9cd, 0.12, 0.1);
  const line = m.plain(0x17506a, 0.4);
  for (const { ring, lanes, cross } of POOLS) {
    const [a, b2, c2, d] = ring;
    const level = Math.max(...ring.map(([x, z]) => s.ground(x, z)), s.ground((a[0] + c2[0]) / 2, (a[1] + c2[1]) / 2)) + 0.16;
    batch.prism(water, s.ring(ring), level - 1.6, level);
    for (const e of edgesOf(s.ring(ring))) {
      s.solid(concrete, e, level - 1.6, level + 0.1, 0, e.length, 0.9);
      s.solid(navy, e, level - 0.02, level + 0.02, 0, e.length, 0.06, -0.05);
    }
    const mix = (p: PlanPoint, q: PlanPoint, t: number): PlanPoint => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    for (let i = 1; i < lanes; i++) {
      const [p, q] = [mix(a, b2, i / lanes), mix(d, c2, i / lanes)];
      s.bar(line, [p[0], level, p[1]], [q[0], level, q[1]], 0.2, 0.02);
    }
    for (let i = 1; i < cross; i++) {
      const [p, q] = [mix(a, d, i / cross), mix(b2, c2, i / cross)];
      s.bar(line, [p[0], level, p[1]], [q[0], level, q[1]], 0.16, 0.02);
    }
  }
  /** Aluminium bleachers: centre of the front row, length, tiers, and the heading spectators face. */
  const stand = (x: number, z: number, length: number, tiers: number, yaw: number) => {
    const g = s.ground(x, z);
    const [bx, bz] = [-Math.sin(yaw), -Math.cos(yaw)];
    for (let i = 0; i < tiers; i++) {
      const [px, pz] = [x + bx * i * 0.76, z + bz * i * 0.76];
      s.box(bench, px, pz, g + 0.38 + i * 0.36, g + 0.44 + i * 0.36, length, 0.28, yaw);
      s.box(steel, px + bx * 0.36, pz + bz * 0.36, g + 0.12 + i * 0.36, g + 0.17 + i * 0.36, length, 0.42, yaw);
    }
    for (let u = -length / 2; u <= length / 2; u += length / Math.round(length / 4)) {
      const [ox, oz] = [Math.cos(yaw) * u, -Math.sin(yaw) * u];
      s.bar(steel, [x + ox, g + 0.1, z + oz], [x + ox + bx * tiers * 0.76, g + 0.1 + tiers * 0.36, z + oz + bz * tiers * 0.76], 0.1);
      s.bar(steel, [x + ox + bx * tiers * 0.76, g - 0.4, z + oz + bz * tiers * 0.76], [x + ox + bx * tiers * 0.76, g + 1.2 + tiers * 0.36, z + oz + bz * tiers * 0.76], 0.1);
    }
    const back = tiers * 0.38;
    s.collide(x + bx * back, z + bz * back, g - 0.5, g + tiers * 0.36, length, tiers * 0.76, yaw);
    return { x: x + bx * tiers * 0.76, z: z + bz * tiers * 0.76, y: g + tiers * 0.36 };
  };
  const south = stand(504.5, 86.6, 24, 9, Math.PI);
  stand(490.4, 61, 36, 7, Math.PI / 2 - 0.03);
  stand(556.4, 37.5, 14, 4, Math.PI / 2 + 0.12);
  // Navy TRITONS fascia along the top of the south stand.
  s.box(navy, south.x, south.z + 0.1, south.y + 0.1, south.y + 1.5, 24.4, 0.12);
  const tritons = lettering('TRITONS', 1.7, '#e9b93c', '900 104px Rockwell, Georgia, serif');
  if (tritons) {
    tritons.position.set(south.x, south.y + 0.76, south.z);
    tritons.rotation.y = Math.PI;
    tritons.scale.x = 1.5;
    batch.add(tritons);
  }
  for (const [x, z, yaw] of [[495, 46.5, 0], [494, 62.5, 0], [493.8, 69.5, 0], [585, 19, 0.12], [586.6, 28.5, 0.12], [584.4, 7.6, -0.7]]) {
    const g = s.ground(x, z);
    s.box(cover, x, z, g + 0.35, g + 1.35, 1.1, 5, yaw);
  }
  for (const [x, z] of [[484, 69.5], [494, 30], [551.8, 13], [589.6, 36], [552, 26]]) {
    const g = s.ground(x, z);
    s.bar(steel, [x, g - 0.5, z], [x, g + 15, z], 0.24);
    for (const h of [13.8, 14.9]) { s.box(steel, x, z, g + h, g + h + 0.1, 2.6, 0.14, 0.6); for (const k of [-1, 0, 1]) s.box(white, x + k * 0.8, z - k * 0.55, g + h - 0.1, g + h + 0.4, 0.5, 0.5, 0.6); }
    s.collide(x, z, g - 0.5, g + 3, 0.4, 0.4);
  }
  const board = s.ground(508, 28.6);
  s.box(m.plain(0x15181c, 0.6), 508, 28.6, board + 2.6, board + 5, 7, 0.4);
  for (const x of [505.4, 510.6]) s.bar(steel, [x, board - 0.4, 28.7], [x, board + 2.8, 28.7], 0.2);
  // Picket fence between the entrance court and the diving end.
  const pickets: PlanPoint[] = [[561, 58.6], [572.4, 56.8], [583.2, 55], [588.5, 60.6], [595.5, 62.3]];
  pickets.slice(1).forEach(([bx, bz], i) => {
    const [ax, az] = pickets[i];
    const length = Math.hypot(bx - ax, bz - az);
    const n = Math.round(length / 0.32);
    const top = (x: number, z: number) => s.ground(x, z) + 2;
    for (let k = 0; k < n; k++) { const x = ax + (bx - ax) * k / n; const z = az + (bz - az) * k / n; s.box(white, x, z, top(x, z) - 2.1, top(x, z), 0.09, 0.05); }
    for (const drop of [0.25, 1.7]) s.bar(white, [ax, top(ax, az) - drop, az], [bx, top(bx, bz) - drop, bz], 0.06);
    s.collide((ax + bx) / 2, (az + bz) / 2, top(ax, az) - 2.4, top(ax, az), length, 0.15, -Math.atan2(bz - az, bx - ax));
  });

  // Canyon Vista amphitheatre and the two sand courts on the residential green.
  for (let r = 0; r < 7; r++) for (let k = 0; k < 11; k++) {
    const a = 0.98 + k * 0.088;
    const radius = 9 + r * 1.25;
    const [x, z] = [434.5 + Math.cos(a) * radius, -326 + Math.sin(a) * radius];
    const g = s.ground(434.5 + Math.cos(1.42) * radius, -326 + Math.sin(1.42) * radius);
    s.box(concrete, x, z, g - 0.8, g + 0.34, 0.45, radius * 0.09, -a);
  }
  for (const [ax, az, bx, bz] of [[460.5, -305.5, 467.3, -313.5], [476.5, -290, 485.5, -299.5]]) {
    const g = s.ground((ax + bx) / 2, (az + bz) / 2);
    for (const [x, z] of [[ax, az], [bx, bz]]) { s.bar(steel, [x, g - 0.4, z], [x, g + 2.5, z], 0.1); }
    for (const y of [1.5, 1.95, 2.43]) s.bar(white, [ax, g + y, az], [bx, g + y, bz], 0.03, 0.05);
  }

  const { colliders = [] } = s.done();
  const group = batch.finish();
  group.name = 'warren_landscape';
  group.traverse((o) => { if (o instanceof THREE.Mesh && o.material === water) o.castShadow = false; });
  return { group, colliders };
}
