import { edgesOf, type FacadeBuilder } from '../facadeKit';
import { Site } from './kit';

interface Annex { wall: number; roof: number; windows: boolean; tall?: boolean }

/**
 * Service and low support buildings. Roof colours come from the orthophoto; walls are a plain
 * continuation of the neighbouring stucco or block, since no close photograph was found.
 */
const annex = ({ wall, roof, windows, tall }: Annex): FacadeBuilder => (c) => {
  const s = new Site(c);
  const { b, m } = s;
  const stucco = m.masonry(wall);
  const cap = m.masonry(roof);
  const frame = m.plain(0x3d4446, 0.5, 0.3);
  const glass = m.glass(0x3f5359);
  const [ring] = c.rings;
  const top = c.spec.height;
  const foot = s.foot(ring);
  b.prism([cap, windows ? glass : stucco], ring, foot, top);
  s.walls(ring, foot, top);
  const rows: [number, number][] = tall ? [[top - 3.2, top - 1.4]]
    : Array.from({ length: Math.max(1, Math.round(top / 4.2)) }, (_, i) => [1 + i * 4.2, 2.9 + i * 4.2]);
  for (const e of edgesOf(ring)) {
    s.windowWall(e, { y0: foot, y1: top + 0.4, rows: windows && e.length > 4 ? rows : [], wall: stucco, frame, bay: 4.6, pier: 1.6, lites: 3, end: 1.2 });
    if (e.length > 9) b.onEdge(frame, e, e.length / 2 - 0.55, e.length / 2 + 0.55, 0, 2.3, 0.32, 0.06);
  }
  return s.done();
};

export const annexes: Record<string, FacadeBuilder> = {
  osm_warren_student_activity_center_31808533: annex({ wall: 0xf1e6d2, roof: 0xd9d4c8, windows: true }),
  osm_canyon_vista_administration_building_31818563: annex({ wall: 0xf1e6d2, roof: 0xd9d4c8, windows: true }),
  osm_canyon_vista_restaurant_439620065: annex({ wall: 0xf1e6d2, roof: 0xd9d4c8, windows: true }),
  osm_warren_administrative_module_634351290: annex({ wall: 0xe9e2d2, roof: 0x7d8896, windows: true }),
  osm_canyonview_recreation_athletics_admi_31842102: annex({ wall: 0xf3e7cb, roof: 0xf4f3ee, windows: true }),
  osm_canyonview_filter_facility_559377093: annex({ wall: 0xf3e7cb, roof: 0xd2cdbd, windows: false }),
  osm_high_bay_physics_31817888: annex({ wall: 0xe4ded1, roof: 0xdedbd3, windows: true, tall: true }),
  osm_bldg_443089775: annex({ wall: 0xd6d2c8, roof: 0xd8d4ca, windows: false }),
  osm_bldg_1126576593: annex({ wall: 0xd6d2c8, roof: 0xd8d4ca, windows: false }),
};
