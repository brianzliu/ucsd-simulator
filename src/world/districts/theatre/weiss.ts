import type { FacadeContext, FacadeResult, PlanPoint } from '../facadeKit';
import { Build, type Ring } from '../health/kit';
import { block, tones } from './kit';

/** Mandell Weiss Theatre: plaster house and fly tower, redwood lobby blocks and a raked glass lean-to over the lobby. */
export function weiss(context: FacadeContext): FacadeResult {
  const b = new Build(context), p = b.p, t = tones(b);
  const house: Ring = [[-347, 1106.4], [-333.5, 1100], [-318.4, 1126], [-329, 1126], [-350, 1139.4], [-363, 1117]];
  block(b, t.plasterPale, house, 24.8, { roof: p.roofWhite });
  const fly: Ring = [[-328.5, 1126], [-322, 1139.5], [-343.5, 1151.5], [-350, 1139]];
  b.body(t.plasterPale, fly, 34.8, { roof: p.roofWhite });
  for (const e of b.edges(fly)) {
    b.clad(t.plasterPale, e, 24, 35.2, 0, e.length, 0.2);
    for (const y of [27.4, 30, 32.6]) b.on(t.blockPale, e, 0, e.length, y, y + 0.05, 0.2, 0.02);
  }
  for (let i = 0; i < 4; i++) b.box(p.dark, -343 + i * 2.6, 1140 - i * 1.45, 34.8, 35.3, 1.2, 2.4, 0.5);
  // Stage house shops at the back, with a sawtooth strip on the roof.
  const shops: Ring = [[-311.6, 1132], [-304.5, 1146], [-339.5, 1165.5], [-347.6, 1152.4], [-343.5, 1151.5], [-322, 1139.5], [-318.6, 1135.6]];
  block(b, t.plaster, shops, 23.6);
  const ridge = b.run([-340.6, 1160.6], [-309, 1143]);
  for (let u = 0; u < ridge.length - 1; u += 1.7) { b.on(t.zinc, ridge, u, u + 1.1, 23.1, 24.9, 0, 3.4); }
  const rear = b.face(shops, -322, 1156), ry = b.ground(...b.at(rear, rear.length / 2, 1));
  b.on(p.rib, rear, 16, 20.5, ry, ry + 4.2, 0.26, 0.08);
  b.doors(rear, 27, ry, 2, 2.4, 0.26);
  b.body(t.plaster, [[-318.4, 1126], [-311.6, 1132], [-318.6, 1135.6], [-322, 1139.5], [-328.5, 1126]], 22.4);

  // Redwood lobby: the pointed block beside the doors and the lounge to its north-east.
  const wedge: Ring = [[-346.6, 1098], [-339, 1099.8], [-333.6, 1100.2], [-336, 1106], [-347, 1106.4], [-343.6, 1103]];
  block(b, t.boards, wedge, 22.8, { roof: p.roofWhite, coping: t.timberDark });
  const lounge: Ring = [[-339.5, 1098], [-330, 1092.6], [-319.4, 1104], [-329.5, 1108.2]], ly = b.ground(-335, 1094);
  block(b, t.boards, lounge, 19.7, { rows: [[ly + 0.5, ly + 2.9]], near: [[-334.8, 1095], [-324.7, 1098]], bay: 3, pier: 0.7, end: 1.2, coping: t.timberDark, glass: p.glass });
  b.plant(p.unit, [[-333.4, 1097.6], [-329.4, 1095.6], [-323.4, 1102.4], [-328.4, 1105]], 19.2, 1.5);
  const wing: Ring = [[-374, 1118], [-373.5, 1115], [-362, 1108.4], [-358, 1111.5], [-363, 1117], [-358, 1126.4], [-360, 1127], [-366.5, 1121]];
  block(b, t.boards, wing, 19.4, { roof: t.tileWarm, coping: t.timberDark, parapet: 1 });
  const lobby: Ring = [[-358.4, 1111.8], [-349, 1106.2], [-347, 1106.4], [-363, 1117]];
  b.body(p.glass, lobby, 18.9);
  // Horizontal redwood boards: proud courses throw the joint lines.
  for (const [ring, top] of [[wedge, 22.8], [lounge, 19.7], [wing, 19.4]] as const) for (const e of b.edges(ring)) {
    const from = Math.min(b.ground(...e.a), b.ground(...e.b)) - 0.2;
    for (const [lo, hi] of ring === lounge && e.length > 9 ? [[from, ly + 0.4], [ly + 3, top]] : [[from, top]]) b.courses(t.boards, e, lo, hi, 0.3, 0.26, 0.035, 0.24);
  }
  leanTo(b);
  return b.done();
}

/** Sloped glazing between the redwood blocks, over the main doors. */
function leanTo(b: Build) {
  const p = b.p, foot: readonly [PlanPoint, PlanPoint] = [[-347.6, 1103.2], [-359.4, 1110.2]], head: readonly [PlanPoint, PlanPoint] = [[-346.9, 1106.3], [-358.6, 1113.6]];
  const y0 = b.ground(-353.6, 1105.6), low = y0 + 3.1, high = 23.4;
  b.sheet(p.glassPale, [foot[0], foot[1], head[1], head[0]], 0.1, (x, z) => (foot.some((q) => q[0] === x && q[1] === z) ? low : high));
  const n = 8;
  for (let i = 0; i <= n; i++) {
    const at = (line: readonly [PlanPoint, PlanPoint]) => line[0].map((v, k) => v + (line[1][k] - v) * i / n);
    const [f, h] = [at(foot), at(head)];
    b.bar(p.steel, [f[0], low + 0.08, f[1]], [h[0], high + 0.08, h[1]], 0.09, 0.14);
    b.box(p.steel, f[0], f[1], y0 - 0.3, low, 0.1, 0.1, 0.53);
  }
  for (const k of [0, 0.33, 0.66, 1]) {
    const [a, c] = [0, 1].map((i) => foot[i].map((v, j) => v + (head[i][j] - v) * k));
    b.bar(p.steel, [a[0], low + (high - low) * k + 0.08, a[1]], [c[0], low + (high - low) * k + 0.08, c[1]], 0.08, 0.1);
  }
  const front = b.run(foot[0], foot[1]);
  b.wall(p.glass, front, () => y0 - 0.5, () => low, -0.1, 0.1, 1);
  b.block(front, y0 - 0.5, low);
  b.doors(front, front.length / 2, y0, 4.2, 2.6, 0.04);
  b.on(p.steel, front, 0, front.length, low - 0.1, low + 0.06, 0, 0.16);
  b.sign('MANDELL WEISS THEATRE', front, front.length / 2, low + 0.4, 0.46, '#ece9e0', 0.14, '600 90px Arial, sans-serif');
}
