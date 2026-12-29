import type { DistrictLandscape } from '../index';
import type { DistrictMaterials, PlanPoint } from '../facadeKit';
import { orientRing } from '../facadeKit';
import { buildBirchPlaza } from './birch';
import grounds from './grounds.json';
import { buildCrossing } from './igpp';
import { Frame, groundAsl, rect, Site } from './kit';
import type { Vec3 } from './kit';
import { canyonGrounds } from './seaweedCanyon';

const plan = (points: number[][]) => points as unknown as PlanPoint[];
const on = ([x, z]: PlanPoint, lift = 0): Vec3 => [x, groundAsl(x, z) + lift, z];

/** Coast path along the top of the bluff, from the south lot to Kennel Way (OSM way 325114033). */
const COAST_PATH: PlanPoint[] = [[-1577.4, 1949.1], [-1579.6, 1943], [-1576.5, 1916.4], [-1572.4, 1884.1], [-1573.2, 1867.6], [-1571.5, 1849], [-1565.5, 1824.7], [-1565.1, 1823.5]];
/** Beach walls, read from the aerial and checked against the step in the 1 m DEM. */
const SOUTH_WALL: PlanPoint[] = [[-1577.5, 1812], [-1579.8, 1824], [-1581, 1836], [-1582.6, 1852], [-1584.6, 1875], [-1583, 1887], [-1584.8, 1912], [-1588, 1938]];
const NORTH_WALL: PlanPoint[] = [[-1523.5, 1486], [-1518.5, 1505], [-1513.6, 1520], [-1509.6, 1535], [-1509.4, 1550], [-1513, 1565], [-1515.4, 1580], [-1518.6, 1598], [-1524, 1613]];

/** Drives the campus path data leaves out; the wider ones in the survey file are campus roads already. */
const DRIVES = grounds.roads.filter((road) => road.width < 7);
/** Every pavement this module lays, for the ground to be cut under. */
export const SCRIPPS_DRIVES = [...DRIVES, ...grounds.walks]
  .map((strip) => ({ points: strip.points.map(([x, z]) => ({ x, z })), half: strip.width / 2 }));

/** Shore, walks, drives, lawns and outdoor fittings of the Scripps campus and Birch Aquarium. */
export function buildScrippsLandscape(materials: DistrictMaterials): DistrictLandscape {
  const site = Site.ground('scripps_grounds', materials), { m } = site;
  const asphalt = site.ground('asphalt', 0x5d5d5c), concrete = site.tone(0xc2b8a6), earth = site.ground('earth', 0x978667);
  const lawn = site.ground('lawn', 0x54803a), bed = site.ground('mulch', 0x77704a), scored = site.pattern('panels', 0xc9b497);
  const wall = site.pattern('boardForm', 0xbdb09c), cast = site.tone(0xc6bba6), steel = m.plain(0x9ea5a7, 0.55, 0.15), timber = m.plain(0x8b6a4c, 0.85), line = m.plain(0xd9d8d0, 0.8);

  // Drives, walks and plazas that the campus path data leaves out.
  for (const road of DRIVES) site.path(asphalt, plan(road.points), road.width, 0.09);
  for (const walk of grounds.walks) site.path(walk.surface === 'earth' ? earth : concrete, plan(walk.points), walk.width, 0.12);
  for (const area of grounds.areas) site.drape(area.kind === 'lawn' ? lawn : scored, orientRing(plan(area.ring)), 0.1);
  // Car parks and service yards.
  const lots: PlanPoint[][] = [
    [[-1496, 1558], [-1463, 1558], [-1463, 1588], [-1494, 1585]], rect(-1513.5, 1738.6, -1482.5, 1751.8), rect(-1295, 1236, -1262, 1262),
    [[-1514.4, 1636], [-1506, 1638], [-1507, 1658], [-1514.6, 1661]],
  ];
  for (const lot of lots) site.drape(asphalt, orientRing(lot), 0.07);
  const stalls = (x0: number, z0: number, count: number, dx: number, dz: number, ex: number, ez: number) => {
    for (let i = 0; i <= count; i++) site.path(line, [[x0 + dx * i, z0 + dz * i], [x0 + dx * i + ex, z0 + dz * i + ez]], 0.12, 0.11);
  };
  // The two lots by the south entrance lie on the surveyed asphalt and are marked in surfaceLots.ts.
  stalls(-1490, 1560, 9, 2.75, 0, 0, 5); stalls(-1509, 1739, 8, 2.75, 0, 0, 5);

  // Forum grounds: ocean lawn, small north lawn, court and planted bluff.
  site.drape(lawn, orientRing([[-1564.4, 1826.4], [-1557, 1834.5], [-1558.5, 1846], [-1560.8, 1846], [-1560.8, 1866], [-1564.6, 1866], [-1566, 1876], [-1569, 1884], [-1571.2, 1884], [-1571.9, 1867], [-1570.2, 1849]]), 0.1);
  site.drape(lawn, orientRing([[-1561.4, 1826], [-1555.5, 1831.4], [-1552, 1832.6], [-1547.6, 1831], [-1545, 1826.5], [-1549, 1823.6], [-1556, 1823.4]]), 0.1);
  site.drape(scored, orientRing([[-1560.6, 1843.5], [-1555.4, 1843.5], [-1555.4, 1860], [-1549, 1861], [-1533.5, 1874.5], [-1541, 1878.5], [-1546.5, 1881], [-1546, 1886], [-1550, 1892], [-1552.6, 1898], [-1552.6, 1909.5], [-1555.4, 1909.5], [-1555.4, 1866], [-1560.6, 1866]]), 0.09);
  site.drape(bed, orientRing([...SOUTH_WALL.slice(1, 7).map(([x, z]): PlanPoint => [x + 0.4, z]), [-1578, 1912], [-1574, 1884], [-1574.8, 1867], [-1573, 1849], [-1567.6, 1827]]), 0.06);
  site.drape(bed, orientRing([[-1545, 1879.6], [-1534, 1876.5], [-1531.5, 1882], [-1541.4, 1892], [-1548.6, 1891.4], [-1544.8, 1885.5]]), 0.12);
  // Radial seat walls in the court.
  for (const [a, b] of [[[-1548.6, 1866.2], [-1541.6, 1870.8]], [[-1540, 1873.4], [-1533.4, 1878]]] as [PlanPoint, PlanPoint][]) {
    const f = new Frame(a[0], a[1], b[0] - a[0], b[1] - a[1]), length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    f.box(site, cast, 0, length, -0.25, 0.25, 9.5, groundAsl(...a) + 0.5, true);
  }
  // Shore lawn and picnic tables by Scholander Hall and the coastal lawn north of the offices.
  site.drape(lawn, orientRing([[-1553.5, 1728], [-1531, 1712], [-1530.6, 1748], [-1543.5, 1752], [-1549.5, 1744]]), 0.08);
  for (const [x, z] of [[-1545.5, 1734], [-1540, 1739], [-1537, 1730], [-1544, 1741]]) picnic(site, x, z, timber);

  // Amphitheatre lawn: three curved seat walls on the slope.
  for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) {
    const point = (k: number): PlanPoint => { const a = -0.55 + k * 0.1; return [-1497 + (9 + r * 4.2) * Math.sin(a) * 1.2, 1809 - (9 + r * 4.2) * Math.cos(a)]; };
    const a = point(i), b = point(i + 1), y = Math.max(groundAsl(...a), groundAsl(...b));
    site.beam(cast, [a[0], y + 0.05, a[1]], [b[0], y + 0.05, b[1]], 0.45, 0.75);
  }

  // Beach walls: cast panels with a coping, buried well below the sand.
  for (const [run, top] of [[SOUTH_WALL, 4.7], [NORTH_WALL, 4.6]] as const) for (let i = 0; i + 1 < run.length; i++) {
    const a = run[i], b = run[i + 1], length = Math.hypot(b[0] - a[0], b[1] - a[1]), f = new Frame(a[0], a[1], b[0] - a[0], b[1] - a[1]);
    f.box(site, wall, -0.15, length + 0.15, -0.28, 0.28, 0.2, top, true);
    f.box(site, cast, -0.2, length + 0.2, -0.36, 0.36, top, top + 0.16);
    for (let s = 3; s < length; s += 6) f.box(site, cast, s - 0.05, s + 0.05, -0.31, 0.31, 0.4, top);
  }
  // Storm outfall with its raking buttress below Hubbs Hall.
  site.box(wall, -1508, 1542, 0.6, 7.4, 3.2, 1.5, 0, true);
  site.faces(wall, [[[-1509.6, 7.4, 1541.3], [-1509.6, 0.6, 1541.3], [-1513.4, 0.6, 1541.3]], [[-1509.6, 7.4, 1542.7], [-1513.4, 0.6, 1542.7], [-1509.6, 0.6, 1542.7]],
    [[-1509.6, 7.4, 1541.3], [-1513.4, 0.6, 1541.3], [-1513.4, 0.6, 1542.7], [-1509.6, 7.4, 1542.7]]]);

  // Beach access: walk down from the coast path to a landing on the wall, then stairs to the sand.
  const landing: Vec3 = [-1579.4, 4.86, 1826], head: Vec3 = [-1567.4, groundAsl(-1567.4, 1826), 1826];
  site.stairs(concrete, landing, head, 2.2);
  site.box(cast, -1580.3, 1826, 1.6, 4.86, 2.4, 2.4, 0, true, true);
  site.stairs(cast, [-1587.4, groundAsl(-1587.4, 1826) - 0.05, 1826], [-1581.4, 4.86, 1826], 2);
  for (const s of [-1.1, 1.1]) site.rail([[-1587.2, groundAsl(-1587.2, 1826), 1826 + s], [-1581.4, 4.86, 1826 + s], [-1579.4, 4.86, 1826 + s], [-1567.6, head[1], 1826 + s]], steel, { rails: 2, spacing: 1.8 });

  // Lifeguard tower standing in the wall.
  const [lx, lz] = [-1583, 1840.5], blue = m.plain(0x8ea6b6, 0.6, 0.1), white = m.plain(0xe9e6dc, 0.7);
  for (const sx of [-1.9, 1.9]) for (const sz of [-2.1, 2.1]) site.box(cast, lx + sx, lz + sz, 1, 5.4, 0.35, 0.35, 0, true);
  site.box(cast, lx, lz, 5.3, 5.55, 5.4, 6);
  site.box(white, lx + 0.4, lz, 5.55, 6.5, 3.6, 4.4, 0, true);
  site.box(site.glazing(), lx + 0.4, lz, 6.5, 7.7, 3.5, 4.3);
  for (const sx of [-1.35, 2.15]) for (const sz of [-2.15, 2.15]) site.box(white, lx + sx, lz + sz, 6.5, 7.8, 0.14, 0.14);
  site.slab(blue, [[lx - 2.9, 7.75, lz - 3.1], [lx + 2.9, 8.15, lz - 3.1], [lx + 2.9, 8.15, lz + 3.1], [lx - 2.9, 7.75, lz + 3.1]], 0.18, white);
  site.rail([[lx - 1.5, 5.55, lz + 2.9], [lx - 2.6, 5.55, lz + 2.9], [lx - 2.6, 5.55, lz - 2.9], [lx - 1.5, 5.55, lz - 2.9]], white, { height: 1, rails: 3 });

  // Coast path edge: timber curb, rail at the steep seaward shoulder, timber-capped path lights and benches.
  for (let i = 0; i + 2 < COAST_PATH.length; i++) {
    const a = COAST_PATH[i], b = COAST_PATH[i + 1], length = Math.hypot(b[0] - a[0], b[1] - a[1]), f = new Frame(a[0], a[1], b[0] - a[0], b[1] - a[1]);
    const side = -1.4; // West of the walk, which is digitised northwards.
    if (i > 0 && i < 4) site.rail(Array.from({ length: Math.ceil(length / 5) + 1 }, (_, k, ) => on(f.at(Math.min(length, k * 5), side))), timber, { rails: 2, spacing: 2.5, size: 0.1, height: 1 });
    for (let s = 4; s < length; s += 11) {
      const [x, z] = f.at(s, 1.5), g = groundAsl(x, z);
      site.box(timber, x, z, g - 0.2, g + 0.75, 0.16, 0.16); site.box(m.plain(0xe9dcae, 0.6), x, z, g + 0.75, g + 0.95, 0.13, 0.13); site.box(m.plain(0x4f4a42, 0.7), x, z, g + 0.95, g + 1, 0.28, 0.28);
    }
  }
  for (const [x, z, yaw] of [[-1569.6, 1852, Math.PI / 2], [-1571.4, 1872, Math.PI / 2], [-1573.6, 1899, Math.PI / 2], [-1561.6, 1767, Math.PI / 2], [-1441.6, 1341, 0.6]]) bench(site, x, z, yaw, cast, timber);

  // Campus name wall on the lawn beside Sverdrup Hall.
  const sign = new Frame(-1404.2, 1872, -0.31, 0.95), copper = m.plain(0x7e5a44, 0.6, 0.15), [sx, sz] = sign.at(4.5, 0), sg = groundAsl(sx, sz);
  sign.box(site, copper, 0, 9, -0.2, 0.2, sg - 0.8, sg + 1.35, true);
  for (const out of [1, -1]) {
    const [x, z] = sign.at(4.5, out * 0.22), yaw = sign.yaw + (out > 0 ? 0 : Math.PI);
    site.text('UNIVERSITY OF CALIFORNIA SAN DIEGO', x, sg + 1.0, z, yaw, 0.42, '#e9e0d2');
    site.text('SCRIPPS INSTITUTION OF OCEANOGRAPHY\nESTABLISHED 1903', x, sg + 0.45, z, yaw, 0.26, '#e9e0d2');
  }

  // Striped vehicle bollards where Kennel Way becomes a walk by Old Scripps.
  for (const [x, z] of [[-1519.8, 1773.5], [-1518.2, 1773.6], [-1516.6, 1773.7]]) {
    const g = groundAsl(x, z);
    site.column(m.plain(0x5e6f80, 0.6), x, z, g - 0.2, g + 0.95, 0.17, true); site.column(m.plain(0xe4c23a, 0.6), x, z, g + 0.78, g + 0.88, 0.18); site.column(m.plain(0xb5342a, 0.6), x, z, g + 0.25, g + 0.31, 0.18);
  }

  buildCrossing(site);
  buildBirchPlaza(site);
  canyonGrounds(site);
  const { colliders = [] } = site.finish();
  return { group: site.batch.finish(), colliders };
}

/** Curved-back timber bench between cast ends. */
function bench(site: Site, x: number, z: number, yaw: number, cast: Parameters<Site['box']>[0], timber: Parameters<Site['box']>[0]) {
  const g = groundAsl(x, z), c = Math.cos(yaw), s = Math.sin(yaw), at = (u: number, v: number): PlanPoint => [x + u * c + v * s, z - u * s + v * c];
  site.box(cast, x, z, g - 0.3, g + 0.06, 2.3, 1.1, yaw);
  for (const u of [-0.9, 0.9]) site.box(cast, ...at(u, 0), g, g + 0.62, 0.22, 0.6, yaw);
  for (let i = 0; i < 4; i++) site.box(timber, ...at(0, -0.18 + i * 0.13), g + 0.42, g + 0.47, 1.6, 0.11, yaw);
  for (let i = 0; i < 11; i++) { const u = -0.75 + i * 0.15; site.box(timber, ...at(u, -0.27), g + 0.5, g + 0.98 - 0.3 * (u / 0.75) ** 2, 0.05, 0.04, yaw); }
  site.collide(x, z, g, g + 0.5, 2, 0.6, yaw, true);
}

function picnic(site: Site, x: number, z: number, timber: Parameters<Site['box']>[0]) {
  const g = groundAsl(x, z);
  site.box(timber, x, z, g + 0.72, g + 0.78, 1.8, 0.75);
  for (const s of [-0.68, 0.68]) site.box(timber, x, z + s, g + 0.42, g + 0.47, 1.8, 0.26);
  for (const u of [-0.65, 0.65]) for (const s of [-1, 1]) site.beam(timber, [x + u, g - 0.1, z + s * 0.62], [x + u, g + 0.72, z + s * 0.2], 0.08);
  site.collide(x, z, g, g + 0.78, 1.8, 1.5);
}
