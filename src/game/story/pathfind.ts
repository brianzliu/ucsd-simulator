import type { ColliderBox, WorldCoord } from '../../types/world';
import { ColliderSpatialHash, getColliderGrid, PLAYER_HEIGHT, sampleWalkableElevation, STEP_UP_HEIGHT } from '../physics';
import { isPlanted } from '../../world/understory';

const BODY = 0.55;
const STEP = 1;
/** Gives up on a search that has wandered this much further than the distance asks for. */
const VISITS_PER_METRE = 220;
const TURNS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

const nearby: ColliderBox[] = [];
const seen = new Set<ColliderBox>();

function blocked(grid: ColliderSpatialHash, x: number, z: number, y: number): boolean {
  grid.queryRadius(x, z, BODY + 0.1, nearby, seen);
  for (const box of nearby) {
    const dx = x - box.cx, dz = z - box.cz, cos = Math.cos(box.rotY), sin = Math.sin(box.rotY);
    const lx = Math.abs(dx * cos - dz * sin) - box.halfW;
    const along = dx * sin + dz * cos;
    const lz = Math.abs(along) - box.halfD;
    if (Math.hypot(Math.max(0, lx), Math.max(0, lz)) >= BODY) continue;
    const top = box.cy + box.halfH + (box.rampSlopeZ ?? 0) * Math.max(-box.halfD, Math.min(box.halfD, along));
    if (box.cy - box.halfH >= y + PLAYER_HEIGHT || top <= y + 0.03) continue;
    if (!box.walkableTop || top - y > STEP_UP_HEIGHT) return true;
  }
  return false;
}

/** Height after one short stride, or null when the way is blocked or too steep. */
function stride(grid: ColliderSpatialHash, x: number, z: number, y: number): number | null {
  const next = sampleWalkableElevation(x, z, grid, y + STEP_UP_HEIGHT);
  if (Math.abs(next - y) > STEP_UP_HEIGHT + 0.12 || blocked(grid, x, z, next)) return null;
  return next;
}

/** Height at the end of a straight walk, or null when it cannot be walked. */
function straight(grid: ColliderSpatialHash, from: WorldCoord, to: WorldCoord, avoidPlants: boolean): number | null {
  const run = Math.hypot(to.x - from.x, to.z - from.z);
  const steps = Math.max(1, Math.ceil(run / 0.4));
  let y: number | null = from.y;
  for (let i = 1; i <= steps && y !== null; i++) {
    const x = from.x + (to.x - from.x) * i / steps;
    const z = from.z + (to.z - from.z) * i / steps;
    if (avoidPlants && i < steps && isPlanted(x, z)) return null;
    y = stride(grid, x, z, y);
  }
  return y;
}

/**
 * A walkable line between two points, keeping out of buildings and planting. Returns null when there is none.
 * It searches a one-metre grid, then pulls the result tight.
 */
export function findPath(colliders: ColliderBox[], from: WorldCoord, to: WorldCoord): WorldCoord[] | null {
  const grid = getColliderGrid(colliders);
  const direct = straight(grid, from, to, true);
  if (direct !== null && Math.abs(direct - to.y) < 0.6) return [from, to];

  interface Node { x: number; z: number; y: number; cost: number; via: Node | null; closed: boolean }
  // Decks and stairs put several levels over one cell, so the key includes the height.
  const key = (x: number, z: number, y: number) => `${x},${z},${Math.round(y / 2)}`;
  const nodes = new Map<string, Node>();
  const heap: { node: Node; rank: number }[] = [];
  const push = (node: Node) => {
    const left = Math.hypot(to.x - from.x - node.x, to.z - from.z - node.z);
    const item = { node, rank: node.cost + left * 1.15 };
    let i = heap.push(item) - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (heap[up].rank <= item.rank) break;
      heap[i] = heap[up];
      i = up;
    }
    heap[i] = item;
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length > 0) {
      let i = 0;
      for (;;) {
        let child = i * 2 + 1;
        if (child >= heap.length) break;
        if (child + 1 < heap.length && heap[child + 1].rank < heap[child].rank) child++;
        if (heap[child].rank >= last.rank) break;
        heap[i] = heap[child];
        i = child;
      }
      heap[i] = last;
    }
    return top.node;
  };

  const start: Node = { x: 0, z: 0, y: from.y, cost: 0, via: null, closed: false };
  nodes.set(key(0, 0, from.y), start);
  push(start);
  const most = 15_000 + Math.hypot(to.x - from.x, to.z - from.z) * VISITS_PER_METRE;
  let end: Node | null = null;
  for (let visits = 0; heap.length > 0 && visits < most; visits++) {
    const node = pop();
    if (node.closed) continue;
    node.closed = true;
    const here = { x: from.x + node.x, y: node.y, z: from.z + node.z };
    if (Math.hypot(to.x - here.x, to.z - here.z) < 1.5) {
      const y = straight(grid, here, to, false);
      if (y !== null && Math.abs(y - to.y) < 0.6) { end = node; break; }
    }
    for (const [dx, dz] of TURNS) {
      const x = node.x + dx * STEP, z = node.z + dz * STEP;
      const goal = { x: from.x + x, y: 0, z: from.z + z };
      const y = straight(grid, here, goal, false);
      if (y === null) continue;
      const cost = node.cost + Math.hypot(dx, dz) * (isPlanted(goal.x, goal.z) ? 6 : 1) + Math.abs(y - node.y) * 0.5;
      const id = key(x, z, y);
      const known = nodes.get(id);
      if (known && (known.closed || known.cost <= cost)) continue;
      const next: Node = { x, z, y, cost, via: node, closed: false };
      nodes.set(id, next);
      push(next);
    }
  }
  if (!end) return null;

  const line: WorldCoord[] = [to];
  for (let node: Node | null = end; node?.via; node = node.via) line.push({ x: from.x + node.x, y: node.y, z: from.z + node.z });
  line.push(from);
  line.reverse();
  // Drop every point that can be skipped on a straight, plant-free line.
  const tight = [line[0]];
  for (let i = 0; i < line.length - 1;) {
    let next = i + 1;
    for (let reach = Math.min(line.length - 1, i + 60); reach > next; reach--) {
      const y = straight(grid, line[i], line[reach], true);
      if (y !== null && Math.abs(y - line[reach].y) < 0.3) { next = reach; break; }
    }
    tight.push(line[next]);
    i = next;
  }
  return tight;
}
