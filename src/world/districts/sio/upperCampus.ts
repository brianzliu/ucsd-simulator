import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { block, own, plant, solar } from './blocks';
import { groundAsl, offsetRing, rect } from './kit';
import type { Opening, Vec3 } from './kit';
import { Fittings, Grid } from './grid';
import type { Site } from './kit';
import { steelAndRedwood } from './spiess';

/** Nierenberg Hall: grey board-formed trays with chamfered corners, buff stair towers and a low podium. */
export const buildNierenberg: FacadeBuilder = (context) => {
  const { site, door } = own(context), { m } = site;
  const grey = site.pattern('boardForm', 0x8f8c85), buff = site.tone(0xbfa98a), frame = m.plain(0x2f3335, 0.5), roof = site.tone(0x948a7b, 0.96);
  const podium: PlanPoint[] = [[-1265, 1411], [-1247.3, 1411.2], [-1247.3, 1454.2], [-1281.7, 1454.2], [-1282.5, 1405.8], [-1272, 1395.7], [-1264.2, 1395.6]];
  block(site, {
    ring: podium, floors: [62.1], top: 66, wall: buff, windows: 'punched', frame, sill: 0.9, head: 2.6, pitch: 8.4, width: 6.4, cols: 7, roof, glass: site.glazing(0x25474e), parapet: 0.5,
    band: { material: buff, out: 0.7, below: 0.9, above: 0 },
  });
  // Chamfered upper block over a recessed dark skin.
  const tower: PlanPoint[] = [[-1254.5, 1360.6], [-1252.5, 1362.6], [-1251.7, 1409.2], [-1253.7, 1411.2], [-1262.2, 1411.3], [-1264.2, 1409.3], [-1268.6, 1395.6], [-1269.2, 1378.9], [-1275.5, 1379.2], [-1284.5, 1390.1], [-1288.2, 1390.2], [-1290.2, 1388.2], [-1290.8, 1363.4], [-1288.8, 1361.4]];
  const floors = [62.3, 66.4, 70.3, 74.2], top = 78;
  block(site, {
    ring: offsetRing(orientRing(tower), -0.5), floors, top, wall: grey, windows: 'ribbon', frame, sill: 0.95, head: 3.4, pitch: 1.35, end: 0.05, shortest: 1.6, depth: 0.3, roof,
    glass: site.glazing(0x25474e), parapet: 0.1, doors: [{ ...door, width: 2.6, height: 2.6, canopy: grey }],
  });
  for (const floor of [...floors.slice(1), top]) site.band(grey, tower, floor - 0.55, floor + (floor === top ? 1.5 : 0.95), -0.25, 0.75);
  // Stair towers rise past the roof with sloped heads.
  for (const [x, z, w, d] of [[-1267.6, 1403, 5.2, 7.5], [-1251.2, 1386, 3.4, 6.4]]) {
    site.box(buff, x, z, 60.5, 80.2, w, d, 0, true);
    site.slab(buff, [[x - w / 2, 82.2, z - d / 2], [x + w / 2, 80.2, z - d / 2], [x + w / 2, 80.2, z + d / 2], [x - w / 2, 82.2, z + d / 2]], 2.05);
  }
  // Roofs from the aerial: brown gravel with square rooflights in rows, fans and a duct on the podium.
  const f = new Fittings(new Grid(site, [0, 0]));
  for (const [x, z] of [[-1277, 1367], [-1270, 1367], [-1263, 1367], [-1258.6, 1371.6], [-1261, 1382], [-1258.6, 1386.6], [-1258.6, 1393.6], [-1258.6, 1401]]) f.skylight([x - 0.6, x + 0.6], [z - 0.6, z + 0.6], top, 0.4);
  for (let z = 1407; z < 1452; z += 7.2) for (const x of [-1277.4, -1269.6]) if (z > 1412 || x < -1272) f.skylight([x - 0.6, x + 0.6], [z - 0.6, z + 0.6], 65.95, 0.4);
  f.handler([-1283.4, -1280.4], [1366, 1370.6], top, 1.6, 2); f.handler([-1275.2, -1272.6], [1417, 1421.4], 65.95, 1.4, 2); f.handler([-1269.4, -1265.4], [1441, 1443], 65.95, 1.2, 2);
  site.box(f.metal, -1272, 1430, 66.3, 66.8, 0.7, 30); site.box(f.metal, -1262, 1437.4, 66.3, 66.8, 19, 0.6);
  f.vents(65.95, [[-1268.4, 1414, 0.8, 0.6], [-1268.4, 1418.4, 0.8, 0.6], [-1268.4, 1430, 0.8, 0.6], [-1267.6, 1436, 0.9, 0.9], [-1265.4, 1436, 0.9, 0.9], [-1255.4, 1436, 0.9, 0.9], [-1253.2, 1436, 0.9, 0.9]]);
  f.vents(top, [[-1256.6, 1370, 0.9, 0.7], [-1256.6, 1378, 0.8, 0.5], [-1254.6, 1404, 0.8, 0.5]]);
  site.text('Nierenberg Hall', -1257.9, 78.9, 1412.02, 0, 0.95, '#d9d3c6', '600 100px Palatino, Georgia, serif');
  return site.finish();
};

/** MESOM: concrete frame below, two floors wrapped in bands of redwood slats with strip windows between. */
export const buildMesom: FacadeBuilder = (context) => {
  const { site, ring, door } = own(context), { m } = site;
  const concrete = site.pattern('panels', 0xc0bbb0), slat = m.plain(0x8f4d30, 0.8), back = m.plain(0x4a2c20, 0.85), frame = m.plain(0x8a8f8f, 0.5, 0.2);
  const floors = [56.8, 61.1, 65.3], top = 69;
  // Skin behind the slats: windows in the gaps, dark sheathing elsewhere.
  block(site, {
    ring, floors: floors.slice(1), top, wall: back, windows: 'ribbon', frame, sill: 0.95, head: 2.55, pitch: 1.5, end: 0.7, shortest: 3, roof: site.tone(0xcfccc4), depth: 0.2, y0: 60.4,
    glass: site.glazing(0x2c403d), parapet: 0.3,
  });
  block(site, {
    ring: offsetRing(ring, -0.35), floors: [56.8], top: 60.45, wall: concrete, windows: 'punched', frame: m.plain(0x3d5b52, 0.6), sill: 0.1, head: 3, pitch: 4.8, width: 3.6, cols: 3, panes: 1,
    shortest: 5, roof: concrete, parapet: 0, glass: site.glazing(0x2c403d), doors: [{ ...door, width: 2.4, height: 2.5 }],
  });
  for (const edge of edgesOf(ring)) {
    if (edge.length < 1) continue;
    for (const [y0, y1] of [[60.5, 62.15], [63.75, 66.35], [67.95, 69.75]]) {
      for (let y = y0; y < y1; y += 0.155) site.onEdge(slat, edge, -0.2, edge.length + 0.2, y, y + 0.095, 0.16, 0.06);
      const n = Math.max(1, Math.round(edge.length / 2.4));
      for (let i = 0; i <= n; i++) site.onEdge(slat, edge, edge.length * i / n - 0.05, edge.length * i / n + 0.05, y0, y1, 0, 0.16);
    }
    if (edge.length > 7) {
      const n = Math.round(edge.length / 7.2);
      for (let i = 1; i < n; i++) site.onEdge(concrete, edge, edge.length * i / n - 0.45, edge.length * i / n + 0.45, 56, 68, -0.25, 0.32);
    }
  }
  // Concrete bookend with the address on the drive.
  const end = edgesOf(ring).filter((edge) => edge.length > 12).sort((a, b) => a.normal[1] - b.normal[1])[0];
  if (end) {
    site.onEdge(concrete, end, 5.4, end.length - 0.3, 56, 69.9, 0, 0.55);
    const at = (u: number): PlanPoint => [end.a[0] + end.dir[0] * u + end.normal[0] * 0.6, end.a[1] + end.dir[1] * u + end.normal[1] * 0.6];
    const [x, z] = at(end.length * 0.62);
    site.text('8880', x, 68.3, z, end.yaw, 0.85, '#3a3a38', '600 100px Palatino, Georgia, serif');
    site.text('Marine Ecosystem Sensing, Observation\nand Modeling Laboratory', x, 66.5, z, end.yaw, 0.3, '#3a3a38');
  }
  solar(site, -1352, 1222, -1343, 1234, top); solar(site, -1341, 1240, -1331, 1254, top);
  return site.finish();
};

/** NOAA Southwest Fisheries Science Center: a bent glazed bar with concrete floor plates above planted podium roofs. */
export const buildNoaa: FacadeBuilder = (context) => {
  const { site } = own(context), { m } = site;
  const concrete = site.pattern('boardForm', 0xc6bdad), shade = m.plain(0xb8552f, 0.6), frame = m.plain(0x9fa7a8, 0.5, 0.1), louvre = m.plain(0x8a573a, 0.8);
  const planted = site.ground('mulch', 0x81704f), gravel = site.tone(0xb7b0a0), glass = site.glazing(0x20343b);
  const top = 81.9, floors = [69.3, 73.5, 77.7];
  const bar = orientRing([[-1281, 1164], [-1229, 1142.5], [-1204.5, 1206], [-1203, 1214.5], [-1218, 1218.5], [-1220.5, 1229], [-1226, 1231], [-1235.5, 1218.5],
    [-1247.5, 1163], [-1264, 1169.5], [-1266.5, 1204.5], [-1276, 1204], [-1281.5, 1180]]);
  const slot: PlanPoint[] = [[-1229.5, 1177], [-1214.5, 1207], [-1223, 1210.5]];
  const outer = offsetRing(bar, -0.9);
  site.walls(outer, top, concrete, (edge) => edge.length < 5 ? [] : floors.flatMap((floor): Opening[] => {
    const entrance = edge.normal[1] > 0.95 && edge.a[0] < -1260;
    const solid = entrance ? 0.4 : Math.min(4.5, edge.length * 0.16);
    return [{ u0: solid, u1: edge.length - 0.5, y0: floor + (entrance && floor < 70 ? 0.03 : 0.3), y1: floor + 3.6, cols: Math.max(3, Math.round((edge.length - solid) / 1.6)), rows: 2, frame, door: entrance && floor < 70 }];
  }), { depth: 0.35, glass });
  for (const edge of edgesOf(outer)) if (edge.length >= 5) for (const floor of floors) {
    if (floor + 1.5 < Math.min(groundAsl(...edge.a), groundAsl(...edge.b))) continue;
    const solid = Math.min(4.5, edge.length * 0.16);
    site.onEdge(shade, edge, solid, edge.length - 0.5, floor + 2.5, floor + 2.6, 0.02, 0.7);
    for (let y = floor + 0.4; y < floor + 3.6 && edge.length > 12; y += 0.24) site.onEdge(louvre, edge, solid - 2.8, solid, y, y + 0.09, 0.05, 0.3);
  }
  for (const y of [73.5, 77.7, top]) site.band(concrete, bar, y - 0.32, y + (y === top ? 0.4 : 0.06), -0.9, 0.95);
  site.prism(gravel, bar, top - 0.2, top + 0.05, [slot]);
  site.prism(planted, offsetRing(bar, -2), top, top + 0.22, [offsetRing(orientRing(slot), 1.6)]);
  solar(site, -1244.5, 1163, -1236.5, 1181, top + 0.2); solar(site, -1241, 1181, -1232, 1197, top + 0.2);
  plant(site, top + 0.1, [[-1211, 1210, 8, 4, 1.6], [-1269, 1182, 3, 3, 1.2], [-1237, 1150, 5, 4, 1.4]]);

  // Podium with planted roofs, crossed by orange-edged ramps on the south side.
  const lower: [PlanPoint[], number][] = [
    [[[-1266.5, 1204.5], [-1263.6, 1233.4], [-1231.3, 1242.7], [-1212, 1237.6], [-1212, 1216], [-1218, 1218], [-1235.5, 1218], [-1247.5, 1164], [-1264, 1170]], 73.5],
    [[[-1204, 1205], [-1186.3, 1199.7], [-1180, 1229.2], [-1212, 1237.6], [-1212, 1216], [-1203.5, 1214]], 79.6],
    [[[-1284.5, 1187], [-1279.4, 1187], [-1276.4, 1204], [-1276.4, 1208.6], [-1284.5, 1208.6]], 72.4],
  ];
  for (const [ring, y] of lower) {
    site.walls(ring, y, concrete, (edge) => edge.length > 14 && edge.normal[1] > 0.4
      ? [{ u0: 1.4, u1: edge.length - 1.4, y0: y - 3.7, y1: y - 0.9, cols: Math.round(edge.length / 1.7), frame }] : [], { depth: 0.35, glass });
    site.flatRoof(ring, y - 0.05, planted, concrete, 0.7);
  }
  for (const [a, b] of [[[-1261, 1231.4], [-1231.5, 1240.2]], [[-1230.5, 1240.2], [-1213, 1235.8]], [[-1252, 1219.5], [-1240.5, 1208.6]]] as const)
    site.beam(shade, [a[0], 74.25, a[1]], [b[0], 74.25, b[1]], 0.9, 0.1);

  // Entrance at the end of the west arm: round columns, broad steps and the agency name.
  const foot = groundAsl(-1271.2, 1213.4);
  site.box(concrete, -1271.2, 1206.4, 66, 69.3, 9.6, 4.6);
  site.collide(-1271.2, 1206.4, 66, 69.3, 9.6, 4.6, 0, true, 'sio_deck');
  for (const x of [-1274.8, -1267.6]) site.column(concrete, x, 1205.6, 69.2, 73.2, 0.65, true);
  if (foot < 69.1) site.stairs(concrete, [-1271.2, foot, 1208.7 + (69.3 - foot) * 2.4], [-1271.2, 69.3, 1208.7], 9);
  for (const x of [-1273.6, -1268.8]) site.rail([[x, foot, 1208.7 + (69.3 - foot) * 2.4], [x, 69.3, 1208.7]], frame, { infill: 'none', height: 0.9 });
  site.text('SOUTHWEST FISHERIES SCIENCE CENTER', -1271.2, 73.4, 1204.95, 0, 0.26, '#3f3d38');
  return site.finish();
};

/** Hydraulics Laboratory: a wide steel barrel vault over dark boarded walls. */
export const buildHydraulics: FacadeBuilder = (context) => {
  const { site, door } = own(context), { m } = site;
  const board = site.pattern('boardsV', 0x5a4537), steel = site.pattern('seam', 0xb3b8b8, 0.5, 0.2), trim = m.plain(0x3b3029, 0.8);
  const x0 = -1380.4, x1 = -1348, z0 = 1332.8, z1 = 1382.7, spring = 52.6, rise = 5.2;
  block(site, {
    ring: rect(x0, z0, x1, z1), floors: [47.3], top: spring, wall: board, windows: 'punched', frame: trim, sill: 2.6, head: 4.1, pitch: 4.1, width: 3.2, cols: 3, roof: steel, parapet: 0,
    doors: [{ ...door, width: 3.6, height: 3.4, cols: 3 }],
  });
  const n = 14, at = (i: number, z: number, lift = 0): Vec3 => [x0 - 1 + (x1 - x0 + 2) * i / n, spring + 0.1 + rise * (1 - ((i / n - 0.5) * 2) ** 2) + lift, z];
  for (let i = 0; i < n; i++) {
    site.slab(steel, [at(i, z0 - 1.4), at(i + 1, z0 - 1.4), at(i + 1, z1 + 1.4), at(i, z1 + 1.4)], 0.3, trim);
    for (const z of [z0 + 0.05, z1 - 0.05]) site.faces(board, [[at(i, z, -0.25), at(i + 1, z, -0.25), [at(i + 1, z)[0], spring - 0.1, z], [at(i, z)[0], spring - 0.1, z]]]);
  }
  // Service end: roller doors to the yard, and two ridge vents seen on the aerial.
  const f = new Fittings(new Grid(site, [0, 0]));
  for (const x of [-1360.4, -1354.8]) f.shutter(f.metal, 's', z1, [x, x + 4], [groundAsl(x + 2, z1 + 1), groundAsl(x + 2, z1 + 1) + 3.6]);
  for (const z of [1340, 1346.6]) site.box(trim, -1356.5, z, spring + 3.6, spring + 4.4, 0.6, 3);
  for (const x of [x0 + 0.5, x1 - 0.5]) for (const z of [1345, 1358, 1371]) site.box(steel, x + (x < -1360 ? -0.62 : 0.62), z, 46.5, spring, 0.12, 0.12);
  for (const z of [z0 - 0.05, z1 + 0.05]) for (const x of [-1372, -1364.2, -1356.4]) site.box(site.glazing(), x, z, spring + 0.6, spring + 2.8, 5.6, 0.1);
  return site.finish();
};

/** Keck Center for Ocean Atmosphere Research, built with Spiess Hall: redwood boards in an olive steel frame. */
interface Keck { floors: number[]; top: number; lights?: readonly (readonly [x: number, z: number])[]; roof?: (site: Site, f: Fittings) => void }
const keck = ({ floors, top, lights = [], roof }: Keck): FacadeBuilder => (context) => {
  const { site, ring, door } = own(context), { m } = site, f = new Fittings(new Grid(site, [0, 0]));
  const { board, steel, rod, slat, glass } = steelAndRedwood(site), frame = m.plain(0x34362f, 0.55, 0.1), ribbed = site.pattern('seam', 0x8b867a, 0.75), buff = site.tone(0xc4b290);
  block(site, {
    ring, floors, top, wall: board, windows: 'punched', frame, glass, sill: 0.9, head: 2.7, pitch: 4.8, width: 3.9, cols: 3, end: 0.3, roof: ribbed, shortest: 5,
    eave: { out: 0.7, thick: 0.3, fascia: steel }, doors: [{ ...door, width: 2, height: 2.4, canopy: steel }], posts: { material: steel, pitch: 4.8, size: 0.22 },
  });
  for (const edge of edgesOf(ring)) if (edge.length > 5) {
    for (const y of [...floors.slice(1), top]) site.onEdge(steel, edge, 0, edge.length, y - 0.4, y - 0.08, 0, 0.2);
    site.onEdge(buff, edge, 0, edge.length, floors[0] - 1, floors[0] + 0.45, 0, 0.08);
    const n = Math.max(1, Math.round(edge.length / 4.8)), w = edge.length / n, p = (u: number, y: number): Vec3 => [edge.a[0] + edge.dir[0] * u + edge.normal[0] * 0.26, y, edge.a[1] + edge.dir[1] * u + edge.normal[1] * 0.26];
    for (let i = 0; i < n; i++) for (const [level, floor] of floors.entries()) {
      const a = w * i + 0.15, b = w * (i + 1) - 0.15, high = (floors[level + 1] ?? top) - 0.45;
      if (edge.length > 12 && i % 3 === 0) { site.beam(rod, p(a, floor + 0.2), p(b, high), 0.045); site.beam(rod, p(b, floor + 0.2), p(a, high), 0.045); }
      // Slatted steel sunshade on two brackets.
      for (let k = 0; k < 4; k++) site.onEdge(slat, edge, a + 0.2, b - 0.2, floor + 2.8, floor + 2.85, 0.16 + k * 0.2, 0.1);
      for (const u of [a + 0.4, b - 0.4]) site.onEdge(steel, edge, u - 0.03, u + 0.03, floor + 2.7, floor + 2.8, 0, 0.95);
    }
  }
  // Square rooflights with a glazed north slope, placed from the aerial.
  const yaw = edgesOf(ring).reduce((best, e) => e.length > best.length ? e : best).yaw, y = top + 0.3;
  for (const [x, z] of lights) { site.box(steel, x, z, y, y + 0.45, 1.9, 1.9, yaw); site.box(site.glazing(0x55686c), x, z, y + 0.45, y + 0.52, 1.7, 1.7, yaw); }
  roof?.(site, f);
  return site.finish();
};
export const buildKeck1 = keck({ floors: [68.05, 71.8], top: 75.2, lights: [...Array.from({ length: 8 }, (_, i): [number, number] => [-1231.5 + i * 3.6, 1270.7 - i * 0.8]), [-1229.5, 1274.4], [-1222.5, 1272.9], [-1215.5, 1271.3], [-1208.3, 1269.7]],
  roof: (_, f) => { f.vents(75.5, [[-1235, 1270, 0.8, 0.35], [-1232.6, 1268, 0.7, 0.3], [-1225.4, 1266.2, 0.7, 0.3], [-1217.4, 1263, 0.6, 0.25]]); } });
/** Two pavilions on the slope, each under a low folded roof. */
export const buildKeck2 = keck({ floors: [68.4, 72, 75.6], top: 79, roof: (site) => {
  const ribbed = site.pattern('seam', 0x7f7b71, 0.75), buff = site.tone(0x9a958a);
  for (const [z0, z1, skew] of [[1279.4, 1291.8, 1.4], [1294, 1306.4, 0]]) {
    site.slab(ribbed, [[-1206.4 + skew, 79.6, z0], [-1198.4 + skew, 80.7, z0], [-1198.4 + skew, 80.7, z1], [-1206.4 + skew, 79.6, z1]], 0.24, buff);
    site.slab(ribbed, [[-1199.4 + skew, 80.1, z0 + 1], [-1191.6 + skew, 79.5, z0 + 1], [-1191.6 + skew, 79.5, z1 - 0.6], [-1199.4 + skew, 80.1, z1 - 0.6]], 0.24, buff);
    site.box(site.glazing(0x55686c), -1198.5 + skew, (z0 + z1) / 2, 79.9, 80.5, 0.12, z1 - z0 - 1.6);
    site.box(buff, -1199 + skew, (z0 + z1) / 2, 79.3, 80, 14, z1 - z0 - 1.6);
  }
} });
export const buildKeck3 = keck({ floors: [68.15], top: 71.9, lights: [...Array.from({ length: 8 }, (_, i): [number, number] => [-1229.4, 1291 + i * 3.6]), [-1225, 1291], [-1225, 1298.2], [-1225, 1305.4], [-1225, 1312.6]] });
