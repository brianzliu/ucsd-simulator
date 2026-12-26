import type { DistrictModule } from './index';
import { appliedPhysicsMath } from './muir/apm';
import { muirBiology } from './muir/biology';
import { mainGym, stewartAnnex, stewartCommons } from './muir/commons';
import { tamarack, tenayaHall, tiogaHall, tuolumne } from './muir/housing';
import { humanitiesEastWing, humanitiesSocialSciences, humanitiesWestWing, leddenAuditorium } from './muir/hss';
import { buildMuirLandscape } from './muir/landscape';
import { mandevilleCenter, printLabs } from './muir/mandeville';
import { mandlerHall, mcGillHall } from './muir/psychology';

export const muir: DistrictModule = {
  id: 'muir',
  facades: {
    mandeville_center: mandevilleCenter,
    osm_print_labs_614406859: printLabs,
    applied_physics_math: appliedPhysicsMath,
    osm_biology_31839879: muirBiology,
    osm_mcgill_hall_295155740: mcGillHall,
    osm_mandler_hall_295155741: mandlerHall,
    osm_humanities_social_sciences_31816208: humanitiesSocialSciences,
    osm_bldg_275171537: humanitiesWestWing,
    osm_bldg_275171538: humanitiesEastWing,
    osm_bldg_275171542: leddenAuditorium,
    tioga_hall: tiogaHall,
    tenaya_hall: tenayaHall,
    osm_tuolumne_apartments_31818307: tuolumne,
    osm_tamarack_apartments_334733487: tamarack,
    osm_stewart_commons_640363498: stewartCommons,
    osm_stewart_commons_annex_339300248: stewartAnnex,
    osm_main_gym_275171540: mainGym,
  },
  buildLandscape: (_textures, materials) => buildMuirLandscape(materials),
};
