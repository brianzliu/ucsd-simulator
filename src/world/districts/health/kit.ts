import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BuildingSpec, ColliderBox } from '../../../types/world';
import { sampleElevation } from '../../terrain';
import { edgesOf, FacadeBatch, orientRing, type DistrictMaterials, type FacadeContext, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { lettering } from '../warren/kit';
import { healthPalette, type HealthPalette } from './palette';

/*
 * Health sciences exteriors are authored in absolute world metres: x east, z south, y above the
 * Geisel datum. Roof levels are 2014 USGS LiDAR returns, so they can be typed in directly.
 */

export type Vec3 = readonly [x: number, y: number, z: number];
export type Ring = readonly PlanPoint[];

export interface Openings {
  /** Glazed strips as [sill, head]. */
  rows: ReadonlyArray<readonly [number, number]>;
  bay: number;
  /** Opaque width between windows. */
  pier: number;
  u0?: number;
  u1?: number;
  /** Opaque width at both ends. */
  end?: number;
  depth?: number;
  frame?: THREE.Material;
  /** Vertical lites per bay. */
  lites?: number;
  /** Cuts the window heads to a blunt arch. */
  arch?: boolean;
}

const UNIT = new THREE.BoxGeometry(1, 1, 1);

/** Moves a ring outwards by `d` metres (negative = inwards), mitring the corners. */
export function offsetRing(ring: Ring, d: number): PlanPoint[] {
  const oriented = orientRing(ring);
  const edges = edgesOf(oriented);
  return edges.map((e, i) => {
    const p = edges[(i + edges.length - 1) % edges.length];
    const k = 1 + p.normal[0] * e.normal[0] + p.normal[1] * e.normal[1];
    const s = d / Math.max(0.5, k);
    return [e.a[0] + (p.normal[0] + e.normal[0]) * s, e.a[1] + (p.normal[1] + e.normal[1]) * s];
  });
}

/** Rounds every corner of a ring with the given radius. */
export function roundRing(ring: Ring, radius: number | readonly number[], steps = 6): PlanPoint[] {
  return ring.flatMap((b, i) => {
    const a = ring[(i + ring.length - 1) % ring.length], c = ring[(i + 1) % ring.length];
    const la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const wanted = typeof radius === 'number' ? radius : radius[i];
    const r = Math.min(wanted, la * 0.48, lc * 0.48);
    if (r < 0.05) return [b];
    const p = [b[0] + (a[0] - b[0]) * r / la, b[1] + (a[1] - b[1]) * r / la];
    const q = [b[0] + (c[0] - b[0]) * r / lc, b[1] + (c[1] - b[1]) * r / lc];
    return Array.from({ length: steps + 1 }, (_, k): PlanPoint => {
      const t = k / steps, u = 1 - t;
      return [u * u * p[0] + 2 * u * t * b[0] + t * t * q[0], u * u * p[1] + 2 * u * t * b[1] + t * t * q[1]];
    });
  });
}

/** Rectangle from its centre, size and turn. */
export function rect(x: number, z: number, w: number, d: number, yaw = 0): PlanPoint[] {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => {
    const [a, b] = [i * w / 2, j * d / 2];
    return [x + a * c + b * s, z - a * s + b * c];
  });
}

export const box = (x0: number, x1: number, z0: number, z1: number): PlanPoint[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/** Surveyed footprint in world metres. */
export const footprint = ({ rings, origin }: Pick<FacadeContext, 'rings' | 'origin'>): PlanPoint[] => rings[0].map(([x, z]) => [x + origin.x, z + origin.z]);

/** Collects one building or site. Boxes and solids each become one mesh per material. */
export class Build {
  readonly colliders: ColliderBox[] = [];
  readonly p: HealthPalette;
  private readonly boxes = new Map<THREE.Material, THREE.Matrix4[]>();
  private readonly solids = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private readonly shrubs: THREE.Matrix4[] = [];
  private readonly dummy = new THREE.Object3D();

  constructor(private readonly c: Pick<FacadeContext, 'origin' | 'baseY' | 'batch' | 'materials'> & { spec: { id: string } }) {
    this.p = healthPalette(c.materials);
  }

  /** A builder for outdoor objects that belong to no building. */
  static site(id: string, materials: DistrictMaterials) {
    const batch = new FacadeBatch();
    return { b: new Build({ spec: { id } as BuildingSpec, origin: { x: 0, z: 0 }, baseY: 0, batch, materials }), batch };
  }

  get m() { return this.c.materials; }
  ground(x: number, z: number) { return sampleElevation(x, z); }

  /** Lowest ground around a ring, less a margin, so walls never float. */
  foot(ring: Ring, margin = 0.8) {
    let low = Infinity;
    for (const { a, b, length } of edgesOf(orientRing(ring))) {
      const n = Math.max(1, Math.ceil(length / 3));
      for (let i = 0; i < n; i++) low = Math.min(low, this.ground(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n));
    }
    return low - margin;
  }

  edges(ring: Ring) { return edgesOf(orientRing(ring)); }

  /** Walls of a courtyard, facing into it. */
  court(ring: Ring) { return edgesOf(orientRing(ring).reverse()); }

  /** The wall of a ring whose midpoint is nearest a point. */
  face(ring: Ring, x: number, z: number): FacadeEdge {
    const away = (e: FacadeEdge) => Math.hypot((e.a[0] + e.b[0]) / 2 - x, (e.a[1] + e.b[1]) / 2 - z);
    return this.edges(ring).reduce((best, e) => away(e) < away(best) ? e : best);
  }

  /** A free wall run: walking from a to b, outdoors is on the right (heading east it faces south). */
  run(a: PlanPoint, b: PlanPoint): FacadeEdge { return edgesOf([a, b])[0]; }

  private push(material: THREE.Material) {
    this.dummy.updateMatrix();
    const list = this.boxes.get(material) ?? [];
    if (!list.length) this.boxes.set(material, list);
    list.push(this.dummy.matrix.clone());
  }

  /** Box standing from y0 to y1. */
  box(material: THREE.Material, x: number, z: number, y0: number, y1: number, w: number, d: number, yaw = 0) {
    if (w <= 0 || d <= 0 || y1 <= y0) return;
    this.dummy.position.set(x - this.c.origin.x, (y0 + y1) / 2 - this.c.baseY, z - this.c.origin.z);
    this.dummy.rotation.set(0, yaw, 0);
    this.dummy.scale.set(w, y1 - y0, d);
    this.push(material);
  }

  /** Straight bar between two points. */
  bar(material: THREE.Material, from: Vec3, to: Vec3, w: number, h = w) {
    const [a, b] = [from, to].map(([x, y, z]) => new THREE.Vector3(x - this.c.origin.x, y - this.c.baseY, z - this.c.origin.z));
    this.dummy.position.copy(a).lerp(b, 0.5);
    this.dummy.lookAt(b);
    this.dummy.scale.set(w, h, a.distanceTo(b));
    this.push(material);
  }

  /** Box on a wall: u0..u1 along it, y0..y1 high, its inner face `out` metres outside the wall line. */
  on(material: THREE.Material, e: FacadeEdge, u0: number, u1: number, y0: number, y1: number, out: number, depth: number) {
    const u = (u0 + u1) / 2, n = out + depth / 2;
    this.box(material, e.a[0] + e.dir[0] * u + e.normal[0] * n, e.a[1] + e.dir[1] * u + e.normal[1] * n, y0, y1, u1 - u0, depth, e.yaw);
  }

  /** Point on a wall. */
  at(e: FacadeEdge, u: number, out = 0): PlanPoint {
    return [e.a[0] + e.dir[0] * u + e.normal[0] * out, e.a[1] + e.dir[1] * u + e.normal[1] * out];
  }

  /** Opaque cladding on a run, closed at outside corners. */
  clad(material: THREE.Material, e: FacadeEdge, y0: number, y1: number, u0 = 0, u1 = e.length, depth = 0.3, out = 0) {
    this.on(material, e, u0 <= 0.01 ? -depth - out : u0, u1 >= e.length - 0.01 ? e.length + depth + out : u1, y0, y1, out, depth);
  }

  /** Cladding with recessed windows over a glazed body. */
  openings(material: THREE.Material, e: FacadeEdge, y0: number, y1: number, o: Openings) {
    const { u0 = 0, u1 = e.length, depth = 0.3, rows, frame, lites = 1 } = o;
    const end = o.end ?? o.pier;
    if (!rows.length || u1 - u0 < end * 2 + 0.7) return this.clad(material, e, y0, y1, u0, u1, depth);
    let y = y0;
    for (const [sill, head] of rows) {
      if (sill > y) this.clad(material, e, y, sill, u0, u1, depth);
      y = head;
    }
    if (y1 > y) this.clad(material, e, y, y1, u0, u1, depth);
    const [lo, hi] = [rows[0][0], rows[rows.length - 1][1]];
    this.clad(material, e, lo, hi, u0, u0 + end, depth);
    this.clad(material, e, lo, hi, u1 - end, u1, depth);
    const n = Math.max(1, Math.round((u1 - u0 - end * 2 + o.pier) / o.bay));
    const step = (u1 - u0 - end * 2 + o.pier) / n;
    for (let i = 0; i < n; i++) {
      const a = u0 + end + i * step, b = a + step - o.pier;
      if (i && o.pier > 0) this.on(material, e, a - o.pier, a, lo, hi, 0, depth);
      if (o.arch) for (const [, head] of rows) for (const side of [0, 1]) {
        const c = Math.min(0.26, (b - a) * 0.3), wall = side ? b : a, inner = side ? b - c : a + c;
        const [p, q] = [this.at(e, wall, depth / 2), this.at(e, inner, depth / 2)];
        this.bar(material, [p[0], head - c, p[1]], [q[0], head + 0.03, q[1]], depth, c * 0.9);
      }
      if (frame) for (const [sill, head] of rows) for (let k = 1; k < lites; k++) {
        const u = a + (b - a) * k / lites;
        this.on(frame, e, u - 0.03, u + 0.03, sill, head, 0, 0.09);
      }
    }
  }

  /** Repeated uprights: mullions, fins or posts. */
  uprights(material: THREE.Material, e: FacadeEdge, y0: number, y1: number, step: number, w: number, depth: number, out = 0, u0 = 0, u1 = e.length) {
    const n = Math.max(1, Math.round((u1 - u0) / step));
    for (let i = 0; i <= n; i++) {
      const u = THREE.MathUtils.clamp(u0 + (u1 - u0) * i / n, u0 + w / 2, u1 - w / 2);
      this.on(material, e, u - w / 2, u + w / 2, y0, y1, out, depth);
    }
  }

  /** Repeated horizontals: louvres, spandrels or rails. */
  courses(material: THREE.Material, e: FacadeEdge, y0: number, y1: number, step: number, h: number, depth: number, out = 0, u0 = 0, u1 = e.length) {
    const n = Math.max(1, Math.round((y1 - y0) / step));
    for (let i = 0; i < n; i++) {
      const y = y0 + (y1 - y0) * i / n;
      this.on(material, e, u0, u1, y, y + h, out, depth);
    }
  }

  private solid(material: THREE.Material, geometry: THREE.BufferGeometry) {
    const list = this.solids.get(material) ?? [];
    if (!list.length) this.solids.set(material, list);
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    flat.clearGroups();
    list.push(flat.translate(-this.c.origin.x, -this.c.baseY, -this.c.origin.z));
  }

  /** Any geometry in world metres, merged with the other solids of its material. */
  geometry(material: THREE.Material, geometry: THREE.BufferGeometry) { this.solid(material, geometry); }

  /** A bush of the given half width and height. The world swaps it for a real plant (`vegetation/authoredPlants.ts`). */
  shrub(x: number, z: number, halfWidth: number, height: number, y = this.ground(x, z)) {
    this.dummy.position.set(x - this.c.origin.x, y + height * 0.47 - this.c.baseY, z - this.c.origin.z);
    this.dummy.rotation.set(0, x * 7 + z, 0);
    this.dummy.scale.set(halfWidth, height / 2, halfWidth);
    this.dummy.updateMatrix();
    this.shrubs.push(this.dummy.matrix.clone());
  }

  /** Steps climbing from `from` to `to`, `width` wide, each one walkable, with solid sides. */
  stair(material: THREE.Material, from: Vec3, to: Vec3, width: number, floating = false) {
    const [dx, dy, dz] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]], run = Math.hypot(dx, dz);
    const n = Math.max(1, Math.round(dy / 0.175)), yaw = Math.atan2(dx, dz);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, top = from[1] + dy * (i + 1) / n, low = floating ? top - 0.32 : from[1] - 0.4;
      this.box(material, from[0] + dx * t, from[2] + dz * t, low, top, width, run / n + 0.02, yaw);
      this.collide(from[0] + dx * t, from[2] + dz * t, low, top, width, run / n + 0.02, yaw, true);
    }
  }

  /** Metal guard with pickets between two points at floor level. */
  guard(material: THREE.Material, from: Vec3, to: Vec3, { step = 0.16, height = 1.07, solid = true } = {}) {
    const n = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[2] - from[2]) / step));
    const at = (t: number, y: number): Vec3 => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + y, from[2] + (to[2] - from[2]) * t];
    for (const y of [0.1, height]) this.bar(material, at(0, y), at(1, y), 0.05);
    for (let i = 0; i <= n; i++) { const [x, y, z] = at(i / n, 0); this.box(material, x, z, y + 0.1, y + height, 0.025, 0.025); }
    if (solid) this.fence(from, to, height);
  }

  /** Collider along a guard, stepped if it climbs. */
  fence(from: Vec3, to: Vec3, height = 1.1) {
    const parts = Math.max(1, Math.ceil(Math.abs(to[1] - from[1]) / 0.6)), run = Math.hypot(to[0] - from[0], to[2] - from[2]);
    for (let i = 0; i < parts; i++) {
      const t = (i + 0.5) / parts, y = from[1] + (to[1] - from[1]) * t;
      this.collide(from[0] + (to[0] - from[0]) * t, from[2] + (to[2] - from[2]) * t, y - 0.1, y + height, run / parts, 0.12, -Math.atan2(to[2] - from[2], to[0] - from[0]));
    }
  }

  /** Vertical prism over a plan ring. */
  prism(cap: THREE.Material, side: THREE.Material, ring: Ring, y0: number, y1: number, holes: readonly Ring[] = []) {
    const shape = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)));
    for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([x, z]) => new THREE.Vector2(x, -z))));
    const whole = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: 1 });
    whole.rotateX(-Math.PI / 2).translate(0, y0, 0);
    if (cap === side) return this.solid(cap, whole);
    for (const { start, count, materialIndex } of whole.groups) {
      const part = new THREE.BufferGeometry();
      for (const name of ['position', 'normal', 'uv']) {
        const source = whole.getAttribute(name), size = source.itemSize;
        part.setAttribute(name, new THREE.BufferAttribute((source.array as Float32Array).slice(start * size, (start + count) * size), size));
      }
      this.solid(materialIndex ? side : cap, part);
    }
  }

  /** Thin roof or soffit sheet whose height varies over the plan. */
  sheet(material: THREE.Material, ring: Ring, thickness: number, top: (x: number, z: number) => number) {
    const plan = orientRing(ring), pos: number[] = [];
    const put = (i: number, drop: number) => pos.push(plan[i][0], top(...plan[i] as [number, number]) - drop, plan[i][1]);
    for (const tri of THREE.ShapeUtils.triangulateShape(plan.map(([x, z]) => new THREE.Vector2(x, -z)), [])) {
      const [a, b, c] = tri.map((i) => plan[i]);
      const up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0;
      const order = up ? tri : [tri[0], tri[2], tri[1]];
      for (const i of order) put(i, 0);
      for (const i of [...order].reverse()) put(i, thickness);
    }
    plan.forEach((_, i) => {
      const j = (i + 1) % plan.length;
      put(i, thickness); put(j, thickness); put(j, 0); put(i, thickness); put(j, 0); put(i, 0);
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    geometry.computeVertexNormals();
    this.solid(material, geometry);
  }

  /** Gridded roof sheet over a rectangle, for shells too curved for `sheet`. */
  shell(top: THREE.Material, soffit: THREE.Material, [x0, x1, z0, z1]: readonly [number, number, number, number], n: number,
    thickness: number, height: (x: number, z: number) => number) {
    const layer = (drop: number, flip: boolean) => {
      const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, n, n).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)) - drop);
      if (flip) { const index = g.index!; for (let i = 0; i < index.count; i += 3) { const a = index.getX(i); index.setX(i, index.getX(i + 1)); index.setX(i + 1, a); } }
      g.computeVertexNormals();
      return g;
    };
    this.solid(top, layer(0, false));
    this.solid(soffit, layer(thickness, true));
    for (const e of this.edges(box(x0, x1, z0, z1))) {
      this.wall(top, { ...e }, (u) => height(...this.at(e, u)) - thickness, (u) => height(...this.at(e, u)), 0, 0, n);
    }
  }

  /** Wall whose foot and head vary along the run, such as an arch or glazing under a folded roof. */
  wall(material: THREE.Material, e: FacadeEdge, foot: (u: number) => number, head: (u: number) => number, out = 0, depth = 0.2, n = 12, u0 = 0, u1 = e.length) {
    const pos: number[] = [];
    const quad = (...points: Vec3[]) => { for (const i of [0, 1, 2, 0, 2, 3]) pos.push(...points[i]); };
    const v = (u: number, y: number, o: number): Vec3 => { const [x, z] = this.at(e, u, o); return [x, y, z]; };
    const f = out + depth;
    for (let i = 0; i < n; i++) {
      const a = u0 + (u1 - u0) * i / n, b = u0 + (u1 - u0) * (i + 1) / n;
      quad(v(a, foot(a), f), v(b, foot(b), f), v(b, head(b), f), v(a, head(a), f));
      if (!depth) continue;
      quad(v(b, foot(b), out), v(a, foot(a), out), v(a, head(a), out), v(b, head(b), out));
      quad(v(a, head(a), f), v(b, head(b), f), v(b, head(b), out), v(a, head(a), out));
      quad(v(a, foot(a), out), v(b, foot(b), out), v(b, foot(b), f), v(a, foot(a), f));
    }
    if (depth) {
      quad(v(u0, foot(u0), out), v(u0, foot(u0), f), v(u0, head(u0), f), v(u0, head(u0), out));
      quad(v(u1, foot(u1), f), v(u1, foot(u1), out), v(u1, head(u1), out), v(u1, head(u1), f));
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    geometry.computeVertexNormals();
    this.solid(material, geometry);
  }

  /** Sloping band between two rings of equal length: hipped eaves, copings and skirt roofs. */
  skirt(material: THREE.Material, outer: Ring, inner: Ring, yOuter: number, yInner: number) {
    const pos: number[] = [];
    outer.forEach((a, i) => {
      const j = (i + 1) % outer.length, b = outer[j], c = inner[j], d = inner[i];
      for (const [[x, z], y] of [[a, yOuter], [b, yOuter], [c, yInner], [a, yOuter], [c, yInner], [d, yInner]] as const) pos.push(x, y, z);
      for (const [[x, z], y] of [[b, yOuter], [a, yOuter], [c, yInner], [c, yInner], [a, yOuter], [d, yInner]] as const) pos.push(x, y - 0.12, z);
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    geometry.computeVertexNormals();
    this.solid(material, geometry);
  }

  /** Vertical cylinder or cone frustum. */
  cylinder(material: THREE.Material, x: number, z: number, y0: number, y1: number, r: number, rTop = r, sides = 14) {
    this.solid(material, new THREE.CylinderGeometry(rTop, r, y1 - y0, sides).translate(x, (y0 + y1) / 2, z));
  }

  /** Lettering on a wall run, centred at u. */
  sign(text: string, e: FacadeEdge, u: number, y: number, height: number, color = '#3a3b3c', out = 0.36, font = '500 96px Arial, sans-serif') {
    const [x, z] = this.at(e, u, out);
    this.label(text, x, y, z, e.yaw, height, color, font);
  }

  label(text: string, x: number, y: number, z: number, yaw: number, height: number, color = '#3a3b3c', font = '500 96px Arial, sans-serif') {
    const mesh = lettering(text, height, color, font);
    if (!mesh) return;
    mesh.position.set(x - this.c.origin.x, y - this.c.baseY, z - this.c.origin.z);
    mesh.rotation.y = yaw;
    this.c.batch.add(mesh);
  }

  /** Any object, positioned in world metres. */
  place(object: THREE.Object3D, x: number, y: number, z: number) {
    object.position.set(x - this.c.origin.x, y - this.c.baseY, z - this.c.origin.z);
    this.c.batch.add(object);
  }

  collide(x: number, z: number, y0: number, y1: number, w: number, d: number, yaw = 0, walkableTop = false) {
    this.colliders.push({
      id: `${this.c.spec.id}_h${this.colliders.length}`, cx: x, cz: z, cy: (y0 + y1) / 2,
      halfW: w / 2, halfH: (y1 - y0) / 2, halfD: d / 2, rotY: yaw, walkableTop, tag: this.c.spec.id,
    });
  }

  /** Stops the player at a wall run. */
  block(e: FacadeEdge, y0: number, y1: number, u0 = 0, u1 = e.length) {
    const [x, z] = this.at(e, (u0 + u1) / 2, -0.4);
    this.collide(x, z, y0, y1, u1 - u0, 0.8, e.yaw);
  }

  blockRing(ring: Ring, y0: number, y1: number) { for (const e of this.edges(ring)) this.block(e, y0, y1); }

  /** Box that also stops the player. */
  mass(material: THREE.Material, x: number, z: number, y0: number, y1: number, w: number, d: number, yaw = 0, walkable = false) {
    this.box(material, x, z, y0, y1, w, d, yaw);
    this.collide(x, z, y0, y1, w, d, yaw, walkable);
  }

  /** Body of a building: a glazed or solid prism with its parapet and wall colliders. */
  body(side: THREE.Material, ring: Ring, top: number, { foot = this.foot(ring), roof = this.p.roof as THREE.Material, holes = [] as readonly Ring[] } = {}) {
    this.prism(roof, side, ring, foot, top, holes);
    this.blockRing(ring, foot, top);
    for (const hole of holes) for (const e of this.court(hole)) this.block(e, foot, top);
    return foot;
  }

  /** Glazed entrance: dark doors in a frame, with a transom. */
  doors(e: FacadeEdge, u: number, y: number, w: number, h = 2.6, out = 0.05) {
    const { frame, dark } = this.p;
    this.on(dark, e, u - w / 2, u + w / 2, y, y + h, out, 0.08);
    this.on(frame, e, u - w / 2 - 0.1, u + w / 2 + 0.1, y + h, y + h + 0.14, out, 0.16);
    const n = Math.max(2, Math.round(w / 1.05));
    for (let i = 0; i <= n; i++) this.on(frame, e, u - w / 2 + w * i / n - 0.05, u - w / 2 + w * i / n + 0.05, y, y + h, out, 0.14);
    this.on(frame, e, u - w / 2, u + w / 2, y + 1, y + 1.06, out + 0.08, 0.08);
  }

  /** Roof plant: a screen with units standing inside. */
  plant(material: THREE.Material, ring: Ring, y: number, h: number, units = this.p.unit as THREE.Material) {
    for (const e of this.edges(ring)) this.on(material, e, 0, e.length, y, y + h, -0.15, 0.15);
    const [long, side] = [...this.edges(ring)].sort((a, b) => b.length - a.length);
    const n = Math.max(1, Math.floor(long.length / 6)), depth = Math.abs(side.length);
    const width = ring.length === 4 ? this.edges(ring).reduce((m, e) => Math.min(m, e.length), depth) : 5;
    for (let i = 0; i < n; i++) {
      const [x, z] = this.at(long, long.length * (i + 0.5) / n, -width / 2);
      this.box(units, x, z, y, y + h * (0.7 + 0.35 * ((i * 7) % 3) / 2), long.length / n * 0.68, width * 0.5, long.yaw);
    }
  }

  /** Flat photovoltaic array laid out on a roof. */
  solar(x: number, z: number, y: number, w: number, d: number, yaw = 0) {
    this.box(this.p.rail, x, z, y + 0.1, y + 0.2, w, d, yaw);
    const n = Math.max(1, Math.round(d / 2.1));
    for (let i = 0; i < n; i++) {
      const o = -d / 2 + d * (i + 0.5) / n;
      this.box(this.p.solar, x + Math.sin(yaw) * o, z + Math.cos(yaw) * o, y + 0.2, y + 0.3, w, d / n - 0.12, yaw);
    }
  }

  done() {
    for (const [material, matrices] of this.boxes) {
      const mesh = new THREE.InstancedMesh(UNIT, material, matrices.length);
      matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.instanceMatrix.needsUpdate = true;
      this.c.batch.add(mesh);
    }
    for (const [material, list] of this.solids) {
      const merged = mergeGeometries(list);
      if (merged) this.c.batch.add(new THREE.Mesh(merged, material));
    }
    if (this.shrubs.length) {
      const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), this.p.hedge, this.shrubs.length);
      this.shrubs.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.instanceMatrix.needsUpdate = true;
      this.c.batch.add(mesh);
    }
    return { colliders: this.colliders };
  }
}
