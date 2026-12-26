import * as THREE from 'three';
import { ColliderSpatialHash, resolvePlayerPhysics, sampleWalkableElevation, STEP_UP_HEIGHT } from '../game/physics';
import type { ColliderBox, WorldCoord } from '../types/world';
import { PATHS } from './campusData';
import geiselRoutes from './geiselWalkRoutes.json';
import { MARSHALL_FLIGHTS, MARSHALL_REPLACED_STAIR_PATHS } from './marshallStairs';
import { geoToWorld } from './projection';
import { sourceOf } from './provenance';
import { sampleElevation } from './terrain';
import { featuresAt } from './terrainSculpt';
import type { BuiltUcsdWorld } from './worldBuilder';

type Waypoint = Pick<WorldCoord, 'x' | 'z'> & { y?: number };
type Bounds = [minX: number, minZ: number, maxX: number, maxZ: number];
type IssueKind = 'blocked-entrance' | 'blocked-route' | 'disconnected-stair' | 'unguarded-drop' |
  'unguarded-terrain-drop' | 'terrain-through-paving' | 'overlapping-surfaces' | 'blank-wall' | 'floating-prop' | 'buried-prop';

interface Issue {
  kind: IssueKind;
  source: string;
  position: WorldCoord;
  detail: string;
}

export function walkRoute(colliders: ColliderBox[] | ColliderSpatialHash, points: Waypoint[]) {
  if (points.length < 2 || points.some(({ x, z, y }) =>
    !Number.isFinite(x) || !Number.isFinite(z) || (y !== undefined && !Number.isFinite(y)))) {
    throw new Error('A walk requires at least two finite waypoints.');
  }
  const start = points[0];
  const position = { x: start.x, z: start.z, y: start.y ?? sampleWalkableElevation(start.x, start.z, colliders) };
  let grounded = true;
  let vertical = 0;
  let distance = 0;
  let largestDrop = 0;
  let peakY = position.y;
  let lowestPosition = { ...position };
  let dropPosition = { ...position };
  for (let index = 1; index < points.length; index++) {
    const target = points[index];
    const run = Math.hypot(target.x - position.x, target.z - position.z);
    if (run > 3000) throw new Error('Walk legs must be shorter than 3 km.');
    for (let frame = 0; frame < Math.ceil(run * 32) + 120; frame++) {
      const dx = target.x - position.x;
      const dz = target.z - position.z;
      const remaining = Math.hypot(dx, dz);
      if (remaining <= 0.24) break;
      const velocity = { x: dx / remaining * 3, y: vertical, z: dz / remaining * 3 };
      const { x, z } = position;
      grounded = resolvePlayerPhysics(position, velocity, 1 / 60, grounded, colliders).grounded;
      vertical = velocity.y;
      distance += Math.hypot(position.x - x, position.z - z);
      if (position.y < lowestPosition.y) lowestPosition = { ...position };
      if (peakY - position.y > largestDrop) {
        largestDrop = peakY - position.y;
        dropPosition = { ...position };
      }
      peakY = grounded ? position.y : Math.max(peakY, position.y);
    }
    const metersShort = Math.hypot(target.x - position.x, target.z - position.z);
    const gradeDifference = target.y === undefined ? 0 : Math.abs(target.y - position.y);
    if (metersShort > 0.26 || gradeDifference > 0.6) {
      return { reached: false as const, waypoint: index, position, distance, largestDrop, dropPosition,
        lowestPosition, metersShort, gradeDifference };
    }
  }
  return { reached: true as const, position, distance, largestDrop, dropPosition, lowestPosition };
}

const inside = (bounds: Bounds, x: number, z: number) =>
  x >= bounds[0] && x <= bounds[2] && z >= bounds[1] && z <= bounds[3];

function local(box: ColliderBox, x: number, z: number) {
  const dx = x - box.cx, dz = z - box.cz, c = Math.cos(box.rotY), s = Math.sin(box.rotY);
  return [dx * c - dz * s, dx * s + dz * c];
}

function worldPoint(box: ColliderBox, x: number, z: number, y: number): WorldCoord {
  const c = Math.cos(box.rotY), s = Math.sin(box.rotY);
  return { x: box.cx + x * c + z * s, z: box.cz - x * s + z * c, y };
}

function routeIssues(world: BuiltUcsdWorld, grid: ColliderSpatialHash, bounds: Bounds, add: (issue: Issue) => void) {
  for (const portal of world.portals) {
    const goal = portal.worldPos;
    if (!inside(bounds, goal.x, goal.z)) continue;
    const x = goal.x + 4 * Math.sin(portal.worldYawRad);
    const z = goal.z + 4 * Math.cos(portal.worldYawRad);
    const result = walkRoute(grid, [{ x, z, y: sampleWalkableElevation(x, z, grid, Math.max(sampleElevation(x, z), goal.y) + 0.5) }, goal]);
    if (!result.reached) add({ kind: 'blocked-entrance', position: result.position, source: `campusData.ts#${portal.spec.id}`,
      detail: `Approach stopped ${result.metersShort.toFixed(2)} m short, y error ${result.gradeDifference.toFixed(2)} m.` });
  }

  const routes = [
    ...MARSHALL_FLIGHTS.map(({ id, nodes }) => ({ source: `marshallStairs.json#${id}`, points: nodes })),
    ...PATHS.filter(({ id, stairs }) => stairs && !MARSHALL_REPLACED_STAIR_PATHS.has(id)).map(({ id, points }) => ({
      source: `campusData.PATHS#${id}`, points: points.map((point) => {
        const { x, z } = geoToWorld(point);
        return { x, z, y: sampleWalkableElevation(x, z, grid, sampleElevation(x, z) + STEP_UP_HEIGHT) };
      }),
    })),
  ];
  for (const { source, points } of routes) {
    if (points.length < 2 || !points.some(({ x, z }) => inside(bounds, x, z))) continue;
    for (const route of [points, [...points].reverse()]) {
      const result = walkRoute(grid, route);
      if (!result.reached || result.largestDrop > 0.75) {
        add({ kind: 'disconnected-stair', position: result.reached ? result.dropPosition : result.position, source,
          detail: result.reached ? `Fell ${result.largestDrop.toFixed(2)} m during the traverse.`
            : `Could not reach waypoint ${result.waypoint} at its specified grade.` });
      }
    }
  }

  for (const { id, points, startY, endY, minY, bidirectional } of geiselRoutes) {
    if (!points.some(([x, z]) => inside(bounds, x, z))) continue;
    for (const reverse of bidirectional ? [false, true] : [false]) {
      const route: Waypoint[] = (reverse ? [...points].reverse() : points).map(([x, z]) => ({ x, z }));
      const first = route[0];
      first.y = sampleWalkableElevation(first.x, first.z, grid, (reverse ? endY : startY) + 0.3);
      route[route.length - 1].y = reverse ? startY : endY;
      const result = walkRoute(grid, route);
      if (!result.reached || result.lowestPosition.y < minY) {
        add({ kind: id.includes('stair') ? 'disconnected-stair' : 'blocked-route',
          position: result.reached ? result.lowestPosition : result.position,
          source: `src/world/geiselWalkRoutes.json#${id}`,
          detail: result.reached ? `Route dropped below its minimum grade of ${minY} m.`
            : `Could not reach waypoint ${result.waypoint} at its specified grade.` });
      }
    }
  }

  const nearby: ColliderBox[] = [];
  const seen = new Set<ColliderBox>();
  for (const box of world.colliders) {
    if (!inside(bounds, box.cx, box.cz)) continue;
    const source = box.source ?? box.id;
    if (source.startsWith('props:') && !/shelter_bench|canopy_roof/.test(box.id)) {
      const bottom = box.cy - box.halfH;
      const top = box.cy + box.halfH;
      const support = sampleWalkableElevation(box.cx, box.cz, grid, Math.min(bottom + STEP_UP_HEIGHT, top - 0.01));
      const position = { x: box.cx, y: bottom, z: box.cz };
      if (bottom - support > 0.65) add({ kind: 'floating-prop', source, position,
        detail: `${box.id} starts ${(bottom - support).toFixed(2)} m above walkable support.` });
      if (support - top > 0.2) add({ kind: 'buried-prop', source, position: { ...position, y: top },
        detail: `${box.id} ends ${(support - top).toFixed(2)} m below ground.` });
    }
    if (!box.walkableTop) continue;
    if (Math.max(box.halfW, box.halfD) < 1.2 || Math.min(box.halfW, box.halfD) < 0.5 ||
        /roof|tread|step|stair/i.test(box.id + source)) continue;
    const y = box.cy + box.halfH;
    if (y < sampleElevation(box.cx, box.cz) + 0.6) continue;
    for (const [axis, edge, span] of [[0, box.halfW, box.halfD], [1, box.halfD, box.halfW]]) {
      for (const sign of [-1, 1]) {
        for (let along = -span + 0.5; along <= span - 0.5; along += Math.max(1, span / 10)) {
          const edgeZ = axis === 0 ? along : sign * edge;
          const deckY = y + (box.rampSlopeZ ?? 0) * edgeZ;
          const point = worldPoint(box, axis === 0 ? sign * edge : along, edgeZ, deckY);
          const outside = worldPoint(box, axis === 0 ? sign * (edge + 0.45) : along,
            axis === 1 ? sign * (edge + 0.45) : along, deckY);
          const drop = deckY - sampleWalkableElevation(outside.x, outside.z, grid, deckY + STEP_UP_HEIGHT);
          if (drop <= 0.75) continue;
          grid.queryRadius(point.x, point.z, 0.55, nearby, seen);
          const guarded = nearby.some((barrier) => {
            if (barrier === box || barrier.walkableTop || barrier.cy + barrier.halfH < deckY + 0.7 ||
                barrier.cy - barrier.halfH > deckY + 1) return false;
            const [x, z] = local(barrier, point.x, point.z);
            return Math.abs(x) <= barrier.halfW + 0.4 && Math.abs(z) <= barrier.halfD + 0.4;
          });
          if (!guarded) add({ kind: 'unguarded-drop', source, position: point,
            detail: `Walkable edge drops ${drop.toFixed(2)} m. No rail or wall collider found.` });
        }
      }
    }
  }
}

// Raster sweep for drops off walkable ground. The collider-edge check above only sees the edges of
// walkable boxes; this one also covers terrain, paths laid on terrain and the ground beside walls.
// A standing level is the terrain (when it is gentle enough to stand on) or any walkable collider
// top at the cell. From each level it looks 0.5 m and 1 m out in eight directions. A fall of more
// than 0.75 m counts unless a collider that a player cannot step over lies across the way. The player
// capsule cannot bring its centre closer than its radius to such a collider, so a barrier within 0.3 m
// of the path counts. Furniture tops (props) are not treated as standing levels.
const SWEEP_DIRECTIONS = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]);

function terrainDropIssues(grid: ColliderSpatialHash, bounds: Bounds, add: (issue: Issue) => void) {
  const nearby: ColliderBox[] = [];
  const seen = new Set<ColliderBox>();
  const contains = (box: ColliderBox, x: number, z: number, pad: number) => {
    const [lx, lz] = local(box, x, z);
    return Math.abs(lx) <= box.halfW + pad && Math.abs(lz) <= box.halfD + pad;
  };
  const gap = (box: ColliderBox, x: number, z: number) => {
    const [lx, lz] = local(box, x, z);
    return Math.hypot(Math.max(0, Math.abs(lx) - box.halfW), Math.max(0, Math.abs(lz) - box.halfD));
  };
  // Anything the player cannot step onto from y and does not pass under.
  const blocks = (box: ColliderBox, y: number) => {
    const top = box.cy + box.halfH + Math.abs(box.rampSlopeZ ?? 0) * box.halfD;
    return top >= y + 0.7 && box.cy - box.halfH <= y + 1;
  };
  for (let x = Math.ceil(bounds[0]) + 0.5; x < bounds[2]; x += 1) {
    for (let z = Math.ceil(bounds[1]) + 0.5; z < bounds[3]; z += 1) {
      const ground = sampleElevation(x, z);
      nearby.length = 0;
      seen.clear();
      grid.queryRadius(x, z, 2.6, nearby, seen);
      const levels: Array<{ y: number; box?: ColliderBox }> = [];
      const gradient = Math.max(Math.abs(sampleElevation(x + 0.5, z) - sampleElevation(x - 0.5, z)),
        Math.abs(sampleElevation(x, z + 0.5) - sampleElevation(x, z - 0.5)));
      if (gradient < 0.35) levels.push({ y: ground });
      for (const box of nearby) {
        if (!box.walkableTop || !contains(box, x, z, 0)) continue;
        if (Math.max(box.halfW, box.halfD) < 0.6 || (box.source ?? '').startsWith('props:') ||
            /roof|tread|step|stair/i.test(box.id + (box.source ?? ''))) continue;
        const [, lz] = local(box, x, z);
        const y = box.cy + box.halfH + (box.rampSlopeZ ?? 0) * lz;
        if (y > ground + 0.05) levels.push({ y, box });
      }
      for (const { y, box: standing } of levels) {
        // A level under a solid body, or capped by a higher deck within head height, is not reachable.
        if (nearby.some((box) => box !== standing && contains(box, x, z, 0) &&
            box.cy + box.halfH > y + STEP_UP_HEIGHT && box.cy - box.halfH < y + 1.7)) continue;
        let worst = 0;
        let worstAt = { x, z };
        for (const [dx, dz] of SWEEP_DIRECTIONS) {
          for (const reach of [0.5, 1]) {
            const px = x + dx * reach, pz = z + dz * reach;
            const drop = y - sampleWalkableElevation(px, pz, grid, y + STEP_UP_HEIGHT);
            if (drop <= 0.75 || drop <= worst) continue;
            // A barrier guards the step when the path closes to within 0.3 m of it.
            const guarded = nearby.some((box) => {
              if (box === standing || !blocks(box, y)) return false;
              const start = gap(box, x, z);
              for (let t = 0.1; t <= reach + 1e-6; t += 0.1) {
                const d = gap(box, x + dx * t, z + dz * t);
                if (d < 0.3 && d < start) return true;
              }
              return false;
            });
            if (guarded) break;
            worst = drop;
            worstAt = { x: px, z: pz };
          }
        }
        if (worst <= 0.75) continue;
        const source = standing ? standing.source ?? standing.id
          : `terrainSculpt.json#${featuresAt(x, z)[0] ?? 'survey'}`;
        add({ kind: 'unguarded-terrain-drop', source, position: { x, y, z },
          detail: `Walkable ${standing ? 'surface' : 'ground'} falls ${worst.toFixed(2)} m within 1 m toward ` +
            `(${worstAt.x.toFixed(1)}, ${worstAt.z.toFixed(1)}) with no blocking collider.` });
      }
    }
  }
}

type SurfaceSample = { source: string; y: number; nx: number; nz: number };
type Wall = { position: WorldCoord; source: string; area: number; normal: THREE.Vector3; radius: number; glass: boolean };

function meshIssues(world: BuiltUcsdWorld, bounds: Bounds, add: (issue: Issue) => void) {
  const pavement = /campusData\.PATHS|osmPaths|courtyard|grounds|landscape|(?:plaza|terrace|pavement|paver|deck|asphalt|walkway)/i;
  const windows = /glass|glaz|window|curtain/i;
  const samples = new Map<string, SurfaceSample[]>();
  const walls: Wall[] = [];
  const box = new THREE.Box3();
  const instance = new THREE.Matrix4();
  const matrix = new THREE.Matrix4();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), normal = new THREE.Vector3();
  const point = new THREE.Vector3();
  world.group.updateMatrixWorld(true);
  world.group.traverse((mesh) => {
    if (!(mesh instanceof THREE.Mesh) || !mesh.visible || !mesh.geometry.attributes.position) return;
    const inherited = sourceOf(mesh) ?? mesh.name;
    if (!inherited || /^(terrain|foliage|stuart:)/.test(inherited)) return;
    const { geometry } = mesh;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    if (!geometry.boundingBox) return;
    const positions = geometry.attributes.position;
    const indices = geometry.index;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const groups = geometry.groups.length && materials.length > 1
      ? geometry.groups : [{ start: 0, count: indices?.count ?? positions.count, materialIndex: 0 }];
    const count = mesh instanceof THREE.InstancedMesh ? mesh.count : 1;
    for (let index = 0; index < count; index++) {
      matrix.copy(mesh.matrixWorld);
      if (mesh instanceof THREE.InstancedMesh) {
        mesh.getMatrixAt(index, instance);
        matrix.multiply(instance);
      }
      box.copy(geometry.boundingBox).applyMatrix4(matrix);
      if (box.max.x < bounds[0] || box.max.z < bounds[1] || box.min.x > bounds[2] || box.min.z > bounds[3]) continue;
      const source = sourceOf(mesh, index) ?? inherited;
      const name = `${source} ${mesh.name}`;
      for (const group of groups) {
        const material = materials[group.materialIndex ?? 0];
        if (!material || !material.visible) continue;
        const label = `${name} ${material.name}`;
        const paved = pavement.test(label) && !/bed|lawn|water|markings/i.test(label);
        const facade = /building|facade|wall|recipe/i.test(label);
        if (!paved && !facade) continue;
        for (let offset = group.start; offset + 2 < group.start + group.count; offset += 3) {
          a.fromBufferAttribute(positions, indices ? indices.getX(offset) : offset).applyMatrix4(matrix);
          b.fromBufferAttribute(positions, indices ? indices.getX(offset + 1) : offset + 1).applyMatrix4(matrix);
          c.fromBufferAttribute(positions, indices ? indices.getX(offset + 2) : offset + 2).applyMatrix4(matrix);
          ab.subVectors(b, a); ac.subVectors(c, a);
          normal.crossVectors(ab, ac);
          const area = normal.length() / 2;
          if (area < 0.06) continue;
          normal.multiplyScalar(1 / (area * 2));
          point.copy(a).add(b).add(c).multiplyScalar(1 / 3);
          if (facade && inside(bounds, point.x, point.z) &&
              Math.abs(normal.y) < 0.15 && (area >= 16 || windows.test(label))) {
            walls.push({ position: { x: point.x, y: point.y, z: point.z }, source, area,
              normal: normal.clone(), radius: Math.max(a.distanceTo(point), b.distanceTo(point), c.distanceTo(point)),
              glass: windows.test(label) });
          }
          if (!paved || normal.y < 0.72) continue;
          for (const weights of [[1 / 3, 1 / 3, 1 / 3], [0.6, 0.2, 0.2], [0.2, 0.6, 0.2], [0.2, 0.2, 0.6]]) {
            point.copy(a).multiplyScalar(weights[0]).addScaledVector(b, weights[1]).addScaledVector(c, weights[2]);
            if (!inside(bounds, point.x, point.z)) continue;
            const position = { x: point.x, y: point.y, z: point.z };
            const ground = sampleElevation(point.x, point.z);
            if (ground - point.y > 0.075) add({ kind: 'terrain-through-paving', source, position,
              detail: `Ground is ${(ground - point.y).toFixed(2)} m above the surface.` });
          }
          // Evaluate both triangles at the same XZ to distinguish close surfaces from
          // adjacent sloped triangles that just happen to occupy the same grid cell.
          const x0 = Math.ceil(Math.max(bounds[0], Math.min(a.x, b.x, c.x)) * 2);
          const z0 = Math.ceil(Math.max(bounds[1], Math.min(a.z, b.z, c.z)) * 2);
          const x1 = Math.floor(Math.min(bounds[2], Math.max(a.x, b.x, c.x)) * 2);
          const z1 = Math.floor(Math.min(bounds[3], Math.max(a.z, b.z, c.z)) * 2);
          const determinant = ab.x * ac.z - ab.z * ac.x;
          for (let ix = x0; ix <= x1; ix++) {
            for (let iz = z0; iz <= z1; iz++) {
              const x = ix / 2, z = iz / 2;
              const dx = x - a.x, dz = z - a.z;
              const u = (dx * ac.z - dz * ac.x) / determinant;
              const v = (ab.x * dz - ab.z * dx) / determinant;
              if (u < -1e-5 || v < -1e-5 || u + v > 1.00001) continue;
              const y = a.y + u * ab.y + v * ac.y;
              const key = `${ix},${iz}`;
              const nearby = samples.get(key) ?? [];
              const other = nearby.find((entry) => entry.source !== source && Math.abs(entry.y - y) < 0.024 &&
                Math.hypot(normal.x - entry.nx, normal.z - entry.nz) < 0.12);
              if (other) add({ kind: 'overlapping-surfaces', source, position: { x, y, z },
                detail: `Within 2.4 cm of ${other.source}. Check for visible flicker.` });
              if (!nearby.some((entry) => entry.source === source && Math.abs(entry.y - y) < 0.024)) {
                nearby.push({ source, y, nx: normal.x, nz: normal.z });
                samples.set(key, nearby);
              }
            }
          }
        }
      }
    }
  });
  const glazed = walls.filter(({ glass }) => glass);
  for (const wall of walls) {
    if (wall.glass || wall.area < 24) continue;
    const { position, normal, radius } = wall;
    const hasWindows = glazed.some(({ position: window, normal: orientation }) => {
      const dx = window.x - position.x, dy = window.y - position.y, dz = window.z - position.z;
      return Math.abs(normal.dot(orientation)) > 0.92 && Math.abs(dx * normal.x + dz * normal.z) < 0.55 &&
        Math.hypot(dx, dy, dz) < radius + 0.5;
    });
    if (!hasWindows && position.y - sampleElevation(position.x, position.z) < 18) {
      add({ kind: 'blank-wall', source: wall.source, position,
        detail: `An opaque ${wall.area.toFixed(1)} m² face has no glazing detected nearby. Compare with site photos.` });
    }
  }
}

export function auditWorld(world: BuiltUcsdWorld, { bounds, limit = 30 }: { bounds: Bounds; limit?: number }) {
  if (bounds.length !== 4 || !bounds.every(Number.isFinite) || bounds[0] >= bounds[2] || bounds[1] >= bounds[3]) {
    throw new Error('Provide bounds as minX,minZ,maxX,maxZ.');
  }
  if (!Number.isInteger(limit) || limit < 0) throw new Error('Limit must be a nonnegative integer.');
  const counts: Partial<Record<IssueKind, number>> = {};
  const groups = new Map<IssueKind, Issue[]>();
  const seen = new Set<string>();
  const add = (issue: Issue) => {
    const { kind, position: { x, y, z }, source } = issue;
    if (!inside(bounds, x, z)) return;
    const cell = `${kind}:${Math.floor(x / 3)},${Math.floor(y / 2)},${Math.floor(z / 3)}:${source}`;
    if (seen.has(cell)) return;
    seen.add(cell);
    counts[kind] = (counts[kind] ?? 0) + 1;
    const issues = groups.get(kind) ?? [];
    if (issues.length < limit) issues.push(issue);
    groups.set(kind, issues);
  };
  const grid = new ColliderSpatialHash(world.colliders);
  routeIssues(world, grid, bounds, add);
  terrainDropIssues(grid, bounds, add);
  meshIssues(world, bounds, add);
  const issues: Issue[] = [];
  for (let i = 0; issues.length < limit && [...groups.values()].some((items) => i < items.length); i++) {
    for (const group of groups.values()) {
      if (group[i] && issues.length < limit) issues.push(group[i]);
    }
  }
  return { bounds, counts, issues };
}
