import type { DistrictModule } from './index';
import { cognitiveScience } from './marshall/cognitiveScience';
import { communication } from './marshall/communication';
import { extension } from './marshall/extension';
import { marshallGrounds } from './marshall/grounds';
import { residenceHalls } from './marshall/residenceHalls';
import { solisHall } from './marshall/solisHall';

/** Marshall College buildings that are drawn here rather than published as survey meshes. */
export const marshall: DistrictModule = {
  id: 'marshall',
  facades: {
    cog_sci_building: cognitiveScience,
    osm_communications_31839391: communication,
    solis_hall: solisHall,
    ...residenceHalls,
    ...extension,
  },
  buildLandscape: (_textures, materials) => marshallGrounds(materials),
};
