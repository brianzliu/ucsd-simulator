import type { BuildingSpec } from '../../../types/world';
import { geoToWorld } from '../../projection';
import { sampleElevation } from '../../terrain';
import { fleetDoor } from './fleetPlan';

interface Correction {
  /** Roof above the main entrance, metres, from the 2014 USGS point cloud unless noted. */
  height: number;
  stories: number;
  /** Main door in world metres and the direction it faces (0 south, PI/2 east). `y` only for raised entrances. */
  door?: { x: number; z: number; yaw: number; y?: number };
}

const SOUTH = 0;
const SURVEY: Record<string, Correction> = {
  galbraith_hall: { height: 13.7, stories: 3, door: { x: -307.8, z: 773, yaw: Math.PI } },
  osm_mayer_hall_295142027: { height: 14.6, stories: 4, door: { x: -274.7, z: 648, yaw: -Math.PI / 2 } },
  osm_bonner_hall_295155737: { height: 11, stories: 3, door: { x: -266, z: 596, yaw: SOUTH } },
  osm_64_degrees_331424980: { height: 9.6, stories: 1 },
  osm_revelle_commons_295142030: { height: 5.8, stories: 1, door: { x: -442.3, z: 744, yaw: SOUTH } },
  osm_sixty_four_north_399594735: { height: 5.7, stories: 1 },
  osm_pacific_hall_31818239: { height: 28.5, stories: 6, door: { x: -440, z: 596, yaw: SOUTH } },
  osm_natural_science_building_295142031: { height: 27.4, stories: 5, door: { x: -467.5, z: 663.8, yaw: SOUTH } },
  // Opened in 2018, after the lidar flight: height from floor counts in photographs.
  osm_tata_hall_for_the_sciences_821246683: { height: 26, stories: 5, door: { x: -391, z: 536.2, yaw: SOUTH, y: 16.6 } },
  osm_argo_hall_295142029: { height: 17.5, stories: 6, door: { x: -350, z: 735.9, yaw: Math.PI / 2 } },
  osm_blake_hall_295154441: { height: 12.5, stories: 4, door: { x: -370.7, z: 706.2, yaw: SOUTH } },
  osm_keeling_apartments_north_tower_331423269: { height: 33, stories: 10 },
  osm_keeling_apartments_south_tower_331423272: { height: 27.5, stories: 8 },
  osm_keeling_apartments_west_bar_331423271: { height: 18, stories: 5 },
  osm_atlantis_hall_31841606: { height: 11.5, stories: 4, door: fleetDoor('osm_atlantis_hall_31841606') },
  osm_beagle_hall_31842191: { height: 10.8, stories: 4, door: fleetDoor('osm_beagle_hall_31842191') },
  osm_challenger_hall_31842540: { height: 11.1, stories: 4, door: fleetDoor('osm_challenger_hall_31842540') },
  osm_discovery_hall_31838973: { height: 11.4, stories: 4, door: fleetDoor('osm_discovery_hall_31838973') },
  osm_meteor_hall_31844551: { height: 11.6, stories: 4, door: fleetDoor('osm_meteor_hall_31844551') },
  osm_galathea_hall_31843384: { height: 11.4, stories: 4, door: fleetDoor('osm_galathea_hall_31843384') },
  osm_housing_dining_and_hospitality_admin_331459770: { height: 16, stories: 4 },
  osm_south_parking_structure_587047714: { height: 16, stories: 5, door: { x: 21.5, z: 852.4, yaw: SOUTH, y: -6.6 } },
};

/** Surveyed heights and doors for Revelle buildings whose generated values do not match the real ones. */
export function updateRevelleBuilding(spec: BuildingSpec): BuildingSpec {
  const survey = SURVEY[spec.id];
  if (!survey) return spec;
  const { height, stories, door } = survey;
  const [portal, ...rest] = spec.doorPortals ?? [];
  if (!door || !portal) return { ...spec, height, stories };
  const origin = geoToWorld(spec.coord), turn = spec.rotationDeg * Math.PI / 180;
  const [dx, dz] = [door.x - origin.x, door.z - origin.z];
  return {
    ...spec, height, stories,
    doorPortals: [{
      ...portal,
      localOffset: [dx * Math.cos(turn) - dz * Math.sin(turn), door.y === undefined ? 0 : door.y - sampleElevation(door.x, door.z),
        dx * Math.sin(turn) + dz * Math.cos(turn)],
      facingYawRad: door.yaw - turn,
    }, ...rest],
  };
}
