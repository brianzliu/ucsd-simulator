import type { BuildingSpec, DoorPortalWorld, PathSpec } from '../types/world';
import { geoToWorld } from './projection';
import { BUILDINGS } from './campusData';
import { PRICE_WEST_FOUNTAIN_BASINS } from './priceCenterFountainData';
import { FOUNTAIN as REVELLE_FOUNTAIN } from './districts/revelle/landscape';
import { MESA_BRIDGE } from './districts/health/mesaBridge';
import { OCEANVIEW_BRIDGE } from './districts/marshall/oceanviewBridge';
import { POOLS } from './districts/warren/landscape';
import scrippsGrounds from './districts/sio/grounds.json';
import { distanceToRing, gapToRingBox, pointInRing, type Ring } from './northCampusClearance';

const CELL = 32;
/** Farthest distance the queries resolve; anything beyond reports as this value. */
export const CLEARANCE_REACH = 12;

/** Length of the clear walk kept in front of every door. */
const DOOR_APPROACH = 4.5;
/** Landing kept clear beyond each end of a crossing, where the curb ramp comes up, and its side flare. */
const CROSSING_LANDING = 4.5;
const RAMP_FLARE = 0.7;

interface Strip { ax: number; az: number; bx: number; bz: number; half: number; road: boolean; id: string }

/** Grid-indexed distances from outdoor objects to building outlines, doors and path edges. */
export class OutdoorClearance {
  private readonly rings = new Map<number, Ring[]>();
  private readonly strips = new Map<number, Strip[]>();
  private readonly crossings = new Map<number, Strip[]>();

  /** `solids` are further outlines that count as buildings, such as pools. */
  constructor(buildings: readonly BuildingSpec[], paths: readonly PathSpec[], private readonly doors: readonly DoorPortalWorld[],
    solids: readonly Ring[] = []) {
    for (const ring of solids) this.indexRing(ring);
    for (const building of buildings) {
      const centre = geoToWorld(building.coord, 0);
      const angle = building.rotationDeg * Math.PI / 180;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const local = (x: number, z: number): [number, number] => [centre.x + x * cos + z * sin, centre.z - x * sin + z * cos];
      if (building.height <= 0.45) continue;
      const { width, depth } = building;
      const outlines = building.footprint && building.footprint.length >= 3
        ? [building.footprint, ...building.additionalFootprints ?? []].map((points) => points.map((p): [number, number] => {
          const w = geoToWorld(p, 0);
          return [w.x, w.z];
        }))
        : [[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => local(x * width / 2, z * depth / 2))];
      for (const ring of outlines) this.indexRing(ring);
    }
    for (const path of paths) {
      if (!path.isElevatedTrack) {
        this.indexPath(path.id, path.points.map((p) => geoToWorld(p, 0)), path.widthMeters / 2, path.surface === 'asphalt');
      }
    }
    for (const path of paths) if (!path.road && !path.isElevatedTrack) this.indexCrossing(path);
    // Scripps drives and walks are authored outside the campus path list.
    for (const [road, lines] of [[true, scrippsGrounds.roads], [false, scrippsGrounds.walks]] as const) {
      for (const { points, width } of lines) this.indexPath('scripps_grounds', points.map(([x, z]) => ({ x, z })), width / 2, road);
    }
  }

  private indexPath(id: string, points: ReadonlyArray<{ x: number; z: number }>, half: number, road: boolean, into = this.strips): void {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      this.index(into, { ax: a.x, az: a.z, bx: b.x, bz: b.z, half, road, id },
        Math.min(a.x, b.x) - half, Math.min(a.z, b.z) - half, Math.max(a.x, b.x) + half, Math.max(a.z, b.z) + half);
    }
  }

  /** The clear zone of a crossing, or of a walk where it runs out to a kerb. */
  private indexCrossing(path: PathSpec): void {
    const line = path.points.map((p) => geoToWorld(p, 0)), half = path.widthMeters / 2 + RAMP_FLARE;
    const ends = [[line[0], line[1]], [line[line.length - 1], line[line.length - 2]]];
    if (path.crossing) this.indexPath(path.id, line, half, false, this.crossings);
    for (const [end, inner] of ends) {
      if (!path.crossing && this.toPath(end.x, end.z, true).distance > 2.5) continue;
      const length = Math.hypot(end.x - inner.x, end.z - inner.z) || 1;
      const tx = (end.x - inner.x) / length * CROSSING_LANDING, tz = (end.z - inner.z) / length * CROSSING_LANDING;
      const away = path.crossing ? 1 : -1;
      this.indexPath(path.id, [end, { x: end.x + tx * away, z: end.z + tz * away }], half, false, this.crossings);
    }
  }

  private indexRing(ring: Ring): void {
    const xs = ring.map(([x]) => x);
    const zs = ring.map(([, z]) => z);
    this.index(this.rings, ring, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs));
  }

  private key(cx: number, cz: number): number {
    return (cx + 2048) * 4096 + cz + 2048;
  }

  private index<T>(grid: Map<number, T[]>, item: T, minX: number, minZ: number, maxX: number, maxZ: number): void {
    for (let cx = Math.floor((minX - CLEARANCE_REACH) / CELL); cx <= Math.floor((maxX + CLEARANCE_REACH) / CELL); cx++) {
      for (let cz = Math.floor((minZ - CLEARANCE_REACH) / CELL); cz <= Math.floor((maxZ + CLEARANCE_REACH) / CELL); cz++) {
        const key = this.key(cx, cz);
        const bucket = grid.get(key);
        if (bucket) bucket.push(item);
        else grid.set(key, [item]);
      }
    }
  }

  private at<T>(grid: Map<number, T[]>, x: number, z: number): T[] {
    return grid.get(this.key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? [];
  }

  /** Metres to the nearest building or pool outline; negative inside. */
  toBuilding(x: number, z: number): number {
    let best = CLEARANCE_REACH;
    for (const ring of this.at(this.rings, x, z)) {
      if (gapToRingBox(x, z, ring) >= best) continue;
      const d = distanceToRing(x, z, ring);
      if (pointInRing(x, z, ring)) return -d;
      best = Math.min(best, d);
    }
    return best;
  }

  /** Metres to the nearest path edge and that path; negative on the paving. */
  toPath(x: number, z: number, roadsOnly = false): { distance: number; id?: string; road?: boolean; yaw: number } {
    let best: { distance: number; id?: string; road?: boolean; yaw: number } = { distance: CLEARANCE_REACH, yaw: 0 };
    for (const s of this.at(this.strips, x, z)) {
      if (roadsOnly && !s.road) continue;
      const dx = s.bx - s.ax;
      const dz = s.bz - s.az;
      const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1)));
      const px = s.ax + t * dx - x;
      const pz = s.az + t * dz - z;
      const distance = Math.hypot(px, pz) - s.half;
      // Yaw turns an object's +z front towards the path.
      if (distance < best.distance) best = { distance, id: s.id, road: s.road, yaw: Math.atan2(px, pz) };
    }
    return best;
  }

  /** Metres to the nearest crossing, curb ramp or walk mouth; negative inside its clear zone. */
  toCrossing(x: number, z: number): number {
    let best = CLEARANCE_REACH;
    for (const s of this.at(this.crossings, x, z)) {
      const dx = s.bx - s.ax, dz = s.bz - s.az;
      const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1)));
      best = Math.min(best, Math.hypot(s.ax + t * dx - x, s.az + t * dz - z) - s.half);
    }
    return best;
  }

  /** Metres to the nearest door or to the straight approach in front of it. */
  toDoor(x: number, z: number): number {
    let best = Infinity;
    for (const { worldPos, worldYawRad } of this.doors) {
      const dx = x - worldPos.x;
      const dz = z - worldPos.z;
      if (Math.max(Math.abs(dx), Math.abs(dz)) - DOOR_APPROACH >= best) continue;
      const out = Math.max(0, Math.min(DOOR_APPROACH, dx * Math.sin(worldYawRad) + dz * Math.cos(worldYawRad)));
      best = Math.min(best, Math.hypot(dx - out * Math.sin(worldYawRad), dz - out * Math.cos(worldYawRad)));
    }
    return best;
  }
}

/** Clearance against every campus building, pool, fountain, door and path. */
export function campusClearance(paths: readonly PathSpec[], doors: readonly DoorPortalWorld[]): OutdoorClearance {
  const { x, z, half } = REVELLE_FOUNTAIN;
  return new OutdoorClearance(BUILDINGS, paths, doors, [
    ...POOLS.map(({ ring }) => ring as Ring), MESA_BRIDGE, OCEANVIEW_BRIDGE,
    ...PRICE_WEST_FOUNTAIN_BASINS as Ring[],
    [[x - half, z - half], [x + half, z - half], [x + half, z + half], [x - half, z + half]],
  ]);
}
