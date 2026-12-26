import { orientRing, type DistrictMaterials, type PlanPoint } from '../facadeKit';
import { Site } from '../sio/kit';
import { parkCars, type ParkingRow } from '../../parkedCars';
import { sampleElevation } from '../../terrain';

/** Stall rows of the campus surface lots, traced on the aerial (refs/SOURCES.md). Each lot stays one group of meshes. */
const LOTS: Record<string, readonly ParkingRow[]> = {
  // South-west of the VA Medical Center.
  gilman_south: [
    [378, 757.5, 440, 757.5, 1], [372.6, 785, 372.6, 868, 2], [392, 771, 392, 862, 2, 2.6], [413, 771, 413, 862, 2, 2.6], [433.2, 771, 433.2, 862, 2, 3],
    [380, 875, 470, 875, 1], [380, 896.3, 470, 896.3, 2], [385, 914.2, 470, 914.2, 2], [470, 965, 397, 965, 1],
    [484, 872.3, 562, 872.3, 1], [483, 890.8, 567, 890.8, 2], [483, 910.2, 556, 910.2, 2, 3], [483, 929.8, 553, 929.8, 2], [483, 947.7, 549, 947.7, 2], [549, 965.8, 483, 965.8, 1], [581.5, 880, 561, 956, 1],
  ],
  // School of Medicine: along Gilman Drive, and behind Biomedical Research Facility II.
  medicine: [
    [212, 474, 322, 479.6, 1], [217, 495.5, 300, 497, 2], [282, 515.3, 213, 514.5, 1], [340.6, 486.1, 371.6, 489.1, 1], [324, 500.8, 345, 502, 2], [372, 526, 324, 521.8, 1],
    [289.2, 707, 289.2, 738, 2], [307.4, 706, 307.4, 738, 1], [282, 752, 282, 778, 1],
  ],
  // Medical Center Drive.
  jacobs: [
    [931, 413, 951, 447, 2], [953.5, 411.5, 970, 435, 1], [922.5, 434, 935.5, 455, 2], [971, 446.5, 942, 463, 1], [912, 401, 932, 401, 1],
    [1037.5, 472.5, 1074, 449, 1], [1079, 466.5, 1048, 487, 1],
  ],
  ballpark_east: [
    [1217, -100, 1288, -81, 1], [1219, -82, 1273, -66.5, 2], [1220, -61, 1274, -47.5, 2], [1262, -32.3, 1221, -42, 1],
    [1189, -67, 1211, -78, 2], [1192, -50, 1217, -62, 2], [1219, -41.7, 1188.5, -25, 1],
  ],
  thornton: [[1264, 165, 1261, 193, 1], [1209, 180, 1247, 159.5, 1]],
  // Campus service yards and the lot at Voigt Drive.
  yards: [
    [735.3, -380, 735.3, -432, 1], [754.6, -422, 754.6, -386, 2], [773.2, -434, 773.2, -382, 1], [738, -436, 772, -436, 1],
    [787.4, -182, 787.4, -226, 1], [808.1, -226, 808.1, -189, 2, 1.6],
  ],
  voigt: [[710, -56, 710, -8, 2], [728.4, -49, 728.4, -17, 2], [742.5, -25, 742.5, -45, 1], [762, -46, 762, -24, 1], [749, -14, 704, 8.5, 1]],
  hopkins: [[184, -142.5, 200, -127.5, 1]],
  seventh: [
    [-299.7, -786, -299.7, -733.2, 1], [-299.7, -728.6, -299.7, -681, 1], [-317, -760, -317, -732, 2, 2.2], [-317, -726.6, -317, -684, 2, 2.2], [-336, -684, -336, -714, 1], [-348.6, -694, -348.6, -715, 1],
    [-332.6, -762.5, -319.8, -787.5, 1], [-305, -669.7, -342, -669.7, 1],
  ],
  // Torrey Pines Center, both sides of its entrance drive.
  torrey_pines: [
    [-620.3, -833, -607.6, -866, 1], [-638.6, -785, -626.5, -821, 1], [-595.5, -850, -620, -773, 2, 2], [-574.5, -846, -602, -770, 2, 2], [-552.4, -842, -579.5, -765, 1], [-592, -868.5, -554, -854, 1],
    [-690, -868, -640, -848, 1], [-730, -782, -706.5, -857, 1], [-688, -850, -709.5, -793, 2, 1.5], [-667, -843, -688, -788, 2, 2], [-649.5, -832, -668, -779, 1],
  ],
  // Graduate housing around Miramar Street and Mesa.
  miramar: [
    [1188, 923.5, 1248, 913.6, 1], [1221, 937.6, 1188, 942, 1],
    [1132, 846.5, 1178, 843.5, 1], [1180, 862, 1124, 865.5, 1], [1242, 571.8, 1283, 563.8, 1], [1285, 580.9, 1243, 588.8, 1],
  ],
};

/** The same lots past the edge of the 1 m ground map, from the campus survey. */
const APRONS: readonly PlanPoint[][] = [
  [[1286.6, -3.1], [1274.8, -5.6], [1276.9, -26.1], [1275.9, -29.8], [1274.3, -31.9], [1272.1, -33.4], [1271.1, -33.3], [1269.7, -28.5], [1249.5, -33.9], [1249.5, -90.7], [1289.9, -79.9], [1288.7, -75.2], [1290.8, -74], [1290.8, -48.8], [1285.8, -8.6]],
  [[1270.7, 174.8], [1254.5, 215.6], [1250.4, 214], [1249.5, 215], [1249.5, 216.3], [1253.6, 217.9], [1249.5, 228.2], [1249.5, 193.2], [1255.2, 178.4], [1254.6, 176.4], [1253.4, 175.5], [1249.5, 175.9], [1249.5, 162.6], [1264.9, 160.3], [1265.8, 171], [1271.3, 173.2]],
  [[1287, 582.1], [1249.5, 589.9], [1249.5, 570.2], [1287, 561.4]],
];

export function campusLots(materials: DistrictMaterials): ReturnType<typeof parkCars> {
  const rows = Object.values(LOTS).flat(), names = new Map(Object.entries(LOTS).flatMap(([name, list]) => list.map((row) => [row, name] as const)));
  const cars = parkCars(rows, materials, { id: 'campus_lots', area: (row) => names.get(row)!, lift: (row) => Math.max(row[0], row[2]) > 1249 ? 0.1 : 0.045, seed: 23 });
  const site = Site.ground('lot_aprons', materials), asphalt = site.ground('asphalt', 0x5a5b5d);
  for (const ring of APRONS) site.drape(asphalt, orientRing(ring), 0.07);
  site.finish();
  cars.group.add(site.batch.finish());
  return cars;
}

/** Turns rows given along and across a turned garage into world metres. */
const turned = (cx: number, cz: number, yaw: number, rows: readonly ParkingRow[]): ParkingRow[] => {
  const x = (u: number, v: number) => cx + u * Math.cos(yaw) + v * Math.sin(yaw), z = (u: number, v: number) => cz - u * Math.sin(yaw) + v * Math.cos(yaw);
  return rows.map(([u0, v0, u1, v1, sides, gap]) => [x(u0, v0), z(u0, v0), x(u1, v1), z(u1, v1), sides, gap]);
};

/** Top decks of the garages. The second VA garage was new when photographed, so its share of cars is a guess. */
const DECKS: Array<{ deck: () => number; full: number; rows: readonly ParkingRow[] }> = [
  {
    deck: () => sampleElevation(511.6, 795.2) + 15.5, full: 0.7, rows: [
      [469.6, 798, 469.6, 757, 1], [488, 762, 488, 791, 2, 0.6], [488.2, 820, 488.2, 793, 1], [507, 753, 507, 832, 1], [513.4, 822, 513.4, 763, 1], [532.3, 764.5, 532.3, 822, 2, 1.2],
      [550.9, 754, 550.9, 822, 1], [479.5, 747.9, 499.5, 747.9, 1], [521, 747.9, 541, 747.9, 1], [541, 836, 510, 836, 1],
    ],
  },
  {
    deck: () => sampleElevation(585.6, 794.7) + 6.2, full: 0.4, rows: [
      [552.8, 831, 552.8, 755, 1], [571.3, 765, 571.3, 821, 1], [576.6, 821, 576.6, 765, 1], [596, 765, 596, 788, 2], [596, 791, 596, 821, 1],
      [556, 747.5, 580, 747.5, 1], [597, 747.5, 611, 747.5, 1], [608, 835.5, 556, 835.5, 1], [614.4, 753, 614.4, 788, 1],
    ],
  },
  { deck: () => 0.4, full: 0.15, rows: turned(1152.6, 828.6, 0.055, [[-30, -16.4, 32, -16.4, 1], [-24, -3.4, 28, -3.4, 2, 0.6], [34, 16.4, -30, 16.4, 1]]) },
  { deck: () => -9.1, full: 0.6, rows: turned(1165.3, 100.9, 0.607, [[-50, -35, 50, -35, 1], [-44, -16, 46, -16, 2, 1], [-44, 0.5, 46, 0.5, 2, 1], [-44, 15.5, 46, 15.5, 2, 1], [-22, 34.6, -50, 34.6, 1], [50, 34.6, 0, 34.6, 1], [-57.6, 28, -57.6, -28, 1]]) },
  { deck: () => -5.7, full: 0.7, rows: turned(1082, 167, 0.607, [[-34, -27.6, 36, -27.6, 1], [-32, -11, 32, -11, 2, 1], [-32, 8.5, 32, 8.5, 2, 1], [36, 27.6, -34, 27.6, 1], [-42.8, 19, -42.8, -19, 1], [42.8, -14, 42.8, 14, 1]]) },
];

export const garageDecks = (materials: DistrictMaterials): Array<ReturnType<typeof parkCars>> => DECKS.map(({ deck, full, rows }, i) => (
  parkCars(rows, materials, { id: `garage_deck_${i}`, area: () => '', deck: deck(), full, lamps: false, lift: () => 0.02, seed: 101 + i })));
