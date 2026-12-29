import * as THREE from 'three';
import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { orientRing } from '../facadeKit';
import { OCEAN_Y } from '../../terrain';
import { Frame, groundAsl, lowest, offsetRing, Site, type Opening, type Vec3 } from './kit';
import { extrude, metalBuilding, rafters, roofSheet, seeded, sideOf, wallLamp, type Fitting, type Skin } from './metalBuilding';

/*
 * Seaweed Canyon, the stores and workshops of Scripps below the upper campus. Three dark metal high-bay stores
 * (Eelgrass, Rockweed and Limu), the older block workshop Coralina on its terrace and little Kelp. Plans follow the
 * aerial; walls of Eelgrass and Rockweed and the west side of Coralina follow landLAB's photographs.
 */
const BRONZE = [0x776c5b, 0x726859, 0x7c715f], SAGE = [0xaab2a0, 0xa5ae9c, 0xafb6a6];

function skin(site: Site, walls: readonly number[], roof = 0xbdb8a6): Skin {
  const { m } = site;
  return {
    wall: walls.map((c) => site.pattern('sheetMetal', c, 0.62)), trim: m.plain(0x8f8762, 0.6, 0.1), roof: site.pattern('roofPan', roof, 0.55, 0.1), rooflight: m.plain(0xdde0da, 0.35),
    steel: m.plain(0xa7aaa5, 0.5, 0.35), leaf: site.pattern('sheetMetal', 0x8d8a7e, 0.55, 0.2), door: m.plain(0x4a453b, 0.6, 0.1), dark: m.plain(0x24221e, 0.9), core: m.plain(new THREE.Color(walls[0]).multiplyScalar(0.45).getHex(), 0.9), lamp: m.glass(0xf0e8d2, 0xffe3b4),
  };
}

/** Raised metal lettering on a wall. */
function sign(site: Site, value: string, side: ReturnType<typeof sideOf>, at: number, y: number, height: number, color = '#cfccc2') {
  const { edge, along } = side, u = along(at), out = 0.05;
  site.text(value, edge.a[0] + edge.dir[0] * u + edge.normal[0] * out, y, edge.a[1] + edge.dir[1] * u + edge.normal[1] * out, edge.yaw, height, color, '500 100px "Palatino Linotype", Palatino, Georgia, serif');
}

/** Red fire-alarm gong. */
function gong(site: Site, side: ReturnType<typeof sideOf>, at: number, y: number) {
  const { edge, along } = side, u = along(at), p = (out: number): Vec3 => [edge.a[0] + edge.dir[0] * u + edge.normal[0] * out, y, edge.a[1] + edge.dir[1] * u + edge.normal[1] * out];
  site.beam(site.m.plain(0xb3261c, 0.45), p(0.02), p(0.14), 0.34, 0.34, 'cylinder');
}

/** Bundled conduits that climb a wall, clipped at intervals. */
function conduits(site: Site, metal: THREE.Material, side: ReturnType<typeof sideOf>, at: number, count: number, y0: number, y1: number) {
  const { edge, along } = side, u = along(at);
  for (let i = 0; i < count; i++) site.onEdge(metal, edge, u + i * 0.075, u + i * 0.075 + 0.055, y0, y1, 0.04, 0.055);
  for (let y = y0 + 0.6; y < y1; y += 1.3) site.onEdge(metal, edge, u - 0.05, u + count * 0.075 + 0.03, y, y + 0.05, 0.01, 0.1);
}

function bollards(site: Site, frame: Frame, at: readonly PlanPoint[]) {
  for (const [s, t] of at) { const [x, z] = frame.at(s, t), g = groundAsl(x, z); site.column(site.m.plain(0xe3b51f, 0.6), x, z, g - 0.2, g + 1.05, 0.17, true); }
}

const EELGRASS = new Frame(-1086.5, 1754, 0.5525, 0.8335), CORALINA = new Frame(-1069.7, 1736.1, 0.581, 0.814);
const LIMU = new Frame(-1120, 1806.2, 0, 1), ROCKWEED = new Frame(-1074.2, 1833.4, 0, 1);

const dock = (rollers: readonly number[], doors: readonly number[]): Fitting[] => [
  ...rollers.map((at): Fitting => ({ kind: 'roller', at })), ...doors.map((at): Fitting => ({ kind: 'door', at })),
];

/** One slope from the dock down to Kelp, run out six metres over the lorries. */
export const eelgrass: FacadeBuilder = (context) => {
  const site = Site.facade(context), c = skin(site, BRONZE), floor = 58.7, rollers = [-18, -10, 6, 14];
  const b = { frame: EELGRASS, s0: -25.2, s1: 25.2, t0: -6.4, t1: 11.7 };
  metalBuilding(site, c, {
    ...b, floor, over: 0.35, panel: 0.92, rib: 0.92, bay: 6.3, roof: [[-12.9, 66.24], [12.1, 64.24]], gutters: [12.1],
    fittings: {
      low: dock(rollers, [-14, -2, 10, 20]),
      start: [{ kind: 'louvre', at: -2.2, y: 4 }, { kind: 'door', at: 10.2, w: 1.7, y: -0.3 }],
      end: [{ kind: 'louvre', at: -4.4, y: 4, w: 1.3 }], high: [{ kind: 'door', at: -17 }, { kind: 'window', at: -12, y: 3.6 }, { kind: 'window', at: 18, y: 3.6 }],
    },
    rooflights: [-21, -12.5, -4, 4.5, 13, 21].flatMap((s) => [[s, -7, 3.4], [s + 1.8, 5, 3.4]] as const),
  });
  const west = sideOf(b, 'start'), east = sideOf(b, 'end');
  conduits(site, c.steel, west, 0.2, 2, 58, 64.2); conduits(site, c.steel, west, 2, 5, 58, 64);
  sign(site, '2275', east, 8.4, 63.6, 0.62); sign(site, 'Eelgrass', east, 8.4, 62.95, 0.5); gong(site, east, 9.4, 60.9);
  for (const [side, at] of [[east, 5.4], [east, -4.4], [west, 5]] as const) wallLamp(site, c, side.edge, side.along(at), side === east && at < 0 ? 61.9 : 62.6);
  site.column(c.steel, ...EELGRASS.at(24.6, 7.6), 64.5, 66.6, 0.05);
  bollards(site, EELGRASS, rollers.flatMap((s): PlanPoint[] => [[s - 2.15, -7.3], [s + 2.15, -7.3]]));
  return site.finish();
};

/** Small sage-green building against Eelgrass, with vents along its ridge. */
export const kelp: FacadeBuilder = (context) => {
  const site = Site.facade(context), c = { ...skin(site, SAGE), trim: site.m.plain(0xd8d8cc, 0.65) }, floor = 56.8;
  metalBuilding(site, c, {
    frame: EELGRASS, s0: -6, s1: 12.9, t0: 11.95, t1: 24.2, floor, over: 0.25, panel: 0.92, rib: 0.92, bay: 4.7, roof: [[11.98, 62.45], [18, 63.2], [24.55, 62.4]], gutters: [24.55],
    fittings: { end: [{ kind: 'roller', at: 15.6, w: 3 }, { kind: 'door', at: 21 }], high: [-2.6, 2, 6.4, 10.4].map((at) => ({ kind: 'window', at, y: 1.6 })), start: [{ kind: 'door', at: 21, y: 0.4 }, { kind: 'window', at: 16, y: 1.8 }] },
    vents: [[0.4, 18, 3.4], [7.6, 18, 3]], rooflights: [[-3.4, 21.4, 3], [4.4, 21.4, 3], [11, 21.4, 3]],
  });
  sign(site, 'Kelp', sideOf({ frame: EELGRASS, s0: -6, s1: 12.9, t0: 11.95, t1: 24.2 }, 'end'), 21, 60.6, 0.4);
  return site.finish();
};

/** Low gable whose yard side is open under the roof, on posts at the outer frames. */
export const limu: FacadeBuilder = (context) => {
  const site = Site.facade(context), c = skin(site, BRONZE), floor = 56.05, rollers = [-15, -7.5, 7.5, 15];
  const b = { frame: LIMU, s0: -21.6, s1: 21.4, t0: -4.4, t1: 10.4 };
  metalBuilding(site, c, {
    ...b, floor, over: 0.3, panel: 0.92, rib: 0.92, bay: 7.17, roof: [[-11.2, 61.75], [0, 62.45], [10.8, 61.78]], gutters: [10.8],
    fittings: { low: dock(rollers, [-11, 0, 11.2, 19.4]), start: [{ kind: 'louvre', at: 7.5, y: 3.4 }, { kind: 'door', at: 1 }], end: [{ kind: 'louvre', at: 7.5, y: 3.4 }, { kind: 'roller', at: 1, w: 3 }], high: [{ kind: 'louvre', at: -10, y: 3.2 }, { kind: 'louvre', at: 10, y: 3.2 }] },
    rooflights: [-18, -9, 0, 11.6, 18].flatMap((s) => [[s, -5.6, 3], [s, 5.4, 3]] as const),
  });
  for (let i = 0; i <= 6; i += 2) {
    const [x, z] = LIMU.at(b.s0 + 0.2 + 42.6 * i / 6, -10.4);
    site.box(c.trim, x, z, groundAsl(x, z) - 0.4, 61.3, 0.26, 0.26, 0, true);
    site.box(site.tone(0xaaa79c), x, z, groundAsl(x, z) - 0.4, groundAsl(x, z) + 0.25, 0.6, 0.6, 0, true);
  }
  const north = sideOf(b, 'start');
  sign(site, 'Limu', north, -1.6, 60.05, 0.42);
  // Air unit and hatch beside the ridge.
  LIMU.box(site, c.steel, -8.4, -7.2, 0.2, 2.2, 62.3, 63.1); LIMU.box(site, c.trim, -8.6, -7, -1, -0.5, 62.3, 63);
  bollards(site, LIMU, rollers.flatMap((s): PlanPoint[] => [[s - 2.15, -5.3], [s + 2.15, -5.3]]));
  return site.finish();
};

/** Tall gable with six ridge vents and a lower canopy along the yard. */
export const rockweed: FacadeBuilder = (context) => {
  const site = Site.facade(context), c = skin(site, BRONZE), floor = 55.45, rollers = [-19, -11, 3, 11, 20];
  const b = { frame: ROCKWEED, s0: -24.5, s1: 25.3, t0: -9.6, t1: 9.4 };
  metalBuilding(site, c, {
    ...b, floor, over: 0.3, panel: 0.92, rib: 0.92, bay: 7.1, roof: [[-10, 63.45], [0, 64.02], [10, 63.45]], gutters: [-10],
    fittings: { high: dock(rollers, [-15, -4, 7, 15.6]), start: [{ kind: 'louvre', at: -7, y: 5.3, w: 1.6, h: 1 }], end: [{ kind: 'louvre', at: -5, y: 5 }], low: [{ kind: 'louvre', at: -12, y: 4.6 }, { kind: 'door', at: 0 }, { kind: 'louvre', at: 12, y: 4.6 }] },
    vents: [[-20.6, 0, 2.6], [-13.2, 0, 2.6], [-6, 0, 2.6], [8.8, 0, 2.8], [14.8, 0, 2.8], [21.2, 0, 2.8]],
    rooflights: [-21, -13, -4.4, 5.6, 16.4, 22.4].flatMap((s) => [[s, -4.8, 3], [s, 5, 3]] as const),
  });
  for (const [s0, s1, eave] of [[-24.8, -9.4, 14], [-9.4, 20.6, 16.1]]) {
    const high = [9.7, 63.12] as const, low = [eave, 63.12 - (eave - 9.7) * 0.055] as const;
    roofSheet(site, c, ROCKWEED, s0, s1, high, low); rafters(site, c, ROCKWEED, s0, s1, high, low, 7.4);
    site.beam(c.trim, ROCKWEED.p(s0, low[1] - 0.1, eave), ROCKWEED.p(s1, low[1] - 0.1, eave), 0.09, 0.28);
  }
  const north = sideOf(b, 'start');
  sign(site, '2215', north, 5, 62.2, 0.85); sign(site, 'Rockweed', north, 5, 61.35, 0.68); gong(site, north, 5.6, 58.9);
  wallLamp(site, c, north.edge, north.along(-1), 61.4);
  site.column(c.steel, ...ROCKWEED.at(-24.2, 5.2), 63, 65.6, 0.05);
  bollards(site, ROCKWEED, rollers.flatMap((s): PlanPoint[] => [[s - 2.15, 10.3], [s + 2.15, 10.3]]));
  return site.finish();
};

/** Long workshop of tan split-face block under a flat roof with a blue edge, above a block retaining wall. */
export const coralina: FacadeBuilder = (context) => {
  const site = Site.facade(context), f = CORALINA, c = skin(site, SAGE), block = site.pattern('splitFace', 0xc9af90, 0.95), blue = site.m.plain(0x3a6ea6, 0.5, 0.1), soffit = site.m.plain(0xc7b493, 0.85);
  const b = { frame: f, s0: -30.2, s1: 30.2, t0: -5.4, t1: 5.4 }, ring = f.rect(b.s0, b.t0, b.s1, b.t1), top = 65.6, walk = 61.9;
  const west = sideOf(b, 'high'), east = sideOf(b, 'low'), galvanised = site.m.plain(0xb4bab9, 0.45, 0.4), sash = site.m.plain(0x6e6a5f, 0.6);
  const on = (side: typeof west, at: number, w: number, y0: number, h: number, more: Partial<Opening> = {}): Opening => { const u = side.along(at); return { u0: u - w / 2, u1: u + w / 2, y0, y1: y0 + h, frame: sash, ...more }; };
  const doors = [-24, -8, 7, 21], floorAt = (at: number) => { const [x, z] = f.at(at, b.t0 - 0.8); return groundAsl(x, z) + 0.05; };
  site.walls(ring, top, block, (edge) => {
    if (edge.normal[0] * west.edge.normal[0] + edge.normal[1] * west.edge.normal[1] > 0.9) return [
      ...doors.map((at) => on(west, at, 1.05, walk, 2.1, { fill: c.door, door: true })),
      ...[-28, -20, -16, -12, -3.5, 1.5, 12, 16.5, 25.5].map((at) => on(west, at, 1.5, walk + 1.05, 1.05, { cols: 2 })),
    ];
    if (edge.normal[0] * east.edge.normal[0] + edge.normal[1] * east.edge.normal[1] > 0.9) return [
      ...[-22, -10, 4, 17].flatMap((at) => [on(east, at, 3.2, floorAt(at), 2.9, { fill: c.leaf, door: true }), on(east, at + 4, 1.05, floorAt(at + 4), 2.1, { fill: c.door, door: true }), on(east, at + 7.4, 1.7, top - 2.05, 1.05, { cols: 2 })]),
    ];
    return [];
  }, { depth: 0.24 });
  // Slats and lamps of the vehicle doors on the drive.
  for (const at of [-22, -10, 4, 17]) {
    const u = east.along(at), g = floorAt(at);
    for (let i = 0; i < 17; i++) site.onEdge(c.leaf, east.edge, u - 1.55, u + 1.55, g + 0.17 * i, g + 0.17 * i + 0.13, -0.17, 0.03);
    wallLamp(site, c, east.edge, u, g + 3.3);
  }
  // Eave: boarded soffit, tan fascia and folded blue flashing.
  const eave = offsetRing(orientRing(ring), 0.45);
  site.prism(soffit, eave, top - 0.24, top - 0.06); site.prism(blue, offsetRing(eave, 0.04), top - 0.06, top + 0.06); site.prism(site.tone(0xc0bba9), offsetRing(eave, -0.1), top + 0.02, top + 0.09);
  for (const [s, w, d, h] of [[-27.7, 1.9, 1.5, 1.1], [-27.6, 1, 1, 0.7]] as const) f.box(site, c.steel, s - w / 2, s + w / 2, d > 1.2 ? -3 : 1.6, d > 1.2 ? -1.5 : 2.6, top, top + h);
  for (const s of [-13.1, -4.4, 4.2, 12.7, 21.4]) { f.box(site, c.rooflight, s - 0.45, s + 0.45, -0.6, 0.6, top, top + 0.5); f.box(site, c.steel, s - 0.55, s + 0.55, -0.7, 0.7, top, top + 0.24); }
  for (const [s, t] of [[-20, 2.6], [-9, -2.4], [0.6, 3.1], [9.8, -2.8], [17, 2.2], [26, -1.6]]) site.column(c.steel, ...f.at(s, t), top, top + 0.55, 0.16);

  // Service pipes along the walk, dropping at each door, with their brackets.
  for (const [y, size] of [[top - 0.55, 0.09], [top - 0.75, 0.06]]) site.beam(galvanised, f.p(-29.6, y, b.t1 + 0.1), f.p(27, y, b.t1 + 0.1), size, size, 'cylinder');
  for (const at of [-26, -18.2, -5.8, 4, 14.4, 23.4]) conduits(site, galvanised, west, at, 1 + Math.floor(seeded(at, 3) * 3), walk + 0.3 + seeded(at, 9), top - 0.5);
  for (const at of doors) wallLamp(site, c, west.edge, west.along(at), walk + 2.5);

  // Terrace walk on its retaining wall above the Eelgrass yard, with a galvanised guard.
  const deck = f.rect(-29.6, b.t1, 29.8, b.t1 + 2.9), wallRing = f.rect(-26, b.t1 + 2.6, 30.1, b.t1 + 2.95), foot = Math.min(lowest(deck), lowest(wallRing)) - 0.8;
  site.prism(site.tone(0xc9c1b1), deck, foot, walk); site.deck(deck, foot, walk, 1);
  site.prism(block, wallRing, foot, walk + 0.1); site.band(soffit, wallRing, walk + 0.1, walk + 0.18, -0.36, 0.42);
  // Slope from the drive up to the north end of the walk.
  const low = groundAsl(...f.at(-36, b.t1 + 1.45)) + 0.02;
  site.slab(site.tone(0xc9c1b1), [f.p(-36, low, b.t1), f.p(-29.55, walk, b.t1), f.p(-29.55, walk, b.t1 + 2.9), f.p(-36, low, b.t1 + 2.9)], 0.9);
  site.ramp(f.p(-36, low, b.t1 + 1.45), f.p(-29.6, walk, b.t1 + 1.45), 2.9);
  const [sx, sz] = f.at(2, b.t1 + 2.78);
  site.collide(sx, sz, foot, walk + 0.15, 56, 0.36, f.yaw);
  site.rail([f.p(-25.8, walk + 0.12, b.t1 + 2.78), f.p(29.9, walk + 0.12, b.t1 + 2.78), f.p(29.9, walk + 0.12, b.t1 + 0.2)], galvanised, { rails: 2, spacing: 1.9, size: 0.055, height: 0.98 });
  const north = sideOf(b, 'start');
  sign(site, 'Coralina', north, 0.6, 64, 0.42, '#4d4437');
  wallLamp(site, c, north.edge, north.along(-3.6), 64.2);
  return site.finish();
};

/** Points on a jittered grid inside a ring. */
function scatter(ring: readonly PlanPoint[], step: number, seed: number): PlanPoint[] {
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), out: PlanPoint[] = [];
  for (let x = Math.min(...xs); x < Math.max(...xs); x += step) for (let z = Math.min(...zs); z < Math.max(...zs); z += step) {
    const px = x + (seeded(x, z, seed) - 0.5) * step * 1.1, pz = z + (seeded(z, x, seed + 1) - 0.5) * step * 1.1;
    let inside = false;
    ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; if ((a[1] > pz) !== (b[1] > pz) && px < a[0] + (b[0] - a[0]) * (pz - a[1]) / (b[1] - a[1])) inside = !inside; });
    if (inside) out.push([px, pz]);
  }
  return out;
}

/** Bioswales of river stone with grasses, traced from the aerial. `kerb` counts the edges, from the first, that carry a red kerb. */
const SWALES: { ring: PlanPoint[]; kerb: number; stones: number }[] = [
  { ring: [[-1069.6, 1792.4], [-1063.3, 1789.4], [-1057.8, 1785.6], [-1053.6, 1780.4], [-1052.2, 1775], [-1052.6, 1769], [-1053.9, 1769], [-1053.8, 1773.8], [-1055.7, 1778.2], [-1060.2, 1782.7], [-1065.3, 1786.1], [-1069.8, 1789.3]], kerb: 5, stones: 0.8 },
  { ring: [[-1087.4, 1801], [-1066, 1801], [-1065.4, 1808.2], [-1087.4, 1808.2]], kerb: 1, stones: 0.55 },
  { ring: [[-1106.1, 1721.7], [-1101.7, 1720.6], [-1098.3, 1723.9], [-1097.6, 1728.8], [-1109, 1736.4], [-1110.2, 1733.3], [-1108.3, 1726.1]], kerb: 2, stones: 0.8 },
  { ring: [[-1111.7, 1740.9], [-1110.6, 1741.4], [-1106.4, 1747.6], [-1116.7, 1754.2], [-1118.3, 1752.2], [-1118.3, 1746.7]], kerb: 0, stones: 1 },
];

/** Block wall that holds the road above the Eelgrass yard, with the level behind it (sculpt feature `canyon-road-bank`). */
const ROAD_WALL: readonly (readonly [x: number, z: number, top: number])[] = [[-1055.4, 1760.2, 62.2], [-1055.8, 1766, 62.4], [-1054.6, 1770, 62], [-1054.2, 1774, 61.7], [-1056, 1778.5, 61.2], [-1060.5, 1783, 60.3], [-1065.5, 1786.5, 59.4], [-1070, 1789.5, 58.5]];

/** Open fishing boat on a trailer: pointed bow, tapering stern, two thwarts and an outboard. */
function boat(site: Site, x: number, z: number, yaw: number, length: number, hull: THREE.Material) {
  const f = new Frame(x, z, Math.cos(yaw), -Math.sin(yaw)), g = groundAsl(x, z), steel = site.m.plain(0x8f9698, 0.5, 0.4), tyre = site.m.plain(0x232323, 0.9), white = site.m.plain(0xe7e6df, 0.6), n = 7;
  const half = (k: number) => length * 0.19 * Math.min(1, 1.35 * Math.sqrt(Math.max(0, 1 - k ** 2.4))) * (0.86 + 0.14 * Math.min(1, k * 4));
  const keel = (k: number) => g + 0.55 + 0.5 * k ** 3, sheer = (k: number) => g + 1.25 + 0.35 * k * k, s = (k: number) => (k - 0.5) * length;
  for (let i = 0; i < n; i++) {
    const [a, b] = [i / n, (i + 1) / n];
    for (const side of [1, -1]) site.faces(hull, [[f.p(s(a), keel(a), 0), f.p(s(b), keel(b), 0), f.p(s(b), sheer(b), side * half(b)), f.p(s(a), sheer(a), side * half(a))]]);
    for (const side of [1, -1]) site.beam(white, f.p(s(a), sheer(a), side * half(a)), f.p(s(b), sheer(b), side * half(b)), 0.09, 0.06);
  }
  site.faces(hull, [[f.p(s(0), keel(0), 0), f.p(s(0), sheer(0), half(0)), f.p(s(0), sheer(0), -half(0))]]);
  for (const k of [0.25, 0.55]) f.box(site, white, s(k) - 0.14, s(k) + 0.14, -half(k) * 0.86, half(k) * 0.86, g + 1.05, g + 1.12);
  f.box(site, tyre, s(0) - 0.4, s(0) - 0.05, -0.16, 0.16, g + 0.75, g + 1.6);
  for (const t of [-0.35, 0.35]) site.beam(steel, f.p(s(0.1), g + 0.45, t), f.p(s(1) + 0.9, g + 0.45, 0), 0.08);
  for (const t of [-1, 1]) site.beam(tyre, f.p(s(0.3), g + 0.3, t * length * 0.17), f.p(s(0.3), g + 0.3, t * (length * 0.17 + 0.18)), 0.6, 0.6, 'cylinder');
  site.collide(x, z, g, g + 1.5, length, length * 0.4, f.yaw);
}

/** Freight container with corrugated sides, end doors and corner posts. */
function container(site: Site, x: number, z: number, yaw: number, length: number, color: number) {
  const f = new Frame(x, z, Math.cos(yaw), -Math.sin(yaw)), g = groundAsl(x, z) + 0.12, paint = site.pattern('sheetMetal', color, 0.6, 0.1), h = 2.5, w = 1.2, l = length / 2;
  f.box(site, paint, -l + 0.05, l - 0.05, -w + 0.05, w - 0.05, g, g + h - 0.04);
  for (let s = -l + 0.25; s < l - 0.2; s += 0.28) for (const t of [-w + 0.02, w - 0.02]) f.box(site, paint, s, s + 0.14, t - 0.025, t + 0.025, g + 0.14, g + h - 0.12);
  for (const s of [-l, l]) for (const t of [-w, w]) f.box(site, paint, s - 0.07, s + 0.07, t - 0.07, t + 0.07, g - 0.12, g + h);
  for (const y of [g, g + h - 0.12]) { for (const t of [-w, w]) f.box(site, paint, -l, l, t - 0.05, t + 0.05, y, y + 0.12); for (const s of [-l, l]) f.box(site, paint, s - 0.05, s + 0.05, -w, w, y, y + 0.12); }
  for (const t of [-0.75, -0.3, 0.3, 0.75]) f.box(site, site.m.plain(0xb8bab6, 0.5, 0.3), l + 0.01, l + 0.05, t - 0.02, t + 0.02, g + 0.1, g + h - 0.1);
  site.collide(x, z, g - 0.3, g + h, length, 2.4, f.yaw);
}

/** Planting, kerbs, boats and stores of the yard, and the old gabled building at its south end that no map names. */
export function canyonGrounds(site: Site): void {
  const { m } = site, stone = site.ground('earth', 0x8a817a), kerb = m.plain(0xa8433a, 0.85), pebble = m.plain(0x978e87, 0.95), plants: THREE.Matrix4[] = [], stones: THREE.Matrix4[] = [];
  const up = new THREE.Vector3(0, 1, 0), turn = new THREE.Quaternion();
  // Concrete yard between the stores, which the land cover reads as scrub.
  site.drape(site.tone(0xc3b8a4), orientRing([[-1111.6, 1772.4], [-1103.6, 1779.6], [-1094.4, 1792.4], [-1088, 1793.2], [-1087.4, 1800.8], [-1088, 1808.4], [-1083.6, 1808.4], [-1083.4, 1855], [-1114.6, 1855], [-1115.6, 1828], [-1115.6, 1784.6], [-1111.4, 1784]]), 0.075, 2);
  for (const [n, swale] of SWALES.entries()) {
    site.drape(stone, orientRing(swale.ring), 0.07, 1.5);
    for (let i = 0; i < swale.kerb; i++) {
      const a = swale.ring[i], b = swale.ring[i + 1], parts = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2);
      const p = (k: number): Vec3 => { const x = a[0] + (b[0] - a[0]) * k / parts, z = a[1] + (b[1] - a[1]) * k / parts; return [x, groundAsl(x, z) + 0.05, z]; };
      for (let k = 0; k < parts; k++) site.beam(kerb, p(k), p(k + 1), 0.16, 0.22);
    }
    for (const [x, z] of scatter(swale.ring, swale.stones, n)) {
      const size = 0.09 + 0.14 * seeded(x, z) ** 2, flat = 0.6 + 0.3 * seeded(z, x);
      stones.push(new THREE.Matrix4().compose(new THREE.Vector3(x, groundAsl(x, z) + OCEAN_Y + 0.08 + size * 0.2, z), turn.setFromAxisAngle(up, x * 9).clone(), new THREE.Vector3(size, size * flat, size * (0.8 + 0.5 * seeded(x, x)))));
    }
    for (const [x, z] of scatter(swale.ring, 1.5, n + 20)) if (seeded(x, z, 5) > 0.22) plants.push(new THREE.Matrix4().makeTranslation(x, groundAsl(x, z) + OCEAN_Y, z));
  }
  // The world swaps these cones for real grasses, sages and shrubs (vegetation/authoredPlants.ts).
  const grass = new THREE.InstancedMesh(new THREE.ConeGeometry(0.35, 0.8, 5).translate(0, 0.4, 0), m.plain(0x7f8a55, 0.9), plants.length);
  plants.forEach((matrix, i) => grass.setMatrixAt(i, matrix));
  grass.name = 'scripps_planting_grass';
  const cobbles = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), pebble, stones.length);
  stones.forEach((matrix, i) => cobbles.setMatrixAt(i, matrix));
  cobbles.name = 'scripps_river_stones';
  site.batch.add(grass); site.batch.add(cobbles);

  const block = site.pattern('splitFace', 0xc9af90, 0.95), coping = site.tone(0xc7bca6), rail = m.plain(0xb4bab9, 0.45, 0.4);
  ROAD_WALL.slice(1).forEach(([bx, bz, top], i) => {
    const [ax, az, high] = ROAD_WALL[i], f = new Frame(ax, az, bx - ax, bz - az), l = Math.hypot(bx - ax, bz - az);
    extrude(site, block, new Frame(ax, az, f.at(0, 1)[0] - ax, f.at(0, 1)[1] - az), -0.15, 0.15, [[0.12, 57], [0.12, high], [-l - 0.12, top], [-l - 0.12, 57]]);
    site.beam(coping, [ax, high + 0.05, az], [bx, top + 0.05, bz], 0.4, 0.1);
    site.collide((ax + bx) / 2, (az + bz) / 2, 57, Math.min(high, top) + 0.1, l, 0.3, f.yaw);
  });
  site.rail(ROAD_WALL.map(([x, z, top]) => [x, top + 0.1, z] as const), rail, { rails: 2, spacing: 1.9, size: 0.05, height: 0.95 });

  // Boats beside Limu and containers in the yard, as parked in the aerial.
  for (const [i, [x, z, length]] of ([[-1118.6, 1768.6, 5.6], [-1118.8, 1771.4, 5], [-1122.6, 1774.6, 6.6]] as const).entries()) boat(site, x, z, 0.06 - i * 0.05, length, m.plain([0xe6e5de, 0xdfe3e2, 0xc9b03c][i], 0.55));
  for (const [x, z, yaw, length, color] of [[-1096.4, 1820.1, Math.PI / 2, 6.1, 0xe5e6e0], [-1093.8, 1820.1, Math.PI / 2, 6.1, 0xe5e6e0], [-1091.2, 1820.1, Math.PI / 2, 6.1, 0x5f86ab], [-1113.8, 1849.2, Math.PI / 2, 6.1, 0xe5e6e0], [-1106, 1849, Math.PI / 2, 6.1, 0xe5e6e0]] as const) container(site, x, z, yaw, length, color);

  // Hydrant with its red standpipe, and the call box by the yard.
  const red = m.plain(0xb3241b, 0.5);
  for (const [x, z] of [[-1064.4, 1799.6], [-1057.4, 1770.6]]) {
    const g = groundAsl(x, z);
    site.column(red, x, z, g - 0.1, g + 0.62, 0.22, true); site.column(red, x, z, g + 0.62, g + 0.74, 0.14); site.column(red, x + 0.8, z + 0.3, g - 0.1, g + 1, 0.13, true);
    for (const y of [0.38, 0.52]) site.beam(red, [x - 0.2, g + y, z], [x + 0.2, g + y, z], 0.1, 0.1, 'cylinder');
  }

  const c = { ...skin(site, [0xcdbf9b, 0xc8ba97], 0xc9b98f), trim: m.plain(0xa99b78, 0.7) }, floor = 55.4;
  for (const [f, s0, s1, half, vent, skylights] of [[new Frame(-1098.6, 1864.3, 1, 0), -15.6, 15.4, 9, -4.7, [-10.6, -5.2, 3.9, 11.4]], [new Frame(-1075.8, 1866.4, 1, 0), -7.3, 7.1, 6.9, 0.3, [-2.9, 3.6]]] as const) metalBuilding(site, c, {
    frame: f, s0, s1, t0: -half, t1: half, floor, over: 0.3, panel: 1.1, rib: 0.32, bay: 5.2, roof: [[-half - 0.4, 59.6], [0, 60.9], [half + 0.4, 59.6]], gutters: [-half - 0.4],
    fittings: { low: half > 8 ? [{ kind: 'roller', at: -8 }, { kind: 'door', at: -3.6 }, { kind: 'roller', at: 1, w: 3 }] : [], start: [{ kind: 'window', at: -3, y: 1.2 }, { kind: 'door', at: 2 }], high: [-5, 0, 5].map((at) => ({ kind: 'window', at, y: 1.3 })) },
    vents: [[vent, 0, 3]], rooflights: skylights.flatMap((s) => [[s, -half * 0.6, 2.4], [s - 1, half * 0.45, 2.4]] as const),
  });
}
