import * as THREE from 'three';
import { letGo } from '../../engine/letGo';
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
  color: THREE.Color;
}

/** Numbers kept for each plant: x, y, z, yaw, two scales, two leans and the colour. */
const STRIDE = 11;

/** Plants of one kind, packed. As objects, the 250,000 plants of the campus took some 60 MB while it was built. */
export class PlantStand {
  data = new Float32Array(32 * STRIDE);
  count = 0;

  add(x: number, y: number, z: number, yaw: number, scaleXZ: number, scaleY: number, { r, g, b }: THREE.Color, leanX = 0, leanZ = 0): void {
    let { data } = this;
    let o = this.count++ * STRIDE;
    if (o === data.length) {
      this.data = new Float32Array(o * 2);
      this.data.set(data);
      letGo(data);
      ({ data } = this);
    }
    data[o++] = x; data[o++] = y; data[o++] = z; data[o++] = yaw; data[o++] = scaleXZ; data[o++] = scaleY;
    data[o++] = leanX; data[o++] = leanZ; data[o++] = r; data[o++] = g; data[o] = b;
  }

  push(...plants: readonly PlantInstance[]): void {
    for (const p of plants) this.add(p.x, p.y, p.z, p.yaw, p.scaleXZ, p.scaleY, p.color, p.leanX, p.leanZ);
  }

  forEach(visit: (x: number, z: number, scaleXZ: number) => void): void {
    for (let i = 0, o = 0; i < this.count; i++, o += STRIDE) visit(this.data[o], this.data[o + 2], this.data[o + 4]);
  }
}

interface PlantLayer {
  /** Every plant, those of one tile side by side. */
  data: Float32Array;
  near?: THREE.InstancedMesh;
  tiles: Array<{ mesh: THREE.InstancedMesh; from: number; count: number; centre: THREE.Vector3; radius: number }>;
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

  /** Takes over the plants of the stand, which is empty afterwards. */
  addLayer(archetype: PlantArchetype, plants: readonly PlantInstance[] | PlantStand, options: LayerOptions): void {
    let stand: PlantStand;
    if (plants instanceof PlantStand) stand = plants;
    else { stand = new PlantStand(); stand.push(...plants); }
    if (stand.count === 0) return;
    const detailed = options.detailed ?? true;
    const tileMeters = options.tileMeters ?? TILE_METERS;
    const sizes = new Map<number, number>(), tileOf = new Float64Array(stand.count);
    for (let i = 0, o = 0; i < stand.count; i++, o += STRIDE) {
      const key = tileOf[i] = Math.floor(stand.data[o] / tileMeters) * 65536 + Math.floor(stand.data[o + 2] / tileMeters);
      sizes.set(key, (sizes.get(key) ?? 0) + 1);
    }

    const data = new Float32Array(stand.count * STRIDE);
    const layer: PlantLayer = { data, tiles: [], maxDistance: options.maxDistance ?? Infinity, shadowDistance: options.castShadow === false ? -1 : options.shadowDistance ?? Infinity };
    const createMesh = (geometry: THREE.BufferGeometry, material: THREE.Material): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(geometry, material, 0);
      mesh.receiveShadow = true;
      mesh.customDepthMaterial = this.shadowMaterial;
      mesh.userData.source = options.source;
      this.add(mesh);
      return mesh;
    };
    const next = new Map<number, number>();
    let from = 0;
    for (const [key, count] of sizes) {
      const mesh = createMesh(archetype.far, this.farMaterial);
      mesh.count = count;
      mesh.instanceMatrix = attributeOnDemand(data, from, count, 16);
      mesh.instanceColor = attributeOnDemand(data, from, count, 3);
      mesh.castShadow = options.castShadow ?? true;
      layer.tiles.push({ mesh, from, count, centre: new THREE.Vector3(), radius: 0 });
      next.set(key, from);
      from += count;
    }
    for (let i = 0; i < stand.count; i++) {
      const to = next.get(tileOf[i])!;
      next.set(tileOf[i], to + 1);
      for (let k = 0; k < STRIDE; k++) data[to * STRIDE + k] = stand.data[i * STRIDE + k];
    }
    letGo(stand.data, tileOf);
    stand.data = new Float32Array(32 * STRIDE);
    stand.count = 0;

    if (!archetype.far.boundingSphere) archetype.far.computeBoundingSphere();
    for (const tile of layer.tiles) {
      const bounds = tile.mesh.boundingSphere = new THREE.Sphere().makeEmpty();
      for (let i = tile.from; i < tile.from + tile.count; i++) bounds.union(sphere.copy(archetype.far.boundingSphere!).applyMatrix4(standing(data, i)));
      tile.centre = bounds.center;
      tile.radius = bounds.radius;
    }
    if (detailed) {
      layer.near = createMesh(archetype.near, this.nearMaterial);
      layer.near.visible = false;
      layer.near.frustumCulled = false;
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
    for (const { near, data, tiles, maxDistance, shadowDistance } of this.plantLayers) {
      chosen.length = 0;
      for (const { mesh, from, count, centre, radius } of tiles) {
        const gap = this.eye.distanceTo(centre) - radius;
        mesh.visible = gap < maxDistance;
        mesh.castShadow = gap < shadowDistance;
        if (!near || gap > nearRadius) continue;
        for (let i = from, o = from * STRIDE; i < from + count; i++, o += STRIDE) {
          if (chosen.length < NEAR_CAPACITY && Math.hypot(data[o] - x, data[o + 1] - y, data[o + 2] - z) < nearRadius) chosen.push(i);
        }
      }
      if (!near) continue;
      near.count = chosen.length;
      near.visible = chosen.length > 0;
      near.boundingSphere = null;
      if (!near.visible) continue;
      if (near.instanceMatrix.count < chosen.length) {
        // Room for the most plants that ever stood round the camera, not for all that might.
        near.dispose();
        const room = 2 ** Math.ceil(Math.log2(Math.max(64, chosen.length)));
        near.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(room * 16), 16).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
        near.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(room * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
      }
      const matrices = near.instanceMatrix, colors = near.instanceColor!;
      chosen.forEach((i, to) => {
        standing(data, i).toArray(matrices.array, to * 16);
        for (let k = 0; k < 3; k++) colors.array[to * 3 + k] = data[i * STRIDE + 8 + k];
      });
      for (const attribute of [matrices, colors]) {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0, chosen.length * attribute.itemSize);
        attribute.needsUpdate = true;
      }
    }
  }
}

const chosen: number[] = [];
const sphere = new THREE.Sphere(), matrix = new THREE.Matrix4(), position = new THREE.Vector3(), scale = new THREE.Vector3();
const rotation = new THREE.Quaternion(), tilt = new THREE.Quaternion(), euler = new THREE.Euler();

/** Where a plant stands, how large it is and how it leans. The matrix is reused by the next call. */
function standing(data: Float32Array, i: number): THREE.Matrix4 {
  const o = i * STRIDE;
  rotation.setFromEuler(euler.set(0, data[o + 3], 0));
  if (data[o + 6] || data[o + 7]) rotation.premultiply(tilt.setFromEuler(euler.set(data[o + 6], 0, data[o + 7])));
  return matrix.compose(position.set(data[o], data[o + 1], data[o + 2]), rotation, scale.set(data[o + 4], data[o + 5], data[o + 4]));
}

/**
 * Matrices (16 numbers) or colours (3) of a tile. They are worked out when the tile is first drawn and let go once
 * the graphics card has them, so the plants of the whole campus are never held in this form.
 */
function attributeOnDemand(data: Float32Array, from: number, count: number, itemSize: 16 | 3): THREE.InstancedBufferAttribute {
  const attribute = new THREE.InstancedBufferAttribute(new Float32Array(0), itemSize);
  let array: Float32Array | null = null;
  Object.defineProperty(attribute, 'array', { enumerable: true, get: () => {
    if (array) return array;
    array = new Float32Array(count * itemSize);
    for (let i = 0; i < count; i++) {
      if (itemSize === 16) standing(data, from + i).toArray(array, i * 16);
      else for (let k = 0; k < 3; k++) array[i * 3 + k] = data[(from + i) * STRIDE + 8 + k];
    }
    return array;
  } });
  Object.defineProperty(attribute, 'count', { value: count });
  attribute.onUpload(() => { if (array) letGo(array); array = null; });
  return attribute;
}
