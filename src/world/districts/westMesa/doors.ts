import type { BuildingSpec } from '../../../types/world';
import { geoToWorld } from '../../projection';

/** The mapped marker fell inside the western offices; it now stands before their middle door. World metres. */
const DOORS: Record<string, readonly [x: number, z: number, yaw: number]> = {
  osm_environmental_management_facility_31841960: [733.8, -210, -Math.PI / 2],
};

export function withWestMesaDoors(spec: BuildingSpec): BuildingSpec {
  const door = DOORS[spec.id];
  if (!door) return spec;
  const origin = geoToWorld(spec.coord, 0), turn = spec.rotationDeg * Math.PI / 180, dx = door[0] - origin.x, dz = door[1] - origin.z;
  const localOffset: [number, number, number] = [dx * Math.cos(turn) - dz * Math.sin(turn), 0, dx * Math.sin(turn) + dz * Math.cos(turn)];
  return { ...spec, doorPortals: spec.doorPortals.map((portal, i) => i ? portal : { ...portal, localOffset, facingYawRad: door[2] - turn }) };
}
