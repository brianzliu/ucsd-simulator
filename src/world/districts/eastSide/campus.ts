import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { Build, footprint, offsetRing, type Ring } from '../health/kit';
import { circle, Frame, lay, post } from './place';

/* UC San Diego's own buildings on the edges of campus. */

const builder = (make: (b: Build, ring: Ring) => void): FacadeBuilder => (context) => {
  const b = new Build(context);
  make(b, footprint(context));
  return b.done();
};

/** Eelgrass: dark metal store with one sloping roof that runs out over a loading dock towards Coralina. */
const eelgrass = builder((b) => {
  const p = b.p, f = new Frame(b, -1086.5, 1754, -0.985), skin = b.m.plain(0x877d6c, 0.8), edge = b.m.plain(0xa39c72, 0.6), roof = b.m.masonry(0xc4c0b2);
  const top = (v: number) => -47.4 - 0.08 * v, height = (x: number, z: number) => top(f.local(x, z)[1]);
  const body = f.ring(-24.6, 24.6, -6.4, 11.6), foot = b.foot(body);
  b.prism(skin, skin, body, foot, top(11.6) - 0.3);
  for (const e of b.edges(body)) {
    const head = (u: number) => height(...b.at(e, u) as [number, number]) - 0.3;
    b.wall(skin, e, () => foot, head, -0.02, 0.1, 6);
    for (let u = 1.2; u < e.length; u += 1.2) b.on(p.dark, e, u - 0.02, u + 0.02, foot, head(u), 0.05, 0.05);
    b.block(e, foot, top(0));
  }
  b.sheet(roof, f.ring(-25.2, 25.2, -13, 12.2), 0.12, height);
  b.sheet(edge, f.ring(-25.3, 25.3, -13.1, 12.3), 0.24, (x, z) => height(x, z) - 0.1);
  const [, , front] = f.walls(-24.6, 24.6, -6.4, 11.6), g = f.ground(0, -9);
  for (let u = -24; u <= 24; u += 6) {
    const [x0, z0] = f.at(u, -6.4), [x1, z1] = f.at(u, -12.8);
    b.bar(edge, [x0, top(-6.4) - 0.45, z0], [x1, top(-12.8) - 0.4, z1], 0.14, 0.3);
  }
  for (const u of [6, 14, 30, 38]) { b.on(p.greySiding, front, u - 1.8, u + 1.8, g, g + 3.4, 0.05, 0.08); b.courses(p.rail, front, g + 0.3, g + 3.4, 0.5, 0.03, 0.15, 0, u - 1.8, u + 1.8); }
  for (const u of [10, 22, 34, 45]) b.on(p.charcoal, front, u - 0.5, u + 0.5, g, g + 2.1, 0.05, 0.1);
  const [, east, , west] = f.walls(-24.6, 24.6, -6.4, 11.6);
  for (const e of [east, west]) {
    b.on(p.dark, e, 3.4, 5.2, foot + 4, foot + 5, 0.08, 0.06);
    for (const u of [6.6, 8.2]) b.on(p.aluminium, e, u, u + 0.35, foot + 1.4, foot + 5, 0.08, 0.16);
  }
  b.sign('2275  Eelgrass', west, 13, foot + 4, 0.35, '#d9d5c4', 0.14);
});

/** Rockweed: the matching store, with a very low gable and a dock on the yard side. */
const rockweed = builder((b) => {
  const p = b.p, f = new Frame(b, -1076, 1833.4, 0), skin = b.m.plain(0x877d6c, 0.8), edge = b.m.plain(0xa39c72, 0.6), roof = b.m.masonry(0xc9c5b6);
  const body = f.ring(-7.6, 11.6, -24.6, 24.8), foot = b.foot(body), height = (x: number) => -48.6 - Math.abs(x + 1074) * 0.055;
  b.body(skin, body, -49.4);
  for (const [u0, u1] of [[-12.2, 2], [2, 12]] as const) {
    b.sheet(roof, f.ring(u0, u1, -25, 25.2), 0.12, height);
    b.sheet(edge, f.ring(u0 - 0.05, u1 + 0.05, -25.1, 25.3), 0.24, (x) => height(x) - 0.1);
  }
  for (const e of b.edges(body)) for (let u = 1.2; u < e.length; u += 1.2) b.on(p.dark, e, u - 0.02, u + 0.02, foot, -49.5, 0, 0.05);
  const [south, , north, dock] = f.walls(-7.6, 11.6, -24.6, 24.8), g = f.ground(-9, 0);
  for (const u of [5, 13, 27, 35, 44]) { b.on(p.greySiding, dock, u - 1.8, u + 1.8, g, g + 3.4, 0, 0.09); b.courses(p.rail, dock, g + 0.3, g + 3.4, 0.5, 0.03, 0.12, 0, u - 1.8, u + 1.8); }
  for (const e of [north, south]) b.on(p.dark, e, 4, 6, foot + 5, foot + 6, 0, 0.06);
  b.sign('2215  Rockweed', north, 14, g + 3.6, 0.35, '#d9d5c4', 0.08);
});

/** Older stores and workshops: split-face block, flat roof and a painted metal edge. */
const blockStore = (top: number, trim: number) => builder((b, ring) => {
  const p = b.p, wall = b.m.masonry(0xc6b095), joint = b.m.masonry(0xb39d83), edge = b.m.plain(trim, 0.6), foot = b.body(wall, ring, top, { roof: b.m.masonry(0xc2bdae) });
  for (const e of b.edges(ring)) {
    b.courses(joint, e, foot + 0.4, top, 0.8, 0.05, 0.03);
    b.clad(edge, e, top - 0.35, top + 0.2, 0, e.length, 0.3);
    if (e.length < 8) continue;
    for (let u = 4; u < e.length - 2; u += 7) {
      const g = b.ground(...b.at(e, u, 1) as [number, number]), wide = Math.round(u / 7) % 2 === 0;
      if (top - g < 2.8) continue;
      b.on(wide ? p.greySiding : p.slate, e, u - (wide ? 1.6 : 0.5), u + (wide ? 1.6 : 0.5), g - 0.2, g + (wide ? 2.9 : 2.1), 0, 0.09);
      if (u + 4.6 < e.length) b.on(p.glassDark, e, u + 2.8, u + 4.2, top - 1.5, top - 0.7, 0, 0.06);
    }
  }
});

/** Coast Apartments: two storeys under a wide flat roof, reached from white-railed walkways. */
const coastBlock = (courtX = -878, courtZ = 1158) => builder((b, ring) => {
  const p = b.p, pale = b.m.masonry(0xefe4d6), end = b.m.masonry(0xd3b09a), fascia = b.m.plain(0x7d6a58, 0.8), roof = b.m.masonry(0xbdb3a2);
  const edges = [...b.edges(ring)].sort((q, r) => r.length - q.length), long = edges.slice(0, 2), sides = edges.slice(2), top = 11.1;
  const foot = b.body(pale, ring, top - 0.25);
  b.prism(roof, fascia, offsetRing(ring, 1.5), top - 0.25, top + 0.12);
  for (const e of sides) b.clad(end, e, foot, top - 0.25, 0, e.length, 0.18);
  const away = (e: typeof long[number]) => Math.hypot((e.a[0] + e.b[0]) / 2 - courtX, (e.a[1] + e.b[1]) / 2 - courtZ);
  const [walk, back] = away(long[0]) < away(long[1]) ? long : [long[1], long[0]], units = Math.round(walk.length / 6.6), floor = top - 2.75;
  b.on(pale, walk, 0, walk.length, floor - 0.25, floor, 0, 1.45);
  for (const y of [0.35, 0.65, 0.95]) b.on(p.white, walk, 0, walk.length, floor + y, floor + y + 0.06, 1.38, 0.06);
  b.uprights(p.white, walk, floor - 0.2, floor + 1, 1.1, 0.05, 0.05, 1.39);
  b.uprights(p.white, walk, foot, top - 0.25, 6.6, 0.12, 0.12, 1.34);
  for (const e of [walk, back]) for (let i = 0; i < units; i++) for (const y of [floor - 2.75, floor]) {
    const s = e.length / units, u = s * i;
    if (e === walk) b.on(b.m.plain([0x7a4a3a, 0x5f7466, 0x7f6b4e][i % 3], 0.7), e, u + 0.6, u + 1.55, y, y + 2.1, 0, 0.07);
    const [w0, w1, sill] = e === walk ? [u + 2.3, u + s - 0.7, y + 0.95] : [u + 0.8, u + s - 0.8, y + (i % 2 ? 0.95 : 0.1)];
    b.on(p.white, e, w0 - 0.08, w1 + 0.08, sill - 0.08, y + 2.25, 0, 0.05);
    b.on(p.glassDark, e, w0, w1, sill, y + 2.17, 0, 0.08);
    for (const t of [0.33, 0.67]) b.on(p.white, e, w0 + (w1 - w0) * t - 0.03, w0 + (w1 - w0) * t + 0.03, sill, y + 2.17, 0, 0.11);
  }
  // Open stair at one end of the walkway.
  const g = b.ground(...b.at(walk, 1, 2.4) as [number, number]), n = Math.max(6, Math.ceil((floor - g) / 0.18));
  for (let i = 0; i < n; i++) b.on(p.concretePale, walk, 0.4 + i * 0.29, 0.75 + i * 0.29, floor - (i + 1) * (floor - g) / n - 0.12, floor - (i + 1) * (floor - g) / n, 1.5, 1.1);
});

/** Fire Station 52: ribbed navy metal over white block, three red bay doors and the round 52. */
const fireStation = builder((b, ring) => {
  const p = b.p, navy = b.m.plain(0x4d566c, 0.7), rib = b.m.plain(0x5a647c, 0.7), red = b.m.plain(0xc7311f, 0.55), white = b.m.masonry(0xf3f0e8), g = b.ground(-366, -1055), base = g + 4.4, top = g + 9.2;
  const foot = b.body(white, ring, base, { foot: Math.min(b.foot(ring), g - 0.6) });
  b.prism(p.gravel, navy, offsetRing(ring, 0.25), base, top);
  for (const e of b.edges(offsetRing(ring, 0.25))) b.uprights(rib, e, base, top + 0.4, 0.45, 0.07, 0.07);
  for (const e of b.edges(ring)) {
    b.clad(navy, e, top, top + 0.4, 0, e.length, 0.27);
    b.courses(p.concreteDark, e, foot + 0.2, base, 0.42, 0.02, 0.02);
  }
  // Heading south along the west front, seen from the road: doors on the left, entrance on the right.
  const e = b.run([-364.2, -1073.6], [-363.4, -1036.1]);
  for (let i = 0; i < 3; i++) {
    const u = 5 + i * 6.7;
    b.on(p.dark, e, u - 2.5, u + 2.5, g - 0.2, g + 4.3, 0, 0.16);
    b.on(red, e, u - 2.35, u + 2.35, g - 0.1, g + 4.2, 0, 0.2);
    for (let k = 1; k < 7; k++) b.on(k === 3 ? p.glassPale : p.dark, e, u - 2.35, u + 2.35, g + k * 0.6, g + k * 0.6 + (k === 3 ? 0.4 : 0.03), 0, 0.22);
    for (const s of [-3, 3]) { const [x, z] = b.at(e, u + s * 0.93, 1.6); b.cylinder(p.yellow, x, z, g - 0.2, g + 1.1, 0.11); b.collide(x, z, g, g + 1.1, 0.25, 0.25); }
  }
  // Glazed lobby cut into the corner, with a lookout above.
  b.on(p.glassPale, e, 28, 36.4, g, base, 0, 0.2);
  b.uprights(p.charcoal, e, g, base, 1.4, 0.08, 0.1, 0.18, 28, 36.4);
  b.on(p.glassBlue, e, 27, 33, base + 0.5, top - 1, 0.25, 0.14);
  b.uprights(p.charcoal, e, base + 0.5, top - 1, 2, 0.08, 0.08, 0.38, 27, 33);
  b.doors(e, 31, g, 2.2, 2.4, 0.22);
  b.on(navy, e, 27, 37.5, base - 0.25, base, 0.1, 2.4);
  const c = b.at(e, 23.4, 0.42), disc = (r: number, m: typeof red, o: number) => { for (let i = 0; i < 26; i++) { const y0 = -r + 2 * r * i / 26, y1 = -r + 2 * r * (i + 1) / 26, w = Math.sqrt(r * r - ((y0 + y1) / 2) ** 2); b.on(m, e, 23.4 - w, 23.4 + w, base + 1 + y0, base + 1 + y1, o, 0.05); } };
  disc(1.75, red, 0.33); disc(1.6, navy, 0.37);
  b.label('52', c[0] - 0.05, base + 1, c[1], e.yaw, 1.9, '#e8472f', '700 96px Arial, sans-serif');
  b.sign('CITY OF SAN DIEGO', e, 23.5, g + 2.9, 0.32, '#333333', 0.06);
  b.sign('FIRE STATION 52', e, 23.5, g + 2.45, 0.32, '#333333', 0.06);
});

/** Seating bowl of Triton Ballpark, wrapped around home plate. */
const grandstand = builder((b) => {
  const p = b.p, wall = b.m.masonry(0xc9c8c2), seat = b.m.plain(0x1f3f77, 0.6), g = -14.6, rows = 9;
  const inner: PlanPoint[] = [[1039.9, 8.8], [1046.4, 17.9], [1057.4, 21.8], [1068, 18.6]], outer: PlanPoint[] = [[1030.9, 15.3], [1039, 27.4], [1055, 33.5], [1071, 29.5]];
  const mix = (a: PlanPoint, c: PlanPoint, t: number): PlanPoint => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
  for (let s = 0; s < 3; s++) for (let k = 0; k < rows; k++) {
    const [a, c, d, e] = [mix(inner[s], outer[s], k / rows), mix(inner[s + 1], outer[s + 1], k / rows), mix(inner[s + 1], outer[s + 1], (k + 1) / rows), mix(inner[s], outer[s], (k + 1) / rows)];
    const y = g + 0.7 + k * 0.4;
    b.prism(p.concretePale, wall, [a, c, d, e], g - 1, y);
    const r = b.edges([a, c, d, e]).reduce((best, q) => Math.hypot((q.a[0] + q.b[0]) / 2 - 1056, (q.a[1] + q.b[1]) / 2 - 5) < Math.hypot((best.a[0] + best.b[0]) / 2 - 1056, (best.a[1] + best.b[1]) / 2 - 5) ? q : best);
    const [x, z] = b.at(r, r.length / 2, -0.6);
    b.collide(x, z, g - 1, y, r.length, 1.3, r.yaw, true);
    for (const [u0, u1] of [[0.6, r.length / 2 - 0.6], [r.length / 2 + 0.6, r.length - 0.6]]) { b.on(seat, r, u0, u1, y + 0.4, y + 0.46, -1, 0.42); b.on(seat, r, u0, u1, y + 0.46, y + 0.86, -1.1, 0.06); b.uprights(p.rail, r, y, y + 0.4, 1.1, 0.06, 0.3, -0.95, u0, u1); }
  }
  const back = [b.run(outer[1], outer[0]), b.run(outer[2], outer[1]), b.run(outer[3], outer[2]), b.run(inner[0], outer[0]), b.run(outer[3], inner[3])];
  back.forEach((e, i) => {
    const flip = b.run(e.b, e.a), run = i < 3 ? flip : e;
    b.on(wall, run, 0, run.length, g - 1, g + (i < 3 ? 5.4 : 4.4), -0.15, 0.3);
    b.block(run, g - 1, g + 5);
    b.uprights(p.concreteDark, run, g - 1, g + 4.4, 4, 0.04, 0.32, -0.16);
  });
  const west = b.run(outer[0], outer[1]);
  for (const e of [west, b.run(outer[1], outer[0])]) b.sign('TRITON  Ballpark', e, e.length / 2, g + 3.6, 0.9, '#2f3a4c', 0.2, '700 96px Arial, sans-serif');
  // Press box on legs behind the plate.
  const f = new Frame(b, 1050, 33.6, -0.36);
  f.box(p.charcoal, -7, 7, -1.6, 2.6, g + 5.4, g + 8.4);
  f.box(p.glassDark, -6.6, 6.6, -1.7, -1.5, g + 6.3, g + 7.8);
  f.box(p.aluminium, -7.5, 7.5, -2.6, 3, g + 8.4, g + 8.6);
  for (const u of [-5.5, 0, 5.5]) for (const v of [0.4, 2]) f.box(p.charcoal, u - 0.15, u + 0.15, v - 0.15, v + 0.15, g - 1, g + 5.4, true);
});

/** Marye Anne Fox Clubhouse: a glass front to the field below a single rising roof and a concrete fin wall. */
const clubhouse = builder((b, ring) => {
  const p = b.p, wall = b.m.masonry(0xb9b2a6), yellow = b.m.plain(0xd99a22, 0.7), g = -15, foot = b.foot(ring), e = b.run([1146, -30.5], [1124.2, -20.1]);
  // Rises along the glass front from its eastern end to the fin wall.
  const height = (x: number, z: number) => g + 4 + Math.max(0, Math.min(1, ((x - e.a[0]) * e.dir[0] + (z - e.a[1]) * e.dir[1]) / e.length)) * 2.4;
  b.prism(p.roof, wall, ring, foot, g + 3.7);
  b.blockRing(ring, foot, g + 4.5);
  const roof = offsetRing(ring, 1.7);
  b.sheet(p.roofBrown, roof, 0.3, (x, z) => height(x, z) + 0.45);
  b.sheet(yellow, offsetRing(ring, 1.6), 0.1, (x, z) => height(x, z) + 0.14);
  for (const q of b.edges(ring)) if (q.length > 3) b.wall(Math.hypot(q.a[0] - e.a[0], q.a[1] - e.a[1]) < 1 || Math.hypot(q.b[0] - e.a[0], q.b[1] - e.a[1]) > 25 ? p.glassDark : wall, q, () => g + 3.6, (u) => height(...b.at(q, u) as [number, number]) + 0.1, -0.2, 0.15);
  for (const q of b.edges(ring)) {
    if (Math.abs(q.length - e.length) > 1.5 || q.normal[1] > 0) continue;
    b.wall(p.glassDark, q, () => g + 0.1, (u) => height(...b.at(q, u) as [number, number]), 0, 0.12);
    b.uprights(p.charcoal, q, g, g + 4.4, 2, 0.1, 0.2);
    for (const y of [1, 2.7, 3.7]) b.on(p.charcoal, q, 0, q.length, g + y, g + y + 0.09, 0, 0.2);
    b.doors(q, q.length * 0.5, g, 2, 2.4, 0.14);
    const nearFin = Math.hypot(q.a[0] - 1124.2, q.a[1] + 20.1) < 2, u = nearFin ? 0 : q.length;
    b.on(wall, q, u - 0.25, u + 0.25, g - 1, g + 7.6, -5, 8.5);
    const [x, z] = b.at(q, u, -0.7);
    b.collide(x, z, g - 1, g + 7, 0.5, 8.5, q.yaw);
    const side = nearFin ? 1 : -1, s: PlanPoint = b.at(q, u + side * 0.28, 1.5);
    b.label('MARYE ANNE FOX', s[0], g + 4.6, s[1], q.yaw + side * Math.PI / 2, 0.42, '#3a3a3a');
    b.label('CLUBHOUSE', s[0], g + 4, s[1], q.yaw + side * Math.PI / 2, 0.42, '#3a3a3a');
  }
});

/** Field, fence, dugouts and light masts of Triton Ballpark, drawn from the aerial. */
export function ballpark(b: Build) {
  const p = b.p, clay = b.m.masonry(0xb87f58), blue = b.m.plain(0x23457d, 0.8), chalk = b.m.plain(0xf5f3ec, 0.9), home: PlanPoint = [1056, 5];
  const field: PlanPoint[] = [[1003, -78], [1077, -111], [1095, -109], [1115, -94], [1131, -68], [1145, -34], [1118, -12], [1068, 14], [1055, 18], [1044, 10], [1030, -20]];
  lay(b, clay, field, 0.05, 10);
  lay(b, p.lawn, [[1010, -78], [1077, -106.5], [1093.5, -104.5], [1111, -91], [1126.5, -66], [1139.5, -36], [1116, -17], [1092, -5.5],
    // Edge of the infield dirt, an arc about the mound.
    ...Array.from({ length: 13 }, (_, i): PlanPoint => { const a = 0.12 - i * 0.27; return [1062 + Math.cos(a) * 29, -12 + Math.sin(a) * 29]; }), [1028, -34]], 0.09, 10);
  // Infield square: 27.4 m bases, seen from home plate towards the mound.
  const aim = Math.atan2(-18, 6), base = (turn: number, r: number): PlanPoint => [home[0] + Math.cos(aim + turn) * r, home[1] + Math.sin(aim + turn) * r];
  const q = Math.PI / 4, first = base(q, 27.4), second = base(0, 38.8), third = base(-q, 27.4);
  lay(b, p.lawn, [base(0, 5), base(q * 0.88, 24), base(0, 34.4), base(-q * 0.88, 24)], 0.1, 10);
  for (const s of [q * 1.22, -q * 1.22]) lay(b, blue, [base(s, 8), base(s, 26), base(s * 1.3, 25), base(s * 1.75, 11)], 0.1, 10);
  lay(b, clay, circle(home[0], home[1], 4.4), 0.11, 10);
  lay(b, clay, circle(...base(0, 18.4) as [number, number], 2.8, 14), 0.14, 10);
  for (const at of [first, second, third, home, base(0, 18.4)]) lay(b, chalk, circle(at[0], at[1], 0.35, 4), 0.17, 10);
  for (const [s, r] of [[q, 92], [-q, 88]]) for (let i = 0; i < 12; i++) {
    const [a, c] = [base(s, 2 + r * i / 12), base(s, 2 + r * (i + 1) / 12)], ya = b.ground(a[0], a[1]) + 0.13, yc = b.ground(c[0], c[1]) + 0.13;
    b.bar(chalk, [a[0], ya, a[1]], [c[0], yc, c[1]], 0.1, 0.03);
  }
  const fence = (from: PlanPoint, to: PlanPoint, h: number, screen: boolean) => {
    const e = b.run(from, to), n = Math.max(1, Math.round(e.length / 6));
    for (let i = 0; i < n; i++) {
      const u0 = e.length * i / n, u1 = e.length * (i + 1) / n, g = b.ground(...b.at(e, (u0 + u1) / 2) as [number, number]);
      b.on(p.rail, e, u0 - 0.05, u0 + 0.05, g - 0.6, g + h + 0.1, 0, 0.1);
      if (screen) b.on(blue, e, u0, u1, g - 0.3, g + h, 0.02, 0.06);
      else for (const y of [0.1, h / 2, h]) b.on(p.rail, e, u0, u1, g + y, g + y + 0.05, 0.02, 0.05);
      b.on(b.p.yellow, e, u0, u1, g + h, g + h + 0.12, 0, 0.12);
      b.block(e, g - 0.5, g + h, u0, u1);
    }
    return e;
  };
  for (let i = 0; i < 5; i++) {
    const e = fence(field[i], field[i + 1], 2.6, true);
    const mid = e.length / 2, [x, z] = b.at(e, mid), y = b.ground(x, z) + 1.4, back = b.run(field[i + 1], field[i]);
    if (i === 0 || i === 3) for (const side of [e, back]) if ((side.a[0] - 1060) * side.normal[0] + (side.a[1] + 40) * side.normal[1] < 0) b.sign('UC San Diego', side, mid, y, 1.3, '#f2c230', 0.12, '700 96px Georgia, serif');
  }
  fence(field[10], field[0], 1.3, false);
  fence(field[5], field[6], 1.3, false);
  for (const [a, c] of [[[1031, -12], [1037.5, 3]], [[1075, 13], [1090, 5.5]]] as [PlanPoint, PlanPoint][]) {
    const x = (a[0] + c[0]) / 2, z = (a[1] + c[1]) / 2, len = Math.hypot(c[0] - a[0], c[1] - a[1]), yaw = -Math.atan2(c[1] - a[1], c[0] - a[0]), f = new Frame(b, x, z, yaw), g = b.ground(x, z), s = Math.sign(f.local(...home as [number, number])[1]);
    const v = (n0: number, n1: number): [number, number] => s > 0 ? [n0, n1] : [-n1, -n0];
    f.box(p.concretePale, -len / 2, len / 2, ...v(-2, 1.6), g + 2.5, g + 2.75);
    f.box(p.block, -len / 2, len / 2, ...v(-2, -1.7), g - 0.6, g + 2.5, true);
    for (const u of [-len / 2, len / 2 - 0.3]) f.box(p.block, u, u + 0.3, ...v(-2, 1.4), g - 0.6, g + 2.5, true);
    f.box(blue, -len / 2, len / 2, ...v(1.45, 1.55), g + 0.1, g + 1);
    f.box(blue, -len / 2 + 0.6, len / 2 - 0.6, ...v(-1.4, -0.9), g + 0.42, g + 0.5);
  }
  // Backstop netting posts and light masts.
  for (const [x, z] of [[1042, 9], [1048, 16.6], [1056.5, 20], [1066, 17.6]] as const) post(b, p.charcoal, x, z, 9, 0.1);
  for (const [x, z] of [[1012, -42], [1026, 4], [1088, 15], [1148, -40], [1124, -96], [1052, -109]] as const) {
    const y = post(b, p.aluminium, x, z, 27, 0.22), yaw = Math.atan2(1068 - x, -45 - z);
    for (const row of [0, 0.75, 1.5]) for (const o of [-1.8, -0.9, 0, 0.9, 1.8]) b.box(p.steel, x + Math.cos(yaw) * o + Math.sin(yaw) * 0.3, z - Math.sin(yaw) * o + Math.cos(yaw) * 0.3, y - row - 0.5, y - row, 0.6, 0.35, yaw);
  }
}

/** Hillel: white and stone pavilions under thin, dark, wing-like roofs. */
const hillel = builder((b, ring) => {
  const p = b.p, stone = b.m.masonry(0xcdbfa8), white = b.m.masonry(0xf5f2ea), roof = b.m.plain(0x3b3530, 0.7), soffit = b.m.plain(0x8f6746, 0.75), low = 15.4, foot = b.body(white, ring, low);
  b.prism(roof, roof, offsetRing(ring, 1.4), low + 0.12, low + 0.4);
  b.prism(soffit, soffit, offsetRing(ring, 1.3), low, low + 0.12);
  for (const e of b.edges(ring)) {
    const g = b.ground(...b.at(e, e.length / 2, 1) as [number, number]);
    b.clad(stone, e, foot, g + 1.1, 0, e.length, 0.14);
    if (e.length < 6) continue;
    const n = Math.round(e.length / 9);
    for (let i = 0; i < n; i++) {
      const u0 = e.length * i / n + 0.9, u1 = e.length * (i + 1) / n - 0.9, tall = i % 2 === 0;
      b.on(p.glassDark, e, u0, u1, tall ? g + 0.2 : g + 2.4, low - 0.3, 0, 0.16);
      b.uprights(p.charcoal, e, tall ? g + 0.2 : g + 2.4, low - 0.3, 1.5, 0.08, 0.2, 0, u0, u1);
    }
  }
  // Upper wing with a rising gull roof.
  const f = new Frame(b, -338, 1255.5, -0.02), high = (x: number, z: number) => { const u = f.local(x, z)[0]; return 20.6 + (u > -4 ? 0.9 - 0.12 * Math.abs(u - 4) : -0.02 * Math.abs(u + 4)) ; };
  f.box(white, -18, 12, -6, 6, low, 19.6, true);
  for (const [k, e] of f.walls(-18, 12, -6, 6).entries()) {
    b.wall(k % 2 ? white : p.glassDark, e, () => 19.5, (u) => high(...b.at(e, u) as [number, number]) - 0.15, -0.1, 0.12, 10);
    b.on(p.glassDark, e, k % 2 ? 2 : 17, e.length - (k % 2 ? 2 : 3), low + 0.8, 19.6, 0, 0.08);
    b.uprights(p.charcoal, e, low + 0.8, 20.4, 1.6, 0.08, 0.14, 0, k % 2 ? 2 : 17, e.length - (k % 2 ? 2 : 3));
  }
  for (const [u0, u1] of [[-20, -4], [-4, 4], [4, 14.4]]) { b.sheet(roof, f.ring(u0, u1, -8, 8), 0.22, high); b.sheet(soffit, f.ring(u0, u1, -7.9, 7.9), 0.08, (x, z) => high(x, z) - 0.22); }
  const front = b.face(ring, -334, 1246);
  b.sign('Hillel of San Diego', front, front.length / 2, low - 1.4, 0.55, '#33302c', 0.3);
});

const coast = coastBlock();
export const campusBuildings: Record<string, FacadeBuilder> = {
  osm_eelgrass_379782063: eelgrass, osm_rockweed_379782064: rockweed,
  osm_coralina_379782062: blockStore(-47, 0x3f6f9f), osm_kelp_31843033: blockStore(-49.7, 0x8c8575), osm_limu_31818092: blockStore(-50.2, 0x3f6f9f),
  osm_bldg_39337285: coast, osm_bldg_39337286: coast, osm_bldg_39337288: coast, osm_bldg_39337289: coast, osm_bldg_39337291: coast,
  osm_fire_station_52_1316224302: fireStation, osm_bldg_1353960172: grandstand, osm_bldg_1353960174: clubhouse, osm_bldg_1524220247: hillel,
};
