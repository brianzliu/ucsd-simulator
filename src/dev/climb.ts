/** Real campus stairs, and someone to walk them: the player under held keys, or a passer-by on a path of their own. */
import * as THREE from 'three';
import { Corridor } from '../game/crowd/corridor';
import { Walker } from '../game/crowd/walker';
import { Person } from '../game/people/person';
import type { ColliderSpatialHash } from '../game/physics';
import { GEISEL_LIBRARY_WALK_STAIRS } from '../world/geiselSite';
import marshall from '../world/marshallSite.json';
import { EAST_FLIGHT } from '../world/priceCenter/plaza';

/** From the foot of the stairs to the top, in world metres. */
export interface Flight {
  low: [number, number]; high: [number, number];
  /** Level ground in line with the top, where it is not the usual run-up. */
  landing?: number;
}

const middle = ([a, b]: number[][]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
/** `aside` keeps clear of a rail down the middle. */
const between = (low: string, high: string, aside = 0): Flight => {
  const find = (id: string) => marshall.flights.find((f) => f.id === id)!;
  const a = middle(find(low).low), b = middle(find(high).top), length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const x = (-(b[1] - a[1]) / length) * aside, z = ((b[0] - a[0]) / length) * aside;
  return { low: [a[0] + x, a[1] + z], high: [b[0] + x, b[1] + z] };
};
const { west } = GEISEL_LIBRARY_WALK_STAIRS;

export function campusFlights(): Record<string, Flight> {
  return {
    marshall_market: between('goody_terrace_lower', 'goody_terrace_upper'),
    marshall_grand_stair: between('grand_stair_lower', 'grand_stair_upper', 0.95),
    geisel_library_walk: { low: [...west.foot], high: [...west.top] },
    price_center_stairs: { low: [EAST_FLIGHT.foot[0], EAST_FLIGHT.foot[2]], high: [EAST_FLIGHT.head[0], EAST_FLIGHT.head[2]] },
  };
}

/** Start and end of a trip, with some level ground before the first step. */
export function trip({ low, high, landing = 1.6 }: Flight, down: boolean): { from: [number, number]; to: [number, number]; yaw: number; length: number } {
  const [a, b] = down ? [high, low] : [low, high], before = down ? landing : 1.6, after = Math.min(0.3, down ? 0.3 : landing);
  const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz), ux = dx / length, uz = dz / length;
  return {
    from: [a[0] - ux * before, a[1] - uz * before], to: [b[0] + ux * after, b[1] + uz * after],
    yaw: Math.atan2(dx, dz), length: length + before + after,
  };
}

/** A passer-by with a clear path from one point to another. */
export function climber(from: [number, number], to: [number, number], height: number, grid: ColliderSpatialHash, id = 'climber', pace = 1.35): Walker {
  // The path goes on a little, as walkers turn round before the end of one.
  const near = Math.hypot(to[0] - from[0], to[1] - from[1]), length = near + 1.2;
  to = [from[0] + ((to[0] - from[0]) * length) / near, from[1] + ((to[1] - from[1]) * length) / near];
  const points = [from, to].map(([x, z]) => ({ x, z }));
  const way = new Corridor({ id, widthMeters: 1.2, isElevatedTrack: false, points, segLengths: [length], totalLength: length }, grid);
  const walker = new Walker({
    id, role: 'student', position: { x: 0, y: 0, z: 0 }, yaw: 0, speedMps: pace, waypointIndex: 0, shirtColor: 0, backpackColor: 0,
  }, new Person(id, {}), way, pace, () => 0.5, grid);
  walker.place(from[0], from[1], height, Math.atan2(to[0] - from[0], to[1] - from[1]));
  return walker;
}

export const alone = (grid: ColliderSpatialHash) => ({ grid, others: [], player: null, playerHead: new THREE.Vector3() });
