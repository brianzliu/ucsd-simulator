import type { BuildingSpec } from '../types/world';
import { worldToGeo } from './projection';
import trace from './seventhSurvey.json';

type SurveyPoint = [number, number];

export const SEVENTH_SURVEY = trace.buildings;

export const SEVENTH_SUPERSEDED = new Set([
  'osm_village_east_building_1_180765923', // Same facility as the stable seventh_tower ID.
  'osm_village_east_building_5_180765919', // Part of Thornmint's campus survey outline.
]);

function entryOnSurveyedFacade(ring: number[][], approach: number[]) {
  const area = ring.reduce((signed, [x, z], index) => {
    const [nx, nz] = ring[(index + 1) % ring.length];
    return signed + x * nz - nx * z;
  }, 0);
  const nearest = ring.flatMap(([x, z], index) => {
    const [nx, nz] = ring[(index + 1) % ring.length];
    const dx = nx - x;
    const dz = nz - z;
    const length = Math.hypot(dx, dz);
    if (length < 2.65) return [];
    const endMargin = Math.min(1.40 / length, 0.46);
    const t = Math.min(1 - endMargin, Math.max(endMargin,
      ((approach[0] - x) * dx + (approach[1] - z) * dz) / (length * length)
    ));
    const door: SurveyPoint = [x + t * dx, z + t * dz];
    const normal: SurveyPoint = [Math.sign(area) * dz / length, -Math.sign(area) * dx / length];
    const side = (approach[0] - door[0]) * normal[0] + (approach[1] - door[1]) * normal[1];
    return [{ door, normal, distance: Math.hypot(door[0] - approach[0], door[1] - approach[1]) + (side < 0 ? 8 : 0) }];
  }).sort((a, b) => a.distance - b.distance)[0];
  return nearest;
}

const placements = new Map(SEVENTH_SURVEY.map((building) => [building.id,
  entryOnSurveyedFacade(building.ring, building.approach)]));

export function seventhDoor(id: string) {
  return placements.get(id);
}

const records = new Map(SEVENTH_SURVEY.map((building) => [building.id, building]));

export function updateSeventhBuilding(spec: BuildingSpec): BuildingSpec {
  const record = records.get(spec.id);
  const placement = seventhDoor(spec.id);
  if (!record || !placement) return spec;
  const xs = record.ring.map(([x]) => x);
  const zs = record.ring.map(([, z]) => z);
  const maxX = Math.max(...xs), minX = Math.min(...xs);
  const maxZ = Math.max(...zs), minZ = Math.min(...zs);
  const x = (maxX + minX) / 2, z = (maxZ + minZ) / 2;
  const { door, normal } = placement;
  const facingYawRad = Math.atan2(normal[0], normal[1]);
  const localOffset: [number, number, number] = [
    door[0] - x + normal[0] * 1.05, 0, door[1] - z + normal[1] * 1.05,
  ];
  const facility = record.kind === 'market' ? 'The Market at Seventh (Chaparral)' : record.name;
  return {
    ...spec,
    name: facility,
    shortName: record.kind === 'bistro' ? 'The Bistro' : record.name,
    district: 'seventh',
    coord: worldToGeo(x, z),
    rotationDeg: 0,
    width: maxX - minX,
    depth: maxZ - minZ,
    height: record.heightM,
    heightSource: 'ucsd_lidar',
    stories: record.levels,
    osmId: spec.id === 'seventh_tower' ? 'way/180765923' : spec.osmId,
    footprint: record.ring.map(([x, z]) => worldToGeo(x, z)),
    omitGenericRoofEquipment: true,
    doorPortals: [{
      id: spec.doorPortals[0]?.id ?? spec.id + '_main',
      buildingId: spec.id,
      label: facility + ' Entrance',
      localOffset,
      facingYawRad,
      interiorSceneId: spec.doorPortals[0]?.interiorSceneId ?? spec.id + '_interior',
      spawnPointId: spec.doorPortals[0]?.spawnPointId ?? 'main_foyer',
      status: spec.doorPortals[0]?.status ?? 'coming_soon',
    }],
    description: record.kind === 'bistro' ? 'Dining hall on the Strand at Seventh College.'
      : record.kind === 'market' ? 'Seventh College market and community facilities.'
        : `Seventh College residence, campus facility ${record.caan}.`,
  };
}
