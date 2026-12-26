import { amphitheater } from './pepperCanyon/amphitheater';
import { apartments } from './pepperCanyon/apartments';
import { arts } from './pepperCanyon/arts';
import { pepperCanyonHall } from './pepperCanyon/hall';
import { buildPepperCanyonLandscape } from './pepperCanyon/landscape';
import { musicCenter } from './pepperCanyon/music';
import { gilmanParking } from './pepperCanyon/parking';
import { west } from './pepperCanyon/west';
import type { DistrictModule } from './index';

/** Pepper Canyon: the hall, music centre, arts buildings, amphitheatre and Pepper Canyon West. */
export const pepperCanyon: DistrictModule = {
  id: 'pepper_canyon',
  facades: {
    pepper_canyon_hall: pepperCanyonHall,
    osm_conrad_prebys_music_center_15074291: musicCenter,
    epstein_amphitheater: amphitheater,
    gilman_parking: gilmanParking,
    ...west,
    ...arts,
    ...apartments,
  },
  buildLandscape: (_textures, materials) => buildPepperCanyonLandscape(materials),
};
