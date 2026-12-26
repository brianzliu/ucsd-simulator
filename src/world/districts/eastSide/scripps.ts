import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { lay } from './place';
import { Build, footprint, offsetRing, rect, type Ring } from '../health/kit';

/* Scripps Memorial Hospital La Jolla, east of the UC San Diego hospitals across Interstate 5. */

const brickOf = (b: Build) => b.m.masonry(0xc58c78);

/** Scripps/Ximed: cream frames two storeys high over a recessed brick arcade. */
export const ximed: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p, ring = footprint(context), cream = b.m.masonry(0xe9d5ab), brick = brickOf(b), g = -10.2, sill = -4.6, top = 27.2, storey = 6.95;
  const inner = offsetRing(ring, -3.2), foot = b.foot(ring);
  b.prism(brick, brick, inner, foot, sill);
  b.blockRing(inner, foot, top);
  b.prism(p.gravel, p.glassNavy, offsetRing(ring, -0.6), sill, top - 0.6);
  b.prism(cream, cream, ring, sill - 0.6, sill);
  for (const e of b.edges(ring)) {
    const rows = [0, 1, 2, 3].map((i): [number, number] => [sill + 0.5 + i * storey, sill + i * storey + storey - 1.1]), short = e.length < 14, bay = short ? e.length : 7.6;
    b.openings(cream, e, sill, top, { rows, bay, pier: short ? 0.9 : 1.5, end: short ? 0.45 : 1.2, depth: 0.5 });
    b.clad(cream, e, top - 0.9, top + 0.5, 0, e.length, 1.1);
    for (const [low, high] of rows) {
      const mid = (low + high) / 2;
      b.on(brick, e, 0, e.length, mid - 0.6, mid + 0.4, -0.55, 0.3);
      b.uprights(brick, e, low, high, bay / 2, 0.7, 0.25, -0.55);
      b.uprights(p.charcoal, e, low, high, bay / 6, 0.06, 0.12, -0.55);
    }
    b.uprights(cream, e, foot, sill, short ? e.length : 7.6, 1.5, 1.1, -0.6);
  }
  for (const e of b.edges(inner)) if (e.length > 6) for (let u = 4; u < e.length - 3; u += 7.6) b.on(p.glassDark, e, u - 2.4, u + 2.4, g + 0.6, g + 3.6, 0, 0.08);
  const long = [...b.edges(ring)].sort((q, r) => r.length - q.length), south = long.find((e) => e.normal[1] > 0)!, east = b.face(ring, 1099, -208);
  b.sign('Scripps/Ximed', south, south.length - 12, top - 1.8, 1.3, '#7a4030', 0.75, '700 96px Georgia, serif');
  b.sign('9850', east, east.length / 2, top - 1.8, 1, '#7a4030', 0.75, '700 96px Georgia, serif');
  b.plant(cream, rect(1056, -194, 34, 9, 0.32), top - 0.6, 4);
  const inside = b.edges(inner).filter((e) => e.normal[1] > 0).sort((q, r) => r.length - q.length)[0], u = inside.length / 2, y = b.ground(...b.at(inside, u, 2) as [number, number]);
  b.doors(inside, u, y, 4, 2.7, 0.1);
  return b.done();
};

/** John R. Anderson V Medical Pavilion: white and blue ribbons between brick ends. */
export const anderson: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p, brick = brickOf(b), white = b.m.masonry(0xf1efe9), top = 22.2, ground = -7.4, ring = footprint(context);
  // The lidar shows the upper floors standing in from the long sides.
  const mass: Ring = [[1210, -339], [1232, -302.5], [1238, -304.5], [1276, -327], [1279, -336], [1265, -355], [1257, -363]];
  const foot = b.foot(ring);
  b.prism(p.roofWhite, white, offsetRing(ring, -0.3), foot, 4);
  b.blockRing(ring, foot, 4);
  for (const e of b.edges(offsetRing(ring, -0.3))) if (e.length > 4) { b.on(p.glassBlue, e, 0.5, e.length - 0.5, -1.2, 2.8, 0, 0.1); b.on(p.glassDark, e, 1, e.length - 1, -6.8, -3, 0, 0.06); b.uprights(p.frame, e, -1.2, 2.8, 1.8, 0.07, 0.14); b.clad(brick, e, -2.8, -1.4, 0, e.length, 0.12); }
  b.prism(p.roofWhite, p.glassBlue, mass, 3.6, top);
  for (const e of b.edges(mass)) {
    const narrow = e.length > 24 && e.length < 48 && Math.abs(e.normal[0]) > 0.8, skin = narrow ? brick : white;
    for (let i = 0; i < 5; i++) { const y = 4 + i * 3.9; b.clad(skin, e, y - 0.2, y + 1.45, 0, e.length, 0.35); b.on(p.frame, e, 0, e.length, y + 2.5, y + 2.56, 0.02, 0.1); }
    b.clad(white, e, top - 0.9, top + 1, 0, e.length, 0.6);
    b.uprights(p.frame, e, 4, top - 0.9, 1.7, 0.07, 0.12);
    if (e.length > 30) for (const u of [0.18, 0.5, 0.82]) b.on(brick, e, e.length * u - 1.5, e.length * u + 1.5, foot, top - 0.9, 0, 0.5);
  }
  // Brick end with the name, white stair tower and the entrance canopy.
  const e = b.run([1209, -340.6], [1231.4, -303]);
  b.on(brick, e, 0, e.length, foot, top + 2, -0.6, 1.4);
  b.block(e, foot, top);
  for (const y of [-2, 2, 6, 10, 14, 18]) b.on(white, e, 0, e.length, y, y + 0.12, 0.8, 0.03);
  b.sign('Scripps Clinic', e, e.length * 0.68, top - 1, 2, '#f4f1e8', 0.86, '600 96px Georgia, serif');
  b.mass(white, 1233, -303, foot, top + 5, 5.4, 6.4, 0.54);
  b.mass(white, 1259, -361.5, foot, top + 4, 7, 6, 0.54);
  const front = b.run([1238, -303], [1277, -326.6]);
  b.on(white, front, 8, 24, ground + 5, ground + 5.7, 0, 7);
  for (const u of [9.5, 22.5]) { const [x, z] = b.at(front, u, 5.8); b.mass(brick, x, z, ground - 1, ground + 5, 1.2, 1.2, front.yaw); }
  b.doors(front, 16, b.ground(...b.at(front, 16, 3) as [number, number]), 5, 2.8, 2.4);
  b.plant(white, rect(1244, -332, 34, 14, 0.56), top, 3);
  return b.done();
};

/** Brick storeys with white bands and paired windows. */
function ward(b: Build, ring: Ring, y0: number, top: number, floor = 4.1) {
  const p = b.p, brick = brickOf(b), white = b.m.masonry(0xefebe2);
  b.prism(p.roofWhite, p.glassDark, ring, y0, top);
  for (const e of b.edges(ring)) {
    const rows: Array<[number, number]> = [];
    for (let head = top - 1.5; head - 1.7 > y0 + 0.6; head -= floor) rows.unshift([head - 1.7, head]);
    b.openings(brick, e, y0, top, { rows, bay: 4.2, pier: 1.9, end: 1.4, depth: 0.28, frame: p.frame, lites: 2 });
    for (const [, head] of rows) b.clad(white, e, head, head + 0.35, 0, e.length, 0.34);
    b.clad(white, e, top, top + 0.9, 0, e.length, 0.45);
  }
}

/** The older hospital: a deep two-storey base with three bed towers on its south side. */
export const memorial: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p, ring = footprint(context), white = b.m.masonry(0xefebe2), brick = brickOf(b), foot = b.foot(ring), top = -2.5;
  b.prism(p.roofWhite, p.glassDark, ring, foot, top);
  b.blockRing(ring, foot, top);
  for (const e of b.edges(ring)) {
    b.openings(brick, e, foot, top, { rows: [[top - 3.4, top - 1.4]], bay: 5.4, pier: 1.6, end: 1.4, depth: 0.28, frame: p.frame, lites: 3 });
    b.clad(white, e, top, top + 0.8, 0, e.length, 0.4);
  }
  for (const [x, z, w, d] of [[1120, -438, 17, 42], [1176, -472, 10, 38], [1195, -472, 11, 42], [1110, -482, 19, 15]] as const) { b.box(white, x, z, top, 2, w, d, 0.33); b.box(p.roof, x, z, 2, 2.1, w - 0.8, d - 0.8, 0.33); }
  for (const [x, z, w, d, yaw] of [[1110, -406, 34, 28, 0.33], [1177, -418, 26, 30, 0.33], [1150, -418, 26, 8, 0.33]] as const) {
    ward(b, rect(x, z, w, d, yaw), top, 21);
    b.collide(x, z, top, 21, w, d, yaw);
  }
  b.mass(brick, 1135.6, -415, foot, 25, 13, 13, 0.33);
  b.plant(white, rect(1112, -406, 17, 7, 0.33), 21, 3);
  b.plant(white, rect(1175, -419, 15, 15, 0.33), 21, 4);
  const south = b.face(ring, 1147, -371), g = b.ground(...b.at(south, south.length / 2, 3) as [number, number]);
  b.on(white, south, 4, south.length - 4, g + 4, g + 4.6, 0, 6);
  for (const u of [6, south.length - 6]) { const [x, z] = b.at(south, u, 5); b.mass(brick, x, z, g - 1, g + 4, 0.9, 0.9, south.yaw); }
  b.doors(south, south.length / 2, g, 5, 2.8, 0.3);
  b.sign('Scripps Memorial Hospital La Jolla', south, south.length / 2, g + 5.3, 0.8, '#5f5a52', 0.5);
  return b.done();
};

const mixRing = (points: readonly PlanPoint[], n: number): PlanPoint[] => points.slice(0, -2).flatMap((_, i) => i % 2 ? [] : Array.from({ length: n }, (__, k): PlanPoint => {
  const t = k / n, u = 1 - t, [a, c, d] = [points[i], points[i + 1], points[i + 2]];
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * d[0], u * u * a[1] + 2 * u * t * c[1] + t * t * d[1]];
}));

/** Prebys Cardiovascular Institute, opened in 2015 and missing from the footprint data: a concave glass front with white floor lines. */
export function prebys(b: Build) {
  const p = b.p, white = b.m.masonry(0xf3f1ec), brick = brickOf(b), glass = p.glassNavy, base = -2, top = 33.6, ground = -7.2;
  const front = [...mixRing([[1296, -367], [1294.5, -381], [1293.5, -393], [1293.5, -410], [1309, -419.5]], 5), [1309, -419.5] as PlanPoint, [1326, -430.5] as PlanPoint];
  const ring: PlanPoint[] = [...front, [1312, -448], [1256, -431], [1272, -368.4]], foot = b.foot(ring);
  b.prism(p.roofWhite, glass, ring, base, top);
  b.prism(brick, brick, offsetRing(ring, -0.7), foot, base);
  b.blockRing(ring, foot, top);
  for (const e of b.edges(ring)) {
    const curved = e.normal[0] > 0.3 || (e.normal[1] > 0.5 && e.a[0] > 1290);
    b.clad(p.glassDark, e, ground + 1, base - 0.5, 0, e.length, 0.1, -0.7);
    b.clad(white, e, base - 0.4, base + 0.5, 0, e.length, 0.5);
    b.clad(white, e, top - 0.6, top + 1, 0, e.length, 1);
    for (let y = base + 4.4; y < top - 2; y += 4.4) { b.clad(p.charcoal, e, y - 1.1, y - 0.1, 0, e.length, 0.1); b.clad(white, e, y - 0.1, y + 0.3, 0, e.length, 0.4); if (curved) b.clad(p.charcoal, e, y + 1.1, y + 1.2, 0, e.length, 0.35); }
    b.uprights(p.frame, e, base + 0.5, top - 0.6, 1.8, 0.06, 0.12);
  }
  // Brick fins and stair towers that close both ends of the curve.
  for (const [x, z, w, d, yaw, h] of [[1291.4, -366.6, 1.4, 7, 0, 38.4], [1282, -368.4, 14, 6, -0.02, 34.6], [1323.6, -433, 1.4, 7, 0.92, 38.4], [1316.6, -441.4, 6, 14, 0.92 - Math.PI / 2, 34.6]] as const) {
    b.mass(brick, x, z, foot, h, w, d, yaw);
    for (let y = -4; y < h - 1; y += 4.4) b.box(white, x, z, y, y + 0.1, w + 0.06, d + 0.06, yaw);
  }
  b.mass(brick, 1250, -419, foot, 37, 13, 17, 0.3);
  b.plant(white, [[1262, -424], [1304, -436], [1287, -414], [1283, -378], [1277, -376]], top, 5.4);
  // Low north wing.
  const wing: PlanPoint[] = [[1236, -445], [1303, -466.5], [1311, -447], [1245, -428]], low = b.body(p.glassDark, wing, 4.4, { roof: p.roofWhite });
  for (const e of b.edges(wing)) b.openings(brick, e, low, 5.2, { rows: [[-5.6, -2.6], [-0.4, 2.8]], bay: 6, pier: 1.2, depth: 0.3, frame: p.frame, lites: 3 });
  const wide = b.run([1326, -430.5], [1309, -419.5]).normal[1] > 0 ? b.run([1326, -430.5], [1309, -419.5]) : b.run([1309, -419.5], [1326, -430.5]);
  b.sign('Prebys Cardiovascular Institute', wide, wide.length / 2, top - 2.6, 1.15, '#f6f4ee', 0.6, '600 96px Georgia, serif');
  lay(b, b.m.masonry(0x7d7f80), [[1303, -412], [1335, -432], [1362, -455], [1384, -420], [1388, -400], [1372, -372], [1345, -347], [1306, -338], [1299, -360]], 0.06, 10);
  const y = b.ground(1299, -402);
  b.box(white, 1303, -399, y + 4.4, y + 5, 16, 9, 0.4);
  for (const [x, z] of [[1308, -396], [1310.5, -401.5]]) b.mass(brick, x, z, y - 0.6, y + 4.4, 0.9, 0.9, 0.4);
}
