import type { BuildingSpec } from '../../../types/world';
import { geoToWorld } from '../../projection';

/** Entrances read from the photographs (or the modelled door), in world metres; beacons stand clear of the wall. */
const DOORS: Record<string, readonly { x: number; z: number; yaw: number }[]> = {
  solis_hall: [{ x: -209.3, z: 29.8, yaw: -Math.PI / 2 }],
  osm_student_services_center_31842124: [{ x: 163.3, z: 291.7, yaw: -Math.PI / 2 + 0.162 }],
  osm_ida_and_cecil_green_faculty_club_7201001: [{ x: -191.8, z: 246.6, yaw: 0 }],
  osm_career_services_center_31819178: [{ x: -24.8, z: 296.2, yaw: Math.PI }],
  osm_student_health_services_31802320: [{ x: -33.6, z: 224.6, yaw: 0 }],
  osm_student_center_139958506: [{ x: -204.6, z: 446, yaw: Math.PI / 2 }],
  osm_stage_room_at_the_pub_99148767: [{ x: -186.3, z: 458.2, yaw: -Math.PI / 2 }],
  osm_international_center_west_31842522: [{ x: -97.9, z: 426.2, yaw: Math.PI * 0.75 }],
};

/** Moves mapped doors from generated positions onto the modelled entrances. */
export function withCentralDoors(spec: BuildingSpec): BuildingSpec {
  const doors = DOORS[spec.id];
  if (!doors) return spec;
  const origin = geoToWorld(spec.coord, 0), turn = spec.rotationDeg * Math.PI / 180;
  return {
    ...spec,
    doorPortals: spec.doorPortals.map((portal, i) => {
      const door = doors[i];
      if (!door) return portal;
      const dx = door.x - origin.x, dz = door.z - origin.z;
      return {
        ...portal, facingYawRad: door.yaw - turn,
        localOffset: [dx * Math.cos(turn) - dz * Math.sin(turn), 0, dx * Math.sin(turn) + dz * Math.cos(turn)] as [number, number, number],
      };
    }),
  };
}
