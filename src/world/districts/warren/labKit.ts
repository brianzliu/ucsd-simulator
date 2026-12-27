import * as THREE from 'three';
import type { FacadeEdge, PlanPoint } from '../facadeKit';
import { groundAsl, Site, type Opening } from '../sio/kit';
import { UP } from '../pepperCanyon/shared';

/*
 * Shared parts of the plain Warren laboratories and lecture halls. Plans are world metres and levels are metres
 * above the Geisel datum, as read from the 2014 USGS lidar points; `up` converts them for `Site`.
 */
export const up = (y: number) => y + UP;
/** Ground level in the same datum. */
export const ground = (x: number, z: number) => groundAsl(x, z) - UP;

export type Facing = 'n' | 's' | 'e' | 'w';

/** Whether an edge faces that way on that grid line. */
export function onLine(e: FacadeEdge, facing: Facing, line: number): boolean {
  const [nx, nz] = e.normal, along = facing === 'n' || facing === 's' ? 1 : 0;
  const right = facing === 'n' ? nz < -0.9 : facing === 's' ? nz > 0.9 : facing === 'w' ? nx < -0.9 : nx > 0.9;
  return right && Math.abs(e.a[along] - line) < 0.12;
}

/** Opening between two world coordinates along an edge that runs east-west (x) or north-south (z). */
export function cut(e: FacadeEdge, from: number, to: number, y0: number, y1: number, rest: Partial<Opening> = {}): Opening {
  const axis = Math.abs(e.dir[0]) > Math.abs(e.dir[1]) ? 0 : 1;
  const p = (from - e.a[axis]) / e.dir[axis], q = (to - e.a[axis]) / e.dir[axis];
  return { u0: Math.min(p, q), u1: Math.max(p, q), y0: up(y0), y1: up(y1), ...rest };
}

/** Evenly spread openings over a run in world coordinates. */
export function spread(e: FacadeEdge, from: number, to: number, count: number, width: number, y0: number, y1: number, rest: Partial<Opening> = {}): Opening[] {
  const pitch = (to - from) / count;
  return Array.from({ length: count }, (_, i) => { const c = from + pitch * (i + 0.5); return cut(e, c - width / 2, c + width / 2, y0, y1, rest); });
}

export interface Roofing { wall: THREE.Material; roof: THREE.Material; coping: THREE.Material }

/** Flat-roofed block with real openings, a parapet and a coping. */
export function volume(s: Site, look: Roofing, ring: readonly PlanPoint[], roof: number, parapet: number,
  openings: (e: FacadeEdge) => Opening[] = () => [], options: { y0?: number; depth?: number; glass?: THREE.Material; core?: boolean; solid?: boolean } = {}) {
  s.walls(ring, up(roof) - 0.25, look.wall, openings, { core: false, ...options, y0: options.y0 === undefined ? undefined : up(options.y0) });
  s.flatRoof(ring, up(roof), look.roof, look.wall, parapet, look.coping);
}

/** Packaged rooftop unit on a kerb with a dark intake. */
export function rooftopUnit(s: Site, body: THREE.Material, dark: THREE.Material, x: number, z: number, y: number, w: number, d: number, h: number, yaw = 0) {
  s.box(dark, x, z, up(y), up(y + 0.18), w * 0.9, d * 0.9, yaw);
  s.box(body, x, z, up(y + 0.18), up(y + h), w, d, yaw);
  s.box(dark, x, z, up(y + h * 0.4), up(y + h * 0.8), w * 0.72, d + 0.03, yaw);
}

/** Vent pipe with a cap. */
export function vent(s: Site, metal: THREE.Material, x: number, z: number, y: number, h = 0.7, size = 0.24) {
  s.column(metal, x, z, up(y - 0.05), up(y + h), size);
  s.column(metal, x, z, up(y + h), up(y + h + 0.09), size * 1.7);
}

/** Pair of framed glass doors a few centimetres proud of a wall. */
export function doors(s: Site, frame: THREE.Material, glass: THREE.Material, e: FacadeEdge, from: number, to: number, y: number, height = 2.2, leaves = 2, out = 0) {
  const { u0, u1 } = cut(e, from, to, 0, 1), w = (u1 - u0) / leaves;
  s.onEdge(frame, e, u0 - 0.08, u1 + 0.08, up(y), up(y + height + 0.1), out, 0.05);
  for (let i = 0; i < leaves; i++) {
    s.onEdge(glass, e, u0 + i * w + 0.13, u0 + (i + 1) * w - 0.13, up(y + 0.28), up(y + height - 0.12), out + 0.05, 0.015);
    s.onEdge(frame, e, u0 + i * w + 0.13, u0 + (i + 1) * w - 0.13, up(y + 0.98), up(y + 1.06), out + 0.05, 0.06);
    if (i) s.onEdge(frame, e, u0 + i * w - 0.015, u0 + i * w + 0.015, up(y), up(y + height), out + 0.05, 0.02);
  }
}

/** Low wall between plan points, standing in the ground, with an optional coping. */
export function lowWall(s: Site, wall: THREE.Material, cap: THREE.Material | undefined, points: readonly PlanPoint[], top: number, thick = 0.3) {
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, az] = points[i], [bx, bz] = points[i + 1], length = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(-(bz - az), bx - ax);
    const x = (ax + bx) / 2, z = (az + bz) / 2, foot = Math.min(ground(ax, az), ground(bx, bz)) - 0.5;
    s.box(wall, x, z, up(foot), up(top), length + thick, thick, yaw, true);
    if (cap) s.box(cap, x, z, up(top), up(top + 0.06), length + thick + 0.05, thick + 0.06, yaw);
  }
}

/** Upright slab running north-south: a (z, y) outline between two x lines, y in this file's datum. */
export function slabAlongZ(s: Site, material: THREE.Material, outline: readonly PlanPoint[], x0: number, x1: number) {
  const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(-z, up(y)))), { depth: x1 - x0, bevelEnabled: false });
  geometry.rotateY(Math.PI / 2).translate(x0, 0, 0);
  s.solid(material, geometry);
}

/** Beds of real plants: the foliage module replaces these stand-ins with grown ones. */
export class Planting {
  private readonly lists = { grass: [] as THREE.Matrix4[], agave: [] as THREE.Matrix4[], shrub: [] as THREE.Matrix4[] };
  private n = 0;

  /** Repeatable 0..1 jitter. */
  private next() { const v = Math.sin(++this.n * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); }

  add(kind: 'grass' | 'agave' | 'shrub', x: number, z: number, y = ground(x, z), size = 1) {
    const matrix = new THREE.Matrix4(), k = size * (0.85 + 0.3 * this.next());
    if (kind === 'shrub') matrix.makeScale(0.75 * k, 0.55 * k, 0.75 * k).setPosition(x, y + 0.5 * k, z);
    else matrix.makeScale(0.5 * k, 0.5 * k, 0.5 * k).setPosition(x, y + 0.02, z);
    this.lists[kind].push(matrix);
  }

  /** Rows filling a rectangle, `mix` chosen in turn. */
  bed(x0: number, z0: number, x1: number, z1: number, spacing: number, mix: readonly ('grass' | 'agave' | 'shrub')[], y?: number, size = 1) {
    const across = Math.max(1, Math.round((x1 - x0) / spacing)), down = Math.max(1, Math.round((z1 - z0) / spacing));
    for (let i = 0; i < across; i++) for (let j = 0; j < down; j++) {
      const x = x0 + (x1 - x0) * (i + 0.5 + (this.next() - 0.5) * 0.5) / across, z = z0 + (z1 - z0) * (j + 0.5 + (this.next() - 0.5) * 0.5) / down;
      this.add(mix[Math.floor(this.next() * mix.length)], x, z, y, size);
    }
  }

  meshes(): THREE.InstancedMesh[] {
    const green = new THREE.MeshStandardMaterial({ color: 0x5c7a3c, roughness: 0.95 });
    return (Object.entries(this.lists) as [keyof typeof this.lists, THREE.Matrix4[]][]).filter(([, list]) => list.length).map(([kind, list]) => {
      const mesh = new THREE.InstancedMesh(kind === 'shrub' ? new THREE.IcosahedronGeometry(1, 1) : new THREE.ConeGeometry(1, 1, 5), green, list.length);
      mesh.name = kind === 'shrub' ? 'warren_lab_shrubs' : `triton_planting_${kind}`;
      list.forEach((m, i) => mesh.setMatrixAt(i, m));
      return mesh;
    });
  }
}
