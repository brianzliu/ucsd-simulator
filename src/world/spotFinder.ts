import * as THREE from 'three';
import type { ColliderBox } from '../types/world';
import { OCEAN_Y, sampleElevation } from './terrain';
import { isSunGodLawn } from './sunGodLawn';
import type { OutdoorClearance } from './outdoorClearance';
import type { Spot } from './propKit';
import survey from './outdoorSurvey.json';

const CELL = 16;
/** Thickest modelled paving above the terrain that still counts as the ground. */
export const PAVING_LIFT = 0.7;

/** One number for a grid square, which is cheaper to look up than text. */
const pairKey = (i: number, j: number) => (i + 32768) * 65536 + j + 32768;
const NO_BOXES: readonly ColliderBox[] = [];

/** Steps in a metre of lift. */
const LIFT_STEPS = 200000;
const COVER_CELL = 0.5;
const COVER_TILE_BITS = 4;
const COVER_TILE_MASK = (1 << COVER_TILE_BITS) - 1;

/**
 * Paving, lawns and drives that the district modules model as thin meshes over the terrain, rasterised
 * into half-metre cells. These meshes have no colliders: `sampleWalkingGround` adds the same lift for feet
 * that `SolidGrid.groundAt` adds for props, so both rest on the drawn surface.
 */
export class GroundCover {
  /** Lifts in 8 m tiles, small because most paving is narrow, in steps of 5 micrometres. All are below 0.3 m. */
  private readonly tiles = new Map<number, Uint16Array>();

  /** Marks what a finished part covers. Its meshes may be let go afterwards. */
  cover(group: THREE.Object3D): this {
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    group.updateMatrixWorld(true);
    group.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || object instanceof THREE.InstancedMesh) return;
      // People and other things that bend are not ground.
      if (object instanceof THREE.SkinnedMesh || object.geometry.morphAttributes.position) return;
      const position = (object.geometry as THREE.BufferGeometry).getAttribute('position');
      const index = (object.geometry as THREE.BufferGeometry).getIndex();
      const count = index?.count ?? position?.count ?? 0;
      const at = (i: number, out: THREE.Vector3) => out.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(object.matrixWorld);
      for (let i = 0; i + 2 < count; i += 3) this.add(at(i, a), at(i + 1, b), at(i + 2, c));
    });
    return this;
  }

  private tileKey(i: number, j: number): number {
    return ((i >> COVER_TILE_BITS) + 512) * 1024 + (j >> COVER_TILE_BITS) + 512;
  }

  private raise(x: number, z: number, lift: number): void {
    const i = Math.floor(x / COVER_CELL), j = Math.floor(z / COVER_CELL), key = this.tileKey(i, j);
    let tile = this.tiles.get(key);
    if (!tile) this.tiles.set(key, tile = new Uint16Array(1 << (2 * COVER_TILE_BITS)));
    const cell = ((i & COVER_TILE_MASK) << COVER_TILE_BITS) | (j & COVER_TILE_MASK);
    tile[cell] = Math.max(tile[cell], Math.round(lift * LIFT_STEPS));
  }

  private add(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): void {
    const area = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
    // Skip walls and slivers: only faces that are close to level can be ground.
    if (Math.abs(area) < 1e-4 || Math.max(a.y, b.y, c.y) - Math.min(a.y, b.y, c.y) > Math.sqrt(Math.abs(area)) * 1.5) return;
    if (a.y - sampleElevation(a.x, a.z) > 1) return;
    const first = (v: number) => (Math.floor(v / COVER_CELL) + 0.5) * COVER_CELL;
    for (let x = first(Math.min(a.x, b.x, c.x)); x <= Math.max(a.x, b.x, c.x); x += COVER_CELL) {
      for (let z = first(Math.min(a.z, b.z, c.z)); z <= Math.max(a.z, b.z, c.z); z += COVER_CELL) {
        const v = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / area;
        const w = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / area;
        if (v < 0 || w < 0 || v + w > 1) continue;
        const lift = a.y + (b.y - a.y) * v + (c.y - a.y) * w - sampleElevation(x, z);
        if (lift > 0.02 && lift < 0.3) this.raise(x, z, lift);
      }
    }
  }

  /** Height of the cover above the terrain; 0 on open ground. */
  liftAt(x: number, z: number): number {
    const i = Math.floor(x / COVER_CELL), j = Math.floor(z / COVER_CELL);
    return (this.tiles.get(this.tileKey(i, j))?.[((i & COVER_TILE_MASK) << COVER_TILE_BITS) | (j & COVER_TILE_MASK)] ?? 0) / LIFT_STEPS;
  }
}

function covers(box: ColliderBox, x: number, z: number, margin: number): boolean {
  const cos = Math.cos(box.rotY);
  const sin = Math.sin(box.rotY);
  const dx = x - box.cx;
  const dz = z - box.cz;
  return Math.abs(dx * cos - dz * sin) < box.halfW + margin && Math.abs(dx * sin + dz * cos) < box.halfD + margin;
}

/** Grid lookup over the colliders already in the world: the paving to stand on and the objects to avoid. */
export class SolidGrid {
  private readonly cells = new Map<number, ColliderBox[]>();

  constructor(boxes: readonly ColliderBox[], private readonly cover?: GroundCover) {
    for (const box of boxes) {
      const reach = Math.hypot(box.halfW, box.halfD) + 4;
      for (let cx = Math.floor((box.cx - reach) / CELL); cx <= Math.floor((box.cx + reach) / CELL); cx++) {
        for (let cz = Math.floor((box.cz - reach) / CELL); cz <= Math.floor((box.cz + reach) / CELL); cz++) {
          const key = pairKey(cx, cz);
          const bucket = this.cells.get(key);
          if (bucket) bucket.push(box);
          else this.cells.set(key, [box]);
        }
      }
    }
  }

  private near(x: number, z: number): readonly ColliderBox[] {
    return this.cells.get(pairKey(Math.floor(x / CELL), Math.floor(z / CELL))) ?? NO_BOXES;
  }

  /** Height of the terrain, or of modelled paving and lawns on top of it. */
  groundAt(x: number, z: number): number {
    const terrain = sampleElevation(x, z);
    return Math.max(this.deckAt(x, z, terrain), terrain + (this.cover?.liftAt(x, z) ?? 0));
  }

  private deckAt(x: number, z: number, terrain: number): number {
    let ground = terrain;
    for (const box of this.near(x, z)) {
      if (!box.walkableTop || box.rampSlopeZ || Math.min(box.halfW, box.halfD) < 1) continue;
      const top = box.cy + box.halfH;
      if (top > ground && top < terrain + PAVING_LIFT && covers(box, x, z, 0)) ground = top;
    }
    return ground;
  }

  /** Whether a raised plaza deck covers the terrain here. */
  isDeck(x: number, z: number): boolean {
    const terrain = sampleElevation(x, z);
    return this.deckAt(x, z, terrain) > terrain + 0.05;
  }

  /** Whether an authored deck, pavement or lawn leaves no open soil here. */
  isCovered(x: number, z: number): boolean {
    return this.isDeck(x, z) || (this.cover?.liftAt(x, z) ?? 0) > 0;
  }

  /** Whether an object of radius r standing at height y would touch a solid. Buried footings and high decks do not count. */
  hits(x: number, z: number, y: number, r: number): boolean {
    return this.near(x, z).some((box) => box.cy + box.halfH >= y + 0.12 && box.cy - box.halfH <= y + 2.6 && covers(box, x, z, r));
  }
}

/** Finds clear ground for street furniture beside paving, away from walls, doors, stairs and trees. */
export class SpotFinder {
  /** Half-metre cells that hold a shrub, grass or agave. */
  private readonly planted = new Set<number>();
  private readonly taken: Array<{ x: number; z: number; r: number }> = [];

  constructor(readonly clearance: OutdoorClearance, private readonly solids: SolidGrid) {
    for (const flat of Object.values(survey.plants)) {
      for (let i = 0; i < flat.length; i += 2) this.planted.add(pairKey(Math.round(flat[i] / 5), Math.round(flat[i + 1] / 5)));
    }
  }

  isClear(x: number, z: number, r: number, pathGap = 0.15): boolean {
    const y = this.solids.groundAt(x, z);
    if (y <= OCEAN_Y + 1.5 || isSunGodLawn(x, z)) return false;
    if (this.clearance.toBuilding(x, z) < r + 0.25 || this.clearance.toDoor(x, z) < r + 2) return false;
    if (this.clearance.toPath(x, z).distance < r + pathGap || this.clearance.toCrossing(x, z) < r) return false;
    // A level footing: nothing stands on a bank or straddles a retaining wall.
    for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) {
      if (Math.abs(this.solids.groundAt(x + dx, z + dz) - y) > 0.16 + 0.16 * r) return false;
    }
    const cells = Math.ceil((r + 0.3) * 2);
    for (let i = -cells; i <= cells; i++) {
      for (let j = -cells; j <= cells; j++) if (this.planted.has(pairKey(Math.round(x * 2) + i, Math.round(z * 2) + j))) return false;
    }
    return !this.solids.hits(x, z, y, r) && this.taken.every((t) => Math.hypot(t.x - x, t.z - z) >= t.r + r);
  }

  /**
   * Takes the clear spot nearest to a mapped point, preferring ground that touches a path edge.
   * The object's front faces that path unless `yaw` is given. `openGround` keeps it off authored paving and drives.
   */
  claim(x: number, z: number, r: number, options: { reach?: number; yaw?: number; pathGap?: number; openGround?: boolean } = {}): Spot | undefined {
    const reach = options.reach ?? 8;
    let best: { x: number; z: number; cost: number } | undefined;
    for (let ring = 0; ring <= reach; ring += 0.75) {
      if (best && ring > best.cost) break;
      const steps = ring === 0 ? 1 : Math.ceil(ring * 5);
      for (let i = 0; i < steps; i++) {
        const angle = (i / steps) * Math.PI * 2;
        const px = x + Math.cos(angle) * ring;
        const pz = z + Math.sin(angle) * ring;
        if (!this.isClear(px, pz, r, options.pathGap) || (options.openGround && this.solids.isCovered(px, pz))) continue;
        const cost = ring + Math.max(0, this.clearance.toPath(px, pz).distance - r - 0.6) * 1.2;
        if (!best || cost < best.cost) best = { x: px, z: pz, cost };
      }
    }
    if (!best) return undefined;
    this.taken.push({ x: best.x, z: best.z, r });
    return { x: best.x, y: this.solids.groundAt(best.x, best.z), z: best.z, yaw: options.yaw ?? this.clearance.toPath(best.x, best.z).yaw };
  }
}
