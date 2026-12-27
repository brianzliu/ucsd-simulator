import type { DistrictModule } from './index';
import { admin } from './triton/admin';
import { alumni } from './triton/alumni';
import { canopy } from './triton/canopy';
import { garage, roofCars } from './triton/garage';
import { health } from './triton/health';
import { strauss } from './triton/strauss';
import { terrace } from './triton/terrace';

/** Triton Center, opened in 2026: see map-agents/areas/triton_center/refs/SOURCES.md for what each part is read from. */
export const triton: DistrictModule = {
  id: 'triton_center',
  facades: {
    osm_student_success_building_1423937815: admin,
    osm_student_health_and_well_being_buildi_1423937814: health,
    osm_triton_alumni_and_welcome_center_1423937817: alumni,
    osm_the_strauss_1423937816: strauss,
    osm_bldg_1423937819: canopy,
    osm_triton_parking_structure_1423937818: garage,
  },
  buildLandscape(_textures, materials) {
    const steps = terrace(materials), cars = roofCars(materials);
    steps.group.add(cars.group);
    return { group: steps.group, colliders: [...steps.colliders, ...cars.colliders] };
  },
};
