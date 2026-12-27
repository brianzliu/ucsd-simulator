import type { BuildingSpec } from '../../../../types/world';
import { geoToWorld } from '../../../projection';

/** Doors as drawn: position on the building's turned grid (origin, degrees), and the direction they face on it. */
interface Door { u: number; v: number; face: '+u' | '-u' | '+v' | '-v'; turn: number; origin?: { x: number; z: number } }
const CANYON_VISTA = { x: 408.32, z: -308.63 };
const DOORS: Record<string, Door> = {
  osm_brennan_hall_31816254: { u: -26.2, v: 2.6, face: '+v', turn: 44.74 },
  osm_black_hall_31818990: { u: -42.6, v: -9, face: '+v', turn: 44.82 },
  osm_goldberg_hall_31839247: { u: -5.8, v: -36.5, face: '-v', turn: 44.45 },
  osm_douglas_hall_31818467: { u: -7.9, v: -19.4, face: '-u', turn: 44.18 },
  osm_bates_hall_31817939: { u: -8, v: 17.3, face: '+v', turn: 44.31 },
  osm_brown_hall_31817687: { u: 14.6, v: 18.2, face: '+v', turn: 44.72 },
  osm_stewart_hall_31817117: { u: 19, v: -6.2, face: '+u', turn: 45.06 },
  osm_frankfurter_hall_31819503: { u: -9.4, v: -21, face: '-v', turn: 44.15 },
  osm_harlan_hall_31819997: { u: 26.4, v: -6.47, face: '+u', turn: 44.04 },
  osm_warren_student_activity_center_31808533: { u: 5, v: -10.7, face: '-v', turn: 44.52 },
  // The marketplace doors under the red sign, on the lower plaza.
  osm_canyon_vista_restaurant_439620065: { u: 7.6, v: -15.4, face: '+u', turn: 45.39, origin: CANYON_VISTA },
  osm_canyon_vista_administration_building_31818563: { u: -1.2, v: 17.9, face: '+v', turn: 45.39, origin: CANYON_VISTA },
};
const HEADING = { '+v': 0, '+u': Math.PI / 2, '-v': Math.PI, '-u': -Math.PI / 2 };

export function withWarrenHousingDoors(spec: BuildingSpec): BuildingSpec {
  const door = DOORS[spec.id];
  if (!door || !spec.doorPortals.length) return spec;
  const centre = geoToWorld(spec.coord, 0), { x: ox, z: oz } = door.origin ?? centre, a = door.turn * Math.PI / 180, turn = spec.rotationDeg * Math.PI / 180;
  const dx = ox + door.u * Math.cos(a) - door.v * Math.sin(a) - centre.x, dz = oz + door.u * Math.sin(a) + door.v * Math.cos(a) - centre.z;
  const localOffset: [number, number, number] = [dx * Math.cos(turn) - dz * Math.sin(turn), 0, dx * Math.sin(turn) + dz * Math.cos(turn)];
  return { ...spec, doorPortals: spec.doorPortals.map((portal, i) => i ? portal : { ...portal, localOffset, facingYawRad: HEADING[door.face] - a - turn }) };
}
