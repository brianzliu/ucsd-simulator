import type { ColliderBox, WorldCoord } from '../types/world';
import { OCEAN_Y, sampleElevation } from '../world/terrain';
import { sampleWalkingGround } from '../world/walkingGround';

export const PLAYER_RADIUS = 0.42;
export const PLAYER_HEIGHT = 1.78;
export const STEP_UP_HEIGHT = 0.48;
export const GRAVITY = 22.0;

const CELL_SIZE = 25;
const WORLD_MIN_X = -2400;
const WORLD_MAX_X = 1480;
const WORLD_MIN_Z = -1400;
const WORLD_MAX_Z = 2100;

export interface PhysicsStepResult {
  grounded: boolean;
  standingOnId: string | null;
  inWater: boolean;
}

export interface PlayerPhysicsOptions {
  gravityScale?: number;
  skipSlopeAdhesion?: boolean;
}

interface CachedGrid {
  length: number;
  grid: ColliderSpatialHash;
}

const gridCache = new WeakMap<ColliderBox[], CachedGrid>();

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * 25m spatial hash grid over static ColliderBox instances for O(1) broad-phase queries.
 *
 * Queries run hundreds of times a frame and must not clear a shared `Set` or `Map`: in Safari a cleared table can stay
 * linked to all its successors, which leaked some 10 MB a second in about half of the visits.
 */
export class ColliderSpatialHash {
  private readonly cellSize: number;
  private readonly cells = new Map<number, number[]>();
  private readonly boxes: readonly ColliderBox[];
  /** The last query that found each box, so that a box in several cells is collected once. */
  private readonly found: Uint32Array;
  private query = 0;

  constructor(colliders: readonly ColliderBox[], cellSize = CELL_SIZE) {
    this.cellSize = cellSize;
    this.boxes = colliders.slice();
    this.found = new Uint32Array(colliders.length);
    for (let i = 0; i < colliders.length; i++) {
      this.insert(colliders[i], i);
    }
  }

  private key(cx: number, cz: number): number {
    return (cx + 32768) * 65536 + cz + 32768;
  }

  private insert(box: ColliderBox, index: number): void {
    const absCos = Math.abs(Math.cos(box.rotY));
    const absSin = Math.abs(Math.sin(box.rotY));
    const extX = box.halfW * absCos + box.halfD * absSin + 0.5;
    const extZ = box.halfW * absSin + box.halfD * absCos + 0.5;

    const minCellX = Math.floor((box.cx - extX) / this.cellSize);
    const maxCellX = Math.floor((box.cx + extX) / this.cellSize);
    const minCellZ = Math.floor((box.cz - extZ) / this.cellSize);
    const maxCellZ = Math.floor((box.cz + extZ) / this.cellSize);

    for (let gx = minCellX; gx <= maxCellX; gx++) {
      for (let gz = minCellZ; gz <= maxCellZ; gz++) {
        const k = this.key(gx, gz);
        let bucket = this.cells.get(k);
        if (!bucket) {
          bucket = [];
          this.cells.set(k, bucket);
        }
        bucket.push(index);
      }
    }
  }

  private collect(minCellX: number, maxCellX: number, minCellZ: number, maxCellZ: number, out: ColliderBox[]): void {
    out.length = 0;
    const query = ++this.query;
    for (let gx = minCellX; gx <= maxCellX; gx++) {
      for (let gz = minCellZ; gz <= maxCellZ; gz++) {
        const bucket = this.cells.get(this.key(gx, gz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const index = bucket[i];
          if (this.found[index] === query) continue;
          this.found[index] = query;
          out.push(this.boxes[index]);
        }
      }
    }
  }

  /**
   * Collects unique colliders overlapping the XZ AABB [x-radius, x+radius] x [z-radius, z+radius].
   */
  queryRadius(x: number, z: number, radius: number, out: ColliderBox[]): void {
    const minCellX = Math.floor((x - radius) / this.cellSize);
    const maxCellX = Math.floor((x + radius) / this.cellSize);
    const minCellZ = Math.floor((z - radius) / this.cellSize);
    const maxCellZ = Math.floor((z + radius) / this.cellSize);

    this.collect(minCellX, maxCellX, minCellZ, maxCellZ, out);
  }

  /**
   * Collects unique colliders along a segment in XZ (used for camera obstruction clamping).
   */
  querySegment(ax: number, az: number, bx: number, bz: number, out: ColliderBox[]): void {
    const minX = Math.min(ax, bx) - 1.0;
    const maxX = Math.max(ax, bx) + 1.0;
    const minZ = Math.min(az, bz) - 1.0;
    const maxZ = Math.max(az, bz) + 1.0;

    const minCellX = Math.floor(minX / this.cellSize);
    const maxCellX = Math.floor(maxX / this.cellSize);
    const minCellZ = Math.floor(minZ / this.cellSize);
    const maxCellZ = Math.floor(maxZ / this.cellSize);

    this.collect(minCellX, maxCellX, minCellZ, maxCellZ, out);
  }
}

export function getColliderGrid(colliders: ColliderBox[] | ColliderSpatialHash): ColliderSpatialHash {
  if (colliders instanceof ColliderSpatialHash) {
    return colliders;
  }
  const cached = gridCache.get(colliders);
  if (cached && cached.length === colliders.length) {
    return cached.grid;
  }
  const grid = new ColliderSpatialHash(colliders, CELL_SIZE);
  gridCache.set(colliders, { length: colliders.length, grid });
  return grid;
}

/** Transforms world (wx, wz) into box-local (lx, lz) accounting for rotY. */
function worldToBoxLocal(box: ColliderBox, wx: number, wz: number): [number, number] {
  const dx = wx - box.cx;
  const dz = wz - box.cz;
  if (box.rotY === 0) {
    return [dx, dz];
  }
  const c = Math.cos(box.rotY);
  const s = Math.sin(box.rotY);
  return [dx * c - dz * s, dx * s + dz * c];
}

/** Transforms local (lx, lz) direction back into world (wx, wz). */
function boxLocalDirToWorld(box: ColliderBox, lx: number, lz: number): [number, number] {
  if (box.rotY === 0) {
    return [lx, lz];
  }
  const c = Math.cos(box.rotY);
  const s = Math.sin(box.rotY);
  return [lx * c + lz * s, -lx * s + lz * c];
}

/** Returns top Y of a ColliderBox at clamped local Z (handles sloped ramps via rampSlopeZ). */
function getBoxTopAt(box: ColliderBox, lz: number): number {
  const clampedZ = clamp(lz, -box.halfD, box.halfD);
  const slope = box.rampSlopeZ ?? 0;
  return box.cy + box.halfH + clampedZ * slope;
}

const scratchCandidates: ColliderBox[] = [];

/**
 * Samples the highest walkable elevation (terrain and paving + walkable ColliderBox tops) at (x, z),
 * optionally preferring surfaces near a reference Y (e.g. under a bridge vs on top of it).
 */
export function sampleWalkableElevation(
  x: number,
  z: number,
  colliders?: ColliderBox[] | ColliderSpatialHash,
  maxSurfaceY = Number.POSITIVE_INFINITY
): number {
  let bestY = sampleWalkingGround(x, z);
  if (!colliders) return bestY;

  const grid = getColliderGrid(colliders);
  grid.queryRadius(x, z, 2.0, scratchCandidates);

  for (let i = 0; i < scratchCandidates.length; i++) {
    const box = scratchCandidates[i];
    if (!box.walkableTop) continue;
    const [lx, lz] = worldToBoxLocal(box, x, z);
    if (Math.abs(lx) <= box.halfW && Math.abs(lz) <= box.halfD) {
      const topY = getBoxTopAt(box, lz);
      if (topY <= maxSurfaceY && topY > bestY) {
        bestY = topY;
      }
    }
  }
  return bestY;
}

function resolveHorizontalCollisions(
  pos: WorldCoord,
  vel: WorldCoord,
  candidates: readonly ColliderBox[]
): void {
  for (let iter = 0; iter < 2; iter++) {
    for (let i = 0; i < candidates.length; i++) {
      const box = candidates[i];
      const [lx, lz] = worldToBoxLocal(box, pos.x, pos.z);

      // Quick local-space AABB reject
      if (
        Math.abs(lx) > box.halfW + PLAYER_RADIUS ||
        Math.abs(lz) > box.halfD + PLAYER_RADIUS
      ) {
        continue;
      }

      const boxBottom = box.cy - box.halfH;
      const boxTop = getBoxTopAt(box, lz);

      // Ignore if player is completely below (overhang/pier) or standing cleanly on top
      if (pos.y + PLAYER_HEIGHT <= boxBottom + 0.06) continue;
      if (pos.y >= boxTop - 0.03) continue;

      // Allow seamless step-up onto stairs, curbs, ramps, and pier decks
      if (box.walkableTop && boxTop - pos.y <= STEP_UP_HEIGHT) {
        continue;
      }

      const closestX = clamp(lx, -box.halfW, box.halfW);
      const closestZ = clamp(lz, -box.halfD, box.halfD);
      const dlx = lx - closestX;
      const dlz = lz - closestZ;
      const distSq = dlx * dlx + dlz * dlz;

      if (distSq >= PLAYER_RADIUS * PLAYER_RADIUS) continue;

      let pushLocalX = 0;
      let pushLocalZ = 0;
      let normLocalX = 0;
      let normLocalZ = 0;

      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        normLocalX = dlx / dist;
        normLocalZ = dlz / dist;
        const pen = PLAYER_RADIUS - dist;
        pushLocalX = normLocalX * pen;
        pushLocalZ = normLocalZ * pen;
      } else {
        // Player center penetrated inside box: push out toward nearest face
        const penX = box.halfW - Math.abs(lx);
        const penZ = box.halfD - Math.abs(lz);
        if (penX < penZ) {
          normLocalX = lx >= 0 ? 1 : -1;
          pushLocalX = normLocalX * (penX + PLAYER_RADIUS);
        } else {
          normLocalZ = lz >= 0 ? 1 : -1;
          pushLocalZ = normLocalZ * (penZ + PLAYER_RADIUS);
        }
      }

      const [pushWorldX, pushWorldZ] = boxLocalDirToWorld(box, pushLocalX, pushLocalZ);
      pos.x += pushWorldX;
      pos.z += pushWorldZ;

      // Slide cleanly along wall by stripping inward horizontal velocity
      const [normWorldX, normWorldZ] = boxLocalDirToWorld(box, normLocalX, normLocalZ);
      const vn = vel.x * normWorldX + vel.z * normWorldZ;
      if (vn < 0) {
        vel.x -= vn * normWorldX;
        vel.z -= vn * normWorldZ;
      }
    }
  }
}

/**
 * Advances student physics by dt seconds with capsule/OBB wall sliding,
 * 0.48m stair/curb step-up, sloped ramp support, terrain elevation, and ocean wading.
 */
export function resolvePlayerPhysics(
  pos: WorldCoord,
  vel: WorldCoord,
  dt: number,
  grounded: boolean,
  colliders: ColliderBox[] | ColliderSpatialHash,
  options?: PlayerPhysicsOptions
): PhysicsStepResult {
  const clampedDt = Math.min(Math.max(dt, 0), 0.05);
  if (clampedDt === 0) {
    return {
      grounded,
      standingOnId: null,
      inWater: pos.y < OCEAN_Y - 0.3,
    };
  }

  const grid = getColliderGrid(colliders);
  const substeps = clampedDt > 1 / 55 ? 2 : 1;
  const stepDt = clampedDt / substeps;

  let isGrounded = grounded;
  let standingOnId: string | null = null;

  for (let s = 0; s < substeps; s++) {
    const prevY = pos.y;

    // 1. Query broad-phase colliders near current position
    const queryPad = Math.max(Math.hypot(vel.x, vel.z) * stepDt, 1.5) + PLAYER_RADIUS + 1.0;
    grid.queryRadius(pos.x, pos.z, queryPad, scratchCandidates);

    // 2. Integrate horizontal velocity and resolve OBB wall collisions
    pos.x += vel.x * stepDt;
    pos.z += vel.z * stepDt;
    resolveHorizontalCollisions(pos, vel, scratchCandidates);

    // Clamp to playable 1:1 UCSD world bounds
    pos.x = clamp(pos.x, WORLD_MIN_X, WORLD_MAX_X);
    pos.z = clamp(pos.z, WORLD_MIN_Z, WORLD_MAX_Z);

    // 3. Apply gravity & vertical integration
    const inDeepWater = pos.y < OCEAN_Y - 0.45;
    const gravityScale = options?.gravityScale ?? (inDeepWater ? 0.32 : 1.0);
    vel.y -= GRAVITY * gravityScale * stepDt;
    pos.y += vel.y * stepDt;

    // 4. Ceiling check (undersides of bridges/overhangs when jumping up)
    if (vel.y > 0) {
      for (let i = 0; i < scratchCandidates.length; i++) {
        const box = scratchCandidates[i];
        const [lx, lz] = worldToBoxLocal(box, pos.x, pos.z);
        if (Math.abs(lx) <= box.halfW + 0.12 && Math.abs(lz) <= box.halfD + 0.12) {
          const boxBottom = box.cy - box.halfH;
          if (prevY + PLAYER_HEIGHT <= boxBottom + 0.12 && pos.y + PLAYER_HEIGHT > boxBottom) {
            pos.y = boxBottom - PLAYER_HEIGHT;
            vel.y = 0;
          }
        }
      }
    }

    // 5. Find highest walkable support surface at new (x, z)
    let supportY = sampleWalkingGround(pos.x, pos.z);
    let supportId: string | null = null;

    for (let i = 0; i < scratchCandidates.length; i++) {
      const box = scratchCandidates[i];
      if (!box.walkableTop) continue;

      const [lx, lz] = worldToBoxLocal(box, pos.x, pos.z);
      const edgePad = 0.18;
      if (Math.abs(lx) <= box.halfW + edgePad && Math.abs(lz) <= box.halfD + edgePad) {
        const topY = getBoxTopAt(box, clamp(lz, -box.halfD, box.halfD));
        const boxBottom = box.cy - box.halfH;

        // Prevent snapping upward onto a roof if player is underneath it
        if (prevY + PLAYER_HEIGHT <= boxBottom + 0.15) continue;

        if (prevY >= topY - STEP_UP_HEIGHT - 0.05 || pos.y >= topY - STEP_UP_HEIGHT - 0.05) {
          if (topY > supportY) {
            supportY = topY;
            supportId = box.id;
          }
        }
      }
    }

    // 6. Ocean buoyancy floor so student wades/swims near La Jolla Shores instead of sinking to -118m
    const swimFloorY = OCEAN_Y - 1.15;
    if (supportY < swimFloorY && pos.y <= swimFloorY) {
      supportY = swimFloorY;
      supportId = 'pacific_ocean_surface';
    }

    // 7. Ground snap & slope adhesion
    if (pos.y <= supportY && vel.y <= 0) {
      pos.y = supportY;
      vel.y = 0;
      isGrounded = true;
      standingOnId = supportId;
    } else if (!options?.skipSlopeAdhesion && isGrounded && vel.y <= 0 && pos.y - supportY <= 0.36) {
      // Smoothly stick to downhill slopes, stairs, and ramps
      pos.y = supportY;
      vel.y = 0;
      isGrounded = true;
      standingOnId = supportId;
    } else {
      isGrounded = false;
      standingOnId = null;
    }
  }

  return {
    grounded: isGrounded,
    standingOnId,
    inWater: pos.y < OCEAN_Y - 0.35,
  };
}

/**
 * Ray-marches segment from -> to against terrain and OBB colliders to clamp camera distance.
 * Returns normalized fraction t in [minFrac, 1.0].
 */
export function raycastCameraObstruction(
  from: WorldCoord,
  to: WorldCoord,
  colliders?: ColliderBox[] | ColliderSpatialHash,
  minFrac = 0.16
): number {
  let bestT = 1.0;

  // 1. Sample terrain along camera ray so camera stays above cliffs and mesa
  const terrainSteps = 10;
  for (let i = 1; i <= terrainSteps; i++) {
    const t = i / terrainSteps;
    const rx = from.x + (to.x - from.x) * t;
    const ry = from.y + (to.y - from.y) * t;
    const rz = from.z + (to.z - from.z) * t;
    const groundY = Math.max(sampleElevation(rx, rz), OCEAN_Y) + 0.38;
    if (ry < groundY) {
      bestT = Math.min(bestT, Math.max(minFrac, t - 0.08));
      break;
    }
  }

  // 2. Ray-OBB intersection against building colliders
  if (colliders) {
    const grid = getColliderGrid(colliders);
    grid.querySegment(from.x, from.z, to.x, to.z, scratchCandidates);

    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;

    for (let i = 0; i < scratchCandidates.length; i++) {
      const box = scratchCandidates[i];
      // Ignore thin curb/ramp boxes for camera clipping
      if (box.halfH < 0.75) continue;

      const c = box.rotY === 0 ? 1 : Math.cos(box.rotY);
      const s = box.rotY === 0 ? 0 : Math.sin(box.rotY);

      const ox = from.x - box.cx;
      const oy = from.y - box.cy;
      const oz = from.z - box.cz;

      const lx0 = ox * c - oz * s;
      const lz0 = ox * s + oz * c;
      const ldx = dx * c - dz * s;
      const ldz = dx * s + dz * c;

      // Slab test in local space
      let tMin = 0;
      let tMax = bestT;

      const axes: [number, number, number][] = [
        [lx0, ldx, box.halfW],
        [oy, dy, box.halfH],
        [lz0, ldz, box.halfD],
      ];

      let hit = true;
      for (let a = 0; a < 3; a++) {
        const [p0, dir, half] = axes[a];
        if (Math.abs(dir) < 1e-6) {
          if (p0 < -half || p0 > half) {
            hit = false;
            break;
          }
        } else {
          let t1 = (-half - p0) / dir;
          let t2 = (half - p0) / dir;
          if (t1 > t2) {
            const tmp = t1;
            t1 = t2;
            t2 = tmp;
          }
          tMin = Math.max(tMin, t1);
          tMax = Math.min(tMax, t2);
          if (tMin > tMax) {
            hit = false;
            break;
          }
        }
      }

      if (hit && tMin > 0.02 && tMin < bestT) {
        bestT = Math.max(minFrac, tMin - 0.04);
      }
    }
  }

  return clamp(bestT, minFrac, 1.0);
}
