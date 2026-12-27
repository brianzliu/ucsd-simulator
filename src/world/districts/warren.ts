import type { DistrictModule } from './index';
import { annexes } from './warren/annexes';
import { atkinson } from './warren/atkinson';
import { cse } from './warren/cse';
import { designInnovation } from './warren/designInnovation';
import { engineeringTwo } from './warren/engineeringTwo';
import { canyonview } from './warren/canyonview';
import { franklinAntonio } from './warren/franklinAntonio';
import { apartments } from './warren/housing/apartments';
import { halls } from './warren/housing/halls';
import { activityCenter } from './warren/housing/activityCenter';
import { canyonVista } from './warren/housing/canyonVista';
import { lectureHall } from './warren/lectureHall';
import { buildLandscape } from './warren/landscape';
import { powellFocht } from './warren/powellFocht';
import { powellLab } from './warren/powellLab';
import { serf } from './warren/serf';
import { sme } from './warren/sme';

export const warren: DistrictModule = {
  id: 'warren',
  facades: {
    cse_ebu3b: cse,
    atkinson_hall: atkinson,
    osm_franklin_antonio_hall_918376054: franklinAntonio,
    osm_powell_focht_bioengineering_hall_31816451: powellFocht,
    sme_building: sme,
    osm_design_innovation_building_768694090: designInnovation,
    osm_engineering_ii_8818427: engineeringTwo,
    warren_hall: lectureHall,
    osm_charles_lee_powell_structural_system_31810880: powellLab,
    osm_science_and_engineering_research_fac_31818367: serf,
    canyonview_aquatics: canyonview,
    ...annexes,
    ...apartments,
    ...halls,
    ...canyonVista,
    ...activityCenter,
  },
  buildLandscape,
};
