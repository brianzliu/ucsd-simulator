import * as THREE from 'three';
import { OCEAN_Y } from '../../terrain';
import type { FacadeContext, PlanPoint } from '../facadeKit';
import type { Site } from '../sio/kit';
import { seeded } from '../sio/metalBuilding';

/** A tub seat: where it stands, the tread height above sea level, and the way it faces. */
export interface Seat { x: number; y: number; z: number; facing: PlanPoint }

/** Tub seat seen from the side: pan, back and the fold between them. Local +X faces the field. */
function shape() {
  const outline: PlanPoint[] = [[0.2, 0.43], [-0.18, 0.38], [-0.3, 0.83], [-0.25, 0.83], [-0.13, 0.47]];
  return new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.45, bevelEnabled: false }).translate(0, 0, -0.225);
}

/** Rows of tub seats as two instanced meshes: the second holds the ones that the sun has faded. */
export function tubSeats(site: Site, context: FacadeContext, seats: readonly Seat[], colors: readonly [number, number]) {
  const tub = shape(), lists: Seat[][] = [[], []], matrix = new THREE.Matrix4();
  for (const seat of seats) lists[seeded(seat.x, seat.z) > 0.8 ? 1 : 0].push(seat);
  for (const [i, list] of lists.entries()) {
    if (!list.length) continue;
    const mesh = new THREE.InstancedMesh(tub, site.m.plain(colors[i], 0.5), list.length);
    list.forEach(({ x, y, z, facing }, k) => mesh.setMatrixAt(k, matrix.makeRotationY(Math.atan2(-facing[1], facing[0])).setPosition(x - context.origin.x, y - (context.baseY - OCEAN_Y), z - context.origin.z)));
    mesh.name = 'stadium_seats';
    site.batch.add(mesh);
  }
}
