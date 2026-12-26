import * as THREE from 'three';
import { getVehicleMaterialLibrary } from '../../engine/vehicleMaterials';
import { makeSurfaceProcedural, SURFACE_TEXTURE_MEAN } from '../../engine/proceduralSurface';
import type { BuildingSpec, ColliderBox, GeoCoord } from '../../types/world';
import { geoToWorld } from '../projection';
import { sampleElevation } from '../terrain';

/** Plan point in building space: metres east (x) and south (z) of the building origin. Never rotated. */
export type PlanPoint = readonly [x: number, z: number];

/** One wall run of a footprint. `u` runs 0..length from `a` to `b`; `normal` points outdoors. */
export interface FacadeEdge {
  index: number;
  a: PlanPoint;
  b: PlanPoint;
  length: number;
  dir: PlanPoint;
  normal: PlanPoint;
  /** rotation.y that turns local +X along the wall and local +Z outdoors. */
  yaw: number;
}

const planArea = (ring: readonly PlanPoint[]) => ring.reduce((sum, [x, z], i) => {
  const [nx, nz] = ring[(i + 1) % ring.length];
  return sum + x * nz - nx * z;
}, 0) / 2;

/** Outer rings run so that `edgesOf` normals face outdoors. Drops duplicate points. */
export function orientRing(ring: readonly PlanPoint[]): PlanPoint[] {
  const clean = ring.filter(([x, z], i) => {
    const [nx, nz] = ring[(i + 1) % ring.length];
    return Math.hypot(nx - x, nz - z) > 0.02;
  });
  return planArea(clean) > 0 ? clean.reverse() : clean;
}

export function edgesOf(ring: readonly PlanPoint[]): FacadeEdge[] {
  return ring.map((a, index) => {
    const b = ring[(index + 1) % ring.length];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dir: PlanPoint = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const normal: PlanPoint = [-dir[1], dir[0]];
    return { index, a, b, length, dir, normal, yaw: Math.atan2(normal[0], normal[1]) };
  });
}

/** Materials shared by every authored district building, so repeated colours stay one draw state. */
export class DistrictMaterials {
  private readonly cache = new Map<string, THREE.MeshStandardMaterial>();
  constructor(private readonly emissive: THREE.MeshStandardMaterial[]) {}

  private get(key: string, make: () => THREE.MeshStandardMaterial) {
    let material = this.cache.get(key);
    if (!material) this.cache.set(key, material = make());
    return material;
  }

  /** Concrete, stucco, plaster and stone, with world-space mottling rather than a tiled bitmap. */
  masonry(color: number, roughness = 0.9) {
    return this.get(`masonry_${color}_${roughness}`, () => makeSurfaceProcedural(
      new THREE.MeshStandardMaterial({ color, roughness }), 'hard', SURFACE_TEXTURE_MEAN.sidewalkConcrete));
  }

  /** Untextured paint, metal, wood or tile. */
  plain(color: number, roughness = 0.7, metalness = 0) {
    return this.get(`plain_${color}_${roughness}_${metalness}`,
      () => new THREE.MeshStandardMaterial({ color, roughness, metalness }));
  }

  /** Reflective glazing that also lights up at night. */
  glass(color = 0x5d7078, night = 0xffdfa8) {
    return this.get(`glass_${color}_${night}`, () => {
      const material = new THREE.MeshStandardMaterial({
        color, roughness: 0.14, metalness: 0.45, emissive: night, emissiveIntensity: 0.05,
        envMap: getVehicleMaterialLibrary().vehicleTextures.envMap, envMapIntensity: 1.25,
      });
      this.emissive.push(material);
      return material;
    });
  }
}

/** Collects parts in building space and emits one InstancedMesh of boxes per material. */
export class FacadeBatch {
  readonly group = new THREE.Group();
  private readonly boxes = new Map<THREE.Material, THREE.Matrix4[]>();
  private readonly dummy = new THREE.Object3D();

  /** Box centred at (x, y, z), size w (local X), h, d (local Z), turned by yaw. */
  box(material: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0) {
    if (w <= 0 || h <= 0 || d <= 0) return;
    this.dummy.position.set(x, y, z);
    this.dummy.rotation.set(0, yaw, 0);
    this.dummy.scale.set(w, h, d);
    this.dummy.updateMatrix();
    const list = this.boxes.get(material) ?? [];
    if (!list.length) this.boxes.set(material, list);
    list.push(this.dummy.matrix.clone());
  }

  /**
   * Box on a wall: spans u0..u1 along the edge and y0..y1 in height. Its inner face sits `out`
   * metres outside the footprint line (negative = recessed) and it projects `depth` from there.
   */
  onEdge(material: THREE.Material, edge: FacadeEdge, u0: number, u1: number, y0: number, y1: number,
    out: number, depth: number) {
    const u = (u0 + u1) / 2;
    const n = out + depth / 2;
    this.box(material, edge.a[0] + edge.dir[0] * u + edge.normal[0] * n, (y0 + y1) / 2,
      edge.a[1] + edge.dir[1] * u + edge.normal[1] * n, u1 - u0, y1 - y0, depth, edge.yaw);
  }

  /** Vertical prism over a plan ring, with optional courtyard holes. */
  prism(material: THREE.Material | [cap: THREE.Material, side: THREE.Material],
    ring: readonly PlanPoint[], y0: number, y1: number, holes: readonly (readonly PlanPoint[])[] = []) {
    const vectors = (points: readonly PlanPoint[]) => points.map(([x, z]) => new THREE.Vector2(x, -z));
    const shape = new THREE.Shape(vectors(ring));
    for (const hole of holes) shape.holes.push(new THREE.Path(vectors(hole)));
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false });
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, y0, 0);
    return this.add(new THREE.Mesh(geometry, material));
  }

  /** Any custom mesh, positioned in building space. */
  add<T extends THREE.Object3D>(object: T): T {
    this.group.add(object);
    return object;
  }

  /** Call once, after every part has been added. */
  finish(): THREE.Group {
    for (const [material, matrices] of this.boxes) {
      const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, matrices.length);
      matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.instanceMatrix.needsUpdate = true;
      this.group.add(mesh);
    }
    this.boxes.clear();
    this.group.traverse((child) => {
      if (child instanceof THREE.Mesh) child.castShadow = child.receiveShadow = true;
    });
    return this.group;
  }
}

/** Everything an authored facade needs. y = 0 is `baseY`, the ground at the building origin. */
export interface FacadeContext {
  spec: BuildingSpec;
  origin: { x: number; z: number };
  baseY: number;
  /** Surveyed footprint parts in building space, already oriented for `edgesOf`. */
  rings: PlanPoint[][];
  materials: DistrictMaterials;
  batch: FacadeBatch;
  /** Ground height relative to baseY at a building-space plan point. */
  groundAt(x: number, z: number): number;
  /** Lowest ground around a ring. Carry walls at least 0.5 m below this. */
  lowestGround(ring: readonly PlanPoint[]): number;
  /** Convert a geographic point (door, OSM node) to building space. */
  toPlan(coord: GeoCoord): PlanPoint;
}

/** What a facade may return. Omit `colliders` to keep the standard footprint walls. */
export interface FacadeResult {
  /** World-space colliders that replace the standard footprint walls. */
  colliders?: ColliderBox[];
  /** World-space colliders added on top, such as stairs, arcades and planters. */
  extraColliders?: ColliderBox[];
  animatedCallbacks?: Array<(t: number) => void>;
}

export type FacadeBuilder = (context: FacadeContext) => FacadeResult | void;

export function createFacadeContext(spec: BuildingSpec, baseY: number, materials: DistrictMaterials): FacadeContext {
  const origin = geoToWorld(spec.coord, 0);
  const toPlan = (coord: GeoCoord): PlanPoint => {
    const { x, z } = geoToWorld(coord, 0);
    return [x - origin.x, z - origin.z];
  };
  const groundAt = (x: number, z: number) => sampleElevation(origin.x + x, origin.z + z) - baseY;
  return {
    spec, origin: { x: origin.x, z: origin.z }, baseY, materials, batch: new FacadeBatch(), toPlan, groundAt,
    rings: [spec.footprint ?? [], ...spec.additionalFootprints ?? []]
      .filter((ring) => ring.length >= 3).map((ring) => orientRing(ring.map(toPlan))),
    lowestGround: (ring) => Math.min(...edgesOf(ring).flatMap(({ a, b, length }) => {
      const steps = Math.max(1, Math.ceil(length / 4));
      return Array.from({ length: steps }, (_, i) =>
        groundAt(a[0] + (b[0] - a[0]) * i / steps, a[1] + (b[1] - a[1]) * i / steps));
    })),
  };
}
