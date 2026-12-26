/** Ground shapes and movements the gait is judged on. Everyone sets off along +Z. */
import type { Scene } from './gaitBench';

export type Leg = [seconds: number, speed: number, turnRate: number];

const stairs = (rise: number, run: number, from = 1.5) => (_x: number, z: number): number => Math.min(40, Math.max(0, Math.floor((z - from) / run) + 1)) * rise;

export const SHAPES = {
  flat: () => 0,
  /** Rise and tread in metres. Most campus flights are near 0.16 by 0.29. */
  up: stairs(0.16, 0.29),
  down: stairs(-0.16, 0.29),
  steepUp: stairs(0.18, 0.26),
  steepDown: stairs(-0.18, 0.26),
  wideUp: stairs(0.13, 0.42),
  wideDown: stairs(-0.13, 0.42),
  /** Plaza steps, each deeper than a short stride. */
  deepUp: stairs(0.19, 0.63),
  deepDown: stairs(-0.19, 0.63),
  /** Three steps, a landing, three steps. */
  landing: (x: number, z: number): number => { const k = Math.floor((z - 1.5) / 0.3) + 1; return 0.16 * (k <= 0 ? 0 : k <= 3 ? k : k <= 9 ? 3 : Math.min(6, k - 6)) + x * 0; },
  /** The same flight crossed at an angle. */
  skewUp: (x: number, z: number): number => stairs(0.16, 0.29)(0, z * 0.87 + x * 0.5),
  rampUp: (_x: number, z: number): number => 0.083 * z,
  slopeUp: (_x: number, z: number): number => 0.2 * z,
  slopeDown: (_x: number, z: number): number => -0.2 * z,
  kerb: (_x: number, z: number): number => (z > 3 && z < 6 ? 0.15 : 0),
} as const;
export type Shape = keyof typeof SHAPES;

const steady = (name: string, speed: number, ground: Shape = 'flat', seconds = 5): Scene => ({ name, path: [[seconds, speed, 0]], ground });

export const SCENES: Scene[] = [
  steady('stroll', 0.9), steady('walk', 1.4), steady('brisk', 2.2), steady('jog', 3.4), steady('run', 4.5), steady('sprint', 7),
  steady('up slow', 0.55, 'up', 7), steady('up', 0.8, 'up', 6), steady('up fast', 1.2, 'up'), steady('up run', 2.3, 'up', 4), steady('up steep', 0.7, 'steepUp', 6), steady('up wide', 0.9, 'wideUp', 6),
  steady('down slow', 0.55, 'down', 7), steady('down', 0.8, 'down', 6), steady('down fast', 1.1, 'down'), steady('down run', 2.2, 'down', 4), steady('down steep', 0.7, 'steepDown', 6), steady('down wide', 0.9, 'wideDown', 6),
  steady('up deep', 1.1, 'deepUp', 6), steady('down deep', 1.1, 'deepDown', 6), steady('down deep run', 2.6, 'deepDown', 4), steady('down deep sprint', 4, 'deepDown', 3),
  steady('landing', 0.8, 'landing', 6), steady('skew', 0.8, 'skewUp', 6), steady('kerb', 1.4, 'kerb'),
  steady('ramp', 1.4, 'rampUp'), steady('slope up', 1.3, 'slopeUp'), steady('slope down', 1.3, 'slopeDown'),
  { name: 'start stop', path: [[0.6, 0, 0], [2, 2.2, 0], [1.2, 0, 0], [1.2, 1.4, 0], [1, 0, 0]], settle: 0.3 },
  { name: 'turning', path: [[1.5, 1.4, 0], [2, 1.4, 1.6], [2, 1.4, -1.6]] },
  { name: 'on the spot', path: [[0.5, 0, 0], [1.2, 0, 2.6], [1, 0, 0], [1, 0, -3]], settle: 0.3 },
  { name: 'jump', path: [[1.5, 2.2, 0], [2, 2.2, 0], [1, 0, 0]], jumps: [1.6], settle: 1 },
];
