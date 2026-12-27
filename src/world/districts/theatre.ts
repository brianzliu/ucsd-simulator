import type { FacadeContext } from './facadeKit';
import type { DistrictModule } from './index';
import { wagnerDance } from './theatre/dance';
import { forum, shank } from './theatre/forum';
import { azad, pavilion, podemos, pulse, sankofa, survivance } from './theatre/eighth';
import { compact } from './theatre/compact';
import { cheCafe, ritaAtkinson } from './theatre/homes';
import { theatreLandscape } from './theatre/landscape';
import { potiker } from './theatre/potiker';
import { extendedStudies } from './theatre/extended';
import { centralUtilities, recGym, satellitePlant, storageTank, switchingStation, towersNorth, towersSouth } from './theatre/support';
import { university409, university965 } from './theatre/universityCenter';
import { weiss } from './theatre/weiss';

/** Runs each builder, then folds its small meshes together. */
const merged = (facades: DistrictModule['facades']): DistrictModule['facades'] => Object.fromEntries(
  Object.entries(facades).map(([id, build]) => [id, (context: FacadeContext) => {
    const result = build(context);
    compact(context.batch.group);
    return result;
  }]),
);

/** Theatre District, Eighth College and the support buildings around the core campus. */
export const theatre: DistrictModule = {
  id: 'theatre',
  facades: merged({
    osm_mandell_weiss_theatre_31819876: weiss,
    osm_mandell_weiss_forum_947605124: forum,
    osm_sheila_and_hughes_potiker_theatre_335148528: potiker,
    osm_theodore_and_adele_shank_theatre_947605125: shank,
    osm_molli_and_arthur_wagner_dance_buildi_31816001: wagnerDance,
    osm_pulse_1109903211: pulse,
    osm_azad_1109903210: azad,
    osm_survivance_1109903209: survivance,
    eighth_theatre_tower: sankofa,
    osm_podemos_1078326952: podemos,
    osm_bldg_1382049857: pavilion,
    osm_rec_gym_31842194: recGym,
    osm_central_utilities_building_31819982: centralUtilities,
    osm_bldg_39390499: towersNorth,
    osm_bldg_39390497: towersSouth,
    osm_bldg_39390496: storageTank,
    osm_bldg_892822220: switchingStation,
    osm_bldg_651638363: satellitePlant,
    osm_409_university_center_31816327: university409,
    osm_965_university_center_566764805: university965,
    osm_ucsd_extended_studies_1125916343: extendedStudies,
    osm_rita_atkinson_residences_120908913: ritaAtkinson,
    osm_che_caf_collective_1468611685: cheCafe,
  }),
  buildLandscape: theatreLandscape,
};
