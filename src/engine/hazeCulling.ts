import * as THREE from 'three';
import { reach } from './pagedMesh';

interface Item { mesh: THREE.Mesh; still: boolean; x: number; y: number; z: number; radius: number }

/**
 * Skips whatever the haze hides completely. The fog grows with depth into the view, so this does too.
 * It moves meshes off layer 0 instead of hiding them, which leaves `visible` to the rest of the game.
 */
export class HazeCulling {
  private readonly items: Item[] = [];
  private readonly forward = new THREE.Vector3();
  private readonly point = new THREE.Vector3();

  constructor(world: THREE.Object3D) {
    world.updateMatrixWorld();
    const visit = (object: THREE.Object3D, still: boolean): void => {
      // `StaticBatcher` leaves this on for whatever moves.
      still &&= !object.matrixAutoUpdate;
      // From high up, the sea would show through missing ground.
      if (object.name === 'ucsd_terrain_mesh') return;
      if (object instanceof THREE.Mesh && object.frustumCulled && object.layers.isEnabled(0)) {
        const item: Item = { mesh: object, still, x: 0, y: 0, z: 0, radius: 0 };
        this.locate(item);
        this.items.push(item);
      }
      for (const child of object.children) visit(child, still);
    };
    visit(world, true);
  }

  private locate(item: Item): void {
    const { mesh, mesh: { geometry, matrixWorld } } = item;
    if (mesh instanceof THREE.InstancedMesh ? !mesh.boundingSphere : !geometry.boundingSphere) (mesh instanceof THREE.InstancedMesh ? mesh : geometry).computeBoundingSphere();
    const { center, radius } = (mesh instanceof THREE.InstancedMesh ? mesh.boundingSphere : geometry.boundingSphere)!;
    ({ x: item.x, y: item.y, z: item.z } = this.point.copy(center).applyMatrix4(matrixWorld));
    item.radius = radius * matrixWorld.getMaxScaleOnAxis();
  }

  update(camera: THREE.PerspectiveCamera, hazeMeters: number): void {
    camera.updateMatrixWorld();
    reach.meters = hazeMeters;
    const { x, y, z } = camera.getWorldDirection(this.forward);
    const limit = this.forward.dot(this.point.setFromMatrixPosition(camera.matrixWorld)) + hazeMeters;
    for (const item of this.items) {
      if (!item.still) this.locate(item);
      if (item.x * x + item.y * y + item.z * z - item.radius > limit) item.mesh.layers.disable(0);
      else item.mesh.layers.enable(0);
    }
  }
}
