import type { BuildingSpec } from '../../../types/world';
import { geoToWorld } from '../../projection';

/** Real entrances whose generated portal sat on the wrong wall: world plan point and outward yaw. */
const ENTRANCES: Record<string, readonly [x: number, z: number, yaw: number, floorY?: number]> = {
  sio_hubbs_hall: [-1456.2, 1519.4, Math.PI / 2],
  osm_old_scripps_building_379795793: [-1521.3, 1786.8, Math.PI / 2],
  osm_scripps_seaside_forum_409231198: [-1554.1, 1861.3, 0],
  osm_scripps_seaside_forum_362880340: [-1556.7, 1852.8, -Math.PI / 2],
  osm_sumner_auditorium_379795787: [-1426.6, 1803.6, Math.PI / 2],
  osm_vaughan_hall_31815979: [-1457.2, 1791.6, -1.19],
  osm_birch_aquarium_39315120: [-1207.4, 1702, Math.PI / 2],
  osm_martin_johnson_house_t_29_379700394: [-1424.2, 1336.9, 0.6],
  osm_noaa_southwest_fisheries_science_cen_379700390: [-1271.2, 1206.4, 0],
  osm_center_for_coastal_studies_31816951: [-1528.7, 1653.1, -0.265, -102.71],
  osm_new_scripps_building_administration_31819805: [-1534.4, 1767.25, Math.PI / 2],
  osm_scripps_director_s_office_379795794: [-1548.6, 1810.5, Math.PI / 2],
  osm_scholander_hall_31818686: [-1520.8, 1684.1, -1.9],
  osm_msdc_building_a_31843111: [-1505.8, 1620, 1.253],
  osm_msdc_building_b_379782026: [-1480.2, 1605.7, 1.253],
  osm_msdc_building_c_379782022: [-1470.7, 1611.6, -1.327],
  osm_msdc_building_d_31843267: [-1478.6, 1619.6, 2.47],
  osm_kaplan_lab_experimental_aquarium_31843519: [-1496.4, 1723.1, Math.PI],
  osm_spiess_hall_31817925: [-1267, 1332.4, Math.PI],
  osm_marine_conservation_facility_31819901: [-1331.45, 1112.01, 0.752],
  osm_deep_sea_drilling_west_31841722: [-1314.9, 1522.75, Math.PI / 2],
  osm_deep_sea_drilling_east_31817469: [-1268.85, 1530.4, -Math.PI / 2],
  osm_isaacs_hall_31816526: [-1388.97, 1264.75, -Math.PI / 2],
  osm_eelgrass_379782063: [-1082.3, 1748.8, 2.156],
  osm_kelp_31843033: [-1096.9, 1776.3, 0.585],
  osm_limu_31818092: [-1115.6, 1806.2, Math.PI / 2],
  osm_rockweed_379782064: [-1083.6, 1829.4, -Math.PI / 2],
  osm_coralina_379782062: [-1088, 1719.7, -0.951],
  osm_ritter_hall_31817642: [-1490.9, 1770.4, 0],
};

export function placeScrippsEntrance(spec: BuildingSpec): BuildingSpec {
  const entrance = ENTRANCES[spec.id];
  if (!entrance || !spec.doorPortals.length) return spec;
  const origin = geoToWorld(spec.coord, 0), turn = spec.rotationDeg * Math.PI / 180;
  const dx = entrance[0] - origin.x, dz = entrance[1] - origin.z, [first, ...rest] = spec.doorPortals;
  return { ...spec, doorPortals: [{
    ...first, floorY: entrance[3], facingYawRad: entrance[2] - turn,
    localOffset: [dx * Math.cos(turn) - dz * Math.sin(turn), 0, dx * Math.sin(turn) + dz * Math.cos(turn)],
  }, ...rest] };
}
