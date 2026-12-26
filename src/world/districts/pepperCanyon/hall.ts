import { edgesOf, orientRing, type FacadeBuilder, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { groundAsl, lowest, offsetRing, Site } from '../sio/kit';
import { coolGlass, UP } from './shared';

const FLOOR = UP - 4.7, LEVELS = [0, 4.3, 7.9, 12.45, 17.07].map((y) => FLOOR + y);

/** Mapped outline and the pieces photographed on Russell Lane: raised court, stair and south terraces. */
const OUTLINE: PlanPoint[] = [[323.7, 290.1], [343.5, 287.2], [366.6, 283.7], [372.4, 319.4], [373.7, 319.2], [376.8, 334.5], [370.5, 335.7], [370.9, 338.6], [332.3, 344.8]];
const COURT: PlanPoint[] = [[337, 330], [354, 327.2], [350.9, 307.4], [333.9, 310.1]];
const STAIR = { foot: [329.1, 324.5], top: [337.9, 323.1], width: 12.6 } as const;

/** Pepper Canyon Hall: split-face block at the street, banded green fritted glass above. */
export const pepperCanyonHall: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s;
  const block = s.pattern('block', 0xb59c80), frit = m.plain(0xa5c4bb, 0.22, 0.12), joint = m.plain(0x7f9d97, 0.4, 0.3);
  const slat = m.plain(0x8c9490, 0.45, 0.45), dark = coolGlass(m, 0x1d2a2c), blue = coolGlass(m, 0x2d6480), steel = m.plain(0x6f7674, 0.5, 0.5);
  const concrete = s.tone(0xb5b0a5), roof = m.plain(0xcfccc2, 0.95), door = m.plain(0x82776c, 0.6), leaf = m.plain(0x4d6a35, 1);
  const outline = orientRing(OUTLINE), court = orientRing(COURT), foot = lowest(outline) - 0.9;
  const [L1, L2, L3, L4, TOP] = LEVELS;
  const south = edgesOf(outline).find((e) => e.normal[1] > 0.9 && e.length > 30)!;
  const west = edgesOf(outline).find((e) => e.normal[0] < -0.9 && e.length > 30)!;

  // Street level: block walls either side of the wide stair to the raised court.
  const street = orientRing([[323.7, 290.1], [343.5, 287.2], [366.6, 283.7], [372.4, 319.4], [373.7, 319.2], [376.8, 334.5], [370.5, 335.7], [370.9, 338.6], [332.3, 344.8],
    [330.1, 331], [338.9, 329.6], [336.9, 316.7], [328.1, 318]]);
  s.prism(block, street, foot, L2);
  // The stair head stays open: the court deck behind it already stops anyone walking in underneath.
  for (const e of edgesOf(street)) if (Math.hypot((e.a[0] + e.b[0]) / 2 - STAIR.top[0], (e.a[1] + e.b[1]) / 2 - STAIR.top[1]) > 1) {
    s.collide((e.a[0] + e.b[0]) / 2 - e.normal[0] * 0.3, (e.a[1] + e.b[1]) / 2 - e.normal[1] * 0.3, foot, L2, e.length, 0.6, e.yaw);
  }
  s.deck(orientRing([[338.9, 329.7], [354, 327.2], [350.9, 307.4], [333.9, 310.1], [335, 317], [336.9, 316.7]]), L2 - 1.5, L2 + 0.02, 1);
  s.stairs(concrete, [STAIR.foot[0], groundAsl(329, 324.5), STAIR.foot[1]], [STAIR.top[0], L2, STAIR.top[1]], STAIR.width);
  for (const [z0, z1] of [[330.7, 329.6], [318.4, 317]]) s.rail([[329.4, groundAsl(329, 324) + 0.02, z0], [337.8, L2, z1]], steel, { spacing: 1.8 });

  // Level two sits back behind the south terrace and opens around the court.
  const upper2 = orientRing([[323.7, 290.1], [343.5, 287.2], [366.6, 283.7], [372.4, 319.4], [373.7, 319.2], [376.4, 332], [332, 339.2],
    [330.1, 331], [354, 327.2], [350.9, 307.4], [333.9, 310.1], [335.1, 316.9], [328.1, 318]]);
  s.prism(dark, upper2, L2, L3);
  for (const e of edgesOf(upper2)) mullions(s, e, slat, L2, L3, 1.9);
  s.collideRing(upper2, L2, L3);
  // Fritted glass runs to the ground at the north end; blue glass sits on the block at the south.
  const north = edgesOf(upper2).filter((e) => e.normal[1] < -0.9 && e.a[1] < 292);
  for (const e of [...north]) panels(s, e, frit, joint, L1, L3, 0, e.length);
  panels(s, west, frit, joint, L1, L3, 0, 27.8);
  s.onEdge(blue, west, west.length - 14, west.length - 5.6, L2, L3, -0.1, 0.25);
  for (let u = west.length - 14; u < west.length - 5.5; u += 1.4) s.onEdge(slat, west, u - 0.04, u + 0.04, L2, L3, 0.1, 0.12);

  // South terraces: level two along the whole front, levels three and four at the east end.
  const terrace = (from: number, y: number, deep: number) => {
    s.onEdge(concrete, south, from, south.length, y - 0.35, y, -deep, deep + 0.9);
    s.onEdge(frit, south, from, south.length + 0.9, y - 0.75, y + 0.45, 0.9, 0.08);
    s.onEdge(slat, south, from, south.length + 0.9, y + 1.05, y + 1.15, 0.9, 0.12);
    for (let u = from; u <= south.length + 0.5; u += 1.9) s.onEdge(slat, south, u - 0.05, u + 0.05, y + 0.4, y + 1.1, 0.9, 0.08);
    for (let u = from + 0.4; u <= south.length; u += 3.8) s.onEdge(steel, south, u - 0.09, u + 0.09, y, y + 3.6, 0.2, 0.18);
  };
  terrace(0, L2, 5.4);
  const open = south.length - 9.5;
  for (const y of [L3, L4]) terrace(open, y, 0.4);

  // Levels three and four: alternating frit and sun-louvre bands on every street face.
  s.prism(dark, outline, L3, TOP - 0.15, [court]);
  s.prism(concrete, outline, L3 - 0.35, L3, [court]);
  s.prism(roof, offsetRing(outline, -0.2), TOP - 0.15, TOP, [court]);
  s.band(slat, outline, TOP - 0.05, TOP + 0.08, 0, 0.42);
  for (const e of edgesOf(outline)) banded(e, e === south ? open : e.length);
  for (const e of edgesOf([...court].reverse())) {
    banded(e, e.length);
    mullions(s, e, slat, L2, L3, 2.2);
  }

  function banded(e: FacadeEdge, end: number) {
    for (const base of [L3, L4]) {
      const head = base === L3 ? L4 : TOP, sill = base + 1.45;
      panels(s, e, frit, joint, base, sill, 0, end);
      panels(s, e, frit, joint, sill + 0.95, sill + 1.2, 0, end);
      panels(s, e, frit, joint, sill + 2.05, head, 0, end);
      if (e.length < 5) continue;
      const lit = e === west ? 11 : 0; // the north end of the lane front has no sun louvres
      for (const y of [sill, sill + 1.2]) for (let k = 0; k < 3; k++) s.onEdge(slat, e, lit, end, y + 0.12 + k * 0.28, y + 0.17 + k * 0.28, 0.16, 0.2);
      for (let u = 0; u <= end; u += 3) s.onEdge(slat, e, u - 0.05, u + 0.05, sill, sill + 2.05, 0, 0.3);
    }
  }

  // Round columns carry the bridge over the stair.
  for (const [x, z] of [[330.6, 329.4], [329, 319.4], [336.6, 328.4], [335, 318.4]]) s.column(concrete, x, z, foot, L3, 0.85, true);
  // Roof plant wells seen in the orthophoto.
  s.box(slat, 361, 303, TOP, TOP + 2.2, 7, 22, -0.155);
  s.box(slat, 334, 299, TOP, TOP + 1.8, 14, 6, 0.155);
  // Doors and lettering on the block, court planting.
  for (const u of [8, 24, 32]) { s.onEdge(door, south, u, u + 1.8, groundAsl(350, 343) - 0.1, groundAsl(350, 343) + 2.3, 0, 0.06); }
  const sign = west.length - 4.8;
  s.text('Pepper Canyon Hall', west.a[0] + west.dir[0] * sign + west.normal[0] * 0.05, L1 + 3.5, west.a[1] + west.dir[1] * sign + west.normal[1] * 0.05, west.yaw, 0.85, '#f1eee4', '600 100px Georgia, serif');
  for (const [x, z] of [[340, 324], [347, 323], [344, 314], [347.5, 312]]) {
    s.box(concrete, x, z, L2, L2 + 0.5, 3.4, 3.4, 0.155, true);
    s.box(leaf, x, z, L2 + 0.45, L2 + 0.95, 2.9, 2.9, 0.155);
  }
  return s.finish();
};

/** Flush panels three metres wide with metal joints. */
function panels(s: Site, e: FacadeEdge, face: Parameters<Site['onEdge']>[0], joint: Parameters<Site['onEdge']>[0], y0: number, y1: number, u0: number, u1: number) {
  s.onEdge(face, e, u0 <= 0 ? -0.3 : u0, u1 >= e.length ? e.length + 0.3 : u1, y0, y1, 0, 0.3);
  if (y1 - y0 < 0.6) return;
  for (let u = u0 + 3; u < u1 - 0.3; u += 3) s.onEdge(joint, e, u - 0.02, u + 0.02, y0, y1, 0.29, 0.03);
}

function mullions(s: Site, e: FacadeEdge, mat: Parameters<Site['onEdge']>[0], y0: number, y1: number, pitch: number) {
  const n = Math.max(1, Math.round(e.length / pitch));
  for (let i = 0; i <= n; i++) s.onEdge(mat, e, e.length * i / n - 0.04, e.length * i / n + 0.04, y0, y1, 0, 0.12);
}
