/** The walkable part of a path: which side offsets are clear of walls and at what height people walk. */
import type { ColliderBox } from '../../types/world';
import { sampleWalkingGround } from '../../world/walkingGround';
import { type ColliderSpatialHash, sampleWalkableElevation } from '../physics';
import { type CompiledRoute, sampleRoute } from '../routes';

const SPACING = 1.5;
/** Room a walker needs beside a wall. */
const ELBOW = 0.45;

const nearby: ColliderBox[] = [];

/** Vector out of the nearest obstacle at body height, or null when there is room. `out` receives x, z. */
export function wallPush(grid: ColliderSpatialHash, x: number, y: number, z: number, radius: number, out: { x: number; z: number }): boolean {
  grid.queryRadius(x, z, radius + 0.1, nearby);
  out.x = out.z = 0;
  let hit = false;
  for (const box of nearby) {
    const dx = x + out.x - box.cx, dz = z + out.z - box.cz;
    const span = box.halfW + box.halfD + radius;
    if (Math.abs(dx) > span || Math.abs(dz) > span) continue;
    if (box.cy - box.halfH > y + 1.75 || box.cy + box.halfH < y + 0.3) continue;
    const c = Math.cos(box.rotY), s = Math.sin(box.rotY);
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    const px = Math.abs(lx) - box.halfW, pz = Math.abs(lz) - box.halfD;
    if (px >= radius || pz >= radius) continue;
    const top = box.cy + box.halfH + Math.max(-box.halfD, Math.min(box.halfD, lz)) * (box.rampSlopeZ ?? 0);
    if (top < y + (box.walkableTop ? 0.45 : 0.3)) continue;
    let ox: number, oz: number, gap: number;
    if (px > 0 || pz > 0) {
      ox = Math.max(px, 0) * Math.sign(lx);
      oz = Math.max(pz, 0) * Math.sign(lz);
      gap = Math.hypot(ox, oz);
      if (gap >= radius) continue;
      ox /= gap; oz /= gap;
    } else {
      gap = Math.max(px, pz);
      ox = px > pz ? Math.sign(lx) || 1 : 0;
      oz = px > pz ? 0 : Math.sign(lz) || 1;
    }
    const push = radius - gap;
    out.x += (ox * c + oz * s) * push;
    out.z += (-ox * s + oz * c) * push;
    hit = true;
  }
  return hit;
}

export class Corridor {
  /** Usable stretch of the route, in metres along it. */
  readonly from: number;
  readonly to: number;
  /** Every unbroken stretch, and the longest is `from` to `to`. */
  private readonly stretches: { from: number; to: number; way?: Corridor }[] = [];
  private readonly clear: Uint32Array;
  private readonly height: Float32Array;
  private readonly offsets: number[];

  constructor(readonly route: CompiledRoute, grid: ColliderSpatialHash | null) {
    const half = Math.max(0.3, Math.min(route.widthMeters / 2 - 0.45, 5));
    const count = Math.max(3, Math.min(13, 2 * Math.round(half / 0.7) + 1));
    this.offsets = Array.from({ length: count }, (_, i) => ((i / (count - 1)) * 2 - 1) * half);
    const n = Math.max(2, Math.ceil(route.totalLength / SPACING) + 1);
    this.clear = new Uint32Array(n);
    this.height = new Float32Array(n);
    const push = { x: 0, z: 0 };
    let best = [0, 0], start = 0, before = Number.NaN;
    for (let i = 0; i < n; i++) {
      const at = sampleRoute(route, i * SPACING);
      const ground = sampleWalkingGround(at.x, at.z);
      // A deck a little above the terrain is the path itself; anything higher is a roof to walk under.
      const ceiling = Number.isNaN(before) ? ground + 2.2 : before + 0.85;
      const y = grid ? sampleWalkableElevation(at.x, at.z, grid, ceiling) : ground;
      this.height[i] = y;
      let mask = 0;
      for (let k = 0; k < count; k++) {
        const x = at.x - at.dirZ * this.offsets[k], z = at.z + at.dirX * this.offsets[k];
        if (!grid || !wallPush(grid, x, y, z, ELBOW, push)) mask |= 1 << k;
      }
      this.clear[i] = mask;
      const broken = mask === 0 || (!Number.isNaN(before) && Math.abs(y - before) > 0.85);
      if (broken) {
        if (i - 1 > start) this.stretches.push({ from: start * SPACING, to: (i - 1) * SPACING });
        start = mask === 0 ? i + 1 : i;
      } else if (i - start > best[1] - best[0]) best = [start, i];
      before = mask === 0 ? Number.NaN : y;
    }
    if (n - 1 > start) this.stretches.push({ from: start * SPACING, to: Math.min((n - 1) * SPACING, route.totalLength) });
    this.from = Math.min(best[0] * SPACING, route.totalLength);
    this.to = Math.min(best[1] * SPACING, route.totalLength);
  }

  /** The same path limited to the unbroken stretch around this point, or null where nobody can walk. */
  around(along: number): Corridor | null {
    const s = this.stretches.find(({ from, to }) => along >= from && along <= to);
    return s ? s.way ??= Object.create(this, { from: { value: s.from }, to: { value: s.to } }) as Corridor : null;
  }

  /** One way round and round, as in the bicycle lanes of a street. */
  get loop(): boolean { return this.route.id.startsWith('lane_ride_'); }

  /** Metres along it, carried over the seam of a loop. */
  wrap(along: number): number {
    if (!this.loop) return Math.max(this.from, Math.min(this.to, along));
    return this.from + (((along - this.from) % this.length) + this.length) % this.length;
  }

  get length(): number { return this.to - this.from; }

  heightAt(along: number): number {
    const i = Math.max(0, Math.min(this.height.length - 1, Math.round(along / SPACING)));
    return this.height[i];
  }

  /** Clear side offset nearest to the wanted one, looking a little up and down the path. */
  side(along: number, wanted: number): number {
    const i = Math.max(0, Math.min(this.clear.length - 1, Math.round(along / SPACING)));
    const around = this.clear[i] & (this.clear[i - 1] || ~0) & (this.clear[i + 1] || ~0);
    const mask = around || this.clear[i];
    if (!mask) return wanted;
    let best = wanted, gap = Infinity;
    for (let k = 0; k < this.offsets.length; k++) {
      if (!(mask & (1 << k))) continue;
      const step = this.offsets.length > 1 ? (this.offsets[1] - this.offsets[0]) / 2 : 0;
      const off = Math.max(this.offsets[k] - step, Math.min(this.offsets[k] + step, wanted));
      // Inside the clear cell the wanted offset stands as it is.
      const near = mask & (1 << (k + (off > this.offsets[k] ? 1 : -1))) ? off : this.offsets[k];
      if (Math.abs(near - wanted) < gap) { gap = Math.abs(near - wanted); best = near; }
    }
    return best;
  }

  point(along: number, side: number, out: { x: number; z: number; dirX: number; dirZ: number }): void {
    const at = sampleRoute(this.route, along);
    out.x = at.x - at.dirZ * side;
    out.z = at.z + at.dirX * side;
    out.dirX = at.dirX;
    out.dirZ = at.dirZ;
  }
}
