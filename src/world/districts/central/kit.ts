import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeSurfaceProcedural } from '../../../engine/proceduralSurface';
import { sampleElevation } from '../../terrain';
import { FacadeBatch, orientRing, type DistrictMaterials, type FacadeContext, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { palette, surface } from '../revelle/palette';
import { letters, Site, type Rect } from '../revelle/site';

export { surface };
export type { Rect };
export type Vec3 = readonly [x: number, y: number, z: number];
type Mat = THREE.Material;

/** Central campus colours, read from the photographs listed in map-agents/areas/central/refs/SOURCES.md. */
export const colours = (m: DistrictMaterials) => ({
  ...palette(m),
  stucco: surface(0xd2a988), block: surface(0xb7ada0), blockBase: surface(0x9d8078),
  seam: m.plain(0x90b09c, 0.5, 0.25), seamRib: m.plain(0xa9c5b2, 0.5, 0.25), seamUnder: m.plain(0x5a6f62, 0.8),
  maroon: m.plain(0x6b2b31, 0.55, 0.2), greenFrame: m.plain(0x5f9285, 0.5, 0.2),
  steel: m.plain(0xc3c7c7, 0.45, 0.4), mechanical: m.plain(0xb9b8b1, 0.7, 0.1),
});
export type Colours = ReturnType<typeof colours>;

/** Paint without a map, custom shader, night glow or reflection, so its colour can move to the instance. */
const isPaint = (m: THREE.Material | THREE.Material[]): m is THREE.MeshStandardMaterial => m instanceof THREE.MeshStandardMaterial &&
  !m.map && !m.envMap && !m.transparent && m.emissive.getHex() === 0 && !Object.hasOwn(m, 'onBeforeCompile');

/** Draws every painted box of a building as one instanced mesh with per-instance colours. */
class PaintedBatch extends FacadeBatch {
  private readonly painted: { matrix: THREE.Matrix4; color: THREE.Color }[] = [];
  private readonly at = new THREE.Object3D();

  constructor(private readonly target: FacadeBatch) { super(); }

  override box(material: Mat, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0) {
    if (!isPaint(material)) return this.target.box(material, x, y, z, w, h, d, yaw);
    if (w <= 0 || h <= 0 || d <= 0) return;
    this.at.position.set(x, y, z);
    this.at.rotation.set(0, yaw, 0);
    this.at.scale.set(w, h, d);
    this.at.updateMatrix();
    this.painted.push({ matrix: this.at.matrix.clone(), color: material.color });
  }

  override add<T extends THREE.Object3D>(mesh: T): T {
    if (mesh instanceof THREE.InstancedMesh && mesh.geometry instanceof THREE.BoxGeometry && isPaint(mesh.material)) {
      for (let i = 0; i < mesh.count; i++) {
        const matrix = new THREE.Matrix4();
        mesh.getMatrixAt(i, matrix);
        this.painted.push({ matrix, color: mesh.material.color });
      }
      return mesh;
    }
    return this.target.add(mesh);
  }

  flush(materials: DistrictMaterials) {
    if (!this.painted.length) return;
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), materials.plain(0xffffff, 0.62, 0.15), this.painted.length);
    this.painted.forEach(({ matrix, color }, i) => { mesh.setMatrixAt(i, matrix); mesh.setColorAt(i, color); });
    this.painted.length = 0;
    this.target.add(mesh);
  }
}

/**
 * Revelle's world-coordinate site with a movable plan frame, so a wing set at an angle can be written
 * along its own axes, plus merged prisms and pitched metal roofs. y stays absolute (metres above Geisel).
 */
export class CentralSite extends Site {
  readonly c: Colours;
  private pivot: PlanPoint = [0, 0];
  private yaw = 0;
  private readonly merged = new Map<Mat, THREE.BufferGeometry[]>();

  private readonly paint: PaintedBatch;

  constructor(private readonly parts: FacadeBatch, readonly materials: DistrictMaterials,
    private readonly at0: { x: number; y: number; z: number }, id: string) {
    const paint = new PaintedBatch(parts);
    super(paint, at0.x, at0.z, at0.y, id);
    this.paint = paint;
    this.c = colours(materials);
  }

  static on(context: FacadeContext): CentralSite {
    return new CentralSite(context.batch, context.materials, { x: context.origin.x, y: context.baseY, z: context.origin.z }, context.spec.id);
  }

  /** Local (0, 0) sits at `pivot`; local +X is world east turned by `yaw` (counter-clockwise from above). */
  frame(pivot: PlanPoint = [0, 0], yaw = 0): this {
    this.pivot = pivot;
    this.yaw = yaw;
    return this;
  }

  world(x: number, z: number): PlanPoint {
    const cos = Math.cos(this.yaw), sin = Math.sin(this.yaw);
    return [this.pivot[0] + x * cos + z * sin, this.pivot[1] - x * sin + z * cos];
  }

  ground(x: number, z: number): number { return sampleElevation(...this.world(x, z)); }

  /** Lowest ground under a rectangle, less 0.8 m. */
  foot([x0, x1, z0, z1]: Rect): number {
    let low = Infinity;
    for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) {
      low = Math.min(low, this.ground(x0 + (x1 - x0) * i / 10, z0 + (z1 - z0) * j / 10));
    }
    return low - 0.8;
  }

  footOf(ring: readonly PlanPoint[]): number {
    const xs = ring.map(([x]) => x), zs = ring.map(([, z]) => z);
    return this.foot([Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]);
  }

  override box(m: Mat, [x0, x1, z0, z1]: Rect, y0: number, y1: number) {
    this.turned(m, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y0, y1, 0);
  }

  override turned(m: Mat, x: number, z: number, w: number, d: number, y0: number, y1: number, yaw: number) {
    const [wx, wz] = this.world(x, z);
    super.turned(m, wx, wz, w, d, y0, y1, yaw + this.yaw);
  }

  override shape(geometry: THREE.BufferGeometry, m: Mat, x: number, y: number, z: number,
    scale: readonly [number, number, number] = [1, 1, 1], rotation: readonly [number, number, number] = [0, 0, 0]) {
    const [wx, wz] = this.world(x, z);
    super.shape(geometry, m, wx, y, wz, scale, [rotation[0], rotation[1] + this.yaw, rotation[2]]);
  }

  override solidTurned(cx: number, cz: number, w: number, d: number, y0: number, y1: number, rotY: number, walkableTop = false, rampSlopeZ?: number) {
    const [wx, wz] = this.world(cx, cz);
    super.solidTurned(wx, wz, w, d, y0, y1, rotY + this.yaw, walkableTop, rampSlopeZ);
  }

  override sign(text: string, e: FacadeEdge, u: number, y: number, height: number, color: string, out = 0.06, weight = '600') {
    const plane = letters(text, height, color, weight);
    if (!plane) return;
    const [x, z] = this.world(e.a[0] + e.dir[0] * u + e.normal[0] * out, e.a[1] + e.dir[1] * u + e.normal[1] * out);
    plane.position.set(x - this.at0.x, y - this.at0.y, z - this.at0.z);
    plane.rotation.y = e.yaw + this.yaw;
    this.parts.add(plane);
  }

  private merge(m: Mat, geometry: THREE.BufferGeometry) {
    const list = this.merged.get(m) ?? [];
    if (!list.length) this.merged.set(m, list);
    list.push(geometry.index ? geometry.toNonIndexed() : geometry);
  }

  /** Vertical prism over a plan ring; all prisms of one material end up in one mesh. */
  mass(m: Mat, ring: readonly PlanPoint[], y0: number, y1: number) {
    const shape = new THREE.Shape(ring.map(([x, z]) => {
      const [wx, wz] = this.world(x, z);
      return new THREE.Vector2(wx - this.at0.x, this.at0.z - wz);
    }));
    this.merge(m, new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false })
      .rotateX(-Math.PI / 2).translate(0, y0 - this.at0.y, 0));
  }

  /** Flat-roofed body with a thin parapet line and a roof surface just inside it. */
  body(wall: Mat, roof: Mat, ring: readonly PlanPoint[], y0: number, y1: number) {
    this.mass(wall, ring, y0, y1);
    this.mass(roof, ring.map(([x, z], i): PlanPoint => {
      const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length, cz = ring.reduce((s, p) => s + p[1], 0) / ring.length;
      const l = Math.hypot(x - cx, z - cz) || 1;
      return i < 0 ? [x, z] : [x - (x - cx) / l * 0.35, z - (z - cz) / l * 0.35];
    }), y1 - 0.02, y1 + 0.03);
  }

  /** Convex sloped plate given by its upper corners. */
  plate(m: Mat, corners: readonly Vec3[], thickness = 0.16) {
    let pts = corners.map(([x, y, z]) => {
      const [wx, wz] = this.world(x, z);
      return new THREE.Vector3(wx - this.at0.x, y - this.at0.y, wz - this.at0.z);
    });
    if (new THREE.Vector3().crossVectors(pts[1].clone().sub(pts[0]), pts[2].clone().sub(pts[0])).y < 0) pts = pts.reverse();
    const pos: number[] = [];
    const tri = (...v: THREE.Vector3[]) => { for (const p of v) pos.push(p.x, p.y, p.z); };
    const low = pts.map((p) => p.clone().setY(p.y - thickness));
    for (let i = 1; i < pts.length - 1; i++) { tri(pts[0], pts[i], pts[i + 1]); tri(low[0], low[i + 1], low[i]); }
    pts.forEach((p, i) => { const j = (i + 1) % pts.length; tri(p, low[i], low[j]); tri(p, low[j], pts[j]); });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    g.computeVertexNormals();
    this.merge(m, g);
  }

  /** Paving or bed laid on the lidar ground, `lift` metres above it. */
  drape(m: Mat, [x0, x1, z0, z1]: Rect, lift = 0.05, step = 1.5) {
    const nx = Math.max(1, Math.ceil((x1 - x0) / step)), nz = Math.max(1, Math.ceil((z1 - z0) / step));
    const at = (i: number, j: number) => {
      const [x, z] = this.world(x0 + (x1 - x0) * i / nx, z0 + (z1 - z0) * j / nz);
      return [x - this.at0.x, sampleElevation(x, z) + lift - this.at0.y, z - this.at0.z];
    };
    const pos: number[] = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const [a, b, c, d] = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)];
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    g.computeVertexNormals();
    this.merge(m, g);
  }

  /** Standing-seam slope from an eave a→b up to a ridge a2→b2, with raised ribs. */
  seamRoof(metal: Mat, rib: Mat, a: Vec3, b: Vec3, b2: Vec3, a2: Vec3, pitch = 0.9) {
    this.plate(metal, [a, b, b2, a2].filter((p, i, all) => i === 0 || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1], p[2] - all[i - 1][2]) > 0.05));
    // Ribs run straight up the slope, so on hips they stop at the slanted edge.
    const eave = [b[0] - a[0], b[2] - a[2]], run = Math.hypot(eave[0], eave[1]);
    const d = [eave[0] / run, eave[1] / run];
    const along = (p: Vec3) => (p[0] - a[0]) * d[0] + (p[2] - a[2]) * d[1];
    const [t0, t1] = [along(a2), along(b2)];
    const up = [a2[0] - (a[0] + d[0] * t0), a2[1] - a[1], a2[2] - (a[2] + d[1] * t0)];
    for (let t = pitch / 2; t < run; t += pitch) {
      const k = t < t0 ? t / t0 : t > t1 ? (run - t) / (run - t1) : 1;
      const foot: Vec3 = [a[0] + d[0] * t, a[1] + (b[1] - a[1]) * t / run + 0.02, a[2] + d[1] * t];
      this.beam(rib, foot, [foot[0] + up[0] * k, foot[1] + up[1] * k, foot[2] + up[2] * k], 0.05, 0.09);
    }
  }

  /** Framed glazing standing on a wall line: glass, verticals every `bay` metres and `rows` equal lites. */
  glazing(e: FacadeEdge, u0: number, u1: number, y0: number, y1: number, o: { frame: Mat; glass?: Mat; bay?: number; rows?: number; out?: number }) {
    const out = o.out ?? 0.02, n = Math.max(1, Math.round((u1 - u0) / (o.bay ?? 1.4))), rows = o.rows ?? 2;
    this.on(o.glass ?? this.c.glass, e, u0, u1, y0, y1, out, 0.05);
    for (let i = 0; i <= n; i++) {
      const u = u0 + (u1 - u0) * i / n;
      this.on(o.frame, e, u - 0.04, u + 0.04, y0, y1, out + 0.05, 0.07);
    }
    for (let k = 0; k <= rows; k++) {
      const y = y0 + (y1 - y0) * k / rows;
      this.on(o.frame, e, u0, u1, y - 0.035, y + 0.035, out + 0.05, 0.06);
    }
  }

  /** Glazed double door with a frame. */
  door(e: FacadeEdge, u: number, y: number, frame: Mat, width = 1.9, out = 0.03, height = 2.35) {
    this.on(frame, e, u - width / 2 - 0.1, u + width / 2 + 0.1, y, y + height + 0.1, out, 0.08);
    for (const s of [-1, 1]) this.on(this.c.darkGlass, e, u + s * width / 4 - width / 4 + 0.07, u + s * width / 4 + width / 4 - 0.07, y + 0.16, y + height - 0.06, out + 0.07, 0.04);
    for (const s of [-1, 1]) this.on(this.c.steel, e, u + s * 0.12 - 0.02, u + s * 0.12 + 0.02, y + 0.85, y + 1.35, out + 0.1, 0.06);
  }

  /** Roof unit with a louvred curb. */
  unit(r: Rect, y: number, h: number) {
    this.box(this.c.mechanical, r, y, y + h);
    this.box(this.c.aluminium, [r[0] + 0.3, r[1] - 0.3, r[2] - 0.05, r[3] + 0.05], y + 0.35, y + h - 0.35);
  }

  /** Straight flight of steps from the top edge down to the ground at the foot, walkable. */
  steps(m: Mat, top: Vec3, foot: Vec3, width: number) {
    const rise = top[1] - foot[1], run = Math.hypot(foot[0] - top[0], foot[2] - top[2]);
    const n = Math.max(1, Math.round(rise / 0.16)), yaw = Math.atan2(foot[0] - top[0], foot[2] - top[2]);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      this.turned(m, top[0] + (foot[0] - top[0]) * t, top[2] + (foot[2] - top[2]) * t, width, run / n + 0.02, foot[1] - 0.6, top[1] - rise * i / n, yaw);
    }
    this.ramp(foot, top, width);
  }

  override finish() {
    this.frame();
    for (const [material, geometries] of this.merged) {
      const geometry = mergeGeometries(geometries);
      if (geometry) this.parts.add(new THREE.Mesh(geometry, material));
    }
    this.merged.clear();
    const colliders = super.finish();
    this.paint.flush(this.materials);
    return colliders;
  }
}

/** Points of an arc in plan; angles in radians, 0 = east, growing toward south. */
export const arc = (cx: number, cz: number, r: number, from: number, to: number, n: number): PlanPoint[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = from + (to - from) * i / n;
    return [cx + r * Math.cos(a), cz + r * Math.sin(a)];
  });

export const ringOf = (points: readonly PlanPoint[]) => orientRing(points);

const scored = new WeakMap<DistrictMaterials, Map<string, THREE.MeshStandardMaterial>>();

/** Wall with fine joint lines in world space: diagonal or upright siding, or (with `grid`) scored block. */
export function lined(m: DistrictMaterials, color: number, { pitch = 0.17, angle = 0, grid = false, line = 0.3 } = {}): THREE.MeshStandardMaterial {
  let cache = scored.get(m);
  if (!cache) scored.set(m, cache = new Map());
  const key = [color, pitch, angle, grid, line].join('_');
  let made = cache.get(key);
  if (!made) {
    made = makeSurfaceProcedural(new THREE.MeshStandardMaterial({ color, roughness: 0.9 }), 'hard');
    const base = made.onBeforeCompile, baseKey = made.customProgramCacheKey();
    const c = Math.cos(angle).toFixed(4), s = Math.sin(angle).toFixed(4), step = pitch.toFixed(3);
    made.onBeforeCompile = (shader, renderer) => {
      base.call(made, shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', /* glsl */ `
  if (abs(vPsNormal.y) < 0.5) {
    vec2 jq = psProject(vPsWorld, abs(vPsNormal));
    vec2 jb = vec2(jq.x * ${c} + jq.y * ${s}, jq.y) / ${step};
    vec2 jw = fwidth(jb), jf = fract(jb);
    vec2 jl = (1.0 - smoothstep(vec2(0.03), vec2(0.09) + jw, min(jf, 1.0 - jf))) * (1.0 - smoothstep(vec2(0.3), vec2(1.0), jw));
    diffuseColor.rgb *= 1.0 - ${line.toFixed(3)} * ${grid ? 'max(jl.x, jl.y)' : 'jl.x'};
  }
#include <roughnessmap_fragment>`);
    };
    made.customProgramCacheKey = () => `${baseKey}|central-lines-${key}`;
    cache.set(key, made);
  }
  return made;
}
