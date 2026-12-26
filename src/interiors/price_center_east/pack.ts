import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Joins the many small shapes painted with one material into a single mesh, after `Room.open` has made its draws. Shapes that
 * repeat often stay instanced, because copies of them would take more memory than the draws they save.
 */
export function pack(group: THREE.Group, paint: THREE.Material, most = 5000): void {
  const small = group.children.filter((o): o is THREE.InstancedMesh => o instanceof THREE.InstancedMesh && o.material === paint
    && o.geometry.getAttribute('position').count / 3 * o.count < most);
  const matrix = new THREE.Matrix4(), pieces: THREE.BufferGeometry[] = [];
  for (const mesh of small) {
    for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, matrix); pieces.push(mesh.geometry.clone().applyMatrix4(matrix)); }
    group.remove(mesh); mesh.geometry.dispose(); mesh.dispose();
  }
  if (!pieces.length) return;
  const whole = mergeGeometries(pieces), shrink = (name: string, to: Int8ArrayConstructor | Uint8ArrayConstructor, scale: number): void => {
    const from = whole.getAttribute(name), out = new to(from.count * 4);
    for (let i = 0; i < from.count; i++) { out[i * 4] = Math.round(from.getX(i) * scale); out[i * 4 + 1] = Math.round(from.getY(i) * scale); out[i * 4 + 2] = Math.round(from.getZ(i) * scale); out[i * 4 + 3] = scale; }
    whole.setAttribute(name, new THREE.BufferAttribute(out, 4, true));
  };
  shrink('normal', Int8Array, 127); shrink('color', Uint8Array, 255);
  for (const piece of pieces) piece.dispose();
  const mesh = new THREE.Mesh(whole, paint);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
}
