import type { FacadeBuilder } from '../facadeKit';
import { box, Build, offsetRing, roundRing, type Ring } from './kit';

/** Lower ribbon outline: a long south front, a nose to the south-west and a waist on the entrance side. */
const LOWER: Ring = [[998, 396.4], [1000.4, 407.4], [1018, 411], [1029, 417.6], [1060, 423], [1081, 427.6], [1088, 419], [1077.6, 401], [1073.6, 392], [1077.2, 384], [1070.6, 367], [1058.6, 350.5], [1052, 346.4], [1042.4, 347], [1037.6, 356], [1031, 373.6], [1006, 389.6]];
/** Upper storeys: the south-east wing stops and the plan pulls back over it. */
const TERRACE: Ring = [[998.6, 397], [1000.6, 407], [1010, 409.6], [1032, 411.6], [1046, 417.4], [1059, 417], [1070, 408], [1078.6, 401], [1073.6, 392], [1077.2, 384], [1070.6, 367], [1058.6, 350.5], [1052, 346.4], [1042.4, 347], [1037.6, 356], [1031, 373.6], [1006, 389.6]];
const CROWN: Ring = [[998.6, 397], [1000.6, 407], [1010, 409.6], [1032, 411.6], [1046, 416.4], [1058, 414.6], [1067, 404], [1070.4, 392], [1077, 384], [1070.6, 367], [1062, 356], [1038.6, 360], [1031, 373.6], [1006, 389.6]];
const RADII = [5, 7, 14, 14, 20, 6, 6, 10, 10, 9, 14, 6, 6, 6, 12, 16, 12];

/** Jacobs Medical Center: ten storeys of fritted glass ribbons over a finned podium. */
export const jacobs: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p;
  const lower = roundRing(LOWER, RADII, 5), terrace = roundRing(TERRACE, RADII, 5), crown = roundRing(CROWN, 8, 5);

  /** One storey: clear glass behind a fritted band, with an eyebrow shelf at each edge. */
  const storey = (ring: Ring, y0: number, y1: number, shift: number) => {
    const height = y1 - y0, band = offsetRing(ring, 0.28 + shift);
    b.prism(p.roofWhite, p.glassDark, ring, y0, y1);
    b.prism(p.frit, p.frit, band, y0, y0 + height * 0.34);
    b.prism(p.frit, p.fritDark, band, y0 + height * 0.34, y0 + height * 0.5);
    b.prism(p.aluminium, p.aluminium, offsetRing(ring, 0.85 + shift), y0 + height * 0.5, y0 + height * 0.5 + 0.1);
    b.prism(p.frit, p.frit, band, y1 - height * 0.16, y1);
    b.prism(p.aluminium, p.aluminium, offsetRing(ring, 0.6 + shift), y1 - 0.06, y1 + 0.08);
    for (const e of b.edges(band)) if (e.length > 1) b.uprights(p.aluminium, e, y0, y1, 1.5, 0.05, 0.06, -0.02);
  };

  const foot = b.foot(LOWER), first = -4.3;
  const base = offsetRing(lower, -1.6);
  b.prism(p.charcoal, p.glassDark, base, foot, first);
  for (const e of b.edges(base)) if (e.length > 1.2) b.uprights(p.charcoal, e, foot, first, 1.5, 0.1, 0.2);
  b.blockRing(lower, foot, 25);
  [[first, 0.5], [0.5, 5.2], [5.2, 10.1], [10.1, 15.1], [15.1, 20], [20, 25]].forEach(([a, c], i) => storey(lower, a, c, [0.2, 0.5, 0, 0.35, 0.1, 0.3][i]));
  // Recessed terrace storey that splits the tower.
  b.prism(p.roof, p.glassDark, offsetRing(terrace, -1.9), 25, 29.6);
  for (const e of b.edges(offsetRing(terrace, -1.9))) if (e.length > 1.2) b.uprights(p.charcoal, e, 25, 29.6, 1.5, 0.08, 0.12);
  [[29.6, 34], [34, 38.5], [38.5, 43.2]].forEach(([a, c], i) => storey(terrace, a, c, [0.3, 0, 0.25][i]));
  storey(crown, 43.2, 47.4, 0.05);
  // Tall fritted parapet around the plant and helipad.
  const parapet = offsetRing(crown, 0.45);
  b.prism(p.roof, p.fritDeep, parapet, 47.4, 51.6);
  for (const e of b.edges(parapet)) {
    b.on(p.frit, e, -0.05, e.length + 0.05, 51.4, 52.6, -0.3, 0.3);
    b.on(p.aluminium, e, -0.05, e.length + 0.05, 52.6, 52.7, -0.35, 0.5);
    if (e.length > 1) b.uprights(p.aluminium, e, 47.4, 52.6, 1.5, 0.05, 0.05);
  }
  b.cylinder(p.steel, 1033, 387, 51.6, 52.9, 9.3, 9.3, 24);
  b.cylinder(p.helipad, 1033, 387, 52.9, 53, 9, 9, 24);
  b.cylinder(p.white, 1033, 387, 53, 53.02, 5.6, 5.6, 24);
  b.cylinder(p.helipad, 1033, 387, 53.02, 53.04, 5.1, 5.1, 24);
  for (const turn of [0, Math.PI / 2]) b.box(p.white, 1033, 387, 53.04, 53.06, 9, 2.6, turn - 0.6);
  for (const [dx, w, d] of [[-0.8, 0.35, 2], [0.8, 0.35, 2], [0, 1.4, 0.35]] as const) b.box(p.helipad, 1033 + dx * Math.cos(0.6), 387 + dx * Math.sin(0.6), 53.06, 53.08, w, d, -0.6);
  for (const [x, z, w, d, h] of [[1057, 384, 14, 16, 4.6], [1062, 372, 9, 9, 3], [1052, 397, 12, 8, 2.8], [1046, 372, 12, 7, 2.2]] as const) b.box(p.unit, x, z, 51.6, 51.6 + h, w, d, 0.6);
  // Planted roof terraces.
  for (const [x, z, y] of [[1064, 420, 25.1], [1076, 419, 25.1], [1070, 415, 25.1], [1050, 351, 43.3], [1072, 400, 43.3]] as const) {
    b.box(p.concretePale, x, z, y, y + 0.6, 7, 3, -0.15);
    for (let i = -2; i <= 2; i++) b.cylinder(p.hedge, x + i * 1.4, z + (i % 2) * 0.5, y + 0.5, y + 1.7 + (i & 1) * 0.5, 0.9, 0.4, 7);
  }

  podium(b);
  wordsAlong(b, parapet, 1007, 409.6, 50.4, 1.9);
  wordsAlong(b, parapet, 1073, 376, 50.4, 1.5);
  return b.done();
};

/** Roof lettering, one word at a time so it follows the curved parapet. */
function wordsAlong(b: Build, ring: Ring, x: number, z: number, y: number, height: number) {
  const edges = b.edges(ring);
  const first = edges.reduce((best, e, i) => Math.hypot(e.a[0] - x, e.a[1] - z) < Math.hypot(edges[best].a[0] - x, edges[best].a[1] - z) ? i : best, 0);
  let along = 0;
  for (const word of ['UC', 'SAN', 'DIEGO', 'JACOBS', 'MEDICAL', 'CENTER']) {
    const width = word.length * height * 0.53;
    let u = along + width / 2, i = first;
    while (u > edges[i % edges.length].length) u -= edges[i++ % edges.length].length;
    b.sign(word, edges[i % edges.length], u, y, height, '#ffffff', 0.4, '600 92px Arial, sans-serif');
    along += width + height * 0.45;
  }
}

/** Two-storey podium: fritted band over a finned, glazed ground floor, with sunken courts to the east. */
function podium(b: Build) {
  const p = b.p;
  const main: Ring = [[1007.1, 350], [1055, 316.8], [1062.4, 327], [1050, 336], [1056, 344], [1060, 353], [1040, 372], [1028.4, 374.3], [1026.7, 370.4], [1018.8, 366.4]];
  const foot = b.body(p.glassDark, main, 4.1, { roof: p.gravel });
  for (const e of b.edges(main)) {
    if (e.length < 3) { b.clad(p.frit, e, -3.6, 4.7, 0, e.length, 0.35); continue; }
    b.clad(p.frit, e, -3.6, 0.2, 0, e.length, 0.4);
    b.on(p.glassPale, e, 0, e.length, 0.2, 3.7, 0.02, 0.1);
    b.clad(p.frit, e, 3.7, 4.7, 0, e.length, 0.4);
    b.uprights(p.aluminium, e, -3.6, 4.7, 0.75, 0.06, 0.32, 0.38);
    b.uprights(p.charcoal, e, foot, -3.6, 1.5, 0.1, 0.16);
  }
  const west = b.face(main, 1013, 358);
  b.sign('JACOBS MEDICAL CENTER', west, west.length / 2, -1.7, 1.5, '#2d3338', 0.8, '700 92px Georgia, serif');
  const [dx, dz] = b.at(west, west.length / 2, 1.2);
  b.doors(west, west.length / 2, b.ground(dx, dz), 5.6, 2.8, 0.2);
  // Corridor and screen wall that tie the podium to the Thornton pavilion.
  for (const ring of [[[1056.4, 316.6], [1085.6, 357.4], [1081.7, 360.1], [1052.6, 319.4]], [[1080.6, 360.8], [1094, 378.6], [1079, 389], [1074, 380.6]]] as Ring[]) {
    const f = b.body(p.glassDark, ring, ring[0][0] > 1070 ? 8.6 : 4.2);
    for (const e of b.edges(ring)) if (e.length > 6) b.uprights(p.aluminium, e, f, ring[0][0] > 1070 ? 9 : 4.8, 0.9, 0.09, 0.4);
  }
  for (const x of [box(1062, 1072, 336, 337), box(1068, 1078, 346, 347)]) b.prism(p.concretePale, p.concretePale, x, -9, -4.6);
}
