import type { BuildingSpec } from '../../../types/world';
import { geoToWorld, worldToGeo } from '../../projection';

interface Survey {
  /** Main roof above the ground at the building origin, from USGS LiDAR. */
  height?: number;
  stories?: number;
  /** Main entrance in world metres and the way it faces. */
  door?: readonly [x: number, z: number, yaw: number];
  /** Outline read from the 2024 LiDAR where the mapped one was traced from plans. */
  ring?: ReadonlyArray<readonly [number, number]>;
  text?: string;
}

const [N, E, S] = [Math.PI, Math.PI / 2, 0];

const SURVEY: Record<string, Survey> = {
  osm_mandell_weiss_theatre_31819876: { height: 11.8, stories: 3, door: [-354.2, 1104.8, -2.61], text: 'La Jolla Playhouse’s 1983 proscenium house, in grey plaster and redwood.' },
  osm_mandell_weiss_forum_947605124: { height: 9.6, stories: 2, door: [-314.6, 1022.4, S], text: 'Antoine Predock’s thrust-stage theatre behind a mirrored wall in the eucalyptus grove.' },
  osm_sheila_and_hughes_potiker_theatre_335148528: { height: 12.8, stories: 3, door: [-303.6, 1070.7, -2.65], text: 'Black-box theatre and Jacobs Center for La Jolla Playhouse, with its box office and café plaza.' },
  osm_theodore_and_adele_shank_theatre_947605125: { height: 4.6, stories: 1, door: [-306.6, 968.9, N] },
  osm_molli_and_arthur_wagner_dance_buildi_31816001: { height: 7.2, stories: 2, door: [-232, 1027.9, 2.79], text: 'Dance studios strung along a tall curved wall in the grove.' },
  osm_pulse_1109903211: {
    height: 34, stories: 10, door: [-460.6, 915.6, 0.35],
    ring: [[-528.3, 903.9], [-479.3, 903.9], [-446.6, 891.6], [-442, 903], [-444.6, 910.6], [-476.5, 922.4], [-483, 922.8], [-531, 922.8], [-531, 905.6]],
  },
  osm_azad_1109903210: {
    height: 30.4, stories: 9, door: [-480.8, 964.6, E],
    ring: [[-532.3, 957], [-480, 956.8], [-479.9, 972], [-488, 972.5], [-488.4, 975.8], [-526, 975.9], [-531.5, 972.2]],
  },
  osm_survivance_1109903209: {
    height: 37.5, stories: 10, door: [-451.1, 1007.8, -2.81],
    ring: [[-533, 983.5], [-507, 983.5], [-507, 1004.4], [-464.8, 1003.5], [-441.4, 1011.6], [-430.9, 1019.2], [-410, 1022.5], [-420.2, 1032], [-426, 1047.5], [-444.9, 1057.4], [-482.2, 1029.5], [-531, 1030.5]],
  },
  eighth_theatre_tower: {
    door: [-384.7, 957.8, 0.74],
    ring: [[-459.3, 956], [-437.5, 956], [-437.5, 947.8], [-420.4, 948], [-387.8, 924.6], [-380.6, 927.5], [-372.2, 947.1], [-409.9, 980.9], [-433, 983], [-436, 975.8], [-452.6, 975.6], [-459, 971.3]],
  },
  osm_podemos_1078326952: {
    height: 53, stories: 17, door: [-390.4, 905, S],
    ring: [[-404.4, 849], [-357, 849], [-357, 900.5], [-375.5, 900.2], [-383.5, 904], [-397.2, 904], [-401.9, 896], [-412.6, 898.8], [-418.7, 884.6], [-414, 878.8], [-404.4, 875]],
  },
  osm_rec_gym_31842194: { height: 7.6, stories: 1, door: [-362, 475.8, N] },
  osm_central_utilities_building_31819982: { height: 10, stories: 2, door: [-142, 782.2, S], text: 'The campus central utilities plant: boilers, chillers and cogeneration.' },
  osm_bldg_39390499: { height: 8 },
  osm_bldg_39390497: { height: 8.5 },
  osm_bldg_39390496: { height: 26.4, stories: 1, text: 'Thermal energy storage tank of the central utilities plant.' },
  osm_bldg_892822220: { height: 4 },
  osm_bldg_651638363: { height: 7.5, stories: 1 },
  osm_409_university_center_31816327: { height: 6.6, stories: 1, door: [268, 214.7, 2.98] },
  osm_965_university_center_566764805: { height: 3.1, stories: 1, door: [291.5, 437.4, 0.13] },
  osm_ucsd_extended_studies_1125916343: { height: 27.4, stories: 7, door: [283.6, 1073, 3.1] },
  osm_rita_atkinson_residences_120908913: { height: 25.6, stories: 9, door: [227.8, 915.6, N] },
  osm_che_caf_collective_1468611685: { height: 2.8, stories: 1, door: [-160.2, 924.2, S] },
  osm_bldg_1382049857: { height: 3.4, ring: [[-514.4, 935], [-498.8, 935], [-498.8, 944.2], [-514.4, 944.2]], text: 'Meditation pavilion in the bamboo garden.' },
};

/** Corrects surveyed heights and outlines, and moves the main door to the authored entrance. */
export function withTheatreSurvey(spec: BuildingSpec): BuildingSpec {
  const survey = SURVEY[spec.id];
  if (!survey) return spec;
  const { height = spec.height, stories = spec.stories, door, ring, text } = survey;
  const next: BuildingSpec = { ...spec, height, stories, description: text ?? spec.description };
  if (ring) next.footprint = ring.map(([x, z]) => worldToGeo(x, z));
  if (!door || !spec.doorPortals.length) return next;
  const origin = geoToWorld(spec.coord, 0), turn = spec.rotationDeg * Math.PI / 180;
  const dx = door[0] - origin.x, dz = door[1] - origin.z;
  const localOffset: [number, number, number] = [dx * Math.cos(turn) - dz * Math.sin(turn), 0, dx * Math.sin(turn) + dz * Math.cos(turn)];
  return { ...next, doorPortals: spec.doorPortals.map((portal, i) => i ? portal : { ...portal, localOffset, facingYawRad: door[2] - turn }) };
}
