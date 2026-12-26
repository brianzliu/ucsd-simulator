import type { PathSpec } from '../types/world';
import { worldToGeo } from './projection';
import alignments from './roadAlignments.json';

interface RoadRecord {
  name: string;
  width: number;
  class: string;
  lanes?: number;
  oneWay?: boolean;
  concrete?: boolean;
  bridges?: Array<[number, number]>;
  /** x, z pairs in world metres. */
  points: number[];
}

const ROADS = alignments.roads as unknown as Record<string, RoadRecord>;
const DROPPED = new Set(alignments.dropped as string[]);

function toPath(id: string, record: RoadRecord): PathSpec {
  const points = [];
  for (let i = 0; i < record.points.length; i += 2) points.push(worldToGeo(record.points[i], record.points[i + 1]));
  const { class: roadClass, lanes, oneWay, concrete, bridges } = record;
  return { id, name: record.name, surface: 'asphalt', widthMeters: record.width, points,
    road: { class: roadClass, lanes, oneWay, concrete, bridges } };
}

/**
 * Replaces each road's simplified polyline with its smoothed full-resolution centreline and measured
 * width, drops second copies of the same street, and adds carriageways the source list lacked.
 */
export function alignRoads(paths: PathSpec[]): PathSpec[] {
  const known = new Set(paths.map(({ id }) => id));
  return [
    ...paths.filter(({ id }) => !DROPPED.has(id)).map((path) => ROADS[path.id] ? toPath(path.id, ROADS[path.id]) : path),
    ...Object.entries(ROADS).filter(([id]) => !known.has(id)).map(([id, record]) => toPath(id, record)),
  ];
}
