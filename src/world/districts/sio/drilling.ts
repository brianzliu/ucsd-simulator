import type * as THREE from 'three';
import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { block, own, type Door } from './blocks';
import { Fittings, Grid, row, type Hole } from './grid';
import { rect, type Site } from './kit';

/*
 * Deep Sea Drilling buildings and the core store. Outlines, flat grey roofs behind low parapets, roof ducts, the slatted
 * court between the halves of the west building and the brown sheeted shed come from the aerial. No photograph of the
 * walls was found: buff stucco with bronze strip windows and timber sunshades is an estimate after Isaacs Hall opposite.
 */
const look = (site: Site) => ({ stucco: site.tone(0xc8b899), base: site.tone(0xa79f90), bronze: site.m.plain(0x40372e, 0.6, 0.1), timber: site.m.plain(0x7a4d34, 0.85), roof: site.tone(0x99a097, 0.95), glass: site.glazing(0x2a373a) });

function mass(site: Site, ring: readonly PlanPoint[], floors: readonly number[], top: number, doors: readonly Door[] = [], shades = true) {
  const { stucco, base, bronze, timber, roof, glass } = look(site);
  block(site, { ring, floors, top, wall: stucco, windows: 'punched', frame: bronze, sill: 1, head: 2.65, pitch: 4.4, width: 3.1, cols: 3, end: 0.5, shortest: 5, roof, glass, depth: 0.26, parapet: 0.45, coping: bronze, doors: doors.map((d) => ({ canopy: timber, ...d })) });
  site.band(base, ring, floors[0] - 0.35, floors[0] + 0.35, 0, 0.07);
  for (const y of floors.slice(1)) site.band(base, ring, y - 0.14, y + 0.14, 0, 0.06);
  for (const edge of edgesOf(orientRing(ring))) if (edge.length > 5) {
    const n = Math.max(1, Math.round((edge.length - 1) / 4.4)), w = (edge.length - 1) / n;
    for (let i = 0; i < n; i++) {
      const c = 0.5 + w * (i + 0.5);
      // Three slats on two brackets over each window.
      if (shades && Math.abs(edge.normal[1]) < 0.95) for (const y of floors) for (let k = 0; k < 3; k++) site.onEdge(timber, edge, c - 1.75, c + 1.75, y + 2.78, y + 2.84, 0.12 + k * 0.24, 0.13);
      site.onEdge(site.m.plain(0xaea68f, 0.8), edge, c - w / 2 - 0.02, c - w / 2 + 0.02, floors[0] + 0.35, top, 0, 0.012);
    }
  }
}

/** Runs of roof duct: [x0, z0, x1, z1]. */
function ducts(site: Site, metal: THREE.Material, y: number, runs: readonly (readonly [number, number, number, number])[], size = 0.6) {
  for (const [x0, z0, x1, z1] of runs) site.beam(metal, [x0, y + 0.35 + size / 2, z0], [x1, y + 0.35 + size / 2, z1], size, size);
}

export const buildDrillingWest: FacadeBuilder = (context) => {
  const { site } = own(context), g = new Grid(site, [0, 0]), f = new Fittings(g), { timber, stucco, bronze, glass } = look(site), Y = 49.15, TOP = 53.1, R = TOP - 0.05;
  mass(site, [[-1307.8, 1483.4], [-1308.2, 1493.5], [-1305.3, 1493.6], [-1306.2, 1520.6], [-1331.1, 1520.6], [-1329.6, 1482.7]], [Y], TOP);
  mass(site, [[-1312.5, 1524.9], [-1313.9, 1559.9], [-1334.7, 1559], [-1333.3, 1524.9]], [Y], TOP);
  // Court between the halves: glazed link with the entrance, open beams overhead and a boarded screen to the road.
  const link: Hole = { side: 'e', at: -1315.6, along: [1521.6, 1523.9], y: [Y + 0.02, Y + 2.5], cols: 2, rows: 1, frame: bronze, door: true };
  g.walls(g.rect([-1319.6, -1315.6], [1520.5, 1525]), [47.6, Y + 3.2], stucco, [link], { depth: 0.2, glass });
  site.flatRoof(g.rect([-1319.6, -1315.6], [1520.5, 1525]), Y + 3.2, site.tone(0x99a097), stucco, 0.2);
  for (let x = -1332; x < -1308; x += 1.5) if (x < -1320 || x > -1315.4) g.box(timber, [x, x + 0.12], [1520.6, 1524.9], [TOP - 0.55, TOP - 0.25]);
  g.box(timber, [-1332.4, -1332.2], [1520.6, 1524.9], [47, Y + 2.2], true);
  g.box(f.concrete, [-1315.6, -1307.4], [1520.65, 1524.85], [48.3, Y], true, true);
  g.text('Deep Sea Drilling West', 'e', -1313, 1531, Y + 3.2, 0.36, '#5b5346', undefined, 0.06);
  f.bench([-1313.6, -1310.4], [1524.1, 1524.6], Y, timber); f.lamp('e', -1315.6, 1524.5, Y + 2.1);
  // Roof plant as the aerial shows it.
  ducts(site, f.metal, R, [[-1320.6, 1489, -1320.6, 1502], [-1323, 1505, -1315.6, 1505], [-1323, 1505, -1323, 1508.4], [-1316, 1505, -1316, 1508.4], [-1312.4, 1503, -1312.4, 1510], [-1314.8, 1511.8, -1311.4, 1511.8]]);
  ducts(site, f.metal, R, [[-1326.6, 1530.4, -1322, 1530.4], [-1322.4, 1530.4, -1322.4, 1536.6]], 0.7);
  f.handler([-1318.4, -1316.4], [1501, 1503.6], R, 1.3, 1); f.handler([-1317, -1315], [1506, 1508.4], R, 1.2, 1); f.handler([-1326, -1324], [1495.4, 1498.4], R, 1.1, 1); f.handler([-1319.6, -1317.6], [1525.8, 1528.6], R, 1.2, 1); f.handler([-1327, -1325.2], [1533.6, 1536], R, 1.2, 1);
  f.vents(R, [...[1495, 1498, 1501, 1504, 1507, 1510.4].flatMap((z) => [[-1310.6, z, 0.5, 0.3], [-1308.8, z, 0.5, 0.3]] as [number, number, number, number][]), [-1324.6, 1491, 0.7, 0.3], [-1316.8, 1491.4, 0.5, 0.3], [-1325.6, 1543.6, 0.6, 0.3], [-1324.6, 1550, 0.6, 0.3]]);
  return site.finish();
};

export const buildDrillingEast: FacadeBuilder = (context) => {
  const { site } = own(context), g = new Grid(site, [0, 0]), f = new Fittings(g), { timber } = look(site), Y = 50.55, TOP = 58, LOW = 54.8;
  mass(site, [[-1255, 1512.8], [-1254.5, 1512.9], [-1255.8, 1549.2], [-1268.7, 1549.1], [-1267.8, 1512.8]], [Y, 54.3], TOP, [{ x: -1268.2, z: 1530.4, width: 2.2, height: 2.4 }]);
  // Lower north end with the loading bay of the core store.
  mass(site, [[-1265.9, 1497.7], [-1254.7, 1497.8], [-1255, 1512.8], [-1266.2, 1512.7]], [Y], LOW, [], false);
  f.shutter(f.metal, 'w', -1266.2, [1503.4, 1507.2], [50.2, 53.4]); f.shutter(f.metal, 'n', 1497.75, [-1262.4, -1258.6], [50.65, 53.6]);
  g.onWall(timber, 'w', -1266.2, [1502.6, 1508], [53.75, 53.9], [0, 1.8]);
  ducts(site, f.metal, TOP - 0.05, [[-1265, 1516, -1265, 1526], [-1265, 1526, -1261, 1526], [-1260.4, 1519, -1260.4, 1528.6], [-1264, 1514.6, -1262, 1514.6]]);
  f.handler([-1261.8, -1259], [1524.4, 1527.2], TOP - 0.05, 1.4, 2); f.handler([-1258.8, -1257.2], [1521.4, 1524.6], TOP - 0.05, 1.2, 1); f.vents(TOP - 0.05, [[-1261, 1540, 0.5, 0.2], [-1258, 1534, 0.6, 0.25], [-1265, 1545, 0.5, 0.2]]);
  // Condensers in a fenced yard at the north end.
  for (const x of [-1265.6, -1262.4, -1259.2]) f.handler([x, x + 2.7], [1493.2, 1495.8], g.ground(x + 1.3, 1494.5), 1.4, 2);
  g.block([-1265.8, -1256.2], [1493, 1496], [50.5, 52.6]);
  g.text('Deep Sea Drilling East', 'w', -1268.1, 1538, 54.35, 0.36, '#5b5346', undefined, 0.12);
  return site.finish();
};

export const buildDrillingC: FacadeBuilder = (context) => {
  const { site } = own(context), g = new Grid(site, [-1288.1, 1562.1], [14.8, 0.9]), f = new Fittings(g), { bronze, glass } = look(site);
  const sheet = site.pattern('seam', 0xb7a88c, 0.7), brown = site.pattern('seam', 0x86694c, 0.7), red = site.m.plain(0x7d3a30, 0.6), Y = 50.15, E = 53.5;
  const holes: Hole[] = [{ side: 'e', at: 14.8, along: [3.2, 4.3], y: [g.ground(15.4, 3.8) + 0.05, g.ground(15.4, 3.8) + 2.2], frame: red, fill: red, door: true }, ...row('s', 8, [0.8, 14], [Y + 1.4, Y + 2.4], 3, 1.6, { cols: 2, frame: bronze })];
  g.walls(g.rect([0, 14.8], [0, 8]), [48.8, E], sheet, holes, { depth: 0.18, glass });
  for (const s of [1.2, 5.8, 10.2]) f.shutter(f.metal, 'n', 0, [s, s + 3.2], [Y - 0.1, Y + 2.8]);
  // Low gable in brown sheeting.
  const p = (s: number, y: number, t: number) => g.p(s, y, t);
  site.slab(brown, [p(-0.5, E, -0.5), p(15.3, E, -0.5), p(15.3, E + 0.9, 4), p(-0.5, E + 0.9, 4)], 0.14); site.slab(brown, [p(-0.5, E + 0.9, 4), p(15.3, E + 0.9, 4), p(15.3, E, 8.5), p(-0.5, E, 8.5)], 0.14);
  for (const s of [0, 14.8]) site.faces(sheet, [[p(s, E - 0.15, 0), p(s, E - 0.15, 8), p(s, E + 0.02, 8), p(s, E + 0.8, 4), p(s, E + 0.02, 0)]]);
  return site.finish();
};

export const buildOdp: FacadeBuilder = (context) => {
  const { site, ring } = own(context), g = new Grid(site, [0, 0]), f = new Fittings(g), Y = 50.75, TOP = 54.7, y = TOP - 0.05;
  mass(site, ring, [Y], TOP, [{ x: -1256.8, z: 1558.5, width: 1.6, height: 2.3 }]);
  f.shutter(f.metal, 'w', -1267.7, [1555, 1558.4], [50.5, 53.6]);
  for (let z = 1555; z < 1570; z += 3.6) g.box(f.metal, [-1266.8, -1257.4], [z - 0.05, z + 0.05], [y, y + 0.1]);
  // Tripod aerial at the north end of the roof.
  for (const [x, z] of [[-1263.2, 1555.2], [-1258.9, 1555], [-1261, 1552.4]]) site.beam(f.metal, [x, y, z], [-1261, y + 2.8, 1554.1], 0.09);
  g.column(f.metal, -1261, 1554.1, [y + 2.4, y + 4.6], 0.07);
  g.text('ODP Core Building', 'e', -1256.75, 1564.4, Y + 3.25, 0.32, '#5b5346', undefined, 0.12);
  return site.finish();
};

export const buildHubbsConference: FacadeBuilder = (context) => {
  const { site, ring, door } = own(context), g = new Grid(site, [0, 0]), f = new Fittings(g), { m } = site;
  const board = site.pattern('boardsV', 0x7b4d35), dark = m.plain(0x45342a, 0.8), cast = site.pattern('boardForm', 0xc3b19a), TOP = 27.6, UP = 23.9;
  // Redwood upper floor on a concrete base, with a deck towards the sea: an estimate after Hubbs Hall beside it.
  block(site, { ring, floors: [19.4], top: UP - 0.3, wall: cast, windows: 'punched', frame: dark, sill: 0.9, head: 2.7, pitch: 4.8, width: 3.4, cols: 3, shortest: 5, roof: cast, parapet: 0, depth: 0.35 });
  const seaDoor: Hole = { side: 'w', at: ring.reduce((a, p) => Math.min(a, p[0]), 0), along: [1530, 1533.4], y: [UP + 0.02, UP + 2.5], cols: 4, frame: dark, door: true };
  block(site, { ring, floors: [UP], y0: UP - 0.3, top: TOP, wall: board, windows: 'ribbon', frame: dark, sill: 0.85, head: 2.7, pitch: 1.5, end: 1, shortest: 4.5, roof: site.tone(0xa89f90), depth: 0.3,
    doors: [{ ...door, width: 2.2, height: 2.4, canopy: dark }, { x: seaDoor.at, z: 1532, width: 3.2, height: 2.5, cols: 4 }], eave: { out: 1.1, thick: 0.34, fascia: dark, soffit: board }, posts: { material: dark, pitch: 4.8, size: 0.2 } });
  const x0 = -1449, deck = rect(x0 - 3, 1525.4, x0, 1538.8);
  site.prism(site.pattern('boardsH', 0x8a6a50), deck, UP - 0.25, UP); site.deck(deck, UP - 0.3, UP);
  for (const z of [1525.8, 1532, 1538.4]) g.column(dark, x0 - 2.8, z, [g.ground(x0 - 2.8, z) - 0.4, UP - 0.2], 0.24, true);
  g.rail([[x0, UP, 1525.5], [x0 - 2.92, UP, 1525.5], [x0 - 2.92, UP, 1538.7], [x0, UP, 1538.7]], dark, { rails: 4, size: 0.07 });
  f.bench([x0 - 2.6, x0 - 2.1], [1527, 1529.4], UP, dark);
  f.handler([-1437, -1434.4], [1530, 1533], TOP + 0.38, 1.1, 1); f.vents(TOP + 0.38, [[-1443, 1528, 0.5, 0.2], [-1432, 1536, 0.6, 0.25]]); f.skylight([-1442.6, -1441], [1532, 1534.4], TOP + 0.36);
  return site.finish();
};
