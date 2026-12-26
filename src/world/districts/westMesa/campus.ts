import type { ColliderBox } from '../../../types/world';
import type { DistrictMaterials } from '../facadeKit';
import type * as THREE from 'three';
import { sampleElevation } from '../../terrain';
import data from './campus.json';
import { onWall, raise, Skin, slab, type Doorway, type Mass, type Style } from './mass';
import { massesOf, type Fitted } from './homes';
import { estancia, ESTANCIA_IDS } from './estancia';
import { serviceYard, YARD_IDS } from './serviceYard';

/** Marshall halls (r), Marshall offices A to P (l), laboratories by Genesee Avenue (b), University House (u), sheds (c) and the fire station (f). */
const CAMPUS = data as Fitted[];
const glazed = { w: 1.6, h: 1.55, sill: 0.95, panes: 1 };
const STYLES: Record<string, Style> = {
  r: { wall: 0xece5d6, trim: 0xf6f3ea, frame: 0x3e6a93, roof: 0xb9b2a4, roofing: 'paint', storey: 3, windows: [{ w: 2.5, h: 1.45, sill: 0.95, panes: 3 }, { w: 2.5, h: 1.45, sill: 0.95, panes: 3 }, { w: 1.1, h: 1.45, sill: 0.95, panes: 1 }], pitch: 3.7, parapet: 0.55 },
  l: { wall: 0xd8cdb8, siding: 'boards', trim: 0x8b7c66, frame: 0xe9e5da, roof: 0xcfc8bb, roofing: 'paint', storey: 3.4, windows: [{ w: 1.7, h: 1.25, sill: 1, panes: 2 }, { w: 1.2, h: 1.25, sill: 1, panes: 1 }], pitch: 3.4, parapet: 0.12 },
  b: { wall: 0xdad5ca, trim: 0xf0eee8, frame: 0x596165, roof: 0xcbc7be, roofing: 'paint', storey: 4.6, windows: [{ ...glazed, h: 2, sill: 1 }], ribbon: true, pitch: 4, parapet: 0.8 },
  f: { wall: 0xb86a4c, trim: 0xe6e0d4, frame: 0x4a4d4f, roof: 0xd8d5cc, roofing: 'paint', storey: 6, windows: [{ w: 1.8, h: 1.6, sill: 1, panes: 2 }], pitch: 5, parapet: 0.6 },
  u: { wall: 0xf5f1e8, trim: 0xf5f2ea, frame: 0x5b4331, roof: 0xe9e7e1, roofing: 'paint', storey: 5, windows: [{ w: 2.6, h: 2.35, sill: 0.1, panes: 2 }, { w: 1.5, h: 1.3, sill: 1.05, panes: 2 }], pitch: 4.6, parapet: 0.3 },
  c: { wall: 0xcfc8ba, trim: 0xded9ce, frame: 0x5d6365, roof: 0xc3beb3, roofing: 'paint', storey: 3.6, windows: [glazed], pitch: 4.2, parapet: 0.3 },
};
/** Entrances, on the wall nearest each marker. */
const DOORS: Record<string, readonly [x: number, z: number]> = {
  osm_b_31838907: [-548.9, -108.8], osm_unity_1577965883: [-540.6, -190.1], osm_peace_1577965876: [-498.7, -250], osm_revolutionary_1577965880: [-540.7, -243.8], osm_quest_1577965879: [-513, -279.8],
  osm_opportunity_1577965877: [-475.2, -249.8], osm_voice_1577965884: [-512, -215], osm_truth_1577965882: [-558.5, -204.2], osm_narrative_1577965878: [-456.1, -274.3], osm_solidarity_1577965881: [-558.6, -252.1],
  osm_k_31808523: [-511, -133.5], osm_d_31840760: [-530.3, -107.5], osm_c_1581730804: [-511.6, -72.7], osm_h_1112153938: [-529.4, -175.6], osm_j_31809850: [-536, -134], osm_a_1112668821: [-539.8, -35.3], osm_e_31808133: [-515.3, -104.4],
  osm_o_west_1581730799: [-477.2, -100.6], osm_n_31844528: [-553.1, -143.7], osm_g_31839469: [-550.9, -136.5], osm_f_31841108: [-532.7, -64.3], osm_o_east_1581730800: [-464.3, -122], osm_m_31841321: [-512.4, -164.4], osm_p_628631363: [-462.6, -100.5],
  osm_bfs_main_building_1163124120: [708.9, -467.4], osm_bfs_laboratory_and_growing_rooms_1163124119: [734.2, -467.5], osm_west_health_institute_31810565: [-378.7, -1131.5], osm_audrey_geisel_university_house_399551289: [-1044.1, 169.6],
};

function building(skin: Skin, item: Fitted) {
  const masses = massesOf(item), ground = item.g / 10, base = STYLES[item.k], style = { ...base }, doors: Doorway[] = [], id = item.id || '';
  if (id.startsWith('osm_o_')) Object.assign(style, { roof: 0xaeb4b8, wall: 0xc9c2b4 });
  if (id.startsWith('osm_west_health')) Object.assign(style, { storey: 4, wall: 0xe6e1d5 });
  const mark = DOORS[id];
  if (mark) doors.push({ ...onWall(masses, ...mark), w: item.k === 'r' ? 2 : 1.7, h: 2.25, color: item.k === 'r' ? 0x3e6a93 : 0x6d7f86 });
  if (item.k === 'f') { const m = masses[0]; for (let i = -1; i < 2; i++) doors.push({ x: m.x + i * 6, z: m.z - m.d / 2, w: 4.4, h: 4.4, garage: true, color: 0xa8322b }); }
  raise(skin, masses, style, ground, doors, masses[0].x * 7 + masses[0].z);
  if (item.k === 'r') hallTrim(skin, masses, ground);
  if (item.k === 'b' || item.k === 'r') for (const m of masses.filter((m) => m.w * m.d > (item.k === 'b' ? 300 : 90) && !masses.some((o) => o.top > m.top + 0.5 && Math.hypot(o.x - m.x, o.z - m.z) < 6))) {
    const s = item.k === 'b' ? 1 : 0.3;
    skin.box('paint', 0xb3b5b2, m.x + m.w * 0.12, m.z, m.top, m.top + 0.8 + 1.4 * s, m.w * 0.16, m.d * 0.3, m.turn);
  }
}

/** Slab lines between the storeys of the halls, and the balcony stacks on their south fronts. */
function hallTrim(skin: Skin, masses: readonly Mass[], ground: number) {
  const south = masses.reduce((a, b) => b.z + b.d / 2 > a.z + a.d / 2 ? b : a), z = south.z + south.d / 2, floors = Math.round((south.top - ground) / 3);
  if (south.w < 5) return;
  for (let f = 1; f < floors; f++) {
    const y = ground + f * (south.top - ground) / floors;
    skin.box('stucco', 0xece5d6, south.x, z + 0.65, y - 0.2, y + 1.02, Math.min(4.2, south.w * 0.5), 1.3);
    skin.box('paint', 0x4a5560, south.x, z + 0.02, y + 1.02, y + 2.35, Math.min(3.8, south.w * 0.45), 0.05);
  }
}

/** Heights of the magnetic recording centre: x0, z0, x1, z1, roof. */
const CMRR: readonly (readonly [number, number, number, number, number])[] = [
  [209.5, 43.5, 223.5, 58.5, 6.83], [206, 37.5, 223, 50.5, 4.55], [223, 34.6, 234, 48.9, 3.06], [234, 38.7, 237.4, 45, 1.47], [204.6, 30.1, 209.4, 41.7, 2.9], [209.4, 30.1, 216.8, 37.5, 1.48], [216.8, 32.6, 223, 37.5, 1.47],
  [199.6, 35.3, 204.6, 45, 2.29], [195.2, 40.1, 201.2, 45.4, 2.3], [189.4, 41.7, 195.2, 45.4, 1.5], [203.5, 45.5, 209.5, 51.7, 4.59], [169.9, 67.6, 176.6, 80.1, 3.1], [222.6, 71.4, 227.4, 79.6, 2.87], [219.3, 81.5, 222.8, 87.7, 2.2], [216, 54.3, 219.9, 59.4, 9.4],
  [176.4, 59.6, 184, 71.4, 2.76], [184, 58.4, 190.2, 71.4, 6.72], [176.8, 75.6, 184, 82.2, 2.76], [184, 75.6, 190.2, 82.2, 6.72],
];

/** Center for Memory and Recording Research: white stepped blocks with blue ribbon glass, linked by sloping fin walls. */
function recordingCenter(skin: Skin) {
  const ground = -1.5, parts = CMRR.map(([a, b, c, d, y]) => slab(a, b, c, d, y)), main = slab(190.2, 58.4, 222.6, 86, 10.87), pavilion = parts[11], all = [...parts, main];
  const white: Style = { wall: 0xe9e2d3, trim: 0xf7f4ec, frame: 0x2f5f86, roof: 0x4a3f38, roofing: 'paint', storey: 4.1, windows: [{ w: 1.5, h: 1.35, sill: 1.2, panes: 1 }], ribbon: true, pitch: 4, parapet: 0.5 };
  const plain = { ...white, windows: [] }, terrace = { ...white, roof: 0xb98f68, windows: [{ w: 1.5, h: 1.9, sill: 0.6, panes: 1 }] };
  const doors: Doorway[] = [{ x: 222.6, z: 64.7, w: 2, h: 2.4, color: 0x2f5f86 }, { x: 173.3, z: 80.1, w: 2.2, h: 2.4, color: 0x2f5f86 }];
  raise(skin, [main], white, ground, doors, 3, all);
  raise(skin, parts.slice(0, 3), white, ground, [], 4, all);
  raise(skin, [...parts.slice(3, 11), ...parts.slice(12, 15)], plain, ground, [], 5, all);
  raise(skin, [pavilion], { ...white, storey: 5 }, ground, doors, 6, all);
  raise(skin, parts.slice(15), terrace, ground, [], 7, all);
  // Fin walls climb from the pavilion to the main block; the white south apron slopes up to the roof.
  const slope = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number) => {
    const foot = sampleElevation((x0 + x1) / 2, z1) - 0.8;
    skin.face('stucco', 0xf0ebe0, [x0, y0, z1], [x1, y1, z1], [x1, y1, z0], [x0, y0, z0]);
    skin.face('stucco', 0xe9e2d3, [x0, foot, z1], [x1, foot, z1], [x1, y1, z1], [x0, y0, z1]);
    skin.face('stucco', 0xe9e2d3, [x1, foot, z0], [x0, foot, z0], [x0, y0, z0], [x1, y1, z0]);
    skin.face('stucco', 0xe9e2d3, [x0, foot, z0], [x0, foot, z1], [x0, y0, z1], [x0, y0, z0]);
    skin.collide((x0 + x1) / 2, (z0 + z1) / 2, foot, (y0 + y1) / 2, x1 - x0, z1 - z0);
  };
  slope(176.6, 190.3, 71.4, 75.6, 3.6, 9.7); slope(174.9, 192, 82.2, 85.6, 2.2, 7.6);
  const x0 = 183.5, x1 = 213.9, foot = sampleElevation(200, 89.5) - 0.8, S = 0xf0ebe0;
  skin.face('stucco', S, [x0, 2.8, 89.2], [x1, 2.8, 89.2], [x1, 10.9, 86], [x0, 10.9, 86]);
  skin.face('stucco', S, [x0, foot, 89.2], [x1, foot, 89.2], [x1, 2.8, 89.2], [x0, 2.8, 89.2]);
  skin.face('stucco', S, [x1, foot, 89.2], [x1, foot, 86], [x1, 10.9, 86], [x1, 2.8, 89.2]); skin.face('stucco', S, [x0, foot, 86], [x0, foot, 89.2], [x0, 2.8, 89.2], [x0, 10.9, 86]);
  skin.collide((x0 + x1) / 2, 87.6, foot, 7, x1 - x0, 3.2);
  // Blue glazing let into the apron, one band per storey.
  for (const [a, b] of [[3.6, 5.1], [7.4, 8.9]]) { const at = (y: number) => 89.2 - (y - 2.8) / 8.1 * 3.2 + 0.05; for (let i = 0; i < 14; i++) skin.face('glass', 0, [x0 + 1.2 + i * 2, a, at(a)], [x0 + 3.05 + i * 2, a, at(a)], [x0 + 3.05 + i * 2, b, at(b)], [x0 + 1.2 + i * 2, b, at(b)]); }
  for (let i = 0; i < 11; i++) skin.face('glass', 0, [x0 + 2 + i * 2.5, -0.3, 89.24], [x0 + 4.1 + i * 2.5, -0.3, 89.24], [x0 + 4.1 + i * 2.5, 1.5, 89.24], [x0 + 2 + i * 2.5, 1.5, 89.24]);
  // Plant in its roof well.
  skin.box('paint', 0x6f665d, 216.5, 71.7, 10.87, 11.3, 11, 10.5);
  for (const [x, z, w, d, h] of [[214.6, 69, 2.6, 2.4, 1.6], [214.6, 73.5, 2.6, 4, 1.9], [218.6, 71.5, 3, 5, 1.4]] as const) skin.box('paint', 0xc9ccca, x, z, 11.3, 11.3 + h, w, d);
}

/** Stepped seating: rows climb away from the field. */
function bleachers(skin: Skin, x: number, z: number, length: number, rows: number, facing: number) {
  const nx = Math.cos(facing), nz = Math.sin(facing), turn = facing + Math.PI / 2, base = Math.min(...[0, rows].map((i) => sampleElevation(x - nx * i * 0.8, z - nz * i * 0.8)));
  for (let i = 0; i < rows; i++) {
    const cx = x - nx * i * 0.8, cz = z - nz * i * 0.8, y = base + 0.45 + i * 0.38;
    skin.box('paint', 0xa9adae, cx, cz, i ? y - 0.42 : base - 0.5, y, length, 0.8, turn); skin.box('paint', 0x2d5f94, cx - nx * 0.18, cz - nz * 0.18, y, y + 0.07, length - 1.4, 0.34, turn);
    skin.collide(cx, cz, base - 0.5, y, length, 0.8, turn, true);
  }
  const top = base + rows * 0.38 + 0.4, bx = x - nx * rows * 0.8, bz = z - nz * rows * 0.8;
  skin.box('paint', 0x8a9092, bx, bz, base - 0.5, top + 1, length, 0.1, turn); skin.collide(bx, bz, base - 0.5, top + 1, length, 0.12, turn);
}

/** Wooden veranda, terrace and walled court of University House. */
function veranda(skin: Skin) {
  const wood = 0x5b4331, post = (x: number, z: number, top: number) => skin.box('paint', wood, x, z, sampleElevation(x, z) - 0.4, top, 0.24, 0.24, 0.05);
  const run = (ax: number, az: number, bx: number, bz: number, nx: number, nz: number, top: number) => {
    const l = Math.hypot(bx - ax, bz - az), turn = Math.atan2(bz - az, bx - ax), n = Math.round(l / 3.2), deep = 2.4;
    skin.box('paint', 0xf0ede5, (ax + bx) / 2 + nx * deep / 2, (az + bz) / 2 + nz * deep / 2, top, top + 0.22, l, deep + 0.3, turn);
    skin.box('paint', wood, (ax + bx) / 2 + nx * deep, (az + bz) / 2 + nz * deep, top - 0.28, top, l, 0.2, turn);
    for (let i = 0; i <= n; i++) post(ax + (bx - ax) * i / n + nx * deep, az + (bz - az) * i / n + nz * deep, top - 0.2);
  };
  run(-1016, 190.6, -993, 191.3, 0.03, -1, 5.3); run(-1016.8, 203.6, -989, 204.2, -0.02, 1, 5.3); run(-1051, 199.9, -1036.6, 197.6, 0.16, 0.99, 5.6);
  for (const [ax, az, bx, bz] of [[-1014, 164.5, -1015, 176], [-1015, 176, -1012.5, 189]] as const) {
    const l = Math.hypot(bx - ax, bz - az), x = (ax + bx) / 2, z = (az + bz) / 2, turn = Math.atan2(bz - az, bx - ax), y = sampleElevation(x, z);
    for (const k of [-1, 1]) { const u = k * (l / 4 + 0.6), w = l / 2 - 1.2; skin.box('stucco', 0xf5f1e8, x + Math.cos(turn) * u, z + Math.sin(turn) * u, y - 0.7, y + 1.9, w, 0.3, turn); skin.collide(x + Math.cos(turn) * u, z + Math.sin(turn) * u, y - 0.7, y + 1.9, w, 0.3, turn); }
  }
}

export function campusBlocks(materials: DistrictMaterials): { group: THREE.Group; colliders: ColliderBox[] } {
  const skin = new Skin(materials, 'west_campus');
  for (const item of CAMPUS) building(skin, item);
  veranda(skin);
  recordingCenter(skin);
  bleachers(skin, -272, -732.6, 29, 14, 0.05);
  bleachers(skin, -249.6, -514, 21, 8, -0.72);
  serviceYard(skin);
  estancia(skin);
  return { group: skin.finish(), colliders: skin.colliders };
}

export const CAMPUS_IDS = [...CAMPUS.flatMap(({ id }) => id ? [id] : []), ...YARD_IDS, ...ESTANCIA_IDS, 'osm_center_for_magnetic_recording_resear_31817156', 'osm_bldg_867464123', 'osm_bldg_1124459354'];
