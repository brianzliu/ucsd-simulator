import type { BuildingSpec } from '../../../types/world';
import { geoToWorld } from '../../projection';
import survey from './survey.json';

/** Roof height above the ground, then the main door as x, z and the way it faces (scripts/east_side/doors.py). */
const SURVEY = survey as unknown as Record<string, readonly [height: number, x?: number, z?: number, yaw?: number]>;

/** Corrects estimated heights and moves the main door to the front of the authored building. */
export function withEastSideSurvey(spec: BuildingSpec): BuildingSpec {
  const known = SURVEY[spec.id];
  if (!known) return spec;
  const [height, x, z, yaw = 0] = known, stories = Math.max(1, Math.round(height / 3.8));
  if (x === undefined || z === undefined || !spec.doorPortals.length) return { ...spec, height, stories };
  const origin = geoToWorld(spec.coord, 0), turn = spec.rotationDeg * Math.PI / 180, dx = x - origin.x, dz = z - origin.z;
  const localOffset: [number, number, number] = [dx * Math.cos(turn) - dz * Math.sin(turn), 0, dx * Math.sin(turn) + dz * Math.cos(turn)];
  return { ...spec, height, stories, doorPortals: spec.doorPortals.map((portal, i) => i ? portal : { ...portal, localOffset, facingYawRad: yaw - turn }) };
}
