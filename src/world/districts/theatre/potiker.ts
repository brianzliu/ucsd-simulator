import type { FacadeContext, FacadeResult, PlanPoint } from '../facadeKit';
import { Build, offsetRing } from '../health/kit';
import { block, tones } from './kit';
import { downlights } from './parts';

const A: PlanPoint = [-292.5, 1071], B: PlanPoint = [-275, 1090], C: PlanPoint = [-289.5, 1108.5], D: PlanPoint = [-311, 1087];
const FRONT: PlanPoint[] = [[-313, 1074], [-296, 1065], [-292.3, 1060]];
const BACK: PlanPoint[] = [[-307.5, 1084], [-293, 1071.5], [-288, 1065]];

const pointAlong = (line: readonly PlanPoint[], t: number): PlanPoint => {
  const lengths = line.slice(1).map((p, i) => Math.hypot(p[0] - line[i][0], p[1] - line[i][1]));
  let s = t * lengths.reduce((sum, v) => sum + v, 0), i = 0;
  while (i < lengths.length - 1 && s > lengths[i]) s -= lengths[i++];
  const k = s / lengths[i];
  return [line[i][0] + (line[i + 1][0] - line[i][0]) * k, line[i][1] + (line[i + 1][1] - line[i][1]) * k];
};
/** Lobby roof level: a wave that peaks over the main doors and falls to the café end. */
const crest = (t: number) => 22.7 - 2.3 * Math.pow(Math.max(0, (t - 0.28) / 0.72), 1.5) - 1.2 * Math.pow(Math.max(0, (0.28 - t) / 0.28), 2) * 0.35;
const crestAt = (x: number, z: number) => crest(Math.min(1, Math.max(0, ((x + 313) * 0.8285 - (z - 1074) * 0.56) / 24.98)));

/** Potiker Theatre and the Jacobs Center: raked siding box, wave-roofed glass lobby, box office, offices and shops. */
export function potiker(context: FacadeContext): FacadeResult {
  const b = new Build(context), p = b.p, t = tones(b);
  blackBox(b);

  // Lobby: the glass line folds forward around the entrance doors.
  const glass: PlanPoint[] = [[-309.6, 1077.2], [-303.2, 1073.6], [-303.95, 1072.2], [-302, 1071.2], [-293.4, 1064.8], [-290.5, 1066.4]];
  const y = b.ground(-306, 1072), under = (x: number, z: number) => crestAt(x, z) - 0.5;
  for (let i = 0; i + 1 < glass.length; i++) {
    const e = b.run(glass[i + 1], glass[i]);
    const foot = Math.min(b.ground(...e.a), b.ground(...e.b));
    b.wall(p.glass, e, () => foot - 0.8, (u) => under(...b.at(e, u)), -0.2, 0.2, 6);
    const n = Math.max(1, Math.round(e.length / 1.75));
    for (let k = 0; k <= n; k++) { const u = e.length * k / n; b.on(p.white, e, u - 0.05, u + 0.05, foot, under(...b.at(e, u)), 0, 0.12); }
    for (const h of [2.9, 4.6]) b.on(p.white, e, 0, e.length, y + h, y + h + 0.08, 0, 0.1);
    b.block(e, foot - 0.8, 21);
  }
  const doorWall = b.run(glass[3], glass[2]);
  b.doors(doorWall, doorWall.length / 2, y, 2, 2.9, 0.06);
  const main = b.run(glass[1], glass[0]);
  b.doors(main, 2.6, y, 3, 2.7, 0.06);
  b.sign('JOAN AND IRWIN JACOBS CENTER', main, main.length * 0.55, y + 5.65, 0.42, '#e8e6df', 0.2, '700 90px Georgia, serif');
  b.sign('FOR', main, main.length * 0.55, y + 5.3, 0.26, '#e8e6df', 0.2, '700 90px Georgia, serif');
  b.sign('LA JOLLA PLAYHOUSE', main, main.length * 0.55, y + 4.92, 0.5, '#e8e6df', 0.2, '700 90px Georgia, serif');
  for (const [x, z] of [[-310.6, 1075.2], [-304.6, 1071.6], [-300.4, 1069.2], [-296, 1066], [-292.8, 1062.2]] as const) b.mass(t.post, x, z, y - 0.6, under(x, z), 0.26, 0.26, 0.49);
  // Roof: grey sheet with a warm soffit, in strips so it reads as one curve.
  const n = 18;
  for (let i = 0; i < n; i++) {
    const [s, r] = [i / n, (i + 1) / n], strip = [pointAlong(FRONT, s), pointAlong(FRONT, r), pointAlong(BACK, r), pointAlong(BACK, s)];
    const level = (x: number, z: number) => strip.findIndex((q) => q[0] === x && q[1] === z) % 3 === 0 ? crest(s) : crest(r);
    b.sheet(t.fascia, strip, 0.42, level);
    b.sheet(t.sandSoffit, strip, 0.07, (x, z) => level(x, z) - 0.42);
  }

  downlights(b, t.downlight, [[-311, 1076], [-307.6, 1074.4], [-304, 1070.4], [-300.6, 1068], [-297, 1066.8], [-294.6, 1063.6], [-306.4, 1077.6], [-301.6, 1074.6], [-297.4, 1070.6]], (x, z) => crestAt(x, z) - 0.5, 0.18);
  // Posters inside the café glass: plain colour shapes in place of show art.
  const bay = b.run(glass[4], glass[3]), inks = [t.gold, t.crimson, t.navy, t.mainGreen, t.orange, t.signLime];
  for (let k = 0; k < 4; k++) for (let row = 0; row < 2; row++) {
    const u = 2.2 + k * 1.75, foot = y + 0.75 + row * 1.75, i = k * 2 + row;
    b.on(row === k % 2 ? p.white : t.plasterPale, bay, u, u + 0.95, foot, foot + 1.4, 0.21, 0.02);
    b.on(inks[i % 6], bay, u + 0.12, u + 0.5 + (i % 3) * 0.12, foot + 0.3, foot + 0.9 + (i % 2) * 0.3, 0.225, 0.02);
    b.on(inks[(i + 3) % 6], bay, u + 0.12, u + 0.83, foot + 0.12, foot + 0.2, 0.225, 0.02);
  }

  // Box office: mustard stucco over grey block, ticket window under a shelf canopy.
  const office: PlanPoint[] = [[-314.2, 1077.2], [-310.2, 1075], [-307.6, 1081.5], [-303.4, 1096.5], [-310.2, 1091.5], [-313.4, 1084]];
  b.body(t.mustard, office, 19.55);
  const ticket = b.face(office, -312.2, 1076.1), side = b.face(office, -313.8, 1080.6), back = b.face(office, -311.8, 1087.8);
  for (const e of [side, back]) {
    b.clad(t.block, e, y - 1, y + 1.9, 0, e.length, 0.12);
    b.on(p.dark, e, 0.7, e.length - 0.7, y + 2.15, y + 2.8, 0, 0.05);
    b.uprights(p.white, e, y + 2.15, y + 2.8, 1.5, 0.08, 0.1, 0, 0.7, e.length - 0.7);
  }
  b.on(p.glassDark, ticket, 0.5, ticket.length - 0.3, y + 1.05, y + 2.4, 0, 0.06);
  b.uprights(p.white, ticket, y + 1.05, y + 2.4, 1.2, 0.07, 0.12, 0, 0.5, ticket.length - 0.3);
  b.on(p.aluminium, ticket, 0.2, ticket.length, y + 0.95, y + 1.05, 0, 0.45);
  b.on(t.fascia, ticket, -0.3, ticket.length + 0.3, y + 2.45, y + 2.68, 0, 1.3);
  b.sign('BOX OFFICE', ticket, ticket.length * 0.5, y + 3.15, 0.36, '#4a4131', 0.05, '700 90px Georgia, serif');
  b.sign('BOX OFFICE', side, side.length * 0.5, y + 3.3, 0.4, '#4a4131', 0.05, '700 90px Georgia, serif');
  // Low service strip along the theatre's yard side.
  block(b, t.block, [[-311, 1089], [-306, 1092.6], [-290.5, 1107.4], [-293.6, 1110.6]], 18.6, { roof: p.roofWhite });

  // Offices, rehearsal hall and scene shop.
  const offices: PlanPoint[] = [[-285.5, 1057], [-273, 1049.5], [-247, 1096], [-258.5, 1102.5], [-276, 1074]];
  block(b, t.mauve, offices, 23.4, { rows: [[16.7, 18.9], [20, 22.2]], bay: 4.2, pier: 1.1, lites: 3, end: 1.6, glass: p.glass, near: [[-279, 1053], [-260, 1072], [-281, 1065]] });
  b.plant(p.unit, [[-276.4, 1062], [-272.8, 1060], [-259, 1085], [-262.6, 1087]], 22.9, 1);
  const cafe = b.face(offices, -279, 1053);
  b.on(p.glassPale, cafe, 1, cafe.length - 1, y, y + 2.9, 0.2, 0.08);
  b.doors(cafe, cafe.length / 2, y, 2.2, 2.6, 0.26);
  block(b, t.plasterPale, [[-287.6, 1064.5], [-277.5, 1072], [-265, 1093], [-274, 1089], [-291, 1071.5]], 24.2, {});
  b.plant(p.unit, [[-277.6, 1077.6], [-272.6, 1081], [-268.4, 1090], [-272, 1089.6]], 24, 1.6);
  const hall: PlanPoint[] = [[-265, 1099.5], [-251.5, 1113], [-269.5, 1132], [-283.5, 1117.5]];
  block(b, t.plaster, hall, 23.1, { rows: [[17.4, 19.4]], near: [[-258, 1106]], bay: 3.6, pier: 1.2, end: 2 });
  const shop: PlanPoint[] = [[-287.5, 1112], [-270, 1133], [-289.5, 1153], [-306.5, 1135]];
  block(b, t.plaster, shop, 21.2);
  const dock = b.face(shop, -297, 1123.5), low = b.ground(-298, 1122);
  for (const u of [5, 11.5, 18]) { b.on(p.rib, dock, u - 2, u + 2, low, low + 3.8, 0.2, 0.08); b.courses(p.rail, dock, low + 0.4, low + 3.8, 0.5, 0.05, 0.03, 0.28, u - 2, u + 2); }
  for (const [x, z] of [[-287, 1121], [-279, 1131], [-291, 1137], [-297, 1133], [-287, 1146]] as const) b.box(p.unit, x, z, 20.7, 21.6, 1.6, 1.2, 0.8);
  return b.done();
}

/** The theatre proper: level siding courses, a parapet stepping up to the south-west and a wall leaning out below it. */
function blackBox(b: Build) {
  const t = tones(b), base = b.foot([A, B, C, D]), lean: PlanPoint = [-0.755, 0.655], tuck = 1.7;
  const inner: PlanPoint[] = [A, B, [C[0] - lean[0] * tuck, C[1] - lean[1] * tuck], [D[0] - lean[0] * tuck, D[1] - lean[1] * tuck]];
  b.prism(b.p.roof, t.sidingDark, offsetRing(inner, -0.2), base, 28.1);
  b.blockRing(inner, base, 28);
  const front = b.run(A, D), rear = b.run(C, B), step = 0.4;
  b.prism(b.p.roof, t.sidingDark, offsetRing([A, B, C, D], -0.1), 27.6, 28.1);
  const topAt = (share: number) => 28.4 + 3.6 * Math.ceil(share * 6) / 6;
  for (let y = base, i = 0; y < 32; y += step, i++) {
    const out = tuck * (1 - Math.min(1, Math.max(0, (y - 15) / 14)));
    const shift = (p: PlanPoint): PlanPoint => [p[0] - lean[0] * out, p[1] - lean[1] * out];
    const [c, d] = [shift(C), shift(D)];
    // Share of each raked wall still standing at this level, measured from the south-west corner.
    const keep = y < 28.4 ? 1 : 1 - Math.floor((y - 28.4) / 3.6 * 6) / 6;
    const course = (p: PlanPoint, q: PlanPoint) => b.bar(t.siding, [p[0], y + step / 2, p[1]], [q[0], y + step / 2, q[1]], i % 2 ? 0.34 : 0.22, step + 0.01);
    const mix = (p: PlanPoint, q: PlanPoint, k: number): PlanPoint => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
    if (keep <= 0) break;
    course(d, mix(d, A, keep)); course(c, mix(c, B, keep)); course(c, d);
    if (y < 28.4) course(A, B);
  }
  // Backing of the raked parapets, so the courses are not see-through.
  for (const [e, flip] of [[front, false], [rear, true]] as const) b.wall(t.sidingDark, e, () => 27.8, (u) => topAt(flip ? 1 - u / e.length : u / e.length) - 0.3, -0.2, 0.16, 24);
  const side = b.run(D, C);
  b.wall(t.sidingDark, side, () => 27.8, () => 31.7, -0.2, 0.16, 1);
}
