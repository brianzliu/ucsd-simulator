import * as THREE from 'three';
import { createKitMaterial } from '../../propKit';
import { bicycle, bikeRack, RACK_PITCH } from '../../streetFurniture';
import { groundAsl, type Site } from '../sio/kit';
import { asl } from './plan';

const COLORS = [0x2c3e50, 0xa83232, 0x3d6b4f, 0xc9c4b8, 0x24272b, 0x4a78a8, 0xb7772f];

/** Rack of four loops at a plan point. `yaw` turns the way the bicycles point, and `parked` lists the taken places (0 to 7). */
export interface BikeStand { x: number; z: number; yaw: number; parked: readonly number[] }

/** Racks and bicycles in the shapes of the campus street furniture. */
export function parkBikes(site: Site, stands: readonly BikeStand[], lift = 0.08): void {
  const material = createKitMaterial(), racks: THREE.Matrix4[] = [], bikes: THREE.Matrix4[] = [];
  const place = (x: number, z: number, yaw: number) => new THREE.Matrix4().makeRotationY(yaw).setPosition(x, groundAsl(x, z) + lift - asl(0), z);
  for (const { x, z, yaw, parked } of stands) {
    racks.push(place(x, z, yaw));
    const y = groundAsl(x, z);
    site.collide(x, z, y - 0.2, y + 0.95, RACK_PITCH * 4, parked.length ? 1.5 : 0.7, yaw);
    for (const slot of parked) {
      const across = (Math.floor(slot / 2) - 1.5) * RACK_PITCH + (slot % 2 ? 0.16 : -0.16), c = Math.cos(yaw), s = Math.sin(yaw);
      bikes.push(place(x + across * c, z - across * s, yaw + (slot % 2 ? Math.PI : 0)));
    }
  }
  const add = (geometry: THREE.BufferGeometry, places: THREE.Matrix4[], tinted: boolean) => {
    if (!places.length) return;
    const mesh = new THREE.InstancedMesh(geometry, material, places.length);
    places.forEach((matrix, i) => {
      mesh.setMatrixAt(i, matrix);
      if (tinted) mesh.setColorAt(i, new THREE.Color(COLORS[(i * 5) % COLORS.length]));
    });
    site.batch.add(mesh);
  };
  add(bikeRack().body, racks, false);
  add(bicycle().body, bikes, true);
}
