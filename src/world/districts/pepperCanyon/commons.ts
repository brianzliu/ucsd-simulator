import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { doors, picnic, point, wallAt } from '../central/shell';
import { Frame, groundAsl, Site, turned, windows, type Vec3 } from '../sio/kit';
import { metalBuilding, seeded, sideOf, wallLamp, type Skin } from '../sio/metalBuilding';
import { coolGlass } from './shared';

/*
 * Two single-storey commons of Pepper Canyon Apartments. Plans, ridges, roof vents and tables are read on the aerial;
 * no photograph was found, so walls and openings continue those of Foodworx and the apartments next door.
 */

/** Metal-roofed hall between the tennis courts and the Foodworx patio. */
export const courtHall: FacadeBuilder = (context) => {
  const site = Site.facade(context), { m } = site, frame = new Frame(670.9, 237.85, -0.359, 0.933);
  const wall = [0xcabd9f, 0xc6b99c, 0xcec1a4].map((c) => site.pattern('sheetMetal', c, 0.65)), brown = m.plain(0x5a4334, 0.8);
  const skin: Skin = {
    wall, trim: brown, roof: site.pattern('roofPan', 0xa9adab, 0.5, 0.15), rooflight: m.plain(0xdde0da, 0.35), steel: m.plain(0xa7aaa5, 0.5, 0.35),
    leaf: site.pattern('sheetMetal', 0x8d8a7e, 0.55, 0.2), door: m.plain(0x4e6b63, 0.7), dark: m.plain(0x24221e, 0.9), core: m.plain(0x857b66, 0.9), lamp: m.glass(0xf0e8d2, 0xffe3b4),
  };
  const b = { frame, s0: -6.6, s1: 6.5, t0: -5.2, t1: 5.2 }, floor = Math.max(...[-6.5, 0, 6.5].flatMap((s) => [-5, 5].map((t) => groundAsl(...frame.at(s, t))))) + 0.06;
  metalBuilding(site, skin, {
    ...b, floor, over: 0.45, panel: 0.92, rib: 0.61, bay: 3.3, roof: [[-5.75, floor + 3.05], [0, floor + 4.15], [5.75, floor + 3.05]], gutters: [-5.75, 5.75],
    fittings: {
      end: [{ kind: 'door', at: 0, w: 1.8 }, { kind: 'window', at: -3.2, w: 2.2, h: 1.3, y: 0.95 }, { kind: 'window', at: 3.2, w: 2.2, h: 1.3, y: 0.95 }],
      low: [{ kind: 'window', at: -4, w: 2, h: 1.2, y: 1 }, { kind: 'door', at: 0.2, w: 1.8 }, { kind: 'window', at: 3.8, w: 2, h: 1.2, y: 1 }],
      high: [-4, 0, 4].map((at) => ({ kind: 'window' as const, at, w: 1.6, h: 0.8, y: 1.5 })), start: [{ kind: 'door', at: -2.6 }, { kind: 'louvre', at: 2.4, w: 1.4, h: 0.9, y: 1.4 }],
    },
    vents: [[-3.4, 0, 1.6], [3.2, 0, 1.6]],
  });
  for (const [side, at] of [['end', 1.5], ['end', -1.5], ['low', 1.7]] as const) { const { edge, along } = sideOf(b, side); wallLamp(site, skin, edge, along(at), floor + 2.35); }
  // Paved edge outside the doors, and the tables along the east wall.
  site.drape(site.tone(0xc2bbac), [frame.at(6.5, -8.6), frame.at(6.5, 5.4), frame.at(9, 5.4), frame.at(9, -8.6)], 0.05);
  site.drape(site.tone(0xc2bbac), [frame.at(-5, -8.6), frame.at(-5, -5.2), frame.at(6.5, -5.2), frame.at(6.5, -8.6)], 0.05);
  for (const s of [-3.6, 3.4, 6.2]) { const [x, z] = frame.at(s, -7.2 - seeded(s, 1) * 0.3); picnic(site, { top: m.plain(0xdedcd4, 0.9), leg: skin.steel }, x, z, { cloth: s > 6 ? m.plain(0x2f5f9e, 0.8) : undefined }); }
  return site.finish();
};

/** Low shingled gable by the road, with roof vents in pairs. */
export const roadsideCommons: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s, frame = new Frame(771.2, 259.9, -0.341, 0.94), yaw = Math.atan2(0.94, 0.341), w = 14.7, d = 9.7;
  const stucco = s.tone(0xe3d6bd), roof = s.pattern('shingle', 0x6f5a4d), trim = m.plain(0x5a4334, 0.8), dark = m.plain(0x2f2c29, 0.6), pale = m.plain(0xdedcd4, 0.9), steel = m.plain(0xa7aaa5, 0.5, 0.35), glass = coolGlass(m, 0x34454e, 0x8c8470);
  const ring = turned(771.2, 259.9, w - 1.2, d - 1.5, yaw), base = Math.max(...[-6, 0, 6].map((u) => groundAsl(...frame.at(u, 3)))) + 0.08, eave = base + 2.6, rise = 1.55;
  const west = wallAt(ring, ...frame.at(0, d / 2)), entry = west.length / 2 - 3.6;
  s.walls(ring, eave, stucco, (e) => {
    if (e.length < 10) return [{ u0: e.length / 2 - 0.9, u1: e.length / 2 + 0.9, y0: base + 1, y1: base + 2.1, cols: 2, frame: dark }];
    return windows(e, { rows: [[base + 1.05, base + 2.15]], pitch: 3.2, width: 1.7, cols: 2, frame: dark }).filter(({ u0, u1 }) => e.normal[0] > 0 || u1 < entry - 1.4 || u0 > entry + 1.4);
  }, { glass, depth: 0.18 });
  s.pitched(roof, 771.2, 259.9, w, d, yaw, eave + 0.1, rise, false, trim, stucco);
  // Ridge cap, purlin ends under the gables and the fascia.
  s.beam(trim, frame.p(-w / 2, eave + rise + 0.12, 0), frame.p(w / 2, eave + rise + 0.12, 0), 0.24, 0.06);
  for (const q of [-1, 1]) for (const v of [-0.44, -0.22, 0, 0.22, 0.44]) s.box(trim, ...frame.at(q * (w / 2 - 0.35), v * d), eave - 0.06 + rise * (1 - Math.abs(v) * 2), eave + 0.13 + rise * (1 - Math.abs(v) * 2), 0.8, 0.12, yaw);
  for (const q of [-1, 1]) s.beam(trim, frame.p(-w / 2, eave + 0.02, q * d / 2), frame.p(w / 2, eave + 0.02, q * d / 2), 0.07, 0.2);
  for (const u of [-4.4, -3.9, 2.8, 3.3]) { const y = eave + 0.1 + rise * (1 - 2.4 / (d / 2)); s.column(steel, ...frame.at(u, -2.4), y - 0.1, y + 0.55, 0.22); s.column(steel, ...frame.at(u, -2.4), y + 0.55, y + 0.66, 0.36); }
  // Door under a hood, a step where the ground falls away, and a lamp.
  doors(s, dark, glass, west, entry, base, 1.8, 2.15, 0.03);
  const at = (u: number, y: number, out: number): Vec3 => point(west, u, y, out);
  s.slab(roof, [at(entry - 1.5, base + 2.75, 0), at(entry + 1.5, base + 2.75, 0), at(entry + 1.5, base + 2.4, 1.5), at(entry - 1.5, base + 2.4, 1.5)], 0.1, trim);
  for (const q of [-1.35, 1.35]) s.beam(trim, at(entry + q, base + 1.75, 0.03), at(entry + q, base + 2.38, 1.2), 0.1);
  const pad: PlanPoint[] = [[-1.6, 0], [1.6, 0], [1.6, 2], [-1.6, 2]].map(([u, o]) => { const p = at(entry + u, 0, o); return [p[0], p[2]]; });
  s.prism(pale, pad, base - 0.7, base); s.deck(pad, base - 0.7, base);
  for (const u of [1.9, west.length - 1.2]) s.onEdge(m.glass(0xf0e8d2, 0xffe3b4), west, u, u + 0.16, base + 1.95, base + 2.2, 0, 0.12);
  return s.finish();
};
