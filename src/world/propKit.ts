import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ColliderBox } from '../types/world';

export interface Spot { x: number; y: number; z: number; yaw: number }

/** Merges coloured primitives into one geometry, so a street object is one instanced draw. */
export class PartKit {
  private readonly parts: THREE.BufferGeometry[] = [];

  add(geometry: THREE.BufferGeometry, color: number): this {
    const part = geometry.index ? geometry.toNonIndexed() : geometry;
    part.deleteAttribute('uv');
    const { r, g, b } = new THREE.Color(color);
    const count = part.getAttribute('position').count;
    part.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: count * 3 }, (_, i) => [r, g, b][i % 3]), 3));
    this.parts.push(part);
    return this;
  }

  box(w: number, h: number, d: number, x: number, y: number, z: number, color: number, pitch = 0): this {
    return this.add(new THREE.BoxGeometry(w, h, d).rotateX(pitch).translate(x, y, z), color);
  }

  /** Upright cylinder whose base is at y. */
  post(top: number, bottom: number, h: number, x: number, y: number, z: number, color: number, sides = 8): this {
    return this.add(new THREE.CylinderGeometry(top, bottom, h, sides).translate(x, y + h / 2, z), color);
  }

  tube(points: Array<[number, number, number]>, radius: number, color: number, segments = 10, sides = 5, straight = false): this {
    const path = points.map((p) => new THREE.Vector3(...p));
    const curve = straight ? new THREE.CurvePath<THREE.Vector3>() : new THREE.CatmullRomCurve3(path);
    if (curve instanceof THREE.CurvePath) for (let i = 1; i < path.length; i++) curve.add(new THREE.LineCurve3(path[i - 1], path[i]));
    return this.add(new THREE.TubeGeometry(curve, segments, radius, sides, false), color);
  }

  build(): THREE.BufferGeometry {
    const merged = mergeGeometries(this.parts, false);
    if (!merged) throw new Error('Street object parts do not share attributes.');
    return merged;
  }
}

/** Shared paint for every merged street object. */
export function createKitMaterial(roughness = 0.55, metalness = 0.15): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness });
}

/** Instances a part at each spot, in tiles large enough to keep draw calls low. */
export function scatter(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  spots: readonly Spot[],
  name: string,
  options: { castShadow?: boolean; tint?: (index: number) => number; tileMeters?: number } = {},
): THREE.Group {
  const group = new THREE.Group();
  group.name = name;
  const tiles = new Map<string, number[]>();
  const size = options.tileMeters ?? 512;
  spots.forEach(({ x, z }, i) => {
    const key = `${Math.floor(x / size)},${Math.floor(z / size)}`;
    const bucket = tiles.get(key);
    if (bucket) bucket.push(i);
    else tiles.set(key, [i]);
  });
  const transform = new THREE.Object3D();
  const color = new THREE.Color();
  for (const members of tiles.values()) {
    const mesh = new THREE.InstancedMesh(geometry, material, members.length);
    mesh.name = name;
    mesh.castShadow = options.castShadow ?? true;
    mesh.receiveShadow = true;
    members.forEach((from, to) => {
      const { x, y, z, yaw } = spots[from];
      transform.position.set(x, y, z);
      transform.rotation.y = yaw;
      transform.updateMatrix();
      mesh.setMatrixAt(to, transform.matrix);
      if (options.tint) mesh.setColorAt(to, color.setHex(options.tint(from)));
    });
    group.add(mesh);
  }
  return group;
}

export function solid(spot: Spot, id: string, tag: string, halfW: number, height: number, halfD: number, walkableTop = false): ColliderBox {
  return { id, cx: spot.x, cy: spot.y + height / 2, cz: spot.z, halfW, halfH: height / 2, halfD, rotY: spot.yaw, walkableTop, tag };
}
