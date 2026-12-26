import type { BuildingSpec } from '../../../types/world';
import { geoToWorld } from '../../projection';

/** Real entrances in world metres, for mapped buildings whose generated door sits on a blank wall. */
const DOORS: Record<string, { x: number; z: number; yaw: number; lift?: number }> = {
  osm_main_gym_275171540: { x: -312.6, z: 442.8, yaw: Math.PI / 2 },
  osm_biology_31839879: { x: -329.2, z: 302.2, yaw: -Math.PI / 2 },
  // The tower opens on the upper walk, a storey above the sunken court.
  osm_humanities_social_sciences_31816208: { x: -377.4, z: 305.6, yaw: Math.PI, lift: 4.2 },
};

export function withMuirDoors(spec: BuildingSpec): BuildingSpec {
  const door = DOORS[spec.id];
  if (!door || !spec.doorPortals.length) return spec;
  const origin = geoToWorld(spec.coord, 0), turn = spec.rotationDeg * Math.PI / 180;
  const dx = door.x - origin.x, dz = door.z - origin.z;
  const localOffset: [number, number, number] = [
    dx * Math.cos(turn) - dz * Math.sin(turn), door.lift ?? 0, dx * Math.sin(turn) + dz * Math.cos(turn)];
  return { ...spec, doorPortals: spec.doorPortals.map((portal, i) => i ? portal : { ...portal, localOffset, facingYawRad: door.yaw - turn }) };
}
