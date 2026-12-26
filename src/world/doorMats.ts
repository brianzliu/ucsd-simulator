/**
 * The entrances the player can try. Each has a woven mat with the name of the building, whose edge lights up
 * as the player comes near. A door that opens keeps its edge lit and has an "Open" board beside it.
 */
import { markRedrawn } from '../engine/canvasRelease';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ColliderBox, DoorPortalWorld } from '../types/world';
import { hasOwnName } from './buildingNames';
import { PAVING_LIFT, type SolidGrid } from './spotFinder';
import { sampleElevation } from './terrain';
import { sampleWalkingGround } from './walkingGround';

const HALF_W = 1.1;
const HALF_D = 0.62;
const EDGE = 0.045;
/** Above the sampled paving, so that small differences of the drawn ground stay hidden. */
const LIFT = 0.025;
/** A mat needs ground this level and this even; doors on stairs and banks go without. */
const STEEPEST = 0.13;
const ROUGHEST = 0.09;
const NAME_W = 1024;
const NAME_H = 192;
/** There are some 400 mats, so only the nearest ones carry their lettering. */
const LETTERED = 6;
const READ_METERS = 22;
const FONT = '"Helvetica Neue", Arial, sans-serif';
const WEAVE = '#1b2433';

export interface DoorMats {
  group: THREE.Group;
  colliders: ColliderBox[];
  /** Call every frame with the player's place and the door they stand at. */
  update(dt: number, player: { x: number; z: number }, nearbyId: string | null): void;
}

function sheet(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** The name without what is in brackets, on one or two lines that fit the mat. */
function letter(ctx: CanvasRenderingContext2D, name: string): void {
  ctx.fillStyle = WEAVE;
  ctx.fillRect(0, 0, NAME_W, NAME_H);
  if (!hasOwnName(name)) return;
  ctx.fillStyle = '#e8eef6';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const text = name.replace(/\s*\(.*?\)/g, '').trim(), words = text.split(' ');
  const width = (line: string, size: number) => { ctx.font = `700 ${size}px ${FONT}`; return ctx.measureText(line).width; };
  let lines = [text], size = 104;
  if (words.length > 1 && width(text, 72) > NAME_W - 60) {
    const splits = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
    lines = splits.sort((a, b) => Math.max(...a.map((l) => width(l, 72))) - Math.max(...b.map((l) => width(l, 72))))[0];
    size = 80;
  }
  while (size > 20 && Math.max(...lines.map((line) => width(line, size))) > NAME_W - 60) size -= 2;
  ctx.font = `700 ${size}px ${FONT}`;
  lines.forEach((line, i) => ctx.fillText(line, NAME_W / 2, NAME_H / 2 + (i - (lines.length - 1) / 2) * size * 1.12));
}

const SQUARE = 6;
const square = (x: number, z: number): number => (Math.floor(x / SQUARE) + 4096) * 8192 + Math.floor(z / SQUARE) + 4096;
/** Triangles are looked up this far from a mat, and a mat moves out from its door by less than 2.5 m. */
const LOOK = 3, KEEP = LOOK + 2.5;

/**
 * The scenery around the doors as drawn. Colliders and the sampled ground miss some glass fronts, plinths and forecourts.
 * It copies the few triangles near a door, so that the rest of each part can be let go before the next one is built.
 */
export class DoorSurroundings {
  private readonly cells = new Map<number, number[]>();
  /** World corners of the triangles near each door, nine numbers each. */
  private readonly triangles: number[][];
  private readonly zones: THREE.Box3[];

  constructor(readonly doors: readonly DoorPortalWorld[]) {
    this.triangles = doors.map(() => []);
    // A mat lies on the terrain or on paving a little above it, wherever the door itself is.
    this.zones = doors.map(({ worldPos: { x, z } }) => {
      let low = Infinity, high = -Infinity;
      for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) {
        const y = sampleElevation(x + dx, z + dz);
        low = Math.min(low, y);
        high = Math.max(high, y);
      }
      return new THREE.Box3(new THREE.Vector3(x - KEEP, low - 1.5, z - KEEP), new THREE.Vector3(x + KEEP, high + PAVING_LIFT + 2, z + KEEP));
    });
    this.zones.forEach(({ min, max }, door) => {
      for (let x = Math.floor(min.x / SQUARE) * SQUARE; x <= max.x; x += SQUARE) for (let z = Math.floor(min.z / SQUARE) * SQUARE; z <= max.z; z += SQUARE) {
        const key = square(x, z), here = this.cells.get(key);
        if (here) here.push(door); else this.cells.set(key, [door]);
      }
    });
  }

  add(part: THREE.Object3D): void {
    const box = new THREE.Box3(), matrix = new THREE.Matrix4(), near = new Set<number>();
    part.updateWorldMatrix(true, true);
    part.traverse((mesh) => {
      if (!(mesh instanceof THREE.Mesh) || mesh instanceof THREE.SkinnedMesh) return;
      const geometry = mesh.geometry as THREE.BufferGeometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      for (let i = 0; i < (mesh instanceof THREE.InstancedMesh ? mesh.count : 1); i++) {
        if (mesh instanceof THREE.InstancedMesh) { mesh.getMatrixAt(i, matrix); matrix.premultiply(mesh.matrixWorld); } else matrix.copy(mesh.matrixWorld);
        box.copy(geometry.boundingBox!).applyMatrix4(matrix);
        near.clear();
        for (let x = Math.floor(box.min.x / SQUARE) * SQUARE; x <= box.max.x; x += SQUARE) for (let z = Math.floor(box.min.z / SQUARE) * SQUARE; z <= box.max.z; z += SQUARE) {
          for (const door of this.cells.get(square(x, z)) ?? []) if (this.zones[door].intersectsBox(box)) near.add(door);
        }
        for (const door of near) this.copy(geometry, matrix, door);
      }
    });
  }

  private copy(geometry: THREE.BufferGeometry, matrix: THREE.Matrix4, door: number): void {
    const out = this.triangles[door], zone = this.zones[door], corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], bounds = new THREE.Box3();
    // Most triangles are ruled out in the space of the mesh, before any of them is moved into the world.
    const { min, max } = zone.clone().applyMatrix4(matrix.clone().invert());
    const position = geometry.getAttribute('position'), index = geometry.getIndex(), count = index?.count ?? position.count;
    for (let i = 0; i + 2 < count; i += 3) {
      const ia = index ? index.getX(i) : i, ib = index ? index.getX(i + 1) : i + 1, ic = index ? index.getX(i + 2) : i + 2;
      const ax = position.getX(ia), bx = position.getX(ib), cx = position.getX(ic);
      if ((ax < min.x && bx < min.x && cx < min.x) || (ax > max.x && bx > max.x && cx > max.x)) continue;
      const az = position.getZ(ia), bz = position.getZ(ib), cz = position.getZ(ic);
      if ((az < min.z && bz < min.z && cz < min.z) || (az > max.z && bz > max.z && cz > max.z)) continue;
      const ay = position.getY(ia), by = position.getY(ib), cy = position.getY(ic);
      if ((ay < min.y && by < min.y && cy < min.y) || (ay > max.y && by > max.y && cy > max.y)) continue;
      corners[0].set(ax, ay, az); corners[1].set(bx, by, bz); corners[2].set(cx, cy, cz);
      for (const corner of corners) corner.applyMatrix4(matrix);
      if (bounds.setFromPoints(corners).intersectsBox(zone)) for (const { x, y, z } of corners) out.push(x, y, z);
    }
  }

  /** Lets the copies go once the mats are laid. */
  clear(): void { this.triangles.length = 0; }

  /** The triangles of a door that come near (x, y, z), where its mat may lie. */
  around(door: number, x: number, y: number, z: number): Float64Array {
    const from = this.triangles[door], out: number[] = [], bounds = new THREE.Box3(), corner = new THREE.Vector3();
    const zone = new THREE.Box3(new THREE.Vector3(x - LOOK, y - 1, z - LOOK), new THREE.Vector3(x + LOOK, y + 1.6, z + LOOK));
    for (let i = 0; i < from.length; i += 9) {
      bounds.makeEmpty();
      for (let k = i; k < i + 9; k += 3) bounds.expandByPoint(corner.fromArray(from, k));
      if (bounds.intersectsBox(zone)) for (let k = i; k < i + 9; k++) out.push(from[k]);
    }
    return Float64Array.from(out);
  }
}

/** How far a mat at the origin of `place` has to move along its z to come clear of walls and columns. */
function pushOut(triangles: Float64Array, place: THREE.Matrix4): number {
  const toMat = place.clone().invert(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  let clear = -HALF_D;
  for (let i = 0; i < triangles.length; i += 9) {
    a.fromArray(triangles, i).applyMatrix4(toMat);
    b.fromArray(triangles, i + 3).applyMatrix4(toMat);
    c.fromArray(triangles, i + 6).applyMatrix4(toMat);
    if (Math.max(a.y, b.y, c.y) < 0.4 || Math.min(a.y, b.y, c.y) > 1.2) continue;
    if (Math.max(a.z, b.z, c.z) < clear || Math.min(a.z, b.z, c.z) > HALF_D) continue;
    // Upright faces are lines from above. Keep the part of each edge that is beside the mat.
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      const from = p.x < q.x ? p : q, to = p.x < q.x ? q : p, x0 = Math.max(from.x, -HALF_W), x1 = Math.min(to.x, HALF_W);
      if (x0 > x1) continue;
      const run = to.x - from.x, at = (x: number) => (run < 1e-5 ? Math.max(from.z, to.z) : from.z + (to.z - from.z) * (x - from.x) / run), z = Math.max(at(x0), at(x1));
      if (z < HALF_D && z > clear) clear = z;
    }
  }
  return clear > -HALF_D ? clear + HALF_D + EDGE + 0.03 : 0;
}

/** How far the drawn surface rises above any of the spots, looking 0.35 m up. */
function riseOver(triangles: Float64Array, spots: ReadonlyArray<{ x: number; y: number; z: number }>): number {
  let rise = 0;
  for (let i = 0; i < triangles.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = triangles.subarray(i, i + 9), area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (Math.abs(area) < 1e-6) continue;
    for (const { x, y, z } of spots) {
      const v = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / area, w = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / area;
      if (v < 0 || w < 0 || v + w > 1) continue;
      const up = ay + (by - ay) * v + (cy - ay) * w - y;
      if (up > rise && up < 0.35) rise = up;
    }
  }
  return rise;
}

export function buildDoorMats(solids: SolidGrid, drawn: DoorSurroundings): DoorMats {
  const group = new THREE.Group();
  group.name = 'ucsd_door_mats';
  const ribs = sheet(64, 64, (ctx) => {
    ctx.fillStyle = WEAVE;
    ctx.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 16) { ctx.fillStyle = '#263247'; ctx.fillRect(0, y, 64, 7); ctx.fillStyle = '#131a26'; ctx.fillRect(0, y + 12, 64, 3); }
  });
  ribs.wrapS = ribs.wrapT = THREE.RepeatWrapping;

  const pile: THREE.BufferGeometry[] = [], rims: THREE.BufferGeometry[] = [], open: THREE.BufferGeometry[] = [];
  const boards: THREE.BufferGeometry[] = [], sides: THREE.BufferGeometry[] = [], faces: THREE.BufferGeometry[] = [];
  const words: Word[] = [];
  const colliders: ColliderBox[] = [], edges = new Map<string, THREE.BufferGeometry>();

  for (const [number, door] of drawn.doors.entries()) {
    let { x: cx, z: cz } = door.worldPos;
    const sin = Math.sin(door.worldYawRad), cos = Math.cos(door.worldYawRad);
    // Local x runs to the right of someone facing the door, z away from it.
    const world = (x: number, z: number) => ({ x: cx + x * cos + z * sin, z: cz - x * sin + z * cos });
    const ground = (x: number, z: number) => { const p = world(x, z); return Math.max(solids.groundAt(p.x, p.z), sampleWalkingGround(p.x, p.z)); };
    // Move out from walls and columns if the mat would run into them.
    const clear = () => [-0.8, 0, 0.8].every((x) => [-0.3, 0.3].every((z) => { const p = world(x, z); return !solids.hits(p.x, p.z, ground(x, z), 0.3); }));
    let moved = 0;
    const out = (by: number) => { cx += sin * by; cz += cos * by; moved += by; };
    while (moved < 1.5 && !clear()) out(0.3);
    const triangles = drawn.around(number, cx, ground(0, 0), cz);
    const push = () => pushOut(triangles, new THREE.Matrix4().makeRotationY(door.worldYawRad).setPosition(cx, ground(0, 0), cz));
    for (let by = push(); by > 0 && moved < 2.2; by = push()) out(by);
    if (moved >= 2.2 || !clear()) continue;
    const spots = [-1, -0.5, 0, 0.5, 1].flatMap((x) => [-1, -0.5, 0, 0.5, 1].map((z) => ({ x: x * HALF_W, z: z * HALF_D, y: 0 })));
    for (const spot of spots) spot.y = ground(spot.x, spot.z);
    const sum = (of: (spot: typeof spots[number]) => number) => spots.reduce((total, spot) => total + of(spot), 0);
    const mean = sum(({ y }) => y) / spots.length, slopeX = sum(({ x, y }) => x * y) / sum(({ x }) => x * x), slopeZ = sum(({ z, y }) => z * y) / sum(({ z }) => z * z);
    const over = Math.max(...spots.map(({ x, y, z }) => y - mean - slopeX * x - slopeZ * z));
    if (Math.hypot(slopeX, slopeZ) > STEEPEST || over > ROUGHEST) continue;
    const hidden = riseOver(triangles, [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1]].map(([x, z]) => ({ ...world(x * HALF_W, z * HALF_D), y: mean + over + slopeX * x * HALF_W + slopeZ * z * HALF_D })));
    if (hidden > 0.3) continue;
    const top = (x: number, z: number) => mean + over + hidden + slopeX * x + slopeZ * z + LIFT;
    const lay = (x0: number, x1: number, z0: number, z1: number, lift: number): THREE.PlaneGeometry => {
      const flat = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
      flat.rotateX(-Math.PI / 2);
      const position = flat.getAttribute('position');
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i) + (x0 + x1) / 2, z = position.getZ(i) + (z0 + z1) / 2, at = world(x, z);
        position.setXYZ(i, at.x, top(x, z) + lift, at.z);
      }
      flat.computeVertexNormals();
      return flat;
    };
    const mat = lay(-HALF_W, HALF_W, -HALF_D, HALF_D, 0), uv = mat.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * HALF_W * 5, uv.getY(i) * HALF_D * 5);
    pile.push(mat);
    const wide = HALF_W - 0.14, deep = wide * NAME_H / NAME_W;
    // A door that opens is known by the name in brackets, such as LionTree Arena in RIMAC.
    const name = (door.spec.status === 'ready' && door.buildingName.match(/\((.+)\)/)?.[1]) || door.buildingName;
    words.push({ name, x: cx, z: cz, geometry: lay(-wide, wide, -deep, deep, 0.004) });
    // The sides reach down to the paving, so a mat over an uneven spot does not hover.
    const w = HALF_W + EDGE, d = HALF_D + EDGE, corners = [[-w, d], [w, d], [w, -d], [-w, -d]];
    const points: number[] = [];
    corners.forEach(([x, z], i) => {
      const [nx, nz] = corners[(i + 1) % 4], a = world(x, z), b = world(nx, nz), ya = top(x, z), yb = top(nx, nz), deep = over + hidden + LIFT + 0.06;
      points.push(a.x, ya, a.z, a.x, ya - deep, a.z, b.x, yb, b.z, b.x, yb, b.z, a.x, ya - deep, a.z, b.x, yb - deep, b.z);
    });
    const side = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    side.computeVertexNormals();
    sides.push(side);
    const rim = mergeGeometries([
      lay(-HALF_W, HALF_W, -HALF_D - EDGE, -HALF_D, 0.002), lay(-HALF_W, HALF_W, HALF_D, HALF_D + EDGE, 0.002),
      lay(-HALF_W - EDGE, -HALF_W, -HALF_D - EDGE, HALF_D + EDGE, 0.002), lay(HALF_W, HALF_W + EDGE, -HALF_D - EDGE, HALF_D + EDGE, 0.002),
    ]);
    if (door.spec.status !== 'ready') {
      rims.push(rim);
      edges.set(door.spec.id, rim);
      continue;
    }
    open.push(rim);
    // A folding board at the right of the mat, turned a little towards people walking up.
    const y = ground(1.75, 0.55), p = world(1.75, 0.55), yaw = door.worldYawRad - 0.25;
    const stand = new THREE.Matrix4().makeRotationY(yaw).setPosition(p.x, y, p.z);
    for (const face of [1, -1]) {
      const lean = new THREE.Matrix4().makeRotationY(face > 0 ? 0 : Math.PI).multiply(new THREE.Matrix4().makeTranslation(0, 0.56, 0.17)).multiply(new THREE.Matrix4().makeRotationX(-0.2));
      boards.push(new THREE.BoxGeometry(0.7, 1.14, 0.03).applyMatrix4(lean).applyMatrix4(stand));
      faces.push(new THREE.PlaneGeometry(0.62, 1.02).translate(0, 0.01, 0.017).applyMatrix4(lean).applyMatrix4(stand));
    }
    colliders.push({ id: `door_board_${door.spec.id}`, cx: p.x, cy: y + 0.55, cz: p.z, halfW: 0.36, halfH: 0.55, halfD: 0.3, rotY: yaw, walkableTop: false, tag: 'door_board' });
  }

  drawn.clear();

  const add = (parts: THREE.BufferGeometry[], material: THREE.Material, label: string, shadow = false): void => {
    if (!parts.length) { material.dispose(); return; }
    const mesh = new THREE.Mesh(mergeGeometries(parts), material);
    mesh.name = `door_mats_${label}`;
    mesh.receiveShadow = true;
    mesh.castShadow = shadow;
    group.add(mesh);
  };
  add(pile, new THREE.MeshStandardMaterial({ map: ribs, roughness: 1 }), 'pile');
  add(sides, new THREE.MeshStandardMaterial({ color: 0x1b2433, roughness: 1 }), 'sides');
  add(rims, new THREE.MeshStandardMaterial({ color: 0x8d97a5, roughness: 0.45, metalness: 0.5 }), 'edges');
  add(open, new THREE.MeshBasicMaterial({ color: 0x4d9bff }), 'open_edges');
  add(boards, new THREE.MeshStandardMaterial({ color: 0x22324d, roughness: 0.6 }), 'boards', true);
  add(faces, new THREE.MeshStandardMaterial({ roughness: 0.6, map: sheet(320, 526, (ctx) => {
    ctx.fillStyle = '#1f5fc4';
    ctx.fillRect(0, 0, 320, 526);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 104px ${FONT}`;
    ctx.fillText('Open', 26, 128);
    ctx.font = `500 46px ${FONT}`;
    ctx.fillText('Come on in', 28, 196);
    ctx.fillRect(28, 470, 264, 8);
  }) }), 'board_faces');

  return { group, colliders, update: lightMats(group, words, edges) };
}

interface Word { name: string; x: number; z: number; geometry: THREE.BufferGeometry }

/** The lettering and lit edge that follow the player. Apart from the laying of the mats, so as not to keep the collider grid. */
function lightMats(group: THREE.Group, words: readonly Word[], edges: ReadonlyMap<string, THREE.BufferGeometry>): DoorMats['update'] {
  const glow = new THREE.MeshBasicMaterial({ color: 0x4d9bff, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const lit = new THREE.Mesh(new THREE.BufferGeometry(), glow);
  lit.name = 'door_mats_lit_edge';
  lit.visible = false;
  // The edge and the lettering move from door to door, so they stay out of the static batches.
  const moving = new THREE.Group();
  moving.name = 'door_mats_light';
  moving.userData.moves = true;
  moving.add(lit);
  group.add(moving);
  const cards = Array.from({ length: Math.min(LETTERED, words.length) }, () => {
    const canvas = document.createElement('canvas');
    canvas.width = NAME_W;
    canvas.height = NAME_H;
    const texture = new THREE.CanvasTexture(canvas);
    markRedrawn(texture);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ map: texture, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    mesh.name = 'door_mats_name';
    mesh.receiveShadow = true;
    mesh.visible = false;
    moving.add(mesh);
    return { mesh, texture, ctx: canvas.getContext('2d')!, word: null as typeof words[number] | null };
  });
  const write = (player: { x: number; z: number }): void => {
    const near = words.map((word) => ({ word, away: Math.hypot(word.x - player.x, word.z - player.z) }))
      .filter(({ away }) => away < READ_METERS).sort((a, b) => a.away - b.away).slice(0, cards.length).map(({ word }) => word);
    for (const card of cards) if (card.word && !near.includes(card.word)) { card.word = null; card.mesh.visible = false; }
    for (const word of near) {
      if (cards.some((card) => card.word === word)) continue;
      const card = cards.find((free) => !free.word)!;
      card.word = word;
      card.mesh.geometry = word.geometry;
      card.mesh.visible = true;
      letter(card.ctx, word.name);
      card.texture.needsUpdate = true;
    }
  };
  let shown: string | null = null, wait = 0;
  return (dt, player, nearbyId) => {
    wait -= dt;
    if (wait <= 0) { wait = 0.3; write(player); }
    const next = nearbyId !== null && edges.has(nearbyId) ? nearbyId : null;
    if (next && next !== shown) { shown = next; lit.geometry = edges.get(next)!; glow.opacity = 0; }
    glow.opacity = Math.min(1, Math.max(0, glow.opacity + (next ? dt : -dt) / 0.3));
    lit.visible = glow.opacity > 0;
  };
}
