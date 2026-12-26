/** Campus paths compiled for things that travel along them. */
import type { PathSpec } from '../types/world';
import { geoToWorld } from '../world/projection';

export interface RoutePoint {
  x: number;
  z: number;
}

export interface CompiledRoute {
  id: string;
  widthMeters: number;
  isElevatedTrack: boolean;
  points: RoutePoint[];
  segLengths: number[];
  totalLength: number;
}

export function compileRoute(path: PathSpec): CompiledRoute {
  const points = path.points.map((p) => {
    const w = geoToWorld(p, 0);
    return { x: w.x, z: w.z };
  });
  const segLengths: number[] = [];
  let totalLength = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const len = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].z - points[i].z);
    segLengths.push(len);
    totalLength += len;
  }
  return {
    id: path.id,
    widthMeters: path.widthMeters,
    isElevatedTrack: Boolean(path.isElevatedTrack),
    points,
    segLengths,
    totalLength: Math.max(totalLength, 1),
  };
}

export function sampleRoute(
  route: CompiledRoute,
  distanceAlong: number
): { x: number; z: number; dirX: number; dirZ: number; segIndex: number; segT: number } {
  const d = Math.max(0, Math.min(route.totalLength, distanceAlong));
  let accum = 0;
  for (let i = 0; i < route.segLengths.length; i++) {
    const segLen = route.segLengths[i];
    if (d <= accum + segLen || i === route.segLengths.length - 1) {
      const t = segLen > 1e-4 ? (d - accum) / segLen : 0;
      const a = route.points[i];
      const b = route.points[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz) || 1;
      return {
        x: a.x + dx * t,
        z: a.z + dz * t,
        dirX: dx / len,
        dirZ: dz / len,
        segIndex: i,
        segT: t,
      };
    }
    accum += segLen;
  }
  const p = route.points[0];
  return { x: p.x, z: p.z, dirX: 0, dirZ: 1, segIndex: 0, segT: 0 };
}
