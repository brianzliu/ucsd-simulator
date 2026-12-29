import * as THREE from 'three';
import type { DistrictLandscape, DistrictModule } from './index';
import { ercGrounds } from './north/ercGrounds';
import { cafeVentanas, ercAdministration, ercAdministrationWing, greatHall, laundryEast, laundrySouth, middleEarth } from './north/ercCommons';
import { fountainCourt, copley, gildred, instituteOfTheAmericas } from './north/internationalHouse';
import { policyCourt, policyLibrary, policyOffices, robinsonAuditorium } from './north/globalPolicy';
import { hopkinsParking, pangeaParking } from './north/parking';
import { ottersonHall, wellsFargoHall } from './north/rady';
import { socialSciences, supercomputerCenter } from './north/supercomputer';
import { salkEastNorth, salkEastSouth, salkNorth, salkPlaza, salkSouth } from './north/salk';
import { rimacAnnex } from './north/rimacAnnex';
import { soccerStand } from './north/soccerStadium';
import { softballStand } from './north/softball';
import { sanfordConsortium, spanosPerformance, spanosTraining, torreyPinesNorth, torreyPinesSouth } from './north/torreyPines';
import { asanteHall, barHall, cuzcoHall, earthHall, genevaHall, kathmanduHall, mesaVerde, residenceHall } from './north/ercHalls';

function merge(parts: DistrictLandscape[]): DistrictLandscape {
  const group = new THREE.Group();
  for (const part of parts) group.add(part.group);
  return { group, colliders: parts.flatMap((part) => part.colliders ?? []) };
}

/** North campus: ERC, the International House, Rady, the Supercomputer Center and their garages. */
export const north: DistrictModule = {
  id: 'north',
  buildLandscape: (_textures, materials) => merge([ercGrounds(materials), fountainCourt(materials), policyCourt(materials), salkPlaza(materials)]),
  facades: {
    osm_africa_hall_31840682: residenceHall('Africa Hall'),
    osm_asia_hall_1122460200: residenceHall('Asia Hall'),
    osm_europe_hall_1122460201: residenceHall('Europe Hall'),
    osm_latin_america_hall_1122460202: residenceHall('Latin America Hall'),
    osm_north_america_hall_1122460203: residenceHall('North America Hall'),
    osm_earth_hall_31839732: earthHall('Earth Hall North', [[-488.4, -522.3], [-492.6, -499.5], [-494.5, -476.4]], [-493.6, -487.8]),
    erc_earth_hall: earthHall('Earth Hall South', [[-487.1, -393.2], [-491.7, -415.4], [-494.6, -439]], [-494.6, -427]),
    osm_middle_east_hall_31842387: barHall('Middle East Hall', [-458.2, -486]),
    osm_oceania_hall_31843296: barHall('Oceania Hall', [-457.4, -432]),
    osm_geneva_hall_8749222: genevaHall,
    osm_kathmandu_hall_628638102: kathmanduHall,
    osm_cuzco_hall_628638101: cuzcoHall,
    osm_asante_hall_628638100: asanteHall,
    osm_mesa_verde_hall_15011371: mesaVerde,
    osm_caf_ventanas_15010844: cafeVentanas,
    osm_erc_administration_6036434: ercAdministration,
    osm_bldg_1122467070: ercAdministrationWing,
    osm_middle_earth_lounge_15035254: middleEarth,
    erc_great_hall: greatHall,
    osm_erc_laundry_east_1122512042: laundryEast,
    osm_erc_laundry_south_31842197: laundrySouth,
    osm_institute_of_the_americas_31817981: instituteOfTheAmericas,
    osm_gildred_latin_american_studies_31817670: gildred,
    osm_copley_international_conference_cent_31819984: copley,
    osm_bldg_31840140: policyLibrary,
    osm_bldg_31841387: policyOffices,
    osm_robinson_auditorium_31808835: robinsonAuditorium,
    osm_wells_fargo_hall_15054707: wellsFargoHall,
    rady_otterson: ottersonHall,
    osm_san_diego_supercomputer_center_4736608: supercomputerCenter,
    social_sciences_building: socialSciences,
    osm_sanford_consortium_for_regenerative__289500542: sanfordConsortium,
    osm_torrey_pines_center_south_18938148: torreyPinesSouth,
    osm_torry_pines_center_north_31839388: torreyPinesNorth,
    osm_spanos_athletic_performance_center_31842998: spanosTraining,
    osm_spanos_athletic_performance_center_640363497: spanosPerformance,
    osm_bldg_31844744: salkNorth,
    osm_bldg_31839360: salkSouth,
    osm_bldg_31842306: salkEastNorth,
    osm_bldg_31844209: salkEastSouth,
    osm_rimac_annex_280216854: rimacAnnex,
    osm_bldg_867464123: soccerStand,
    osm_bldg_1124459354: softballStand,
    hopkins_parking: hopkinsParking,
    osm_pangea_parking_structure_165682124: pangeaParking,
  },
};
