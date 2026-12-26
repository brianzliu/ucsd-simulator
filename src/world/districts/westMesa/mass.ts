import * as THREE from 'three';
import type { ColliderBox } from '../../../types/world';
import { makeSurfaceProcedural } from '../../../engine/proceduralSurface';
import { sampleElevation } from '../../terrain';
import type { DistrictMaterials } from '../facadeKit';
import { patterned } from '../sio/kit';

/**
 * Light buildings for whole neighbourhoods. Every colour sits in the vertices, so all the houses of a map
 * square share one mesh per surface. Heights are metres in the game's own datum.
 */
export type P3 = readonly [x: number, y: number, z: number];
const SURFACES = ['paint', 'stucco', 'boards', 'tile', 'shingle', 'seam', 'glass'] as const;
export type Surface = typeof SURFACES[number];
const SQUARE = 96;

export const random = (seed: number) => { let a = (Math.abs(Math.round(seed)) % 2147483600) + 7; return () => (a = a * 16807 % 2147483647) / 2147483647; };
const tint = new THREE.Color();

/** Quads grouped by surface and map square. */
export class Skin {
  private readonly sheets = new Map<string, { surface: Surface; position: number[]; normal: number[]; color: number[]; index: number[] }>();
  readonly colliders: ColliderBox[] = [];
  constructor(private readonly materials: DistrictMaterials, private readonly id: string) {}

  /** Planar polygon of three or four points, counter-clockwise as seen from the lit side. */
  face(surface: Surface, color: number, ...points: P3[]) {
    const [a, b, c] = points, key = `${surface}_${Math.floor(a[0] / SQUARE)}_${Math.floor(a[2] / SQUARE)}`;
    let sheet = this.sheets.get(key);
    if (!sheet) this.sheets.set(key, sheet = { surface, position: [], normal: [], color: [], index: [] });
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
    const first = sheet.position.length / 3;
    tint.set(color);
    for (const p of points) { sheet.position.push(...p); sheet.normal.push(nx / l, ny / l, nz / l); sheet.color.push(tint.r, tint.g, tint.b); }
    for (let i = 1; i + 1 < points.length; i++) sheet.index.push(first, first + i, first + i + 1);
  }

  /** Box turned by the plan angle `turn` (x towards z), without its underside. */
  box(surface: Surface, color: number, x: number, z: number, y0: number, y1: number, w: number, d: number, turn = 0) {
    const c = Math.cos(turn), s = Math.sin(turn), at = (u: number, v: number, y: number): P3 => [x + u * c - v * s, y, z + u * s + v * c], a = w / 2, b = d / 2;
    this.face(surface, color, at(-a, b, y1), at(a, b, y1), at(a, -b, y1), at(-a, -b, y1));
    for (const [u0, v0, u1, v1] of [[-a, b, a, b], [a, b, a, -b], [a, -b, -a, -b], [-a, -b, -a, b]]) this.face(surface, color, at(u0, v0, y0), at(u1, v1, y0), at(u1, v1, y1), at(u0, v0, y1));
  }

  drum(surface: Surface, color: number, x: number, z: number, y0: number, y1: number, r: number, sides = 18) {
    const at = (i: number, y: number): P3 => [x + Math.cos(i * 2 * Math.PI / sides) * r, y, z - Math.sin(i * 2 * Math.PI / sides) * r];
    for (let i = 0; i < sides; i++) { this.face(surface, color, at(i, y0), at(i + 1, y0), at(i + 1, y1), at(i, y1)); this.face(surface, color, at(i, y1), at(i + 1, y1), [x, y1, z]); }
  }

  collide(x: number, z: number, y0: number, y1: number, w: number, d: number, turn = 0, walkableTop = false) {
    this.colliders.push({ id: `${this.id}_${this.colliders.length}`, cx: x, cy: (y0 + y1) / 2, cz: z, halfW: w / 2, halfH: (y1 - y0) / 2, halfD: d / 2, rotY: -turn, walkableTop, tag: 'building' });
  }

  private material(surface: Surface): THREE.MeshStandardMaterial {
    if (surface === 'glass') { const glass = this.materials.glass(0x3f5058, 0xd8b988); glass.envMapIntensity = 0.35; return glass; }
    // Odd roughness values keep these apart from the single-colour materials of the same pattern.
    const material = surface === 'paint' ? new THREE.MeshStandardMaterial({ roughness: 0.8 })
      : surface === 'stucco' ? makeSurfaceProcedural(new THREE.MeshStandardMaterial({ roughness: 0.9 }), 'hard')
        : patterned(this.materials, surface === 'boards' ? 'boardsH' : surface, 0xffffff, surface === 'seam' ? 0.52 : 0.87);
    material.vertexColors = true;
    return material;
  }

  finish(): THREE.Group {
    const group = new THREE.Group(), materials = new Map(SURFACES.map((s) => [s, null as THREE.Material | null]));
    for (const { surface, position, normal, color, index } of this.sheets.values()) {
      let material = materials.get(surface);
      if (!material) materials.set(surface, material = this.material(surface));
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
      if (surface !== 'glass') geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
      geometry.setIndex(index);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = surface !== 'glass'; mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}

/** A rectangle of building. `turn` is the plan angle of its long side; `rise` is the ridge over the eaves. */
export interface Mass { x: number; z: number; w: number; d: number; turn: number; top: number; rise: number; roof: 'flat' | 'gable' | 'hip' | 'skirt'; foot?: number;
  /** For a skirt roof: how far the tiled slope runs in, and the level of the flat roof sunk behind it. */
  inset?: number; well?: number }

export interface WindowKind { w: number; h: number; sill: number; panes: number; /** Panes up. */ rows?: number }
export interface Style {
  wall: number; siding?: 'stucco' | 'boards';
  trim: number; frame: number;
  roof: number; roofing: Surface;
  storey: number;
  /** Chosen by turns, in a random order. Empty leaves the walls blank. */
  windows: readonly WindowKind[];
  /** Wall from one window centre to the next. */
  pitch: number;
  /** Strip windows that fill the wall between piers. */
  ribbon?: boolean;
  overhang?: number;
  parapet?: number;
  /** Lowest floor, if it is not `ground`. */
  first?: number;
}
/** Door or garage door: a spot on a wall, and how wide. */
export interface Doorway { x: number; z: number; w: number; h: number; garage?: boolean; color: number }

interface Side { ax: number; az: number; tx: number; tz: number; nx: number; nz: number; length: number }
export function sidesOf({ x, z, w, d, turn }: Mass): Side[] {
  const c = Math.cos(turn), s = Math.sin(turn);
  return ([[0, -1, w, d], [1, 0, d, w], [0, 1, w, d], [-1, 0, d, w]] as const).map(([u, v, length, deep]) => {
    const nx = u * c - v * s, nz = u * s + v * c, tx = nz, tz = -nx;
    return { nx, nz, tx, tz, length, ax: x + nx * deep / 2 - tx * length / 2, az: z + nz * deep / 2 - tz * length / 2 };
  });
}
export const covers = (m: Mass, x: number, z: number, grow = 0) => {
  const c = Math.cos(m.turn), s = Math.sin(m.turn), dx = x - m.x, dz = z - m.z;
  return Math.abs(dx * c + dz * s) < m.w / 2 + grow && Math.abs(-dx * s + dz * c) < m.d / 2 + grow;
};

/** Stretches of a wall that no other part of the building hides at height `y`. */
export function openRuns(masses: readonly Mass[], self: Mass, side: Side, y: number): [number, number][] {
  const steps = Math.max(2, Math.round(side.length / 0.4)), runs: [number, number][] = [];
  let from = -1;
  for (let i = 0; i <= steps; i++) {
    const u = side.length * (i + 0.5) / steps, x = side.ax + side.tx * u + side.nx * 0.25, z = side.az + side.tz * u + side.nz * 0.25;
    const open = i < steps && !masses.some((m) => m !== self && m.top > y && covers(m, x, z));
    if (open && from < 0) from = i;
    if (!open && from >= 0) { if (i - from > 1) runs.push([side.length * from / steps, side.length * i / steps]); from = -1; }
  }
  return runs;
}

interface Hole { u0: number; u1: number; y0: number; y1: number; panes: number; rows: number; door?: Doorway }

function fill(skin: Skin, at: (u: number, y: number, out?: number) => P3, hole: Hole, style: Style) {
  const { u0, u1, y0, y1, door } = hole, deep = door ? (door.garage ? -0.3 : -0.55) : -0.13, wall = style.siding ?? 'stucco';
  const quad = (surface: Surface, color: number, a: number, b: number, c: number, d: number, out: number) => skin.face(surface, color, at(a, c, out), at(b, c, out), at(b, d, out), at(a, d, out));
  skin.face(wall, style.wall, at(u0, y0), at(u0, y0, deep), at(u0, y1, deep), at(u0, y1));
  skin.face(wall, style.wall, at(u1, y0, deep), at(u1, y0), at(u1, y1), at(u1, y1, deep));
  skin.face(wall, style.wall, at(u0, y1, deep), at(u1, y1, deep), at(u1, y1), at(u0, y1));
  skin.face('paint', style.trim, at(u0, y0), at(u1, y0), at(u1, y0, deep), at(u0, y0, deep));
  if (door?.garage) {
    quad('paint', 0x3b3a38, u0, u1, y0, y1, deep);
    for (let i = 0; i < 4; i++) quad('paint', door.color, u0 + 0.04, u1 - 0.04, y0 + (y1 - y0) * i / 4 + 0.02, y0 + (y1 - y0) * (i + 1) / 4 - 0.02, deep + 0.04);
    return;
  }
  quad('paint', style.frame, u0, u1, y0, y1, deep);
  if (door) {
    const split = u0 + Math.min(1.05, u1 - u0);
    quad('paint', door.color, u0 + 0.07, split - 0.04, y0, y1 - 0.08, deep + 0.05);
    if (u1 - split > 0.3) quad('glass', 0, split + 0.05, u1 - 0.07, y0 + 0.12, y1 - 0.08, deep + 0.05);
    return;
  }
  const w = (u1 - u0 - 0.06) / hole.panes, h = (y1 - y0 - 0.06) / hole.rows;
  for (let i = 0; i < hole.panes; i++) for (let j = 0; j < hole.rows; j++) {
    quad('glass', 0, u0 + 0.06 + w * i, u0 + w * (i + 1), y0 + 0.06 + h * j, y0 + h * (j + 1), deep + 0.03);
  }
}

/** Walls of one mass with recessed windows and doors. */
function walls(skin: Skin, masses: readonly Mass[], self: Mass, style: Style, ground: number, doors: readonly Doorway[], next: () => number) {
  const wall = style.siding ?? 'stucco', first = style.first ?? ground, floors = Math.max(1, Math.round((self.top - first) / style.storey)), storey = (self.top - first) / floors;
  for (const side of sidesOf(self)) {
    const at = (u: number, y: number, out = 0): P3 => [side.ax + side.tx * u + side.nx * out, y, side.az + side.tz * u + side.nz * out];
    const land = (u: number) => sampleElevation(side.ax + side.tx * u + side.nx * 0.4, side.az + side.tz * u + side.nz * 0.4);
    const foot = self.foot ?? Math.min(land(0), land(side.length / 2), land(side.length), first) - 0.7;
    const holes: Hole[][] = Array.from({ length: floors }, () => []);
    for (const door of doors) {
      const dx = door.x - side.ax, dz = door.z - side.az, u = dx * side.tx + dz * side.tz;
      if (Math.abs(dx * side.nx + dz * side.nz) > 0.5 || u < 0.4 || u > side.length - 0.4) continue;
      const w = Math.min(door.w, side.length - 0.4), u0 = Math.min(side.length - 0.2 - w, Math.max(0.2, u - w / 2)), y0 = land(u);
      if (y0 + door.h < self.top - 0.1) holes[0].push({ u0, u1: u0 + w, y0, y1: y0 + door.h, panes: 1, rows: 1, door });
    }
    if (style.windows.length) for (let f = 0; f < floors; f++) {
      const y = first + f * storey;
      for (const [a, b] of openRuns(masses, self, side, y + storey * 0.5)) {
        const room = b - a - 0.7, count = style.ribbon ? 1 : Math.floor(room / style.pitch + 0.35);
        if (room < 1 || count < 1) continue;
        for (let i = 0; i < count; i++) {
          const kind = style.windows[Math.floor(next() * style.windows.length)], w = style.ribbon ? room : Math.min(kind.w, room / count - 0.35);
          const u = a + 0.35 + room * (i + 0.5) / count, y0 = y + kind.sill, y1 = Math.min(y + kind.sill + kind.h, self.top - 0.3);
          const hole = { u0: u - w / 2, u1: u + w / 2, y0, y1, panes: Math.max(1, Math.round(kind.panes * w / kind.w)), rows: kind.rows ?? 1 };
          if (w < 0.5 || y1 - y0 < 0.4 || Math.max(land(hole.u0), land(hole.u1)) > y0 + 0.05) continue;
          if (holes[0].some((o) => o.door && o.u0 < hole.u1 + 0.25 && o.u1 > hole.u0 - 0.25 && o.y1 > y0 - 0.15)) continue;
          holes[f].push(hole);
        }
      }
    }
    const plain = (u0: number, u1: number, y0: number, y1: number) => { if (u1 - u0 > 0.01 && y1 - y0 > 0.01) skin.face(wall, style.wall, at(u0, y0), at(u1, y0), at(u1, y1), at(u0, y1)); };
    let from = foot;
    for (let f = 0; f < floors; f++) {
      const row = holes[f].sort((p, q) => p.u0 - q.u0);
      if (!row.length) continue;
      const low = f ? first + f * storey : foot, high = f === floors - 1 ? self.top : first + (f + 1) * storey;
      plain(0, side.length, from, low);
      let u = 0;
      for (const hole of row) { plain(u, hole.u0, low, high); plain(hole.u0, hole.u1, low, hole.y0); plain(hole.u0, hole.u1, hole.y1, high); fill(skin, at, hole, style); u = hole.u1; }
      plain(u, side.length, low, high);
      from = high;
    }
    plain(0, side.length, from, self.top);
    if (self.roof === 'flat') for (const [a, b] of openRuns(masses, self, side, self.top - 0.3)) {
      const y = self.top + (style.parapet ?? 0.35), strip = (c: number, p: P3, q: P3, r: P3, t: P3) => skin.face('paint', c, p, q, r, t);
      skin.face(wall, style.wall, at(a, self.top), at(b, self.top), at(b, y), at(a, y));
      strip(style.trim, at(a - 0.05, y - 0.12, 0.05), at(b + 0.05, y - 0.12, 0.05), at(b + 0.05, y, 0.05), at(a - 0.05, y, 0.05));
      strip(style.trim, at(a - 0.05, y, 0.05), at(b + 0.05, y, 0.05), at(b, y, -0.25), at(a, y, -0.25));
      strip(style.trim, at(b, self.top, -0.25), at(a, self.top, -0.25), at(a, y, -0.25), at(b, y, -0.25));
    }
  }
}

function roof(skin: Skin, m: Mass, style: Style) {
  const c = Math.cos(m.turn), s = Math.sin(m.turn), a = m.w / 2, b = m.d / 2;
  const at = (u: number, v: number, y: number): P3 => [m.x + u * c - v * s, y, m.z + u * s + v * c];
  if (m.roof === 'flat') { skin.face('paint', style.roof, at(-a, b, m.top), at(a, b, m.top), at(a, -b, m.top), at(-a, -b, m.top)); return; }
  const over = style.overhang ?? 0.45, thick = 0.16, slope = m.rise / b, A = a + over * (m.roof === 'hip' ? 1 : 0.75), B = b + over, low = m.top + 0.1 - slope * over, high = m.top + 0.1 + m.rise;
  if (m.roof === 'skirt') {
    const inset = m.inset ?? 4, well = m.well ?? m.top, rim = m.top + m.rise, drop = m.rise / inset * over, y = m.top - drop + 0.1;
    const outer = [[-a - over, b + over], [a + over, b + over], [a + over, -b - over], [-a - over, -b - over]], inner = [[-a + inset, b - inset], [a - inset, b - inset], [a - inset, -b + inset], [-a + inset, -b + inset]];
    const p = (list: number[][], i: number, h: number) => at(list[i % 4][0], list[i % 4][1], h);
    for (let i = 0; i < 4; i++) {
      skin.face(style.roofing, style.roof, p(outer, i, y), p(outer, i + 1, y), p(inner, i + 1, rim), p(inner, i, rim));
      skin.face('paint', style.trim, p(outer, i, y - thick), p(outer, i + 1, y - thick), p(outer, i + 1, y), p(outer, i, y));
      skin.face('paint', style.trim, p(outer, i + 1, y - thick), p(outer, i, y - thick), p(inner, i, rim - thick), p(inner, i + 1, rim - thick));
      if (well < rim) skin.face('stucco', style.wall, p(inner, i + 1, well), p(inner, i, well), p(inner, i, rim), p(inner, i + 1, rim));
    }
    skin.face('paint', 0x8d5a4c, p(inner, 0, well), p(inner, 1, well), p(inner, 2, well), p(inner, 3, well));
    return;
  }
  const ridge = m.roof === 'hip' ? Math.max(0, a - b) : A;
  const under = (p: P3): P3 => [p[0], p[1] - thick, p[2]];
  const slopes: P3[][] = [[at(-A, B, low), at(A, B, low), at(ridge, 0, high), at(-ridge, 0, high)], [at(A, -B, low), at(-A, -B, low), at(-ridge, 0, high), at(ridge, 0, high)]];
  if (m.roof === 'hip') slopes.push([at(A, B, low), at(A, -B, low), at(ridge, 0, high)], [at(-A, -B, low), at(-A, B, low), at(-ridge, 0, high)]);
  for (const loop of slopes) {
    const points = loop.filter((p, i) => { const q = loop[(i + 1) % loop.length]; return Math.hypot(p[0] - q[0], p[2] - q[2]) > 0.02; });
    skin.face(style.roofing, style.roof, ...points);
    skin.face('paint', style.trim, ...points.map(under).reverse());
    skin.face('paint', style.trim, under(points[0]), under(points[1]), points[1], points[0]);
    if (m.roof === 'gable') {
      const [p, q, r, t] = points;
      skin.face('paint', style.trim, under(q), under(r), r, q); skin.face('paint', style.trim, under(t), under(p), p, t);
    }
  }
  if (m.roof === 'gable') for (const k of [1, -1]) skin.face(style.siding ?? 'stucco', style.wall, at(k * a, k * b, m.top), at(k * a, -k * b, m.top), at(k * a, 0, m.top + m.rise));
}

/** Draws a building made of overlapping masses and gives it colliders. */
export function raise(skin: Skin, masses: readonly Mass[], style: Style, ground: number, doors: readonly Doorway[] = [], seed = 1, among: readonly Mass[] = masses) {
  const next = random(seed);
  for (const m of masses) {
    walls(skin, among, m, style, ground, doors, next);
    roof(skin, m, style);
    skin.collide(m.x, m.z, ground - 2.5, m.top + (m.roof === 'flat' ? 0 : m.rise * 0.35), m.w, m.d, m.turn, m.roof === 'flat');
  }
}

/** Moves a door marker onto the nearest wall. */
export function onWall(masses: readonly Mass[], x: number, z: number): { x: number; z: number } {
  let best = { x, z }, near = 9;
  for (const m of masses) for (const side of sidesOf(m)) {
    const dx = x - side.ax, dz = z - side.az, u = Math.min(side.length - 1.2, Math.max(1.2, dx * side.tx + dz * side.tz)), px = side.ax + side.tx * u, pz = side.az + side.tz * u, away = Math.hypot(px - x, pz - z);
    if (away < near && !masses.some((o) => o !== m && covers(o, px + side.nx * 0.3, pz + side.nz * 0.3))) { near = away; best = { x: px, z: pz }; }
  }
  return best;
}

/** Plan rectangle as a flat-roofed mass. */
export const slab = (x0: number, z0: number, x1: number, z1: number, top: number, foot?: number): Mass => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, turn: 0, top, rise: 0, roof: 'flat', foot });
