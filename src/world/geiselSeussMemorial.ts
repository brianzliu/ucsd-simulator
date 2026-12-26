import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeSurfaceProcedural } from '../engine/proceduralSurface';
import type { ColliderBox } from '../types/world';
import { boardConcrete } from './geiselMaterials';
import { GEISEL_FORUM_Y, SEUSS_MEMORIAL } from './geiselSite';

// Theodor Seuss Geisel Memorial (Lark Grey Dimond-Cates, dedicated 2 Mar 2004),
// modeled from the photographs listed in map-agents/areas/geisel_site/README.md.
// Photo-fitted: seated author in a wing armchair with a raised knee and clasped hands,
// the Cat in the Hat standing behind the chair with one hand to his hat, a writing
// desk with arched legs in front, little Seussian houses on the chair base, an organic
// patinated bronze base plate, the raised pale concrete disc around it, the decomposed
// granite paving, and the board-formed concrete wall with built-in benches and the
// plaque. Unverified: exact disc diameter (about 6 m from the photos), exact wall
// layout, and the heading of the statue.

type Point = [number, number, number];
type Batch = Map<THREE.Material, THREE.BufferGeometry[]>;

const DISC_RADIUS = 3.05;
const DISC_HEIGHT = 0.26;

function mergeBatches(batches: Batch, name: string): THREE.Group {
  const group = new THREE.Group();
  group.name = name;
  for (const [material, list] of batches) {
    const geometry = mergeGeometries(list);
    for (const piece of list) piece.dispose();
    if (!geometry) continue;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

/** Collects transformed, non-indexed pieces by material so each memorial layer is a few draw calls. */
class Assembler {
  readonly batches: Batch = new Map();
  private frame = new THREE.Matrix4();

  at(frame: THREE.Matrix4, build: () => void) {
    const previous = this.frame;
    this.frame = previous.clone().multiply(frame);
    build();
    this.frame = previous;
  }

  add(geometry: THREE.BufferGeometry, material: THREE.Material, position: Point,
    scale: Point = [1, 1, 1], rotation: Point = [0, 0, 0]) {
    const local = new THREE.Matrix4().compose(
      new THREE.Vector3(...position),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation, 'YXZ')),
      new THREE.Vector3(...scale),
    );
    const piece = (geometry.index ? geometry.toNonIndexed() : geometry.clone())
      .applyMatrix4(this.frame.clone().multiply(local));
    // Keep only the attributes every piece shares so the merge is always valid.
    for (const key of Object.keys(piece.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') piece.deleteAttribute(key);
    }
    const list = this.batches.get(material) ?? [];
    list.push(piece);
    this.batches.set(material, list);
  }

  limb(material: THREE.Material, a: Point, b: Point, radius: number, endRadius = radius) {
    const start = new THREE.Vector3(...a);
    const axis = new THREE.Vector3(...b).sub(start);
    const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize());
    const euler = new THREE.Euler().setFromQuaternion(quaternion, 'YXZ');
    const mid = start.clone().addScaledVector(axis, 0.5);
    this.add(new THREE.CylinderGeometry(endRadius, radius, axis.length(), 8), material,
      [mid.x, mid.y, mid.z], [1, 1, 1], [euler.x, euler.y, euler.z]);
  }

  tube(material: THREE.Material, points: Point[], radius: number) {
    const spline = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
    this.add(new THREE.TubeGeometry(spline, 20, radius, 8, false), material, [0, 0, 0]);
  }
}

function buildSculpture(): THREE.Group {
  const bronze = new THREE.MeshStandardMaterial({ color: 0x65543f, metalness: 0.22, roughness: 0.42 });
  const warm = new THREE.MeshStandardMaterial({ color: 0x7a644a, metalness: 0.2, roughness: 0.45 });
  const patina = new THREE.MeshStandardMaterial({ color: 0x64796c, metalness: 0.15, roughness: 0.62 });
  const recess = new THREE.MeshStandardMaterial({ color: 0x2c2b27, metalness: 0.5, roughness: 0.6 });
  const sphere = new THREE.SphereGeometry(1, 16, 10);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const disk = new THREE.CylinderGeometry(1, 1, 1, 36);
  const cone = new THREE.ConeGeometry(1, 1, 4);
  const a = new Assembler();

  const ellipsoid = (at: Point, scales: Point, material: THREE.Material = bronze, rot: Point = [0, 0, 0]) =>
    a.add(sphere, material, at, scales, rot);
  const slab = (at: Point, scales: Point, material: THREE.Material = bronze, rot: Point = [0, 0, 0]) =>
    a.add(box, material, at, scales, rot);
  const limb = (p: Point, q: Point, radius: number, endRadius = radius) => a.limb(bronze, p, q, radius, endRadius);
  const bent = (points: Point[], radius: number, material: THREE.Material = bronze) =>
    a.tube(material, points, radius);

  // Irregular patinated base plate that carries the whole casting.
  a.add(disk, patina, [0.02, 0.02, 0.1], [1.72, 0.04, 1.2], [0, 0.18, 0]);
  a.add(disk, bronze, [0.02, 0.045, 0.1], [1.64, 0.012, 1.13], [0, 0.18, 0]);

  // Wing armchair on a short plinth with little arched feet and two Seussian houses.
  slab([-0.36, 0.16, -0.28], [0.8, 0.2, 0.82], warm);
  for (const x of [-0.7, -0.02]) {
    a.add(new THREE.TorusGeometry(0.12, 0.028, 6, 14, Math.PI), bronze, [x, 0.06, 0.15], [1, 1, 1], [0, 0, 0]);
  }
  slab([-0.36, 0.34, -0.28], [0.74, 0.16, 0.74], bronze);
  slab([-0.36, 0.86, -0.64], [0.82, 1.0, 0.15], bronze, [-0.12, 0, 0]);
  ellipsoid([-0.36, 1.35, -0.69], [0.42, 0.16, 0.1], bronze, [-0.12, 0, 0]);
  for (const x of [-0.76, 0.05]) {
    slab([x, 0.58, -0.3], [0.15, 0.38, 0.78], bronze);
    ellipsoid([x, 0.78, -0.3], [0.085, 0.07, 0.42]);
  }
  for (const [x, z, scale] of [[-0.62, 0.16, 1], [-0.12, 0.2, 0.8]] as const) {
    slab([x, 0.31 + 0.09 * scale, z], [0.15 * scale, 0.17 * scale, 0.15 * scale], warm);
    a.add(cone, bronze, [x, 0.31 + 0.2 * scale, z], [0.12 * scale, 0.11 * scale, 0.12 * scale], [0, Math.PI / 4, 0]);
  }

  // Seated author: raised right knee, clasped hands, glasses and smile.
  ellipsoid([-0.33, 0.81, -0.32], [0.25, 0.35, 0.17], warm, [-0.27, 0, 0]);
  ellipsoid([-0.31, 1.17, -0.25], [0.115, 0.155, 0.112]);
  ellipsoid([-0.31, 1.24, -0.285], [0.112, 0.086, 0.105], recess);
  ellipsoid([-0.29, 1.17, -0.142], [0.033, 0.037, 0.036], warm);
  for (const x of [-0.365, -0.252]) {
    a.add(new THREE.TorusGeometry(0.045, 0.005, 6, 16), recess, [x, 1.195, -0.151], [1, 0.72, 1]);
    ellipsoid([x, 1.228, -0.16], [0.039, 0.008, 0.012], warm);
  }
  limb([-0.322, 1.2, -0.149], [-0.295, 1.2, -0.145], 0.005);
  for (const side of [-1, 1]) {
    ellipsoid([-0.31 + side * 0.108, 1.168, -0.257], [0.027, 0.039, 0.024]);
    ellipsoid([-0.33 + side * 0.078, 0.97, -0.19], [0.055, 0.112, 0.014], bronze, [0, 0, side * 0.43]);
  }
  for (const y of [0.79, 0.844, 0.898]) ellipsoid([-0.3, y, -0.152], [0.013, 0.013, 0.01], recess);
  limb([-0.45, 0.6, -0.19], [-0.48, 0.56, 0.27], 0.11, 0.094);
  limb([-0.48, 0.56, 0.27], [-0.55, 0.15, 0.63], 0.1, 0.062);
  ellipsoid([-0.54, 0.135, 0.72], [0.083, 0.071, 0.156]);
  limb([-0.22, 0.61, -0.21], [-0.23, 0.71, 0.27], 0.113, 0.092);
  limb([-0.23, 0.71, 0.27], [0.15, 0.48, 0.56], 0.089, 0.057);
  ellipsoid([0.21, 0.49, 0.61], [0.126, 0.064, 0.092], bronze, [0, 0.72, 0]);
  bent([[-0.52, 0.98, -0.37], [-0.6, 0.78, -0.16], [-0.42, 0.84, 0.06]], 0.071, warm);
  bent([[-0.14, 0.98, -0.34], [-0.09, 0.75, -0.14], [-0.31, 0.85, 0.09]], 0.061, warm);
  ellipsoid([-0.35, 0.855, 0.1], [0.09, 0.06, 0.047]);
  limb([-0.41, 0.84, 0.135], [-0.25, 0.91, 0.155], 0.008);

  // Writing desk: tilted top on two sculpted, arched side supports.
  slab([-0.02, 0.84, 0.83], [1.12, 0.07, 0.62], bronze, [-0.1, 0, 0]);
  for (const x of [-0.5, 0.46]) {
    for (const z of [0.64, 1.03]) limb([x, 0.05, z + (z > 0.8 ? 0.06 : -0.06)], [x * 0.9, 0.82, z], 0.032, 0.05);
    bent([[x, 0.06, 0.58], [x, 0.5, 0.7], [x, 0.58, 0.83], [x, 0.5, 0.96], [x, 0.06, 1.08]], 0.036, warm);
    slab([x, 0.07, 0.83], [0.11, 0.06, 0.62], warm);
  }
  slab([-0.1, 0.89, 0.84], [0.35, 0.026, 0.24], warm, [-0.1, -0.26, 0]);
  slab([0.22, 0.9, 0.87], [0.04, 0.035, 0.04], recess);
  limb([-0.3, 0.9, 0.78], [0.3, 0.9, 0.9], 0.009);

  // The Cat: long legs, curled tail, bow tie, striped hat and the lifted paw.
  const catX = 0.68;
  ellipsoid([catX, 0.98, -0.43], [0.147, 0.34, 0.124]);
  ellipsoid([catX + 0.006, 1.02, -0.344], [0.098, 0.225, 0.054], warm);
  for (const dx of [-0.078, 0.071]) {
    bent([[catX + dx, 0.88, -0.42], [catX + dx * 1.25, 0.54, -0.45], [catX + dx * 1.4, 0.15, -0.39]], 0.042);
    ellipsoid([catX + dx * 1.5, 0.114, -0.29], [0.079, 0.049, 0.145]);
  }
  bent([[0.7, 0.86, -0.52], [0.71, 0.53, -0.72], [0.66, 0.29, -0.93], [0.38, 0.12, -1.01], [0.16, 0.12, -0.95]], 0.031);
  bent([[0.56, 1.19, -0.44], [0.38, 1.01, -0.39], [0.13, 0.88, -0.28]], 0.033);
  ellipsoid([0.084, 0.87, -0.26], [0.082, 0.036, 0.044], warm);
  bent([[0.81, 1.2, -0.43], [1.05, 1.37, -0.41], [0.97, 1.64, -0.35], [0.85, 1.76, -0.37]], 0.036);
  ellipsoid([0.852, 1.76, -0.37], [0.066, 0.045, 0.053], warm);
  ellipsoid([0.67, 1.46, -0.43], [0.142, 0.17, 0.139]);
  ellipsoid([0.665, 1.416, -0.315], [0.113, 0.075, 0.09], warm);
  ellipsoid([0.658, 1.454, -0.232], [0.038, 0.028, 0.031], recess);
  for (const dx of [-0.061, 0.055]) {
    ellipsoid([0.67 + dx, 1.498, -0.311], [0.024, 0.033, 0.018], warm);
    ellipsoid([0.67 + dx, 1.496, -0.294], [0.01, 0.019, 0.008], recess);
    limb([0.67 + dx * 1.52, 1.53, -0.43], [0.67 + dx * 1.88, 1.61, -0.43], 0.037, 0.005);
  }
  for (const dx of [-0.069, 0.065]) ellipsoid([0.67 + dx, 1.23, -0.318], [0.077, 0.044, 0.026], recess, [0, 0, 4 * dx]);
  ellipsoid([0.67, 1.23, -0.3], [0.031, 0.035, 0.031], warm);
  a.add(disk, recess, [0.67, 1.61, -0.43], [0.258, 0.05, 0.221], [0, 0, -0.08]);
  const hatProfile = [[0.145, 0], [0.139, 0.06], [0.127, 0.15], [0.131, 0.27],
    [0.158, 0.42], [0.19, 0.51], [0.195, 0.6], [0.157, 0.65], [0, 0.65]];
  a.add(new THREE.LatheGeometry(hatProfile.map(([r, y]) => new THREE.Vector2(r, y)), 24),
    bronze, [0.67, 1.62, -0.43], [1, 1, 1], [0, 0, -0.065]);
  for (const [height, radius] of [[0.08, 0.141], [0.25, 0.134], [0.42, 0.162], [0.57, 0.194]]) {
    a.add(new THREE.TorusGeometry(radius, 0.009, 6, 24), warm,
      [0.67 + 0.065 * height, 1.62 + height, -0.43], [1, 1, 1], [Math.PI / 2, 0, 0]);
  }
  return mergeBatches(a.batches, 'geisel_dr_seuss_and_cat');
}

function buildSite(colliders: ColliderBox[]): THREE.Group {
  const pale = makeSurfaceProcedural(new THREE.MeshStandardMaterial({ color: 0xaeaca2, roughness: 0.9 }), 'hard');
  const granite = makeSurfaceProcedural(new THREE.MeshStandardMaterial({ color: 0x97836f, roughness: 1 }), 'earth');
  const formed = boardConcrete(0xbfb6a6, 'geisel-memorial-concrete', 0.6);
  const bronzePlate = new THREE.MeshStandardMaterial({ color: 0x6a5430, metalness: 0.55, roughness: 0.4 });
  const pole = new THREE.MeshStandardMaterial({ color: 0x3b3f42, metalness: 0.5, roughness: 0.5 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xdfe3df, roughness: 0.5, emissive: 0x30302a });
  const box = new THREE.BoxGeometry(1, 1, 1);
  const a = new Assembler();
  const { x, z } = SEUSS_MEMORIAL;
  const y = GEISEL_FORUM_Y;

  // Decomposed-granite plaza the memorial sits in, bounded by the forum terrace.
  a.add(box, granite, [0.45, 0.012, 0.15], [10, 0.024, 9]);
  // Raised round concrete disc (an octagonal shell of boxes would clip, so a cylinder).
  a.add(new THREE.CylinderGeometry(DISC_RADIUS, DISC_RADIUS + 0.04, DISC_HEIGHT, 40), pale, [0, DISC_HEIGHT / 2, 0]);
  a.add(new THREE.CylinderGeometry(DISC_RADIUS + 0.03, DISC_RADIUS + 0.03, 0.025, 40), formed, [0, DISC_HEIGHT - 0.03, 0]);

  // Board-formed concrete wall behind the memorial (west and south edges of the terrace)
  // with the plaque and two built-in concrete benches.
  const wallHeight = 1.02;
  const wallBoard = (cx: number, cz: number, length: number, thickness: number, alongX: boolean) => {
    const size: Point = alongX ? [length, wallHeight, thickness] : [thickness, wallHeight, length];
    a.add(box, formed, [cx, wallHeight / 2, cz], size);
    a.add(box, pale, [cx, wallHeight + 0.03, cz], [size[0] + 0.04, 0.06, size[2] + 0.04]);
    colliders.push({
      id: `geisel_seuss_wall_${colliders.length}`, cx: x + cx, cy: y + wallHeight / 2, cz: z + cz,
      halfW: size[0] / 2, halfH: wallHeight / 2, halfD: size[2] / 2, rotY: 0, walkableTop: false, tag: 'geisel',
    });
  };
  const westX = -3.4;
  const southZ = 4.35;
  wallBoard(westX, 0, 8.7, 0.32, false);
  wallBoard(-0.2, southZ, 6.9, 0.32, true);
  // Benches: slab seat on two block ends, set against the wall faces.
  const bench = (cx: number, cz: number, alongX: boolean) => {
    const length = 1.9;
    const seat: Point = alongX ? [length, 0.1, 0.46] : [0.46, 0.1, length];
    a.add(box, pale, [cx, 0.43, cz], seat);
    for (const end of [-0.7, 0.7]) {
      const at: Point = alongX ? [cx + end, 0.19, cz] : [cx, 0.19, cz + end];
      a.add(box, pale, at, alongX ? [0.26, 0.38, 0.4] : [0.4, 0.38, 0.26]);
    }
    colliders.push({
      id: `geisel_seuss_bench_${colliders.length}`, cx: x + cx, cy: y + 0.24, cz: z + cz,
      halfW: seat[0] / 2, halfH: 0.24, halfD: seat[2] / 2, rotY: 0, walkableTop: false, tag: 'geisel',
    });
  };
  bench(westX + 0.4, -1.5, false);
  bench(-1.9, southZ - 0.4, true);
  // Plaque on the inner face of the west wall.
  a.add(box, bronzePlate, [westX + 0.17, 0.78, 1.15], [0.025, 0.4, 0.56]);

  // Lamp post at the plaza's northeast corner.
  a.add(new THREE.CylinderGeometry(0.06, 0.08, 4.1, 8), pole, [4.6, 2.05, -3.9]);
  a.add(box, lamp, [4.6, 4.15, -3.9], [0.5, 0.12, 0.3]);

  // The disc is walkable, otherwise players sink 0.26 m into it.
  for (const rot of [0, Math.PI / 4]) {
    colliders.push({
      id: `geisel_seuss_disc_${colliders.length}`, cx: x, cy: y + DISC_HEIGHT / 2, cz: z,
      halfW: DISC_RADIUS * 0.92, halfH: DISC_HEIGHT / 2, halfD: DISC_RADIUS * 0.92, rotY: rot,
      walkableTop: true, tag: 'geisel',
    });
  }
  return mergeBatches(a.batches, 'geisel_seuss_memorial_site');
}

export function buildSeussMemorial(): { group: THREE.Group; colliders: ColliderBox[] } {
  const colliders: ColliderBox[] = [];
  const group = new THREE.Group();
  group.name = 'geisel_seuss_memorial';
  group.position.set(SEUSS_MEMORIAL.x, GEISEL_FORUM_Y, SEUSS_MEMORIAL.z);
  const site = buildSite(colliders);
  const sculpture = buildSculpture();
  sculpture.position.y = DISC_HEIGHT;
  sculpture.rotation.y = SEUSS_MEMORIAL.yaw;
  group.add(site, sculpture);
  colliders.push({
    id: 'geisel_dr_seuss_bronze',
    cx: SEUSS_MEMORIAL.x, cy: GEISEL_FORUM_Y + DISC_HEIGHT + 1.2, cz: SEUSS_MEMORIAL.z,
    halfW: 1.1, halfH: 1.2, halfD: 0.96, rotY: SEUSS_MEMORIAL.yaw, walkableTop: false, tag: 'geisel',
  });
  return { group, colliders };
}
