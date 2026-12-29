import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ColliderBox } from '../types/world';
import type { DistrictMaterials } from './districts/facadeKit';
import { getVehicleMaterialLibrary } from '../engine/vehicleMaterials';
import { groundAt } from './landCover';
import { sampleElevation, sampleTerrainNormal } from './terrain';

/**
 * A row of stalls traced on the aerial. The line runs from x, z to x, z along the noses of the cars. Walking along
 * it, the first side is on the right. `gap` leaves a median between the two sides.
 */
export type ParkingRow = readonly [x0: number, z0: number, x1: number, z1: number, sides: 1 | 2, gap?: number];

export interface ParkingOptions {
  id: string;
  /** Rows with the same area share meshes. Distant areas stay apart, so that far lots are skipped together. */
  area: (row: ParkingRow) => string;
  /** Share of the stalls in use. */
  full?: number;
  /** Height of a garage deck. Without it cars stand on the ground, and only where it is paved. */
  deck?: number;
  /** Lamp standards along the longer rows. */
  lamps?: boolean;
  lift?: (row: ParkingRow) => number;
  seed?: number;
}

const PAINTS = [0xe4e6e6, 0xd0d3d4, 0x9ea3a7, 0x55595d, 0x2b2e32, 0x2f4a78, 0x8b2a2c, 0xb9ad97, 0x4f6660].map((c) => new THREE.Color(c));
const WIDTH = 2.7, DEPTH = 5.4;
/** Farther than this the wheels and lamps of a car are a pixel or two, and are left out. */
const PLAIN_METERS = 300;

type Point = readonly [x: number, y: number, z: number];
/** White stands for the paint and takes the colour of the instance. Every other colour is kept as it is. */
const PAINT = 0xffffff, WINDOW = 0x33434f, TRIM = 0x24272a, TYRE = 0x1a1b1d, HUB = 0x9ba0a4, LAMP = 0xe9ecea, TAIL = 0x9c1f1c;

/** A parked car, 4.5 m long and facing +x, in one geometry of about 400 triangles. */
function car(shape: { waist: number; roof: number; hood: number; cowl: number; front: number; back: number; tail: number }): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const add = (geometry: THREE.BufferGeometry, hex: number) => {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry, { r, g, b } = new THREE.Color(hex);
    flat.deleteAttribute('uv');
    flat.computeVertexNormals();
    flat.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: flat.attributes.position.count }, () => [r, g, b]).flat(), 3));
    parts.push(flat);
  };
  const quad = (hex: number, a: Point, b: Point, c: Point, d: Point) => (
    add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, a, c, d].flat(), 3)), hex));
  const block = (hex: number, x: number, y: number, z: number, w: number, h: number, d: number) => add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);
  const { waist, roof, hood, cowl, front, back, tail } = shape, half = 0.9;

  // Side profile with open wheel arches, pushed across the car and drawn in evenly towards the waist, so that the sides stay flat.
  const arch = (x: number) => [0, 1, 2, 3, 4, 5, 6].map((i) => [x + 0.4 * Math.cos(Math.PI * i / 6), 0.32 + 0.4 * Math.sin(Math.PI * i / 6)] as const);
  const outline = [
    [-2.18, 0.3], ...arch(-1.35).reverse(), ...arch(1.38).reverse(), [2.16, 0.27], [2.27, 0.42], [2.25, hood - 0.2], [2.08, hood - 0.06], [cowl, waist], [tail, waist], [-2.22, waist - 0.12], [-2.27, 0.5],
  ];
  const body = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), { depth: half * 2, steps: 1, bevelEnabled: false }).translate(0, 0, -half);
  const at = body.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    at.setZ(i, at.getZ(i) * (1.02 - 0.09 * (at.getY(i) - 0.3)));
  }
  add(body, PAINT);
  block(TRIM, 0, 0.42, 0, 4.1, 0.34, 1.5);

  // Cabin: a painted frame with the glass set just outside it.
  const low = 0.83, high = 0.64, y0 = waist - 0.03, corner = (x: number, y: number, z: number): Point => [x, y, z];
  const foot = [corner(cowl, y0, low), corner(cowl, y0, -low), corner(tail, y0, -low), corner(tail, y0, low)], top = [corner(front, roof, high), corner(front, roof, -high), corner(back, roof, -high), corner(back, roof, high)];
  const crown = top.map(([x, , z]) => corner(x * 0.96 - 0.02, roof + 0.05, z * 0.9));
  quad(PAINT, crown[0], crown[1], crown[2], crown[3]);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, [a, b, c, d] = [foot[i], foot[j], top[j], top[i]];
    quad(PAINT, a, b, c, d);
    quad(PAINT, d, c, crown[j], crown[i]);
    const normal = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2])).normalize().multiplyScalar(0.012);
    const on = (u: number, v: number): Point => {
      const mix = (k: 0 | 1 | 2) => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v;
      return [mix(0) + normal.x, mix(1) + normal.y, mix(2) + normal.z];
    };
    for (const [u0, u1] of i % 2 ? i === 1 ? [[0.07, 0.44], [0.48, 0.92]] : [[0.08, 0.52], [0.56, 0.93]] : [[0.06, 0.94]]) quad(WINDOW, on(u0, 0.12), on(u1, 0.12), on(u1, 0.94), on(u0, 0.94));
  }
  // Everything from here on is too small to see from afar.
  const plain = parts.reduce((sum, { attributes }) => sum + attributes.position.count, 0);
  for (const z of [-1, 1]) {
    block(LAMP, 2.17, hood - 0.23, z * 0.62, 0.16, 0.12, 0.34);
    block(TAIL, -2.2, waist - 0.24, z * 0.66, 0.12, 0.17, 0.28);
    block(TRIM, cowl - 0.32, waist + 0.06, z * 0.9, 0.1, 0.11, 0.16);
    for (const x of [-1.35, 1.38]) {
      add(new THREE.CylinderGeometry(0.33, 0.33, 0.2, 10).rotateX(Math.PI / 2).translate(x, 0.33, z * 0.79), TYRE);
      add(new THREE.CircleGeometry(0.2, 8).rotateY(z > 0 ? 0 : Math.PI).translate(x, 0.33, z * 0.9), HUB);
    }
  }
  block(TRIM, 2.24, 0.42, 0, 0.08, 0.16, 1.2);
  block(LAMP, -2.27, 0.62, 0, 0.03, 0.13, 0.32);
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  merged.userData.plain = plain;
  return merged;
}

/** Paint, glass and lamps in one material. Three.js would tint all of them, so only white vertices take the tint. */
function carPaint(): THREE.MeshStandardMaterial {
  const { envMap } = getVehicleMaterialLibrary().vehicleTextures;
  const material = new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.1, vertexColors: true, envMap, envMapIntensity: 0.45 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
    #ifdef USE_INSTANCING_COLOR
      vColor.rgb = min(color.r, min(color.g, color.b)) > 0.99 ? instanceColor.rgb : color.rgb;
    #endif`);
  };
  material.customProgramCacheKey = () => 'parked_car_v1';
  return material;
}

const eye = new THREE.Vector3();
let shapes: THREE.BufferGeometry[] | undefined, enamel: THREE.MeshStandardMaterial | undefined;

/** Stall lines, parked cars and lamp standards. Each area draws its cars with one mesh per body type. */
export function parkCars(rows: readonly ParkingRow[], materials: DistrictMaterials, options: ParkingOptions): { group: THREE.Group; colliders: ColliderBox[] } {
  const { id, area, full = 0.66, deck, lamps = true, lift = () => 0.045 } = options;
  const group = new THREE.Group(), colliders: ColliderBox[] = [], o = new THREE.Object3D();
  const line = materials.plain(0xe9e7df, 0.9), pole = materials.plain(0x6c7276, 0.5, 0.4);
  shapes ??= [
    car({ waist: 0.93, roof: 1.4, hood: 0.86, cowl: 1.0, front: 0.28, back: -0.95, tail: -1.72 }),
    car({ waist: 1.05, roof: 1.63, hood: 1.0, cowl: 1.12, front: 0.45, back: -1.72, tail: -2.12 }),
  ];
  enamel ??= carPaint();
  const box = new THREE.BoxGeometry(1, 1, 1), stripe = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const parts = new Map<string, { geometry: THREE.BufferGeometry; material: THREE.Material; at: THREE.Matrix4[]; paint: THREE.Color[] }>();
  const lean = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), normal = new THREE.Vector3();
  let where = '';
  const put = (key: string, geometry: THREE.BufferGeometry, material: THREE.Material, paint?: THREE.Color) => {
    o.updateMatrix();
    const name = `${where}_${key}`, part = parts.get(name) ?? { geometry, material, at: [], paint: [] };
    if (!part.at.length) parts.set(name, part);
    part.at.push(o.matrix.clone());
    if (paint) part.paint.push(paint);
  };
  let seed = options.seed ?? 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // Trees and planted islands take the place of some stalls. Beyond the mapped ground the tracing decides.
  const paved = (x: number, z: number): boolean => deck !== undefined || (groundAt(x, z)?.kind ?? 'paved') === 'paved';
  for (const row of rows) {
    const [x0, z0, x1, z1, sides, gap = 0] = row;
    where = area(row);
    const length = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / length, dz = (z1 - z0) / length, yaw = Math.atan2(-dz, dx), n = Math.floor(length / WIDTH);
    const place = (u: number, v: number, up: number, turn = 0) => {
      const x = x0 + dx * u - dz * v, z = z0 + dz * u + dx * v;
      o.position.set(x, (deck ?? sampleElevation(x, z)) + up, z);
      o.rotation.set(0, yaw + turn, 0);
      o.scale.set(1, 1, 1);
    };
    for (let i = 0; i <= n; i++) for (let s = 0; s < sides; s++) {
      const v = (s ? -1 : 1) * (DEPTH + gap) / 2;
      place(i * WIDTH, v, 0);
      // Two short dashes follow sloping ground better than one long line.
      if (paved(o.position.x, o.position.z)) for (const w of [-1.3, 1.3]) { place(i * WIDTH, v + w, lift(row) + 0.015); o.scale.set(0.1, 1, 2.6); put('line', stripe, line); }
      if (i === n || random() >= full) continue;
      const u = (i + 0.5) * WIDTH, kind = random() < 0.5 ? 1 : 0, colour = PAINTS[Math.floor(random() ** 1.4 * PAINTS.length)];
      place(u, v + (random() - 0.5) * 0.4, 0, Math.PI / 2 * (random() < 0.7 ? s ? 1 : -1 : s ? -1 : 1) + (random() - 0.5) * 0.05);
      // Both ends of the car must be on the paving.
      const [cx, cz] = [o.position.x, o.position.z], heading = o.rotation.y;
      if (![-1.8, 0, 1.8].every((w) => paved(cx - dz * w, cz + dx * w))) continue;
      if (deck === undefined) {
        const slope = sampleTerrainNormal(cx, cz);
        o.quaternion.premultiply(lean.setFromUnitVectors(up, normal.set(slope.x, slope.y, slope.z).normalize()));
      }
      put(`car${kind}`, shapes[kind], enamel, colour);
      colliders.push({ id: `${id}_car_${colliders.length}`, cx: o.position.x, cy: o.position.y + 0.8, cz: o.position.z, halfW: 2.25, halfH: 0.8, halfD: 0.92, rotY: heading, walkableTop: false, tag: 'parked_car' });
    }
    if (!lamps || length < 30) continue;
    for (const t of [0.25, 0.75]) {
      place(length * t, 0, 0);
      const { x, y, z } = o.position;
      for (const [h, sx, sy, sz] of [[3.6, 0.16, 7.4, 0.16], [7.3, 0.12, 0.12, 2.4], [7.25, 0.4, 0.14, 0.7]] as const) { o.position.set(x, y + h, z); o.scale.set(sx, sy, sz); put('pole', box, pole); }
      colliders.push({ id: `${id}_lamp_${colliders.length}`, cx: x, cy: y + 3, cz: z, halfW: 0.15, halfH: 3, halfD: 0.15, rotY: yaw, walkableTop: false, tag: 'lamp' });
    }
  }
  for (const { geometry, material, at, paint } of parts.values()) {
    const mesh = new THREE.InstancedMesh(geometry, material, at.length);
    at.forEach((m, i) => mesh.setMatrixAt(i, m));
    paint.forEach((c, i) => mesh.setColorAt(i, c));
    mesh.castShadow = material !== line;
    mesh.receiveShadow = true;
    if (geometry.userData.plain) {
      mesh.computeBoundingSphere();
      const { center, radius } = mesh.boundingSphere!;
      mesh.onBeforeRender = (_renderer, _scene, camera) => {
        geometry.setDrawRange(0, eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(center) - radius > PLAIN_METERS ? geometry.userData.plain : Infinity);
      };
      mesh.onAfterRender = () => geometry.setDrawRange(0, Infinity);
    }
    group.add(mesh);
  }
  group.name = id;
  return { group, colliders };
}
