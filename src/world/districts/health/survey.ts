import type { BuildingSpec } from '../../../types/world';
import { geoToWorld } from '../../projection';

interface Survey {
  /** Roof height above the ground at the building origin, from the 2014 USGS LiDAR. */
  height?: number;
  stories?: number;
  /** Main entrance in world metres and the way it faces. */
  door?: readonly [x: number, z: number, yaw: number, floorY?: number];
}

const [N, E, S, W] = [Math.PI, Math.PI / 2, 0, -Math.PI / 2];

const SURVEY: Record<string, Survey> = {
  osm_leichtag_family_foundation_biomedica_31819120: { height: 21.3, stories: 5, door: [50.9, 524.1, E] },
  osm_biomedical_sciences_building_31842565: { height: 24, stories: 5, door: [122.8, 597.8, W] },
  osm_wongavery_library_42854054: { height: 10.2, stories: 2, door: [39.6, 642, W] },
  osm_cellular_and_molecular_medicine_east_31818522: { height: 13.6, stories: 3, door: [4, 503, E] },
  osm_medical_teaching_31840070: { height: 17, stories: 4, door: [206.1, 634.3, S] },
  osm_medical_education_and_telemedicine_b_130101300: { height: 13.2, stories: 3, door: [248, 665.2, N, -2.6] },
  osm_skaggs_school_of_pharmacy_and_pharma_103615499: { height: 19.2, stories: 4, door: [184.3, 733.3, 1.39] },
  osm_biomedical_research_facility_ii_brf__103615500: { height: 26.8, stories: 5, door: [228.3, 735.3, W] },
  osm_stein_clinical_research_15068156: { height: 23.2, stories: 4, door: [346, 586, S] },
  osm_central_research_services_facility_362880551: { height: 12.6, stories: 2, door: [144.2, 858.6, E] },
  osm_school_of_medicine_building_1_31844239: { height: 6, stories: 1, door: [330.6, 663.1, N] },
  osm_school_of_medicine_building_2_31816463: { height: 6, stories: 1, door: [327.7, 649.7, S] },
  osm_school_of_medicine_building_4_31818737: { height: 6, stories: 1, door: [342.6, 688.8, W] },
  osm_medical_genetics_31816878: { height: 6, stories: 1, door: [356.8, 641.7, W] },
  osm_jacobs_medical_center_370126090: { height: 60.5, stories: 10, door: [1012, 358.9, 4.1] },
  osm_the_john_m_and_sally_b_thornton_hosp_31842883: { height: 19.8, stories: 3, door: [1163.9, 320.4, 2.53] },
  osm_sulpizio_cardiovascular_center_332225880: { height: 26.5, stories: 5, door: [1109.6, 259.8, 0.67] },
  osm_bldg_725275235: { height: 5, stories: 1 },
  osm_perlman_ambulatory_care_center_31841369: { height: 13, stories: 2, door: [1197.4, 313.6, 3.76] },
  osm_altman_clinical_and_translational_re_8725479: { height: 24, stories: 5, door: [1000.3, 251.5, 0.6] },
  osm_campus_point_parking_structure_6729677: { height: 9, stories: 3, door: [1176.8, 138.4, 0.6] },
  osm_va_medical_center_449875234: { height: 41, stories: 7, door: [501, 691, S] },
  osm_bldg_1036043050: { height: 7, stories: 1 },
  osm_spinal_cord_injury_building_39337936: { height: 12, stories: 2 },
  osm_guava_964484490: { door: [289.6, 768, W] },
  osm_holly_964484491: { door: [271, 811, W] },
  osm_jacaranda_964484492: { door: [263.7, 838, W] },
  osm_laurel_964484494: { door: [237.5, 856, W] },
  osm_magnolia_964484493: { door: [271, 852.3, N] },
  osm_kalmia_964484495: { door: [248, 843, S] },
  osm_spinal_cord_injury_building_1294794937: { height: 11, stories: 2, door: [608.6, 709.5, S] },
  osm_east_campus_office_building_370126097: { height: 13, stories: 3, door: [960.4, 497.2, 3.74] },
  osm_east_campus_utility_plant_455148510: { height: 8, stories: 2, door: [1101.8, 492.6, 3.76] },
};

/** Corrects surveyed heights and moves the main door to the authored entrance. */
export function withHealthSurvey(spec: BuildingSpec): BuildingSpec {
  const survey = SURVEY[spec.id];
  if (!survey) return spec;
  const { height = spec.height, stories = spec.stories, door } = survey;
  if (!door || !spec.doorPortals.length) return { ...spec, height, stories };
  const origin = geoToWorld(spec.coord, 0), turn = spec.rotationDeg * Math.PI / 180;
  const dx = door[0] - origin.x, dz = door[1] - origin.z;
  const localOffset: [number, number, number] = [dx * Math.cos(turn) - dz * Math.sin(turn), 0, dx * Math.sin(turn) + dz * Math.cos(turn)];
  return { ...spec, height, stories, doorPortals: spec.doorPortals.map((portal, i) => i ? portal : { ...portal, localOffset, floorY: door[3], facingYawRad: door[2] - turn }) };
}
