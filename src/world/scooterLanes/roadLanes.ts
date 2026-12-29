import type { PathSpec } from '../../types/world';
import type { XZ } from '../drape';
import { geoToWorld, worldToGeo } from '../projection';
import type { Paint } from './paint';
import site from './roadLanes.json';

/**
 * One-way bicycle lanes against both kerbs of a street: green asphalt between a concrete gutter and a white line, with
 * a cyclist and an arrow in the direction of traffic. roadLanes.json gives them in metres along the road, read from the aerial
 * photograph: `solid` green, green `blocks` where cars and buses cross, `bright` fields beside a junction, and `bare`
 * stretches that have only the white line.
 */

type Spans = number[][];
interface Side { solid?: Spans; blocks?: Spans; bright?: Spans; bare?: Spans; marks: number[] }
interface StreetLanes {
  /** Width of the green, and of the gutter between it and the kerb. */
  width: number; kerb: number;
  /** Distance to a second white line on the side of the cars. */
  buffer?: number;
  /** The stretch that people ride round and round. */
  ride: number[];
  right: Side; left: Side;
  /** Crosswalks the map leaves out, with how far they lag per metre to the right, and speed tables with white angles. */
  zebra?: Spans; chevrons?: number[];
}
export const ROAD_LANES = site as Record<string, StreetLanes>;
/** Where the middle line of a street changes from one broken line to two. */
const BROKEN_CENTRE_TO: Record<string, number> = { scholars_drive_north: 250 };

const TEAL = 0x376656, BRIGHT = 0x7fbf5a, GUTTER = 0x9d998d, WHITE = 0xe4e4de;
const EDGE = 0.12, BLOCK = 1.35, PITCH = 3.7;

/** A road by distance along it and metres to the right of its middle. */
class Course {
  private readonly line: XZ[];
  private readonly s: number[] = [0];
  constructor(path: PathSpec) {
    this.line = path.points.map((point) => geoToWorld(point)).map(({ x, z }): XZ => [x, z]);
    for (let i = 1; i < this.line.length; i++) this.s.push(this.s[i - 1] + Math.hypot(this.line[i][0] - this.line[i - 1][0], this.line[i][1] - this.line[i - 1][1]));
  }

  private middle(s: number): XZ {
    let low = 1, high = this.line.length - 1;
    while (low < high) { const mid = (low + high) >> 1; if (this.s[mid] < s) low = mid + 1; else high = mid; }
    const [a, b] = [this.line[low - 1], this.line[low]], t = (s - this.s[low - 1]) / (this.s[low] - this.s[low - 1] || 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }

  /** The way it runs, evened out over a few metres so that bends stay round. */
  heading(s: number): XZ {
    const a = this.middle(s - 3), b = this.middle(s + 3), length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  }

  /** How far along and how far right of the middle a point is, if it lies beside the road. */
  nearest(x: number, z: number): { s: number; aside: number } | null {
    let best = 100, found: { s: number; aside: number } | null = null;
    for (let i = 1; i < this.line.length; i++) {
      const [ax, az] = this.line[i - 1], ex = this.line[i][0] - ax, ez = this.line[i][1] - az, length = Math.hypot(ex, ez) || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / length ** 2)), px = x - ax - ex * t, pz = z - az - ez * t, far = px * px + pz * pz;
      if (far < best) { best = far; found = t === 0 && i === 1 || t === 1 && i === this.line.length - 1 ? null : { s: this.s[i - 1] + t * length, aside: (pz * ex - px * ez) / length }; }
    }
    return found;
  }

  readonly at = (s: number, aside: number): XZ => {
    const [x, z] = this.middle(s), [dx, dz] = this.heading(s);
    return [x - dz * aside, z + dx * aside];
  };
}

/** Lets the road shader leave the edge lines to this module. */
export function withRoadLanes(path: PathSpec): PathSpec {
  const lanes = ROAD_LANES[path.id];
  return lanes && path.road ? { ...path, road: { ...path.road, bikeLanes: lanes.width + lanes.kerb + (lanes.buffer ?? 0), brokenCentreTo: BROKEN_CENTRE_TO[path.id] } } : path;
}

/** `fields` takes the coloured asphalt and the gutters, `paint` the white. */
export function paintRoadLanes(fields: Paint, paint: Paint, paths: readonly PathSpec[]): void {
  for (const [id, lanes] of Object.entries(ROAD_LANES)) {
    const path = paths.find((candidate) => candidate.id === id);
    if (!path) continue;
    const course = new Course(path), half = path.widthMeters / 2, outer = half - lanes.kerb, inner = outer - lanes.width, middle = (outer + inner) / 2;
    for (const way of [1, -1] as const) {
      const { solid = [], blocks = [], bright = [], bare = [], marks } = way > 0 ? lanes.right : lanes.left;
      const band = (to: Paint, [from, end]: number[], a: number, b: number) => to.ribbon(course.at, from, end, way * a, way * b);
      fields.use(GUTTER);
      for (const span of [...solid, ...blocks, ...bright, ...bare]) band(fields, span, outer, half);
      fields.use(TEAL, 0.45);
      for (const span of solid) band(fields, span, inner, outer);
      for (const [from, to] of blocks) for (let s = from; s + BLOCK <= to + 0.05; s += PITCH) band(fields, [s, s + BLOCK], inner, outer);
      fields.use(BRIGHT, 0.15);
      for (const span of bright) band(fields, span, inner, outer);
      paint.use(WHITE);
      const edges = lanes.buffer ? [inner, inner - lanes.buffer] : [inner];
      for (const edge of edges) {
        for (const span of [...solid, ...bright, ...bare]) band(paint, span, edge - EDGE, edge);
        for (const [from, to] of blocks) for (let s = from; s + BLOCK <= to + 0.05; s += PITCH) band(paint, [s, s + BLOCK], edge - EDGE, edge);
      }
      for (const s of marks) {
        const [dx, dz] = course.heading(s), ahead: XZ = [dx * way, dz * way];
        paint.cyclist(course.at(s, way * middle), ahead).arrow(course.at(s + way * 3.4, way * middle), ahead);
      }
      for (const s of lanes.chevrons ?? []) for (const side of [-1, 1]) {
        const [dx, dz] = course.heading(s);
        paint.chevron(course.at(s + side * 3.1, way * inner / 2), [dx * way, dz * way]);
      }
    }
    paint.use(WHITE);
    for (const [s, lag] of lanes.zebra ?? []) for (let u = -half + 0.7; u < half - 0.4; u += 1.2) {
      paint.ribbon((along, aside) => course.at(along + lag * aside, aside), s - 1.5, s + 1.5, u - 0.28, u + 0.28, 1.5);
    }
  }
}

/** Half of a bus with its mirrors, and a little air. */
const BUS_ROOM = 1.4;

/** Moves the points of a closed bus route in from the kerb, off the bicycle lanes. */
export function clearRoadLanes(paths: readonly PathSpec[], points: readonly XZ[]): XZ[] {
  const n = points.length, roads = Object.entries(ROAD_LANES).flatMap(([id, { width, kerb }]) => {
    const path = paths.find((candidate) => candidate.id === id);
    return path ? [{ course: new Course(path), most: path.widthMeters / 2 - kerb - width - BUS_ROOM }] : [];
  });
  return points.map(([x, z], i) => {
    const a = points[(i + n - 1) % n], b = points[(i + 1) % n], length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    for (const { course, most } of roads) {
      const near = course.nearest(x, z);
      if (!near) continue;
      const { s, aside } = near, [dx, dz] = course.heading(s), way = (dx * (b[0] - a[0]) + dz * (b[1] - a[1])) / length;
      if (Math.abs(way) > 0.94 && aside * way > most && aside * way < most + 3) return course.at(s, Math.sign(way) * most);
    }
    return [x, z];
  });
}

/** Down one lane of a street and back up the other, turning across the road at both ends. Only the crowd uses these. */
export function roadRides(paths: readonly PathSpec[]): PathSpec[] {
  return Object.entries(ROAD_LANES).flatMap(([id, { ride: [from, to], width, kerb }]) => {
    const path = paths.find((candidate) => candidate.id === id);
    if (!path) return [];
    const course = new Course(path), aside = path.widthMeters / 2 - kerb - width / 2, line: XZ[] = [];
    for (let s = from; s <= to; s += 3) line.push(course.at(s, aside));
    const turn = (s: number, way: 1 | -1) => { for (let a = 15; a < 180; a += 15) line.push(course.at(s + way * aside * Math.sin(a * Math.PI / 180), way * aside * Math.cos(a * Math.PI / 180))); };
    turn(to, 1);
    for (let s = to; s >= from; s -= 3) line.push(course.at(s, -aside));
    turn(from, -1);
    line.push(line[0]);
    return [{ id: `lane_ride_${id}`, name: `${path.name} bicycle lanes`, surface: 'asphalt_walk' as const, widthMeters: width, onPaving: true, wheels: true, points: line.map(([x, z]) => worldToGeo(x, z)) }];
  });
}
