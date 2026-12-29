import { resolvePlayerPhysics, sampleWalkableElevation, STEP_UP_HEIGHT, type ColliderSpatialHash } from '../game/physics';
import type { ColliderBox, WorldCoord } from '../types/world';
import { PATHS } from '../world/campusData';
import { geoToWorld } from '../world/projection';
import { sampleElevation } from '../world/terrain';
import type { DoorPortalWorld } from '../types/world';

/*
 * Can people get there on foot? Walks every footpath, then looks for a way from the paths to every door, stair, ramp
 * and raised deck with the physics of the player, without jumping. `node scripts/walk_check.mjs` runs
 * this in Node on the campus built by scripts/world_solids.mjs.
 */
const CELL = 0.5, NEAR = 0.36, SPEED = 6, FALL = 1;
/** Doors on a roof that people reach by lift. */
const LIFTED = new Set(['jacobs_hall_roof_lift', 'jacobs_hall_fallen_star']);
export type Fault = { kind: 'path' | 'detour' | 'door' | 'climb' | 'dead-end'; id: string; at: [number, number, number]; detail: string };
export interface WalkReport { checked: Record<string, number>; faults: Fault[]; say(fault: Fault): void; stage(name: string): void }
export interface Solids { colliders: ColliderBox[]; portals: DoorPortalWorld[] }
type Bounds = [minX: number, minZ: number, maxX: number, maxZ: number];

const flat = (a: WorldCoord, b: WorldCoord) => Math.hypot(a.x - b.x, a.z - b.z);
const spot = ({ x, y, z }: WorldCoord): [number, number, number] => [+x.toFixed(2), +y.toFixed(2), +z.toFixed(2)];

export class Walker {
  constructor(private readonly grid: ColliderSpatialHash) {}

  /** A person set down at the ground, or on the highest surface not above `y`. */
  stand(x: number, z: number, y = sampleElevation(x, z)): WorldCoord | null {
    const at = { x, z, y: sampleWalkableElevation(x, z, this.grid, y + STEP_UP_HEIGHT) };
    const end = this.go(at, x, z, 0.1);
    return end;
  }

  /** Straight on to a point. Null if something stops the person or they fall. */
  go(from: WorldCoord, x: number, z: number, near = 0.24): WorldCoord | null {
    const at = { ...from };
    let grounded = true, fall = 0, last = Infinity, stuck = 0;
    for (let frame = 0; frame < 4000; frame++) {
      const dx = x - at.x, dz = z - at.z, left = Math.hypot(dx, dz);
      if (left <= 0.05 && grounded) return at;
      if (left > last - 0.004 && ++stuck > 12 && grounded) break;
      if (left < last - 0.004) stuck = 0;
      last = left;
      const speed = Math.min(SPEED, left * 60), velocity = { x: left > 0.01 ? dx / left * speed : 0, y: fall, z: left > 0.01 ? dz / left * speed : 0 }, y = at.y;
      grounded = resolvePlayerPhysics(at, velocity, 1 / 60, grounded, this.grid).grounded;
      fall = velocity.y;
      if (from.y - at.y > FALL && y - at.y > 0.5 || at.y < from.y - FALL - left - Math.hypot(at.x - from.x, at.z - from.z)) return null;
    }
    return grounded && Math.hypot(x - at.x, z - at.z) <= near ? at : null;
  }

  /** Best way from any start to within `reach` of the goal, or null. `area` counts what was walked over. */
  find(starts: readonly WorldCoord[], goal: WorldCoord, { reach = 1, radius = 90, limit = 60_000, detour = Infinity } = {}): { found: WorldCoord | null; closest: WorldCoord; cells: number } {
    const seen = new Set<number>(), heap: { f: number; g: number; at: WorldCoord }[] = [];
    const push = (g: number, at: WorldCoord) => {
      const f = g * 0.8 + flat(at, goal) + Math.abs(at.y - goal.y);
      if (f > detour) return;
      let i = heap.push({ f, g, at }) - 1;
      while (i) { const up = (i - 1) >> 1; if (heap[up].f <= heap[i].f) break; [heap[up], heap[i]] = [heap[i], heap[up]]; i = up; }
    };
    const pop = () => {
      const top = heap[0], end = heap.pop()!;
      if (heap.length) {
        heap[0] = end;
        for (let i = 0;;) { const l = i * 2 + 1, r = l + 1; let k = i; if (l < heap.length && heap[l].f < heap[k].f) k = l; if (r < heap.length && heap[r].f < heap[k].f) k = r; if (k === i) break; [heap[k], heap[i]] = [heap[i], heap[k]]; i = k; }
      }
      return top;
    };
    const key = (x: number, z: number, y: number) => ((x + 8192) * 16384 + z + 8192) * 512 + Math.round(y / 0.8) + 200;
    let closest = starts[0], best = Infinity;
    for (const at of starts) push(0, at);
    while (heap.length && seen.size < limit) {
      const { g, at } = pop(), ix = Math.round(at.x / CELL), iz = Math.round(at.z / CELL), id = key(ix, iz, at.y);
      if (seen.has(id)) continue;
      seen.add(id);
      const left = flat(at, goal) + Math.abs(at.y - goal.y);
      if (left < best) { best = left; closest = at; }
      if (flat(at, goal) <= reach && Math.abs(at.y - goal.y) < 0.7) return { found: at, closest: at, cells: seen.size };
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
        const x = (ix + dx) * CELL, z = (iz + dz) * CELL;
        if (Math.hypot(x - goal.x, z - goal.z) > radius || seen.has(key(ix + dx, iz + dz, at.y))) continue;
        const next = this.go(at, x, z, NEAR);
        if (next && !seen.has(key(ix + dx, iz + dz, next.y))) push(g + flat(at, next), next);
      }
    }
    return { found: null, closest, cells: seen.size };
  }

  /** Square metres that can be walked from a point without going more than `drop` below it, up to `enough`. */
  room(start: WorldCoord, off: (at: WorldCoord) => boolean, enough: number, drop = 0.6): number {
    const seen = new Set<string>(), queue = [start];
    let free = 0;
    while (queue.length && seen.size < 4000 && free * CELL * CELL < enough) {
      const at = queue.pop()!, ix = Math.round(at.x / CELL), iz = Math.round(at.z / CELL), id = `${ix},${iz}`;
      if (seen.has(id)) continue;
      seen.add(id);
      if (off(at)) free++;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        if (seen.has(`${ix + dx},${iz + dz}`)) continue;
        const next = this.go(at, (ix + dx) * CELL, (iz + dz) * CELL, NEAR);
        if (next && next.y > start.y - drop) queue.push(next);
      }
    }
    return free * CELL * CELL;
  }
}

const within = ([x0, z0, x1, z1]: Bounds, { x, z }: { x: number; z: number }) => x >= x0 && x <= x1 && z >= z0 && z <= z1;

/** What stands in the way at a point. */
function beside(grid: ColliderSpatialHash, at: WorldCoord): string {
  const near: ColliderBox[] = [];
  grid.queryRadius(at.x, at.z, 2, near);
  return near.map((box) => {
    const dx = at.x - box.cx, dz = at.z - box.cz, c = Math.cos(box.rotY), s = Math.sin(box.rotY);
    return { box, far: Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - box.halfW), Math.max(0, Math.abs(dx * s + dz * c) - box.halfD)) };
  }).filter(({ box, far }) => far < 0.75 && box.cy + box.halfH > at.y + 0.1 && box.cy - box.halfH < at.y + 1.7).sort((a, b) => a.far - b.far)
    .slice(0, 2).map(({ box }) => `${box.source ?? ''} ${box.id}`).join(' and ') || 'the ground';
}

export function checkWalks(world: Solids, grid: ColliderSpatialHash, report: WalkReport, bounds: Bounds, only?: string[]): void {
  const walker = new Walker(grid), { checked } = report, faults = { push(fault: Fault) { report.faults.push(fault); report.say(fault); } }, wanted = (kind: string) => !only?.length || only.includes(kind);
  const count = (what: string) => { checked[what] = (checked[what] ?? 0) + 1; };

  // --- Paths: from corner to corner, with a small way round whatever stands on them. ---
  const stops: WorldCoord[] = [], cars = /drive|road|_rd|street|lane|way_|freeway|service|parking/i;
  for (const path of PATHS) {
    if (path.surface === 'trolley_track') continue;
    report.stage(`path ${path.id}`);
    const points = path.points.map((point) => geoToWorld(point)), road = path.surface === 'asphalt' || Boolean(path.road) || cars.test(path.id);
    if (!points.some((point) => within(bounds, point))) continue;
    let at: WorldCoord | null = null;
    if (!road) count('paths');
    for (let i = 0; i < points.length; i++) {
      const { x, z } = points[i];
      const next: WorldCoord | null = at ? walker.go(at, x, z) : walker.stand(x, z);
      if (next) { at = next; stops.push(next); continue; }
      const goal = { x, z, y: sampleWalkableElevation(x, z, grid, (at?.y ?? sampleElevation(x, z)) + 1.5) };
      if (at && !road && wanted('path') && within(bounds, points[i])) {
        const way = walker.find([at], goal, { reach: 1.5, radius: flat(at, goal) + 12, limit: 12_000, detour: flat(at, goal) * 1.6 + 14 });
        if (way.found) {
          const stop = walker.go(at, x, z, 99) ?? at;
          faults.push({ kind: 'detour', id: path.id, at: spot(stop), detail: `something stands here: ${beside(grid, stop)}` });
          at = way.found; stops.push(at); continue;
        }
        faults.push({ kind: 'path', id: path.id, at: spot(way.closest), detail: `no way on to ${spot(goal).join(', ')}: ${beside(grid, way.closest)}` });
      }
      at = walker.stand(x, z);
    }
  }
  /** Points of the paths around a place, nearest first, not the ones right beside it, and apart, as some lie in closed corners. */
  const around = (at: WorldCoord, from = 10, to = 80) => {
    const picked: WorldCoord[] = [];
    for (const { stop } of stops.map((stop) => ({ stop, far: flat(stop, at) })).filter(({ far }) => far > from && far < to).sort((a, b) => a.far - b.far)) {
      if (picked.length < 8 && picked.every((other) => Math.hypot(other.x - stop.x, other.z - stop.z, (other.y - stop.y) * 4) > 8)) picked.push(stop);
    }
    return picked;
  };

  /** Rooms that can be entered. A second door, such as one on a bridge, is reached through them. */
  const rooms = new Set<string>(), shut: { room: string; fault: Fault }[] = [];
  if (wanted('door')) for (const { spec, worldPos } of world.portals) {
    if (!within(bounds, worldPos) || LIFTED.has(spec.id)) continue;
    report.stage(`door ${spec.id}`); count('doors');
    const starts = around(worldPos, 10, 200);
    if (!starts.length) { count('doors far from any path'); continue; }
    const { found, closest, cells } = walker.find(starts, worldPos, { reach: 1.4, radius: flat(starts.at(-1)!, worldPos) + 45 });
    if (spec.status === 'ready' && found) rooms.add(spec.interiorSceneId);
    if (!found) shut.push({ room: spec.status === 'ready' ? spec.interiorSceneId : '', fault: { kind: 'door', id: `${spec.id}${spec.status === 'ready' ? ' (open)' : ''}`, at: spot(worldPos), detail: `closest ${spot(closest).join(', ')} after ${cells} cells` } });
  }

  for (const { room, fault } of shut) if (rooms.has(room)) count('doors reached through their room'); else faults.push(fault);

  // --- Sloped colliders: flights of stairs, ramps and climbing bridges. Those that touch make one climb. ---
  if (!wanted('climb')) return;
  const slopes = world.colliders.filter((box) => box.walkableTop && box.rampSlopeZ && Math.abs(box.rampSlopeZ) * box.halfD * 2 > 0.35 && within(bounds, { x: box.cx, z: box.cz }))
    .sort((a, b) => a.cy - b.cy);
  const ends = (box: ColliderBox): [low: WorldCoord, high: WorldCoord] => {
    const slope = box.rampSlopeZ!, at = (z: number, extra = 0): WorldCoord => ({ x: box.cx + (z + extra) * Math.sin(box.rotY), z: box.cz + (z + extra) * Math.cos(box.rotY), y: box.cy + box.halfH + z * slope });
    const up = Math.sign(slope);
    return [at(-up * box.halfD, -up * 0.5), at(up * box.halfD, up * 0.5)];
  };
  /** Where earlier climbs were reached: the next flight of the same stair starts from there. */
  const known: WorldCoord[] = [], missed: ColliderBox[] = [], tight: { high: WorldCoord; fault: Fault }[] = [];
  for (const box of slopes) {
    report.stage(`climb ${box.id}`);
    const [low, high] = ends(box), name = `${box.source ?? ''} ${box.id}`;
    if (/car|vehicle|truck|kerb|curb|road_bridge/i.test(name)) continue;
    count('climbs');
    // The rest of a stair that nobody can get onto says nothing new.
    if (missed.some((other) => other.source === box.source && Math.hypot(other.cx - box.cx, other.cz - box.cz) < 12)) { count('climbs beyond a missed one'); continue; }
    const middle: WorldCoord = { x: box.cx, z: box.cz, y: box.cy + box.halfH }, starts = [...around(middle, 4, 120), ...known.filter((at) => Math.hypot(at.x - middle.x, at.z - middle.z, at.y - middle.y) < 12).slice(-6)];
    if (!starts.length) { count('climbs far from any path'); continue; }
    const way = walker.find(starts, middle, { reach: 1.1, radius: Math.max(...starts.map((at) => flat(at, middle))) + 30, limit: 40_000 });
    if (!way.found) { missed.push(box); faults.push({ kind: 'climb', id: name, at: spot(middle), detail: `not reached; ${spot(low).join(', ')} up to ${spot(high).join(', ')}; closest ${spot(way.closest).join(', ')}` }); continue; }
    known.push(way.found);
    const top = walker.go(way.found, high.x, high.z, 0.7);
    if (top) known.push(top);
    if (!top || Math.abs(top.y - high.y) > 0.6) {
      const turnTop = walker.find([way.found], high, { reach: 1.7, radius: 14, limit: 3000 }).found;
      if (!turnTop) { faults.push({ kind: 'climb', id: name, at: spot(high), detail: `cannot go on at the top; foot ${spot(low).join(', ')}` }); continue; }
    }
    const c = Math.cos(box.rotY), s = Math.sin(box.rotY);
    const off = ({ x, z }: WorldCoord) => { const dx = x - box.cx, dz = z - box.cz; return Math.abs(dx * c - dz * s) > box.halfW || Math.abs(dx * s + dz * c) > box.halfD; };
    const start = top ?? high, door = world.portals.some(({ worldPos: p }) => flat(p, high) < 5 && Math.abs(p.y - high.y) < 1.5);
    if (!door) { const free = walker.room(start, off, 6); if (free < 6) tight.push({ high, fault: { kind: 'dead-end', id: name, at: spot(high), detail: `${free.toFixed(1)} m² at the top; foot ${spot(low).join(', ')}` } }); }
  }
  // Most of these are the middle of a longer stair.
  for (const { high, fault } of tight) if (!known.some((at) => flat(at, high) < 3 && at.y > high.y + 0.2 && at.y < high.y + 2.5)) faults.push(fault);
}
