import type { FacadeBuilder, FacadeEdge, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { edgeNear, on, pane } from '../north/kit';
import { offsetRing, Site, type Opening } from '../sio/kit';
import { doors, ground, rooftopUnit, up, vent, volume } from './labKit';

/*
 * Small service buildings around the Warren laboratories. Outlines from the campus survey, roof levels from the 2014
 * lidar, roof objects and trellises from the aerial. No ground photographs were found, so doors, windows and wall
 * colours are plain guesses.
 */
const even = (e: FacadeEdge, count: number, width: number, y0: number, y1: number, rest: Partial<Opening>): Opening[] => Array.from({ length: count }, (_, i) => {
  const c = e.length * (i + 0.5) / count; return { u0: c - width / 2, u1: c + width / 2, y0: up(y0), y1: up(y1), ...rest };
});
const level = (ring: readonly PlanPoint[]) => ring.reduce((sum, [x, z]) => sum + ground(x, z), 0) / ring.length;

/** Modular offices on a 45 degree plan, with a timber deck in the west corner. */
const MODULE: PlanPoint[] = [[461, -10.1], [474.2, 2.8], [468.7, 8.3], [474, 13.6], [463.6, 24.1], [454.6, 15.3], [458.6, 11.2], [454.2, 6.9], [458.6, 2.4], [453.6, -2.6]];
const adminModule: FacadeBuilder = (c) => {
  const s = Site.facade(c), { m } = s, siding = s.pattern('seam', 0xd9cfba, 0.85), trim = m.plain(0x8c8371, 0.8), roof = s.tone(0x4c4e50, 0.95), glass = pane(s, 0x465862, 0x8f8068), green = m.plain(0x35604c, 0.75), timber = s.pattern('seam', 0x9b7a58, 0.9), white = m.plain(0xe6e3da, 0.7);
  const floor = -8.95, top = -5.85, ring = orientRing(MODULE);
  s.walls(ring, up(top), siding, (e) => even(e, Math.max(1, Math.round(e.length / 3.6)), 1.5, floor + 0.9, floor + 2.2, { frame: white, cols: 2 }), { glass });
  s.prism(roof, offsetRing(ring, 0.35), up(top), up(top + 0.18)); s.band(trim, offsetRing(ring, 0.35), up(top - 0.18), up(top + 0.22), 0, 0.05);
  s.band(trim, ring, up(floor - 0.9), up(floor - 0.02), 0, 0.04);
  // Doors under small green awnings.
  for (const [x, z] of [[457.3, -6.3], [456.4, 4.6], [456.4, 9.1]] as const) {
    const e = edgeNear(ring, x, z), u = e.length * (x === 457.3 ? 0.5 : 0.62), y = floor;
    s.onEdge(white, e, u - 0.55, u + 0.55, up(y), up(y + 2.15), 0, 0.05); s.onEdge(glass, e, u - 0.3, u + 0.3, up(y + 1.1), up(y + 1.95), 0.05, 0.02);
    const [ax, az] = on(e, u, 0.6); s.box(green, ax, az, up(y + 2.3), up(y + 2.42), 1.7, 1.2, e.yaw);
    // The two doors on grade have a landing and a step.
    if (x !== 456.4 || z > 5) for (const [out, down] of [[0.55, 0], [1.3, 0.3]] as const) { const [px, pz] = on(e, u, out); s.box(trim, px, pz, up(ground(px, pz) - 0.3), up(floor - down), 1.7, down ? 0.4 : 1.1, e.yaw, true, true); }
  }
  // Deck in the notch, with a ramp down to the walk.
  const deckRing: PlanPoint[] = [[453.6, -2.6], [458.6, 2.4], [454.2, 6.9], [449.4, 2.2]];
  s.prism(timber, deckRing, up(floor - 0.3), up(floor)); s.deck(deckRing, up(floor - 0.6), up(floor));
  const rail = { height: 1, rails: 4 };
  s.rail([[453.4, up(floor), -2.4], [449.6, up(floor), 2.2]], trim, rail);
  const [fx, fz] = [449.9, 6.5]; s.ramp([fx, up(ground(fx, fz)), fz], [451.8, up(floor), 4.5], 1.8); s.beam(timber, [fx, up(ground(fx, fz)) - 0.08, fz], [451.8, up(floor) - 0.08, 4.5], 1.8, 0.16);
  s.column(trim, 453.4, 2.2, up(floor), up(floor + 2.3), 0.06); s.pitched(green, 453.4, 2.2, 2.6, 2.6, 0.6, up(floor + 2.2), 0.45, true, green, undefined, 0.04);
  s.column(white, 453.4, 2.2, up(floor + 0.68), up(floor + 0.74), 1.1);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; s.box(trim, 453.4 + Math.cos(a) * 1.05, 2.2 + Math.sin(a) * 1.05, up(floor + 0.4), up(floor + 0.46), 0.42, 0.42, -a); }
  for (const [x, z] of [[460, -4], [464, 1], [462, 17], [466, 12]] as const) vent(s, white, x, z, top + 0.18, 0.4, 0.2);
  return s.finish();
};

/** Recreation and athletics offices: white roof inside a deep timber trellis. */
const CANYONVIEW: PlanPoint[] = [[472.3, 70.4], [472.9, 73.3], [475.5, 73], [478.4, 90.7], [470.2, 91.9], [466.7, 66.1], [469.6, 65.5], [469.4, 62.7], [480.5, 60.9], [481.7, 69.3]];
const canyonviewOffices: FacadeBuilder = (c) => {
  const s = Site.facade(c), { m } = s, stucco = s.tone(0xe3d8c2), white = s.tone(0xefeeea, 0.9), wood = m.plain(0x8d7355, 0.9), glass = pane(s, 0x465862, 0x8f8068), frame = m.plain(0x4b4a44, 0.6), metal = m.plain(0xc2c5c3, 0.5, 0.35), dark = m.plain(0x2b2e30, 0.8);
  const ring = orientRing(CANYONVIEW), floor = -6.65, top = -3.1;
  volume(s, { wall: stucco, roof: white, coping: m.plain(0xeceae3, 0.7) }, ring, top, 0.3, (e) => e.length < 5 ? [] : even(e, Math.round(e.length / 3), 1.9, floor + 0.85, floor + 2.5, { frame, cols: 2 }), { core: true, glass });
  // Trellis: posts, a rim beam and laths along every long wall.
  for (const e of edgesOf(ring)) {
    if (e.length < 5) continue;
    const reach = 2.6, y = up(top - 0.3), laths = Math.round(e.length / 0.42);
    for (const out of [0.1, reach - 0.15]) s.onEdge(wood, e, -0.6, e.length + 0.6, y - 0.2, y, out, 0.1);
    for (let i = 0; i <= laths; i++) { const u = e.length * i / laths; s.onEdge(wood, e, u - 0.025, u + 0.025, y, y + 0.09, 0, reach); }
    for (const out of [0.7, 1.3, 1.9]) s.onEdge(wood, e, 0, e.length, y + 0.09, y + 0.13, out, 0.05);
    const posts = Math.max(1, Math.round(e.length / 4));
    for (let i = 0; i <= posts; i++) { const [x, z] = on(e, e.length * i / posts, reach - 0.1); s.box(wood, x, z, up(ground(x, z) - 0.3), y - 0.2, 0.14, 0.14, e.yaw, true); }
  }
  const west = edgeNear(ring, 468.4, 79), y = ground(...on(west, west.length * 0.45, 0.6));
  s.onEdge(frame, west, west.length * 0.45 - 1.6, west.length * 0.45 + 1.6, up(y - 0.3), up(y + 2.7), 0, 0.02);
  doors(s, frame, glass, west, west.a[1] + west.dir[1] * (west.length * 0.45 - 0.95), west.a[1] + west.dir[1] * (west.length * 0.45 + 0.95), y, 2.15, 2, 0.02);
  rooftopUnit(s, metal, dark, 473, 66, top, 2.6, 1.6, 1.2, 0.16); rooftopUnit(s, metal, dark, 472, 74.4, top, 2.6, 1.6, 1.2, 0.16);
  for (const [x, z] of [[477, 63], [474, 80], [473.6, 87]] as const) vent(s, metal, x, z, top, 0.4, 0.24);
  return s.finish();
};

/** Pool plant: a block box with shutters toward its yard. */
const FILTER: PlanPoint[] = [[523.7, 12.4], [525.9, 27.1], [541.4, 24.7], [539.3, 10.1]];
const filterPlant: FacadeBuilder = (c) => {
  const s = Site.facade(c), { m } = s, block = s.pattern('block', 0xd5cbb6, 0.93), dark = m.plain(0x3a4043, 0.7), shutter = s.pattern('seam', 0x9ba3a2, 0.6, 0.3), metal = m.plain(0xc4c6c1, 0.5, 0.3);
  const ring = orientRing(FILTER), floor = level(ring), top = floor + c.spec.height;
  volume(s, { wall: block, roof: s.tone(0xbcb8aa, 0.96), coping: m.plain(0xe0dccf, 0.7) }, ring, top, 0.35, (e) => {
    const y = (u: number) => ground(...on(e, u, 0.6)), n = e.normal[0] < -0.8 ? 'w' : e.normal[1] < -0.8 ? 'n' : '';
    return n === 'w' ? [3.4, 8.8].map((u) => ({ u0: u, u1: u + 2.8, y0: up(y(u)), y1: up(y(u) + 2.9), fill: shutter, door: true })) : n === 'n' ? [{ u0: 3, u1: 4.1, y0: up(y(3.5)), y1: up(y(3.5) + 2.15), fill: dark, door: true }] : even(e, 4, 1.6, floor + 2.7, floor + 3.4, { fill: dark });
  });
  for (const [x, z] of [[533.7, 14.4], [536.3, 14.1], [538.9, 13.8]] as const) { s.column(metal, x, z, up(top), up(top + 0.6), 0.45); s.column(metal, x, z, up(top + 0.6), up(top + 0.72), 0.75); }
  for (const [x, z] of [[529.4, 14.2], [537.1, 12.6], [527.8, 18.2], [529.6, 22]] as const) vent(s, metal, x, z, top, 0.35, 0.3);
  return s.finish();
};

/** Structural laboratory annex: eight square skylights in two rows with a line of vents between them. */
const ANNEX: PlanPoint[] = [[234.5, 68.5], [243.2, 68.5], [243.2, 85.4], [234.5, 85.4]];
const labAnnex: FacadeBuilder = (c) => {
  const s = Site.facade(c), { m } = s, block = s.pattern('block', 0xbdb7a9, 0.93), metal = m.plain(0xb9bdbb, 0.5, 0.35), dark = m.plain(0x35393b, 0.7), shutter = s.pattern('seam', 0xa3a7a2, 0.6, 0.3), sky = m.plain(0xe4e8e6, 0.35), glass = pane(s, 0x465862, 0x8f8068);
  const ring = orientRing(ANNEX), top = 3.8;
  volume(s, { wall: block, roof: s.tone(0xb4b2a8, 0.95), coping: m.plain(0xdedad0, 0.7) }, ring, top, 0.3, (e) => {
    const y = ground(...on(e, e.length / 2, 0.6));
    return e.normal[0] < -0.9 ? [...[2, 7, 12].map((u) => ({ u0: u, u1: u + 3, y0: up(y), y1: up(y + 3.3), fill: shutter, door: true })), ...even(e, 4, 2, 2, 3, { frame: dark, cols: 2 })]
      : e.normal[1] > 0.9 ? [{ u0: 1, u1: 2.1, y0: up(y), y1: up(y + 2.2), fill: dark, door: true }, { u0: 4, u1: 7, y0: up(1.6), y1: up(2.8), frame: dark, cols: 3 }] : e.normal[1] < -0.9 ? even(e, 2, 2, 1.6, 2.8, { frame: dark, cols: 2 }) : [];
  }, { core: true, glass });
  for (const z of [70.9, 74.9, 79, 83]) {
    for (const x of [237.1, 241]) { s.box(metal, x, z, up(top), up(top + 0.2), 1.45, 1.45); s.pitched(sky, x, z, 1.35, 1.35, 0, up(top + 0.2), 0.22, true, metal, undefined, 0.03); }
    s.box(metal, 239.1, z, up(top), up(top + 0.45), 0.8, 0.85); s.box(dark, 239.1, z, up(top + 0.45), up(top + 0.5), 0.6, 0.65);
  }
  for (const z of [68.9, 77.4, 85]) s.box(metal, 234.42, z, up(ground(234, z)), up(top), 0.1, 0.1);
  return s.finish();
};

/** Pump house: ribbed metal roof over louvred walls. */
const PUMPS: PlanPoint[] = [[234.8, 87.4], [243.9, 87.4], [244.1, 97.9], [231.4, 98.1], [231.3, 91.9], [234.8, 91.9]];
const pumpHouse: FacadeBuilder = (c) => {
  const s = Site.facade(c), { m } = s, block = s.pattern('block', 0xb8b1a2, 0.93), ribs = s.pattern('seam', 0xc3c5bf, 0.5, 0.35), dark = m.plain(0x363b3d, 0.75), metal = m.plain(0xaeb2af, 0.5, 0.4), ring = orientRing(PUMPS);
  s.walls(ring, up(1.95), block, (e) => {
    const y = ground(...on(e, e.length / 2, 0.6));
    return e.normal[1] > 0.9 ? [{ u0: 3.2, u1: 6.2, y0: up(y), y1: up(y + 2.7), fill: s.pattern('seam', 0x7e8a8c, 0.6, 0.3), door: true }, { u0: 8.4, u1: 9.5, y0: up(y), y1: up(y + 2.15), fill: dark, door: true }] : e.length > 5 ? even(e, 2, 1.8, y + 1.7, y + 2.7, { frame: metal, fill: dark, rows: 6 }) : [];
  }, { core: false });
  s.slab(ribs, [[234.5, up(2.35), 87.1], [244.3, up(2.35), 87.1], [244.4, up(2.1), 92.6], [234.5, up(2.1), 92.6]], 0.14); s.slab(ribs, [[231, up(2.1), 91.6], [244.4, up(2.1), 91.6], [244.4, up(2), 98.4], [231, up(2), 98.4]], 0.14);
  s.box(metal, 239.6, 92, up(2.1), up(2.9), 1.7, 2);
  return s.finish();
};

export const smallBuildings: Record<string, FacadeBuilder> = {
  osm_warren_administrative_module_634351290: adminModule,
  osm_canyonview_recreation_athletics_admi_31842102: canyonviewOffices,
  osm_canyonview_filter_facility_559377093: filterPlant,
  osm_bldg_443089775: labAnnex,
  osm_bldg_1126576593: pumpHouse,
};
