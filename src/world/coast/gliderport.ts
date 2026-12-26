import * as THREE from 'three';
import type { DistrictMaterials, PlanPoint } from '../districts/facadeKit';
import { edgesOf } from '../districts/facadeKit';
import { groundAsl, rect, Site, windows, type Vec3 } from '../districts/sio/kit';
import { createKitMaterial, PartKit, scatter, solid, type Spot } from '../propKit';
import { sampleElevation } from '../terrain';

const FLOOR = 101.25;
const NAVY = 0x3a5686, MAROON = 0x7c2a2c, RED = 0xc02a22, BLUE = 0x2d6fc0, TIMBER = 0x6b4f3a, STEEL = 0xa9aeb2;

/** Blue perforated tables of the patio and deck, from the aerial. */
const PATIO_TABLES: PlanPoint[] = [[-1280.3, -989.7], [-1275.8, -990.5], [-1272.3, -988], [-1276.3, -986.8], [-1277.8, -984.3], [-1278.8, -982], [-1274.2, -981.5], [-1270.5, -980.5], [-1268.5, -982.3], [-1272, -985], [-1270.7, -978.2]];
const DECK_TABLES: PlanPoint[] = [[-1288.3, -970], [-1283.8, -970.5], [-1289.7, -967.2], [-1286.1, -966.8]];
/** Red log kerb round the south edge of the lawn. */
const KERB: PlanPoint[] = [[-1276, -996], [-1266, -985], [-1255, -976.5], [-1246.5, -975.5], [-1237.5, -966.5], [-1231, -965.5], [-1221, -965.5], [-1212.5, -971.5], [-1206.5, -983]];
export const WINDSOCKS: PlanPoint[] = [[-1300, -958], [-1336, -1062]];

const RULES = 'TORREY PINES GLIDERPORT\nRULES AND REGULATIONS\nAll pilots check in at the shop\nbefore flying';

/** Shop and cafe, its deck and patio, the forecourt, signs and flags. */
export function buildGliderport(materials: DistrictMaterials): Site {
  const site = Site.ground('gliderport', materials), m = site.m;
  const wall = site.pattern('boardsV', NAVY, 0.7), trim = m.plain(0xe7e6df, 0.7), fascia = m.plain(MAROON, 0.6), roof = site.tone(0xb9b8b2), timber = site.pattern('boardsH', TIMBER, 0.85);
  const glass = site.glazing(), steel = m.plain(STEEL, 0.45, 0.5), dark = m.plain(0x24272b, 0.6), panel = m.plain(0x16233f, 0.18, 0.5), red = m.plain(RED, 0.6), rust = m.plain(0x7b3a2e, 0.75);

  // Shop: low, flat roofed, windows and notice boards all round.
  const shop = rect(-1273, -974, -1255, -957.5), TOP = FLOOR + 3.05;
  site.prism(site.tone(0xa7a49c), rect(-1273.3, -974.3, -1254.7, -957.2), FLOOR - 1.4, FLOOR + 0.06);
  for (const edge of edgesOf(shop)) {
    const holes = windows(edge, { rows: [[FLOOR + 0.9, FLOOR + 2.35]], pitch: 3.1, width: 2.2, end: 1.2, cols: 2, frame: trim });
    const north = edge.normal[1] < -0.9, west = edge.normal[0] < -0.9;
    if (north || west) { const u = north ? 5.2 : 8.2; for (let i = holes.length - 1; i >= 0; i--) if (holes[i].u1 > u - 0.2 && holes[i].u0 < u + 1.5) holes.splice(i, 1); holes.push({ u0: u, u1: u + 1.3, y0: FLOOR + 0.06, y1: FLOOR + 2.2, door: true, frame: trim }); }
    site.panel(wall, edge, 0, edge.length, FLOOR, TOP, holes, 0.2);
    site.onEdge(fascia, edge, -0.35, edge.length + 0.35, TOP - 0.1, TOP + 0.28, 0.35, 0.4);
    if (!west) for (let u = 2.9; u < edge.length - 1; u += 3.1) site.onEdge(trim, edge, u - 0.33, u + 0.33, FLOOR + 1.0, FLOOR + 2.15, 0.04, 0.05);
  }
  site.prism(roof, rect(-1273.3, -974.3, -1254.7, -957.2), TOP + 0.05, TOP + 0.2);
  site.collide(-1264, -965.75, FLOOR - 1, TOP, 18, 16.5);
  // Three racks of panels lean south over the roof.
  for (let i = 0; i < 6; i++) for (const [z, y] of [[-968.6, 0], [-964.4, 0], [-960.6, -0.2]]) {
    const x = -1271 + i * 2.7, low = TOP + 0.55 + y, high = low + 1.75;
    site.slab(panel, [[x, high, z - 1.7], [x + 2.5, high, z - 1.7], [x + 2.5, low, z + 1.2], [x, low, z + 1.2]].reverse() as unknown as Vec3[], 0.06, steel);
    for (const px of [x + 0.3, x + 2.2]) { site.beam(steel, [px, TOP, z - 1.6], [px, high - 0.05, z - 1.6], 0.06); site.beam(steel, [px, TOP, z + 1.1], [px, low, z + 1.1], 0.06); }
  }
  // Kitchen lean-to and the covered passage beside the deck.
  site.box(wall, -1277.4, -972.2, FLOOR - 1.2, FLOOR + 2.5, 5.0, 7.2, 0, true);
  site.box(trim, -1277.4, -972.2, FLOOR + 2.5, FLOOR + 2.68, 5.5, 7.8);
  site.box(glass, -1279.92, -972.2, FLOOR + 0.95, FLOOR + 2.0, 0.06, 3.0);
  site.box(timber, -1280.1, -972.2, FLOOR + 0.82, FLOOR + 0.94, 0.5, 3.4);
  site.trellis(m.plain(0xa88a63, 0.85), rust, -1281, -968, -1273.6, -960.4, FLOOR + 2.6, 'x', { posts: 3.6, pitch: 0.35 });

  // Timber deck on posts over the falling ground, with stairs down to the patio.
  const deck = rect(-1292, -974, -1280.2, -960.4);
  site.prism(site.pattern('boardsH', 0x8d7358, 0.85), deck, FLOOR - 0.22, FLOOR);
  site.deck(deck, FLOOR - 0.4, FLOOR);
  site.deck(rect(-1281, -968.2, -1273, -957), FLOOR - 0.4, FLOOR);
  site.box(site.tone(0xa7a49c), -1277, -962.6, FLOOR - 1.2, FLOOR - 0.01, 8, 11);
  for (let x = -1291.7; x < -1280; x += 2.85) for (const z of [-973.7, -967.2, -960.7]) site.box(timber, x, z, groundAsl(x, z) - 0.4, FLOOR - 0.2, 0.16, 0.16);
  site.box(timber, -1286.1, -960.5, FLOOR - 1.6, FLOOR - 0.2, 11.6, 0.05);
  site.box(timber, -1291.9, -967.2, FLOOR - 2.0, FLOOR - 0.2, 0.05, 13.4);
  const brown = m.plain(0x4a2f27, 0.7);
  site.rail([[-1287.2, FLOOR, -974], [-1292, FLOOR, -974], [-1292, FLOOR, -960.4], [-1280.2, FLOOR, -960.4]], brown, { rails: 5, size: 0.09, spacing: 1.9 });
  site.rail([[-1284.2, FLOOR, -974], [-1280.2, FLOOR, -974]], brown, { rails: 5, size: 0.09 });
  const foot = groundAsl(-1285.7, -976.2);
  site.stairs(timber, [-1285.7, foot, -976.0], [-1285.7, FLOOR, -974], 2.8, 0.17);
  // Counter and stools along the seaward rail.
  site.box(timber, -1291.45, -967.2, FLOOR + 1.02, FLOOR + 1.08, 0.55, 12.6);
  for (let z = -972.6; z < -961; z += 1.5) { site.column(dark, -1290.7, z, FLOOR + 0.7, FLOOR + 0.76, 0.36); site.column(steel, -1290.7, z, FLOOR, FLOOR + 0.7, 0.05); }

  // Paved forecourt behind the red logs.
  site.drape(site.ground('hard', 0xb5ab9a), [...KERB.slice(2, 8), [-1211, -959], [-1231, -951.5], [-1254.5, -953]], 0.05);
  for (let i = 0; i + 1 < KERB.length; i++) {
    const [a, b] = [KERB[i], KERB[i + 1]], ya = groundAsl(...a) + 0.2, yb = groundAsl(...b) + 0.2;
    site.beam(red, [a[0], ya, a[1]], [b[0], yb, b[1]], 0.4, 0.4, 'cylinder');
    site.beam(red, [a[0] + 0.32, ya + 0.24, a[1] - 0.1], [a[0] * 0.3 + b[0] * 0.7 + 0.32, ya * 0.3 + yb * 0.7 + 0.24, a[1] * 0.3 + b[1] * 0.7 - 0.1], 0.3, 0.3, 'cylinder');
    site.collide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.min(ya, yb) - 0.4, Math.min(ya, yb) + 0.22, Math.hypot(b[0] - a[0], b[1] - a[1]), 0.4, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), true);
  }

  // Grey shade sails between the roof and two masts.
  const sail = m.plain(0x8d959b, 0.9);
  const mast = (x: number, z: number, h: number): Vec3 => { const y = groundAsl(x, z); site.column(steel, x, z, y - 0.3, y + h, 0.14, true); return [x, y + h - 0.15, z]; };
  const [north, east, corner] = [mast(-1281.5, -992.5, 5.2), mast(-1265, -985.8, 5.6), mast(-1287.5, -980, 4.4)];
  for (const [a, b, c] of [[[-1272.5, TOP + 0.4, -974.2], north, east], [[-1273, TOP + 0.3, -974.2], corner, north]] as Vec3[][]) sag(site, sail, a, b, c);

  // Ramada with a blue roof, the green round canopy and small shed east of the patio.
  for (const x of [-1257.6, -1252.4]) for (const z of [-988.2, -983.8]) site.box(rust, x, z, groundAsl(x, z) - 0.2, 105.2, 0.18, 0.18, 0, true);
  const ridge: Vec3[] = [[-1258.2, 105.2, -986], [-1251.8, 105.2, -986]];
  site.slab(m.plain(0x2a62ae, 0.5), [[-1258.2, 104.85, -983.2], [-1251.8, 104.85, -983.2], ridge[1], ridge[0]], 0.08);
  site.slab(m.plain(0x2a62ae, 0.5), [ridge[0], ridge[1], [-1251.8, 104.85, -988.8], [-1258.2, 104.85, -988.8]], 0.08);
  const [cx, cz] = [-1263, -988.5], cy = groundAsl(cx, cz);
  site.column(steel, cx, cz, cy - 0.2, cy + 2.7, 0.08, true);
  site.solid(m.plain(0x1f6a57, 0.8), new THREE.ConeGeometry(2.7, 0.75, 8, 1, true).translate(cx, cy + 2.75, cz));

  // Signs: the welcome board by the logs, the rules by the patio, and one on the shop.
  board(site, -1249, -977.6, 0.35, 'WELCOME TO\nTORREY PINES\nGLIDERPORT', '#f4f2ea', '#1d3767', 0.36);
  board(site, -1262.5, -977.2, 0.2, RULES, '#f4f2ea', '#24406e', 0.17);
  board(site, -1297, -978, 1.2, 'CAUTION\nLAUNCH AREA\nPilots only past this point', '#f2c230', '#1b1b1b', 0.2);
  board(site, -1300.5, -1062, 1.4, 'CAUTION\nLOW FLYING GLIDERS', '#f2c230', '#1b1b1b', 0.22);
  site.text('TORREY PINES GLIDERPORT', -1254.55, TOP + 0.09, -965.7, Math.PI / 2, 0.36, '#f3f0e4', '700 100px Helvetica, Arial, sans-serif');
  site.text('CAFE', -1264, TOP + 0.09, -974.42, Math.PI, 0.36, '#f3f0e4', '700 100px Helvetica, Arial, sans-serif');

  // Flagpole on the roof corner.
  site.column(steel, -1272, -973.4, TOP, TOP + 5, 0.07);
  site.faces(m.plain(0x24408c, 0.8), [[[-1272, TOP + 4.9, -973.4], [-1270.4, TOP + 4.75, -973.3], [-1270.4, TOP + 3.85, -973.3], [-1272, TOP + 3.95, -973.4]]]);

  furnish(site);
  return site;
}

/** Hyperbolic cloth between three points, dished between its corners. */
function sag(site: Site, cloth: THREE.Material, a: Vec3, b: Vec3, c: Vec3): void {
  const N = 8, point = (i: number, j: number): Vec3 => {
    const u = i / N, v = j / N, w = 1 - u - v, pull = 1 - 2.1 * (u * v + v * w + w * u);
    const mid = [0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3), p = [0, 1, 2].map((k) => a[k] * u + b[k] * v + c[k] * w);
    // Edges curve inwards as a tensioned sail does.
    const edge = 4 * Math.max(u * v * (1 - w), v * w * (1 - u), w * u * (1 - v)) * 0.24;
    return [p[0] + (mid[0] - p[0]) * edge, p[1] - (1 - pull) * 0.55, p[2] + (mid[2] - p[2]) * edge];
  };
  const loops: Vec3[][] = [];
  for (let i = 0; i < N; i++) for (let j = 0; i + j < N; j++) {
    loops.push([point(i, j), point(i + 1, j), point(i, j + 1)]);
    if (i + j + 1 < N) loops.push([point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)]);
  }
  site.faces(cloth, loops);
}

/** Printed panel on two timber posts. `yaw` turns its face from south. */
export function board(site: Site, x: number, z: number, yaw: number, text: string, back: string, ink: string, size: number): void {
  const y = groundAsl(x, z), lines = text.split('\n').length, h = size * lines, post = site.m.plain(0x8a7a63, 0.9);
  for (const s of [-1, 1]) site.box(post, x + Math.cos(yaw) * s * h * 0.75, z - Math.sin(yaw) * s * h * 0.75, y - 0.3, y + 1.0 + h + 0.12, 0.1, 0.1, yaw);
  const face = (turn: number): void => site.text(text, x + Math.sin(yaw + turn) * 0.07, y + 1.0 + h / 2, z + Math.cos(yaw + turn) * 0.07, yaw + turn, size, ink, '700 78px Helvetica, Arial, sans-serif', back);
  face(0); face(Math.PI);
  site.collide(x, z, y, y + 1.1 + h, h * 1.6, 0.14, yaw);
}

/** Tables, umbrellas, planters and bins, one instanced draw per kind. */
function furnish(site: Site): void {
  const kit = createKitMaterial(0.65, 0.1), group = site.batch.group, paint = 0x3a78c4;
  const table = new PartKit().add(new THREE.CylinderGeometry(0.5, 0.5, 0.045, 20).scale(1.9, 1, 1).translate(0, 0.74, 0), paint);
  for (const s of [-1, 1]) {
    table.tube([[-0.95, 0.44, s * 0.72], [0, 0.44, s * 0.92], [0.95, 0.44, s * 0.72]], 0.02, paint, 10, 5).post(0.03, 0.03, 0.72, s * 0.45, 0, 0, paint);
    for (let i = -4; i <= 4; i++) table.box(0.21, 0.035, 0.3, i * 0.22, 0.45, s * (0.88 - Math.abs(i) * 0.035), paint);
    table.tube([[s * 0.45, 0.06, -0.85], [s * 0.45, 0.06, 0.85]], 0.025, paint, 1, 5, true).post(0.02, 0.02, 0.42, s * 0.45, 0, 0.84, paint).post(0.02, 0.02, 0.42, s * 0.45, 0, -0.84, paint);
  }
  const shade = new PartKit().post(0.025, 0.025, 2.35, 0, 0, 0, 0xc9ccce);
  for (const [r, y, h] of [[1.35, 2.05, 0.42], [0.72, 2.36, 0.26]]) shade.add(new THREE.ConeGeometry(r, h, 8, 1, true).translate(0, y + h / 2, 0), BLUE).add(new THREE.CylinderGeometry(r * 0.985, r, 0.16, 8, 1, true).translate(0, y - 0.07, 0), 0x235a9f);
  kit.side = THREE.DoubleSide;
  const spots: Spot[] = [...PATIO_TABLES.map(([x, z], i) => ({ x, y: sampleElevation(x, z), z, yaw: i * 0.9 })), ...DECK_TABLES.map(([x, z], i) => ({ x, y: FLOOR - 112.608, z, yaw: i * 1.3 }))];
  group.add(scatter(table.build(), kit, spots, 'gliderport_tables'), scatter(shade.build(), kit, spots.filter((_, i) => i % 5 !== 4), 'gliderport_umbrellas'));
  spots.forEach((spot, i) => site.colliders.push(solid(spot, `gliderport_table_${i}`, 'table', 1.0, 0.76, 1.0)));

  // Potted palms in blue and clay tubs along the patio.
  const palm = new PartKit().post(0.3, 0.23, 0.5, 0, 0, 0, 0x3f7db8, 12).post(0.27, 0.27, 0.03, 0, 0.47, 0, 0x3b2e22, 12);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, reach = 0.75 + (i % 4) * 0.13, rise = 1.5 - (i % 5) * 0.12, tip: [number, number, number] = [Math.cos(a) * reach, rise - 0.25, Math.sin(a) * reach];
    palm.tube([[0, 0.5, 0], [Math.cos(a) * reach * 0.35, rise * 0.8, Math.sin(a) * reach * 0.35], [Math.cos(a) * reach * 0.75, rise + 0.12, Math.sin(a) * reach * 0.75], tip], 0.012, 0x6d8d3e, 6, 3);
    for (let k = 1; k <= 8; k++) for (const s of [1, -1]) {
      const t = 0.3 + k * 0.085, px = Math.cos(a) * reach * t, pz = Math.sin(a) * reach * t, py = rise * (0.75 + 0.42 * Math.sin(t * 2.2)) - 0.15 * t * t;
      palm.add(new THREE.PlaneGeometry(0.05, 0.42).translate(0, -0.18, 0).rotateX(-0.9).rotateY(-a + (s > 0 ? 0 : Math.PI) + s * 0.5).translate(px, py, pz), k % 2 ? 0x5f8436 : 0x739a43);
    }
  }
  const tubs: Spot[] = ([[-1268.4, -976], [-1271.3, -975.7], [-1279, -977.3], [-1282, -977.6], [-1264.4, -981], [-1261.5, -980.2], [-1283.6, -987.5], [-1282.2, -983.4]] as PlanPoint[]).map(([x, z], i) => ({ x, y: sampleElevation(x, z), z, yaw: i * 2.1 }));
  group.add(scatter(palm.build(), kit, tubs, 'gliderport_potted_palms'));
  tubs.forEach((spot, i) => site.colliders.push(solid(spot, `gliderport_tub_${i}`, 'planter', 0.28, 0.9, 0.28)));
  const bins: Spot[] = ([[-1266.2, -975.2], [-1291, -977], [-1240, -968]] as PlanPoint[]).map(([x, z]) => ({ x, y: sampleElevation(x, z), z, yaw: 0 }));
  group.add(scatter(new PartKit().post(0.3, 0.27, 0.85, 0, 0, 0, 0x2f4a3a, 14).post(0.32, 0.32, 0.07, 0, 0.85, 0, 0x1f2a24, 14).build(), kit, bins, 'gliderport_bins'));
  bins.forEach((spot, i) => site.colliders.push(solid(spot, `gliderport_bin_${i}`, 'bin', 0.3, 0.9, 0.3)));
}

/** Tapered orange and white socks that stream from their masts. */
export function buildWindsocks(): { group: THREE.Group; animate(t: number): void } {
  const group = new THREE.Group(), kit = createKitMaterial(0.8, 0), socks: THREE.Mesh[] = [];
  group.name = 'gliderport_windsocks';
  kit.side = THREE.DoubleSide;
  for (const [x, z] of WINDSOCKS) {
    const y = sampleElevation(x, z), h = 6.2;
    const pole = new THREE.Mesh(new PartKit().post(0.035, 0.05, h, 0, 0, 0, 0xd8dadb).build(), kit);
    pole.position.set(x, y, z);
    pole.castShadow = true;
    const cloth = new PartKit();
    for (let i = 0; i < 6; i++) {
      const r0 = 0.24 - i * 0.022, r1 = 0.24 - (i + 1) * 0.022;
      cloth.add(new THREE.CylinderGeometry(r1, r0, 0.36, 12, 1, true).rotateX(Math.PI / 2).translate(0, -0.012 * i * i, 0.2 + i * 0.36), i % 2 ? 0xf3efe6 : 0xf0761c);
    }
    const sock = new THREE.Mesh(cloth.build(), kit);
    sock.position.set(x, y + h - 0.15, z);
    sock.castShadow = true;
    socks.push(sock);
    group.add(pole, sock);
  }
  return { group, animate(t) {
    socks.forEach((sock, i) => {
      sock.rotation.set(0.22 + 0.10 * Math.sin(t * 1.3 + i) + 0.04 * Math.sin(t * 5.1), Math.PI / 2 + 0.22 * Math.sin(t * 0.31 + i * 0.4) + 0.06 * Math.sin(t * 2.7 + i), 0, 'YXZ');
    });
  } };
}
