import * as THREE from 'three';
import type { ColliderBox } from '../../types/world';
import { createVehiclePaintMaterial, getVehicleMaterialLibrary } from '../../engine/vehicleMaterials';
import { createKitMaterial, PartKit, scatter, solid, type Spot } from '../propKit';
import { sampleElevation, sampleTerrainNormal } from '../terrain';
import { mulberry32 } from '../vegetation/atlas';

/** Parked rows traced on the NAIP aerial in pixels of its crop: 7.5 px to the metre from (-1273.3, -1133.3). */
const ROWS: number[][] = [
  [1005, 275, 1145, 540], [1160, 580, 1195, 650], [1210, 690, 1245, 810], [1215, 435, 1290, 590, 1340, 795], [980, 890, 1130, 870],
  [1060, 985, 1250, 965], [780, 1155, 880, 1080, 1010, 1030, 1140, 1045], [1160, 1015, 1255, 1010], [390, 1700, 510, 1625, 600, 1580, 720, 1430, 780, 1310, 870, 1215, 960, 1145, 1065, 1130],
  [1110, 1140, 1265, 1225], [445, 1530, 600, 1410, 700, 1290], [455, 1470, 550, 1400, 665, 1260], [250, 1412, 385, 1400], [235, 1326, 310, 1328],
];
const VANS = [[610, 965, 0.55], [680, 880, 0.55], [728, 930, 0.55], [660, 1040, 0.55]];
/** White barrier rails between the lots and the glider field to the east. */
const BARRIER = [[1030, 10], [1100, 165], [1140, 245], [1255, 440], [1320, 600], [1350, 740], [1385, 880], [1390, 1070]];

const at = (px: number, py: number): [number, number] => [-1273.3 + px / 7.5, -1133.3 + py / 7.5];
const PAINT = [0xe9ebec, 0xe9ebec, 0xc3c8cb, 0x9ba1a6, 0x2a2d31, 0x1b1d20, 0x3a4552, 0x27406b, 0x8e2226, 0x5c6650, 0xb9ad97];

/** Side profile extruded across the car, pinched towards the roof. */
function hull(outline: readonly (readonly [number, number])[], width: number, pinch: number, from: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(z, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2, curveSegments: 6 })
    .rotateY(-Math.PI / 2).translate(width / 2, 0, 0);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) position.setX(i, position.getX(i) * (1 - Math.max(0, position.getY(i) - from) * pinch));
  geometry.computeVertexNormals();
  return geometry;
}

const CARS = [
  { length: 4.6, height: 1.44, body: [[-2.15, 0.36], [2.05, 0.3], [2.24, 0.42], [2.27, 0.62], [2.12, 0.78], [1.75, 0.88], [1.0, 0.98], [-1.6, 1.04], [-2.12, 1.0], [-2.26, 0.86], [-2.27, 0.5]], cabin: [[-1.78, 1.0], [1.12, 0.94], [0.36, 1.34], [-0.1, 1.41], [-0.7, 1.4], [-1.25, 1.24]] },
  { length: 4.7, height: 1.72, body: [[-2.15, 0.44], [2.05, 0.4], [2.24, 0.54], [2.28, 0.8], [2.16, 0.98], [1.8, 1.07], [1.1, 1.15], [-1.9, 1.2], [-2.24, 1.14], [-2.3, 0.7]], cabin: [[-2.14, 1.16], [1.28, 1.1], [0.62, 1.55], [0.2, 1.65], [-1.5, 1.66], [-1.95, 1.52]] },
] as const;

/** Cars, camper vans and barriers of the dirt lots. */
export function buildLots(): { group: THREE.Group; colliders: ColliderBox[] } {
  const group = new THREE.Group(), colliders: ColliderBox[] = [], random = mulberry32(2718);
  group.name = 'coast_lots';
  const env = getVehicleMaterialLibrary().vehicleTextures.envMap;
  const paint = createVehiclePaintMaterial(0xffffff, env, 0.3, 0.25), dark = createKitMaterial(0.22, 0.3);
  dark.envMap = env;
  dark.envMapIntensity = 0.8;
  const spots: Spot[][] = [[], []], tints: number[][] = [[], []], normal = new THREE.Vector3();
  for (const row of ROWS) {
    const points = Array.from({ length: row.length / 2 }, (_, i) => at(row[i * 2], row[i * 2 + 1]));
    let carry = 0;
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]], length = Math.hypot(b[0] - a[0], b[1] - a[1]), along = Math.atan2(b[0] - a[0], b[1] - a[1]);
      for (; carry < length; carry += 2.85) {
        if (random() < 0.22) continue;
        const x = a[0] + (b[0] - a[0]) * carry / length, z = a[1] + (b[1] - a[1]) * carry / length, kind = random() < 0.55 ? 1 : 0;
        const spot = { x, y: sampleElevation(x, z) - 0.02, z, yaw: along + Math.PI / 2 * (random() < 0.7 ? 1 : -1) + (random() - 0.5) * 0.12 };
        spots[kind].push(spot);
        tints[kind].push(PAINT[Math.floor(random() * PAINT.length)]);
        colliders.push(solid(spot, `coast_car_${colliders.length}`, 'parked_car', 0.95, CARS[kind].height, 2.25));
      }
      carry -= length;
    }
  }
  CARS.forEach(({ body, cabin }, kind) => {
    const shell = hull(body, 1.62, 0.12, 0.7), glass = hull(cabin, 1.5, 0.28, 0.9), posts = new PartKit();
    // Painted roof skin and pillars over one dark band of glass.
    const [tail, cowl, brow, crown, rear, back] = cabin, half = (y: number): number => 0.81 * (1 - (y - 0.9) * 0.28) + 0.035;
    for (const [a, b, w] of [[brow, crown, 1], [crown, rear, 1], [rear, back, 1]] as const) {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      posts.add(new THREE.BoxGeometry(half((a[1] + b[1]) / 2) * 1.86 * w, 0.045, length + 0.05).rotateX(Math.atan2(b[1] - a[1], a[0] - b[0])).translate(0, (a[1] + b[1]) / 2 + 0.05, (a[0] + b[0]) / 2), 0xffffff);
    }
    for (const s of [-1, 1]) {
      const strut = (a: readonly [number, number], b: readonly [number, number], r: number): void => { posts.tube([[s * half(a[1]), a[1], a[0]], [s * half(b[1]), b[1] + 0.03, b[0]]], r, 0xffffff, 1, 5, true); };
      strut(cowl, brow, 0.045); strut(back, tail, 0.07); strut([-0.42, 1.0], [-0.42, rear[1]], 0.045);
      posts.add(new THREE.SphereGeometry(0.11, 8, 6).scale(0.8, 0.7, 0.9).translate(s * 0.98, cowl[1] + 0.06, cowl[0] - 0.22), 0xffffff);
    }
    const trim = new PartKit().add(glass, 0x14191d).box(0.8, 0.13, 0.05, 0, 0.55 + kind * 0.14, 2.3, 0x1b1d20)
      .box(0.34, 0.12, 0.1, 0.58, 0.68 + kind * 0.18, 2.24, 0xe6ebee).box(0.34, 0.12, 0.1, -0.58, 0.68 + kind * 0.18, 2.24, 0xe6ebee).box(0.36, 0.14, 0.08, 0.56, 0.88 + kind * 0.1, -2.27, 0x8c1b1b).box(0.36, 0.14, 0.08, -0.56, 0.88 + kind * 0.1, -2.27, 0x8c1b1b)
      .box(1.6, 0.16, 4.3, 0, 0.34 + kind * 0.06, 0, 0x17181a);
    for (const x of [-0.8, 0.8]) for (const z of [-1.36, 1.38]) {
      const r = 0.32 + kind * 0.04;
      trim.add(new THREE.CylinderGeometry(r, r, 0.22, 14).rotateZ(Math.PI / 2).translate(x, r, z), 0x16171a)
        .add(new THREE.CylinderGeometry(r * 0.6, r * 0.6, 0.24, 10).rotateZ(Math.PI / 2).translate(x, r, z), 0xa4a9ad);
    }
    const shellPart = shell.index ? shell.toNonIndexed() : shell;
    const whole = posts.add(shellPart, 0xffffff).build();
    paint.vertexColors = true;
    for (const mesh of [scatter(whole, paint, spots[kind], `coast_car_paint_${kind}`, { tint: (i) => tints[kind][i] }), scatter(trim.build(), dark, spots[kind], `coast_car_trim_${kind}`)]) group.add(tiltAll(mesh, normal));
  });

  const vans = VANS.map(([px, py, yaw]) => { const [x, z] = at(px, py); return { x, y: sampleElevation(x, z), z, yaw }; });
  const camper = new PartKit().box(2.3, 2.25, 6.2, 0, 1.75, -0.4, 0xe8e6df).box(2.2, 1.15, 1.7, 0, 1.15, 3.3, 0xe8e6df).box(2.32, 0.3, 6.1, 0, 1.35, -0.4, 0xa58a63)
    .box(2.0, 0.7, 0.06, 0, 1.75, 4.02, 0x171b1f, -0.3).box(2.34, 0.55, 1.1, 0, 2.15, -1.2, 0x1c2024).box(2.34, 0.55, 0.9, 0, 2.15, 1.2, 0x1c2024).box(1.0, 0.25, 0.9, 0, 3.0, -0.6, 0xd2d0c8);
  for (const x of [-0.95, 0.95]) for (const z of [-2.0, 2.9]) camper.add(new THREE.CylinderGeometry(0.4, 0.4, 0.28, 14).rotateZ(Math.PI / 2).translate(x, 0.4, z), 0x17181a);
  group.add(scatter(camper.build(), dark, vans, 'coast_campers'));
  vans.forEach((spot, i) => colliders.push(solid(spot, `coast_camper_${i}`, 'parked_car', 1.2, 3, 3.9)));

  const rails: Spot[] = [];
  BARRIER.slice(1).forEach((next, i) => {
    const a = at(BARRIER[i][0], BARRIER[i][1]), b = at(next[0], next[1]), length = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(length / 3.6);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
      rails.push({ x, y: sampleElevation(x, z), z, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) });
    }
  });
  group.add(scatter(new PartKit().box(0.22, 0.24, 3.3, 0, 0.42, 0, 0xe4e2da).box(0.16, 0.6, 0.16, 0, 0.18, -1.3, 0xd4d1c6).box(0.16, 0.6, 0.16, 0, 0.18, 1.3, 0xd4d1c6).build(), dark, rails, 'coast_barrier'));
  rails.forEach((spot, i) => colliders.push(solid(spot, `coast_barrier_${i}`, 'barrier', 0.12, 0.55, 1.65)));
  return { group, colliders };
}

/** Leans every instance to match the ground it stands on. */
function tiltAll(group: THREE.Group, normal: THREE.Vector3): THREE.Group {
  const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), turn = new THREE.Quaternion(), scale = new THREE.Vector3(), lean = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (const mesh of group.children as THREE.InstancedMesh[]) for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, matrix);
    matrix.decompose(position, turn, scale);
    const n = sampleTerrainNormal(position.x, position.z);
    lean.setFromUnitVectors(up, normal.set(n.x, n.y, n.z).normalize());
    mesh.setMatrixAt(i, matrix.compose(position, turn.premultiply(lean), scale));
  }
  return group;
}
