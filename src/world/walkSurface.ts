import * as THREE from 'three';
import type { PathSpec } from '../types/world';
import { geoToWorld } from './projection';
import type { RoadNetwork } from './roadNetwork';

/**
 * Footpath ribbons. Each walk is one strip of cross-rows with mitred corners. Where walks meet, the
 * lesser one opens towards the other with a rounded corner on each side, ends in a round cap and slips
 * under it, so every junction reads as one slab and no two pavements share a depth.
 */

/** A walk dips this far under the walk it joins. */
const UNDER_HOST = 0.05;
const CELL = 16;
/** Widest corner fillet; also how far beyond their edges the walks are indexed. */
const REACH = 2.2;

interface Point { x: number; z: number }
export interface Walk { id: string; half: number; order: number; line: Point[]; fixed: boolean; cover: number }
interface Segment { walk: Walk; a: Point; b: Point }
/** One cross-row: the centre, the unit vector to the right and the reach of the paving to each side. */
export interface WalkRow { x: number; z: number; nx: number; nz: number; left: number; right: number; s: number }
export type WalkHeight = (x: number, z: number) => number;

const FIXED_SURFACES = new Set<PathSpec['surface']>(['ridge_paver', 'red_paver', 'snake_slate']);
/** Surveyed stone: drawn by its own builder, and running through every junction. Library Walk is mapped as concrete. */
export const isStoneWalk = (path: PathSpec) => path.id === 'library_walk' || FIXED_SURFACES.has(path.surface);

export class WalkNetwork {
  readonly walks = new Map<string, Walk>();
  private readonly cells = new Map<number, Segment[]>();

  constructor(paths: readonly PathSpec[]) {
    const grounded = paths.filter((p) => !p.road && !p.stairs && !p.isElevatedTrack && !p.onPaving);
    // Surveyed stone runs through every junction, crossings come next, then the wider and the earlier walk.
    const rank = (p: PathSpec) => isStoneWalk(p) ? 100 : p.crossing ? 50 : p.id.startsWith('geisel_') ? 40 : p.widthMeters;
    [...grounded].sort((a, b) => rank(b) - rank(a)).forEach((path, order) => {
      const walk: Walk = { id: path.id, half: path.widthMeters / 2, order, fixed: isStoneWalk(path),
        // The authored Geisel ribbons narrow at their corners; lesser walks reach in under them a little further.
        cover: path.widthMeters / 2 - (path.id.startsWith('geisel_') ? 0.6 : 0), line: path.points.map((p) => geoToWorld(p, 0)) };
      this.walks.set(path.id, walk);
      for (let i = 1; i < walk.line.length; i++) {
        const segment = { walk, a: walk.line[i - 1], b: walk.line[i] }, reach = walk.half + REACH + 0.5;
        for (let cx = Math.floor((Math.min(segment.a.x, segment.b.x) - reach) / CELL); cx <= Math.floor((Math.max(segment.a.x, segment.b.x) + reach) / CELL); cx++) {
          for (let cz = Math.floor((Math.min(segment.a.z, segment.b.z) - reach) / CELL); cz <= Math.floor((Math.max(segment.a.z, segment.b.z) + reach) / CELL); cz++) {
            const key = (cx + 2048) * 4096 + cz + 2048, cell = this.cells.get(key);
            if (cell) cell.push(segment); else this.cells.set(key, [segment]);
          }
        }
      }
    });
  }

  /** How far a point lies inside the walks that are drawn over this one; negative outside them. */
  private depthInHosts(walk: Walk, x: number, z: number): number {
    let depth = -Infinity;
    for (const { walk: other, a, b } of this.cells.get(key(x, z)) ?? []) {
      if (other.order < walk.order) depth = Math.max(depth, other.cover - distanceTo(a, b, x, z));
    }
    return depth;
  }

  /** Nearest point data of every walk drawn over this one that passes within its fillet reach. */
  private hostsNear(walk: Walk, x: number, z: number, reach: number) {
    const best = new Map<Walk, { distance: number; tx: number; tz: number }>();
    for (const { walk: other, a, b } of this.cells.get(key(x, z)) ?? []) {
      if (other.order >= walk.order) continue;
      const distance = distanceTo(a, b, x, z);
      if (distance > other.half + reach || distance >= (best.get(other)?.distance ?? Infinity)) continue;
      const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      best.set(other, { distance, tx: (b.x - a.x) / length, tz: (b.z - a.z) / length });
    }
    return best;
  }

  private touchesOther(walk: Walk, { x, z }: Point): boolean {
    return (this.cells.get(key(x, z)) ?? []).some(({ walk: other, a, b }) => other !== walk && distanceTo(a, b, x, z) < other.half);
  }

  /** Cross-rows of a walk. `roads` adds rows where it meets a kerb. */
  rows(walk: Walk, roads: RoadNetwork | null, spacing: number): WalkRow[] {
    const line = walk.line.filter((p, i) => !i || Math.hypot(p.x - walk.line[i - 1].x, p.z - walk.line[i - 1].z) > 0.02);
    const n = line.length;
    if (n < 2) return [];
    const { half } = walk;
    const closed = n > 3 && Math.hypot(line[0].x - line[n - 1].x, line[0].z - line[n - 1].z) < 0.05;
    const unit = (i: number) => {
      const a = line[i], b = line[i + 1], length = Math.hypot(b.x - a.x, b.z - a.z);
      return { tx: (b.x - a.x) / length, tz: (b.z - a.z) / length, length };
    };
    const legs = line.slice(1).map((_, i) => unit(i));
    // At each vertex: the mitre normal, its stretch, and the length of each leg the mitre takes up.
    const joints = line.map((_, i) => {
      const a = legs[i - 1] ?? (closed ? legs[n - 2] : legs[0]), b = legs[i] ?? (closed ? legs[0] : legs[n - 2]);
      const tx = a.tx + b.tx, tz = a.tz + b.tz, length = Math.hypot(tx, tz) || 1;
      const cos = Math.max(0.42, length / 2);
      return { nx: -tz / length, nz: tx / length, stretch: 1 / cos, skip: cos > 0.985 ? 0 : half * Math.sqrt(1 - cos * cos) / cos + 0.02 };
    });
    const rows: WalkRow[] = [];
    let s = 0;
    const push = (x: number, z: number, nx: number, nz: number, wide: number, at: number) => rows.push({ x, z, nx, nz, left: wide, right: wide, s: at });
    for (let i = 0; i < n; i++) {
      push(line[i].x, line[i].z, joints[i].nx, joints[i].nz, half * joints[i].stretch, s);
      if (i === n - 1) break;
      const { tx, tz, length } = legs[i];
      const from = joints[i].skip, to = length - joints[i + 1].skip;
      const at = (t: number) => push(line[i].x + tx * t, line[i].z + tz * t, -tz, tx, half, s + t);
      if (from > 0 && from < to) at(from);
      const steps = Math.ceil((to - from) / spacing), fine = Math.max(1, Math.ceil(spacing / 0.3));
      for (let k = 0; k < steps * fine; k++) {
        const t = from + (to - from) * k / (steps * fine);
        if (t <= from + 0.05 || t >= to - 0.05) continue;
        // Close rows only where a junction or a kerb needs them.
        if (k % fine && !this.isBusy(walk, line[i].x + tx * t, line[i].z + tz * t, roads)) continue;
        at(t);
      }
      if (joints[i + 1].skip > 0 && to > from) at(to);
      s += length;
    }
    for (const row of rows) this.openTowardsHosts(walk, row);
    if (!closed) {
      // Round caps where another walk meets the end, so walks that meet at an angle leave no notch.
      for (const [at, way] of [[0, -1], [n - 1, 1]] as const) {
        if (!this.touchesOther(walk, line[at])) continue;
        const { tx, tz } = legs[at ? n - 2 : 0], end = line[at];
        const cap = [0.38, 0.71, 0.92, 0.995].map((sin): WalkRow => {
          const wide = half * Math.max(0.05, Math.sqrt(1 - sin * sin)), out = way * half * sin;
          return { x: end.x + tx * out, z: end.z + tz * out, nx: -tz, nz: tx, left: wide, right: wide, s: (at ? s : 0) + out };
        });
        if (at) rows.push(...cap); else rows.unshift(...cap.reverse());
      }
    }
    return rows;
  }

  private isBusy(walk: Walk, x: number, z: number, roads: RoadNetwork | null): boolean {
    return Boolean(roads && Math.abs(roads.edgeAt(x, z)) < walk.half + 1.2) || this.hostsNear(walk, x, z, walk.half + REACH).size > 0;
  }

  /** Widens a row with a circular corner towards each walk it is about to join. */
  private openTowardsHosts(walk: Walk, row: WalkRow): void {
    for (const [host, { distance, tx, tz }] of this.hostsNear(walk, row.x, row.z, REACH + walk.half)) {
      const across = Math.abs(tx * row.nz - tz * row.nx);
      if (host.fixed && host.half > 4 || across > 0.86) continue;
      const r = Math.min(REACH, 0.5 + 0.55 * Math.min(walk.half, host.half));
      if (distance > host.half + r + walk.half) continue;
      for (const side of [-1, 1] as const) {
        let extra = 0;
        for (let u = 0.1; u <= r; u += 0.1) {
          const reach = side * (walk.half + u), px = row.x + row.nx * reach, pz = row.z + row.nz * reach;
          const near = this.hostsNear(walk, px, pz, r).get(host);
          if (!near) break;
          const gap = Math.max(0, near.distance - host.half);
          if (gap > 0 && u > r - Math.sqrt(r * r - (r - gap) ** 2)) break;
          extra = u;
        }
        if (side < 0) row.left = Math.max(row.left, walk.half + extra); else row.right = Math.max(row.right, walk.half + extra);
      }
    }
  }

  /** Wider pieces at the junctions, which need the drawn terrain kept below them like the walks themselves. */
  *corners(): Generator<{ points: Point[]; half: number }> {
    for (const walk of this.walks.values()) {
      if (walk.fixed) continue;
      const rows = this.rows(walk, null, 2);
      for (let i = 1; i < rows.length; i++) {
        const wide = Math.max(rows[i].left, rows[i].right, rows[i - 1].left, rows[i - 1].right);
        if (wide > walk.half * 1.02) yield { points: [rows[i - 1], rows[i]], half: Math.min(wide, walk.half + REACH) };
      }
    }
  }

  /** Mesh of one walk at the given surface height. */
  build(walk: Walk, rows: readonly WalkRow[], height: WalkHeight, tileMeters: number): THREE.BufferGeometry | null {
    const position: number[] = [], uv: number[] = [], index: number[] = [];
    const columns = Math.max(2, Math.ceil(walk.half * 2 / 1.2));
    const depth = (x: number, z: number) => this.depthInHosts(walk, x, z);
    const spans = rows.map((row) => this.visibleSpan(row, depth));
    let previous = -1;
    let edges: Array<[number, number]> | null = null;
    rows.forEach((row, i) => {
      const span = spans[i];
      // Rows wholly under another walk are only needed next to one that shows.
      if (!span && !spans[i - 1] && !spans[i + 1]) { previous = -1; edges = null; return; }
      const [u0, u1] = span ?? [-row.left, row.right];
      const first = position.length / 3;
      const ends: Array<[number, number]> = [u0, u1].map((u, side) => {
        const x = row.x + row.nx * u, z = row.z + row.nz * u, before = edges?.[side];
        // On the inside of a tight bend the edge waits instead of doubling back.
        const back = before && (x - before[0]) * row.nz - (z - before[1]) * row.nx < 0;
        return back ? before : [x, z];
      });
      for (let j = 0; j <= columns; j++) {
        const t = j / columns, x = ends[0][0] + (ends[1][0] - ends[0][0]) * t, z = ends[0][1] + (ends[1][1] - ends[0][1]) * t;
        const under = THREE.MathUtils.smoothstep(depth(x, z), 0, 0.12);
        position.push(x, height(x, z) - UNDER_HOST * under, z);
        uv.push(t, row.s / tileMeters);
        if (previous >= 0 && j < columns) {
          const a = previous + j, b = first + j;
          index.push(a, a + 1, b, a + 1, b + 1, b);
        }
      }
      previous = first;
      edges = ends;
    });
    if (!index.length) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
  }

  /** The part of a row that no other walk covers, as offsets from its centre; null if there is none. */
  private visibleSpan(row: WalkRow, depth: (x: number, z: number) => number): [number, number] | null {
    const at = (u: number) => depth(row.x + row.nx * u, row.z + row.nz * u);
    const steps = Math.max(4, Math.ceil((row.left + row.right) / 0.4));
    const offsets = Array.from({ length: steps + 1 }, (_, k) => -row.left + (row.left + row.right) * k / steps);
    const open = offsets.map((u) => at(u) < 0.02);
    const first = open.indexOf(true), last = open.lastIndexOf(true);
    if (first < 0) return null;
    const boundary = (inside: number, outside: number) => {
      let a = inside, b = outside;
      for (let k = 0; k < 8; k++) { const m = (a + b) / 2; if (at(m) < 0.02) b = m; else a = m; }
      return a;
    };
    return [first ? boundary(offsets[first - 1], offsets[first]) : offsets[0], last < steps ? boundary(offsets[last + 1], offsets[last]) : offsets[steps]];
  }
}

const key = (x: number, z: number) => (Math.floor(x / CELL) + 2048) * 4096 + Math.floor(z / CELL) + 2048;

function distanceTo(a: Point, b: Point, x: number, z: number): number {
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a.x - t * dx, z - a.z - t * dz);
}

let known: { paths: readonly PathSpec[]; network: WalkNetwork } | undefined;

/** The network for a path list, built once per list. */
export function walkNetwork(paths: readonly PathSpec[]): WalkNetwork {
  if (known?.paths !== paths) known = { paths, network: new WalkNetwork(paths) };
  return known.network;
}
