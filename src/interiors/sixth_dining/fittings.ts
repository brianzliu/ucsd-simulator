/** Furniture that joins everything placed only a few times into one mesh, so that small things cost next to no draws. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PartKit } from '../../world/propKit';
import { Furniture } from '../furniture';

const FEW = 4, UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
export class Fittings extends Furniture {
  private readonly made = new Map<string, { shape: THREE.BufferGeometry; at: THREE.Matrix4[] }>();

  override make(key: string, build: (kit: PartKit) => void, x: number, y: number, z: number, yaw = 0): void {
    let one = this.made.get(key);
    if (!one) { const kit = new PartKit(); build(kit); this.made.set(key, one = { shape: kit.build(), at: [] }); }
    one.at.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, yaw), ONE));
  }
  /** Call once, when everything is in its place. */
  settle(): void {
    const few: THREE.BufferGeometry[] = [];
    for (const { shape, at } of this.made.values()) {
      if (at.length <= FEW) { few.push(...at.map((matrix) => shape.clone().applyMatrix4(matrix))); shape.dispose(); }
      else for (const matrix of at) this.room.put(shape, this.paint, matrix);
    }
    this.made.clear();
    if (!few.length) return;
    const mesh = new THREE.Mesh(mergeGeometries(few)!, this.paint);
    mesh.castShadow = mesh.receiveShadow = true;
    this.room.group.add(mesh);
    for (const shape of few) shape.dispose();
  }
}
