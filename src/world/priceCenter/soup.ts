import * as THREE from 'three';
import type { FacadeEdge, PlanPoint } from '../districts/facadeKit';
import type { CentralSite, Vec3 } from '../districts/central/kit';

type Mat = THREE.Material;

/** Flat faces in world metres, merged into one mesh per material: sloped roofs, splayed reveals and skewed steps. */
export class Soup {
  private readonly faces = new Map<Mat, number[]>();

  constructor(private readonly origin: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 }) {}

  /** Convex polygon that faces `out`, whichever way round its corners are given. */
  face(m: Mat, corners: readonly Vec3[], out: Vec3) {
    const [a, b, c] = corners;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const facing = (u[1] * v[2] - u[2] * v[1]) * out[0] + (u[2] * v[0] - u[0] * v[2]) * out[1] + (u[0] * v[1] - u[1] * v[0]) * out[2];
    const pts = facing < 0 ? [...corners].reverse() : corners;
    const list = this.faces.get(m) ?? [];
    this.faces.set(m, list);
    for (let i = 1; i < pts.length - 1; i++) {
      for (const p of [pts[0], pts[i], pts[i + 1]]) list.push(p[0] - this.origin.x, p[1] - this.origin.y, p[2] - this.origin.z);
    }
  }

  /** Horizontal or sloped cap over any plan ring. */
  cap(m: Mat, ring: readonly PlanPoint[], heights: readonly number[], up = true) {
    const flat = ring.map(([x, z]) => new THREE.Vector2(x, z));
    for (const tri of THREE.ShapeUtils.triangulateShape(flat, [])) {
      this.face(m, tri.map((i): Vec3 => [ring[i][0], heights[i], ring[i][1]]), [0, up ? 1 : -1, 0]);
    }
  }

  /** Walls from y0 to a top that may slope from corner to corner, with a roof. `skip` leaves out wall runs. */
  mass(wall: Mat, roof: Mat, edges: readonly FacadeEdge[], tops: readonly number[], y0: number, skip: readonly number[] = [], soffit?: Mat) {
    const ring = edges.map(({ a }) => a);
    edges.forEach((e, i) => {
      if (skip.includes(i)) return;
      const j = (i + 1) % edges.length;
      this.face(wall, [[...lift(e.a, y0)], [...lift(e.b, y0)], [...lift(e.b, tops[j])], [...lift(e.a, tops[i])]], [e.normal[0], 0, e.normal[1]]);
    });
    this.cap(roof, ring, tops);
    if (soffit) this.cap(soffit, ring, ring.map(() => y0), false);
  }

  /**
   * Box end framed by its own walls, floor and roof, splaying back to a glass plane `depth` metres inside.
   * Returns the wall line of that plane with its width and height range.
   */
  frame(s: CentralSite, wall: Mat, e: FacadeEdge, y0: number, topA: number, topB: number,
    o: { rim: number; splay: number; depth: number }): { e: FacadeEdge; y0: number; y1: number } {
    const at = (u: number, y: number, inward: number): Vec3 => [
      e.a[0] + e.dir[0] * u - e.normal[0] * inward, y, e.a[1] + e.dir[1] * u - e.normal[1] * inward];
    const loop = (inset: number, inward: number) => [
      at(inset, y0 + inset, inward), at(e.length - inset, y0 + inset, inward), at(e.length - inset, topB - inset, inward), at(inset, topA - inset, inward)];
    const [outer, rim, back] = [loop(0, 0), loop(o.rim, 0), loop(o.rim + o.splay, o.depth)];
    const mid = at(e.length / 2, (y0 + topA) / 2, o.depth / 2), n: Vec3 = [e.normal[0], 0, e.normal[1]];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.face(wall, [outer[i], outer[j], rim[j], rim[i]], n);
      const c = [0, 1, 2].map((k) => mid[k] - (rim[i][k] + rim[j][k]) / 2) as [number, number, number];
      this.face(wall, [rim[i], rim[j], back[j], back[i]], c);
    }
    const inset = o.rim + o.splay;
    return { e: s.edge([back[0][0], back[0][2]], [back[1][0], back[1][2]]), y0: y0 + inset, y1: Math.min(topA, topB) - inset };
  }

  meshes(): THREE.Mesh[] {
    return [...this.faces].map(([material, positions]) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(positions.length / 3 * 2), 2));
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    });
  }
}

const lift = ([x, z]: PlanPoint, y: number): Vec3 => [x, y, z];
