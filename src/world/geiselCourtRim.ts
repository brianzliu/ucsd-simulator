import { GEISEL_ENTRANCE_COURT_EDGES } from './geiselSite';

/**
 * The sunken entrance court drops 4-6 m in one step at its glass walls. A regular terrain grid cannot
 * follow that: its triangles climb across the glass as spikes. Grid points near the wall are moved
 * onto two lines instead, one just behind the glass at court level and one under the wall cap at garden
 * level, so the whole step happens inside the wall.
 */
const LOW_LINE = 0.1;   // m behind the glass
const HIGH_LINE = 0.44;
/** The step runs on this far past the head of the glass, behind the planter walls. */
const HEAD = 2.5;
const FRONT = -0.4, SPLIT = 0.3, BACK = 1;

type Point = readonly [number, number];
/** Traces run so that the garden lies on the left of `west` and on the right of `east`. */
const RIMS: ReadonlyArray<{ line: readonly Point[]; side: 1 | -1 }> = [
  { line: GEISEL_ENTRANCE_COURT_EDGES.west, side: 1 },
  { line: GEISEL_ENTRANCE_COURT_EDGES.east, side: -1 },
];

export const COURT_RIM_ZONES = RIMS.flatMap(({ line }) => line.slice(1).map(([bx, bz], i) => {
  const [ax, az] = line[i];
  return { minX: Math.min(ax, bx) - 1, maxX: Math.max(ax, bx) + 1, minZ: Math.min(az, bz) - 1, maxZ: Math.max(az, bz) + 1, step: 0.5 };
}));

/** Where the terrain mesh puts a grid point that lies beside the court wall, or null away from it. */
export function placeAtCourtRim(x: number, z: number, sample: (x: number, z: number) => number): { x: number; y: number; z: number } | null {
  if (x < -14 || x > 31 || z < 39 || z > 70) return null;
  for (const { line, side } of RIMS) {
    let best = Infinity, hit: { x: number; z: number; nx: number; nz: number; behind: number } | null = null;
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1], [bx, bz] = line[i], dx = bx - ax, dz = bz - az, length = Math.hypot(dx, dz);
      const along = ((x - ax) * dx + (z - az) * dz) / length;
      const first = i === 1, last = i === line.length - 1;
      if ((first && along < -HEAD) || (last && along > length)) continue;
      const t = Math.min(length, first ? along : Math.max(0, along)) / length;
      const px = ax + dx * t, pz = az + dz * t, distance = Math.hypot(x - px, z - pz);
      if (distance >= best) continue;
      best = distance;
      const nx = -dz / length * side, nz = dx / length * side;
      hit = { x: px, z: pz, nx, nz, behind: (x - px) * nx + (z - pz) * nz };
    }
    if (!hit || best > BACK) continue;
    const behind = Math.sign(hit.behind) * best;
    if (behind < FRONT) continue;
    const at = (d: number) => [hit.x + hit.nx * d, hit.z + hit.nz * d] as const;
    const high = behind > SPLIT, [mx, mz] = at(high ? HIGH_LINE : LOW_LINE), [sx, sz] = at(high ? 0.8 : -0.5);
    return { x: mx, z: mz, y: sample(sx, sz) };
  }
  return null;
}
