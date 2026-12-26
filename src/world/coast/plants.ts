import * as THREE from 'three';
import { groundAsl } from '../districts/sio/kit';
import { OCEAN_Y } from '../terrain';
import type { createArchetypes } from '../vegetation/archetypes';
import { mulberry32 } from '../vegetation/atlas';
import type { PlantInstance, VegetationField } from '../vegetation/field';
import survey from './plants.json';
import { LOOKOUT } from './rim';
import { ACCESS_ROAD, toLine, TRAIL } from './routes';

const SAGE = [0x7f8c6c, 0x6c7a55, 0x8b9478, 0x74804f], DRY = [0x8d7a55, 0x7a6243, 0x9a8a62], GREEN = [0x55703a, 0x607c3f, 0x4c6536];
/** Scattered Torrey pines on the bluff tops south of the gliderport, and the two big shade trees behind the shop. */
const PINES: [x: number, z: number, height: number][] = [
  [-1257, -950.5, 5.2], [-1271.5, -953, 4.6], [-1216, -880, 3.6], [-1204, -862, 4.4], [-1178, -874, 5], [-1150, -836, 6.2], [-1165, -812, 5.4], [-1240, -640, 5.5], [-1228, -612, 6.4], [-1252, -590, 4.8],
  [-1300, -1395, 4.6], [-1286, -1420, 5.6], [-1322, -1460, 5], [-1290, -1500, 6], [-1310, -1545, 5.2],
];
/** Clear ground: the shop and patio, the cars, and the lookout. */
const OPEN = [[-1300, -1000, -1200, -951.5], [-1246, -960, -1090, -1130]];

const CELL = 10;
const surveyed = new Set<string>();
for (let i = 0; i < survey.length; i += 3) surveyed.add(`${Math.floor(survey[i] / 10 / CELL)},${Math.floor(survey[i + 1] / 10 / CELL)}`);

/** Whether this module already plants, mows or parks on the ground here, so the campus understory stays out. */
export const coastPlanted = (x: number, z: number): boolean =>
  (x > -1345 && x < -1090 && z > -1130 && z < -822) || surveyed.has(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`);

/** Coastal sage scrub at the shrubs surveyed on the aerial, ice plant and agaves at the lookout, and pines on the bluff. */
export function addCoastPlants(field: VegetationField, archetypes: ReturnType<typeof createArchetypes>): void {
  const random = mulberry32(1887), shrubs: PlantInstance[] = [], low: PlantInstance[] = [], agaves: PlantInstance[] = [], pines: PlantInstance[] = [];
  const pick = (list: readonly number[]): THREE.Color => new THREE.Color(list[Math.floor(random() * list.length)]).offsetHSL(0, 0, (random() - 0.5) * 0.05);
  const inside = (x: number, z: number): boolean => OPEN.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > Math.min(z0, z1) && z < Math.max(z0, z1));
  for (let i = 0; i < survey.length; i += 3) {
    const x = survey[i] / 10, z = survey[i + 1] / 10, radius = survey[i + 2] / 10;
    if (inside(x, z) || toLine(TRAIL, x, z) < 1.1 + radius || toLine(ACCESS_ROAD, x, z) < 2.6 + radius || Math.hypot(x - LOOKOUT.x, z - LOOKOUT.z) < 5) continue;
    const y = groundAsl(x, z);
    if (y < 4.2) continue;
    // Sage near the rim, greener lemonade berry lower down where water seeps, dry buckwheat between.
    const dry = 0.5 + 0.5 * Math.sin(x * 0.045 + Math.sin(z * 0.03) * 2), tint = random() < 0.24 + dry * 0.3 ? DRY : y < 45 && random() < 0.6 ? GREEN : SAGE;
    const width = Math.min(1.9, radius * (0.75 + random() * 0.4)), height = width * (0.5 + random() * 0.35);
    shrubs.push({ x, y: y + OCEAN_Y - 0.2 * height, z, yaw: random() * 6.3, scaleXZ: width, scaleY: height, color: pick(tint) });
  }
  // Ice plant: overlapping mats a hand high.
  for (const [cx, cz, rx, rz, count] of [[-1261, -867, 5, 3, 40], [-1279, -853.5, 6, 2.6, 44], [-1265, -845.5, 7, 3, 46], [-1289, -873, 3.6, 5, 38], [-1250, -846, 5.5, 3.4, 38], [-1281, -844, 6, 3, 36], [-1296, -862, 3.5, 5, 30], [-1325, -962, 3, 5, 26], [-1318, -944, 3, 4, 20]]) for (let i = 0; i < count; i++) {
    const a = random() * 6.3, r = Math.sqrt(random()), x = cx + Math.cos(a) * r * rx, z = cz + Math.sin(a) * r * rz;
    if (toLine(TRAIL, x, z) < 1.6 || Math.hypot(x - LOOKOUT.x, z - LOOKOUT.z) < 2.4) continue;
    low.push({ x, y: groundAsl(x, z) + OCEAN_Y - 0.12, z, yaw: random() * 6.3, scaleXZ: 0.8 + random() * 0.5, scaleY: 0.3 + random() * 0.1, color: pick([0x6f8a35, 0x7f9440, 0x8a7a3a, 0x64802f]) });
  }
  // Knee-high sage between the mats, thinning out towards the lots.
  for (let i = 0; i < 260; i++) {
    const x = -1300 + random() * 74, z = -902 + random() * 62, patch = Math.sin(x * 0.21 + 1) * Math.sin(z * 0.19) + 0.5 * Math.sin(x * 0.47 + z * 0.31);
    if (patch < 0.25 || toLine(TRAIL, x, z) < 2.4 || Math.hypot(x - LOOKOUT.x, z - LOOKOUT.z) < 5.5 || toLine([[-1206, -906], [-1239, -874], [-1262, -862], [-1270, -857]], x, z) < 1.8 || toLine([[-1262, -950], [-1286, -905]], x, z) < 1.6) continue;
    const width = 0.45 + random() * 0.6;
    shrubs.push({ x, y: groundAsl(x, z) + OCEAN_Y - 0.08, z, yaw: random() * 6.3, scaleXZ: width, scaleY: width * 0.6, color: pick(random() < 0.35 ? DRY : SAGE) });
  }
  for (const [x, z] of [[-1266.3, -853.5], [-1268.2, -853], [-1264.8, -854.6], [-1275.5, -856], [-1277.4, -857.6], [-1258, -842.5], [-1252, -958.5], [-1250.6, -959.8]]) {
    const scale = 0.7 + random() * 0.6;
    agaves.push({ x, y: groundAsl(x, z) + OCEAN_Y - 0.04, z, yaw: random() * 6.3, scaleXZ: scale, scaleY: scale, color: pick([0x93ad9c, 0x8da683]) });
  }
  for (const [x, z, height] of PINES) {
    const scale = height / archetypes.pineBroad.height;
    pines.push({ x, y: groundAsl(x, z) + OCEAN_Y - 0.1, z, yaw: random() * 6.3, leanX: 0.08 + random() * 0.08, leanZ: 0, scaleXZ: scale * 1.25, scaleY: scale, color: pick([0x64793f, 0x5b7040]) });
  }
  const options = { source: 'foliage:coast_scrub', castShadow: false, tileMeters: 128 };
  field.addLayer(archetypes.shrub, shrubs, { ...options, maxDistance: 420 });
  field.addLayer(archetypes.shrub, low, { ...options, source: 'foliage:ice_plant', maxDistance: 220 });
  field.addLayer(archetypes.agave, agaves, { ...options, source: 'foliage:agave', maxDistance: 220 });
  field.addLayer(archetypes.pineBroad, pines, { source: 'foliage:torrey_pine' });
}
