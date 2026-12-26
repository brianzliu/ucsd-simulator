import * as THREE from 'three';
import type { ColliderBox } from '../../../types/world';
import type { DistrictMaterials, PlanPoint } from '../facadeKit';
import { groundAsl, Site, type Vec3 } from '../sio/kit';

/*
 * Mesa Housing pedestrian and bicycle bridge (2020), from Medical Center Drive South over the canyon to Miramar
 * Street. Published figures: three spans, 465 ft long, a 190 ft middle span, 6 ft deep concrete girders, a 10 ft
 * bike lane beside a 6 ft walk. The two edges are traced on the aerial; sources are in refs/SOURCES.md.
 */

/** Deck edges in world metres. Both waver towards the landings and run straight over the canyon. */
const NORTH: readonly PlanPoint[] = [
  [990, 570.9], [998.8, 571.3], [1003, 573.1], [1010, 573.4], [1016, 573.8], [1021.3, 576.3], [1027.5, 577.9], [1032.5, 579.8], [1036.3, 580], [1040, 581.5],
  [1045, 581.9], [1050, 583.5], [1057.5, 585], [1065, 586.9], [1077.5, 589.5], [1090, 593.3], [1100, 595.3], [1110, 598.1], [1120, 600.3], [1131.3, 603.8],
  [1140, 605], [1146.3, 605.3], [1150, 607.5], [1156.3, 608.8], [1161.3, 609.4], [1166.5, 610.6],
];
const SOUTH: readonly PlanPoint[] = [
  [990, 583.1], [995, 583.5], [1001.3, 582.3], [1006.3, 582.3], [1011.3, 584.4], [1016.3, 585.4], [1021.3, 585], [1027.5, 584.6], [1031.3, 585.6], [1035, 587.3],
  [1040, 587.8], [1043.8, 588.1], [1047.5, 590], [1051.3, 590.4], [1055, 591.6], [1060, 591.9], [1067.5, 593.5], [1080, 596.9], [1090, 599], [1100, 601.3],
  [1110, 603.8], [1120, 606.3], [1127.5, 607.5], [1132.5, 609.8], [1137.5, 610.6], [1141.3, 612.8], [1146.3, 613.1], [1150, 614], [1155, 615.9], [1160, 616.5], [1163.8, 619], [1166.5, 621.4],
];
const START = 990, END = 1166.5;
/** Abutments and the two bents, by easting. */
const WEST = 1027.5, EAST = 1163.5, BENTS = [1070, 1127] as const;
const GIRDER = 1.83, SLAB = 0.28;

/** Outline that trunks and crowns keep clear of. */
export const MESA_BRIDGE: Array<[number, number]> = [...NORTH, ...[...SOUTH].reverse()].map(([x, z]) => [x, z]);

/** Smooth edge line: a Catmull-Rom curve through the traced points, by easting. */
function edgeAt(line: readonly PlanPoint[], x: number): number {
  let i = 0;
  while (i < line.length - 2 && line[i + 1][0] < x) i++;
  const [a, b] = [line[i], line[i + 1]], before = line[Math.max(0, i - 1)], after = line[Math.min(line.length - 1, i + 2)];
  const span = b[0] - a[0], t = Math.max(0, Math.min(1, (x - a[0]) / span));
  const m0 = (b[1] - before[1]) / (b[0] - before[0]) * span, m1 = (after[1] - a[1]) / (after[0] - a[0]) * span;
  return (2 * t ** 3 - 3 * t * t + 1) * a[1] + (t ** 3 - 2 * t * t + t) * m0 + (3 * t * t - 2 * t ** 3) * b[1] + (t ** 3 - t * t) * m1;
}

/** One even grade joins the surveyed ground at both landings. */
const [LOW, HIGH] = [[988, 100.25], [1183, 102.84]];
const gradeAt = (x: number): number => LOW[1] + (HIGH[1] - LOW[1]) * (x - LOW[0]) / (HIGH[0] - LOW[0]);

export function mesaBridge(materials: DistrictMaterials): { group: THREE.Group; colliders: ColliderBox[] } {
  const s = Site.ground('mesa_bridge', materials), { m } = s;
  const concrete = s.tone(0xb4ae9f), curb = s.tone(0xc6c1b4), ribbed = s.pattern('boardsV', 0xaaa391);
  const bikes = s.tone(0x7fa8ad), feet = s.tone(0x8385ad), steel = m.plain(0x8b9191, 0.45, 0.55), post = m.plain(0x1f2224, 0.5, 0.3), lamp = m.glass(0xe9e2cf, 0xffe2ae);
  const deckY = (x: number, z: number): number => x < WEST || x > EAST ? Math.max(gradeAt(x), groundAsl(x, z) + 0.07) : gradeAt(x);
  const stations = Array.from({ length: 119 }, (_, i) => START + (END - START) * i / 118);
  const section = (x: number) => { const n = edgeAt(NORTH, x), k = edgeAt(SOUTH, x); return { x, n, k, mid: n + (k - n) * 0.56 }; };

  for (let i = 0; i + 1 < stations.length; i++) {
    const [a, b] = [section(stations[i]), section(stations[i + 1])], top = (q: { x: number }, z: number): Vec3 => [q.x, deckY(q.x, z), z];
    s.faces(bikes, [[top(a, a.n), top(a, a.mid), top(b, b.mid), top(b, b.n)]], false);
    s.faces(feet, [[top(a, a.mid), top(a, a.k), top(b, b.k), top(b, b.mid)]], false);
    const open = a.x >= WEST && b.x <= EAST + 1;
    for (const [za, zb, out] of [[a.n, b.n, -1], [a.k, b.k, 1]] as const) {
      const [p, q] = [top(a, za), top(b, zb)], down = (v: Vec3, y: number): Vec3 => [v[0], y, v[2]];
      s.beam(curb, [p[0], p[1] + 0.07, p[2] - out * 0.14], [q[0], q[1] + 0.07, q[2] - out * 0.14], 0.3, 0.16);
      // Over the canyon the deck edge shows its slab; on the landings a ribbed retaining wall runs into the ground.
      const [u, v] = open ? [p[1] - SLAB, q[1] - SLAB] : [Math.min(p[1] - 0.3, groundAsl(a.x, za + out) - 0.6), Math.min(q[1] - 0.3, groundAsl(b.x, zb + out) - 0.6)];
      s.faces(open ? concrete : ribbed, [[p, q, down(q, v), down(p, u)]]);
    }
    if (open) s.faces(concrete, [[[a.x, gradeAt(a.x) - SLAB, a.n], [b.x, gradeAt(b.x) - SLAB, b.n], [b.x, gradeAt(b.x) - SLAB, b.k], [a.x, gradeAt(a.x) - SLAB, a.k]]]);
    if (i % 2 === 0) {
      const c = section(stations[Math.min(i + 2, stations.length - 1)]), w = Math.max(a.k - a.n, c.k - c.n), za = (a.n + a.k) / 2, zc = (c.n + c.k) / 2;
      s.ramp([a.x, deckY(a.x, za), za], [c.x, deckY(c.x, zc), zc], w);
    }
  }

  // Two lines of girders with flanges, on wedge-shaped piers and ribbed abutments.
  const centre = (x: number): number => 581.3 + (613.4 - 581.3) * (x - WEST) / (EAST - WEST);
  const dir = Math.hypot(EAST - WEST, 32.1), nx = -32.1 / dir, nz = (EAST - WEST) / dir;
  for (const side of [-1.55, 1.55]) for (const [x0, x1] of [[WEST, BENTS[0]], [...BENTS], [BENTS[1], EAST]]) {
    const at = (x: number, drop: number): Vec3 => [x + nx * side, gradeAt(x) - SLAB - drop, centre(x) + nz * side];
    s.beam(concrete, at(x0, GIRDER / 2), at(x1, GIRDER / 2), 0.2, GIRDER);
    s.beam(concrete, at(x0, 0.08), at(x1, 0.08), 1.2, 0.16);
    s.beam(concrete, at(x0, GIRDER - 0.14), at(x1, GIRDER - 0.14), 0.9, 0.28);
  }
  for (const x of BENTS) {
    const z = centre(x), head = gradeAt(x) - SLAB - GIRDER, foot = groundAsl(x, z) - 1.2, [ux, uz] = [nz, -nx];
    const ring = (y: number, half: number, thick: number): Vec3[] => ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const)
      .map(([i, j]) => [x + nx * half * i + ux * thick * j, y, z + nz * half * i + uz * thick * j]);
    const [low, high] = [ring(foot, 1.5, 0.55), ring(head, 2.7, 0.8)];
    s.faces(concrete, low.map((p, i) => [p, low[(i + 1) % 4], high[(i + 1) % 4], high[i]]));
    s.beam(concrete, [x - nx * 2.7, head + 0.5, z - nz * 2.7], [x + nx * 2.7, head + 0.5, z + nz * 2.7], 1.6, 1);
    s.collide(x, z, foot, head, 1.4, 4, Math.atan2(-uz, ux));
  }
  for (const x of [WEST, EAST]) {
    const q = section(x), low = Math.min(groundAsl(x, q.n), groundAsl(x, q.k), groundAsl(x, (q.n + q.k) / 2)) - 1, y = gradeAt(x) - 0.05;
    s.faces(ribbed, [[[x, low, q.n], [x, low, q.k], [x, y, q.k], [x, y, q.n]]]);
    s.collide(x + (x === WEST ? -0.4 : 0.4), (q.n + q.k) / 2, low, y - 0.4, 0.8, q.k - q.n);
  }

  // Flat steel pickets that lean out where the deck swells, a tube rail and bollard lights inside the kerb.
  for (const [line, out, from] of [[NORTH, -1, 1006], [SOUTH, 1, START]] as const) {
    const lean = (x: number): number => 0.16 + 0.2 * Math.min(1, Math.abs(x - 1098) / 45) * (0.5 + 0.5 * Math.sin(x * 0.42));
    const at = (x: number, up: number): Vec3 => { const z = edgeAt(line, x); return [x, deckY(x, z) + 0.12 + up, z + out * (lean(x) * up / 1.3 - 0.06)]; };
    const n = Math.round((END - from) / 0.19), rails = Math.round((END - from) / 1.5);
    for (let i = 0; i <= n; i++) { const x = from + (END - from) * i / n; s.beam(steel, at(x, 0), at(x, 1.3), 0.016, 0.05); }
    for (let i = 0; i < rails; i++) {
      const [x0, x1] = [from + (END - from) * i / rails, from + (END - from) * (i + 1) / rails];
      for (const up of [0.08, 1.3]) s.beam(steel, at(x0, up), at(x1, up), 0.05, 0.05);
    }
    for (let x = from; x < END - 1; x += 6) {
      const e = Math.min(END, x + 6), [p, q] = [at(x, 0), at(e, 0)];
      s.collide((p[0] + q[0]) / 2, (p[2] + q[2]) / 2, Math.min(p[1], q[1]) - 0.4, Math.max(p[1], q[1]) + 1.3, Math.hypot(q[0] - p[0], q[2] - p[2]), 0.14, Math.atan2(p[2] - q[2], q[0] - p[0]));
    }
    for (let x = from + 1.5; x < END - 1; x += 4.4) {
      const z = edgeAt(line, x) - out * 0.42, y = deckY(x, z);
      s.box(post, x, z, y, y + 1.02, 0.12, 0.16);
      s.box(lamp, x, z - out * 0.09, y + 0.7, y + 0.97, 0.1, 0.05);
    }
  }

  s.finish();
  const group = s.batch.finish();
  group.name = 'mesa_bridge';
  return { group, colliders: s.colliders };
}
