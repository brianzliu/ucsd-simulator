import type { BuildingSpec } from '../../../types/world';
import { geoToWorld } from '../../projection';
import { apartmentDoor } from './apartmentPlans';

/** Entrances in world metres, for mapped buildings whose generated door misses the authored one. */
const DOORS: Record<string, readonly [x: number, z: number, yaw: number]> = {
  osm_conrad_prebys_music_center_15074291: [297.6, 331.8, Math.PI / 2],
  osm_rya_1263054988: [440, 272.2, Math.PI],
  osm_vela_1263054989: [436.8, 451.2, -0.3],
  osm_lodge_585280407: [688.4, 366.8, -Math.PI / 2 - 0.36],
  osm_visual_arts_facility_building_1_31817636: [336, 191, Math.PI / 2],
  osm_visual_arts_facility_building_2_31843857: [313, 229.6, -Math.PI / 2],
  osm_visual_arts_facility_building_3_31842162: [328.3, 277.2, 0],
  osm_visual_arts_facility_building_3_31808118: [345.6, 272.8, 0],
  osm_visual_arts_facility_building_4_31841431: [358.8, 246.2, -1.15],
  osm_visual_arts_facility_building_5_31842117: [348.6, 199.7, -1.39],
  osm_visual_arts_facility_building_6_31839441: [373.7, 219.3, -1.72],
};

export function withPepperCanyonDoors(spec: BuildingSpec): BuildingSpec {
  const door = DOORS[spec.id] ?? (spec.footprint && apartmentDoor(spec.id, spec.footprint.map((corner) => { const { x, z } = geoToWorld(corner, 0); return [x, z] as const; })));
  if (!door || !spec.doorPortals.length) return spec;
  const origin = geoToWorld(spec.coord, 0), turn = spec.rotationDeg * Math.PI / 180;
  const dx = door[0] - origin.x, dz = door[1] - origin.z;
  const localOffset: [number, number, number] = [dx * Math.cos(turn) - dz * Math.sin(turn), 0, dx * Math.sin(turn) + dz * Math.cos(turn)];
  return { ...spec, doorPortals: spec.doorPortals.map((portal, i) => i ? portal : { ...portal, localOffset, facingYawRad: door[2] - turn }) };
}
