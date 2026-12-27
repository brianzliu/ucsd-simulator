import type { BuildingSpec, GeoCoord } from '../../../types/world';
import { geoToWorld, worldToGeo } from '../../projection';

type Points = readonly (readonly [x: number, z: number])[];
interface Survey {
  name?: string;
  /** Main roof above the ground at the building's centre, from the 2014 USGS point cloud. */
  height?: number;
  stories?: number;
  /** Modelled entrance in world metres, and the direction it faces (0 south, PI/2 east). `lift` raises it onto a terrace. */
  door?: readonly [x: number, z: number, yaw: number, lift?: number];
  /** Campus survey outlines missing from the source footprint, in world metres. */
  parts?: readonly Points[];
}
const N = Math.PI, S = 0, E = Math.PI / 2, W = -Math.PI / 2;

/** Surveyed heights, entrances and missing wings for the north campus. */
const SURVEY: Record<string, Survey> = {
  erc_earth_hall: { name: 'Earth Hall South', height: 11, stories: 4, door: [-494, -427, W + 0.12] },
  erc_great_hall: { name: 'ERC Great Hall', height: 13.6, stories: 2, door: [-395.6, -322.4, -(N - 0.25)] },
  osm_earth_hall_31839732: { name: 'Earth Hall North', height: 11, stories: 4, door: [-494.6, -487.8, W] },
  osm_africa_hall_31840682: { height: 11, stories: 4, door: [-535.6, -553.4, E] },
  osm_asia_hall_1122460200: { height: 11, stories: 4, door: [-536, -514.6, E] },
  osm_europe_hall_1122460201: { height: 11, stories: 4, door: [-536.2, -476.8, E] },
  osm_latin_america_hall_1122460202: { height: 11, stories: 4, door: [-536.6, -438.1, E] },
  osm_north_america_hall_1122460203: { height: 11, stories: 4, door: [-536.6, -399.7, E] },
  osm_middle_east_hall_31842387: { height: 11, stories: 4, door: [-457.7, -486, E] },
  osm_oceania_hall_31843296: { height: 11, stories: 4, door: [-456.8, -432, E] },
  osm_geneva_hall_8749222: { height: 11.1, stories: 4, door: [-405.1, -490, W] },
  osm_kathmandu_hall_628638102: { height: 11.1, stories: 4, door: [-404.4, -422, W] },
  osm_cuzco_hall_628638101: { height: 11.1, stories: 4, door: [-400.8, -385, W] },
  osm_asante_hall_628638100: { height: 11.1, stories: 4, door: [-394.6, -345, W] },
  osm_mesa_verde_hall_15011371: { height: 11.1, stories: 4, door: [-357, -528.2, N] },
  osm_caf_ventanas_15010844: { height: 10, stories: 1, door: [-505.4, -546, -0.53, 2.75] },
  osm_erc_administration_6036434: { height: 10, stories: 3, door: [-415, -537.7, S] },
  osm_middle_earth_lounge_15035254: { height: 3.5, stories: 1, door: [-510.1, -457.6, W] },
  osm_erc_laundry_east_1122512042: { height: 3.1, stories: 1, door: [-397.3, -457.8, W] },
  osm_erc_laundry_south_31842197: { height: 3.7, stories: 1, door: [-512, -390.5, N] },
  osm_bldg_31841387: { name: 'School of Global Policy and Strategy', height: 11.5, stories: 3 },
  osm_bldg_31840140: { name: 'Robinson Building Complex', height: 6.5, stories: 2 },
  osm_robinson_auditorium_31808835: { height: 5.3, stories: 1, door: [-311.5, -337.5, -Math.PI / 4] },
  osm_institute_of_the_americas_31817981: { height: 9.8, stories: 3, door: [-327.8, -459, W] },
  osm_gildred_latin_american_studies_31817670: { height: 6.9, stories: 2, door: [-347, -475.9, S] },
  osm_copley_international_conference_cent_31819984: { height: 6.9, stories: 2, door: [-347, -442.4, N] },
  osm_wells_fargo_hall_15054707: {
    height: 22.1, stories: 5, door: [-346, -636.3, S],
    parts: [[[-437.8, -651.3], [-418.4, -651.6], [-408.5, -653.3], [-376, -655.5], [-376, -634.3], [-411, -633.8], [-413.8, -636.2], [-419.4, -635.9], [-427.9, -640.5]]],
  },
  rady_otterson: {
    height: 17.9, stories: 4, door: [-325, -629.5, W],
    parts: [[[-384.8, -616.9], [-362.2, -622.8], [-356.3, -622.8], [-351.9, -620.8], [-338.3, -613.4], [-322, -604.4], [-306.9, -595.9], [-302.8, -596.9], [-299.9, -588.3], [-301.3, -588], [-294.8, -568], [-332.9, -588.9], [-359.1, -602.8]]],
  },
  osm_san_diego_supercomputer_center_4736608: {
    height: 17.5, stories: 5, door: [-163.2, -366.5, E, 1.7],
    parts: [[[-193.6, -361.2], [-193.6, -401.6], [-217.4, -401.5], [-217.2, -390], [-211.1, -390], [-206.3, -383.2], [-217.3, -383.1], [-217.1, -370.3], [-212, -370.3], [-211.9, -361.4], [-249.6, -361.1], [-249.3, -333.2], [-193.1, -333.8]],
      [[-217.7, -397.3], [-226, -401.8], [-268.3, -392.4], [-266.3, -383.6], [-245.8, -387.3], [-245.7, -383], [-238.9, -383.2], [-239, -388.9], [-223.9, -392.3], [-217.7, -394.7]]],
  },
  osm_sanford_consortium_for_regenerative__289500542: { height: 19.8, stories: 4, door: [-598, -902, S, 4.9] },
  osm_torrey_pines_center_south_18938148: { height: 12, stories: 3, door: [-492.4, -993.2, 0.71] },
  osm_torry_pines_center_north_31839388: { name: 'Torrey Pines Center North', height: 13, stories: 4 },
  osm_spanos_athletic_performance_center_31842998: { name: 'Spanos Training Facility', height: 4.4, stories: 1, door: [-250.9, -950, E] },
  osm_spanos_athletic_performance_center_640363497: { height: 7, stories: 1, door: [-258.4, -1003.9, S] },
  osm_bldg_31844744: { name: 'Salk Institute North Laboratory', height: 13.2, stories: 4 },
  osm_bldg_31839360: { name: 'Salk Institute South Laboratory', height: 13.2, stories: 4 },
  osm_bldg_31842306: { name: 'Salk Institute North East Building', height: 10, stories: 2 },
  osm_bldg_31844209: { name: 'Salk Institute South East Building', height: 10, stories: 2 },
  hopkins_parking: { height: 11, door: [-212.4, -318.8, W] },
  osm_pangea_parking_structure_165682124: { height: 8.5, stories: 3, door: [-457.8, -367.4, E] },
};

const SOCIAL_SCIENCES: Points = [[-261.2, -367.7], [-272.3, -367.2], [-272.1, -330.6], [-270.4, -330.3], [-269.8, -299.9], [-268.7, -299.9], [-268.3, -269.7], [-266.4, -265.6], [-223.9, -265.5], [-223.8, -276.6], [-248.9, -276.9], [-257.2, -276.4], [-257.4, -286.5], [-250.8, -286.5], [-250.8, -289.8], [-257.6, -289.8], [-257.6, -299.9], [-250.6, -300.2], [-224, -301.3], [-226.1, -312.2], [-250.2, -306.8], [-258.8, -306.6], [-258.8, -330.3], [-249.4, -330.4], [-249.6, -361.1], [-258.1, -361.6], [-258, -347.7], [-257.9, -337.2], [-260.5, -337.2]];
const geo = (points: Points): GeoCoord[] => points.map(([x, z]) => worldToGeo(x, z));

/** Buildings in the campus survey that OpenStreetMap's extract left out. */
export const NORTH_BUILDINGS: BuildingSpec[] = [{
  id: 'social_sciences_building', name: 'Social Sciences Building', shortName: 'SSB', district: 'seventh', coord: worldToGeo(-262, -316.6),
  width: 48.6, depth: 102.2, height: 16.8, rotationDeg: 0, stories: 5, style: 'stucco_modern', primaryColor: 0xd9d6cb, accentColor: 0xaca797, glassColor: 0x4d5d63,
  footprint: geo(SOCIAL_SCIENCES), heightSource: 'usgs_lidar', omitGenericRoofEquipment: true,
  doorPortals: [{
    id: 'social_sciences_building_main', buildingId: 'social_sciences_building', label: 'Social Sciences Building Entrance', localOffset: [-10.8, 0, -28.4], facingYawRad: W,
    interiorSceneId: 'social_sciences_building_interior', spawnPointId: 'main_foyer', status: 'coming_soon',
  }],
  description: 'Faculty offices and classrooms on Ridge Walk by Gwathmey Siegel, with two stair-ended wings facing Hopkins Drive.',
}];

export function withNorthSurvey(spec: BuildingSpec): BuildingSpec {
  const survey = SURVEY[spec.id];
  if (!survey) return spec;
  const { name = spec.name, height = spec.height, stories = spec.stories, door, parts } = survey;
  const next: BuildingSpec = { ...spec, name, height, stories, ...parts && { additionalFootprints: [...spec.additionalFootprints ?? [], ...parts.map(geo)] } };
  if (!door) return next;
  const origin = geoToWorld(spec.coord, 0), turn = spec.rotationDeg * Math.PI / 180, dx = door[0] - origin.x, dz = door[1] - origin.z;
  const localOffset: [number, number, number] = [dx * Math.cos(turn) - dz * Math.sin(turn), door[3] ?? 0, dx * Math.sin(turn) + dz * Math.cos(turn)];
  return { ...next, doorPortals: spec.doorPortals.map((portal, i) => i ? portal : { ...portal, localOffset, facingYawRad: door[2] - turn }) };
}
