import sculpt from '../terrainSculpt.json';
import { groundAsl } from '../districts/sio/kit';
import type { PlanPoint } from '../districts/facadeKit';

const corridor = (id: string): PlanPoint[] => {
  const feature = sculpt.features.find((item) => item.id === id) as { points?: number[][] } | undefined;
  return (feature?.points ?? []).map(([x, z]) => [x, z]);
};

/** The steep trail from the gliderport to Black's Beach, and the paved road from La Jolla Farms. Both are graded in terrainSculpt.json. */
export const TRAIL = corridor('gliderport-black-beach-trail');
export const ACCESS_ROAD = corridor('blacks-beach-way');

/** Metres from a polyline. */
export function toLine(line: readonly PlanPoint[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, az] = line[i], dx = line[i + 1][0] - ax, dz = line[i + 1][1] - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

/** Easting where the beach climbs to this height above the sea. */
export function beachX(z: number, asl: number): number {
  let x = -1580;
  while (x < -1200 && groundAsl(x, z) < asl) x += 0.5;
  return x;
}
