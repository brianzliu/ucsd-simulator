import * as THREE from 'three';
import type { ColliderBox } from '../../../types/world';
import { orientRing, type FacadeBatch, type FacadeContext, type FacadeEdge, type PlanPoint } from '../facadeKit';

/**
 * Authoring helper for Revelle. Everything here takes WORLD coordinates: x east, z south, and y in metres
 * relative to Geisel plaza, so roof and floor heights can be read straight off the 2014 QL2 lidar cloud.
 */
export type Side = 'n' | 's' | 'e' | 'w';
export type Rect = readonly [x0: number, x1: number, z0: number, z1: number];
type Mat = THREE.Material;

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_CYLINDER = new THREE.CylinderGeometry(1, 1, 1, 14);

export const rectRing = ([x0, x1, z0, z1]: Rect): PlanPoint[] => orientRing([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);

/** Shrinks a ring by `d` metres (mitred). Expects the outdoor orientation that `orientRing` produces. */
export function insetRing(ring: readonly PlanPoint[], d: number): PlanPoint[] {
  return ring.map((b, i) => {
    const a = ring[(i + ring.length - 1) % ring.length];
    const c = ring[(i + 1) % ring.length];
    const unit = (p: PlanPoint, q: PlanPoint): PlanPoint => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      return [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    };
    const [d1, d2] = [unit(a, b), unit(b, c)];
    const n1: PlanPoint = [-d1[1], d1[0]], n2: PlanPoint = [-d2[1], d2[0]];
    const k = d / Math.max(0.3, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [b[0] - (n1[0] + n2[0]) * k, b[1] - (n1[1] + n2[1]) * k];
  });
}

/** Splits 0..length into equal bays close to `pitch`. */
export function bays(length: number, pitch: number): Array<[u0: number, u1: number]> {
  const n = Math.max(1, Math.round(length / pitch));
  return Array.from({ length: n }, (_, i) => [length * i / n, length * (i + 1) / n]);
}

export interface PunchedStyle {
  wall: Mat;
  /** Bay width target, window width, sill height above the floor and window head below the next floor. */
  pitch: number;
  width: number;
  sill: number;
  head: number;
  /** How far the wall stands in front of the glass. */
  depth?: number;
  mullion?: Mat;
  /** Windows per bay side by side, separated by a mullion. */
  lights?: number;
}

export class Site {
  readonly colliders: ColliderBox[] = [];
  private readonly instances = new Map<THREE.BufferGeometry, Map<Mat, THREE.Matrix4[]>>();
  private readonly dummy = new THREE.Object3D();

  constructor(readonly batch: FacadeBatch, private readonly ox: number, private readonly oz: number,
    private readonly oy: number, private readonly id: string) {}

  static of(context: FacadeContext): Site {
    return new Site(context.batch, context.origin.x, context.origin.z, context.baseY, context.spec.id);
  }

  box(m: Mat, [x0, x1, z0, z1]: Rect, y0: number, y1: number) {
    this.batch.box(m, (x0 + x1) / 2 - this.ox, (y0 + y1) / 2 - this.oy, (z0 + z1) / 2 - this.oz, x1 - x0, y1 - y0, z1 - z0);
  }

  /** Box centred on (x, z) and turned by yaw. */
  turned(m: Mat, x: number, z: number, w: number, d: number, y0: number, y1: number, yaw: number) {
    this.batch.box(m, x - this.ox, (y0 + y1) / 2 - this.oy, z - this.oz, w, y1 - y0, d, yaw);
  }

  /** Wall run between two world points; the outdoor side is on the left of a→b seen from above. */
  edge(a: PlanPoint, b: PlanPoint): FacadeEdge {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dir: PlanPoint = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const normal: PlanPoint = [-dir[1], dir[0]];
    return { index: 0, a, b, length, dir, normal, yaw: Math.atan2(normal[0], normal[1]) };
  }

  edges(ring: readonly PlanPoint[]): FacadeEdge[] {
    return ring.map((a, i) => ({ ...this.edge(a, ring[(i + 1) % ring.length]), index: i }));
  }

  /** Axis-aligned wall. `at` is its fixed coordinate, lo..hi its run. */
  face(side: Side, at: number, lo: number, hi: number): FacadeEdge {
    if (side === 's') return this.edge([lo, at], [hi, at]);
    if (side === 'n') return this.edge([hi, at], [lo, at]);
    return side === 'e' ? this.edge([at, hi], [at, lo]) : this.edge([at, lo], [at, hi]);
  }

  faces([x0, x1, z0, z1]: Rect): Record<Side, FacadeEdge> {
    return { n: this.face('n', z0, x0, x1), s: this.face('s', z1, x0, x1), e: this.face('e', x1, z0, z1), w: this.face('w', x0, z0, z1) };
  }

  /** Box on a wall: u0..u1 along it, inner face `out` metres outside the line, projecting `depth`. */
  on(m: Mat, e: FacadeEdge, u0: number, u1: number, y0: number, y1: number, out: number, depth: number) {
    const u = (u0 + u1) / 2, n = out + depth / 2;
    this.turned(m, e.a[0] + e.dir[0] * u + e.normal[0] * n, e.a[1] + e.dir[1] * u + e.normal[1] * n, u1 - u0, depth, y0, y1, e.yaw);
  }

  prism(m: Mat | [cap: Mat, side: Mat], ring: readonly PlanPoint[], y0: number, y1: number,
    holes: readonly (readonly PlanPoint[])[] = []) {
    const plan = (r: readonly PlanPoint[]) => r.map(([x, z]): PlanPoint => [x - this.ox, z - this.oz]);
    return this.batch.prism(m, plan(ring), y0 - this.oy, y1 - this.oy, holes.map(plan));
  }

  private instance(geometry: THREE.BufferGeometry, m: Mat, matrix: THREE.Matrix4) {
    const byMaterial = this.instances.get(geometry) ?? new Map<Mat, THREE.Matrix4[]>();
    this.instances.set(geometry, byMaterial);
    byMaterial.set(m, [...byMaterial.get(m) ?? [], matrix]);
  }

  /** Vertical cylinder. */
  column(m: Mat, x: number, z: number, radius: number, y0: number, y1: number) {
    this.shape(UNIT_CYLINDER, m, x, (y0 + y1) / 2, z, [radius, y1 - y0, radius]);
  }

  /** Any shared geometry, instanced. */
  shape(geometry: THREE.BufferGeometry, m: Mat, x: number, y: number, z: number,
    scale: readonly [number, number, number] = [1, 1, 1], rotation: readonly [number, number, number] = [0, 0, 0]) {
    this.dummy.position.set(x - this.ox, y - this.oy, z - this.oz);
    this.dummy.rotation.set(rotation[0], rotation[1], rotation[2], 'YXZ');
    this.dummy.scale.set(...scale);
    this.dummy.updateMatrix();
    this.instance(geometry, m, this.dummy.matrix.clone());
  }

  /** Sloped bar between two points: `w` across, `h` thick. */
  beam(m: Mat, a: readonly [number, number, number], b: readonly [number, number, number], w: number, h: number) {
    const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const flat = Math.hypot(dx, dz);
    this.shape(UNIT_BOX, m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2,
      [w, h, Math.hypot(flat, dy)], [-Math.atan2(dy, flat), Math.atan2(dx, dz), 0]);
  }

  /** Handrail along points: posts, top rail and thin infill lines. */
  rail(m: Mat, points: ReadonlyArray<readonly [number, number, number]>, height = 1.07, bars = 4) {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]];
      const at = (p: readonly [number, number, number], y: number) => [p[0], p[1] + y, p[2]] as const;
      this.beam(m, at(a, height), at(b, height), 0.06, 0.06);
      for (let k = 0; k < bars; k++) this.beam(m, at(a, height * (k + 0.6) / bars * 0.9), at(b, height * (k + 0.6) / bars * 0.9), 0.02, 0.02);
      const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.8));
      for (let k = i === 1 ? 0 : 1; k <= n; k++) {
        const t = k / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t;
        this.turned(m, x, z, 0.05, 0.05, y, y + height, 0);
      }
    }
  }

  /** Solid wall in front of recessed glass: spandrels, piers and optional mullions. `levels` are floor lines. */
  punched(e: FacadeEdge, levels: readonly number[], s: PunchedStyle) {
    const depth = s.depth ?? 0.35;
    const run = bays(e.length, s.pitch);
    for (let i = 0; i < levels.length - 1; i++) {
      const [y0, y1] = [levels[i], levels[i + 1]];
      this.on(s.wall, e, 0, e.length, y0, y0 + s.sill, -depth, depth);
      this.on(s.wall, e, 0, e.length, y1 - s.head, y1, -depth, depth);
      const [w0, w1] = [y0 + s.sill, y1 - s.head];
      let from = 0;
      for (const [u0, u1] of run) {
        const left = (u0 + u1 - s.width) / 2;
        this.on(s.wall, e, from, left, w0, w1, -depth, depth);
        from = left + s.width;
        for (let k = 1; s.mullion && k < (s.lights ?? 1); k++) {
          const u = left + s.width * k / s.lights!;
          this.on(s.mullion, e, u - 0.04, u + 0.04, w0, w1, -depth, 0.09);
        }
      }
      this.on(s.wall, e, from, e.length, w0, w1, -depth, depth);
    }
  }

  /** Continuous glass strip dressing: opaque spandrel at the floor plus vertical mullions. */
  ribbon(e: FacadeEdge, y0: number, y1: number, spandrel: Mat, spandrelHeight: number, mullion: Mat, pitch: number, out = 0) {
    this.on(spandrel, e, 0, e.length, y0, y0 + spandrelHeight, out, 0.06);
    this.on(mullion, e, 0, e.length, y0 + spandrelHeight, y0 + spandrelHeight + 0.07, out, 0.1);
    for (const [u0] of bays(e.length, pitch)) this.on(mullion, e, u0, u0 + 0.06, y0, y1, out, 0.1);
    this.on(mullion, e, e.length - 0.06, e.length, y0, y1, out, 0.1);
  }

  /** Raised lettering on a wall, centred at `u`. */
  sign(text: string, e: FacadeEdge, u: number, y: number, height: number, color: string, out = 0.06, weight = '600') {
    const plane = letters(text, height, color, weight);
    if (!plane) return;
    plane.position.set(e.a[0] + e.dir[0] * u + e.normal[0] * out - this.ox, y - this.oy, e.a[1] + e.dir[1] * u + e.normal[1] * out - this.oz);
    plane.rotation.y = e.yaw;
    this.batch.add(plane);
  }

  solid([x0, x1, z0, z1]: Rect, y0: number, y1: number, walkableTop = false) {
    this.solidTurned((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y0, y1, 0, walkableTop);
  }

  solidTurned(cx: number, cz: number, w: number, d: number, y0: number, y1: number, rotY: number, walkableTop = false, rampSlopeZ?: number) {
    this.colliders.push({ id: `${this.id}_part_${this.colliders.length}`, cx, cy: (y0 + y1) / 2, cz, halfW: w / 2,
      halfH: (y1 - y0) / 2, halfD: d / 2, rotY, walkableTop, ...rampSlopeZ === undefined ? {} : { rampSlopeZ } });
  }

  /** Thin wall colliders along a ring that is not a rectangle. */
  solidRing(ring: readonly PlanPoint[], y0: number, y1: number) {
    for (const e of this.edges(ring)) {
      this.solidTurned((e.a[0] + e.b[0]) / 2 - e.normal[0] * 0.4, (e.a[1] + e.b[1]) / 2 - e.normal[1] * 0.4, e.length, 0.8, y0, y1, e.yaw);
    }
  }

  /** Walkable sloped deck from a to b (y is the walking surface). */
  ramp(a: readonly [number, number, number], b: readonly [number, number, number], width: number, thickness = 0.35) {
    const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
    const length = Math.hypot(dx, dz);
    const top = (a[1] + b[1]) / 2;
    this.solidTurned((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, width, length, top - thickness, top, Math.atan2(dx, dz), true, (b[1] - a[1]) / length);
  }

  /** Emits the instanced extras. Call once at the end. */
  finish(): ColliderBox[] {
    for (const [geometry, byMaterial] of this.instances) {
      for (const [material, matrices] of byMaterial) {
        const mesh = new THREE.InstancedMesh(geometry.clone(), material, matrices.length);
        matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
        this.batch.add(mesh);
      }
    }
    this.instances.clear();
    return this.colliders;
  }
}

/** Transparent lettering plane, `height` metres tall. Null outside a browser. */
export function letters(text: string, height: number, color: string, weight = '600'): THREE.Mesh | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) return null;
  const px = 96, font = `${weight} ${px}px Helvetica, Arial, sans-serif`;
  context.font = font;
  canvas.width = Math.ceil(context.measureText(text).width) + 12;
  canvas.height = Math.ceil(px * 1.2);
  context.font = font;
  context.fillStyle = color;
  context.textBaseline = 'middle';
  context.fillText(text, 6, canvas.height / 2);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const material = new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.35, roughness: 0.7 });
  return new THREE.Mesh(new THREE.PlaneGeometry(height * 1.2 * canvas.width / canvas.height, height * 1.2), material);
}
