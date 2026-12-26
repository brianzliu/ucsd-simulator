import { centerHall } from './central/centerHall';
import { facultyClub } from './central/facultyClub';
import { buildCentralLandscape } from './central/landscape';
import { campHall, careerCenter, chancellorsComplex, eastOffices, northCottage, solisHall, studentHealth, thriftShop } from './central/lowRise';
import { internationalCenter, pub, studentCenter } from './central/studentCenter';
import { studentServices } from './central/studentServices';
import { priceCenterEast } from '../priceCenter/east';
import type { DistrictModule } from './index';

export const central: DistrictModule = {
  id: 'central',
  facades: {
    center_hall: centerHall,
    price_center_east: priceCenterEast,
    osm_student_services_center_31842124: studentServices,
    solis_hall: solisHall,
    osm_chancellor_s_complex_439620064: chancellorsComplex,
    osm_bldg_686375602: eastOffices,
    osm_bldg_31817284: campHall,
    osm_bldg_31816549: northCottage,
    osm_friend_s_thrift_shop_31817884: thriftShop,
    osm_student_health_services_31802320: studentHealth,
    osm_career_services_center_31819178: careerCenter,
    osm_student_center_139958506: studentCenter,
    osm_stage_room_at_the_pub_99148767: pub,
    osm_international_center_west_31842522: internationalCenter,
    osm_ida_and_cecil_green_faculty_club_7201001: facultyClub,
  },
  buildLandscape: (_textures, materials) => buildCentralLandscape(materials),
};
