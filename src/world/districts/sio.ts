import type { DistrictModule } from './index';
import { buildAquariumService, buildBirch, buildEducation, buildEducationLow, buildSharkShores } from './sio/birch';
import { buildAdministration, buildDirector } from './sio/administration';
import { buildEckart, buildSverdrup, buildTank } from './sio/campusCore';
import { buildCoastalStudies } from './sio/coastalStudies';
import { buildDrillingC, buildDrillingEast, buildDrillingWest, buildHubbsConference, buildOdp } from './sio/drilling';
import { buildMartinJohnson, buildOldDirector, buildT31 } from './sio/cottages';
import { buildForum, buildForumHall } from './sio/forum';
import { buildHubbs } from './sio/hubbs';
import { buildLab1000, buildLab2000, buildLab3000, buildLab4000, buildMunk } from './sio/igpp';
import { buildScrippsLandscape } from './sio/landscape';
import { buildOldScripps } from './sio/oldScripps';
import { buildMsdcA, buildMsdcB, buildMsdcC, buildMsdcD } from './sio/msdc';
import { buildPier } from './sio/pier';
import { buildKaplan, buildRitter } from './sio/ritter';
import { buildScholander } from './sio/scholander';
import { buildIsaacs } from './sio/isaacs';
import { buildMarineConservation } from './sio/marineConservation';
import { coralina, eelgrass, kelp, limu, rockweed } from './sio/seaweedCanyon';
import { buildSpiess } from './sio/spiess';
import { buildSumner } from './sio/sumner';
import {
  buildHydraulics, buildKeck1, buildKeck2, buildKeck3,
  buildMesom, buildNierenberg, buildNoaa,
} from './sio/upperCampus';
import { buildVaughan } from './sio/vaughan';

/** Scripps Institution of Oceanography, the shore below it and Birch Aquarium. */
export const sio: DistrictModule = {
  id: 'sio',
  facades: {
    scripps_pier: buildPier,
    sio_hubbs_hall: buildHubbs,
    osm_hubbs_hall_confrence_center_379782018: buildHubbsConference,
    osm_old_scripps_building_379795793: buildOldScripps,
    osm_new_scripps_building_administration_31819805: buildAdministration,
    osm_scripps_director_s_office_379795794: buildDirector,
    osm_scripps_seaside_forum_409231198: buildForum,
    osm_scripps_seaside_forum_362880340: buildForumHall,
    osm_center_for_coastal_studies_31816951: buildCoastalStudies,
    osm_scholander_hall_31818686: buildScholander,
    osm_bldg_1102031333: buildTank,
    osm_kaplan_lab_experimental_aquarium_31843519: buildKaplan,
    osm_ritter_hall_31817642: buildRitter,
    osm_vaughan_hall_31815979: buildVaughan,
    osm_sverdrup_hall_379795785: buildSverdrup,
    osm_sumner_auditorium_379795787: buildSumner,
    osm_eckart_building_31816846: buildEckart,
    osm_msdc_building_a_31843111: buildMsdcA,
    osm_msdc_building_b_379782026: buildMsdcB,
    osm_msdc_building_c_379782022: buildMsdcC,
    osm_msdc_building_d_31843267: buildMsdcD,
    osm_igpp_munk_laboratory_31817376: buildMunk,
    osm_igpp_revelle_lab_building_1000_31844221: buildLab1000,
    osm_igpp_revelle_lab_building_2000_31817368: buildLab2000,
    osm_igpp_revelle_lab_building_3000_379782040: buildLab3000,
    osm_igpp_revelle_lab_building_4000_31817466: buildLab4000,
    osm_martin_johnson_house_t_29_379700394: buildMartinJohnson,
    osm_t_31_379700393: buildT31,
    osm_old_director_s_house_t_16_379795783: buildOldDirector,
    osm_hydraulics_laboratory_31840902: buildHydraulics,
    osm_isaacs_hall_31816526: buildIsaacs,
    osm_marine_ecosystem_sensing_observation_379700389: buildMesom,
    osm_marine_conservation_facility_31819901: buildMarineConservation,
    osm_noaa_southwest_fisheries_science_cen_379700390: buildNoaa,
    osm_nierenberg_hall_31842334: buildNierenberg,
    osm_spiess_hall_31817925: buildSpiess,
    osm_keck_oar_building_1_379782059: buildKeck1,
    osm_keck_oar_building_2_379782060: buildKeck2,
    osm_keck_oar_building_3_31818072: buildKeck3,
    osm_deep_sea_drilling_west_31841722: buildDrillingWest,
    osm_deep_sea_drilling_east_31817469: buildDrillingEast,
    osm_deep_sea_drilling_building_c_31844763: buildDrillingC,
    osm_odp_core_building_379782036: buildOdp,
    osm_eelgrass_379782063: eelgrass,
    osm_kelp_31843033: kelp,
    osm_limu_31818092: limu,
    osm_rockweed_379782064: rockweed,
    osm_coralina_379782062: coralina,
    osm_birch_aquarium_39315120: buildBirch,
    osm_nigella_hillgarth_education_center_1010774418: buildEducation,
    osm_nigella_hillgarth_education_center_1010769834: buildEducationLow,
    osm_shark_shores_1005474519: buildSharkShores,
    osm_bldg_1005474522: buildAquariumService,
    osm_bldg_1005474521: buildAquariumService,
  },
  buildLandscape: (_textures, materials) => buildScrippsLandscape(materials),
};
