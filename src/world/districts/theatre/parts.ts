import type * as THREE from 'three';
import type { FacadeEdge, PlanPoint } from '../facadeKit';
import type { Build, Vec3 } from '../health/kit';

/** Straight flight that climbs from one point to the other. Each tread is solid down to the ground and can be walked on. */
export function flight(b: Build, mat: THREE.Material, from: PlanPoint, to: PlanPoint, width: number, y0: number, y1: number) {
  const run = Math.hypot(to[0] - from[0], to[1] - from[1]), n = Math.max(1, Math.round((y1 - y0) / 0.165)), yaw = Math.atan2(to[0] - from[0], to[1] - from[1]);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = from[0] + (to[0] - from[0]) * t, z = from[1] + (to[1] - from[1]) * t;
    b.mass(mat, x, z, Math.min(b.ground(x, z), y0) - 0.5, y0 + (y1 - y0) * (i + 1) / n, width, run / n + 0.01, yaw, true);
  }
}

/** Sloped slab with a collider that follows its top. */
export function ramp(b: Build, mat: THREE.Material, from: Vec3, to: Vec3, width: number, thick = 0.25) {
  const run = Math.hypot(to[0] - from[0], to[2] - from[2]), yaw = Math.atan2(to[0] - from[0], to[2] - from[2]), low = Math.min(from[1], to[1]) - 0.4;
  b.bar(mat, [from[0], from[1] - thick / 2, from[2]], [to[0], to[1] - thick / 2, to[2]], width, thick);
  const mid = (from[1] + to[1]) / 2;
  b.collide((from[0] + to[0]) / 2, (from[2] + to[2]) / 2, low, mid, width, run, yaw, true);
  b.colliders[b.colliders.length - 1].rampSlopeZ = (to[1] - from[1]) / run;
}

/** Handrail between two points at floor height, with posts, wires and a collider in short pieces. */
export function handrail(b: Build, mat: THREE.Material, from: Vec3, to: Vec3, step = 1.6) {
  const run = Math.hypot(to[0] - from[0], to[2] - from[2]), n = Math.max(1, Math.round(run / step)), yaw = Math.atan2(to[0] - from[0], to[2] - from[2]);
  const at = (t: number, up: number): Vec3 => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + up, from[2] + (to[2] - from[2]) * t];
  b.bar(mat, at(0, 1.05), at(1, 1.05), 0.06);
  for (const up of [0.2, 0.41, 0.62, 0.83]) b.bar(mat, at(0, up), at(1, up), 0.025);
  for (let i = 0; i <= n; i++) { const [x, y, z] = at(i / n, 0); b.box(mat, x, z, y - 0.05, y + 1.05, 0.05, 0.05, yaw); }
  for (let i = 0, k = Math.max(1, Math.round(run / 4)); i < k; i++) { const [x, y, z] = at((i + 0.5) / k, 0); b.collide(x, z, y - 0.3, y + 1.05, 0.12, run / k, yaw); }
}

/** Lights flush with a soffit: small panels that glow after dark. */
export function downlights(b: Build, mat: THREE.Material, points: readonly PlanPoint[], y: number | ((x: number, z: number) => number), size = 0.24) {
  for (const [x, z] of points) { const h = typeof y === 'number' ? y : y(x, z); b.box(mat, x, z, h - 0.03, h, size, size); }
}

/** Thin joints on a wall: verticals at a fixed step and any horizontals. */
export function joints(b: Build, mat: THREE.Material, e: FacadeEdge, y0: number, y1: number, step: number, levels: readonly number[] = [], out = 0.24) {
  if (step) for (let i = 1, n = Math.round(e.length / step); i < n; i++) { const u = e.length * i / n; b.on(mat, e, u - 0.02, u + 0.02, y0, y1, out, 0.012); }
  for (const y of levels) b.on(mat, e, 0, e.length, y - 0.02, y + 0.02, out, 0.012);
}

/** Pole with one or two flat lamp heads, as along the theatre walks. */
export function boxLamp(b: Build, dark: THREE.Material, glow: THREE.Material, x: number, z: number, yaw: number, heads: 1 | 2 = 1, high = 4.6) {
  const g = b.ground(x, z), s = Math.sin(yaw), c = Math.cos(yaw);
  b.mass(dark, x, z, g - 0.3, g + high, 0.14, 0.14, yaw);
  b.box(b.p.concretePale, x, z, g - 0.3, g + 0.14, 0.6, 0.6, yaw);
  for (const side of heads === 2 ? [1, -1] : [1]) {
    b.box(dark, x + s * 0.5 * side, z + c * 0.5 * side, g + high - 0.22, g + high, 0.42, 0.75, yaw);
    b.box(glow, x + s * 0.55 * side, z + c * 0.55 * side, g + high - 0.25, g + high - 0.21, 0.32, 0.5, yaw);
  }
}
