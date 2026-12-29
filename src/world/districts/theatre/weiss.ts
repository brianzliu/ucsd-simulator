import type { FacadeContext, FacadeResult, PlanPoint } from '../facadeKit';
import { Build, type Ring, type Vec3 } from '../health/kit';
import { block, freeWall, tones } from './kit';
import { flight, joints } from './parts';

/*
 * Mandell Weiss Theatre: a precast house and fly tower, with redwood blocks and a glass lean-to round the lobby.
 * Levels are lidar returns: patio 15.9, terrace 19.3, lounge 19.5, wedge 22.7, house 24.8, tower 35.1, work yard 12.8.
 */
const HOUSE: Ring = [[-362.5, 1117.2], [-341, 1103], [-334.6, 1100], [-329.8, 1108.4], [-334, 1113.6], [-328.5, 1126], [-350, 1139]];
const STRIP: Ring = [[-334, 1113.6], [-331.6, 1112.4], [-318, 1134.6], [-322, 1139.5], [-328.5, 1126]];
const TOWER: Ring = [[-328.5, 1126], [-322, 1139.5], [-343.5, 1151.5], [-350, 1139]];
const WEDGE: Ring = [[-346.5, 1098.4], [-343.6, 1102.8], [-339.4, 1100.2], [-338, 1101.4], [-349.6, 1108.6]];
const LOUNGE: Ring = [[-339.8, 1098.2], [-329.9, 1092.4], [-327.2, 1097.2], [-332.6, 1100.8], [-334.6, 1100], [-339.4, 1101.4]];
const TERRACE: Ring = [[-374.2, 1118.4], [-373.5, 1115], [-364.4, 1109.8], [-361.2, 1108.8], [-359.6, 1112], [-362.5, 1117.2], [-357.6, 1126.2], [-360, 1127.2], [-366.6, 1120.8]];
/** Foot of the lobby glass, from the wedge to the terrace, and the line where it meets the house. */
const FOOT: readonly [PlanPoint, PlanPoint] = [[-349.1, 1106], [-359.6, 1112]], HEAD: readonly [PlanPoint, PlanPoint] = [[-347.8, 1107.6], [-362, 1116.9]];
const lift = ([x, z]: PlanPoint, y: number): Vec3 => [x, y, z];
const FLOOR = 15.95, DECK = 19.3, EAVE = 20, RIDGE = 23.1;

export function weiss(context: FacadeContext): FacadeResult {
  const b = new Build(context), p = b.p, t = tones(b);
  block(b, t.precast, HOUSE, 24.85, { roof: p.roofWhite });
  block(b, t.precast, STRIP, 23.7, { roof: p.roofWhite });
  b.body(t.precast, TOWER, 34.8, { roof: p.roofWhite });
  for (const e of b.edges(TOWER)) b.clad(t.precast, e, 23, 35.3, 0, e.length, 0.2);
  // Precast panels: pale joints every 2.6 m and one course.
  for (const [ring, top, level] of [[HOUSE, 24.8, 21.4], [STRIP, 23.6, 19.2], [TOWER, 35.2, 30]] as const) for (const e of b.edges(ring)) {
    joints(b, t.precastJoint, e, ring === TOWER ? 24 : b.foot([e.a, e.b, e.a], 0), top, 2.6, [level], ring === TOWER ? 0.2 : 0.24);
  }
  for (let i = 0; i < 4; i++) b.box(p.glassNavy, -343 + i * 2.6, 1140 - i * 1.45, 34.8, 35.25, 1.2, 2.4, 0.5);
  for (const [x, z, w] of [[-355, 1116.6, 1.4], [-352.4, 1119.8, 1.4], [-331, 1139.6, 1], [-337.6, 1144.4, 0.8]] as const) b.box(p.unit, x, z, x < -350 ? 24.35 : 34.8, x < -350 ? 24.9 : 35.6, w, w * 0.7, 0.58);

  // Stage house shops at the back, with a ribbed monitor along the roof.
  const shops: Ring = [[-311.6, 1132], [-304.5, 1146], [-339.5, 1165.5], [-347.6, 1152.4], [-343.5, 1151.5], [-322, 1139.5], [-318.6, 1135.6]];
  block(b, t.precast, shops, 23.6, { roof: p.roof });
  for (const e of b.edges(shops)) if (e.length > 6) joints(b, t.precastJoint, e, b.foot([e.a, e.b, e.a], 0), 23.5, 2.6, [18.6]);
  const ridge = b.run([-340.6, 1160.6], [-309, 1143]);
  b.on(t.rusted, ridge, 0, ridge.length, 23.1, 24.6, 0.2, 3);
  for (let u = 0; u < ridge.length; u += 1.05) b.on(t.bronzeDark, ridge, u, u + 0.45, 23.1, 24.95, 0, 3.4);
  const rear = b.face(shops, -322, 1156), ry = b.ground(...b.at(rear, rear.length / 2, 1));
  b.on(p.rib, rear, 16, 20.5, ry, ry + 4.2, 0.26, 0.08);
  b.courses(p.rail, rear, ry + 0.3, ry + 4.2, 0.45, 0.04, 0.03, 0.34, 16, 20.5);
  b.doors(rear, 27, ry, 2, 2.4, 0.26);
  const end = b.face(shops, -308, 1139), ey = b.ground(...b.at(end, 6, 1.5));
  b.on(p.rib, end, 3, 8, ey, ey + 4.4, 0.26, 0.08);
  b.courses(p.rail, end, ey + 0.3, ey + 4.4, 0.45, 0.04, 0.03, 0.34, 3, 8);
  // Work yard side: a low lean-to, stage door, lamps and downpipes.
  const lean: Ring = [[-327.4, 1118.2], [-325.6, 1117], [-320.2, 1125.8], [-322, 1126.9]];
  block(b, t.precast, lean, 16.1, { roof: p.roofWhite, parapet: 0.2 });
  const yard = b.face(STRIP, -325, 1123.5), low = b.ground(...b.at(yard, 3, 2));
  const near = Math.hypot(yard.a[0] + 331.6, yard.a[1] - 1112.4) < 2 ? 1 : -1, at = (u: number) => near > 0 ? u : yard.length - u;
  b.doors(yard, at(3), low, 1.9, 2.3, 0.26);
  b.on(p.dark, yard, Math.min(at(1.6), at(4.4)), Math.max(at(1.6), at(4.4)), low + 2.6, low + 2.75, 0.24, 1);
  for (const u of [5.6, 21, 25]) { b.on(p.rail, yard, at(u) - 0.06, at(u) + 0.06, low, 23.2, 0.26, 0.12); }

  // Redwood: the pointed block with the name, the blank lounge and the screened plant yard beside it.
  redwood(b, WEDGE, 22.75, 15.4);
  redwood(b, LOUNGE, 19.65, 15.2);
  const wedgeWest = b.face(WEDGE, -348, 1103.5), tip = b.face(WEDGE, -345, 1100.6);
  const west = Math.hypot(wedgeWest.a[0] + 346.5, wedgeWest.a[1] - 1098.4) < 1;
  b.sign('MANDELL WEISS THEATRE', wedgeWest, west ? 5.4 : wedgeWest.length - 5.4, 18.5, 0.42, '#f1eee6', 0.3, '700 90px Georgia, serif');
  const slit = Math.hypot(tip.a[0] + 346.5, tip.a[1] - 1098.4) < 1 ? 0.35 : tip.length - 1.15;
  b.on(p.glassDark, tip, slit, slit + 0.8, FLOOR + 0.2, 21.6, 0.25, 0.05);
  b.uprights(t.bronzeFrame, tip, FLOOR + 0.2, 21.6, 0.8, 0.06, 0.1, 0.25, slit, slit + 0.8);
  b.courses(t.bronzeFrame, tip, FLOOR + 0.2, 21.6, 1.8, 0.06, 0.1, 0.25, slit, slit + 0.8);
  const pen: Ring = [[-327.2, 1097.2], [-324.7, 1095.7], [-319.5, 1104.3], [-329.6, 1109]];
  freeWall(b, t.redwood, pen, 18.4, 0.25);
  for (let k = 0; k + 1 < pen.length; k++) { const e = b.run(pen[k], pen[k + 1]); b.courses(t.redwoodLine, e, 14.6, 18.3, 0.3, 0.025, 0.02, 0.125); b.on(t.redwoodTrim, e, 0, e.length, 18.4, 18.5, -0.2, 0.4); }
  for (let i = 0; i < 7; i++) b.bar(t.redwoodTrim, [-325.4 + i * 0.8, 18.62, 1096.8 + i * 1.25], [-331.4 + i * 0.4, 18.62, 1100.2 + i * 1.3], 0.14, 0.24);
  for (const [x, z, h] of [[-327.4, 1100.6, 17.6], [-324.6, 1103.6, 17.9], [-328.4, 1104.6, 17.4]] as const) b.box(p.unit, x, z, 15.4, h, 2.4, 1.7, 0.58);

  lobby(b);
  terrace(b);
  return b.done();
}

/** Block faced with level redwood boards. */
function redwood(b: Build, ring: Ring, top: number, foot: number) {
  const t = tones(b);
  block(b, t.redwood, ring, top, { roof: b.p.roofWhite, coping: t.redwoodTrim });
  for (const e of b.edges(ring)) b.courses(t.redwoodLine, e, foot, top - 0.05, 0.3, 0.025, 0.02, 0.235, -0.24, e.length + 0.24);
}

/** Sloped glazing over the lobby: a 4 m glass front under a raking roof that dies into the house. */
function lobby(b: Build) {
  const p = b.p, t = tones(b), dark = t.bronzeFrame;
  const at = (line: readonly [PlanPoint, PlanPoint], k: number): PlanPoint => [line[0][0] + (line[1][0] - line[0][0]) * k, line[0][1] + (line[1][1] - line[0][1]) * k];
  b.body(p.dark, [HEAD[0], HEAD[1], [FOOT[1][0] - 0.6, FOOT[1][1] + 1.2], [FOOT[0][0] + 0.4, FOOT[0][1] + 0.8]], DECK - 0.1);
  b.sheet(p.glass, [FOOT[0], FOOT[1], HEAD[1], HEAD[0]], 0.08, (x, z) => (FOOT.some((q) => q[0] === x && q[1] === z) ? EAVE : RIDGE));
  const front = b.run(FOOT[0], FOOT[1]), n = 5, flip = front.normal[1] > 0;
  const e = flip ? b.run(FOOT[1], FOOT[0]) : front;
  b.wall(p.glass, e, () => FLOOR - 0.6, () => EAVE, -0.08, 0.08, 1);
  b.block(e, FLOOR - 0.6, EAVE);
  for (let i = 0; i <= n; i++) {
    const [f, h] = [at(FOOT, i / n), at(HEAD, i / n)];
    b.bar(dark, [f[0], EAVE + 0.05, f[1]], [h[0], RIDGE + 0.05, h[1]], 0.1, 0.16);
    b.box(dark, f[0], f[1], FLOOR - 0.3, EAVE, 0.12, 0.16, e.yaw);
  }
  for (const k of [0, 0.34, 0.67, 1]) {
    const [a, c] = [0, 1].map((i): PlanPoint => [FOOT[i][0] + (HEAD[i][0] - FOOT[i][0]) * k, FOOT[i][1] + (HEAD[i][1] - FOOT[i][1]) * k]), y = EAVE + (RIDGE - EAVE) * k + 0.05;
    b.bar(dark, [a[0], y, a[1]], [c[0], y, c[1]], 0.1, k === 0 ? 0.24 : 0.09);
  }
  for (const y of [FLOOR + 0.02, FLOOR + 1.05, FLOOR + 2.55]) b.on(dark, e, 0, e.length, y, y + 0.07, 0, 0.09);
  // One pair of doors beside the wedge, as photographed, and a pair in the middle bay.
  const wedgeEnd = flip ? e.length : 0, step = flip ? -1 : 1;
  for (const u of [wedgeEnd + step * 1.2, e.length / 2]) b.doors(e, u, FLOOR, 1.9, 2.4, 0.05);
  // Upper lobby end, which opens onto the terrace.
  const side = b.run(FOOT[1], [-362.4, 1117]), out = side.normal[0] < 0 ? side : b.run([-362.4, 1117], FOOT[1]);
  const rise = (u: number) => EAVE + (RIDGE - EAVE) * (out === side ? u : out.length - u) / out.length;
  b.wall(p.glass, out, () => DECK - 0.3, rise, 0, 0.08, 1);
  b.block(out, FLOOR, RIDGE);
  b.uprights(dark, out, DECK, EAVE, 1.5, 0.09, 0.14, 0.02);
  b.doors(out, out === side ? out.length - 1.4 : 1.4, DECK, 1.7, 2.2, 0.1);
}

/** Roof terrace off the upper lobby, with the bent stair up from the patio. */
function terrace(b: Build) {
  const p = b.p, t = tones(b);
  b.prism(t.tileWarm, t.redwood, TERRACE, b.foot(TERRACE), DECK);
  for (const [x, z, w, d, yaw] of [[-367, 1114.8, 11.6, 6.6, 0.53], [-361.6, 1111.4, 4.6, 5, 0.3], [-361.2, 1122.4, 4.4, 10, -0.5], [-364.4, 1118, 5, 5, 0.53]] as const) b.collide(x, z, 14, DECK, w, d, yaw, true);
  for (const e of b.edges(TERRACE)) {
    const mid = b.at(e, e.length / 2), stair = Math.hypot(mid[0] + 362.8, mid[1] - 1109.3) < 0.6;
    const inner = Math.hypot(mid[0] + 361, mid[1] - 1114.6) < 0.8 || Math.hypot(mid[0] + 360, mid[1] - 1121.7) < 0.8 || Math.hypot(mid[0] + 360.4, mid[1] - 1110.4) < 0.6;
    b.courses(t.redwoodLine, e, 15.2, stair || inner ? DECK - 0.1 : DECK + 0.95, 0.3, 0.025, 0.02, 0.01);
    if (stair || inner) continue;
    b.on(t.redwood, e, 0, e.length, DECK - 0.1, DECK + 1, -0.25, 0.26);
    b.on(t.redwoodTrim, e, -0.05, e.length + 0.05, DECK + 1, DECK + 1.09, -0.3, 0.36);
    const [x, z] = b.at(e, e.length / 2, -0.12);
    b.collide(x, z, 14, DECK + 1.09, e.length, 0.28, e.yaw);
  }
  // Two flights of paver steps with a landing where they turn.
  const landing: PlanPoint = [-364.6, 1103.2], mid = 17.6, foot: PlanPoint = [-359.4, 1101], base = b.ground(...foot as [number, number]) + 0.1;
  const top: PlanPoint = [-362.8, 1109.4], up: PlanPoint = [-364.2, 1104.7], turn = Math.atan2(top[0] - up[0], top[1] - up[1]);
  b.mass(t.tileWarm, landing[0], landing[1], 15, mid, 3.2, 3.2, turn, true);
  flight(b, t.tileWarm, foot, [-363.1, 1102.6], 2.8, base, mid);
  flight(b, t.tileWarm, up, top, 3, mid, DECK);
  const cheek = (from: PlanPoint, to: PlanPoint, off: number, y0: number, y1: number) => {
    const e = b.run(from, to);
    b.wall(t.redwood, e, () => 15, (u) => y0 + 1 + (y1 - y0) * u / e.length, off - 0.1, 0.2, 1);
    b.bar(p.rail, lift(b.at(e, 0, off), y0 + 1.12), lift(b.at(e, e.length, off), y1 + 1.12), 0.05);
    for (let i = 0; i < 3; i++) { const [x, z] = b.at(e, e.length * (i + 0.5) / 3, off); b.collide(x, z, 15, y0 + 1 + (y1 - y0) * (i + 0.5) / 3, e.length / 3, 0.2, e.yaw); }
  };
  cheek(up, top, 1.6, mid, DECK); cheek(up, top, -1.6, mid, DECK);
  cheek(foot, [-363.1, 1102.6], 1.5, base, mid); cheek(foot, [-363.1, 1102.6], -1.5, base, mid);
  const corner = b.run([-366.4, 1104.4], [-365.6, 1101.4]);
  b.on(t.redwood, corner, 0, corner.length, 15, mid + 1, -0.1, 0.2); b.block(corner, 15, mid + 1);
  b.block(b.run([-365.9, 1101.5], [-363.2, 1101]), 15, mid + 1); b.on(t.redwood, b.run([-365.9, 1101.5], [-363.2, 1101]), 0, 2.75, 15, mid + 1, -0.1, 0.2);
}
