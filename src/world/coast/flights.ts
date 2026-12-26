import { launchTrack, soaringTrack, type Ground, type Track, type Waypoint } from './flight';

/** Wing, crew and colours of one aircraft. */
export interface Flight {
  id: string;
  wing: 'solo' | 'tandem' | 'hang';
  track: Track;
  phase: number;
  colors: readonly [main: number, second: number, accent: number];
  pattern: 'chevron' | 'tips' | 'bars' | 'sweep' | 'panel';
}

/** Launch spots on the lawn; the canopies lie up to nine metres east of them. */
export const LAUNCH_SPOTS = [[-1319, -1021], [-1318, -1047]] as const;

/**
 * Circuit from a launch spot: off the rim, two beats in the low lift band, then round the back of the lawn and in.
 * `high` shifts the second pilot's circuit up and out so the two never share air.
 */
function circuit([x, z]: readonly [number, number], high: number): Waypoint[] {
  const out = high * 1.6;
  return [[x, z], [x - 9, z], [x - 19, z], [x - 38, z + 1, 95 + high * 0.4], [x - 62 - out, z + 16, 99 + high], [x - 70 - out, z + 60, 104 + high], [x - 62 - out, z + 120, 107 + high],
    [x - 82 - out, z + 150, 107 + high], [x - 104 - out, z + 122, 106 + high], [x - 82 - out, z + 40, 109 + high], [x - 58 - out, z - 60, 113 + high], [x - 56 - out, z - 130, 116 + high],
    [x - 80 - out, z - 158, 116 + high], [x - 98 - out, z - 128, 116 + high], [x - 70 - out, z - 84, 118 + high], [x - 24, z - 74, 119 + high * 0.7], [x + 26, z - 66, 117 + high * 0.4],
    [x + 64, z - 44, 113.5], [x + 70, z - 12, 109.5], [x + 46, z - 1, 104.2], [x + 20, z, 100], [x + 6, z, 97.6], [x, z]];
}

/** Everyone in the air. Heights are stacked so that no two circuits overlap; scripts/coast_flights.mjs measures the gaps. */
export function createFlights(ground: Ground, sea: number): Flight[] {
  const soar = (from: readonly [number, number], to: readonly [number, number], radius: number, speed: number, asl: number, swing = 2.5): Track =>
    soaringTrack({ from, to, radius, speed, asl, swing }, ground, sea);
  return [
    { id: 'blue', wing: 'solo', phase: 12, track: soar([-1352, -1240], [-1358, -930], 24, 9.4, 138), colors: [0x1f5fc4, 0xf2f3ee, 0x7fd0f2], pattern: 'chevron' },
    { id: 'orange', wing: 'tandem', phase: 40, track: soar([-1356, -1130], [-1350, -850], 27, 10.2, 154), colors: [0xf07a1a, 0xf6f1e4, 0x2a2f36], pattern: 'tips' },
    { id: 'red', wing: 'solo', phase: 3, track: soar([-1350, -1330], [-1356, -1010], 23, 9.1, 170), colors: [0xc9242b, 0xf4f1ea, 0xf0b325], pattern: 'sweep' },
    { id: 'green', wing: 'solo', phase: 55, track: soar([-1336, -900], [-1322, -640], 25, 9.7, 122), colors: [0x4fae3c, 0xf3f0df, 0x1b4f8f], pattern: 'panel' },
    { id: 'gold', wing: 'tandem', phase: 25, track: soar([-1330, -960], [-1318, -620], 28, 10.4, 186), colors: [0xf3c21d, 0x23262d, 0xe4572e], pattern: 'bars' },
    { id: 'white', wing: 'solo', phase: 30, track: soar([-1385, -1570], [-1390, -1260], 24, 9.3, 118), colors: [0xf1efe8, 0xd8322f, 0x23406f], pattern: 'tips' },
    { id: 'teal', wing: 'solo', phase: 8, track: soar([-1400, -830], [-1392, -560], 26, 9.9, 88), colors: [0x14918f, 0xf0ede1, 0xf28c28], pattern: 'chevron' },
    { id: 'launch_a', wing: 'solo', phase: 128, track: launchTrack(circuit(LAUNCH_SPOTS[0], 0), ground, sea, 140), colors: [0x2a7fd6, 0xf08a24, 0xf5f2ea], pattern: 'sweep' },
    { id: 'launch_b', wing: 'solo', phase: 58, track: launchTrack(circuit(LAUNCH_SPOTS[1], 5), ground, sea, 140), colors: [0xb52a6a, 0xf4f0e6, 0x3a2a5c], pattern: 'bars' },
    { id: 'delta_red', wing: 'hang', phase: 20, track: soar([-1372, -1500], [-1360, -820], 38, 13.5, 204, 4), colors: [0xd43a2a, 0xf4f1e8, 0x26407c], pattern: 'panel' },
    { id: 'delta_blue', wing: 'hang', phase: 90, track: soar([-1376, -1300], [-1352, -600], 40, 14.2, 222, 4), colors: [0x2b57a8, 0xf4f1e8, 0xf0b325], pattern: 'panel' },
  ];
}
