import { ORIGIN_ASL_METERS } from './projection';

/** Pacific Ocean water surface Y coordinate (0 m ASL relative to Geisel ground plaza) */
export const OCEAN_Y = -ORIGIN_ASL_METERS;

/**
 * Beach line every 100 m of z: [z, inland edge of the hydro-flattened lidar water (0.6 m ASL), photo waterline].
 * Lidar returns the sea surface west of the first x, so the sloping sand and seabed are rebuilt from this table.
 */
const SHORELINE: ReadonlyArray<readonly [z: number, edge: number, waterline: number]> = [
  [-1900, -1555, -1594], [-1800, -1545, -1584], [-1700, -1539, -1577], [-1600, -1533, -1571], [-1500, -1529, -1567],
  [-1400, -1527, -1565], [-1300, -1526, -1564], [-1200, -1521, -1560], [-1100, -1522, -1560],
  [-1000, -1519, -1558], [-900, -1517, -1555], [-800, -1515, -1550], [-700, -1511, -1546], [-600, -1505, -1540],
  [-500, -1495, -1528], [-400, -1480, -1512], [-300, -1456, -1486], [-200, -1423, -1452], [-100, -1390, -1418],
  [0, -1373, -1399], [100, -1344, -1370], [200, -1333, -1356], [300, -1332, -1350], [400, -1327, -1344],
  [500, -1312, -1337], [600, -1305, -1337], [700, -1313, -1353], [800, -1332, -1374], [900, -1346, -1408],
  [1000, -1379, -1464], [1100, -1452, -1496], [1200, -1469, -1507], [1300, -1492, -1534], [1400, -1514, -1560],
  [1500, -1532, -1584], [1600, -1556, -1607], [1700, -1592, -1644], [1800, -1621, -1662], [1900, -1638, -1684],
  [2000, -1658, -1703], [2100, -1670, -1717], [2200, -1698, -1746], [2300, -1732, -1780],
];

/** x of the lidar water edge (0.6 m ASL) and of the mean waterline at a given z. Land is to the east. */
export function shoreAt(z: number): [edge: number, waterline: number] {
  const f = Math.min(Math.max((z - SHORELINE[0][0]) / 100, 0), SHORELINE.length - 1.001);
  const i = Math.floor(f), a = SHORELINE[i], b = SHORELINE[i + 1], t = f - i;
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** Highest the beach or seabed may stand at a point west of the lidar water edge; null inland. */
export function beachProfile(x: number, z: number): number | null {
  if (x > -1300) return null;
  // `shoreAt`, without a new pair for each of the many heights that are read.
  const f = Math.min(Math.max((z - SHORELINE[0][0]) / 100, 0), SHORELINE.length - 1.001);
  const i = Math.floor(f), a = SHORELINE[i], b = SHORELINE[i + 1], t = f - i;
  const edge = a[1] + (b[1] - a[1]) * t, waterline = a[2] + (b[2] - a[2]) * t;
  if (x >= edge) return null;
  if (x >= waterline) return OCEAN_Y + 0.6 * (x - waterline) / (edge - waterline);
  return OCEAN_Y - Math.min(3.5, (waterline - x) / 48);
}

/** Height above the sea below which the sand stays damp between tides, and the wrack line above it. */
export const DAMP_SAND_ASL = 1.9;
export const WRACK_ASL = 2.25;

/** How wet the sand is, 0 to 1, from its height above the sea. */
export function sandWetness(asl: number): number {
  const t = Math.min(Math.max((DAMP_SAND_ASL - asl) / 1.1, 0), 1);
  return t * t * (3 - 2 * t);
}
