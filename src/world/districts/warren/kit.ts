import * as THREE from 'three';
import type { ColliderBox } from '../../../types/world';
import { edgesOf, orientRing, type FacadeContext, type FacadeEdge, type FacadeResult, type PlanPoint } from '../facadeKit';

export type Vec3 = readonly [x: number, y: number, z: number];

export interface WindowWall {
  /** Wall run covered, bottom to top. */
  y0: number;
  y1: number;
  /** Glazed strips as [sill, head]. */
  rows: readonly (readonly [number, number])[];
  wall: THREE.Material;
  frame?: THREE.Material;
  /** Target bay width, pier width between bays, and lites per bay. */
  bay: number;
  pier: number;
  lites?: number;
  /** Opaque width at both ends. Defaults to the pier width. */
  end?: number;
  depth?: number;
  u0?: number;
  u1?: number;
}

/**
 * Authoring helper for Warren exteriors. Takes world metres (matching the campus survey and
 * orthophoto) and heights above the building datum. Bodies are glazed prisms on the surveyed
 * footprint; opaque walls, piers and slabs project from them, so windows read as recessed.
 */
export class Site {
  readonly colliders: ColliderBox[] = [];
  private readonly beams = new Map<THREE.Material, THREE.Matrix4[]>();
  constructor(readonly c: FacadeContext) {}

  get b() { return this.c.batch; }
  get m() { return this.c.materials; }

  at(x: number, z: number): PlanPoint { return [x - this.c.origin.x, z - this.c.origin.z]; }
  ring(world: readonly PlanPoint[]): PlanPoint[] { return orientRing(world.map(([x, z]) => this.at(x, z))); }
  /** Bottom of the walls: clear of the lowest ground around the ring. */
  foot(ring: readonly PlanPoint[]): number { return this.c.lowestGround(ring) - 0.8; }
  ground(x: number, z: number): number { return this.c.groundAt(...this.at(x, z)); }

  /** The wall whose midpoint is nearest a world point. */
  face(ring: readonly PlanPoint[], x: number, z: number): FacadeEdge {
    const [px, pz] = this.at(x, z);
    const away = (e: FacadeEdge) => Math.hypot((e.a[0] + e.b[0]) / 2 - px, (e.a[1] + e.b[1]) / 2 - pz);
    return edgesOf(ring).reduce((best, e) => away(e) < away(best) ? e : best);
  }

  /** World-placed box standing on y0. */
  box(mat: THREE.Material, x: number, z: number, y0: number, y1: number, w: number, d: number, yaw = 0) {
    const [px, pz] = this.at(x, z);
    this.b.box(mat, px, (y0 + y1) / 2, pz, w, y1 - y0, d, yaw);
  }

  /** Opaque wall on a run, closed at outside corners. */
  solid(mat: THREE.Material, e: FacadeEdge, y0: number, y1: number, u0 = 0, u1 = e.length, depth = 0.32, out = 0) {
    this.b.onEdge(mat, e, u0 <= 0 ? -depth - out : u0, u1 >= e.length ? e.length + depth + out : u1, y0, y1, out, depth);
  }

  windowWall(e: FacadeEdge, o: WindowWall) {
    const { u0 = 0, u1 = e.length, depth = 0.32, rows, wall, frame } = o;
    const end = o.end ?? o.pier;
    if (u1 - u0 < end * 2 + 0.8 || !rows.length) return this.solid(wall, e, o.y0, o.y1, u0, u1, depth);
    let y = o.y0;
    for (const [sill, head] of rows) {
      if (sill > y) this.solid(wall, e, y, sill, u0, u1, depth);
      y = head;
    }
    if (o.y1 > y) this.solid(wall, e, y, o.y1, u0, u1, depth);
    const [lo, hi] = [rows[0][0], rows[rows.length - 1][1]];
    this.solid(wall, e, lo, hi, u0, u0 + end, depth);
    this.solid(wall, e, lo, hi, u1 - end, u1, depth);
    const n = Math.max(1, Math.round((u1 - u0 - end * 2 + o.pier) / o.bay));
    const step = (u1 - u0 - end * 2 + o.pier) / n;
    for (let i = 0; i < n; i++) {
      const a = u0 + end + i * step;
      const b = a + step - o.pier;
      if (i) this.b.onEdge(wall, e, a - o.pier, a, lo, hi, 0, depth);
      if (!frame) continue;
      const lites = o.lites ?? 2;
      for (const [sill, head] of rows) {
        for (let k = 1; k < lites; k++) {
          const u = a + (b - a) * k / lites;
          this.b.onEdge(frame, e, u - 0.035, u + 0.035, sill, head, 0, 0.1);
        }
        this.b.onEdge(frame, e, a, b, head - 0.75, head - 0.69, 0, 0.09);
      }
    }
  }

  /** Curtain wall lines over a glazed body: slab edges at `floors`, mullions every `step` metres. */
  curtain(e: FacadeEdge, y0: number, y1: number, floors: readonly number[], step: number, slab: THREE.Material,
    mullion: THREE.Material, slabH = 0.5, proud = 0.12) {
    for (const y of floors) this.solid(slab, e, y - slabH / 2, y + slabH / 2, 0, e.length, proud);
    const n = Math.max(1, Math.round(e.length / step));
    for (let i = 0; i <= n; i++) {
      const u = e.length * i / n;
      this.b.onEdge(mullion, e, u - 0.04, u + 0.04, y0, y1, 0, proud + 0.05);
    }
  }

  /** Square bar between two world points (heights above datum). */
  bar(mat: THREE.Material, from: Vec3, to: Vec3, w: number, h = w) {
    const o = new THREE.Object3D();
    const p = (v: Vec3) => { const [x, z] = this.at(v[0], v[2]); return new THREE.Vector3(x, v[1], z); };
    const [a, b] = [p(from), p(to)];
    o.position.copy(a).lerp(b, 0.5);
    o.lookAt(b);
    o.scale.set(w, h, a.distanceTo(b));
    o.updateMatrix();
    const list = this.beams.get(mat) ?? [];
    this.beams.set(mat, list);
    list.push(o.matrix.clone());
  }

  /** Extruded ring whose roof follows a height per vertex, for sloping roofs. */
  wedge(cap: THREE.Material, side: THREE.Material, world: readonly PlanPoint[], y0: number,
    top: (x: number, z: number) => number) {
    const ring = this.ring(world);
    const tops = ring.map(([x, z]) => top(x + this.c.origin.x, z + this.c.origin.z));
    const pos: number[] = [];
    for (const tri of THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, -z)), [])) {
      const [a, b, c] = tri.map((i) => ring[i]);
      const up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0;
      for (const i of up ? tri : [tri[0], tri[2], tri[1]]) pos.push(ring[i][0], tops[i], ring[i][1]);
    }
    const capCount = pos.length / 3;
    ring.forEach((a, i) => {
      const j = (i + 1) % ring.length;
      const b = ring[j];
      pos.push(a[0], y0, a[1], b[0], y0, b[1], b[0], tops[j], b[1], a[0], y0, a[1], b[0], tops[j], b[1], a[0], tops[i], a[1]);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    g.computeVertexNormals();
    g.addGroup(0, capCount, 0);
    g.addGroup(capCount, pos.length / 3 - capCount, 1);
    return this.b.add(new THREE.Mesh(g, [cap, side]));
  }

  /** Lettering on a wall run, centred at u. */
  sign(text: string, e: FacadeEdge, u: number, y: number, height: number, color = '#2c2b29', out = 0.36,
    font = '600 100px Georgia, serif') {
    const mesh = lettering(text, height, color, font);
    if (!mesh) return;
    mesh.position.set(e.a[0] + e.dir[0] * u + e.normal[0] * out, y, e.a[1] + e.dir[1] * u + e.normal[1] * out);
    mesh.rotation.y = e.yaw;
    this.b.add(mesh);
  }

  /** Thin colliders just inside every wall of a ring. */
  walls(ring: readonly PlanPoint[], y0: number, y1: number) {
    for (const e of edgesOf(ring)) this.wall(e, y0, y1);
  }

  wall(e: FacadeEdge, y0: number, y1: number, u0 = 0, u1 = e.length) {
    const t = 0.45;
    const u = (u0 + u1) / 2;
    this.collide(e.a[0] + e.dir[0] * u - e.normal[0] * t, e.a[1] + e.dir[1] * u - e.normal[1] * t,
      y0, y1, u1 - u0, t * 2, e.yaw);
  }

  /** Collider in plan coordinates. */
  collide(px: number, pz: number, y0: number, y1: number, w: number, d: number, yaw = 0, walkableTop = false) {
    const { origin, baseY, spec } = this.c;
    this.colliders.push({
      id: `${spec.id}_wall_${this.colliders.length}`, cx: origin.x + px, cz: origin.z + pz,
      cy: baseY + (y0 + y1) / 2, halfW: w / 2, halfH: (y1 - y0) / 2, halfD: d / 2, rotY: yaw, walkableTop, tag: spec.id,
    });
  }

  done(): FacadeResult {
    const box = new THREE.BoxGeometry(1, 1, 1);
    for (const [mat, list] of this.beams) {
      const mesh = new THREE.InstancedMesh(box, mat, list.length);
      list.forEach((m, i) => mesh.setMatrixAt(i, m));
      this.b.add(mesh);
    }
    return { colliders: this.colliders };
  }
}

/** Transparent text plane, `height` metres tall and as wide as the words need. */
export function lettering(text: string, height: number, color: string, font = '600 100px Georgia, serif', outline = 0) {
  if (typeof document === 'undefined') return undefined;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;
  ctx.font = font;
  canvas.width = Math.ceil(ctx.measureText(text).width) + 16;
  canvas.height = 128;
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (outline) {
    ctx.strokeStyle = color;
    ctx.lineWidth = outline;
    ctx.strokeText(text, canvas.width / 2, 66);
  } else ctx.fillText(text, canvas.width / 2, 66);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(height * canvas.width / 128, height),
    new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.35, roughness: 0.8 }));
}
