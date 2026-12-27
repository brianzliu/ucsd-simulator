import * as THREE from 'three';
import type { FacadeContext, FacadeResult, PlanPoint } from '../facadeKit';
import { box, Build, type Ring } from '../health/kit';
import { block, canopy, rail, tones } from './kit';

/** Stucco storeys with groups of windows that shift from floor to floor. */
function apartments(b: Build, ring: Ring, y0: number, top: number, lime: Ring, bays: Ring, hidden: Ring = []) {
  const p = b.p, floors = Math.round((top - y0 - 0.8) / 3.05), storey = (top - 0.8 - y0) / floors;
  const pick = (points: Ring) => new Set(points.map(([x, z]) => b.face(ring, x, z).index));
  const [green, glazed, skip] = [pick(lime), pick(bays), pick(hidden)];
  b.body(p.glassDark, ring, top - 0.5, { foot: y0 - 0.4, roof: p.roofWhite });
  for (const e of b.edges(ring)) {
    if (skip.has(e.index)) continue;
    const wall = green.has(e.index) ? tones(b).limeWall : tones(b).white;
    b.clad(wall, e, top - 0.8, top, 0, e.length, 0.24);
    if (glazed.has(e.index)) {
      for (let f = 0; f <= floors; f++) b.clad(tones(b).white, e, y0 + f * storey - 0.4, y0 + f * storey + 0.15, 0, e.length, 0.24);
      b.uprights(p.white, e, y0, top - 0.8, 1.4, 0.09, 0.18);
    } else for (let f = 0; f < floors; f++) {
      const y = y0 + f * storey, inset = Math.min(e.length * 0.2, 1.2 + (f % 2) * 1.1), sill = y + (f % 3 === 1 ? 0.15 : 0.85);
      if (e.length < 5 || green.has(e.index)) { b.clad(wall, e, y - (f ? 0 : 0.4), y + storey, 0, e.length, 0.24); continue; }
      b.openings(wall, e, y - (f ? 0 : 0.4), y + storey, { rows: [[sill, y + 2.6]], bay: 4.3, pier: 1.7, end: inset, lites: 2, frame: p.white, depth: 0.24 });
      b.clad(p.rail, e, y + storey - 0.02, y + storey + 0.01, 0, e.length, 0.25);
      if (f % 2 === 0) b.on(p.white, e, inset, e.length - inset, (sill + y + 2.6) / 2 - 0.03, (sill + y + 2.6) / 2 + 0.03, 0.02, 0.1);
    }
  }
}

/** Rita Atkinson Residences: two L-shaped stucco wings with lime end walls and glazed prows. */
export function ritaAtkinson(context: FacadeContext): FacadeResult {
  const b = new Build(context), p = b.p, t = tones(b);
  const westTall: Ring = [[214.4, 941], [221, 938.4], [221, 927.2], [230.6, 927.2], [230.6, 984], [232.6, 984], [232.6, 999], [182, 999], [182, 983.2], [214.6, 983.2], [214.6, 989.4], [220.6, 989.4], [220.6, 979.4], [214.4, 979.4]];
  const base = b.ground(200, 1001), mall = b.ground(222, 912);
  apartments(b, westTall, -7.4, 12.5, [[225.8, 927.2], [217.7, 939.7], [182, 991]], [[221, 932.8]]);
  // The hillside storeys under the west wing sit back behind columns.
  b.body(p.glass, [[215.6, 942], [229.6, 942], [229.6, 985], [231.6, 985], [231.6, 998], [183, 998], [183, 984.2], [215.6, 984.2]], -7.6);
  for (const e of b.edges([[215.6, 942], [229.6, 942], [229.6, 985], [231.6, 985], [231.6, 998], [183, 998], [183, 984.2], [215.6, 984.2]])) {
    b.openings(p.concrete, e, base - 1, -7.7, { rows: [[Math.max(b.ground(...e.a), b.ground(...e.b)) + 0.3, -8.4]], bay: 5, pier: 1.2, lites: 3, frame: p.white, depth: 0.2 });
  }
  const eastTall: Ring = [[252.9, 904.6], [269, 904.2], [269.2, 949.4], [271.2, 949.4], [271.2, 965], [232.4, 965], [232.4, 948.8], [252.6, 948.8], [252.6, 954.8], [260, 954.8], [260, 946.4], [252.9, 946.4]];
  apartments(b, eastTall, -8.6, 6.9, [[261, 904.4], [232.4, 957]], [[256.3, 954.8]]);
  b.body(p.concretePale, [[253.8, 906], [268, 906], [268, 950], [270.2, 950], [270.2, 964], [233.4, 964], [233.4, 950], [253.8, 950]], -8.8);
  // Roof planes tip up to a point over the north prows.
  b.sheet(p.roofWhite, [[220.4, 926.4], [231.2, 926.4], [231.2, 938], [220.4, 938]], 0.35, (x, z) => 12.6 + (z < 930 ? (x > 226 ? 3 : 0.6) : 0));
  b.sheet(p.roofWhite, [[252.4, 903.6], [269.6, 903.6], [269.6, 915], [252.4, 915]], 0.35, (x, z) => 7 + (z < 910 ? (x > 262 ? 2.8 : 0.4) : 0));
  for (const [line, high, low] of [[b.run([231, 926.8], [220.6, 926.8]), 15.3, 12.9], [b.run([269.4, 904], [252.6, 904]), 9.5, 7.1]] as const) {
    b.wall(t.limeWall, line, () => low - 0.7, (u) => high + (low - high) * u / line.length, 0, 0.25, 1);
    // Glazed strip up the tall edge of the lime wall.
    const y0 = low - 18.6;
    b.on(p.glassBlue, line, 0.5, 3.4, y0, high - 0.9, 0.24, 0.06);
    b.uprights(p.white, line, y0, high - 0.9, 1, 0.1, 0.12, 0.26, 0.4, 3.5);
    b.courses(p.white, line, y0, high - 0.6, 3, 0.4, 0.14, 0.26, 0.3, 3.6);
  }
  b.plant(p.panel, box(222, 229, 946, 956), 12, 1.4);
  b.box(p.panel, 228.6, 982.4, 12, 14.9, 4.6, 5, 0);
  // Podium on the academic mall: glazed lounge under a planted roof, with the lettered wall.
  const podium: Ring = [[213.8, 916.4], [230.8, 916.4], [230.8, 942], [213.8, 942]];
  block(b, p.concretePale, podium, -4.4, { rows: [[-9.6, -5.6]], near: [[230.8, 930], [213.8, 930]], bay: 3.4, pier: 0.7, lites: 2, end: 2.4, roof: t.lawnRoof });
  const front = b.face(podium, 222, 916.4);
  b.sign('RITA ATKINSON', front, 9.4, -5.3, 0.8, '#6e6c68', 0.3, '600 90px Arial, sans-serif');
  b.sign('RESIDENCES', front, 9.4, -6.2, 0.8, '#6e6c68', 0.3, '600 90px Arial, sans-serif');
  b.doors(front, 3, mall, 2.6, 2.6, 0.26);
  for (const e of [b.run([213.8, 942], [213.8, 916.4]), b.run([230.8, 916.4], [230.8, 942])]) rail(b, p.rail, e, -4.4, -0.2, 0, e.length);
  rail(b, p.rail, front, -4.4, -0.2, 0, front.length);
  // Lime and glass entry pavilion in the courtyard.
  const lobby: Ring = [[230.6, 960], [234.2, 960], [234.2, 968], [230.6, 968]];
  block(b, t.limeWall, lobby, b.ground(236, 970) + 6.4, { rows: [[b.ground(236, 970) + 0.4, b.ground(236, 970) + 5.6]], bay: 2.2, pier: 0.35, lites: 2, glass: p.glassPale });
  for (const [x, z] of [[231.6, 973], [231.6, 979], [213.8, 960], [213.8, 968], [213.8, 976]] as const) b.cylinder(p.concretePale, x, z, b.ground(x, z) - 0.6, -7.5, 0.35);
  // Corner balcony slabs beside the prows.
  for (let i = 0; i < 6; i++) b.box(p.concretePale, 219.8, 926.6, -4 + i * 3, -3.8 + i * 3, 2.6, 1.8);
  for (let i = 0; i < 6; i++) for (const up of [0.35, 0.7, 1.05]) { const y = -3.8 + i * 3 + up; b.box(p.rail, 219.8, 925.75, y, y + 0.05, 2.6, 0.05); b.box(p.rail, 218.55, 926.6, y, y + 0.05, 0.05, 1.75); }
  // Bollard lights and planter walls on the way in.
  for (let i = 0; i < 6; i++) { const [x, z] = [233.6 + i * 0.35, 920 + i * 6], y = b.ground(x, z); b.cylinder(p.concretePale, x, z, y - 0.2, y + 0.85, 0.13, 0.13, 10); b.cylinder(t.downlight, x, z, y + 0.85, y + 0.98, 0.13, 0.1, 10); b.collide(x, z, y, y + 0.95, 0.3, 0.3); }
  // Extracts and hatches on the long roofs.
  for (const [x, z, y] of [[217.6, 950, 12], [226, 964, 12], [217.8, 971, 12], [196, 991, 12], [206, 991, 12], [222, 992, 12], [261, 922, 6.4], [263, 934, 6.4], [264, 957, 6.4], [248, 957, 6.4], [238, 956, 6.4]] as const) b.box(p.unit, x, z, y, y + 1.1, 1.7, 1.3);
  return b.done();
}

/** Painted boards: broad overlapping shapes in the colours of the cooperative's murals, not a copy of any one. */
function muralMaterial(seed: number) {
  if (typeof document === 'undefined') return new THREE.MeshStandardMaterial(); // map checks run in Node
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 128;
  const g = canvas.getContext('2d')!, colours = ['#c5283a', '#1f5d9c', '#e2b62f', '#1d1b22', '#3c8f4c', '#d9602c', '#8d2f72', '#e9e2d0'];
  let s = seed * 7919 + 13;
  const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = colours[seed % 3]; g.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 46; i++) {
    g.fillStyle = colours[Math.floor(next() * colours.length)];
    g.beginPath();
    const x = next() * 512, y = next() * 128, r = 10 + next() * 34;
    if (i % 3) { g.moveTo(x, y); g.bezierCurveTo(x + r * 2, y - r * 2, x + r * 3, y + r * 2, x + r * 0.6, y + r * 1.6); g.bezierCurveTo(x - r, y + r * 2, x - r * 2, y + r * 0.4, x, y); } else g.ellipse(x, y, r, r * 0.6, next() * 3, 0, 7);
    g.fill();
  }
  g.globalAlpha = 0.35; g.fillStyle = '#17141a';
  for (let y = 0; y < 128; y += 8) g.fillRect(0, y, 512, 1.4);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.85 });
}

/** Che Café: low board-clad sheds in the gum grove, painted all over with murals. */
export function cheCafe(context: FacadeContext): FacadeResult {
  const b = new Build(context), p = b.p, t = tones(b), g = b.ground(-161, 928);
  const parts: ReadonlyArray<readonly [Ring, number]> = [
    [box(-163.6, -149.6, 911.6, 923.6), 8.9], [box(-157.4, -149.6, 923.6, 933.8), 9.3], [box(-173.2, -167.6, 918.8, 930.6), 9.4], [box(-167.6, -163.6, 920.4, 923.6), 8.8],
  ];
  const murals = [1, 2, 3, 4].map(muralMaterial);
  parts.forEach(([ring, top], k) => {
    b.body(p.black, ring, top - 0.35, { roof: p.roofBrown });
    const [x0, x1, z0, z1] = [ring[0][0], ring[1][0], ring[0][1], ring[2][1]];
    b.prism(p.roofBrown, t.timberDark, box(x0 - 0.5, x1 + 0.5, z0 - 0.5, z1 + 0.5), top - 0.35, top - 0.1);
    b.edges(ring).forEach((e, i) => {
      if (e.length < 3.5) return;
      const low = Math.max(b.ground(...e.a), b.ground(...e.b)), plane = new THREE.Mesh(new THREE.PlaneGeometry(e.length, top - 0.4 - low), murals[(k * 3 + i) % 4]);
      const [x, z] = b.at(e, e.length / 2, 0.05);
      plane.position.set(x - context.origin.x, (top - 0.4 + low) / 2 - context.baseY, z - context.origin.z);
      plane.rotation.y = e.yaw;
      context.batch.add(plane);
      for (const u of [0.1, e.length - 0.1]) b.on(t.timberDark, e, u - 0.1, u + 0.1, low - 0.3, top - 0.35, 0, 0.12);
    });
  });
  b.sheet(p.roofBrown, box(-164.1, -149.1, 917.4, 919.6), 0.15, (_x, z) => (z < 918 ? 9 : 10.4));
  b.sheet(p.roofBrown, box(-164.1, -149.1, 919.6, 922), 0.15, (_x, z) => (z < 921 ? 10.4 : 9));
  // Serving hatch, painted doors and the brown campus sign.
  const yard = b.face(parts[1][0], -157.4, 928), hall = b.face(parts[0][0], -156.6, 923.6);
  b.on(p.white, yard, 5.4, 8, g + 1, g + 2.2, 0.06, 0.08); b.on(p.glassDark, yard, 5.5, 7.9, g + 1.1, g + 2.1, 0.1, 0.06);
  b.on(t.maroon, yard, 5.5, 7.9, g + 2.35, g + 2.8, 0.06, 0.06);
  b.sign('CHE CAFE TAKE AWAY', yard, 6.7, g + 2.57, 0.2, '#e23b32', 0.14, '700 90px Arial, sans-serif');
  const u = hall.length - 3.4;
  b.on(p.leaf, hall, u - 1, u + 1, g, g + 2.2, 0.06, 0.07); b.on(p.red, hall, u - 0.05, u + 0.05, g, g + 2.2, 0.06, 0.1);
  const [sx, sz]: PlanPoint = [-161.6, 935.6], sy = b.ground(sx, sz);
  b.mass(t.timberDark, sx, sz, sy - 0.4, sy + 3.2, 0.16, 0.16); b.box(t.timberDark, sx + 0.9, sz, sy + 3, sy + 3.12, 2, 0.12);
  b.box(t.maroon, sx + 0.95, sz, sy + 2.05, sy + 2.95, 1.5, 0.08);
  for (const side of [0, Math.PI]) {
    b.label('Ché Café', sx + 0.95, sy + 2.68, sz + Math.cos(side) * 0.05, side, 0.3, '#f3ecdf', '600 90px Georgia, serif');
    b.label('Student Organization Offices', sx + 0.95, sy + 2.32, sz + Math.cos(side) * 0.05, side, 0.13, '#f3ecdf', '500 60px Georgia, serif');
  }
  return b.done();
}

/** Utilities plant expansion west of the cooling towers: board-formed walls under a dark roof with a timber soffit. */
export function plantExpansion(b: Build) {
  const p = b.p, t = tones(b), ring = box(-234, -218.4, 828, 856.2), g = b.ground(-216, 842);
  const roofAt = (x: number) => 18.65 + (-(x + 235.6) / 19.2) * 1.6;
  b.body(p.concrete, ring, 16.6);
  const east = b.face(ring, -218.4, 842), south = b.face(ring, -226, 856.2);
  for (const e of b.edges(ring)) b.wall(p.concrete, e, () => 16.2, (u) => roofAt(b.at(e, u)[0]) - 0.5, -0.3, 0.3, 4);
  b.sheet(t.canopy, box(-236.2, -215.8, 825.6, 858.6), 0.22, roofAt);
  b.sheet(t.timber, box(-236, -216, 825.8, 858.4), 0.12, (x) => roofAt(x) - 0.22);
  for (const c of [4.8, 14.1, 23.4]) {
    b.on(p.glassPale, east, c - 2.6, c + 2.6, g, g + 6.2, 0.02, 0.08);
    for (let i = 0; i <= 5; i++) b.on(p.dark, east, c - 2.66 + i * 1.04, c - 2.54 + i * 1.04, g, g + 6.2, 0.02, 0.14);
    b.courses(p.dark, east, g, g + 6.2, 0.95, 0.08, 0.14, 0.02, c - 2.6, c + 2.6);
    b.on(p.dark, east, c - 2.7, c + 2.7, g + 4.4, g + 4.8, 0.02, 0.3);
  }
  for (const u of [1.6, 9.5, 18.8, 26.6]) { const [x, z] = b.at(east, u, 0), [ex, ez] = b.at(east, u, 2.2); b.bar(t.canopy, [x, g + 5.2, z], [ex, roofAt(ex) - 0.4, ez], 0.18); }
  b.doors(south, 5, b.ground(-222, 857.6), 1.8, 2.4, 0.05);
  // New cooling cells with a ribbed steel casing and green mains.
  const cells = box(-209.6, -201, 833.6, 857), cell = b.ground(-205, 845);
  b.body(p.rib, cells, 17, { roof: p.steel });
  for (const e of b.edges(cells)) b.courses(p.aluminium, e, cell, 17, 0.42, 0.26, 0.1);
  for (const z of [839.4, 851]) { b.cylinder(p.steel, -205.3, z, 17, 18.6, 3.9, 3.8, 24); b.cylinder(p.black, -205.3, z, 18.6, 18.63, 3.6, 3.6, 24); }
  for (const z of [844, 847.6]) { b.bar(t.mainGreen, [-209.6, cell + 5, z], [-211.4, cell + 5, z], 0.8); b.cylinder(t.mainGreen, -211.4, z, cell - 0.3, cell + 5.4, 0.42); b.collide(-211.4, z, cell, cell + 5, 0.8, 0.8); }
  canopy(b, t.timberDark, box(-211, -200, 825.4, 831.4), 13.4, 0.25, [[-210.4, 826], [-200.6, 826], [-210.4, 830.8], [-200.6, 830.8]]);
  for (const z of [860, 864, 868, 872]) b.mass(p.concrete, -234.4, z, 9, 14.3, 0.4, 4, 0);
  for (const [x, z] of [[-215.6, 829], [-215.6, 837], [-215.6, 846], [-215.6, 855]] as const) { b.cylinder(p.yellow, x, z, g - 0.2, g + 1.1, 0.12); b.collide(x, z, g, g + 1, 0.24, 0.24); }
}
