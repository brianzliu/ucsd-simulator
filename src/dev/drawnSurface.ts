import * as THREE from 'three';

const CELL = 2;

/**
 * Height of the rendered surface, read from the triangles of the scene rather than from any
 * height function, so foot contact is judged against what the player actually sees.
 */
export class DrawnSurface {
  private readonly cells = new Map<number, number[]>();

  constructor(root: THREE.Object3D, spots: readonly { x: number; z: number }[], reach = 3) {
    for (const { x, z } of spots) {
      for (let cx = Math.floor((x - reach) / CELL); cx <= Math.floor((x + reach) / CELL); cx++) {
        for (let cz = Math.floor((z - reach) / CELL); cz <= Math.floor((z + reach) / CELL); cz++) {
          const key = cellKey(cx, cz);
          if (!this.cells.has(key)) this.cells.set(key, []);
        }
      }
    }
    root.updateMatrixWorld(true);
    const instance = new THREE.Matrix4();
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh) || isPlanting(child)) return;
      if (child instanceof THREE.InstancedMesh) {
        for (let i = 0; i < child.count; i++) {
          child.getMatrixAt(i, instance);
          this.addMesh(child.geometry, instance.premultiply(child.matrixWorld));
        }
      } else {
        this.addMesh(child.geometry, child.matrixWorld);
      }
    });
  }

  private addMesh(geometry: THREE.BufferGeometry, matrix: THREE.Matrix4): void {
    const pos = geometry.getAttribute('position');
    if (!pos) return;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    const sphere = geometry.boundingSphere!.clone().applyMatrix4(matrix);
    if (sphere.radius < 60 && !this.touches(sphere.center.x, sphere.center.z, sphere.radius)) return;
    const index = geometry.index;
    const count = index ? index.count : pos.count;
    const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i + 2 < count; i += 3) {
      for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(pos, index ? index.getX(i + k) : i + k).applyMatrix4(matrix);
      const [a, b, c] = v;
      const area = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
      if (Math.abs(area) < 1e-6) continue;
      const minCx = Math.floor(Math.min(a.x, b.x, c.x) / CELL);
      const maxCx = Math.floor(Math.max(a.x, b.x, c.x) / CELL);
      const minCz = Math.floor(Math.min(a.z, b.z, c.z) / CELL);
      const maxCz = Math.floor(Math.max(a.z, b.z, c.z) / CELL);
      for (let cx = minCx; cx <= maxCx; cx++) {
        for (let cz = minCz; cz <= maxCz; cz++) {
          this.cells.get(cellKey(cx, cz))?.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
        }
      }
    }
  }

  private touches(x: number, z: number, radius: number): boolean {
    for (let cx = Math.floor((x - radius) / CELL); cx <= Math.floor((x + radius) / CELL); cx++) {
      for (let cz = Math.floor((z - radius) / CELL); cz <= Math.floor((z + radius) / CELL); cz++) {
        if (this.cells.has(cellKey(cx, cz))) return true;
      }
    }
    return false;
  }

  /** Highest surface at or below `ceiling`, or null outside the prepared area. */
  heightAt(x: number, z: number, ceiling: number): number | null {
    const tris = this.cells.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!tris) return null;
    let best = -Infinity;
    for (let i = 0; i < tris.length; i += 9) {
      const x0 = tris[i], z0 = tris[i + 2], x1 = tris[i + 3], z1 = tris[i + 5], x2 = tris[i + 6], z2 = tris[i + 8];
      const det = (z1 - z2) * (x0 - x2) + (x2 - x1) * (z0 - z2);
      const u = ((z1 - z2) * (x - x2) + (x2 - x1) * (z - z2)) / det;
      const w = ((z2 - z0) * (x - x2) + (x0 - x2) * (z - z2)) / det;
      if (u < -1e-4 || w < -1e-4 || u + w > 1.0001) continue;
      const y = u * tris[i + 1] + w * tris[i + 4] + (1 - u - w) * tris[i + 7];
      if (y <= ceiling && y > best) best = y;
    }
    return Number.isFinite(best) ? best : null;
  }
}

function cellKey(cx: number, cz: number): number {
  return (cx + 4096) * 8192 + cz + 4096;
}

function isPlanting(object: THREE.Object3D): boolean {
  for (let o: THREE.Object3D | null = object; o; o = o.parent) {
    if (/foliage|understory|tree|shrub|grass|litter|beacon|portal|ocean/i.test(o.name)) return true;
  }
  return !object.visible;
}
