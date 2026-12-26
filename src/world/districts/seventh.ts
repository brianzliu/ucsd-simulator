import { gardens } from './seventh/east';
import { buildGrounds } from './seventh/grounds';
import { hyperion } from './seventh/hyperion';
import { northStar } from './seventh/northStar';
import { bistro, market } from './seventh/strand';
import { west } from './seventh/west';
import type { DistrictModule } from './index';

/** Seventh College. Its paving, lawns and planting are traced in `src/world/seventhLandscape.ts`. */
export const seventh: DistrictModule = {
  id: 'seventh',
  facades: {
    osm_village_west_building_1_67750298: northStar,
    seventh_tower: hyperion,
    osm_bldg_180765925: market,
    osm_the_bistro_at_the_strand_180765922: bistro,
    ...west,
    ...gardens,
  },
  buildLandscape: (_textures, materials) => buildGrounds(materials),
};
