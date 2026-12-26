import type * as THREE from 'three';
import { clipConvex, type XZ } from '../../drape';
import type { PlanPoint } from '../facadeKit';
import { rect, type Build, type Ring } from '../health/kit';

/** A turned local grid: u runs along (cos yaw, -sin yaw) and v along (sin yaw, cos yaw). */
export class Frame {
  constructor(private readonly b: Build, readonly x: number, readonly z: number, readonly yaw: number) {}

  at(u: number, v: number): PlanPoint {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    return [this.x + u * c + v * s, this.z - u * s + v * c];
  }

  /** Local u and v of a world point. */
  local(x: number, z: number): [number, number] {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), dx = x - this.x, dz = z - this.z;
    return [dx * c - dz * s, dx * s + dz * c];
  }

  ring(u0: number, u1: number, v0: number, v1: number) {
    return rect(...this.at((u0 + u1) / 2, (v0 + v1) / 2) as [number, number], u1 - u0, v1 - v0, this.yaw);
  }

  box(material: THREE.Material, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, solid = false) {
    const [x, z] = this.at((u0 + u1) / 2, (v0 + v1) / 2);
    this.b.box(material, x, z, y0, y1, u1 - u0, v1 - v0, this.yaw);
    if (solid) this.b.collide(x, z, y0, y1, u1 - u0, v1 - v0, this.yaw);
  }

  /** The four walls of a rectangle: +v, +u, -v and -u. */
  walls(u0: number, u1: number, v0: number, v1: number) {
    const [a, b, c, d] = [this.at(u0, v1), this.at(u1, v1), this.at(u1, v0), this.at(u0, v0)];
    return [this.b.run(a, b), this.b.run(b, c), this.b.run(c, d), this.b.run(d, a)] as const;
  }

  ground(u: number, v: number) { return this.b.ground(...this.at(u, v) as [number, number]); }
}

/** Lays a flat finish such as paving, turf or a painted line over uneven ground. */
export function lay(b: Build, material: THREE.Material, ring: Ring, lift = 0.05, cell = 8, height = (x: number, z: number) => b.ground(x, z)) {
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
  for (let x = Math.floor(Math.min(...xs) / cell) * cell; x < Math.max(...xs); x += cell) {
    for (let z = Math.floor(Math.min(...zs) / cell) * cell; z < Math.max(...zs); z += cell) {
      let piece = ring.map(([a, c]): XZ => [a, c]);
      for (const [nx, nz, k] of [[-1, 0, x], [1, 0, -x - cell], [0, -1, z], [0, 1, -z - cell]]) if (piece.length > 2) piece = clipConvex(piece, { nx, nz, k });
      if (piece.length > 2) b.sheet(material, piece, 0.02, (px, pz) => height(px, pz) + lift);
    }
  }
}

export const circle = (x: number, z: number, r: number, n = 20): PlanPoint[] => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 2 * Math.PI) * r, z + Math.sin(i / n * 2 * Math.PI) * r]);

/** Flagpole-like post, optionally with a lamp head. */
export function post(b: Build, material: THREE.Material, x: number, z: number, h: number, r = 0.08) {
  const g = b.ground(x, z);
  b.cylinder(material, x, z, g - 0.3, g + h, r * 1.3, r, 8);
  b.collide(x, z, g, g + 2.5, r * 3, r * 3);
  return g + h;
}
