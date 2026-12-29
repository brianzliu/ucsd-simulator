import type { ColliderBox } from '../../../types/world';
import type { DistrictMaterials } from '../facadeKit';
import type * as THREE from 'three';
import { sampleElevation } from '../../terrain';
import data from './campus.json';
import { onWall, raise, Skin, type Doorway, type Style } from './mass';
import { massesOf, type Fitted } from './homes';
import { estancia, ESTANCIA_IDS } from './estancia';
import { serviceYard, YARD_IDS } from './serviceYard';

/** University House (u) and small service buildings (c). Laboratories by Genesee Avenue are in eastSide/plans.json. */
const CAMPUS = data as Fitted[];
const glazed = { w: 1.6, h: 1.55, sill: 0.95, panes: 1 };
const STYLES: Record<string, Style> = {
  u: { wall: 0xf5f1e8, trim: 0xf5f2ea, frame: 0x5b4331, roof: 0xe9e7e1, roofing: 'paint', storey: 5, windows: [{ w: 2.6, h: 2.35, sill: 0.1, panes: 2 }, { w: 1.5, h: 1.3, sill: 1.05, panes: 2 }], pitch: 4.6, parapet: 0.3 },
  c: { wall: 0xcfc8ba, trim: 0xded9ce, frame: 0x5d6365, roof: 0xc3beb3, roofing: 'paint', storey: 3.6, windows: [glazed], pitch: 4.2, parapet: 0.3 },
};
/** Entrances, on the wall nearest each marker. */
const DOORS: Record<string, readonly [x: number, z: number]> = {
  osm_bfs_main_building_1163124120: [708.9, -467.4], osm_bfs_laboratory_and_growing_rooms_1163124119: [734.2, -467.5], osm_audrey_geisel_university_house_399551289: [-1044.1, 169.6],
};

function building(skin: Skin, item: Fitted) {
  const masses = massesOf(item), ground = item.g / 10, base = STYLES[item.k], style = { ...base }, doors: Doorway[] = [], id = item.id || '';
  const mark = DOORS[id];
  if (mark) doors.push({ ...onWall(masses, ...mark), w: 1.7, h: 2.25, color: 0x6d7f86 });
  raise(skin, masses, style, ground, doors, masses[0].x * 7 + masses[0].z);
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
  serviceYard(skin);
  estancia(skin);
  return { group: skin.finish(), colliders: skin.colliders };
}

export const CAMPUS_IDS = [...CAMPUS.flatMap(({ id }) => id ? [id] : []), ...YARD_IDS, ...ESTANCIA_IDS];
