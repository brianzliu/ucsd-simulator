import type { DistrictModule } from './index';
import { actri } from './health/actri';
import { brf2 } from './health/brf2';
import { biomedicalSciences } from './health/bsb';
import { cellularMedicine } from './health/cmm';
import { leichtag } from './health/leichtag';
import { wongAvery } from './health/library';
import { perlman, sulpizio, sulpizioCanopy, thornton } from './health/hospitals';
import { housing } from './health/housing';
import { jacobs } from './health/jacobs';
import { healthLandscape } from './health/landscape';
import { eastCampusOffice } from './health/officeBuilding';
import { medicalEducation } from './health/met';
import { campusPointParking, sheds, garages } from './health/services';
import { skaggs } from './health/skaggs';
import { cottages } from './health/cottages';
import { medicalTeaching } from './health/mtf';
import { researchServices } from './health/som';
import { stein } from './health/stein';
import { trailers } from './health/trailers';
import { spinalNorth, spinalSouth, vaCanopy, vaMedicalCenter } from './health/va';

/** Health sciences: the School of Medicine, East Campus hospitals and VA Medical Center exteriors. */
export const health: DistrictModule = {
  id: 'health',
  facades: {
    osm_leichtag_family_foundation_biomedica_31819120: leichtag,
    osm_biomedical_sciences_building_31842565: biomedicalSciences,
    osm_wongavery_library_42854054: wongAvery,
    osm_cellular_and_molecular_medicine_east_31818522: cellularMedicine,
    osm_medical_teaching_31840070: medicalTeaching,
    osm_medical_education_and_telemedicine_b_130101300: medicalEducation,
    osm_skaggs_school_of_pharmacy_and_pharma_103615499: skaggs,
    osm_biomedical_research_facility_ii_brf__103615500: brf2,
    osm_stein_clinical_research_15068156: stein,
    osm_central_research_services_facility_362880551: researchServices,
    ...cottages,
    osm_jacobs_medical_center_370126090: jacobs,
    osm_the_john_m_and_sally_b_thornton_hosp_31842883: thornton,
    osm_sulpizio_cardiovascular_center_332225880: sulpizio,
    osm_bldg_725275235: sulpizioCanopy,
    osm_perlman_ambulatory_care_center_31841369: perlman,
    osm_altman_clinical_and_translational_re_8725479: actri,
    osm_campus_point_parking_structure_6729677: campusPointParking,
    osm_east_campus_office_building_370126097: eastCampusOffice,
    ...sheds,
    ...trailers,
    osm_va_medical_center_449875234: vaMedicalCenter,
    osm_bldg_1036043050: vaCanopy,
    osm_spinal_cord_injury_building_39337936: spinalNorth,
    osm_spinal_cord_injury_building_1294794937: spinalSouth,
    ...garages,
    ...housing,
  },
  buildLandscape: healthLandscape,
};
