/** Axes that lean. The house, its floor and the plumb line each have one, so patterns and furniture lean with what they stand on. */
import * as THREE from 'three';
import { PartKit, createKitMaterial } from '../../world/propKit';
import type { Room } from '../room';

const CUBE = new THREE.BoxGeometry(1, 1, 1);
export const KIT = (): THREE.MeshStandardMaterial => createKitMaterial(0.7, 0.02);

export class Frame {
  readonly group = new THREE.Group();
  private readonly parts = new Map<string, { geometry: THREE.BufferGeometry; material: THREE.Material; at: THREE.Matrix4[]; shadow: boolean }>();
  private readonly shapes = new Map<string, THREE.BufferGeometry>();
  private readonly cube = CUBE.clone();
  private readonly o = new THREE.Object3D();

  constructor(room: Room, y: number, lean: { x: number; z: number }, private readonly paint: THREE.Material) {
    this.group.rotation.set(lean.x, 0, lean.z); this.group.position.y = y;
    this.group.updateMatrix(); room.group.add(this.group);
  }
  put(geometry: THREE.BufferGeometry, material: THREE.Material, matrix: THREE.Matrix4, shadow = false): void {
    const key = `${geometry.uuid}${material.uuid}${shadow}`, part = this.parts.get(key) ?? { geometry, material, at: [], shadow };
    part.at.push(matrix.clone()); this.parts.set(key, part);
  }
  box(material: THREE.Material, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, shadow = false): void {
    const { o } = this; o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.rotation.set(0, 0, 0); o.scale.set(x1 - x0, y1 - y0, z1 - z0); o.updateMatrix();
    this.put(this.cube, material, o.matrix, shadow);
  }
  /** A box of w, h, d about its middle, turned. */
  slab(material: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, turn: readonly [number, number, number]): void {
    const { o } = this; o.position.set(x, y, z); o.rotation.set(...turn); o.scale.set(w, h, d); o.updateMatrix(); this.put(this.cube, material, o.matrix);
  }
  /** Makes a coloured shape once and stands it on (x, y, z). */
  make(key: string, build: (kit: PartKit) => void, x: number, y: number, z: number, yaw = 0, scale = 1): void {
    let shape = this.shapes.get(key);
    if (!shape) { const kit = new PartKit(); build(kit); this.shapes.set(key, shape = kit.build()); }
    const { o } = this; o.position.set(x, y, z); o.rotation.set(0, yaw, 0); o.scale.setScalar(scale); o.updateMatrix(); this.put(shape, this.paint, o.matrix, true);
  }
  /** Where a point of these axes is in the axes of the room. */
  toRoom(x: number, y: number, z: number): THREE.Vector3 { return new THREE.Vector3(x, y, z).applyMatrix4(this.group.matrix); }
  /** Call once all is in place. */
  finish(): void {
    for (const { geometry, material, at, shadow } of this.parts.values()) {
      const mesh = new THREE.InstancedMesh(geometry, material, at.length);
      at.forEach((m, i) => mesh.setMatrixAt(i, m)); mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.computeBoundingSphere(); this.group.add(mesh);
    }
  }
}
