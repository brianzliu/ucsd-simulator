import * as THREE from 'three';
import type { DistrictLandscape } from '../index';
import type { DistrictMaterials } from '../facadeKit';
import { Build } from './kit';
import { campusLots, garageDecks } from './lots';
import { mesaBridge } from './mesaBridge';
import { garage } from './services';

/** Name wall: a concrete plinth with a lettered slab. */
export function monument(b: Build, x: number, z: number, yaw: number, width: number, lines: readonly string[], {
  height = 0.95, base = 0.7, slab = b.p.white as THREE.Material, ink = '#3d4144', size = 0.42,
} = {}) {
  const g = b.ground(x, z), s = Math.sin(yaw), c = Math.cos(yaw);
  b.mass(b.p.concrete, x, z, g - 0.5, g + base, width * 0.94, 0.55, yaw);
  b.mass(slab, x, z, g + base, g + base + height, width, 0.42, yaw);
  lines.forEach((text, i) => {
    const y = g + base + height * (1 - (i + 0.5) / lines.length);
    for (const side of [1, -1]) b.label(text, x + s * 0.23 * side, y, z + c * 0.23 * side, yaw + (side < 0 ? Math.PI : 0), size, ink, '500 88px Georgia, serif');
  });
}

/** Café table with a canvas umbrella and four seats. */
export function umbrella(b: Build, x: number, z: number, cloth: THREE.Material = b.p.sand) {
  const g = b.ground(x, z), p = b.p;
  b.box(p.rail, x, z, g, g + 2.6, 0.06, 0.06);
  b.cylinder(cloth, x, z, g + 2.15, g + 2.75, 1.5, 0.05, 8);
  b.cylinder(p.steel, x, z, g + 0.7, g + 0.75, 0.55);
  b.collide(x, z, g, g + 0.8, 0.9, 0.9);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.6, [sx, sz] = [x + Math.cos(a) * 1.05, z + Math.sin(a) * 1.05];
    b.box(p.charcoal, sx, sz, g, g + 0.45, 0.42, 0.42, -a);
    b.box(p.charcoal, x + Math.cos(a) * 1.24, z + Math.sin(a) * 1.24, g + 0.45, g + 0.88, 0.05, 0.42, -a);
  }
}

export function bollards(b: Build, from: readonly [number, number], to: readonly [number, number], step = 2.4) {
  const n = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / step));
  for (let i = 0; i <= n; i++) {
    const x = from[0] + (to[0] - from[0]) * i / n, z = from[1] + (to[1] - from[1]) * i / n, g = b.ground(x, z);
    b.cylinder(b.p.aluminium, x, z, g - 0.2, g + 1.02, 0.09);
    b.collide(x, z, g, g + 1, 0.2, 0.2);
  }
}

/** Loose, low planting: overlapping mounds rather than a clipped hedge. */
export function planting(b: Build, from: readonly [number, number], to: readonly [number, number], bloom?: THREE.Material) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]), n = Math.round(length / 0.85);
  for (let i = 0; i <= n; i++) {
    const r = 0.42 + ((i * 37) % 11) * 0.025, off = ((i * 53) % 7 - 3) * 0.09, t = i / n;
    const x = from[0] + (to[0] - from[0]) * t + off, z = from[1] + (to[1] - from[1]) * t + off, g = b.ground(x, z);
    b.cylinder(b.p.hedge, x, z, g - 0.1, g + r * 1.1, r, r * 0.35, 7);
    if (bloom && i % 2) b.cylinder(bloom, x, z, g + r * 1.1, g + r * 1.35, 0.14, 0.05, 5);
  }
}

export function healthLandscape(_textures: unknown, materials: DistrictMaterials): DistrictLandscape {
  const { b, batch } = Build.site('health_landscape', materials), p = b.p;
  // Pharmacy lawn and academic mall.
  monument(b, 197, 711.5, 0.5, 4.8, ['Skaggs School of Pharmacy', '& Pharmaceutical Sciences']);
  monument(b, 213.5, 712.5, -0.5, 3.6, ['Biomedical Research Facility II'], { size: 0.32 });
  bollards(b, [196.5, 736.5], [215, 736.5], 2.6);
  bollards(b, [196.5, 739], [196.5, 762], 5.6);
  for (let i = 0; i < 6; i++) { const x = 197.5 + i * 0.85, g = b.ground(x, 733.6); b.mass(p.concrete, x, 733.6, g - 0.3, g + 0.45, 0.7, 0.7); }
  // Leichtag café terrace.
  for (const [x, z] of [[63, 517.2], [68.5, 519], [74, 517.4], [80, 518.6], [86, 517]] as const) umbrella(b, x, z);
  // Library beds.
  planting(b, [42.6, 649], [42.6, 692], p.flower);
  planting(b, [46, 697.6], [77, 697.6]);
  planting(b, [34.2, 612], [34.2, 635], p.flower);
  eastCampus(b);
  b.done();
  const group = batch.finish(), bridge = mesaBridge(materials), cars = [campusLots(materials), ...garageDecks(materials)];
  group.add(bridge.group, ...cars.map((part) => part.group));
  return { group, colliders: [...b.colliders, ...bridge.colliders, ...cars.flatMap((part) => part.colliders)] };
}

/** Low concrete seat wall that follows the ground along a polyline. */
function seatWall(b: Build, points: ReadonlyArray<readonly [number, number]>) {
  points.slice(1).forEach((to, i) => {
    const from = points[i], n = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 3));
    for (let k = 0; k < n; k++) {
      const [x0, z0, x1, z1] = [k, k + 1].flatMap((t) => [from[0] + (to[0] - from[0]) * t / n, from[1] + (to[1] - from[1]) * t / n]);
      const x = (x0 + x1) / 2, z = (z0 + z1) / 2, top = Math.max(b.ground(x0, z0), b.ground(x1, z1)) + 0.45;
      b.mass(b.p.concretePale, x, z, Math.min(b.ground(x0, z0), b.ground(x1, z1)) - 0.4, top, Math.hypot(x1 - x0, z1 - z0) + 0.1, 0.5, -Math.atan2(z1 - z0, x1 - x0), true);
    }
  });
}

/** Hospital forecourts, the healing garden walls and the parking deck that has no mapped footprint. */
function eastCampus(b: Build) {
  const p = b.p;
  garage(b, { x: 1082, z: 167, span: 87, depth: 56.5, yaw: 0.607, deck: -5.7, stairs: [[1033.6, 166.4], [1103, 122.4], [1129.6, 165.6]], lamps: [[-22, -11], [18, -11], [-22, 8.5], [18, 8.5]] });
  // Healing garden: walls framing the lawn and the stepped path beside the drop-off.
  seatWall(b, [[1001, 452], [1007, 460.6], [1029, 459.4], [1040, 451], [1049.4, 441], [1047, 434.6], [1029, 431.6]]);
  seatWall(b, [[976, 417], [986, 416], [989, 424], [980, 428], [984, 436], [993, 434]]);
  bollards(b, [992, 372], [1004, 390], 2.4);
  // Sulpizio lobby garden.
  monument(b, 1139, 262, 0.8, 3.4, ['UC San Diego Sulpizio Family', 'Cardiovascular Center'], { height: 1.1, base: 0.15, size: 0.3 });
  for (const [x, z] of [[1113.6, 268], [1118, 265.4], [1121.6, 262.4], [1115.6, 272.6]] as const) umbrella(b, x, z, p.red);
  planting(b, [1108, 279], [1128, 268], p.red);
  bollards(b, [1128, 279], [1141, 270], 2.2);
  // Thornton turning circle.
  bollards(b, [1166, 306], [1176, 318], 2.4);
  planting(b, [1128, 299], [1139, 315]);
}
