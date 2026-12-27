import * as THREE from 'three';
import type { Build } from './kit';
import { planting } from './landscape';

/** Boarded yard around plant that stands on the ground. */
function yard(b: Build, x0: number, x1: number, z0: number, z1: number, height: number) {
  const p = b.p, g = b.ground((x0 + x1) / 2, (z0 + z1) / 2);
  for (const [x, z, w, d] of [[(x0 + x1) / 2, z0, x1 - x0, 0.1], [(x0 + x1) / 2, z1, x1 - x0, 0.1], [x0, (z0 + z1) / 2, 0.1, z1 - z0], [x1, (z0 + z1) / 2, 0.1, z1 - z0]] as const) b.mass(p.redwood, x, z, g - 0.4, g + height, w, d);
}

function bench(b: Build, x: number, z: number, yaw: number) {
  const g = b.ground(x, z), p = b.p;
  b.box(p.wood, x, z, g + 0.4, g + 0.46, 1.8, 0.48, yaw);
  b.box(p.wood, x - Math.sin(yaw) * 0.26, z - Math.cos(yaw) * 0.26, g + 0.55, g + 0.86, 1.8, 0.06, yaw);
  for (const o of [-0.7, 0.7]) b.box(p.charcoal, x + Math.cos(yaw) * o, z - Math.sin(yaw) * o, g - 0.1, g + 0.4, 0.08, 0.44, yaw);
  b.collide(x, z, g, g + 0.8, 1.8, 0.5, yaw);
}

/** Between the School of Medicine buildings: beds, benches and plant yards placed from the aerial. */
export function schoolOfMedicine(b: Build) {
  const p = b.p;
  // Round clipped bushes in the garden court of Buildings 1, 2 and 4.
  for (const [x, z, r] of [[331.6, 653, 1.35], [342.4, 653.2, 1.3], [345.4, 628.2, 1.3], [344.3, 646.6, 1.2], [342.7, 677.4, 1.1], [342.4, 680, 1.2], [342, 682.6, 1]] as const) b.shrub(x, z, r, r * 1.15);
  planting(b, [314, 694.6], [331, 694.6], 0.7);
  planting(b, [341, 705], [353, 705], 0.8);
  planting(b, [336.9, 672], [336.9, 682], 0.5);
  planting(b, [343, 644], [348, 644], 0.6);
  planting(b, [359, 656.6], [368, 656.6], 0.7);
  bench(b, 337.4, 651.6, 0);
  bench(b, 352.6, 640, -Math.PI / 2);
  yard(b, 371.2, 379.4, 656, 659.2, 1.9);
  for (const x of [373, 376.4]) { const g = b.ground(x, 657.6); b.box(p.unit, x, 657.6, g, g + 1.6, 2.6, 1.5); b.box(p.rail, x, 657.6, g + 1.6, g + 1.68, 2, 1); }
  yard(b, 330.4, 335.2, 625.8, 627.5, 1.7);
  standing(b, 180.5, 636);
  const g = b.ground(337.2, 701);
  b.mass(p.unit, 337.2, 701, g - 0.4, g + 1.9, 1.9, 5.2);
}

/**
 * "Standing" (Kiki Smith, 1998, Stuart Collection): a bronze woman with open hands on a column cast from a
 * eucalyptus trunk, over a round pebble pool. A plain figure of the right size and stance, not a likeness of the cast.
 */
function standing(b: Build, x: number, z: number) {
  const p = b.p, g = b.ground(x, z), top = g + 3.7;
  b.cylinder(p.concretePale, x, z, g - 0.4, g + 0.07, 2.25, 2.25, 40);
  b.cylinder(p.soil, x, z, g + 0.07, g + 0.09, 2.1, 2.1, 40);
  const stones = [p.concreteDark, p.slate, p.redwood, p.concretePale];
  for (let i = 0; i < 190; i++) {
    const a = i * 2.39996, r = 0.35 + 1.7 * Math.sqrt((i + 0.5) / 190), s = 0.1 + ((i * 29) % 13) * 0.009;
    b.geometry(stones[(i * 7) % 4], new THREE.IcosahedronGeometry(s, 1).scale(1.25, 0.6, 1).rotateY(a * 3).translate(x + Math.cos(a) * r, g + 0.11, z + Math.sin(a) * r));
  }
  b.cylinder(p.concrete, x, z, g, g + 0.7, 0.44, 0.27, 12);
  b.cylinder(p.concrete, x, z, g + 0.7, top, 0.27, 0.22, 12);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + 0.3, r = 1.05 + (i % 3) * 0.2;
    b.bar(p.concrete, [x + Math.cos(a) * 0.25, g + 0.42, z + Math.sin(a) * 0.25], [x + Math.cos(a + 0.15) * r, g + 0.08, z + Math.sin(a + 0.15) * r], 0.2, 0.17);
  }
  b.collide(x, z, g, top + 1.6, 1, 1);
  // The figure, facing south.
  const add = (geometry: THREE.BufferGeometry, dx: number, dy: number, dz = 0) => b.geometry(p.bronze, geometry.translate(x + dx, top + dy, z + dz));
  const limb = (a: THREE.Vector3, c: THREE.Vector3, r0: number, r1: number) => {
    const way = c.clone().sub(a), geometry = new THREE.CylinderGeometry(r1, r0, way.length(), 10);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()));
    const mid = a.clone().add(c).multiplyScalar(0.5);
    add(geometry, mid.x, mid.y, mid.z);
  };
  const v = (a: number, y: number, c: number) => new THREE.Vector3(a, y, c);
  for (const s of [-1, 1]) {
    limb(v(s * 0.07, 0.05, 0), v(s * 0.085, 0.45, 0), 0.04, 0.058);
    limb(v(s * 0.085, 0.45, 0), v(s * 0.09, 0.86, 0), 0.055, 0.088);
    add(new THREE.SphereGeometry(0.06, 10, 8).scale(0.75, 0.55, 1.9), s * 0.07, 0.035, 0.05);
    limb(v(s * 0.18, 1.32, 0), v(s * 0.29, 1.07, 0.02), 0.047, 0.04);
    limb(v(s * 0.29, 1.07, 0.02), v(s * 0.46, 0.93, 0.12), 0.038, 0.026);
    add(new THREE.SphereGeometry(0.05, 10, 8).scale(1.2, 0.4, 1), s * 0.5, 0.92, 0.15);
    add(new THREE.SphereGeometry(0.065, 10, 8), s * 0.17, 1.33);
  }
  add(new THREE.SphereGeometry(0.17, 14, 10).scale(1, 0.85, 0.72), 0, 0.9);
  add(new THREE.CylinderGeometry(0.155, 0.125, 0.32, 14).scale(1, 1, 0.68), 0, 1.2);
  add(new THREE.CylinderGeometry(0.125, 0.16, 0.2, 14).scale(1, 1, 0.7), 0, 0.98);
  add(new THREE.CylinderGeometry(0.05, 0.055, 0.12, 10), 0, 1.42);
  add(new THREE.SphereGeometry(0.1, 14, 12).scale(0.85, 1.2, 0.95), 0, 1.56);
  add(new THREE.SphereGeometry(0.102, 12, 10).scale(0.92, 1.05, 0.9), 0, 1.58, -0.025);
}
