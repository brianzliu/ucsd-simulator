import * as THREE from 'three';
import { drawn } from '../../engine/quality';
import type { PlantTextures } from './atlas';
import type { PlantArchetype } from './archetypes';
import { createPlantMaterial, createPlantShadow } from './plantMaterial';

const TILE_METERS = 256;
/** Camera travel before the detailed set around it is rebuilt. */
const REFRESH_METERS = 10;
/** More close plants of one kind than this never fit round the camera. */
const NEAR_CAPACITY = 8000;

export interface PlantInstance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Horizontal and vertical scale of the archetype. */
  scaleXZ: number;
  scaleY: number;
  leanX?: number;
  leanZ?: number;
  /** Ground normal, for flat litter patches. */
  normal?: THREE.Vector3;
  color: THREE.Color;
}

interface PlantLayer {
  matrices: Float32Array;
  colors: Float32Array;
  near?: THREE.InstancedMesh;
  tiles: Array<{ mesh: THREE.InstancedMesh; members: number[]; centre: THREE.Vector3; radius: number }>;
  maxDistance: number;
  shadowDistance: number;
}

export interface LayerOptions {
  source: string;
  castShadow?: boolean;
  /** False draws the far material at every distance. */
  detailed?: boolean;
  /** Tiles farther than this from the camera are skipped (small ground plants). */
  maxDistance?: number;
  tileMeters?: number;
  /** Tiles farther than this cast no shadow. */
  shadowDistance?: number;
}

/**
 * All instanced vegetation. Distant plants sit in static tiles that the camera and shadow passes cull.
 * Plants within `nearRadius` are drawn from one detailed mesh per archetype, and the tile shader drops
 * the same plants. The static tiles always cast the shadow, so no plant is rendered into it twice.
 *
 * Extends LOD because the renderer calls `update(camera)` on it before it visits the children.
 */
export class VegetationField extends THREE.LOD {
  private readonly plantLayers: PlantLayer[] = [];
  private readonly lodSphere = { value: new THREE.Vector4(0, 1e6, 0, 0) };
  private readonly eye = new THREE.Vector3();
  private readonly nearMaterial: THREE.Material;
  private readonly farMaterial: THREE.Material;
  private readonly shadowMaterial: THREE.MeshDepthMaterial;

  constructor(private readonly textures: PlantTextures, private readonly nearRadius = 90, name = 'campus_vegetation') {
    super();
    this.name = name;
    this.nearMaterial = createPlantMaterial(textures, this.lodSphere, true);
    this.farMaterial = createPlantMaterial(textures, this.lodSphere, false);
    this.shadowMaterial = createPlantShadow(textures);
  }

  addLayer(archetype: PlantArchetype, plants: PlantInstance[], options: LayerOptions): void {
    if (plants.length === 0) return;
    const detailed = options.detailed ?? true;
    const tileMeters = options.tileMeters ?? TILE_METERS;
    const matrices = new Float32Array(plants.length * 16);
    const colors = new Float32Array(plants.length * 3);
    const tiles = new Map<string, number[]>();
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const rotation = new THREE.Quaternion();
    const tilt = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const up = new THREE.Vector3(0, 1, 0);
    plants.forEach((p, i) => {
      rotation.setFromEuler(euler.set(0, p.yaw, 0));
      tilt.identity();
      if (p.normal) tilt.setFromUnitVectors(up, p.normal);
      else if (p.leanX || p.leanZ) tilt.setFromEuler(euler.set(p.leanX ?? 0, 0, p.leanZ ?? 0));
      matrix.compose(position.set(p.x, p.y, p.z), rotation.premultiply(tilt), scale.set(p.scaleXZ, p.scaleY, p.scaleXZ));
      matrix.toArray(matrices, i * 16);
      p.color.toArray(colors, i * 3);
      const key = `${Math.floor(p.x / tileMeters)},${Math.floor(p.z / tileMeters)}`;
      const bucket = tiles.get(key);
      if (bucket) bucket.push(i);
      else tiles.set(key, [i]);
    });

    const layer: PlantLayer = { matrices, colors, tiles: [], maxDistance: options.maxDistance ?? Infinity, shadowDistance: options.castShadow === false ? -1 : options.shadowDistance ?? Infinity };
    const createMesh = (geometry: THREE.BufferGeometry, material: THREE.Material, count: number): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
      mesh.receiveShadow = true;
      mesh.customDepthMaterial = this.shadowMaterial;
      mesh.userData.source = options.source;
      this.add(mesh);
      return mesh;
    };
    for (const members of tiles.values()) {
      const mesh = createMesh(archetype.far, this.farMaterial, members.length);
      members.forEach((from, to) => copyInstance(layer, from, mesh, to));
      mesh.castShadow = options.castShadow ?? true;
      mesh.computeBoundingSphere();
      const { center, radius } = mesh.boundingSphere!;
      layer.tiles.push({ mesh, members, centre: center, radius });
    }
    if (detailed) {
      layer.near = createMesh(archetype.near, this.nearMaterial, Math.min(plants.length, NEAR_CAPACITY));
      layer.near.count = 0;
      layer.near.frustumCulled = false;
      layer.near.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      layer.near.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    }
    this.plantLayers.push(layer);
    this.children[0].userData.extraDisposableTextures = [this.textures.leaves, this.textures.relief, this.textures.bark.value];
  }

  override update(camera: THREE.Camera): void {
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    const { x, y, z } = this.eye;
    const last = this.lodSphere.value;
    const nearRadius = Math.min(this.nearRadius, drawn.quality.leafyMeters);
    if (last.w === nearRadius && Math.hypot(last.x - x, last.y - y, last.z - z) < REFRESH_METERS) return;
    last.set(x, y, z, nearRadius);
    for (const layer of this.plantLayers) {
      let count = 0;
      const { near, matrices } = layer;
      for (const { mesh, members, centre, radius } of layer.tiles) {
        const gap = this.eye.distanceTo(centre) - radius;
        mesh.visible = gap < layer.maxDistance;
        mesh.castShadow = gap < layer.shadowDistance;
        if (!near || gap > nearRadius) continue;
        for (const i of members) {
          const o = i * 16 + 12;
          if (count < near.instanceMatrix.count && Math.hypot(matrices[o] - x, matrices[o + 1] - y, matrices[o + 2] - z) < nearRadius) copyInstance(layer, i, near, count++);
        }
      }
      if (!near) continue;
      near.count = count;
      near.visible = count > 0;
      near.boundingSphere = null;
      for (const attribute of [near.instanceMatrix, near.instanceColor!]) {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0, count * attribute.itemSize);
        attribute.needsUpdate = true;
      }
    }
  }
}

function copyInstance(layer: PlantLayer, from: number, mesh: THREE.InstancedMesh, to: number): void {
  for (let k = 0; k < 16; k++) mesh.instanceMatrix.array[to * 16 + k] = layer.matrices[from * 16 + k];
  for (let k = 0; k < 3; k++) mesh.instanceColor!.array[to * 3 + k] = layer.colors[from * 3 + k];
}
