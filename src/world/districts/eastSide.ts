import type { FacadeBuilder } from './facadeKit';
import type { DistrictModule } from './index';
import { Build, footprint } from './health/kit';
import { aventineOffice, hyatt, rotunda } from './eastSide/aventine';
import { campusBuildings } from './eastSide/campus';
import { anderson, memorial, ximed } from './eastSide/scripps';
import { temple } from './eastSide/temple';
import { PLANS, typical } from './eastSide/typical';
import { eastSideLandscape } from './eastSide/landscape';

/** Drawn with the rest of the campus service yard (westMesa/serviceYard.ts). */
const ELSEWHERE = ['osm_csc_fleet_services_31810081', 'osm_bldg_444171236'];
const planned: Record<string, FacadeBuilder> = Object.fromEntries(Object.entries(PLANS).filter(([id]) => !ELSEWHERE.includes(id)).map(([id, plan]): [string, FacadeBuilder] => [id, (context) => {
  const b = new Build(context);
  typical(b, plan, footprint(context));
  return b.done();
}]));

/** East Campus edge, La Jolla Village, the offices around the Aventine and the homes around the campus. */
export const eastSide: DistrictModule = {
  id: 'eastSide',
  facades: {
    ...planned,
    ...campusBuildings,
    osm_hyatt_regency_la_jolla_at_aventine_31818137: hyatt,
    osm_bldg_31818369: aventineOffice,
    osm_bldg_559373013: rotunda,
    osm_ximed_building_179979906: ximed,
    osm_bldg_559995280: anderson,
    osm_bldg_559995281: memorial,
    osm_san_diego_california_temple_33647441: temple,
  },
  buildLandscape: eastSideLandscape,
};
