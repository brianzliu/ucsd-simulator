import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Instanced boxes above this count stay instanced; fewer cost less as part of the material's merged mesh. */
const BAKE_LIMIT = 260;

const plain = (geometry: THREE.BufferGeometry) => {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry.clone(), out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    out.setAttribute(name, flat.getAttribute(name) ?? new THREE.BufferAttribute(new Float32Array(flat.getAttribute('position').count * 2), 2));
  }
  return out;
};

/** Merges the small meshes of a finished group so that each material costs one draw call. */
export function compact(group: THREE.Group): void {
  const byMaterial = new Map<THREE.Material, THREE.Mesh[]>();
  for (const child of [...group.children]) {
    if (!(child instanceof THREE.Mesh) || Array.isArray(child.material)) continue;
    if (child instanceof THREE.InstancedMesh && child.count > BAKE_LIMIT) continue;
    byMaterial.set(child.material, [...byMaterial.get(child.material) ?? [], child]);
  }
  const matrix = new THREE.Matrix4();
  for (const [material, meshes] of byMaterial) {
    if (meshes.length < 2) continue;
    const parts = meshes.flatMap((mesh) => {
      mesh.updateMatrix();
      if (!(mesh instanceof THREE.InstancedMesh)) return [plain(mesh.geometry).applyMatrix4(mesh.matrix)];
      return Array.from({ length: mesh.count }, (_, i) => { mesh.getMatrixAt(i, matrix); return plain(mesh.geometry).applyMatrix4(matrix.premultiply(mesh.matrix)); });
    });
    const merged = mergeGeometries(parts);
    if (!merged) continue;
    group.remove(...meshes);
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
}
