import type { PathSpec } from '../types/world';
import { geoToWorld, worldToGeo } from './projection';
import alignments from './walkAlignments.json';

/** Per walk: a hash of the source line it was made from, then one x, z list in world metres per piece. */
const WALKS = alignments.walks as unknown as Record<string, [hash: string, ...pieces: number[][]]>;

/** Identifies a path's line and width, so a stale record is never used for a path edited since. */
export function walkHash(path: PathSpec): string {
  let hash = Math.round(path.widthMeters * 100);
  for (const point of path.points) {
    const { x, z } = geoToWorld(point, 0);
    for (const v of [x, z]) hash = Math.imul(hash ^ Math.round(v * 10), 0x01000193) >>> 0;
  }
  return hash.toString(36);
}

/** Replaces each walk's simplified polyline with its smoothed line. A walk cut by a building becomes several pieces. */
export function alignWalks(paths: PathSpec[]): PathSpec[] {
  return paths.flatMap((path) => {
    const record = path.road ? undefined : WALKS[path.id];
    if (!record || record[0] !== walkHash(path)) return [path];
    return (record.slice(1) as number[][]).map((flat, piece) => {
      const points = [];
      for (let i = 0; i < flat.length; i += 2) points.push(worldToGeo(flat[i], flat[i + 1]));
      return { ...path, id: piece ? `${path.id}~part${piece}` : path.id, points };
    });
  });
}

/**
 * Turns a mapped crossing that never reaches the middle of a modelled road back into plain pavement. These are
 * sidewalks carried over a driveway that is not modelled, where the stripes would lie along the kerb of the street.
 */
export function settleCrossings(paths: PathSpec[]): PathSpec[] {
  const roads = paths.filter((p) => p.road).map((p) => p.points.map((c) => geoToWorld(c, 0)));
  return paths.map((path) => {
    if (!path.crossing) return path;
    const line = path.points.map((c) => geoToWorld(c, 0));
    const meets = roads.some((road) => road.some((b, i) => i > 0 && line.some((q, k) => k > 0 && distanceBetween(line[k - 1], q, road[i - 1], b) < 1)));
    return meets ? path : { ...path, crossing: undefined };
  });
}

type Point = { x: number; z: number };
function distanceBetween(a: Point, b: Point, c: Point, d: Point): number {
  const side = (p: Point, q: Point, r: Point) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
  if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return 0;
  const near = (p: Point, q: Point, r: Point) => {
    const dx = q.x - p.x, dz = q.z - p.z;
    const t = Math.max(0, Math.min(1, ((r.x - p.x) * dx + (r.z - p.z) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(r.x - p.x - dx * t, r.z - p.z - dz * t);
  };
  return Math.min(near(a, b, c), near(a, b, d), near(c, d, a), near(c, d, b));
}

/** The two paths mapped over the Mesa Housing bridge, and the eastings between which its deck carries them. */
const BRIDGED = new Set(['osm_cycleway_686467315', 'osm_footway_1419204507']), DECK = [990.2, 1166.3] as const;

/** Leaves out the stretch on the bridge, which would otherwise be drawn on the canyon floor. */
export function cutAtBridge(paths: PathSpec[]): PathSpec[] {
  return paths.flatMap((path) => {
    if (!BRIDGED.has(path.id)) return [path];
    const line = path.points.map((c) => geoToWorld(c, 0)), sides = [[], []] as Point[][];
    line.forEach((p, i) => {
      if (p.x < DECK[0]) sides[0].push(p);
      if (p.x > DECK[1]) sides[1].push(p);
      const q = line[i + 1];
      if (q) DECK.forEach((x, k) => { if ((p.x - x) * (q.x - x) < 0) sides[k].push({ x, z: p.z + (q.z - p.z) * (x - p.x) / (q.x - p.x) }); });
    });
    return sides.map((side, k) => ({ ...path, id: k ? `${path.id}~east` : path.id, points: side.map((p) => worldToGeo(p.x, p.z)) }));
  });
}
