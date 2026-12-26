/**
 * Declarative terrain sculpt layer.
 *
 * The ground is the USGS 1 m bare-earth DEM (plus a few hand-fitted corrections in terrain.ts).
 * Everything an author or agent wants to CHANGE about that ground lives in `terrainSculpt.json` as a
 * list of features, applied on top of the survey ground in `sampleBaseElevation`. Because physics,
 * foliage, paths, props and the terrain mesh all read the same heightfield, a feature shows up
 * everywhere at once. No TypeScript edit is needed to add one.
 *
 * Coordinates are 1:1 ENU metres (+X east, +Z south, y up from the Geisel plaza). Features are applied
 * in file order after all `plateau` features (which are blended together first). Use
 * `node scripts/terrain_sculpt.mjs probe|profile|map|validate` to inspect your work.
 *
 * Feature ops (all take `id`, optional `note`, optional `detail` = finest mesh spacing in metres
 * wanted under the feature, default 2; use 1 for sharp edges like stair banks or walls):
 *
 *  - `pad`      flat or gently graded shelf. `center`, `halfSize:[hx,hz]`, `yawDeg?`, `shape?: 'rect'|'ellipse'`,
 *               `y: number | 'dem' | 'dem10'`, `grade?:[dy/dx, dy/dz]` (m per m, world axes, applied around
 *               `center`), `blend` (m of smooth falloff outside the core), `strength?` 0..1.
 *  - `polygon`  flatten or plane-fit an arbitrary footprint. `ring:[[x,z],...]`, `y: number | 'dem' |
 *               {plane:[[x,z,y],[x,z,y],[x,z,y]]}`, `blend`, `strength?`.
 *  - `corridor` grade along a centreline (road, walk, stair bank, swale). `points:[[x,z,y?],...]`; a missing
 *               y takes the survey ground at that vertex. `halfWidth`, `blend`, `strength?`. Heights are
 *               linearly interpolated along the line, which removes cross-slope across the width.
 *  - `mound`    add (or with negative `height`, dig) a smooth bump or basin. `center`, `radii:[rx,rz]`,
 *               `yawDeg?`, `height`, `shape?: 'cosine'|'gaussian'`.
 *  - `plateau`  legacy elliptical foundation (`center`, `coreRx`, `coreRz`, `blend?` default 26, `y`,
 *               `strength`). Overlapping plateaus are blended together. Prefer `pad` for new work.
 *  - `grid`     surveyed height differences on a regular grid (`patch` names an entry in groundPatches.ts), for a
 *               place rebuilt since the lidar flight.
 *
 * `y: 'dem'` = survey ground at the feature centre; `'dem10'` = the coarse 10 m NED grid at the centre.
 */
import { type GroundPatchName, groundPatch, patchAt } from './groundPatches';
import sculptJson from './terrainSculpt.json';

export type SculptY = number | 'dem' | 'dem10';
type Vec2 = [number, number];

interface Base { id: string; note?: string; detail?: number }
export interface PadFeature extends Base {
  op: 'pad'; center: Vec2; halfSize: Vec2; yawDeg?: number; shape?: 'rect' | 'ellipse';
  y: SculptY; grade?: Vec2; blend: number; strength?: number;
}
export interface PolygonFeature extends Base {
  op: 'polygon'; ring: Vec2[]; y: number | 'dem' | { plane: [number[], number[], number[]] };
  blend: number; strength?: number;
}
export interface CorridorFeature extends Base {
  op: 'corridor'; points: number[][]; halfWidth: number; blend: number; strength?: number;
}
export interface MoundFeature extends Base {
  op: 'mound'; center: Vec2; radii: Vec2; yawDeg?: number; height: number; shape?: 'cosine' | 'gaussian';
}
export interface PlateauFeature extends Base {
  op: 'plateau'; center: Vec2; coreRx: number; coreRz: number; blend?: number; y: SculptY; strength: number;
}
export interface GridFeature extends Base { op: 'grid'; patch: GroundPatchName }
export type SculptFeature = GridFeature | PadFeature | PolygonFeature | CorridorFeature | MoundFeature | PlateauFeature;

export const SCULPT_FEATURES = (sculptJson as unknown as { features: SculptFeature[] }).features;

/** Resolvers supplied by terrain.ts (kept out of this module so there is no import cycle). */
export interface SculptContext {
  /** Survey ground (DEM + lidar + hand fits) before any sculpt feature. */
  survey(x: number, z: number): number;
  /** Coarse NED 10 m DEM. */
  dem10(x: number, z: number): number;
}

const TERRAIN_BOUNDS = { minX: -2550, maxX: 1650, minZ: -1850, maxZ: 2350 };
const LEGACY_PLATEAU_BLEND = 26;

function clamp(v: number, lo: number, hi: number) { return v < lo ? lo : v > hi ? hi : v; }
function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }
function smoothstep(e0: number, e1: number, x: number) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

interface Compiled {
  feature: SculptFeature;
  minX: number; maxX: number; minZ: number; maxZ: number;
  cos: number; sin: number;
  /** Lazily resolved ground height for `'dem'`/`'dem10'` and vertices without an explicit y. */
  resolved?: number;
  vertexY?: number[];
}

function bounds(feature: SculptFeature): Pick<Compiled, 'minX' | 'maxX' | 'minZ' | 'maxZ'> {
  switch (feature.op) {
    case 'grid': {
      const { x0, z0, nx, nz, step } = groundPatch(feature.patch);
      return { minX: x0, maxX: x0 + (nx - 1) * step, minZ: z0, maxZ: z0 + (nz - 1) * step };
    }
    case 'pad': {
      const r = Math.hypot(...feature.halfSize) + feature.blend;
      return { minX: feature.center[0] - r, maxX: feature.center[0] + r, minZ: feature.center[1] - r, maxZ: feature.center[1] + r };
    }
    case 'polygon': {
      const xs = feature.ring.map((p) => p[0]), zs = feature.ring.map((p) => p[1]);
      return { minX: Math.min(...xs) - feature.blend, maxX: Math.max(...xs) + feature.blend,
        minZ: Math.min(...zs) - feature.blend, maxZ: Math.max(...zs) + feature.blend };
    }
    case 'corridor': {
      const xs = feature.points.map((p) => p[0]), zs = feature.points.map((p) => p[1]);
      const r = feature.halfWidth + feature.blend;
      return { minX: Math.min(...xs) - r, maxX: Math.max(...xs) + r, minZ: Math.min(...zs) - r, maxZ: Math.max(...zs) + r };
    }
    case 'mound': {
      const r = Math.max(...feature.radii) * (feature.shape === 'gaussian' ? 2.6 : 1);
      return { minX: feature.center[0] - r, maxX: feature.center[0] + r, minZ: feature.center[1] - r, maxZ: feature.center[1] + r };
    }
    case 'plateau': {
      const blend = feature.blend ?? LEGACY_PLATEAU_BLEND;
      const rx = feature.coreRx + blend, rz = feature.coreRz + blend;
      return { minX: feature.center[0] - rx, maxX: feature.center[0] + rx, minZ: feature.center[1] - rz, maxZ: feature.center[1] + rz };
    }
  }
}

function compile(features: readonly SculptFeature[]): Compiled[] {
  return features.map((feature) => {
    const yaw = ('yawDeg' in feature ? feature.yawDeg ?? 0 : 0) * Math.PI / 180;
    return { feature, ...bounds(feature), cos: Math.cos(yaw), sin: Math.sin(yaw) };
  });
}

let compiled = compile(SCULPT_FEATURES);

/** Features by 64 m square, in file order, so a height lookup skips the ones that cannot touch it. */
const CELL_METERS = 64;
let cells = new Map<number, Compiled[]>();
const NONE: Compiled[] = [];
const nearbyFeatures = (x: number, z: number) =>
  cells.get(Math.floor(x / CELL_METERS) * 4096 + Math.floor(z / CELL_METERS)) ?? NONE;

function indexFeatures(): void {
  cells = new Map();
  for (const c of compiled) {
    for (let cx = Math.floor(c.minX / CELL_METERS); cx <= Math.floor(c.maxX / CELL_METERS); cx++) {
      for (let cz = Math.floor(c.minZ / CELL_METERS); cz <= Math.floor(c.maxZ / CELL_METERS); cz++) {
        const cell = cells.get(cx * 4096 + cz);
        if (cell) cell.push(c); else cells.set(cx * 4096 + cz, [c]);
      }
    }
  }
}
indexFeatures();

/** Replace the feature list at runtime (tests, or an in-editor preview). */
export function setSculptFeatures(features: readonly SculptFeature[]): void {
  compiled = compile(features);
  indexFeatures();
}

/** Forget cached 'dem' lookups, e.g. after the 1 m DEM finishes loading. */
export function resetSculptCache(): void {
  for (const c of compiled) { c.resolved = undefined; c.vertexY = undefined; }
}

function pointInRing(x: number, z: number, ring: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function ringDistance(x: number, z: number, ring: Vec2[]): number {
  let best = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const ax = ring[j][0], az = ring[j][1], dx = ring[i][0] - ax, dz = ring[i][1] - az;
    const len2 = dx * dx + dz * dz;
    const t = len2 ? clamp(((x - ax) * dx + (z - az) * dz) / len2, 0, 1) : 0;
    const ox = x - ax - dx * t, oz = z - az - dz * t;
    best = Math.min(best, ox * ox + oz * oz);
  }
  return Math.sqrt(best);
}

function resolveCentre(c: Compiled, y: SculptY, center: Vec2, ctx: SculptContext): number {
  if (typeof y === 'number') return y;
  if (c.resolved === undefined) c.resolved = y === 'dem10' ? ctx.dem10(center[0], center[1]) : ctx.survey(center[0], center[1]);
  return c.resolved;
}

/** What `evaluate` found. Heights are read tens of millions of times while loading, so no answer gets an object of its own. */
const hit = { mask: 0.5, target: 0.5 };
function touch(mask: number, target: number): boolean {
  hit.mask = mask;
  hit.target = target;
  return true;
}

/** Leaves the mask (0..1) and target height of one non-plateau feature at a point in `hit`. False when untouched. */
function evaluate(c: Compiled, x: number, z: number, ctx: SculptContext): boolean {
  if (x < c.minX || x > c.maxX || z < c.minZ || z > c.maxZ) return false;
  const f = c.feature;
  switch (f.op) {
    case 'pad': {
      const dx = x - f.center[0], dz = z - f.center[1];
      const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
      const outside = f.shape === 'ellipse'
        ? Math.max(0, Math.hypot(lx / f.halfSize[0], lz / f.halfSize[1]) - 1) * Math.min(f.halfSize[0], f.halfSize[1])
        : Math.hypot(Math.max(0, Math.abs(lx) - f.halfSize[0]), Math.max(0, Math.abs(lz) - f.halfSize[1]));
      const mask = (f.blend > 0 ? 1 - smoothstep(0, f.blend, outside) : outside > 0 ? 0 : 1) * (f.strength ?? 1);
      if (mask <= 0.0005) return false;
      const base = resolveCentre(c, f.y, f.center, ctx);
      const grade = f.grade ? f.grade[0] * dx + f.grade[1] * dz : 0;
      return touch(mask, base + grade);
    }
    case 'polygon': {
      const inside = pointInRing(x, z, f.ring);
      const distance = inside ? 0 : ringDistance(x, z, f.ring);
      const mask = (f.blend > 0 ? 1 - smoothstep(0, f.blend, distance) : inside ? 1 : 0) * (f.strength ?? 1);
      if (mask <= 0.0005) return false;
      if (typeof f.y === 'number') return touch(mask, f.y);
      if (f.y === 'dem') {
        if (c.resolved === undefined) {
          const cx = f.ring.reduce((s, p) => s + p[0], 0) / f.ring.length;
          const cz = f.ring.reduce((s, p) => s + p[1], 0) / f.ring.length;
          c.resolved = ctx.survey(cx, cz);
        }
        return touch(mask, c.resolved);
      }
      const { plane } = f.y, a = plane[0], b = plane[1], d = plane[2];
      // Plane through three (x, z, y) points: solve y = y0 + gx * (x - x0) + gz * (z - z0).
      const ux = b[0] - a[0], uz = b[1] - a[1], uy = b[2] - a[2];
      const vx = d[0] - a[0], vz = d[1] - a[1], vy = d[2] - a[2];
      const det = ux * vz - uz * vx || 1e-9;
      const gx = (uy * vz - uz * vy) / det, gz = (ux * vy - uy * vx) / det;
      return touch(mask, a[2] + gx * (x - a[0]) + gz * (z - a[1]));
    }
    case 'corridor': {
      if (!c.vertexY) c.vertexY = f.points.map((p) => (typeof p[2] === 'number' ? p[2] : ctx.survey(p[0], p[1])));
      let best = Infinity, bestY = 0;
      for (let i = 1; i < f.points.length; i++) {
        const a = f.points[i - 1], b = f.points[i], dx = b[0] - a[0], dz = b[1] - a[1], len2 = dx * dx + dz * dz;
        const t = len2 ? clamp(((x - a[0]) * dx + (z - a[1]) * dz) / len2, 0, 1) : 0;
        const ox = x - a[0] - dx * t, oz = z - a[1] - dz * t, d = Math.sqrt(ox * ox + oz * oz);
        if (d < best) { best = d; bestY = lerp(c.vertexY[i - 1], c.vertexY[i], t); }
      }
      const mask = (f.blend > 0 ? 1 - smoothstep(f.halfWidth, f.halfWidth + f.blend, best) : best <= f.halfWidth ? 1 : 0) * (f.strength ?? 1);
      return mask > 0.0005 && touch(mask, bestY);
    }
    case 'mound': {
      const dx = x - f.center[0], dz = z - f.center[1];
      const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
      const d = Math.hypot(lx / f.radii[0], lz / f.radii[1]);
      const shape = f.shape === 'gaussian' ? Math.exp(-d * d * 2.2) : d >= 1 ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * d);
      // Mounds add height; expressed as mask*target so the caller can add instead of lerp.
      return shape > 0.0005 && touch(shape, f.height);
    }
    case 'grid':
      return touch(1, patchAt(groundPatch(f.patch), x, z));
    case 'plateau':
      return false; // handled as a group in applySculpt
  }
}

/** Apply every sculpt feature to the survey height `y` at (x, z). */
export function applySculpt(x: number, z: number, y: number, ctx: SculptContext): number {
  // Legacy plateaus first, blended together exactly like the original hand-written pads.
  let weightSum = 0, valueSum = 0;
  const near = nearbyFeatures(x, z);
  for (const c of near) {
    const f = c.feature;
    if (f.op !== 'plateau' || x < c.minX || x > c.maxX || z < c.minZ || z > c.maxZ) continue;
    const blend = f.blend ?? LEGACY_PLATEAU_BLEND;
    const rx = f.coreRx + blend, rz = f.coreRz + blend;
    const d = Math.hypot((x - f.center[0]) / rx, (z - f.center[1]) / rz);
    if (d >= 1) continue;
    const inner = clamp(Math.min(f.coreRx / rx, f.coreRz / rz), 0.25, 0.72);
    const mask = (1 - smoothstep(inner, 1, d)) * f.strength;
    if (mask > 0.001) {
      weightSum += mask;
      valueSum += mask * resolveCentre(c, f.y, f.center, ctx);
    }
  }
  if (weightSum > 0.001) y = lerp(y, valueSum / weightSum, clamp(weightSum, 0, 1));

  for (const c of near) {
    const f = c.feature;
    if (f.op === 'plateau') continue;
    if (!evaluate(c, x, z, ctx)) continue;
    y = f.op === 'mound' || f.op === 'grid' ? y + hit.target * hit.mask : lerp(y, hit.target, hit.mask);
  }
  return y;
}

/** Ids of features that influence a point (for `terrain_sculpt.mjs probe`). */
export function featuresAt(x: number, z: number, ctx?: SculptContext): string[] {
  const context = ctx ?? { survey: () => 0, dem10: () => 0 };
  return compiled.filter((c) => {
    if (x < c.minX || x > c.maxX || z < c.minZ || z > c.maxZ) return false;
    if (c.feature.op === 'plateau') {
      const f = c.feature, blend = f.blend ?? LEGACY_PLATEAU_BLEND;
      return Math.hypot((x - f.center[0]) / (f.coreRx + blend), (z - f.center[1]) / (f.coreRz + blend)) < 1;
    }
    // A diagnostic without a survey context must not cache placeholder ground heights.
    return evaluate(ctx ? c : { ...c }, x, z, context);
  }).map((c) => c.feature.id);
}

/** Mesh zones: patches under a feature get at least this resolution. */
export function sculptDetailZones(): Array<{ minX: number; maxX: number; minZ: number; maxZ: number; step: number }> {
  return compiled.map((c) => ({ minX: c.minX, maxX: c.maxX, minZ: c.minZ, maxZ: c.maxZ, step: c.feature.detail ?? 2 }));
}

/** Outline vertices for drawing a feature on a map. */
export function featureOutline(feature: SculptFeature): Vec2[] {
  const out: Vec2[] = [];
  const ring = (points: Vec2[], closed = true) => {
    const n = points.length;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = points[i], b = points[(i + 1) % n];
      const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
      for (let k = 0; k < steps; k++) out.push([lerp(a[0], b[0], k / steps), lerp(a[1], b[1], k / steps)]);
    }
  };
  const turn = (center: Vec2, yawDeg: number, local: Vec2): Vec2 => {
    const t = yawDeg * Math.PI / 180;
    return [center[0] + local[0] * Math.cos(t) + local[1] * Math.sin(t), center[1] - local[0] * Math.sin(t) + local[1] * Math.cos(t)];
  };
  const ellipse = (center: Vec2, rx: number, rz: number, yaw: number) =>
    ring(Array.from({ length: 72 }, (_, i) => turn(center, yaw, [Math.cos(i / 72 * 2 * Math.PI) * rx, Math.sin(i / 72 * 2 * Math.PI) * rz])));
  switch (feature.op) {
    case 'pad':
      if (feature.shape === 'ellipse') ellipse(feature.center, feature.halfSize[0], feature.halfSize[1], feature.yawDeg ?? 0);
      else {
        const [hx, hz] = feature.halfSize;
        ring([[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map((p) => turn(feature.center, feature.yawDeg ?? 0, p as Vec2)));
      }
      break;
    case 'grid': {
      const b = bounds(feature);
      ring([[b.minX, b.minZ], [b.maxX, b.minZ], [b.maxX, b.maxZ], [b.minX, b.maxZ]]);
      break;
    }
    case 'polygon': ring(feature.ring); break;
    case 'corridor': ring(feature.points.map((p) => [p[0], p[1]] as Vec2), false); break;
    case 'mound': ellipse(feature.center, feature.radii[0], feature.radii[1], feature.yawDeg ?? 0); break;
    case 'plateau': ellipse(feature.center, feature.coreRx, feature.coreRz, 0); break;
  }
  return out;
}

/** Human-readable problems with the feature list; empty when valid. */
export function validateSculpt(features: readonly SculptFeature[] = SCULPT_FEATURES): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  const vec2 = (v: unknown): v is Vec2 => Array.isArray(v) && v.length === 2 && v.every(finite);
  const inBounds = (p: number[]) => p[0] >= TERRAIN_BOUNDS.minX && p[0] <= TERRAIN_BOUNDS.maxX && p[1] >= TERRAIN_BOUNDS.minZ && p[1] <= TERRAIN_BOUNDS.maxZ;
  features.forEach((f, index) => {
    const label = `feature #${index} "${(f as Base).id ?? '?'}"`;
    if (typeof f.id !== 'string' || !/^[a-z0-9][a-z0-9_.-]*$/.test(f.id)) problems.push(`${label}: id must be a lowercase slug`);
    else if (ids.has(f.id)) problems.push(`${label}: duplicate id`);
    else ids.add(f.id);
    if (f.detail !== undefined && !(finite(f.detail) && f.detail >= 0.5 && f.detail <= 16)) problems.push(`${label}: detail must be 0.5..16 metres`);
    if ('strength' in f && f.strength !== undefined && !(finite(f.strength) && f.strength >= 0 && f.strength <= 1)) problems.push(`${label}: strength must be 0..1`);
    const y = (v: unknown, allowed: string[]) => finite(v) || (typeof v === 'string' && allowed.includes(v));
    switch (f.op) {
      case 'pad':
        if (!vec2(f.center) || !inBounds(f.center)) problems.push(`${label}: center must be [x, z] inside the terrain`);
        if (!vec2(f.halfSize) || f.halfSize.some((v) => v <= 0)) problems.push(`${label}: halfSize must be two positive numbers`);
        if (!finite(f.blend) || f.blend < 0) problems.push(`${label}: blend must be >= 0`);
        if (!y(f.y, ['dem', 'dem10'])) problems.push(`${label}: y must be a number, 'dem' or 'dem10'`);
        if (f.grade !== undefined && !vec2(f.grade)) problems.push(`${label}: grade must be [dy/dx, dy/dz]`);
        break;
      case 'polygon':
        if (!Array.isArray(f.ring) || f.ring.length < 3 || !f.ring.every(vec2)) problems.push(`${label}: ring needs >= 3 [x, z] points`);
        else if (!f.ring.every(inBounds)) problems.push(`${label}: ring leaves the terrain`);
        if (!finite(f.blend) || f.blend < 0) problems.push(`${label}: blend must be >= 0`);
        if (typeof f.y === 'object' && f.y !== null) {
          const plane = (f.y as { plane?: number[][] }).plane;
          if (!plane || plane.length !== 3 || !plane.every((p) => p.length === 3 && p.every(finite))) problems.push(`${label}: y.plane needs three [x, z, y] points`);
          else {
            const [a, b, d] = plane;
            if (Math.abs((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])) < 1e-6) problems.push(`${label}: y.plane points are collinear`);
          }
        } else if (!y(f.y, ['dem'])) problems.push(`${label}: y must be a number, 'dem' or {plane}`);
        break;
      case 'corridor':
        if (!Array.isArray(f.points) || f.points.length < 2 || !f.points.every((p) => Array.isArray(p) && p.length >= 2 && finite(p[0]) && finite(p[1]) && (p[2] === undefined || p[2] === null || finite(p[2])))) problems.push(`${label}: points need >= 2 [x, z, y?] entries`);
        else if (!f.points.every(inBounds)) problems.push(`${label}: points leave the terrain`);
        if (!finite(f.halfWidth) || f.halfWidth <= 0) problems.push(`${label}: halfWidth must be > 0`);
        if (!finite(f.blend) || f.blend < 0) problems.push(`${label}: blend must be >= 0`);
        break;
      case 'mound':
        if (!vec2(f.center) || !inBounds(f.center)) problems.push(`${label}: center must be [x, z] inside the terrain`);
        if (!vec2(f.radii) || f.radii.some((v) => v <= 0)) problems.push(`${label}: radii must be two positive numbers`);
        if (!finite(f.height) || Math.abs(f.height) > 30) problems.push(`${label}: height must be a number within +/-30 m`);
        break;
      case 'plateau':
        if (!vec2(f.center) || !inBounds(f.center)) problems.push(`${label}: center must be [x, z] inside the terrain`);
        if (!finite(f.coreRx) || !finite(f.coreRz) || f.coreRx <= 0 || f.coreRz <= 0) problems.push(`${label}: coreRx/coreRz must be positive`);
        if (!y(f.y, ['dem', 'dem10'])) problems.push(`${label}: y must be a number, 'dem' or 'dem10'`);
        break;
      case 'grid':
        if (f.patch !== 'marshallSite') problems.push(`${label}: patch must name an entry of groundPatches.ts`);
        break;
      default:
        problems.push(`${label}: unknown op "${(f as { op: string }).op}"`);
    }
  });
  return problems;
}
