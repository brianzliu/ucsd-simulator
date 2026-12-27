import type { DistrictModule } from './index';
import { bonnerHall, hexBreezeway, mayerHall } from './revelle/bonnerMayer';
import { revelleCommons, sixtyFourDegrees, sixtyFourNorth } from './revelle/commons';
import { fleet } from './revelle/fleet';
import { galbraithHall } from './revelle/galbraith';
import { argoHall, blakeHall, housingOffices, keelingNorth, keelingSouth, keelingWest } from './revelle/housing';
import { revelleLandscape } from './revelle/landscape';
import { naturalSciences } from './revelle/naturalSciences';
import { oslerCanopies, southParking } from './revelle/parking';
import { pacificHall, tataHall } from './revelle/sciences';
import { ureyHall } from './revelle/urey';

export const revelle: DistrictModule = {
  id: 'revelle',
  facades: {
    galbraith_hall: galbraithHall,
    urey_hall: ureyHall,
    osm_mayer_hall_295142027: mayerHall,
    osm_bonner_hall_295155737: bonnerHall,
    osm_bldg_1157052514: hexBreezeway,
    osm_64_degrees_331424980: sixtyFourDegrees,
    osm_revelle_commons_295142030: revelleCommons,
    osm_sixty_four_north_399594735: sixtyFourNorth,
    osm_pacific_hall_31818239: pacificHall,
    osm_natural_science_building_295142031: naturalSciences,
    osm_tata_hall_for_the_sciences_821246683: tataHall,
    osm_argo_hall_295142029: argoHall,
    osm_blake_hall_295154441: blakeHall,
    osm_keeling_apartments_north_tower_331423269: keelingNorth,
    osm_keeling_apartments_south_tower_331423272: keelingSouth,
    osm_keeling_apartments_west_bar_331423271: keelingWest,
    ...fleet,
    osm_housing_dining_and_hospitality_admin_331459770: housingOffices,
    osm_south_parking_structure_587047714: southParking,
    ...oslerCanopies,
  },
  buildLandscape: (_textures, materials) => revelleLandscape(materials),
};
