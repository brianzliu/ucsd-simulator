import type { BuildingSpec } from '../../../types/world';
import { geoToWorld } from '../../projection';

/** Real entrances whose generated portal sat on the wrong wall: world plan point and outward yaw. */
const ENTRANCES: Record<string, readonly [x: number, z: number, yaw: number]> = {
  sio_hubbs_hall: [-1456.2, 1519.4, Math.PI / 2],
  osm_old_scripps_building_379795793: [-1521.3, 1786.8, Math.PI / 2],
  osm_scripps_seaside_forum_409231198: [-1554.1, 1861.3, 0],
  osm_scripps_seaside_forum_362880340: [-1556.7, 1852.8, -Math.PI / 2],
  osm_sumner_auditorium_379795787: [-1426.6, 1803.6, Math.PI / 2],
  osm_vaughan_hall_31815979: [-1457.2, 1791.6, -1.19],
  osm_birch_aquarium_39315120: [-1207.4, 1702, Math.PI / 2],
  osm_martin_johnson_house_t_29_379700394: [-1424.2, 1336.9, 0.6],
  osm_noaa_southwest_fisheries_science_cen_379700390: [-1271.2, 1206.4, 0],
  osm_center_for_coastal_studies_31816951: [-1517.5, 1644, 1.306],
};

export function placeScrippsEntrance(spec: BuildingSpec): BuildingSpec {
  const entrance = ENTRANCES[spec.id];
  if (!entrance || !spec.doorPortals.length) return spec;
  const origin = geoToWorld(spec.coord, 0), turn = spec.rotationDeg * Math.PI / 180;
  const dx = entrance[0] - origin.x, dz = entrance[1] - origin.z, [first, ...rest] = spec.doorPortals;
  return { ...spec, doorPortals: [{
    ...first, facingYawRad: entrance[2] - turn,
    localOffset: [dx * Math.cos(turn) - dz * Math.sin(turn), 0, dx * Math.sin(turn) + dz * Math.cos(turn)],
  }, ...rest] };
}
