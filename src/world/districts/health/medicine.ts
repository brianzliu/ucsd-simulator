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
  const g = b.ground(337.2, 701);
  b.mass(p.unit, 337.2, 701, g - 0.4, g + 1.9, 1.9, 5.2);
}
