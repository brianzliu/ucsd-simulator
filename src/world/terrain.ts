import { buildTerrainGeometries } from './terrainGeometry';
import { createTerrainMaterial } from './terrainMaterial';
import * as THREE from 'three';
import type { UcsdTextureSet } from '../engine/textures';
import { createOcean } from './ocean';
import { OCEAN_Y, beachProfile } from './shoreline';
import { coastDemOver, coastGround, southGround } from './coast/coastGround';
import { ORIGIN_ASL_METERS } from './projection';
import { DEM_ELEVATIONS_REL, DEM_GRID } from './terrainData';
import { PILOT_TERRAIN_PATCHES, PILOT_TERRAIN_STEP } from './pilotTerrainData';
import { getRecipeTerrainPads } from './terrainPads';
import { roadNetwork } from './roadNetwork';
import { sunGodGroundDip, sunGodSiteOver } from './sunGod/cover';
import { applySculpt, resetSculptCache, sculptDetailZones } from './terrainSculpt';
import { geoToWorld } from './projection';
import { recipeRegistry } from './buildingPipeline/recipe';
import { COURT_RIM_ZONES, placeAtCourtRim } from './geiselCourtRim';
import { GEISEL_APPROACH_RECIPE, GEISEL_CENTER, GEISEL_GARDEN_WALKS, GEISEL_LIBRARY_WALK_STAIRS } from './geiselSite';

export { OCEAN_Y };

/** Terrain & coastal parameters aligned with map-agents/resources/build_config.json */
const DEFAULT_MESH_SIZE_METERS = 4200;
const DEFAULT_MESH_SEGMENTS = 360;
const LANDMARK_PLATEAU_BLEND_RADIUS = 26;
const COASTAL_TRANSITION_X = -1420;
const SEABED_DEPTH_METERS = 18;

const geiselCenter = geoToWorld(GEISEL_CENTER);
const geiselCourtWalls = [...recipeRegistry.geisel.recipe.parts, ...GEISEL_APPROACH_RECIPE.parts]
  .filter(({ id }) => /^(light|entrance)-court-.*-glass$/.test(id))
  .map(({ id, position, size, yaw = 0 }) => {
    const [x, bottom, z] = position!;
    const angle = yaw * Math.PI / 180;
    const tx = Math.cos(angle);
    const tz = -Math.sin(angle);
    const entrance = id.startsWith('entrance-court-');
    const outward = Math.sign(entrance ? -tz * x : -tz * x + tx * z);
    return {
      x: geiselCenter.x + x, z: geiselCenter.z + z,
      tx, tz, nx: -tz * outward, nz: tx * outward,
      halfLength: size[0] / 2, bottom, rim: bottom + size[1] + (entrance ? 0.12 : 0.35),
      entrance,
    };
  });

export interface HighResDem1mGrid {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  cols: number;
  rows: number;
  originAslMm: number;
  units: Int16Array;
}

let highResDem1m: HighResDem1mGrid | null = null;

export function setHighResDem1m(grid: HighResDem1mGrid | null): void {
  highResDem1m = grid;
  // Sculpt features that anchor to 'dem' cache the survey height at their centre.
  resetSculptCache();
}

export function hasHighResDem1m(): boolean {
  return highResDem1m !== null;
}

/** Undoes the row-wise differences in place, so the grid takes over the buffer. */
export function decodeDem1mBuffer(buffer: ArrayBuffer): HighResDem1mGrid {
  const view = new DataView(buffer);
  const magic = String.fromCharCode(
    view.getUint8(0),
    view.getUint8(1),
    view.getUint8(2),
    view.getUint8(3)
  );
  if (magic !== 'UDM2') {
    throw new Error(`Unsupported 1m DEM format: ${magic}`);
  }
  const minX = view.getInt32(4, true);
  const maxX = view.getInt32(8, true);
  const minZ = view.getInt32(12, true);
  const maxZ = view.getInt32(16, true);
  const cols = view.getUint32(20, true);
  const rows = view.getUint32(24, true);
  const originAslMm = view.getInt32(28, true);

  const units = new Int16Array(buffer, 32, cols * rows);
  for (let r = 0; r < rows; r++) {
    const rowOff = r * cols;
    let acc = 0;
    for (let c = 0; c < cols; c++) {
      acc += units[rowOff + c];
      units[rowOff + c] = acc;
    }
  }

  return { minX, maxX, minZ, maxZ, cols, rows, originAslMm, units };
}

function sampleDem1mBilinear(grid: HighResDem1mGrid, x: number, z: number): number {
  const gx = clamp(x - grid.minX, 0, grid.cols - 1.0001);
  const gz = clamp(z - grid.minZ, 0, grid.rows - 1.0001);
  const ix = Math.floor(gx);
  const iz = Math.floor(gz);
  const fx = gx - ix;
  const fz = gz - iz;
  const row0 = iz * grid.cols;
  const row1 = (iz + 1) * grid.cols;
  const u = grid.units;
  const north = lerp(u[row0 + ix], u[row0 + ix + 1], fx);
  const south = lerp(u[row1 + ix], u[row1 + ix + 1], fx);
  return lerp(north, south, fz) * 0.02 - ORIGIN_ASL_METERS;
}

const TERRAIN_CENTER_X = -450;
const TERRAIN_CENTER_Z = 250;

const DEM_STEP_X = (DEM_GRID.maxX - DEM_GRID.minX) / (DEM_GRID.cols - 1);
const DEM_STEP_Z = (DEM_GRID.maxZ - DEM_GRID.minZ) / (DEM_GRID.rows - 1);

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Deterministic 2D hash in [0, 1] */
function hash2D(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/** Smooth 2D value noise in [-1, 1] */
function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;

  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);

  const v = lerp(lerp(a, b, ux), lerp(c, d, ux), uz);
  return v * 2 - 1;
}

/** Multi-octave deterministic fBm noise in roughly [-1, 1] */
function fbm2D(x: number, z: number, octaves = 3): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise2D(x * freq, z * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

/**
 * Smooth bilinear interpolation over the real USGS NED 10m DEM grid (relative to Geisel origin).
 * Clamps smoothly to the grid boundaries for coordinates outside [minX, maxX] x [minZ, maxZ].
 */
function sampleDemBilinear(x: number, z: number): number {
  const cx = clamp(x, DEM_GRID.minX, DEM_GRID.maxX);
  const cz = clamp(z, DEM_GRID.minZ, DEM_GRID.maxZ);

  const gx = (cx - DEM_GRID.minX) / DEM_STEP_X;
  const gz = (cz - DEM_GRID.minZ) / DEM_STEP_Z;

  const ix = clamp(Math.floor(gx), 0, DEM_GRID.cols - 2);
  const iz = clamp(Math.floor(gz), 0, DEM_GRID.rows - 2);
  const fx = clamp(gx - ix, 0, 1);
  const fz = clamp(gz - iz, 0, 1);

  const row0 = iz * DEM_GRID.cols;
  const row1 = (iz + 1) * DEM_GRID.cols;

  const v00 = DEM_ELEVATIONS_REL[row0 + ix];
  const v10 = DEM_ELEVATIONS_REL[row0 + ix + 1];
  const v01 = DEM_ELEVATIONS_REL[row1 + ix];
  const v11 = DEM_ELEVATIONS_REL[row1 + ix + 1];

  return lerp(lerp(v00, v10, fx), lerp(v01, v11, fx), fz);
}

/**
 * Continuous 1:1 ground heightfield in meters relative to Geisel ground plaza
 * (y = 0 = 112.608m ASL, OCEAN_Y = -112.608m), derived from USGS NED 10m DEM.
 */
export function sampleSurveyElevation(x: number, z: number): number {
  let y = southGround(x, z, coastGround(x, z, sampleDemBilinear(x, z)));
  if (highResDem1m) {
    const edgeDist = Math.min(
      x - highResDem1m.minX,
      highResDem1m.maxX - x,
      z - highResDem1m.minZ,
      highResDem1m.maxZ - z
    );
    if (edgeDist > 0) {
      const y1m = sampleDem1mBilinear(highResDem1m, x, z);
      y = lerp(y, y1m, smoothstep(0, 12, edgeDist));
    }
  }

  const beach = beachProfile(x, z);
  if (beach !== null && x >= DEM_GRID.minX) return Math.min(y, beach);

  // Smooth extrapolation west of the DEM coastal shelf down to the Pacific seabed
  if (x < DEM_GRID.minX) {
    const offshoreT = smoothstep(DEM_GRID.minX, DEM_GRID.minX - 260, x);
    const seabedRipple = fbm2D(x * 0.012, z * 0.012, 2) * 1.1 * offshoreT;
    y = lerp(OCEAN_Y - 3.5, OCEAN_Y - SEABED_DEPTH_METERS, offshoreT) + seabedRipple;
  } else if (x < COASTAL_TRANSITION_X && y <= OCEAN_Y + 0.05) {
    // Nearshore submerged shelf where NED 10m reports 0m ASL ocean water:
    // depress gently below OCEAN_Y to prevent Z-fighting and enable ocean wading/swimming
    const shelfT = smoothstep(COASTAL_TRANSITION_X, DEM_GRID.minX, x);
    y = OCEAN_Y - 0.35 - 3.15 * shelfT;
  } else if (x > DEM_GRID.maxX) {
    // Gentle continuous extrapolation east of the DEM grid
    const eastT = smoothstep(DEM_GRID.maxX, DEM_GRID.maxX + 300, x);
    y += fbm2D(x * 0.002 + 1.7, z * 0.002 - 2.3, 2) * 1.4 * eastT;
  }

  for (const patch of PILOT_TERRAIN_PATCHES) {
    const edgeDistance = Math.min(x - patch.minX, patch.maxX - x, z - patch.minZ, patch.maxZ - z);
    if (edgeDistance <= 0) continue;
    const fx = (x - patch.minX) / PILOT_TERRAIN_STEP;
    const fz = (z - patch.minZ) / PILOT_TERRAIN_STEP;
    const col = Math.min(Math.floor(fx), patch.cols - 2);
    const row = Math.min(Math.floor(fz), patch.rows - 2);
    const i = row * patch.cols + col;
    const heights = patch.aslCentimeters;
    const north = lerp(heights[i], heights[i + 1], fx - col);
    const south = lerp(heights[i + patch.cols], heights[i + patch.cols + 1], fx - col);
    const surveyY = lerp(north, south, fz - row) / 100 - ORIGIN_ASL_METERS;
    y = lerp(y, surveyY, smoothstep(0, 16, edgeDistance));
    break;
  }

  // The DEM interpolates across the tower and drops into the light courts at
  // Library Walk. Keep the tower datum and fit the entrance approach between
  // the modeled threshold and the surveyed paving at z=58.
  const geiselForum = (1 - smoothstep(22, 37, Math.abs(x - geiselCenter.x))) *
    (1 - smoothstep(25, 33, Math.abs(z - geiselCenter.z)));
  y = lerp(y, 0, geiselForum);
  if (x > -58 && x < 69 && z > -44 && z < 73) {
    // Recover the sharp section the bare-earth raster interpolates at each
    // curtain wall. The outer bank covers the buried wing, and the court
    // on the tower side stays open to the bottom of the glazing.
    let weight = 0;
    let target = 0;
    for (const wall of geiselCourtWalls) {
      const dx = x - wall.x;
      const dz = z - wall.z;
      const along = Math.abs(dx * wall.tx + dz * wall.tz);
      const outward = dx * wall.nx + dz * wall.nz;
      const end = 1 - smoothstep(wall.halfLength - 0.25, wall.halfLength + 1.5, along);
      const blend = wall.entrance ? (outward >= 0 ? 5.5 : 2.4) : (outward >= 0 ? 9 : 6);
      const mask = end * (1 - smoothstep(2.2, blend, Math.abs(outward)));
      if (mask <= 0) continue;
      // Put the steep transition behind the glass plane so heightfield
      // triangles cannot climb up the front of the curtain wall.
      // Allow a full terrain cell behind the entrance glazing before climbing to the rim.
      const bank = wall.entrance ? smoothstep(1.4, 2.7, outward) : smoothstep(0.25, 1.55, outward);
      target += lerp(wall.bottom, wall.rim, bank) * mask;
      weight += mask;
    }
    if (weight > 0) y = lerp(y, target / weight, Math.min(1, weight));
  }
  if (z > 26 && z < 96) {
    // The main entrance passage is paved between the wing walls. Its
    // surveyed grades also keep the passage open when the 1 m raster is
    // unavailable, since the coarse DEM interpolates across the two banks.
    const width = lerp(4.75, 8.3, smoothstep(57, 82, z));
    const passage = (1 - smoothstep(width, width + 1.1, Math.abs(x - 5.7))) *
      smoothstep(26, 32, z) * (1 - smoothstep(88, 96, z));
    const lowerY = z <= 58 ? Math.max(0, z - 34) * (1.63 / 24) : 1.63 + (z - 58) * 0.038;
    y = lerp(y, lowerY, passage);
  }
  // The bare-earth raster interpolates across the southern bridges. Clear
  // their modeled treads and decks while retaining the grade of the banks.
  if (z > 31 && z < 50) {
    const crossingX = Math.min(Math.abs(x + 14.7), Math.abs(x - 30.5));
    const crossingWidth = lerp(5.6, 2.35, smoothstep(34, 36, z));
    const corridor = (1 - smoothstep(crossingWidth, crossingWidth + 0.9, crossingX)) *
      smoothstep(31, 33, z) * (1 - smoothstep(42.5, 50, z));
    const deckY = lerp(5.4, 6.58, clamp((z - 35.85) / 2.7, 0, 1));
    y = lerp(y, Math.min(y, deckY - 0.19), corridor);
  }
  if (z >= 42 && z <= 87 && x >= -17 && x <= 33) {
    for (const side of ['west', 'east'] as const) {
      const walk = GEISEL_GARDEN_WALKS[side];
      const stair = GEISEL_LIBRARY_WALK_STAIRS[side];
      for (let i = 1; i < walk.length; i++) {
        const [ax, az] = walk[i - 1];
        const [bx, bz] = walk[i];
        if (z < az || z > bz) continue;
        const cx = lerp(ax, bx, (z - az) / (bz - az));
        const pathY = lerp(6.54, stair.highY, smoothstep(64, 72, z));
        const mask = (1 - smoothstep(1.3, 3.1, Math.abs(x - cx))) * smoothstep(42, 44, z);
        y = lerp(y, pathY, mask);
        break;
      }
      if (z >= 71.5) {
        const t = clamp((z - stair.top[1]) / (stair.foot[1] - stair.top[1]), 0, 1);
        const cx = lerp(stair.top[0], stair.foot[0], t);
        const stairY = lerp(stair.highY, stair.lowY, t);
        const mask = (1 - smoothstep(1.48, 3.05, Math.abs(x - cx))) *
          smoothstep(71.5, 72.05, z) * (1 - smoothstep(85.5, 87, z));
        const bedding = stairY - 0.21 * (1 - smoothstep(81.6, 83.1, z));
        y = lerp(y, bedding, mask);
      }
    }
  }
  if (x >= 53 && x <= 83 && z >= 6 && z <= 21) {
    // LiDAR puts the snake's neck and adjoining east bank on the same
    // terrace grade as the bridge. Reconstruct that narrow shelf where
    // the coarse raster otherwise puts the slate below the deck.
    const crossingZ = x <= 68.8 ? lerp(15.1, 11.9, smoothstep(56.9, 68.8, x))
      : lerp(11.9, 13.6, smoothstep(68.8, 82.8, x));
    const shelf = (1 - smoothstep(2.3, 5.1, Math.abs(z - crossingZ))) *
      smoothstep(53, 58, x) * (1 - smoothstep(77, 83, x));
    const grade = lerp(6.65, 6.96, smoothstep(57, 69, x));
    y = lerp(y, grade, shelf);
  }

  // The ground raster crosses plaza ledges and stairs. Keep the pedestrian
  // approach and lower court continuous where the modeled stairs take over.
  const priceCourtInset = Math.min(x - 30, 89 - x, z - 138, 181 - z);
  if (priceCourtInset > 0) {
    const plazaGrade = lerp(2.25, -0.12, smoothstep(30, 53, x));
    y = lerp(y, plazaGrade, smoothstep(0, 5, priceCourtInset));
  }
  return y;
}

const sculptContext = {
  survey: sampleSurveyElevation,
  dem10: sampleDemBilinear,
};

/**
 * Ground height with the declarative sculpt layer (`terrainSculpt.json`) applied on top of the
 * survey ground. Add landform edits there, not here.
 */
export function sampleBaseElevation(x: number, z: number): number {
  return applySculpt(x, z, sampleSurveyElevation(x, z), sculptContext);
}

/** Final ground: survey, sculpt features, recipe pads, then the graded road surfaces. */
export function sampleElevation(x: number, z: number): number {
  const ground = sampleUngradedElevation(x, z);
  return roadNetwork()?.grade(x, z, ground) ?? ground;
}

/** Ground before roads are graded into it; what the road profiles are fitted to. */
export function sampleUngradedElevation(x: number, z: number): number {
  const ground = sampleBaseElevation(x, z);
  let weight = 0;
  let elevation = 0;
  for (const pad of getRecipeTerrainPads()) {
    const dx = x - pad.cx;
    const dz = z - pad.cz;
    const lx = dx * pad.cos - dz * pad.sin;
    const lz = dx * pad.sin + dz * pad.cos;
    const distance = Math.hypot(Math.max(0, Math.abs(lx) - pad.coreRx),
      Math.max(0, Math.abs(lz) - pad.coreRz));
    const mask = (1 - smoothstep(0, LANDMARK_PLATEAU_BLEND_RADIUS, distance)) * pad.strength;
    weight += mask;
    elevation += mask * pad.elevation;
  }
  return weight ? lerp(ground, elevation / weight, Math.min(1, weight)) : ground;
}


/**
 * Computes unit terrain surface normal via central finite differences.
 */
export function sampleTerrainNormal(x: number, z: number, out = { x: 0, y: 1, z: 0 }): { x: number; y: number; z: number } {
  const eps = 0.75;
  const hL = sampleElevation(x - eps, z);
  const hR = sampleElevation(x + eps, z);
  const hD = sampleElevation(x, z - eps);
  const hU = sampleElevation(x, z + eps);

  const nx = (hL - hR) / (2 * eps);
  const ny = 1.0;
  const nz = (hD - hU) / (2 * eps);
  const len = Math.hypot(nx, ny, nz) || 1;

  out.x = nx / len;
  out.y = ny / len;
  out.z = nz / len;
  return out;
}

/**
 * Terrain mesh resolution is chosen per cell. Each 16 m cell splits in four until it follows the
 * 1 m DEM, down to 1 m, or 0.5 m where a sculpt feature asks for it. Ground drawn too high buries paving and planting laid on it, so that side of the
 * tolerance is tighter around roads and walks; wild canyon and bluff get the looser one both ways. Flat plazas and mesa tops therefore get big
 * cheap triangles, while ravines, bluffs, berms and stair banks keep the lidar relief without anyone
 * listing zones by hand. Next to roads and walks the test is stricter: the ground has to stay under the
 * pavement and meet its edges (`pavementNeedsSplit`).
 */
const MESH_ABOVE_METERS = 0.12;
const MESH_BELOW_METERS = 0.35;
const PAVEMENT_CLEARANCE = 0.012;
const VERGE_ERROR_METERS = 0.12;

/**
 * Zones that RAISE resolution further where the ground carries hand-fitted geometry the DEM cannot
 * describe (Geisel light courts and entrance passage, Price Center plaza grades, recipe grounds).
 * For new work prefer a sculpt feature's `detail` field in `terrainSculpt.json`.
 */
const HAND_DETAIL_ZONES = [
  { minX: -560, maxX: -276, minZ: 23, maxZ: 170, step: 1 },
  { minX: -358, maxX: -212, minZ: -323, maxZ: -142, step: 1 },
  { minX: -283, maxX: -237, minZ: -535, maxZ: -409, step: 1 },
  { minX: -494, maxX: -285, minZ: -875, maxZ: -763, step: 1 },
  { minX: -55, maxX: 134, minZ: -46, maxZ: 92, step: 1 },
  { minX: 136, maxX: 416, minZ: -131, maxZ: 114, step: 2 },
  { minX: -1345, maxX: -1222, minZ: -1075, maxZ: -822, step: 2 }, // gliderport lawn and lookout
];

type Cell = { minX: number; minZ: number; size: number };

/** Whether the bilinear patch over a cell strays from the measured 1 m DEM. Null where the DEM ends. */
function demNeedsSplit({ minX, minZ, size }: Cell): boolean | null {
  const dem = coastDemOver(minX, minZ, size) ?? highResDem1m;
  if (!dem || minX < dem.minX || minX + size > dem.maxX || minZ < dem.minZ || minZ + size > dem.maxZ) return null;
  const x0 = Math.round(minX - dem.minX), z0 = Math.round(minZ - dem.minZ), n = Math.round(size);
  const { units, cols, rows } = dem;
  const developed = roadNetwork()?.touches(minX, minZ, minX + size, minZ + size) ?? true;
  const above = (developed ? MESH_ABOVE_METERS : MESH_BELOW_METERS) / 0.02, below = -MESH_BELOW_METERS / 0.02; // raster units are 2 cm
  const at = (i: number, j: number) => units[Math.min(rows - 1, z0 + j) * cols + Math.min(cols - 1, x0 + i)];
  const a = at(0, 0), b = at(n, 0), c = at(0, n), d = at(n, n);
  for (let j = 0; j <= n; j++) {
    const v = j / n, west = a + (c - a) * v, east = b + (d - b) * v;
    for (let i = 0; i <= n; i++) {
      const error = west + (east - west) * i / n - at(i, j);
      if (error > above || error < below) return true;
    }
  }
  return false;
}

/** Whether a cell's triangles would cover pavement, or leave a step beside it. */
function pavementNeedsSplit({ minX, minZ, size }: Cell): boolean {
  const roads = roadNetwork();
  if (!roads?.touches(minX, minZ, minX + size, minZ + size)) return false;
  const corner = (x: number, z: number) => sampleElevation(x, z) - roads.bedAt(x, z);
  let a = NaN, b = 0, c = 0, d = 0;
  for (let z = minZ; z <= minZ + size; z++) {
    for (let x = minX; x <= minX + size; x++) {
      const cover = roads.coverAt(x, z);
      if (cover < 0) continue;
      if (Number.isNaN(a)) {
        a = corner(minX, minZ); b = corner(minX + size, minZ); c = corner(minX, minZ + size); d = corner(minX + size, minZ + size);
      }
      const u = (x - minX) / size, v = (z - minZ) / size;
      // Both ways of cutting the cell into triangles; the mesh picks one of them.
      const one = u > v ? a + (b - a) * u + (d - b) * v : a + (c - a) * v + (d - c) * u;
      const two = u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
      const ground = sampleElevation(x, z);
      if (Math.max(one, two) > ground + (cover ? -PAVEMENT_CLEARANCE : VERGE_ERROR_METERS)) return true;
      if (!cover && Math.min(one, two) < ground - roads.bedAt(x, z) - VERGE_ERROR_METERS) return true;
    }
  }
  return false;
}

/**
 * Generates the 1:1 UCSD coastal terrain mesh, shaded by terrainMaterial.ts, and the Pacific Ocean surface
 * with an animated NDWI shoreline surf shader when running in a browser context.
 */
export function createTerrainMesh(
  sizeMeters = DEFAULT_MESH_SIZE_METERS,
  segments = DEFAULT_MESH_SEGMENTS,
  _textures?: UcsdTextureSet,
  animatedCallbacks?: Array<(t: number) => void>
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'ucsd_terrain_group';

  const bounds = {
    minX: TERRAIN_CENTER_X - sizeMeters / 2, maxX: TERRAIN_CENTER_X + sizeMeters / 2,
    minZ: TERRAIN_CENTER_Z - sizeMeters / 2, maxZ: TERRAIN_CENTER_Z + sizeMeters / 2,
  };
  const baseStep = Math.max(1, sizeMeters / segments);
  const zones = [
    ...HAND_DETAIL_ZONES,
    ...PILOT_TERRAIN_PATCHES.map((patch) => ({ ...patch, step: PILOT_TERRAIN_STEP })),
    ...getRecipeTerrainPads().map((pad) => ({
      minX: pad.cx - Math.hypot(pad.coreRx, pad.coreRz),
      maxX: pad.cx + Math.hypot(pad.coreRx, pad.coreRz),
      minZ: pad.cz - Math.hypot(pad.coreRx, pad.coreRz),
      maxZ: pad.cz + Math.hypot(pad.coreRx, pad.coreRz), step: 2,
    })),
    ...sculptDetailZones(),
    ...COURT_RIM_ZONES,
  ];
  const drawnGround = (x: number, z: number) => sampleElevation(x, z) - Math.max(roadNetwork()?.bedAt(x, z) ?? 0, sunGodGroundDip(x, z));
  const slope = { x: 0, y: 1, z: 0 };
  const geometries = buildTerrainGeometries({
    bounds, normal: (x, z) => sampleTerrainNormal(x, z, slope),
    sample: drawnGround,
    place: (x, z) => placeAtCourtRim(x, z, drawnGround),
    splits(cell) {
      const { minX, minZ, size } = cell;
      if (zones.some((zone) => size > zone.step * 1.01 && minX < zone.maxX && minX + size > zone.minX &&
        minZ < zone.maxZ && minZ + size > zone.minZ)) return true;
      // The DEM and pavement tests are sampled every metre; only a detail zone asks for finer cells.
      if (size < 1.01) return false;
      // Below the drawn ground of the Sun God site the terrain is out of sight, so only its edge needs care.
      const site = sunGodSiteOver(minX, minZ, size);
      if (site === 'edge') return true;
      if (site === 'inside') return demNeedsSplit(cell) ?? false;
      // Off the 1 m DEM (open ocean, far east) a coarse base grid is all the 10 m survey supports.
      return (demNeedsSplit(cell) ?? size > baseStep) || pavementNeedsSplit(cell);
    },
  });

  const satMinX = TERRAIN_CENTER_X - DEFAULT_MESH_SIZE_METERS * 0.5;
  const satMinZ = TERRAIN_CENTER_Z - DEFAULT_MESH_SIZE_METERS * 0.5;
  const fallbackWhite = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  fallbackWhite.needsUpdate = true;
  const { material: terrainMat, uniforms: groundUniforms, textures: extraDisposableTextures } =
    createTerrainMaterial(OCEAN_Y, { minX: satMinX, minZ: satMinZ, span: DEFAULT_MESH_SIZE_METERS });
  extraDisposableTextures.push(fallbackWhite);

  const ground = new THREE.Group();
  ground.name = 'ucsd_terrain_mesh';
  for (const geometry of geometries) {
    const mesh = new THREE.Mesh(geometry, terrainMat);
    mesh.receiveShadow = true;
    // Last, so that its costly shader runs only where nothing stands in front.
    mesh.renderOrder = 1;
    ground.add(mesh);
  }
  ground.children[0].userData.extraDisposableTextures = extraDisposableTextures;
  ground.userData.groundUniforms = groundUniforms;
  group.add(ground);

  group.add(createOcean(sampleElevation, animatedCallbacks));

  return group;
}
