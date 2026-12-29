import * as THREE from 'three';
import { makeSurfaceProcedural } from '../../../engine/proceduralSurface';
import { OCEAN_Y } from '../../terrain';
import { orientRing } from '../facadeKit';
import type { DistrictMaterials, FacadeEdge, PlanPoint } from '../facadeKit';
import { FACING, GRID_COS, GRID_SIN, GRID_YAW, type Side } from './grid';
import { Frame, Site } from '../sio/kit';
import type { Opening, Vec3 } from '../sio/kit';

/* Drawing helpers for the turned grid of grid.ts. Heights go in as world metres (0 at Geisel). */
export type Span = readonly [from: number, to: number];

/** Metres above sea level, which the Scripps kit works in. */
export const asl = (y: number) => y - OCEAN_Y;

/** Footbridge from the second floor of Peace to the entrance floor of Oceanview Terrace: its middle, and both walls it ends at. */
export const PEACE_BRIDGE = { x: -482.65, width: 2.7, north: -257.5, south: -238.24, low: 13.2, high: 14.05 } as const;

/** Opening in the wall that faces `side` at that grid line. `along` runs in u (nw, se) or v (ne, sw). */
export interface Hole extends Omit<Opening, 'u0' | 'u1' | 'y0' | 'y1'> { side: Side; at: number; along: Span; y: Span }

const LACE_GLSL = /* glsl */ `
  if (abs(vPsNormal.y) < 0.5) {
    vec2 q = psProject(vPsWorld, abs(vPsNormal));
    float seen = 1.0 - smoothstep(0.012, 0.05, max(fwidth(q.x), fwidth(q.y)));
    if (seen > 0.0) {
      // Trowelled flecks: flat islands of plaster with a lit upper edge and a shaded lower one.
      vec2 cell = q * vec2(4.2, 5.4);
      float here = psFbm(cell), below = psFbm(cell - vec2(0.05, 0.11));
      float island = smoothstep(0.47, 0.53, here), under = smoothstep(0.47, 0.53, below);
      diffuseColor.rgb *= 1.0 + seen * (0.16 * (island - under) + 0.03 * (island - 0.5));
    }
  }`;

const laced = new WeakMap<DistrictMaterials, Map<number, THREE.MeshStandardMaterial>>();

/** The heavy lace-textured stucco that both buildings share. */
export function laceStucco(materials: DistrictMaterials, color: number) {
  let cache = laced.get(materials);
  if (!cache) laced.set(materials, cache = new Map());
  const known = cache.get(color);
  if (known) return known;
  const made = makeSurfaceProcedural(new THREE.MeshStandardMaterial({ color, roughness: 0.94 }), 'hard');
  const surface = made.onBeforeCompile, key = made.customProgramCacheKey();
  made.onBeforeCompile = (shader, renderer) => {
    surface.call(made, shader, renderer);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', `${LACE_GLSL}\n#include <roughnessmap_fragment>`);
  };
  made.customProgramCacheKey = () => `${key}|marshall-lace`;
  cache.set(color, made);
  return made;
}

/** One building drawn on the shared grid. Heights go in as world metres. */
export class Plan {
  readonly frame: Frame;

  constructor(readonly site: Site, private readonly origin: PlanPoint) {
    this.frame = new Frame(origin[0], origin[1], GRID_COS, -GRID_SIN);
  }

  at(u: number, v: number): PlanPoint { return this.frame.at(u, v); }
  point(u: number, y: number, v: number): Vec3 { return this.frame.p(u, asl(y), v); }
  ring(points: readonly PlanPoint[]): PlanPoint[] { return orientRing(points.map(([u, v]) => this.at(u, v))); }
  rect(u: Span, v: Span): PlanPoint[] { return this.frame.rect(u[0], v[0], u[1], v[1]); }

  box(material: THREE.Material, u: Span, v: Span, y: Span, solid = false, walkable = false) {
    this.frame.box(this.site, material, u[0], u[1], v[0], v[1], asl(y[0]), asl(y[1]), solid, walkable);
  }

  /** Invisible obstruction. */
  block(u: Span, v: Span, y: Span, walkable = false) {
    const [x, z] = this.at((u[0] + u[1]) / 2, (v[0] + v[1]) / 2);
    this.site.collide(x, z, asl(y[0]), asl(y[1]), u[1] - u[0], v[1] - v[0], GRID_YAW, walkable);
  }

  prism(material: THREE.Material, ring: readonly PlanPoint[], y: Span, holes: readonly (readonly PlanPoint[])[] = []) {
    this.site.prism(material, ring, asl(y[0]), asl(y[1]), holes);
  }

  /** Box lying on a wall plane, from `out[0]` to `out[1]` metres in front of it. */
  onWall(material: THREE.Material, side: Side, at: number, along: Span, y: Span, out: Span, solid = false) {
    const sign = side === 'se' || side === 'ne' ? 1 : -1;
    const deep: Span = sign > 0 ? [at + out[0], at + out[1]] : [at - out[1], at - out[0]];
    if (side === 'se' || side === 'nw') this.box(material, along, deep, y, solid); else this.box(material, deep, along, y, solid);
  }

  /** Point in front of a wall plane. */
  before(side: Side, at: number, along: number, y: number, out: number): Vec3 {
    const n = at + (side === 'se' || side === 'ne' ? out : -out);
    return side === 'se' || side === 'nw' ? this.point(along, y, n) : this.point(n, y, along);
  }

  /** Which way an edge faces, its grid line and where it runs. Undefined for walls off the grid. */
  private describe(edge: FacadeEdge) {
    const uv = ([x, z]: PlanPoint): PlanPoint => {
      const dx = x - this.origin[0], dz = z - this.origin[1];
      return [dx * GRID_COS - dz * GRID_SIN, dx * GRID_SIN + dz * GRID_COS];
    };
    const a = uv(edge.a), b = uv(edge.b);
    const nu = edge.normal[0] * GRID_COS - edge.normal[1] * GRID_SIN, nv = edge.normal[0] * GRID_SIN + edge.normal[1] * GRID_COS;
    if (Math.abs(nu) > 0.99) return { side: (nu > 0 ? 'ne' : 'sw') as Side, at: a[0], from: a[1], to: b[1] };
    if (Math.abs(nv) > 0.99) return { side: (nv > 0 ? 'se' : 'nw') as Side, at: a[1], from: a[0], to: b[0] };
    return undefined;
  }

  /** Stucco walls with real openings over a recessed glass core. */
  walls(ring: readonly PlanPoint[], y: Span, material: THREE.Material, holes: readonly Hole[] = [],
    options: { depth?: number; glass?: THREE.Material; core?: boolean; solid?: boolean } = {}) {
    this.site.walls(ring, asl(y[1]), material, (edge) => {
      const wall = this.describe(edge);
      if (!wall) return [];
      const low = Math.min(wall.from, wall.to), high = Math.max(wall.from, wall.to), sign = Math.sign(wall.to - wall.from);
      return holes.filter((h) => h.side === wall.side && Math.abs(h.at - wall.at) < 0.06).flatMap(({ along, y: rise, ...rest }) => {
        const c0 = Math.max(low + 0.05, along[0]), c1 = Math.min(high - 0.05, along[1]);
        if (c1 - c0 < 0.2) return [];
        const p = (c0 - wall.from) * sign, q = (c1 - wall.from) * sign;
        return [{ ...rest, u0: Math.min(p, q), u1: Math.max(p, q), y0: asl(rise[0]), y1: asl(rise[1]) }];
      });
    }, { ...options, y0: asl(y[0]) });
  }

  /** Flat roof surface with a parapet and a thin metal coping. */
  roof(ring: readonly PlanPoint[], y: number, top: number, gravel: THREE.Material, wall: THREE.Material, coping: THREE.Material) {
    this.site.flatRoof(ring, asl(y), gravel, wall, top - y, coping);
  }

  /** Band round a ring, such as a parapet or a fascia. */
  band(material: THREE.Material, ring: readonly PlanPoint[], y: Span, out: number, depth: number) {
    this.site.band(material, ring, asl(y[0]), asl(y[1]), out, depth);
  }

  /** Round post at a world plan point. */
  column(material: THREE.Material, [x, z]: PlanPoint, y: Span, diameter: number, solid = false) {
    this.site.column(material, x, z, asl(y[0]), asl(y[1]), diameter, solid);
  }

  /** Fine shadow line in the plaster at the given heights, all round a ring. */
  joints(material: THREE.Material, ring: readonly PlanPoint[], heights: readonly number[]) {
    for (const y of heights) this.site.band(material, ring, asl(y - 0.016), asl(y + 0.016), 0, 0.014);
  }

  /** Sloped standing-seam awning along a wall, with ribs and a folded lip. */
  awning(metal: THREE.Material, side: Side, at: number, along: Span, top: number, reach = 1.2, fall = 0.52) {
    const at4 = (c: number, out: number, drop: number) => this.before(side, at, c, top - drop, out);
    this.site.slab(metal, [at4(along[0], 0, 0), at4(along[1], 0, 0), at4(along[1], reach, fall), at4(along[0], reach, fall)], 0.06);
    this.onWall(metal, side, at, along, [top - fall - 0.2, top - fall], [reach - 0.03, reach]);
    this.onWall(metal, side, at, along, [top - 0.02, top + 0.1], [0, 0.05]);
    const ribs = Math.round((along[1] - along[0]) / 0.46);
    for (let i = 0; i <= ribs; i++) {
      const c = along[0] + (along[1] - along[0]) * i / ribs;
      this.site.beam(metal, at4(c, 0, -0.02), at4(c, reach, fall - 0.02), 0.03, 0.05);
    }
  }

  /** Hollow glass blocks in a pale grid of mortar. */
  glassBlock(glass: THREE.Material, mortar: THREE.Material, side: Side, at: number, along: Span, y: Span, size = 0.2) {
    this.onWall(glass, side, at, along, y, [-0.06, 0]);
    const across = Math.round((along[1] - along[0]) / size), up = Math.round((y[1] - y[0]) / size);
    for (let i = 0; i <= across; i++) {
      const c = along[0] + (along[1] - along[0]) * i / across;
      this.onWall(mortar, side, at, [c - 0.012, c + 0.012], y, [0, 0.012]);
    }
    for (let i = 0; i <= up; i++) {
      const h = y[0] + (y[1] - y[0]) * i / up;
      this.onWall(mortar, side, at, along, [h - 0.012, h + 0.012], [0, 0.012]);
    }
  }

  /** Louvred vent. */
  louvre(frame: THREE.Material, dark: THREE.Material, side: Side, at: number, along: Span, y: Span) {
    this.onWall(dark, side, at, along, y, [0, 0.01]);
    const blades = Math.round((y[1] - y[0]) / 0.11);
    for (let i = 0; i <= blades; i++) {
      const h = y[0] + (y[1] - y[0]) * i / blades;
      this.onWall(frame, side, at, along, [h - 0.025, h + 0.012], [0.01, 0.06]);
    }
  }

  /** Lettering on a wall. */
  text(value: string, side: Side, at: number, along: number, y: number, height: number, color: string, font: string) {
    const [x, h, z] = this.before(side, at, along, y, 0.03);
    this.site.text(value, x, h, z, FACING[side], height, color, font);
  }

  rail(points: readonly (readonly [u: number, y: number, v: number])[], material: THREE.Material, rails = 1) {
    this.site.rail(points.map(([u, y, v]) => this.point(u, y, v)), material, { height: 0.95, rails, spacing: 1.8, size: 0.05 });
  }

  /** Straight stair between two grid points. */
  stairs(material: THREE.Material, foot: readonly [number, number, number], top: readonly [number, number, number], width: number) {
    this.site.stairs(material, this.point(...foot), this.point(...top), width);
  }
}

/** Evenly spread openings of one storey. */
export function row(side: Side, at: number, along: Span, y: Span, count: number, width: number, rest: Partial<Hole> = {}): Hole[] {
  const pitch = (along[1] - along[0]) / count;
  return Array.from({ length: count }, (_, i) => {
    const middle = along[0] + pitch * (i + 0.5);
    return { side, at, along: [middle - width / 2, middle + width / 2], y, ...rest };
  });
}

