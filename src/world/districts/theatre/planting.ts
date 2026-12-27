import type { AuthoredTree } from '../../foliage';
import { sampleElevation } from '../../terrain';
import type { PlanPoint } from '../facadeKit';
import type { Ring } from '../health/kit';
import grounds from './grounds.json';

export type Ground = 'tile' | 'concrete' | 'lawn' | 'turf' | 'gravel' | 'bed' | 'mulch' | 'aggregate' | 'asphalt' | 'litter';
type Area = { kind: Ground; ring: PlanPoint[] };

/** Outline of a walk of even width, with its corners rounded. */
function band(points: PlanPoint[], width: number): PlanPoint[] {
  let line = points;
  for (let k = 0; k < 2; k++) line = [line[0], ...line.slice(1).flatMap(([x, z], i): PlanPoint[] => { const [px, pz] = line[i]; return [[px * 0.75 + x * 0.25, pz * 0.75 + z * 0.25], [px * 0.25 + x * 0.75, pz * 0.25 + z * 0.75]]; }), line[line.length - 1]];
  const side = (s: number) => line.map(([x, z], i): PlanPoint => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [x - (b[1] - a[1]) / l * width * s, z + (b[0] - a[0]) / l * width * s];
  });
  return [...side(0.5), ...side(-0.5).reverse()];
}

export const AREAS: readonly Area[] = [
  ...grounds.areas as unknown as Area[],
  ...(grounds.walks as unknown as Array<{ kind: Ground; width: number; line: PlanPoint[] }>).map(({ kind, width, line }) => ({ kind, ring: band(line, width) })),
];

/** Plants for understory.ts, in absolute metres. */
export interface BedPlant { x: number; y: number; z: number; kind: 'shrub' | 'strap' | 'boulder'; spread: number; height: number }

/** Bamboo planters around the meditation court: x0, x1, z0, z1. */
export const BAMBOO = [[-522, -519.4, 928, 937.6], [-502.6, -497.4, 925, 929.6], [-489.6, -484, 925, 929.6], [-494, -491.6, 936, 953], [-489, -484.6, 947.4, 953], [-521, -513.6, 948, 953]] as const;

/** Raised planters with bench edges on the plazas: x, z, width, depth. */
export const PLANTERS = [[-409.6, 984, 6, 4], [-405.6, 1001.4, 4.6, 5], [-414, 1009.6, 5, 7.4], [-398, 978, 4, 3], [-432.6, 1006, 9, 4], [-392, 918.4, 6, 4], [-404, 911.6, 7, 3.4], [-378.6, 912.6, 6.4, 3]] as const;

const inside = ([x, z]: PlanPoint, ring: Ring) => ring.reduce((hit, [ax, az], i) => {
  const [bx, bz] = ring[(i + 1) % ring.length];
  return (az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax ? !hit : hit;
}, false);

/** Shrubs, grasses, boulders and bamboo in the Eighth College beds. */
export function theatreBeds(): BedPlant[] {
  const out: BedPlant[] = [];
  AREAS.forEach(({ kind, ring }, seed) => {
    if (kind !== 'bed' && kind !== 'mulch') return;
    const xs = ring.map((q) => q[0]), zs = ring.map((q) => q[1]), step = kind === 'mulch' ? 1.7 : 1.3;
    let i = seed * 17;
    for (let x = Math.min(...xs) + 0.5; x < Math.max(...xs); x += step) for (let z = Math.min(...zs) + 0.5; z < Math.max(...zs); z += step, i++) {
      const q: PlanPoint = [x + ((i * 37) % 9 - 4) * 0.13, z + ((i * 53) % 9 - 4) * 0.13], k = (i * 29) % 13, size = 0.75 + ((i * 41) % 10) * 0.05;
      if (k === 0 || !inside(q, ring)) continue;
      out.push({ x: q[0], y: sampleElevation(...q as [number, number]) + 0.12, z: q[1], kind: k === 5 && x < -385 ? 'boulder' : k % 3 ? 'strap' : 'shrub', spread: size, height: size });
    }
  });
  for (const [x, z, w, d] of PLANTERS) for (let i = 0; i < w * 2; i++) {
    const height = 0.7 + (i % 4) * 0.12;
    out.push({ x: x - w / 2 + 0.6 + (i / 2) * (w - 1.2) / w, y: sampleElevation(x, z) + 0.5, z: z + ((i * 7) % 5 - 2) * d * 0.16, kind: i % 3 ? 'strap' : 'shrub', spread: height, height });
  }
  BAMBOO.forEach(([x0, x1, z0, z1], n) => {
    let i = n * 11;
    for (let x = x0 + 0.3; x < x1; x += 1.15) for (let z = z0 + 0.3; z < z1; z += 1.35, i++) {
      for (const [lift, tall] of [[0, 3.6], [1.6, 3.4]] as const) out.push({ x: x + (i * 5 % 3 - 1) * 0.25, y: sampleElevation(x, z) + lift, z, kind: 'strap', spread: 0.55 + (i % 3) * 0.12, height: tall * (0.6 + ((i * 31) % 7) * 0.1) });
    }
  });
  return out;
}

const elms: readonly PlanPoint[] = [
  [-480, 862], [-470, 874], [-458, 872], [-440, 861], [-462, 860], [-477, 1003], [-452, 1002], [-446, 996], [-408, 1009], [-411, 984], [-405, 1002], [-399, 978],
  [-389, 990], [-382, 978], [-374, 968], [-366, 960], [-432, 903], [-427, 911], [-433, 922], [-437, 941], [-430, 938], [-404, 912], [-392, 918], [-398, 921], [-378, 912],
  [-460, 948], [-452, 942], [-464, 983], [-492, 984], [-487, 988], [-426, 870], [-437, 878], [-415, 922],
];

/** Staked young gums along the theatre walks, as in the photographs of the grove. */
export const SAPLINGS: readonly PlanPoint[] = [[-365, 1009.6], [-361.4, 1014], [-355.6, 1017.4], [-351, 1022.6], [-359, 1026], [-344.6, 1028.6], [-352.8, 1031.6], [-339, 1032.6], [-365.6, 1033.4], [-228.6, 989.6], [-233, 997], [-227.4, 1003.4], [-231.4, 1009], [-254.4, 1045], [-245, 1036.6]];

/** Young street and garden trees of the college, placed from the aerial. */
export const THEATRE_TREES: AuthoredTree[] = [
  ...elms.map(([x, z], i): AuthoredTree => ({ x, z, species: i % 3 ? 'chinese_elm' : 'brisbane_box', heightM: 5 + (i * 7) % 4 * 0.7 })),
  ...([[-243, 1080], [-240, 1087], [-236, 1068], [-231, 1090]] as const).map(([x, z], i): AuthoredTree => ({ x, z, species: 'mexican_fan_palm', heightM: 7 + i })),
  ...([[-356.8, 1085.4], [-366, 1093.6], [-361.6, 1088.6]] as const).map(([x, z], i): AuthoredTree => ({ x, z, species: 'coral_tree', heightM: 6.4 + i * 0.5 })),
  ...SAPLINGS.map(([x, z], i): AuthoredTree => ({ x, z, species: 'lemon_scented_gum', heightM: 2.9 + (i * 5) % 4 * 0.35 })),
];
