import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { block, own, plant, solar } from './blocks';
import { groundAsl, offsetRing, rect } from './kit';
import type { Opening, Vec3 } from './kit';

/** Nierenberg Hall: grey board-formed trays with chamfered corners, buff stair towers and a low podium. */
export const buildNierenberg: FacadeBuilder = (context) => {
  const { site, door } = own(context), { m } = site;
  const grey = site.pattern('boardForm', 0x8f8c85), buff = site.tone(0xbfa98a), frame = m.plain(0x2f3335, 0.5), roof = site.tone(0xe6e4dd);
  const podium: PlanPoint[] = [[-1265, 1411], [-1247.3, 1411.2], [-1247.3, 1454.2], [-1281.7, 1454.2], [-1282.5, 1405.8], [-1272, 1395.7], [-1264.2, 1395.6]];
  block(site, {
    ring: podium, floors: [62.1], top: 66, wall: buff, windows: 'punched', frame, sill: 0.9, head: 2.6, pitch: 8.4, width: 6.4, cols: 7, roof: site.tone(0xb9b1a2), parapet: 0.5,
    band: { material: buff, out: 0.7, below: 0.9, above: 0 },
  });
  // Chamfered upper block over a recessed dark skin.
  const tower: PlanPoint[] = [[-1254.5, 1360.6], [-1252.5, 1362.6], [-1251.7, 1409.2], [-1253.7, 1411.2], [-1262.2, 1411.3], [-1264.2, 1409.3], [-1268.6, 1395.6], [-1269.2, 1378.9], [-1275.5, 1379.2], [-1284.5, 1390.1], [-1288.2, 1390.2], [-1290.2, 1388.2], [-1290.8, 1363.4], [-1288.8, 1361.4]];
  const floors = [62.3, 66.4, 70.3, 74.2], top = 78;
  block(site, {
    ring: offsetRing(orientRing(tower), -0.5), floors, top, wall: grey, windows: 'ribbon', frame, sill: 0.95, head: 3.4, pitch: 1.35, end: 0.05, shortest: 1.6, depth: 0.3, roof,
    glass: site.glazing(0x1b2224), parapet: 0.1, doors: [{ ...door, width: 2.6, height: 2.6, canopy: grey }],
  });
  for (const floor of [...floors.slice(1), top]) site.band(grey, tower, floor - 0.55, floor + (floor === top ? 1.5 : 0.95), -0.25, 0.75);
  // Stair towers rise past the roof with sloped heads.
  for (const [x, z, w, d] of [[-1267.6, 1403, 5.2, 7.5], [-1251.2, 1386, 3.4, 6.4]]) {
    site.box(buff, x, z, 60.5, 80.2, w, d, 0, true);
    site.slab(buff, [[x - w / 2, 82.2, z - d / 2], [x + w / 2, 80.2, z - d / 2], [x + w / 2, 80.2, z + d / 2], [x - w / 2, 82.2, z + d / 2]], 2.05);
  }
  plant(site, top, [[-1275, 1370, 9, 7, 2.2], [-1259, 1373, 5, 12, 1.8], [-1259, 1398, 5, 6, 1.6]]);
  site.text('Nierenberg Hall', -1257.9, 78.9, 1412.02, 0, 0.95, '#d9d3c6', '600 100px Palatino, Georgia, serif');
  return site.finish();
};

/** Shellback Way runs under Spiess Hall here (NAIP shows the road on both sides of the link): [west, east] in world x. */
export const SPIESS_PASSAGE = [-1247.6, -1237.2] as const;

/** The part of a ring west (-1) or east (1) of a north-south line. */
const beside = (ring: readonly PlanPoint[], line: number, side: -1 | 1): PlanPoint[] => ring.flatMap((a, i) => {
  const b = ring[(i + 1) % ring.length], inA = (a[0] - line) * side > 0, inB = (b[0] - line) * side > 0;
  const cut: PlanPoint = [line, a[1] + (b[1] - a[1]) * (line - a[0]) / (b[0] - a[0] || 1)];
  return [...inA ? [a] : [], ...inA !== inB ? [cut] : []];
});

/** Spiess Hall: buff walls below a grey upper band. Its upper floors bridge Shellback Way. */
export const buildSpiess: FacadeBuilder = (context) => {
  const { site, ring, door } = own(context), g = groundAsl(door.x, door.z);
  const buff = site.tone(0xc6b391), grey = site.tone(0x8d9190), frame = site.m.plain(0x33383a, 0.5);
  const [west, east] = SPIESS_PASSAGE, z0 = 1330.13, z1 = 1342.1;
  // Underside of the link, 3.9 m over the crown of the road.
  const link = groundAsl((west + east) / 2, z0) + 3.9;
  const style = { wall: buff, windows: 'ribbon', frame, sill: 1, head: 2.7, pitch: 1.5, end: 0.9, shortest: 5, roof: site.tone(0xdcdad3) } as const;
  block(site, { ...style, ring, floors: [g + 7.9], top: g + 11.8, y0: link, parapet: 0.8 });
  const lower = [g + 0.1, g + 4].filter((floor) => floor + 2.7 < link - 0.1), doors = [{ ...door, width: 2.4, height: 2.5, canopy: grey }];
  const wings = [beside(ring, west, -1), beside(ring, east, 1)];
  wings.forEach((wing, i) => block(site, { ...style, ring: wing, floors: lower, top: link, parapet: 0, doors: (i === 0) === door.x < west ? doors : [] }));
  site.box(site.tone(0xa9a08c), (west + east) / 2, (z0 + z1) / 2, link - 0.12, link + 0.02, east - west + 0.2, z1 - z0);
  for (const x of [west + 2.6, east - 2.6]) site.box(site.m.plain(0xf3ead2, 0.5), x, (z0 + z1) / 2, link - 0.18, link - 0.11, 0.3, 1.5);
  site.band(grey, ring, g + 10.7, g + 12.65, 0, 0.18);
  const long = edgesOf(ring).reduce((best, edge) => edge.length > best.length ? edge : best);
  site.text('Spiess Hall  8820', (long.a[0] + long.b[0]) / 2 + long.normal[0] * 0.24, g + 11.7, (long.a[1] + long.b[1]) / 2 + long.normal[1] * 0.24, long.yaw, 0.7, '#ece7db');
  plant(site, g + 11.8, [[-1258, 1342, 8, 5, 2], [-1236, 1342, 6, 5, 1.6]]);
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
  for (const z of [z0 - 0.05, z1 + 0.05]) for (const x of [-1372, -1364.2, -1356.4]) site.box(site.glazing(), x, z, spring + 0.6, spring + 2.8, 5.6, 0.1);
  return site.finish();
};

const RED = 0x9a3a28;
/** Keck Center for Ocean Atmosphere Research: red steel frames with rod braces and cedar infill. */
const keck = (floors: number[], top: number): FacadeBuilder => (context) => {
  const { site, ring, door } = own(context), { m } = site;
  const cedar = site.pattern('boardsH', 0xb98352), red = m.plain(RED, 0.6), rod = m.plain(0xc3c8c9, 0.4, 0.4), frame = m.plain(0x55595a, 0.5);
  block(site, {
    ring, floors, top, wall: cedar, windows: 'punched', frame, sill: 0.9, head: 2.5, pitch: 5.4, width: 3.2, cols: 3, end: 0.4, roof: site.tone(0xd3cfc4), shortest: 5,
    eave: { out: 0.8, thick: 0.35, fascia: red }, doors: [{ ...door, width: 2, height: 2.4, canopy: red }], posts: { material: red, pitch: 5.4, size: 0.3 },
  });
  for (const edge of edgesOf(ring)) if (edge.length > 10) {
    site.onEdge(red, edge, 0, edge.length, top - 0.55, top - 0.1, 0, 0.26);
    const n = Math.round(edge.length / 5.4);
    for (let i = 0; i < n; i += 3) {
      const p = (u: number, y: number): Vec3 => [edge.a[0] + edge.dir[0] * u + edge.normal[0] * 0.3, y, edge.a[1] + edge.dir[1] * u + edge.normal[1] * 0.3];
      const a = edge.length * i / n, b = edge.length * (i + 1) / n;
      site.beam(rod, p(a, floors[0] + 0.3), p(b, top - 0.4), 0.05, 0.05, 'cylinder');
      site.beam(rod, p(b, floors[0] + 0.3), p(a, top - 0.4), 0.05, 0.05, 'cylinder');
    }
    for (let i = 0; i < n; i++) for (const floor of floors) {
      const u = edge.length * (i + 0.5) / n;
      site.onEdge(red, edge, u - 1.8, u + 1.8, floor + 2.66, floor + 2.74, 0, 0.8);
    }
  }
  return site.finish();
};
export const buildKeck1 = keck([68.2, 71.8], 75.2);
export const buildKeck2 = keck([68.4, 72, 75.6], 79);
export const buildKeck3 = keck([68.1], 71.5);

/** Hillside laboratories without a clear published photo: plain storeys in the redwood and concrete used beside them. */
const plain = (options: { floors: number[]; top: number; redwood: boolean }): FacadeBuilder => (context) => {
  const { site, ring, door } = own(context), { m } = site;
  const board = site.pattern('boardsV', 0x7b4d35), concrete = site.pattern('boardForm', 0xb9ae9c), dark = m.plain(0x45342a, 0.8), wood = options.redwood;
  block(site, {
    ring, floors: options.floors, top: options.top, wall: wood ? board : concrete, windows: 'ribbon', frame: dark, sill: 0.95, head: 2.55, pitch: 1.5, end: 1, shortest: 4.5,
    roof: site.tone(0xc6c1b5), depth: 0.3, doors: [{ ...door, width: 2.2, height: 2.4, canopy: wood ? dark : concrete }],
    ...wood ? { eave: { out: 1.1, thick: 0.38, fascia: dark, soffit: board }, posts: { material: dark, pitch: 4.6, size: 0.2 } }
      : { band: { material: concrete, out: 0.4, below: 0.35, above: 0.8 } },
  });
  return site.finish();
};
export const buildMarineConservation = plain({ floors: [60.2, 64.2, 68.2], top: 72, redwood: false });
export const buildIsaacs = plain({ floors: [51.2, 55, 58.8], top: 62.4, redwood: true });
export const buildDrillingWest = plain({ floors: [49.2], top: 53.1, redwood: true });
export const buildDrillingEast = plain({ floors: [50.7, 54.3], top: 57.8, redwood: true });
export const buildDrillingC = plain({ floors: [50.3], top: 53.9, redwood: true });
export const buildOdp = plain({ floors: [50.7], top: 54.6, redwood: true });
export const buildHubbsConference = plain({ floors: [19.4, 23.8], top: 27.6, redwood: true });
