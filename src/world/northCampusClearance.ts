import type { BuildingSpec, GeoCoord, PathSpec } from '../types/world';
import { geoToWorld, worldToGeo } from './projection';
import { isNorthCampusCorridor } from './northCampusSpines';

export type Ring = Array<[number, number]>;

interface Box { minX: number; minZ: number; maxX: number; maxZ: number }
const boxes = new WeakMap<Ring, Box>();

/** Outlines are not changed once made, so their bounds are kept. */
function boxOf(ring: Ring): Box {
  let box = boxes.get(ring);
  if (!box) {
    box = { minX: Infinity, minZ: Infinity, maxX: -Infinity, maxZ: -Infinity };
    for (const [x, z] of ring) {
      box.minX = Math.min(box.minX, x); box.maxX = Math.max(box.maxX, x);
      box.minZ = Math.min(box.minZ, z); box.maxZ = Math.max(box.maxZ, z);
    }
    boxes.set(ring, box);
  }
  return box;
}

/** At most the distance to the outline, for skipping far ones. Zero inside its bounds. */
export function gapToRingBox(x: number, z: number, ring: Ring): number {
  const { minX, minZ, maxX, maxZ } = boxOf(ring);
  return Math.max(0, minX - x, x - maxX, minZ - z, z - maxZ);
}

export function pointInRing(x: number, z: number, ring: Ring): boolean {
  const { minX, minZ, maxX, maxZ } = boxOf(ring);
  if (x < minX || x > maxX || z < minZ || z > maxZ) return false;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j], ax = a[0], az = a[1], bx = b[0], bz = b[1];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

export function distanceToRing(x: number, z: number, ring: Ring): number {
  return nearestOnRing(x, z, ring).d;
}

function nearestOnRing(x: number, z: number, ring: Ring): { d: number; px: number; pz: number } {
  let best = Infinity, nearX = x, nearZ = z;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], b = ring[i], ax = a[0], az = a[1], dx = b[0] - ax, dz = b[1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const px = ax + dx * t, pz = az + dz * t;
    const squared = (x - px) * (x - px) + (z - pz) * (z - pz);
    if (squared < best) { best = squared; nearX = px; nearZ = pz; }
  }
  return { d: Math.sqrt(best), px: nearX, pz: nearZ };
}

function ringArea(ring: Ring): number {
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i];
    const [bx, bz] = ring[(i + 1) % ring.length];
    area += ax * bz - bx * az;
  }
  return Math.abs(area) / 2;
}

/**
 * Near-rectangular footprints are collided as one oriented box (see
 * buildPolygonColliders); use that box so paths and trees clear what the
 * player actually bumps into.
 */
function colliderRing(b: BuildingSpec, center: { x: number; z: number }, ring: Ring): Ring {
  const rad = b.rotationDeg * Math.PI / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const local = ring.map(([x, z]) => {
    const rx = x - center.x;
    const rz = z - center.z;
    return [rx * c - rz * s, rx * s + rz * c] as [number, number];
  });
  const minX = Math.min(...local.map(([x]) => x));
  const maxX = Math.max(...local.map(([x]) => x));
  const minZ = Math.min(...local.map(([, z]) => z));
  const maxZ = Math.max(...local.map(([, z]) => z));
  const fill = ringArea(ring) / Math.max(1, (maxX - minX) * (maxZ - minZ));
  if (ring.length > 5 && fill < 0.76) return ring;
  return ([[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]] as Ring).map(([lx, lz]) =>
    [center.x + lx * c + lz * s, center.z - lx * s + lz * c] as [number, number]);
}

/** World-space building collision outlines for the north corridor (tree, path and planting exclusion). */
export function corridorBuildingRings(buildings: readonly BuildingSpec[]): Ring[] {
  const rings: Ring[] = [];
  const geoRing = (points: readonly GeoCoord[]): Ring => points.map((p) => {
    const w = geoToWorld(p, 0);
    return [w.x, w.z];
  });
  for (const b of buildings) {
    if (b.height <= 0.45) continue; // grade-level podium: the quad itself
    const c = geoToWorld(b.coord, 0);
    if (!isNorthCampusCorridor(c.x, c.z)) continue;
    if (b.footprint && b.footprint.length >= 3) {
      rings.push(colliderRing(b, c, geoRing(b.footprint)));
      for (const extra of b.additionalFootprints ?? []) rings.push(geoRing(extra));
      if (b.upperVolume) rings.push(geoRing(b.upperVolume.footprint));
    } else {
      const rad = b.rotationDeg * Math.PI / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      rings.push([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => {
        const lx = sx * b.width / 2;
        const lz = sz * b.depth / 2;
        return [c.x + lx * cos + lz * sin, c.z - lx * sin + lz * cos] as [number, number];
      }));
    }
  }
  return rings;
}

function simplify(points: Array<{ x: number; z: number }>, tolerance: number): Array<{ x: number; z: number }> {
  if (points.length < 3) return points;
  const a = points[0];
  const b = points[points.length - 1];
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dz) || 1;
  let worst = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const d = Math.abs((points[i].x - a.x) * dz - (points[i].z - a.z) * dx) / len;
    if (d > worst) { worst = d; index = i; }
  }
  if (worst <= tolerance) return [a, b];
  return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)];
}

const CONFORMED_SURFACES = new Set<PathSpec['surface']>(['concrete', 'asphalt_walk']);

/**
 * Walkways mapped in OSM or traced from imagery often run through, or hug,
 * the building volumes the simulator actually models. Cut the parts that lie
 * inside a facade and slide ribbons that touch one outward so the ribbon edge
 * clears the wall. Displacement fades out at free ends so entrance stubs still
 * reach their door. Roads, stairs, bridges and signature paving are untouched.
 */
export function conformPathsToBuildings(paths: PathSpec[], buildings: readonly BuildingSpec[]): PathSpec[] {
  const rings = corridorBuildingRings(buildings);
  const bounds = rings.map((ring) => ({
    minX: Math.min(...ring.map(([x]) => x)), maxX: Math.max(...ring.map(([x]) => x)),
    minZ: Math.min(...ring.map(([, z]) => z)), maxZ: Math.max(...ring.map(([, z]) => z)),
  }));
  const candidates = (x: number, z: number, reach: number): number[] => {
    const out: number[] = [];
    for (let i = 0; i < rings.length; i++) {
      const b = bounds[i];
      if (x >= b.minX - reach && x <= b.maxX + reach && z >= b.minZ - reach && z <= b.maxZ + reach) out.push(i);
    }
    return out;
  };
  const insideWall = (x: number, z: number) => candidates(x, z, 0).some((i) =>
    pointInRing(x, z, rings[i]) && distanceToRing(x, z, rings[i]) > 0.45);

  const result: PathSpec[] = [];
  for (const path of paths) {
    const eligible = CONFORMED_SURFACES.has(path.surface) && !path.stairs && !path.isElevatedTrack && !path.crossing;
    const world = path.points.map((p) => geoToWorld(p, 0));
    if (!eligible || !world.some((p) => isNorthCampusCorridor(p.x, p.z))) {
      result.push(path);
      continue;
    }
    const samples: Array<{ x: number; z: number }> = [world[0]];
    for (let i = 1; i < world.length; i++) {
      const a = world[i - 1];
      const b = world[i];
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z)));
      for (let k = 1; k <= n; k++) samples.push({ x: a.x + (b.x - a.x) * k / n, z: a.z + (b.z - a.z) * k / n });
    }
    const touches = samples.some((p) => candidates(p.x, p.z, 2.4).some((i) =>
      pointInRing(p.x, p.z, rings[i]) || distanceToRing(p.x, p.z, rings[i]) < 2.4));
    if (!touches) {
      result.push(path);
      continue;
    }
    const runs: Array<Array<{ x: number; z: number }>> = [];
    let run: Array<{ x: number; z: number }> = [];
    for (const p of samples) {
      if (insideWall(p.x, p.z)) {
        if (run.length >= 2) runs.push(run);
        run = [];
      } else run.push(p);
    }
    if (run.length >= 2) runs.push(run);
    const clear = Math.min(path.widthMeters / 2, 1.15) + 0.45;
    let piece = 0;
    for (const original of runs) {
      let cur = original.map((p) => ({ ...p }));
      for (let iter = 0; iter < 2; iter++) {
        cur = cur.map((p, i) => {
          let best: { d: number; px: number; pz: number; inside: boolean } | null = null;
          for (const ri of candidates(p.x, p.z, clear)) {
            const near = nearestOnRing(p.x, p.z, rings[ri]);
            if (near.d <= clear && (!best || near.d < best.d)) best = { ...near, inside: pointInRing(p.x, p.z, rings[ri]) };
          }
          if (!best) return p;
          const nx = p.x - best.px;
          const nz = p.z - best.pz;
          const len = Math.hypot(nx, nz);
          if (len < 1e-6) return p;
          const fade = Math.min(1, Math.min(i, cur.length - 1 - i) / 4);
          const push = Math.min(1.6, best.inside ? clear + best.d : clear - best.d) * fade;
          const dir = best.inside ? -1 : 1;
          return { x: p.x + dir * nx / len * push, z: p.z + dir * nz / len * push };
        });
      }
      const smooth = cur.map((p, i) => i === 0 || i === cur.length - 1 ? p : {
        x: (cur[i - 1].x + 2 * p.x + cur[i + 1].x) / 4,
        z: (cur[i - 1].z + 2 * p.z + cur[i + 1].z) / 4,
      });
      const points = simplify(smooth, 0.3);
      if (points.length < 2 || Math.hypot(points[points.length - 1].x - points[0].x,
        points[points.length - 1].z - points[0].z) < 1.2) continue;
      result.push({ ...path, id: piece === 0 ? path.id : `${path.id}~${piece}`, points: points.map((p) => worldToGeo(p.x, p.z)) });
      piece++;
    }
  }
  return result;
}
