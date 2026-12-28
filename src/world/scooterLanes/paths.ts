import type { PathSpec } from '../../types/world';
import { geoToWorld, worldToGeo } from '../projection';
import site from './lanes.json';

export interface Lane {
  id: string; name: string; width: number;
  /** The painted middle, from north to south. */
  line: number[][];
  /** The east edge of Ridge Walk, and how far east the concrete crossings reach. */
  walk: number; east: number;
  /** Concrete crossings, and zones of white bars from their outer end inwards, as z. */
  crossings: number[][]; bars: number[][];
  /** Planted strips between Ridge Walk and the lane, as z. */
  beds: number[][];
}
export const LANES: readonly Lane[] = site.lanes;

/** Where the Sixth lane has crossed Muir Lane and meets the bike path of the Sun God site. */
export const MUIR_CROSSING = [[-276.95, 150.6], [-276.4, 161], [-276.4, 170]] as const;

/** Mapped cycle paths that riders keep to and walkers leave free. The Sun God site brings its own. */
const CYCLE_PATHS = /^(sungod_bike_|osm_cycleway_(558904229|366188240|1481026549|1020111575|1080688221|1323022440)\b)/;

/** Adds the lanes beside Ridge Walk. They keep plants, lamps and furniture away, but index.ts draws them. */
export function withScooterLanes(paths: readonly PathSpec[]): PathSpec[] {
  return [
    ...paths.map((path) => CYCLE_PATHS.test(path.id) ? { ...path, wheels: true } : path),
    ...LANES.map(({ id, name, width, line }): PathSpec => ({
      id: `scooter_lane_${id}`, name, surface: 'asphalt_walk', widthMeters: width, onPaving: true, wheels: true,
      points: (id === 'sixth' ? [...line, MUIR_CROSSING[1]] : line).map(([x, z]) => worldToGeo(x, z)),
    })),
  ];
}

/**
 * The way of someone who rides the whole of Ridge Walk: the lanes, the bike path past Sun God Lawn, and the shared
 * paving between them. Only the crowd uses it, so it is not on the map.
 */
export function ridgeRide(paths: readonly PathSpec[]): PathSpec {
  const mapped = (id: string) => paths.find((path) => path.id === id)!.points.map((point) => geoToWorld(point)).map(({ x, z }) => [x, z]);
  const lane = (id: string) => mapped(`scooter_lane_${id}`), near = ([x, z]: number[]) => Math.hypot(x + 265.8, z - 220) < 8;
  const main = mapped('sungod_bike_main'), west = mapped('sungod_bike_west'), last = west[west.length - 1][1];
  const line = [
    ...lane('marshall'), [-284.6, -26], [-285, -8], [-283, 8], ...lane('sixth'), ...main.slice(1, main.findIndex(near) + 1), ...west,
    ...mapped('ridge_walk').filter(([, z]) => z > last + 6 && z < 478), ...lane('revelle'), ...lane('urey'),
  ];
  return { id: 'ridge_ride', name: 'Ridge Walk by scooter', surface: 'asphalt_walk', widthMeters: 2.6, onPaving: true, wheels: true, points: line.map(([x, z]) => worldToGeo(x, z)) };
}
