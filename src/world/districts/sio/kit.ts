import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeSurfaceProcedural } from '../../../engine/proceduralSurface';
import type { ProceduralSurfaceKind } from '../../../engine/proceduralSurface';
import type { ColliderBox } from '../../../types/world';
import { roadNetwork } from '../../roadNetwork';
import { OCEAN_Y, sampleElevation } from '../../terrain';
import { edgesOf, FacadeBatch, orientRing } from '../facadeKit';
import type { DistrictMaterials, FacadeContext, FacadeEdge, FacadeResult, PlanPoint } from '../facadeKit';

/**
 * Scripps helpers. Every coordinate in this folder is world plan metres (x east, z south) and
 * metres above sea level, because the evidence (aerials, DEM) is read in those terms.
 */
export type Vec3 = readonly [x: number, y: number, z: number];

/** Ground height above sea level. */
export const groundAsl = (x: number, z: number) => sampleElevation(x, z) - OCEAN_Y;

/** Window, door or recess in a wall, in metres along the edge and metres above sea level. */
export interface Opening {
  u0: number; u1: number; y0: number; y1: number;
  /** Panes across and up. */
  cols?: number; rows?: number;
  frame?: THREE.Material;
  /** Opaque infill in place of glass. */
  fill?: THREE.Material;
  /** Keep the opening even where the ground covers its foot. */
  door?: boolean;
}

export interface WindowGrid {
  /** Sill and head of each storey, above sea level. */
  rows: readonly (readonly [sill: number, head: number])[];
  pitch: number;
  width: number;
  /** Solid wall kept at each end. */
  end?: number;
  from?: number;
  to?: number;
  cols?: number;
  panes?: number;
  frame?: THREE.Material;
}

/** Evenly spaced windows, one run per storey. */
export function windows(edge: FacadeEdge, grid: WindowGrid): Opening[] {
  const end = grid.end ?? 0.7, from = Math.max(grid.from ?? 0, end), to = Math.min(grid.to ?? edge.length, edge.length - end);
  const count = Math.max(0, Math.floor((to - from) / grid.pitch + 0.08) || (to - from > grid.width ? 1 : 0));
  const pitch = (to - from) / Math.max(1, count), width = Math.min(grid.width, pitch - 0.02);
  return grid.rows.flatMap(([y0, y1]) => Array.from({ length: count }, (_, i) => {
    const centre = from + pitch * (i + 0.5);
    return { u0: centre - width / 2, u1: centre + width / 2, y0, y1, cols: grid.cols, rows: grid.panes, frame: grid.frame };
  }));
}

/** Continuous strip window with a mullion every `pane` metres. */
export function ribbon(edge: FacadeEdge, y0: number, y1: number, frame: THREE.Material, pane = 1.4, end = 0.5): Opening[] {
  const u0 = end, u1 = edge.length - end;
  return u1 - u0 < 0.8 ? [] : [{ u0, u1, y0, y1, cols: Math.max(1, Math.round((u1 - u0) / pane)), frame }];
}

export const rect = (x0: number, z0: number, x1: number, z1: number): PlanPoint[] => orientRing([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);

/** Mitred offset of an oriented ring; positive grows it outdoors. */
export function offsetRing(ring: readonly PlanPoint[], distance: number): PlanPoint[] {
  const edges = edgesOf(ring);
  return ring.map(([x, z], i) => {
    const a = edges[(i + ring.length - 1) % ring.length].normal, b = edges[i].normal;
    const scale = distance / Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]);
    return [x + (a[0] + b[0]) * scale, z + (a[1] + b[1]) * scale];
  });
}

/** Rectangle around a centre whose local X runs along `yaw` (rotation.y). */
export function turned(cx: number, cz: number, w: number, d: number, yaw: number): PlanPoint[] {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return orientRing(([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => {
    const u = i * w / 2, v = j * d / 2;
    return [cx + u * c + v * s, cz - u * s + v * c];
  }));
}

interface Pattern {
  /** Joint spacing along the wall and up it, metres. 0 leaves that direction plain. */
  along: number; up: number;
  joint: number; dark: number; vary: number;
  /** Offset alternate courses by half a unit. */
  bond?: boolean;
  /** Rain streaks and faded patches, as a share of the colour. */
  wear?: number;
}

const PATTERNS = {
  boardsH: { along: 0, up: 0.16, joint: 0.018, dark: 0.45, vary: 0.2 },
  boardsV: { along: 0.19, up: 0, joint: 0.02, dark: 0.45, vary: 0.2 },
  boardForm: { along: 0, up: 0.21, joint: 0.014, dark: 0.16, vary: 0.08 },
  block: { along: 0.4, up: 0.2, joint: 0.014, dark: 0.22, vary: 0.09, bond: true },
  panels: { along: 1.5, up: 1.5, joint: 0.02, dark: 0.22, vary: 0.03 },
  seam: { along: 0.45, up: 0, joint: 0.05, dark: 0.22, vary: 0.03 },
  shingle: { along: 0.17, up: 0.19, joint: 0.014, dark: 0.3, vary: 0.24, bond: true },
  ashlar: { along: 0.8, up: 0.4, joint: 0.014, dark: 0.16, vary: 0.13, bond: true },
  smallTile: { along: 0.4, up: 0.4, joint: 0.014, dark: 0.14, vary: 0.02 },
  /** Pre-finished wall panels: the joints are modelled, so only weather shows. */
  sheetMetal: { along: 0, up: 0, joint: 0, dark: 0, vary: 0, wear: 0.16 },
  /** Roof panels between standing seams, seen from any distance without shimmer. */
  roofPan: { along: 0.92, up: 0, joint: 0.085, dark: 0.34, vary: 0.025, wear: 0.14 },
  ribbed: { along: 0.3, up: 0, joint: 0.045, dark: 0.32, vary: 0.02, wear: 0.16 },
  splitFace: { along: 0.4, up: 0.2, joint: 0.014, dark: 0.3, vary: 0.1, bond: true, wear: 0.14 },
  tile: { along: 0.26, up: 0.36, joint: 0.06, dark: 0.34, vary: 0.18 },
} satisfies Record<string, Pattern>;
export type PatternKind = keyof typeof PATTERNS;

const patternCache = new WeakMap<DistrictMaterials, Map<string, THREE.MeshStandardMaterial>>();

/** Boards, blocks, seams and shingles drawn from world position, so nothing repeats as a bitmap. */
export function patterned(materials: DistrictMaterials, kind: PatternKind, color: number, roughness = 0.85, metalness = 0) {
  let cache = patternCache.get(materials);
  if (!cache) patternCache.set(materials, cache = new Map());
  const key = `${kind}_${color}_${roughness}_${metalness}`;
  const known = cache.get(key);
  if (known) return known;
  const p: Pattern = PATTERNS[kind];
  const material = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const f = (value: number) => value.toFixed(4);
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSioWorld;\nvarying vec3 vSioNormal;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          mat4 sioModel = modelMatrix;
          #ifdef USE_INSTANCING
            sioModel = modelMatrix * instanceMatrix;
          #endif
          vSioWorld = (sioModel * vec4(transformed, 1.0)).xyz;
          vSioNormal = mat3(sioModel) * objectNormal;
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSioWorld;
        varying vec3 vSioNormal;
        float sioHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float sioNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(sioHash(i), sioHash(i + vec2(1.0, 0.0)), f.x), mix(sioHash(i + vec2(0.0, 1.0)), sioHash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        float sioJoint(float c, float pitch, float width) {
          float aa = fwidth(c) + 1e-4;
          float d = abs(fract(c / pitch) - 0.5) * pitch;
          return smoothstep(pitch * 0.5 - width * 0.5 - aa, pitch * 0.5 - width * 0.5 + aa * 0.25, d) * (1.0 - smoothstep(pitch * 0.2, pitch * 0.55, aa));
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 n = normalize(vSioNormal);
          float run = length(n.xz);
          vec2 fall = run > 0.05 ? n.xz / run : vec2(0.0, 1.0);
          float u = dot(vSioWorld.xz, vec2(-fall.y, fall.x));
          float v = abs(n.y) < 0.5 ? vSioWorld.y : dot(vSioWorld.xz, fall);
          vec2 cell = vec2(0.0);
          float joint = 0.0;
          ${p.up ? `cell.y = floor(v / ${f(p.up)}); joint = max(joint, sioJoint(v, ${f(p.up)}, ${f(p.joint)}));` : ''}
          ${p.bond ? `u += mod(cell.y, 2.0) * ${f(p.along / 2)};` : ''}
          ${p.along ? `cell.x = floor(u / ${f(p.along)}); joint = max(joint, sioJoint(u, ${f(p.along)}, ${f(p.joint)}));` : ''}
          ${!p.along ? 'cell.x = floor(u / 3.7 + sioHash(vec2(cell.y, 3.0)));' : ''}
          ${!p.up ? 'cell.y = floor(v / 3.1 + sioHash(vec2(cell.x, 5.0)));' : ''}
          float near = 1.0 - smoothstep(25.0, 90.0, length(vViewPosition));
          diffuseColor.rgb *= 1.0 + ${f(p.vary)} * (sioHash(cell) - 0.5) * 2.0 * near;
          diffuseColor.rgb *= 1.0 - ${f(p.dark)} * joint;
          ${p.wear ? `diffuseColor.rgb *= 1.0 + ${f(p.wear)} * (0.55 * sioNoise(vec2(u * 2.6, v * 0.3)) + 0.45 * sioNoise(vec2(u, v) * 0.45) - 0.5) * (0.35 + 0.65 * near);` : ''}
        }`);
  };
  material.customProgramCacheKey = () => `sio_${kind}`;
  cache.set(key, material);
  return material;
}

function toned(materials: DistrictMaterials, kind: ProceduralSurfaceKind, color: number, roughness: number) {
  let cache = patternCache.get(materials);
  if (!cache) patternCache.set(materials, cache = new Map());
  const key = `tone_${kind}_${color}_${roughness}`, known = cache.get(key);
  if (known) return known;
  const material = makeSurfaceProcedural(new THREE.MeshStandardMaterial({ color, roughness }), kind);
  cache.set(key, material);
  return material;
}

export interface RailOptions {
  height?: number;
  post?: THREE.Material;
  /** Post spacing. */
  spacing?: number;
  size?: number;
  /** Horizontal rails below the top one, vertical pickets, or a glass sheet. */
  infill?: 'rails' | 'pickets' | 'glass' | 'none';
  rails?: number;
  collide?: boolean;
}

/** Collects one building or site and emits an instanced mesh per material and shape. */
export class Site {
  readonly colliders: ColliderBox[] = [];
  readonly m: DistrictMaterials;
  private readonly instances = new Map<THREE.Material, { box: THREE.Matrix4[]; cylinder: THREE.Matrix4[] }>();
  private readonly solids = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private serial = 0;

  private constructor(readonly id: string, readonly batch: FacadeBatch, materials: DistrictMaterials,
    private readonly origin: THREE.Vector3) {
    this.m = materials;
  }

  static facade(context: FacadeContext): Site {
    return new Site(context.spec.id, context.batch, context.materials,
      new THREE.Vector3(context.origin.x, context.baseY - OCEAN_Y, context.origin.z));
  }

  /** Objects outdoors; the group sits at the world origin. */
  static ground(id: string, materials: DistrictMaterials): Site {
    return new Site(id, new FacadeBatch(), materials, new THREE.Vector3(0, -OCEAN_Y, 0));
  }

  pattern(kind: PatternKind, color: number, roughness?: number, metalness?: number) {
    return patterned(this.m, kind, color, roughness, metalness);
  }

  /** Mottled stucco or concrete; `color` is the finished mean colour. */
  tone(color: number, roughness = 0.9) { return toned(this.m, 'hard', color, roughness); }

  /** Ground surfaces for `drape` and `path`. */
  ground(kind: ProceduralSurfaceKind, color: number) { return toned(this.m, kind, color, 0.95); }

  /** Dark window glass: the shared reflection map is warm, so a pale tint reads as opaque tan. */
  glazing(color = 0x202c31, night = 0x9c8055) { return this.m.glass(color, night); }

  private push(material: THREE.Material, shape: 'box' | 'cylinder', matrix: THREE.Matrix4) {
    let entry = this.instances.get(material);
    if (!entry) this.instances.set(material, entry = { box: [], cylinder: [] });
    entry[shape].push(matrix);
  }

  /** Upright box centred on (x, z) from y0 to y1; w follows local X, d local Z. */
  box(material: THREE.Material, x: number, z: number, y0: number, y1: number, w: number, d: number, yaw = 0,
    solid = false, walkable = false) {
    if (w <= 0 || d <= 0 || y1 <= y0) return;
    this.push(material, 'box', new THREE.Matrix4().compose(
      new THREE.Vector3(x - this.origin.x, (y0 + y1) / 2 - this.origin.y, z - this.origin.z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(w, y1 - y0, d)));
    if (solid) this.collide(x, z, y0, y1, w, d, yaw, walkable);
  }

  column(material: THREE.Material, x: number, z: number, y0: number, y1: number, diameter: number, solid = false) {
    this.push(material, 'cylinder', new THREE.Matrix4().compose(
      new THREE.Vector3(x - this.origin.x, (y0 + y1) / 2 - this.origin.y, z - this.origin.z),
      new THREE.Quaternion(), new THREE.Vector3(diameter, y1 - y0, diameter)));
    if (solid) this.collide(x, z, y0, y1, diameter * 0.9, diameter * 0.9, 0);
  }

  /** Straight member between two points: `w` across (horizontal), `h` deep. */
  beam(material: THREE.Material, a: Vec3, b: Vec3, w: number, h = w, shape: 'box' | 'cylinder' = 'box') {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
    const along = to.clone().sub(from), length = along.length();
    if (length < 0.005) return;
    along.divideScalar(length);
    const side = Math.abs(along.y) > 0.999 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0).cross(along).normalize();
    const up = along.clone().cross(side);
    const basis = shape === 'box' ? new THREE.Matrix4().makeBasis(side, up, along) : new THREE.Matrix4().makeBasis(side, along, side.clone().cross(along));
    const scale = shape === 'box' ? new THREE.Vector3(w, h, length) : new THREE.Vector3(w, length, h);
    this.push(material, shape, new THREE.Matrix4().compose(from.add(to).multiplyScalar(0.5).sub(this.origin),
      new THREE.Quaternion().setFromRotationMatrix(basis), scale));
  }

  /** World-space geometry in metres above sea level, merged with everything sharing its material. */
  solid(material: THREE.Material, geometry: THREE.BufferGeometry) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    for (const name of Object.keys(flat.attributes)) if (!['position', 'normal', 'uv'].includes(name)) flat.deleteAttribute(name);
    if (!flat.attributes.normal) flat.computeVertexNormals();
    if (!flat.attributes.uv) flat.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(flat.attributes.position.count * 2), 2));
    flat.translate(-this.origin.x, -this.origin.y, -this.origin.z);
    const list = this.solids.get(material) ?? [];
    if (!list.length) this.solids.set(material, list);
    list.push(flat);
  }

  /** Vertical prism over a ring. */
  prism(material: THREE.Material, ring: readonly PlanPoint[], y0: number, y1: number, holes: readonly (readonly PlanPoint[])[] = []) {
    const toShape = (points: readonly PlanPoint[]) => points.map(([x, z]) => new THREE.Vector2(x, -z));
    const shape = new THREE.Shape(toShape(ring));
    for (const hole of holes) shape.holes.push(new THREE.Path(toShape(hole)));
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false });
    geometry.rotateX(-Math.PI / 2).translate(0, y0, 0);
    this.solid(material, geometry);
  }

  /** Upright slab facing south/north: an (x, y) outline extruded from z0 to z1. */
  slabWall(material: THREE.Material, outline: readonly PlanPoint[], z0: number, z1: number) {
    const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), { depth: z1 - z0, bevelEnabled: false });
    geometry.translate(0, 0, z0);
    this.solid(material, geometry);
  }

  /** Flat-shaded polygons, each a planar convex loop of points; drawn on both faces. */
  faces(material: THREE.Material, loops: readonly (readonly Vec3[])[], twoSided = true) {
    const positions: number[] = [];
    for (const loop of loops) for (let i = 1; i + 1 < loop.length; i++) {
      positions.push(...loop[0], ...loop[i], ...loop[i + 1]);
      if (twoSided) positions.push(...loop[0], ...loop[i + 1], ...loop[i]);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    this.solid(material, geometry);
  }

  /** Solid slab whose top is a planar convex loop (sloped roofs), `thick` metres deep. */
  slab(material: THREE.Material, top: readonly Vec3[], thick: number, edge: THREE.Material = material) {
    const area = top.reduce((sum, a, i) => { const b = top[(i + 1) % top.length]; return sum + a[0] * b[2] - b[0] * a[2]; }, 0);
    const loop = area > 0 ? [...top].reverse() : [...top];
    const under = loop.map(([x, y, z]): Vec3 => [x, y - thick, z]);
    this.faces(material, [loop], false);
    this.faces(edge, [[...under].reverse(), ...loop.map((a, i) => {
      const j = (i + 1) % loop.length;
      return [a, under[i], under[j], loop[j]] as Vec3[];
    })], false);
  }

  /** Hipped or gabled roof over a turned rectangle. `ridge` is the ridge length share of w (1 = gable). */
  pitched(material: THREE.Material, cx: number, cz: number, w: number, d: number, yaw: number, eave: number, rise: number,
    hip: boolean, trim: THREE.Material, wall?: THREE.Material, thick = 0.18) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const at = (u: number, v: number, y: number): Vec3 => [cx + u * c + v * s, y, cz - u * s + v * c];
    const half = w / 2, deep = d / 2, ridge = hip ? Math.max(0, half - deep) : half, top = eave + rise;
    this.slab(material, [at(-half, deep, eave), at(half, deep, eave), at(ridge, 0, top), at(-ridge, 0, top)], thick, trim);
    this.slab(material, [at(half, -deep, eave), at(-half, -deep, eave), at(-ridge, 0, top), at(ridge, 0, top)], thick, trim);
    for (const side of [-1, 1]) {
      if (hip) this.slab(material, [at(side * half, -deep, eave), at(side * half, deep, eave), at(side * ridge, 0, top)], thick, trim);
      else if (wall) this.faces(wall, [[at(side * (half - 0.35), -deep + 0.3, eave - 0.1), at(side * (half - 0.35), deep - 0.3, eave - 0.1), at(side * (half - 0.35), 0, top - 0.2)]]);
    }
  }

  /** Ground-hugging surface. The terrain mesh may differ from the DEM by a few centimetres, hence `lift`. */
  drape(material: THREE.Material, ring: readonly PlanPoint[], lift = 0.08, step = 2.5) {
    const shape = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)));
    const flat = new THREE.ShapeGeometry(shape).toNonIndexed().attributes.position;
    const out: number[] = [];
    const split = (a: PlanPoint, b: PlanPoint, c: PlanPoint, depth: number) => {
      const ab = Math.hypot(a[0] - b[0], a[1] - b[1]), bc = Math.hypot(b[0] - c[0], b[1] - c[1]), ca = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const longest = Math.max(ab, bc, ca);
      if (longest <= step || depth > 14) {
        // Slips under the graded campus roads it runs into.
        for (const [x, z] of [a, b, c]) out.push(x, groundAsl(x, z) + ((roadNetwork()?.edgeAt(x, z) ?? 9) < 0.1 ? -0.06 : lift), z);
        return;
      }
      // Every edge is halved until it is short enough, so neighbours share the same points.
      const mid = (p: PlanPoint, q: PlanPoint): PlanPoint => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      if (longest === ab) { const m = mid(a, b); split(a, m, c, depth + 1); split(m, b, c, depth + 1); }
      else if (longest === bc) { const m = mid(b, c); split(a, b, m, depth + 1); split(a, m, c, depth + 1); }
      else { const m = mid(c, a); split(a, b, m, depth + 1); split(m, b, c, depth + 1); }
    };
    for (let i = 0; i < flat.count; i += 3) split([flat.getX(i), -flat.getY(i)], [flat.getX(i + 1), -flat.getY(i + 1)], [flat.getX(i + 2), -flat.getY(i + 2)], 0);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
    geometry.computeVertexNormals();
    this.solid(material, geometry);
  }

  /** Draped strip along a polyline. */
  path(material: THREE.Material, points: readonly PlanPoint[], width: number, lift = 0.08) {
    const left: PlanPoint[] = [], right: PlanPoint[] = [];
    points.forEach(([x, z], i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * width / 2, nz = (b[0] - a[0]) / l * width / 2;
      left.push([x + nx, z + nz]); right.push([x - nx, z - nz]);
    });
    for (let i = 0; i + 1 < points.length; i++) this.drape(material, orientRing([left[i], left[i + 1], right[i + 1], right[i]]), lift);
  }

  /**
   * Wall skin `depth` thick inside the ring with real openings over a recessed glass core.
   * Walls run down to `y0`, or 0.7 m below the lowest ground when it is omitted.
   */
  walls(ring: readonly PlanPoint[], y1: number, material: THREE.Material, openings: (edge: FacadeEdge) => Opening[],
    options: { y0?: number; depth?: number; glass?: THREE.Material; core?: boolean; solid?: boolean } = {}) {
    const oriented = orientRing(ring), depth = options.depth ?? 0.3;
    const y0 = options.y0 ?? lowest(oriented) - 0.7;
    const glass = options.glass ?? this.glazing();
    let highest = y0;
    for (const edge of edgesOf(oriented)) {
      const at = (u: number): PlanPoint => [edge.a[0] + edge.dir[0] * u, edge.a[1] + edge.dir[1] * u];
      const holes = openings(edge).filter((o) => o.u1 - o.u0 > 0.15 && o.y1 - o.y0 > 0.1 && (o.door || options.y0 !== undefined
        || o.y0 > Math.max(groundAsl(...outside(edge, at(o.u0))), groundAsl(...outside(edge, at(o.u1)))) - 0.05));
      this.panel(material, edge, 0, edge.length, y0, y1, holes, depth);
      for (const hole of holes) { this.fitOut(edge, hole, depth); highest = Math.max(highest, hole.y1); }
    }
    // The glass core stops below the roof, which may sit inside a parapet.
    if (options.core !== false) this.prism(glass, offsetRing(oriented, -depth), y0, Math.min(y1 - 0.02, Math.max(y1 - 1, highest + 0.02)));
    if (options.solid !== false) this.collideRing(oriented, y0, y1);
  }

  /** Rectangle of wall minus its openings. Inner face at -depth, outer face on the footprint line. */
  panel(material: THREE.Material, edge: FacadeEdge, u0: number, u1: number, y0: number, y1: number, holes: readonly Opening[], depth: number) {
    const cuts = [...new Set([y0, y1, ...holes.flatMap((h) => [h.y0, h.y1])])].filter((y) => y >= y0 && y <= y1).sort((a, b) => a - b);
    let open = new Map<string, [number, number, number]>();
    for (let i = 0; i + 1 < cuts.length; i++) {
      const middle = (cuts[i] + cuts[i + 1]) / 2;
      const across = holes.filter((h) => h.y0 < middle && h.y1 > middle).sort((a, b) => a.u0 - b.u0);
      const spans: [number, number][] = [];
      let at = u0;
      for (const hole of across) { if (hole.u0 > at + 0.01) spans.push([at, hole.u0]); at = Math.max(at, hole.u1); }
      if (u1 > at + 0.01) spans.push([at, u1]);
      const next = new Map<string, [number, number, number]>();
      for (const [a, b] of spans) {
        const key = `${a.toFixed(3)}_${b.toFixed(3)}`;
        next.set(key, [a, b, open.get(key)?.[2] ?? cuts[i]]);
        open.delete(key);
      }
      for (const [a, b, start] of open.values()) this.onEdge(material, edge, a, b, start, cuts[i], -depth, depth);
      open = next;
    }
    for (const [a, b, start] of open.values()) this.onEdge(material, edge, a, b, start, y1, -depth, depth);
  }

  private fitOut(edge: FacadeEdge, o: Opening, depth: number) {
    if (o.fill) this.onEdge(o.fill, edge, o.u0, o.u1, o.y0, o.y1, -depth + 0.02, 0.06);
    if (!o.frame) return;
    const t = 0.06, back = -depth + 0.02, deep = 0.1;
    this.onEdge(o.frame, edge, o.u0, o.u1, o.y0, o.y0 + t, back, deep);
    this.onEdge(o.frame, edge, o.u0, o.u1, o.y1 - t, o.y1, back, deep);
    const cols = o.cols ?? 1, rows = o.rows ?? 1;
    for (let i = 0; i <= cols; i++) {
      const u = o.u0 + t / 2 + (o.u1 - o.u0 - t) * i / cols;
      this.onEdge(o.frame, edge, u - t / 2, u + t / 2, o.y0, o.y1, back, deep);
    }
    for (let i = 1; i < rows; i++) {
      const y = o.y0 + (o.y1 - o.y0) * i / rows;
      this.onEdge(o.frame, edge, o.u0, o.u1, y - t / 2, y + t / 2, back, deep);
    }
  }

  /** Box on a wall, as FacadeBatch.onEdge but with world edges and heights above sea level. */
  onEdge(material: THREE.Material, edge: FacadeEdge, u0: number, u1: number, y0: number, y1: number, out: number, depth: number) {
    const u = (u0 + u1) / 2, n = out + depth / 2;
    this.box(material, edge.a[0] + edge.dir[0] * u + edge.normal[0] * n, edge.a[1] + edge.dir[1] * u + edge.normal[1] * n,
      y0, y1, u1 - u0, depth, edge.yaw);
  }

  /** Band around a ring, such as a slab edge, coping or fascia. Corners are closed by extending each run. */
  band(material: THREE.Material, ring: readonly PlanPoint[], y0: number, y1: number, out: number, depth: number) {
    for (const edge of edgesOf(orientRing(ring))) this.onEdge(material, edge, -Math.max(0, out + depth), edge.length + Math.max(0, out + depth), y0, y1, out, depth);
  }

  /** Flat roof with a parapet. */
  flatRoof(ring: readonly PlanPoint[], y: number, roof: THREE.Material, parapet: THREE.Material, height = 0.5, coping?: THREE.Material) {
    const oriented = orientRing(ring);
    this.prism(roof, offsetRing(oriented, -0.15), y - 0.25, y);
    this.band(parapet, oriented, y - 0.25, y + height, -0.3, 0.3);
    if (coping) this.band(coping, oriented, y + height, y + height + 0.09, -0.33, 0.39);
  }

  rail(points: readonly Vec3[], material: THREE.Material, options: RailOptions = {}) {
    const height = options.height ?? 1.07, spacing = options.spacing ?? 1.6, size = options.size ?? 0.05, infill = options.infill ?? 'rails';
    const post = options.post ?? material, count = options.rails ?? 3;
    for (let i = 0; i + 1 < points.length; i++) {
      const a = points[i], b = points[i + 1];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (length < 0.05) continue;
      const at = (t: number, up: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + up, a[2] + (b[2] - a[2]) * t];
      this.beam(material, at(0, height), at(1, height), size * 1.3, size);
      const posts = Math.max(1, Math.round(length / spacing));
      for (let j = i ? 1 : 0; j <= posts; j++) this.beam(post, at(j / posts, -0.05), at(j / posts, height), size, size);
      if (infill === 'rails') for (let j = 1; j <= count; j++) this.beam(material, at(0, height * j / (count + 1)), at(1, height * j / (count + 1)), size * 0.5, size * 0.5);
      if (infill === 'pickets') {
        const pickets = Math.round(length / 0.14);
        for (let j = 1; j < pickets; j++) this.beam(material, at(j / pickets, 0.1), at(j / pickets, height), 0.022, 0.022);
        this.beam(material, at(0, 0.1), at(1, 0.1), size * 0.8, size * 0.6);
      }
      if (infill === 'glass') this.beam(this.glazing(0x6f8388), at(0.01, height * 0.52), at(0.99, height * 0.52), 0.02, height * 0.82);
      if (options.collide !== false) {
        const pieces = Math.max(1, Math.ceil(Math.abs(b[1] - a[1]) / 0.8));
        for (let j = 0; j < pieces; j++) {
          const m = at((j + 0.5) / pieces, 0), low = Math.min(at(j / pieces, 0)[1], at((j + 1) / pieces, 0)[1]);
          this.collide(m[0], m[2], low, low + height, Math.hypot(b[0] - a[0], b[2] - a[2]) / pieces, 0.12, Math.atan2(-(b[2] - a[2]), b[0] - a[0]));
        }
      }
    }
  }

  /** Flat slat roof over a plan rectangle; slats run across the long axis named by `along`. */
  trellis(slat: THREE.Material, steel: THREE.Material, x0: number, z0: number, x1: number, z1: number, y: number, along: 'x' | 'z',
    options: { posts?: number; eastOnly?: boolean; pitch?: number } = {}) {
    const [a, b] = along === 'z' ? [z0, z1] : [x0, x1], pitch = options.pitch ?? 0.2;
    const count = Math.max(2, Math.round((b - a) / pitch));
    for (let i = 0; i <= count; i++) {
      const at = a + (b - a) * i / count;
      if (along === 'z') this.box(slat, (x0 + x1) / 2, at, y, y + 0.1, x1 - x0, 0.05);
      else this.box(slat, at, (z0 + z1) / 2, y, y + 0.1, 0.05, z1 - z0);
    }
    const bays = Math.max(1, Math.round((b - a) / (options.posts ?? 3)));
    const sides = along === 'z' ? [x0 + 0.1, x1 - 0.1] : [z0 + 0.1, z1 - 0.1];
    for (const side of sides) {
      if (along === 'z') this.box(steel, side, (z0 + z1) / 2, y - 0.18, y, 0.1, z1 - z0);
      else this.box(steel, (x0 + x1) / 2, side, y - 0.18, y, x1 - x0, 0.1);
      const outer = side === (options.eastOnly ? sides[1] : sides[0]);
      if (outer) for (let i = 0; i <= bays; i++) {
        const at = a + 0.15 + (b - a - 0.3) * i / bays, [x, z] = along === 'z' ? [side, at] : [at, side];
        this.column(steel, x, z, groundAsl(x, z) - 0.3, y - 0.1, 0.13, true);
      }
    }
  }

  /** Straight stair from the foot to the top, closed underneath, with a matching ramp collider. */
  stairs(material: THREE.Material, foot: Vec3, top: Vec3, width: number, riser = 0.16, bury = 0.6, open = false) {
    const dx = top[0] - foot[0], dz = top[2] - foot[2], run = Math.hypot(dx, dz), rise = top[1] - foot[1];
    const steps = Math.max(1, Math.round(rise / riser)), yaw = Math.atan2(-dz, dx);
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      this.box(material, foot[0] + dx * t, foot[2] + dz * t, foot[1] - bury, foot[1] + rise * (i + 1) / steps, run / steps + 0.03, width, yaw);
    }
    this.ramp(foot, top, width, open);
  }

  /** Walkable sloped collider. `open` keeps it thin, so that people can pass beneath a flight. */
  ramp(foot: Vec3, top: Vec3, width: number, open = false) {
    const dx = top[0] - foot[0], dz = top[2] - foot[2], run = Math.hypot(dx, dz), rise = top[1] - foot[1];
    const parts = Math.max(1, Math.ceil(Math.abs(rise) / (open ? 0.3 : 0.8)));
    for (let i = 0; i < parts; i++) {
      const t = (i + 0.5) / parts, halfH = open ? 0.15 : Math.max(0.35, Math.abs(rise) / parts * 0.55 + 0.25);
      this.colliders.push({
        id: `sio_${this.id}_ramp_${this.serial++}`, cx: foot[0] + dx * t, cy: foot[1] + rise * t - halfH + OCEAN_Y, cz: foot[2] + dz * t,
        halfW: width / 2, halfH, halfD: run / parts / 2 + 0.1,
        rotY: Math.atan2(dx, dz), walkableTop: true, rampSlopeZ: rise / run, tag: 'sio_stair',
      });
    }
  }

  collide(x: number, z: number, y0: number, y1: number, w: number, d: number, yaw = 0, walkable = false, tag = 'building') {
    this.colliders.push({
      id: `sio_${this.id}_${this.serial++}`, cx: x, cy: (y0 + y1) / 2 + OCEAN_Y, cz: z,
      halfW: w / 2, halfH: (y1 - y0) / 2, halfD: d / 2, rotY: yaw, walkableTop: walkable, tag,
    });
  }

  /** Thin wall colliders around a ring. */
  /** Walkable top over an arbitrary plan ring, cut into half-metre strips. */
  deck(ring: readonly PlanPoint[], y0: number, y1: number, step = 0.5) {
    const zs = ring.map((p) => p[1]), low = Math.min(...zs), count = Math.max(1, Math.round((Math.max(...zs) - low) / step)), d = (Math.max(...zs) - low) / count;
    for (let i = 0; i < count; i++) {
      const z = low + (i + 0.5) * d, xs: number[] = [];
      ring.forEach((a, j) => {
        const b = ring[(j + 1) % ring.length];
        if ((a[1] > z) !== (b[1] > z)) xs.push(a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]));
      });
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) this.collide((xs[k] + xs[k + 1]) / 2, z, y0, y1, xs[k + 1] - xs[k], d + 0.02, 0, true, 'sio_deck');
    }
  }
  collideRing(ring: readonly PlanPoint[], y0: number, y1: number) {
    for (const e of edgesOf(orientRing(ring))) this.collide((e.a[0] + e.b[0]) / 2 - e.normal[0] * 0.3, (e.a[1] + e.b[1]) / 2 - e.normal[1] * 0.3,
      y0, y1, e.length, 0.6, e.yaw);
  }

  /** Lettering without a backing plate. `yaw` turns local +Z to the viewer. */
  text(value: string, x: number, y: number, z: number, yaw: number, height: number, color = '#2b2f31', font = '600 100px Helvetica, Arial, sans-serif', back?: string) {
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    const probe = canvas.getContext('2d');
    if (!probe) return;
    const lines = value.split('\n');
    probe.font = font;
    canvas.width = Math.ceil(Math.max(...lines.map((line) => probe.measureText(line).width)) + 40);
    canvas.height = 120 * lines.length + 10;
    const pen = canvas.getContext('2d')!;
    if (back) { pen.fillStyle = back; pen.fillRect(0, 0, canvas.width, canvas.height); }
    pen.font = font; pen.fillStyle = color; pen.textBaseline = 'middle'; pen.textAlign = 'center';
    lines.forEach((line, i) => pen.fillText(line, canvas.width / 2, 65 + 120 * i));
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const h = height * lines.length;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(h * canvas.width / canvas.height, h),
      new THREE.MeshStandardMaterial({ map, transparent: !back, alphaTest: back ? 0 : 0.35, roughness: 0.6 }));
    mesh.position.set(x - this.origin.x, y - this.origin.y, z - this.origin.z);
    mesh.rotation.y = yaw;
    this.batch.add(mesh);
  }

  /** Smooth body through circular stations, for animals and hulls. */
  loft(material: THREE.Material, stations: readonly { at: Vec3; r: number; flat?: number }[], sides = 14) {
    const points = stations.map(({ at }) => new THREE.Vector3(...at)), rings = stations.map((station, i) => {
      const along = points[Math.min(points.length - 1, i + 1)].clone().sub(points[Math.max(0, i - 1)]).normalize();
      const side = new THREE.Vector3(1, 0, 0).cross(along).lengthSq() < 1e-4 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0).cross(along);
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
      side.normalize();
      const up = along.clone().cross(side);
      return Array.from({ length: sides }, (_, k) => {
        const a = k * 2 * Math.PI / sides;
        return points[i].clone().addScaledVector(side, Math.cos(a) * station.r).addScaledVector(up, Math.sin(a) * station.r * (station.flat ?? 1));
      });
    });
    const position: number[] = [], index: number[] = [];
    rings.forEach((ring) => ring.forEach((p) => position.push(p.x, p.y, p.z)));
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < sides; k++) {
      const a = i * sides + k, b = i * sides + (k + 1) % sides;
      index.push(a, b, b + sides, a, b + sides, a + sides);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    this.solid(material, geometry);
  }

  /** Emit meshes. Facades return the result; landscapes read `batch.finish()`. */
  finish(): FacadeResult {
    const shapes = { box: new THREE.BoxGeometry(1, 1, 1), cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 12) };
    for (const [material, lists] of this.instances) for (const shape of ['box', 'cylinder'] as const) {
      if (!lists[shape].length) continue;
      const mesh = new THREE.InstancedMesh(shapes[shape], material, lists[shape].length);
      lists[shape].forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.instanceMatrix.needsUpdate = true;
      this.batch.add(mesh);
    }
    for (const [material, list] of this.solids) {
      const merged = mergeGeometries(list);
      if (merged) this.batch.add(new THREE.Mesh(merged, material));
    }
    return { colliders: this.colliders };
  }
}

const outside = (edge: FacadeEdge, [x, z]: PlanPoint): PlanPoint => [x + edge.normal[0] * 0.4, z + edge.normal[1] * 0.4];

/** Lowest ground around a ring, above sea level. */
export function lowest(ring: readonly PlanPoint[]): number {
  return Math.min(...edgesOf(ring).flatMap(({ a, b, length }) => {
    const steps = Math.max(1, Math.ceil(length / 2));
    return Array.from({ length: steps }, (_, i) => groundAsl(a[0] + (b[0] - a[0]) * i / steps, a[1] + (b[1] - a[1]) * i / steps));
  }));
}

/** Straight-line frame: `s` metres along `dir`, `t` metres to its right hand in plan (z south). */
export class Frame {
  readonly yaw: number;
  private readonly dx: number;
  private readonly dz: number;
  constructor(readonly x: number, readonly z: number, dx: number, dz: number) {
    const l = Math.hypot(dx, dz);
    this.dx = dx / l; this.dz = dz / l;
    this.yaw = Math.atan2(-this.dz, this.dx);
  }
  at(s: number, t: number): PlanPoint { return [this.x + this.dx * s - this.dz * t, this.z + this.dz * s + this.dx * t]; }
  p(s: number, y: number, t: number): Vec3 { const [x, z] = this.at(s, t); return [x, y, z]; }
  /** Plan rectangle s0..s1 by t0..t1. */
  rect(s0: number, t0: number, s1: number, t1: number): PlanPoint[] {
    return orientRing([this.at(s0, t0), this.at(s1, t0), this.at(s1, t1), this.at(s0, t1)]);
  }
  box(site: Site, material: THREE.Material, s0: number, s1: number, t0: number, t1: number, y0: number, y1: number, solid = false, walkable = false) {
    const [x, z] = this.at((s0 + s1) / 2, (t0 + t1) / 2);
    site.box(material, x, z, y0, y1, Math.abs(s1 - s0), Math.abs(t1 - t0), this.yaw, solid, walkable);
  }
}
