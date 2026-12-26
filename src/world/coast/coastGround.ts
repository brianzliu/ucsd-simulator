import type { HighResDem1mGrid } from '../terrain';
import { ORIGIN_ASL_METERS } from '../projection';
import south from './southGround.json';

/** Width over which the coastal tile gives way to the 10 m survey on its landward side. */
const EAST_BLEND_METERS = 110;

let tile: HighResDem1mGrid | null = null;

/** 1 m ground north of the campus DEM, from `public/data/ucsd_dem_coast_north.bin.gz` (scripts/build_coast_dem.py). */
export function setCoastDem(grid: HighResDem1mGrid | null): void {
  tile = grid;
}

/** The coastal tile where it covers a whole mesh cell. */
export function coastDemOver(minX: number, minZ: number, size: number): HighResDem1mGrid | null {
  return tile && minX >= tile.minX && minX + size <= tile.maxX && minZ >= tile.minZ && minZ + size <= tile.maxZ ? tile : null;
}

/** Ground north of the campus DEM. The campus DEM is blended over the shared strip afterwards. */
export function coastGround(x: number, z: number, coarse: number): number {
  if (!tile || z > tile.maxZ || x >= tile.maxX) return coarse;
  const { cols, rows, units } = tile;
  const gx = Math.min(Math.max(x - tile.minX, 0), cols - 1.0001), gz = Math.min(Math.max(z - tile.minZ, 0), rows - 1.0001);
  const c = Math.floor(gx), i = Math.floor(gz) * cols + c, u = gx - c, v = gz - Math.floor(gz);
  const north = units[i] + (units[i + 1] - units[i]) * u, south = units[i + cols] + (units[i + cols + 1] - units[i + cols]) * u;
  const surveyed = (north + (south - north) * v) * 0.02 - ORIGIN_ASL_METERS;
  const t = Math.min(1, (tile.maxX - x) / EAST_BLEND_METERS);
  return coarse + (surveyed - coarse) * t * t * (3 - 2 * t);
}

const southRows = south.rows.map((steps) => { let sum = 0; return Float32Array.from(steps, (step) => (sum += step) / 10 - ORIGIN_ASL_METERS); });
const SOUTH_BLEND_METERS = 40;

/** Ground south of the campus DEM, from `southGround.json` (scripts/build_south_ground.py). The campus DEM is blended over the shared strip afterwards. */
export function southGround(x: number, z: number, coarse: number): number {
  const t = Math.min(1, (z - south.minZ) / SOUTH_BLEND_METERS);
  if (t <= 0) return coarse;
  const gx = Math.min(Math.max((x - south.minX) / south.step, 0), south.cols - 1.0001), gz = Math.min((z - south.minZ) / south.step, southRows.length - 1.0001);
  const c = Math.floor(gx), r = Math.floor(gz), u = gx - c, a = southRows[r], b = southRows[r + 1];
  const north = a[c] + (a[c + 1] - a[c]) * u, surveyed = north + (b[c] + (b[c + 1] - b[c]) * u - north) * (gz - r);
  return coarse + (surveyed - coarse) * t * t * (3 - 2 * t);
}
