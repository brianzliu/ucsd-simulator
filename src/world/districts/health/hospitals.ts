import type { FacadeBuilder, FacadeEdge } from '../facadeKit';
import { Build, offsetRing, rect, type Openings, type Ring } from './kit';

/** Beige precast wall with paired square windows and shallow reveals between panels. */
function precast(b: Build, ring: Ring, foot: number, top: number, floors: readonly number[], options: Partial<Openings> = {}) {
  const p = b.p;
  for (const e of b.edges(ring)) {
    const rows = floors.map((y): [number, number] => [y + 1.1, y + 2.7]).filter(([lo, hi]) => hi < top - 0.7 && lo > foot);
    b.openings(p.precast, e, foot, top + 0.5, { rows: e.length > 7 ? rows : [], bay: 4.6, pier: 2.2, end: 2.4, frame: p.copperDark, lites: 2, ...options });
    for (const y of floors) if (y > foot + 1 && y < top) b.on(p.tan, e, 0, e.length, y - 0.1, y + 0.1, 0.27, 0.05);
  }
}

/** Thornton Hospital: low precast wings, a glazed green spine and the octagonal main entrance. */
export const thornton: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p;
  const north: Ring = [[1057.2, 315.4], [1110.2, 278.4], [1141, 322.6], [1090, 359.6], [1086.7, 357]];
  const south: Ring = [[1086.7, 357], [1141, 319.6], [1157.2, 345.2], [1180.4, 380.4], [1173.7, 385.8], [1169.7, 384.8], [1141, 379], [1138, 392], [1134.6, 411.3], [1127.5, 416], [1105.5, 383.4], [1100.4, 386.5], [1081.7, 360.1]];
  const court: Ring = [[1112, 364.4], [1134, 349.4], [1141, 356.4], [1137, 372]];
  const wedge: Ring = [[1141, 379], [1169.7, 384.8], [1135.7, 407.7], [1137.4, 394]];
  precast(b, north, b.body(p.glassDark, north, 4.1, { roof: p.roofBrown }), 4.1, [-7.4, -2.6]);
  const foot = b.body(p.glassDark, south, 9.8, { roof: p.roofBrown, holes: [court] });
  precast(b, south, foot, 9.8, [-12.2, -7.4, -2.6, 2.2, 6]);
  for (const e of b.court(court)) b.openings(p.precast, e, foot, 10.3, { rows: [[-1.5, 0.1], [3.3, 4.9]], bay: 4.4, pier: 2, end: 1.4, frame: p.copperDark, lites: 2 });
  precast(b, wedge, b.body(p.glassDark, wedge, -2, { roof: p.roofBrown }), -2, [-12.2, -7.4]);

  // Glazed gable running the length of the pavilion.
  const [ax, az, bx, bz] = [1090, 368, 1146, 330], len = Math.hypot(bx - ax, bz - az), [ux, uz] = [(bx - ax) / len, (bz - az) / len];
  for (const side of [1, -1]) {
    const [nx, nz] = [-uz * 3.6 * side, ux * 3.6 * side];
    b.sheet(p.glassGreen, [[ax, az], [bx, bz], [bx + nx, bz + nz], [ax + nx, az + nz]], 0.1, (x, z) => 12.5 - Math.abs((x - ax) * -uz + (z - az) * ux) * 0.55);
    for (let u = 0; u <= len; u += 2.6) b.bar(p.copper, [ax + ux * u, 12.6, az + uz * u], [ax + ux * u + nx, 10.6, az + uz * u + nz], 0.14);
  }
  b.bar(p.copper, [ax, 12.6, az], [bx, 12.6, bz], 0.4);
  for (const [x, z, h] of [[1143, 323, 12], [1149, 341, 12], [1094, 372, 12.6]] as const) b.prism(p.roof, p.precast, rect(x, z, 7, 7, 0.61), 4, h);
  b.box(p.unit, 1096, 316, 4.1, 6.6, 9, 7, 0.61);
  b.box(p.unit, 1118, 330, 4.1, 6, 12, 4, 0.61);

  // Octagonal entrance: glass drum over a wide green skirt roof on white columns.
  const octagon = (r: number): Ring => Array.from({ length: 8 }, (_, i) => {
    const a = (i + 0.5) * Math.PI / 4 - 0.61;
    return [1156.8 + Math.cos(a) * r, 328 + Math.sin(a) * r] as const;
  });
  const g = b.ground(1163, 314), drum = octagon(5.9), eave = octagon(14.6);
  b.prism(p.copper, p.glassGreen, drum, -3, 9.8);
  for (const e of b.edges(drum)) { b.uprights(p.copperDark, e, 2, 9.8, e.length / 4, 0.12, 0.14); b.courses(p.copperDark, e, 3, 9.8, 1.7, 0.12, 0.14); b.on(p.copper, e, -0.1, e.length + 0.1, 9.6, 10.1, 0, 0.35); }
  b.skirt(p.copper, octagon(6.4), octagon(0.3), 10.1, 12.3);
  b.skirt(p.glassGreen, octagon(7.6), octagon(5.8), 2, 3.4);
  b.skirt(p.copper, eave, octagon(7.4), -2.7, 2.1);
  const inner = octagon(7.4);
  eave.forEach((v, i) => {
    const w = eave[(i + 1) % 8], c = inner[i], d = inner[(i + 1) % 8];
    for (let k = 0; k <= 9; k++) { const t = k / 9; b.bar(p.copper, [v[0] + (w[0] - v[0]) * t, -2.64, v[1] + (w[1] - v[1]) * t], [c[0] + (d[0] - c[0]) * t, 2.16, c[1] + (d[1] - c[1]) * t], 0.07, 0.12); }
  });
  for (const e of b.edges(eave)) b.on(p.copperDark, e, -0.1, e.length + 0.1, -3.05, -2.65, -0.15, 0.2);
  const ring = octagon(13.8), hall = octagon(9.2);
  for (const [x, z] of ring) if (b.ground(x, z) > -9.5) { b.box(p.white, x, z, g - 0.8, -3, 0.75, 0.75, 0.61); b.collide(x, z, g, -3, 0.8, 0.8, 0.61); }
  b.prism(p.white, p.glassDark, hall, g - 1.5, -2.9);
  b.blockRing(hall, g - 1, -2.9);
  for (const e of b.edges(hall)) b.uprights(p.charcoal, e, g, -3, 1.6, 0.1, 0.14);
  const front = b.face(hall, 1165, 317), [mx, mz] = b.at(front, front.length / 2, 1);
  b.doors(front, front.length / 2, b.ground(mx, mz), 4.4, 2.6, 0.12);
  b.sign('MAIN ENTRANCE', front, front.length / 2, g + 3.3, 0.5, '#f4f4f0', 0.3, '600 92px Arial, sans-serif');
  b.box(p.copper, 1176, 332, 0.6, 1.2, 14, 5.4, 0.05);
  return b.done();
};

/** Louvred curtain wall used on the Sulpizio lobby front. */
function louvred(b: Build, e: FacadeEdge, y0: number, y1: number) {
  const p = b.p;
  b.on(p.frame, e, 0, e.length, y0 - 0.4, y0, 0, 1.3);
  b.on(p.aluminium, e, -0.2, e.length + 0.2, y1, y1 + 0.9, 0, 1.5);
  for (let y = y0 + 0.2; y < y1; y += 0.42) b.on(p.slate, e, 0, e.length, y, y + 0.16, 0.75, 0.42);
  b.uprights(p.charcoal, e, y0, y1, 1.5, 0.08, 0.18);
  b.uprights(p.charcoal, e, y0, y1, 4.6, 0.12, 0.5, 0.3);
}

/** Sulpizio Cardiovascular Center: pale panels, a dark louvre screen and a taller stair block. */
export const sulpizio: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p;
  const tower: Ring = [[1046.4, 272], [1107.6, 228.4], [1121.6, 248.6], [1090, 273.6], [1078.5, 281.6], [1062, 293.6]];
  const block: Ring = [[1078.5, 281.6], [1090, 273.6], [1098.4, 286.4], [1087.4, 294.2]];
  const wing: Ring = [[1038, 288.5], [1050, 277], [1062, 293.6], [1080, 284], [1087.4, 294.2], [1057.2, 315.4]];
  const low: Ring = [[1027.8, 277.4], [1046.1, 264.8], [1052, 276], [1037, 289]];
  const arcade: Ring = [[1048.1, 267.8], [1110.4, 224], [1113, 229], [1050, 272]];
  const floors = [-7.6, -2.8, 2, 6.8, 11.2];
  const foot = b.body(p.glassDark, tower, 15.2);
  const panels = (ring: Ring, base: number, top: number, bay = 3.2) => {
    for (const e of b.edges(ring)) b.openings(p.panel, e, base, top + 0.5, {
      rows: floors.map((y): [number, number] => [y + 1.1, y + 3]).filter(([, h]) => h < top - 0.4), bay, pier: 0.9, end: 1.4, frame: p.frame, lites: 2,
    });
  };
  const front = b.face(tower, 1105.8, 261);
  for (const e of b.edges(tower)) if (Math.abs(e.a[0] - front.a[0]) > 0.1) b.openings(p.panel, e, foot, 15.7, { rows: floors.map((y) => [y + 1.1, y + 3] as const), bay: 3.2, pier: 0.9, end: 1.4, frame: p.frame, lites: 2 });
  louvred(b, front, -2, 14.2);
  b.on(p.glassDark, front, 0, front.length, foot, -2.4, 0, 0.1);
  b.uprights(p.charcoal, front, foot, -2.4, 1.5, 0.08, 0.14);
  for (let i = 0; i <= 6; i++) { const [x, z] = b.at(front, 1 + (front.length - 2) * i / 6, 0.8), g = b.ground(x, z); b.cylinder(p.rib, x, z, g - 0.6, -2.4, 0.42); b.collide(x, z, g, -2.4, 0.8, 0.8); }
  b.sign('UC San Diego Sulpizio Family Cardiovascular Center', front, front.length * 0.5, 15.5, 0.85, '#4c5256', 1.4, '600 88px Arial, sans-serif');
  const [dx, dz] = b.at(front, front.length * 0.4, 1.5);
  b.doors(front, front.length * 0.4, b.ground(dx, dz), 4.4, 2.6, 0.12);

  const bf = b.body(p.glass, block, 22.2);
  for (const e of b.edges(block)) {
    b.clad(p.panel, e, bf, 22.7, 0, 2.2, 0.35);
    b.clad(p.panel, e, bf, 22.7, e.length - 2.2, e.length, 0.35);
    b.clad(p.panel, e, 21.4, 22.7, 0, e.length, 0.35);
    b.uprights(p.frame, e, bf, 21.4, 1.4, 0.08, 0.2, 0, 2.2, e.length - 2.2);
    b.courses(p.frame, e, -3, 21.4, 2.4, 0.12, 0.16, 0, 2.2, e.length - 2.2);
  }
  // Slotted stair tower at the north-east corner.
  const stair = rect(1118.6, 243.6, 5.4, 8.6, 0.61);
  b.prism(p.roof, p.panel, stair, foot, 19);
  for (const e of b.edges(stair)) for (let y = -4; y < 17; y += 4.2) b.on(p.charcoal, e, e.length / 2 - 0.9, e.length / 2 + 0.9, y, y + 0.45, 0, 0.05);
  panels(wing, b.body(p.glassDark, wing, 4), 4);
  b.body(p.precast, low, -2.9);
  b.prism(p.roof, p.panel, arcade, -3.6, -2.8);
  for (const u of [6, 18, 30, 42, 54, 66]) { const e = b.face(arcade, 1079, 246), [x, z] = b.at(e, u, -0.6); b.box(p.concretePale, x, z, b.ground(x, z) - 0.8, -3.6, 0.7, 0.7, 0.61); }
  b.plant(p.rib, rect(1069, 273, 24, 15, 0.61), 15.2, 3.4);
  b.plant(p.rib, rect(1102, 249, 24, 13, 0.61), 15.2, 3.4);

  // Footbridge over the drive to the research institute.
  const [from, to] = [[1048.6, 226], [1073, 251.4]] as const;
  b.bar(p.steel, [from[0], -2.6, from[1]], [to[0], -2.6, to[1]], 3.2, 0.5);
  b.bar(p.steel, [from[0], 0.6, from[1]], [to[0], 0.6, to[1]], 3.4, 0.24);
  const [sx, sz] = [(to[1] - from[1]) / 35.2 * 1.5, -(to[0] - from[0]) / 35.2 * 1.5];
  for (const side of [1, -1]) {
    b.bar(p.balustrade, [from[0] + sx * side, -1.75, from[1] + sz * side], [to[0] + sx * side, -1.75, to[1] + sz * side], 0.05, 1.2);
    for (let i = 0; i <= 8; i++) { const t = i / 8, x = from[0] + (to[0] - from[0]) * t + sx * side, z = from[1] + (to[1] - from[1]) * t + sz * side; b.box(p.steel, x, z, -2.4, 0.5, 0.12, 0.12); }
  }
  return b.done();
};

/** The curved canopy in front of the cardiovascular lobby. */
export const sulpizioCanopy: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p;
  const ring: Ring = [[1090.3, 275.6], [1093.6, 280.2], [1101.3, 275], [1103.3, 270.9], [1105.8, 267.7], [1111.5, 262.4], [1118.5, 258.6], [1123.7, 256.7], [1127.2, 256.7], [1127, 252.4], [1123.9, 252.2], [1118.7, 252.9]];
  b.prism(p.roof, p.steel, ring, -3.3, -2.7);
  b.prism(p.frame, p.frame, offsetRing(ring, -0.3), -3.42, -3.3);
  for (const [x, z] of [[1094.4, 278.4], [1101.4, 273], [1108.6, 263.8], [1118.2, 257.4], [1125.8, 254.6]] as const) {
    const g = b.ground(x, z);
    b.cylinder(p.rib, x, z, g - 0.6, -3.4, 0.16);
    b.collide(x, z, g, -3.4, 0.4, 0.4);
  }
  return b.done();
};

/** Perlman Medical Offices: two precast storeys with ribbon windows and a white roof. */
export const perlman: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p;
  const ring: Ring = [[1208.8, 359], [1195.7, 356.7], [1181.9, 336.8], [1182.2, 334.5], [1184, 324], [1211.7, 304.4], [1236.5, 339.6], [1222.3, 349.6]];
  const foot = b.body(p.glassDark, ring, 1.6, { roof: p.roofWhite });
  precast(b, ring, foot, 1.6, [-12, -7.6, -2.9], { bay: 4.4, pier: 1.2, end: 1.6 });
  b.plant(p.precast, rect(1200, 331, 9, 10, 0.61), 1.6, 3.6);
  b.plant(p.precast, rect(1213, 330, 11, 8, 0.61), 1.6, 3.6);
  const door = b.face(ring, 1197.8, 314.2), [x, z] = b.at(door, door.length / 2, 1.2), g = b.ground(x, z);
  b.doors(door, door.length / 2, g, 3.6, 2.5, 0.32);
  b.on(p.copper, door, door.length / 2 - 3.4, door.length / 2 + 3.4, g + 2.9, g + 3.2, 0.3, 2.4);
  return b.done();
};
