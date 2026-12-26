import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ColliderBox } from '../types/world';
import { sampleElevation } from './terrain';
import {
  GEISEL_BERM_WALLS, GEISEL_CENTER, GEISEL_COURT_ABUTMENTS, GEISEL_DROP_RAILS, GEISEL_ENTRANCE_COURT_EDGES,
  GEISEL_FORUM_PARAPETS, GEISEL_FORUM_Y,
} from './geiselSite';
import { buildCourtMouth, buildEntranceFurniture, buildIvy, type IvyRun } from './geiselEntrance';
import { boardConcrete } from './geiselMaterials';
import { buildSeussMemorial } from './geiselSeussMemorial';
import { recipeRegistry } from './buildingPipeline/recipe';
import { geoToWorld } from './projection';

type Point = [number, number, number];

function addMesh(group: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, at: Point) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...at);
  group.add(mesh);
  return mesh;
}

function connect(group: THREE.Group, material: THREE.Material, a: Point, b: Point, radius: number, endRadius = radius) {
  const start = new THREE.Vector3(...a);
  const axis = new THREE.Vector3(...b).sub(start);
  const mesh = addMesh(group, new THREE.CylinderGeometry(endRadius, radius, axis.length(), 8), material, [0, 0, 0]);
  mesh.position.copy(start).addScaledVector(axis, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize());
}

function mergeByMaterial(group: THREE.Group) {
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  for (const mesh of [...group.children] as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]) {
    mesh.updateMatrix();
    const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrix);
    const batch = batches.get(mesh.material) ?? [];
    batch.push(geometry.index ? geometry.toNonIndexed() : geometry);
    if (geometry.index) geometry.dispose();
    batches.set(mesh.material, batch);
  }
  const originals = new Set(group.children.map((mesh) => (mesh as THREE.Mesh).geometry));
  group.clear();
  for (const geometry of originals) geometry.dispose();
  for (const [material, batch] of batches) {
    const geometry = mergeGeometries(batch);
    for (const piece of batch) piece.dispose();
    if (!geometry) continue;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}

function buildBasementSkylights() {
  const group = new THREE.Group();
  group.name = 'geisel_berm_skylights';
  const curb = new THREE.MeshStandardMaterial({ color: 0xa39b8c, roughness: 0.92 });
  // The 2014 and 2018 photographs show the crystalline roofs as pale sky-blue glass in white frames.
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fc3d6, metalness: 0.35, roughness: 0.2 });
  const frame = new THREE.MeshStandardMaterial({ color: 0xdfe3e1, metalness: 0.45, roughness: 0.4 });
  const colliders: ColliderBox[] = [];
  // Each roof sits in the planted bank beyond the walkway. The darker
  // gables, ridge and mullions distinguish the skylights from court walls.
  for (const [x, z, heading] of [[-60, -23, 76], [-60, -3, 95], [-37, 58, 24], [72, -4, -73], [64.8, 36, -54]]) {
    const block = new THREE.Group();
    const yaw = heading * Math.PI / 180;
    const span = 6.7;
    const halfDepth = 1.38;
    const base = sampleElevation(x, z);
    block.position.set(x, base, z);
    block.rotation.y = yaw;
    const corners = [-1, 1].flatMap((side) => [-1, 1].map((end) => sampleElevation(
      x + end * span / 2 * Math.cos(yaw) + side * halfDepth * Math.sin(yaw),
      z - end * span / 2 * Math.sin(yaw) + side * halfDepth * Math.cos(yaw),
    )));
    const rim = Math.max(base, ...corners) - base + 0.14;
    const bottom = Math.min(base, ...corners) - base - 0.18;
    const rise = 1.55;
    addMesh(block, new THREE.BoxGeometry(span + 0.28, rim - bottom, 2 * halfDepth + 0.23),
      curb, [0, (rim + bottom) / 2, 0]);
    const slope = Math.hypot(halfDepth, rise);
    for (const side of [-1, 1]) {
      const panel = addMesh(block, new THREE.BoxGeometry(span, 0.07, slope),
        glass, [0, rim + rise / 2, side * halfDepth / 2]);
      panel.rotation.x = side * Math.atan2(rise, halfDepth);
      connect(block, frame, [-span / 2, rim + 0.05, side * halfDepth],
        [span / 2, rim + 0.05, side * halfDepth], 0.035);
      connect(block, frame, [-span / 2, rim + rise * 0.5 + 0.05, side * halfDepth / 2],
        [span / 2, rim + rise * 0.5 + 0.05, side * halfDepth / 2], 0.027);
      for (let i = 0; i <= 7; i++) {
        const localX = -span / 2 + i * span / 7;
        connect(block, frame, [localX, rim + 0.05, side * halfDepth], [localX, rim + rise + 0.05, 0], 0.03);
      }
    }
    for (const side of [-1, 1]) {
      const end = side * span / 2;
      const shape = new THREE.BufferGeometry();
      shape.setAttribute('position', new THREE.Float32BufferAttribute([
        end, rim, -halfDepth, end, rim, halfDepth, end, rim + rise, 0,
      ], 3));
      shape.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
      if (side > 0) shape.setIndex([0, 2, 1]);
      shape.computeVertexNormals();
      addMesh(block, shape, glass, [0, 0, 0]);
    }
    mergeByMaterial(block);
    group.add(block);
    colliders.push({
      id: 'geisel_berm_skylight_' + x, cx: x, cy: base + (rim + rise + bottom) / 2, cz: z,
      halfW: span / 2, halfH: (rim + rise - bottom) / 2, halfD: halfDepth,
      rotY: yaw, walkableTop: false, tag: 'geisel',
    });
  }
  return { group, colliders };
}

export function buildGeiselForumDetails(): { group: THREE.Group; colliders: ColliderBox[] } {
  const group = new THREE.Group();
  group.name = 'geisel_forum_details';
  const memorial = buildSeussMemorial();
  group.add(memorial.group);
  const skylights = buildBasementSkylights();
  group.add(skylights.group);
  const steel = new THREE.MeshStandardMaterial({ color: 0xa9adab, metalness: 0.25, roughness: 0.42 });
  const edgeColliders: ColliderBox[] = [];
  const railGroup = new THREE.Group();
  railGroup.name = 'geisel_forum_railings';

  function rail(a: Point, b: Point) {
    const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const sections = Math.ceil(length / 0.18);
    for (const height of [0.16, 0.95]) {
      connect(railGroup, steel, [a[0], a[1] + height, a[2]], [b[0], b[1] + height, b[2]], height > 0.5 ? 0.036 : 0.016);
    }
    for (let i = 0; i <= sections; i++) {
      const t = i / sections;
      const x = THREE.MathUtils.lerp(a[0], b[0], t);
      const y = THREE.MathUtils.lerp(a[1], b[1], t);
      const z = THREE.MathUtils.lerp(a[2], b[2], t);
      connect(railGroup, steel, [x, y + 0.11, z], [x, y + 0.95, z], i % 7 === 0 ? 0.024 : 0.012);
    }
    edgeColliders.push({
      id: 'geisel_forum_rail_' + edgeColliders.length,
      cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2 + 0.45, cz: (a[2] + b[2]) / 2,
      halfW: length / 2, halfH: 0.52 + Math.abs(a[1] - b[1]) / 2, halfD: 0.045,
      rotY: Math.atan2(a[2] - b[2], b[0] - a[0]), walkableTop: false, tag: 'geisel',
    });
  }
  for (const z of [12.2, 17.8]) {
    rail([38.95, 5.4, z], [42.05, 6.65, z]);
    // Runs to the wing wall that closes the court corner at x = 58 (GEISEL_COURT_ABUTMENTS).
    rail([42.05, 6.65, z], [57.65, 6.65, z]);
  }
  for (const z of [0.4, 5.6]) {
    rail([-27.95, 5.4, z], [-31.05, 6.55, z]);
    rail([-31.05, 6.55, z], [-49.5, 6.55, z]);
  }
  // The crossing rails stop where they meet the landing edge; GEISEL_DROP_RAILS carries them on.
  for (const [x, end] of [[-14.7, 40.66], [30.5, 39.56]]) {
    for (const side of [-2.28, 2.28]) {
      rail([x + side, 5.4, 35.85], [x + side, 6.58, 38.55]);
      rail([x + side, 6.58, 38.55], [x + side, 6.58, end]);
    }
  }
  for (const side of ['west', 'east'] as const) {
    const trace = GEISEL_ENTRANCE_COURT_EDGES[side];
    for (let i = 1; i < trace.length; i++) {
      const [ax, az] = trace[i - 1];
      const [bx, bz] = trace[i];
      rail([ax, 6.61, az], [bx, 6.61, bz]);
    }
  }
  for (const line of GEISEL_DROP_RAILS) {
    for (let i = 0; i + 1 < line.length; i++) {
      const a = line[i];
      const b = line[i + 1];
      rail([a[0], a[2], a[1]], [b[0], b[2], b[1]]);
    }
  }
  const potted: THREE.Matrix4[] = [];
  const furniture = buildEntranceFurniture(rail, potted);
  group.add(furniture.group);
  mergeByMaterial(railGroup);
  group.add(railGroup);

  // Board-formed concrete parapets on the forum deck edges, 1.07 m above the deck. Bodies are
  // cut into panels of at most 4 m, matching the formwork joints in the forum photographs.
  const parapetGroup = new THREE.Group();
  parapetGroup.name = 'geisel_forum_parapets';
  const parapetConcrete = boardConcrete(0xbcb2a0, 'geisel-parapet-concrete', 0.7);
  const parapetHeight = 1.07;
  const parapetThickness = 0.3;
  function parapet(ax: number, az: number, bx: number, bz: number, outX: number, outZ: number, deckY: number) {
    const length = Math.hypot(bx - ax, bz - az);
    const dx = (bx - ax) / length;
    const dz = (bz - az) / length;
    const inset = parapetThickness / 2;
    const sx = ax - dx * inset - outX * inset;
    const sz = az - dz * inset - outZ * inset;
    const total = length + parapetThickness;
    const yaw = Math.atan2(-dz, dx);
    const pieces = Math.max(1, Math.ceil(total / 4));
    for (let i = 0; i < pieces; i++) {
      const t = (i + 0.5) / pieces * total;
      const cut = total / pieces;
      const x = sx + dx * t;
      const z = sz + dz * t;
      const body = addMesh(parapetGroup, new THREE.BoxGeometry(cut - 0.012, parapetHeight - 0.08, parapetThickness),
        parapetConcrete, [x, deckY + (parapetHeight - 0.08) / 2, z]);
      body.rotation.y = yaw;
      const cap = addMesh(parapetGroup, new THREE.BoxGeometry(cut, 0.08, parapetThickness + 0.06),
        parapetConcrete, [x, deckY + parapetHeight - 0.04, z]);
      cap.rotation.y = yaw;
    }
    edgeColliders.push({
      id: 'geisel_forum_parapet_' + edgeColliders.length,
      cx: sx + dx * total / 2, cy: deckY + parapetHeight / 2, cz: sz + dz * total / 2,
      halfW: total / 2, halfH: parapetHeight / 2, halfD: parapetThickness / 2,
      rotY: yaw, walkableTop: false, tag: 'geisel',
    });
  }
  for (const [ax, az, bx, bz, outX, outZ] of GEISEL_FORUM_PARAPETS) parapet(ax, az, bx, bz, outX, outZ, GEISEL_FORUM_Y);

  // Concrete margin behind each light-court parapet. terrain.ts climbs from the court floor to the
  // bank between 0.25 and 1.55 m behind the glass, which left an open slot outside the 0.7 m
  // parapet. The margin fills that band flush with the bank so the rim reads as a solid edge.
  // Where two court walls meet, a corner block closes the wedge between their margins. Where a
  // wall ends on its own, the parapet returns across the margin so its end cannot be walked off.
  const center = geoToWorld(GEISEL_CENTER);
  const parts = recipeRegistry.geisel.recipe.parts;
  const inner = 0.35;
  const outer = 1.7;
  const depth = 3;
  const courtWalls = parts.filter(({ id, position }) => /^light-court-.*-glass$/.test(id) && position).map((part) => {
    const [lx, bottom, lz] = part.position!;
    const angle = (part.yaw ?? 0) * Math.PI / 180;
    const tx = Math.cos(angle);
    const tz = -Math.sin(angle);
    const side = Math.sign(-tz * lx + tx * lz);
    const parapetPart = parts.find(({ id }) => id === part.id.replace(/-glass$/, '-parapet'));
    const rim = bottom + part.size[1] + 0.35;
    const x = center.x + lx;
    const z = center.z + lz;
    const half = part.size[0] / 2;
    return {
      id: part.id, angle, tx, tz, nx: -tz * side, nz: tx * side, rim, half, length: part.size[0],
      cx: x, cz: z,
      top: parapetPart?.position ? parapetPart.position[1] + parapetPart.size[1] : rim + 1.1,
      ends: [[x - tx * half, z - tz * half, -1], [x + tx * half, z + tz * half, 1]] as const,
    };
  });
  for (const wall of courtWalls) {
    const cx = wall.cx + wall.nx * (inner + outer) / 2;
    const cz = wall.cz + wall.nz * (inner + outer) / 2;
    // Cast in bays no longer than 4 m, like the deck parapets.
    const bays = Math.ceil(wall.length / 4);
    for (let i = 0; i < bays; i += 1) {
      const t = ((i + 0.5) / bays - 0.5) * wall.length;
      const bay = addMesh(parapetGroup, new THREE.BoxGeometry(wall.length / bays, depth, outer - inner), parapetConcrete,
        [cx + wall.tx * t, wall.rim - depth / 2, cz + wall.tz * t]);
      bay.rotation.y = wall.angle;
    }
    edgeColliders.push({
      id: 'geisel_light_court_margin_' + wall.id, cx, cy: wall.rim - depth / 2, cz,
      halfW: wall.length / 2, halfH: depth / 2, halfD: (outer - inner) / 2,
      rotY: wall.angle, walkableTop: true, tag: 'geisel',
    });
    for (const [ex, ez, dir] of wall.ends) {
      const neighbour = courtWalls.find((other) => other !== wall &&
        other.ends.some(([ox, oz]) => Math.hypot(ox - ex, oz - ez) < 0.6));
      if (neighbour) {
        if (dir < 0) continue; // one corner block per shared corner
        let bx = wall.nx + neighbour.nx;
        let bz = wall.nz + neighbour.nz;
        const len = Math.hypot(bx, bz);
        bx /= len;
        bz /= len;
        const top = Math.min(wall.rim, neighbour.rim) - 0.03;
        const ccx = ex + bx * 1.1;
        const ccz = ez + bz * 1.1;
        const rotY = Math.atan2(bx, bz);
        const corner = addMesh(parapetGroup, new THREE.BoxGeometry(1.6, depth, 1.2), parapetConcrete,
          [ccx, top - depth / 2, ccz]);
        corner.rotation.y = rotY;
        edgeColliders.push({
          id: 'geisel_light_court_corner_' + wall.id, cx: ccx, cy: top - depth / 2, cz: ccz,
          halfW: 0.8, halfH: depth / 2, halfD: 0.6, rotY, walkableTop: true, tag: 'geisel',
        });
        continue;
      }
      // An abutment wall carries this court wall on to a bridge, so no return is needed.
      if (GEISEL_COURT_ABUTMENTS.some(([ax, az, bx, bz]) =>
        Math.hypot(ax - ex, az - ez) < 0.6 || Math.hypot(bx - ex, bz - ez) < 0.6)) continue;
      const height = wall.top - (wall.rim - depth);
      const rx = ex - wall.tx * dir * 0.15 + wall.nx * outer / 2;
      const rz = ez - wall.tz * dir * 0.15 + wall.nz * outer / 2;
      const ry = wall.rim - depth + height / 2;
      const ret = addMesh(parapetGroup, new THREE.BoxGeometry(0.3, height, outer), parapetConcrete, [rx, ry, rz]);
      ret.rotation.y = wall.angle;
      edgeColliders.push({
        id: `geisel_light_court_return_${wall.id}_${dir < 0 ? 'a' : 'b'}`, cx: rx, cy: ry, cz: rz,
        halfW: 0.15, halfH: height / 2, halfD: outer / 2, rotY: wall.angle, walkableTop: false, tag: 'geisel',
      });
    }
  }

  // Bridge abutments and wing walls (GEISEL_COURT_ABUTMENTS), cast in 4 m bays like the parapets.
  for (const [ax, az, bx, bz, bottom, top, thickness] of GEISEL_COURT_ABUTMENTS) {
    const length = Math.hypot(bx - ax, bz - az);
    const dx = (bx - ax) / length;
    const dz = (bz - az) / length;
    const yaw = Math.atan2(-dz, dx);
    const bays = Math.max(1, Math.ceil(length / 4));
    for (let i = 0; i < bays; i++) {
      const t = (i + 0.5) / bays * length;
      const bay = addMesh(parapetGroup, new THREE.BoxGeometry(length / bays - 0.012, top - bottom, thickness),
        parapetConcrete, [ax + dx * t, (top + bottom) / 2, az + dz * t]);
      bay.rotation.y = yaw;
    }
    edgeColliders.push({
      id: `geisel_court_abutment_${edgeColliders.length}`, cx: (ax + bx) / 2, cy: (top + bottom) / 2, cz: (az + bz) / 2,
      halfW: length / 2 + 0.05, halfH: (top - bottom) / 2, halfD: thickness / 2, rotY: yaw, walkableTop: false, tag: 'geisel',
    });
  }
  mergeByMaterial(parapetGroup);
  group.add(parapetGroup);

  const concrete = new THREE.MeshStandardMaterial({ color: 0xb8b1a3, roughness: 0.92 });
  const pavingDetails = new THREE.Group();
  pavingDetails.name = 'geisel_forum_planters';
  for (const [x, z, deckY] of [[-17, 43.4, 6.58], [32.75, 42.5, 6.58], [-47, 4.43, 6.55]]) {
    const y = Math.max(deckY, sampleElevation(x, z)) + 0.025;
    addMesh(pavingDetails, new THREE.CylinderGeometry(0.93, 0.95, 0.17, 28), concrete, [x, y + 0.085, z]);
    for (let i = 0; i < 5; i++) {
      const angle = i * Math.PI * 0.4, reach = i ? 0.42 : 0;
      potted.push(new THREE.Matrix4().makeScale(0.4, 0.3, 0.4).setPosition(x + Math.cos(angle) * reach, y + 0.42, z + Math.sin(angle) * reach));
    }
    edgeColliders.push({
      id: 'geisel_round_planter_' + x, cx: x, cy: y + 0.16, cz: z,
      halfW: 0.68, halfH: 0.19, halfD: 0.68, rotY: Math.PI / 4, walkableTop: false, tag: 'geisel',
    });
  }
  for (const x of [-33.2, 42.65]) {
    for (const [start, end] of [[-17, 0], [18.2, 29]]) {
      for (let z = start; z < end; z += 0.65) {
        potted.push(new THREE.Matrix4().makeScale(0.5, 0.42 + 0.06 * Math.sin(z * 2.6), 0.6).setPosition(x, 5.74, z));
      }
    }
  }
  mergeByMaterial(pavingDetails);
  group.add(pavingDetails);

  // Ivy-clad concrete retaining walls that hold the bank grade on both sides of the entrance
  // passage (2016 and 2019 entrance photographs). Each wall is given by its exposed face. The body
  // runs 1.2 m back into the bank so the sculpted bank edge (terrainSculpt.json
  // geisel-entrance-bank-*) stays inside the concrete, and a parapet rises 1.05 m above the bank.
  const walls = new THREE.Group();
  walls.name = 'geisel_entrance_bank_walls';
  const formed = boardConcrete(0xbdb3a2, 'geisel-bank-concrete', 0.8);
  const ivy: IvyRun[] = [];
  const bankY = GEISEL_FORUM_Y;
  const bankDepth = 1.2;
  function bankWall(ax: number, az: number, bx: number, bz: number, faceX: number, faceZ: number,
    { guard = true, planted = true, top = bankY, fullness = 0.75 } = {}) {
    const length = Math.hypot(bx - ax, bz - az);
    const pieces = Math.max(1, Math.ceil(length / 1.5));
    const yaw = Math.atan2(-(bz - az), bx - ax);
    const wallTop = guard ? top + 1.05 : top;
    for (let i = 0; i < pieces; i++) {
      const t = (i + 0.5) / pieces;
      const fx = THREE.MathUtils.lerp(ax, bx, t);
      const fz = THREE.MathUtils.lerp(az, bz, t);
      // Where the ground in front is up at the wall top (under a landing), keep a shallow footing.
      const low = Math.min(sampleElevation(fx + faceX * 1.6, fz + faceZ * 1.6) - 0.4, top - 0.5);
      const cut = length / pieces + 0.02;
      const bodyHeight = top - low;
      const body = addMesh(walls, new THREE.BoxGeometry(cut, bodyHeight, bankDepth), formed,
        [fx - faceX * bankDepth / 2, low + bodyHeight / 2, fz - faceZ * bankDepth / 2]);
      body.rotation.y = yaw;
      edgeColliders.push({
        id: `geisel_entrance_bank_wall_${edgeColliders.length}`,
        cx: fx - faceX * bankDepth / 2, cy: low + bodyHeight / 2, cz: fz - faceZ * bankDepth / 2,
        halfW: cut / 2, halfH: bodyHeight / 2, halfD: bankDepth / 2, rotY: yaw, walkableTop: true, tag: 'geisel',
      });
      if (!guard) continue;
      const px = fx - faceX * 0.15;
      const pz = fz - faceZ * 0.15;
      const upper = addMesh(walls, new THREE.BoxGeometry(cut, wallTop - 0.08 - top, 0.3), formed,
        [px, (top + wallTop - 0.08) / 2, pz]);
      upper.rotation.y = yaw;
      const cap = addMesh(walls, new THREE.BoxGeometry(cut, 0.08, 0.38), formed, [px, wallTop - 0.04, pz]);
      cap.rotation.y = yaw;
      edgeColliders.push({
        id: `geisel_entrance_bank_parapet_${edgeColliders.length}`, cx: px, cy: (top + wallTop) / 2, cz: pz,
        halfW: cut / 2, halfH: (wallTop - top) / 2, halfD: 0.15, rotY: yaw, walkableTop: false, tag: 'geisel',
      });
    }
    if (!planted) return;
    const mx = (ax + bx) / 2 + faceX * 1.6, mz = (az + bz) / 2 + faceZ * 1.6;
    const over = 0.45 / length, ex = (bx - ax) * over, ez = (bz - az) * over;
    // The growth turns the corners, so its ends meet round them.
    ivy.push({ a: [ax - ex, az - ez], b: [bx + ex, bz + ez], out: [faceX, faceZ], top: wallTop, foot: Math.min(sampleElevation(mx, mz), wallTop - 1), fullness });
  }
  // Faces: the passage sides at x = 0.675 and 10.725, the court faces at z = 42.375, and the
  // light-well faces at z = 29.41 where the banks meet the forum deck.
  bankWall(0.675, 29.41, 0.675, 42.375, 1, 0);
  bankWall(0.675, 42.375, -12, 42.375, 0, 1);
  bankWall(10.725, 29.41, 10.725, 42.375, -1, 0);
  bankWall(10.725, 42.375, 26.5, 42.375, 0, 1);
  bankWall(-7.75, 29.41, 0.675, 29.41, 0, -1, { guard: false, planted: false });
  bankWall(10.725, 29.41, 20.75, 29.41, 0, -1, { guard: false, planted: false });

  // The same ivy-clad walls hold the berms where they end at a sharp drop (GEISEL_BERM_WALLS). Each
  // face is on the low side of its run, found from the ground 2 m either side.
  for (const { top, points } of GEISEL_BERM_WALLS) {
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1];
      const [bx, bz] = points[i];
      const length = Math.hypot(bx - ax, bz - az);
      let nx = (bz - az) / length;
      let nz = -(bx - ax) / length;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      if (sampleElevation(mx + nx * 2, mz + nz * 2) > sampleElevation(mx - nx * 2, mz - nz * 2)) {
        nx = -nx;
        nz = -nz;
      }
      bankWall(ax, az, bx, bz, nx, nz, { top, fullness: 0.35 });
    }
  }

  // The bank tops are planted beds, not paving: the 2016 entrance photograph shows dense shrub
  // masses over both passage walls at forum level. Bushes sit on a 1.45 m grid with seeded jitter.
  const beds: THREE.Matrix4[] = [];
  const mulch = new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 1 });
  function hedgeBed(minX: number, maxX: number, minZ: number, maxZ: number) {
    addMesh(walls, new THREE.BoxGeometry(maxX - minX, 0.06, maxZ - minZ), mulch,
      [(minX + maxX) / 2, bankY + 0.03, (minZ + maxZ) / 2]);
    const cols = Math.max(1, Math.round((maxX - minX) / 1.45));
    const rows = Math.max(1, Math.round((maxZ - minZ) / 1.45));
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const n = Math.sin((minX + i * 12.9898) * 78.233 + (minZ + j) * 37.719) * 43758.5453;
        const r = n - Math.floor(n);
        const x = minX + (i + 0.5 + (r - 0.5) * 0.35) * (maxX - minX) / cols;
        const z = minZ + (j + 0.5 + (0.5 - r) * 0.35) * (maxZ - minZ) / rows;
        beds.push(new THREE.Matrix4().makeScale(0.92 + r * 0.25, 0.75 + (1 - r) * 0.3, 1.02 - r * 0.15).setPosition(x, bankY + 0.6 + r * 0.2, z));
      }
    }
    edgeColliders.push({
      id: `geisel_entrance_bank_hedge_${edgeColliders.length}`, cx: (minX + maxX) / 2, cy: bankY + 0.8,
      cz: (minZ + maxZ) / 2, halfW: (maxX - minX) / 2, halfH: 0.8, halfD: (maxZ - minZ) / 2,
      rotY: 0, walkableTop: false, tag: 'geisel',
    });
  }
  hedgeBed(-7.45, -0.25, 30.75, 41.55);
  hedgeBed(-11.7, -7.45, 36.35, 41.55);
  hedgeBed(11.35, 20.45, 30.75, 41.55);
  hedgeBed(20.45, 26.2, 36.35, 41.55);
  hedgeBed(26.2, 27.65, 36.35, 40.3);
  mergeByMaterial(walls);
  group.add(walls);

  // Ground cover from the gardens trails over the caps of the glass walls (2013 photograph from the forum).
  for (const [side, sign] of [['west', -1], ['east', 1]] as const) {
    const trace = GEISEL_ENTRANCE_COURT_EDGES[side];
    for (let i = 1; i < trace.length; i++) {
      const [ax, az] = trace[i - 1], [bx, bz] = trace[i], length = Math.hypot(bx - ax, bz - az);
      const out = [sign * -(bz - az) / length, sign * (bx - ax) / length] as const;
      ivy.push({ a: [ax + out[0] * 0.26, az + out[1] * 0.26], b: [bx + out[0] * 0.26, bz + out[1] * 0.26], out, top: 6.6, foot: 5.1, fullness: 0.42, thickness: 0.45, sink: 0.4 });
    }
  }
  const mouth = buildCourtMouth(0, ivy);
  group.add(mouth.group, buildIvy(ivy));

  // authoredPlants.ts turns these stand-ins into grown shrubs.
  for (const [name, matrices, color] of [['geisel_bank_shrubs', beds, 0x4b6a33], ['geisel_potted_shrubs', potted, 0x6a7d3c]] as const) {
    const shrubs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color, roughness: 1 }), matrices.length);
    shrubs.name = name;
    matrices.forEach((matrix, i) => shrubs.setMatrixAt(i, matrix));
    group.add(shrubs);
  }

  return {
    group,
    colliders: [...edgeColliders, ...furniture.colliders, ...mouth.colliders, ...skylights.colliders, ...memorial.colliders],
  };
}

