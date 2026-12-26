import type { ColliderBox, WorldCoord } from '../../types/world';
import { isGroundCover, isPlanted } from '../../world/understory';
import { getColliderGrid, PLAYER_HEIGHT, sampleWalkableElevation, STEP_UP_HEIGHT } from '../physics';
import type { Anchor } from './places';

const ROOM = 0.62;
const SEARCH = 9;

const nearby: ColliderBox[] = [];
const seen = new Set<ColliderBox>();

/** Distance from a point to a box in plan, 0 inside it. */
function gap(box: ColliderBox, x: number, z: number): number {
  const dx = x - box.cx, dz = z - box.cz, cos = Math.cos(box.rotY), sin = Math.sin(box.rotY);
  return Math.hypot(Math.max(0, Math.abs(dx * cos - dz * sin) - box.halfW), Math.max(0, Math.abs(dx * sin + dz * cos) - box.halfD));
}

/** Height of the surface under a character who is already near `level`. */
export function standingHeight(colliders: ColliderBox[], x: number, z: number, level: number): number {
  return sampleWalkableElevation(x, z, colliders, level + STEP_UP_HEIGHT);
}

/** Whether someone can stand here: level ground, nothing solid in the way, no roof at head height and no shrub. */
export function isClear(colliders: ColliderBox[], x: number, z: number, y: number, room = ROOM): boolean {
  getColliderGrid(colliders).queryRadius(x, z, room + 0.5, nearby, seen);
  for (const box of [...nearby]) {
    if (gap(box, x, z) >= room) continue;
    const top = box.cy + box.halfH + Math.abs(box.rampSlopeZ ?? 0) * box.halfD;
    if (top > y + 0.12 && box.cy - box.halfH < y + PLAYER_HEIGHT) return false;
  }
  for (const [dx, dz] of [[room, 0], [-room, 0], [0, room], [0, -room]]) {
    if (Math.abs(standingHeight(colliders, x + dx, z + dz, y) - y) > 0.22) return false;
  }
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) if (isPlanted(x + i / 2, z + j / 2)) return false;
  }
  return true;
}

function inGroundCover(x: number, z: number): boolean {
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (isGroundCover(x + i / 2, z + j / 2)) return true;
  return false;
}

/** The clear standing spot nearest to an anchor. The map keeps changing, so quest data never relies on exact points. */
export function settle(colliders: ColliderBox[], anchor: Anchor): WorldCoord {
  const level = (x: number, z: number) => anchor.y ?? sampleWalkableElevation(x, z);
  const height = (x: number, z: number) => standingHeight(colliders, x, z, level(x, z));
  // First look for bare ground, then accept ground cover underfoot.
  for (const bare of anchor.exact ? [] : [true, false]) {
    for (let ring = 0; ring <= SEARCH; ring += 0.5) {
      const steps = Math.max(1, Math.ceil(ring * 5));
      for (let i = 0; i < steps; i++) {
        const angle = i / steps * Math.PI * 2;
        const x = anchor.x + Math.cos(angle) * ring;
        const z = anchor.z + Math.sin(angle) * ring;
        if (bare && inGroundCover(x, z)) continue;
        const y = height(x, z);
        if (isClear(colliders, x, z, y)) return { x, y, z };
      }
    }
  }
  return { x: anchor.x, y: height(anchor.x, anchor.z), z: anchor.z };
}
