import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ColliderBox } from '../../../types/world';
import { createKitMaterial, PartKit, scatter, solid, type Spot } from '../../propKit';
import { buildSeventhGround } from '../../seventhLandscape';
import { sampleElevation } from '../../terrain';
import type { DistrictMaterials } from '../facadeKit';
import type { DistrictLandscape } from '../index';
import { SITE_FURNITURE } from './furniture';
import { lettering } from './letters';

/*
 * The outdoor rooms of Seventh College: the cafe corner of Amanecer, the Bistro terrace, the seat boxes along
 * Coral, the barbecue pad and the garden. Generic racks, lamps, bins and benches come from the trace.
 */
type Place = readonly [x: number, z: number, yaw: number];

/** Tops of the terraces and of the lower pads and beds over the terrain (see LIFT in seventhLandscape.ts). */
const TERRACE = 0.125, PAD = 0.07;
/** Coral's gallery faces this way; its seat boxes stand across the walk. */
const CORAL_YAW = 1.112;

const PLACES: Record<string, readonly Place[]> = {
  cafe_umbrella: [[-462.2, -663, 0], [-459.8, -671.4, 1.1], [-456.9, -683.3, 0.5], [-454.3, -693, 2], [-456.2, -660.6, 0.7]],
  cafe_table: [[-459.9, -661, 1.5], [-461.3, -667.4, 0.4], [-457.3, -670.2, 2.4], [-455.6, -688, 1], [-453.2, -697.6, 0.2]],
  umbrella_table: [[-409.4, -770, 0.1], [-412.7, -773.4, 0.1], [-409, -775.4, 0.1], [-403.6, -777.8, 1.57], [-412, -779.2, 0.35], [-403.2, -770.6, 1.4]],
  picnic_table: [[-490.9, -735.4, 1.4], [-459.8, -847, -0.46], [-456.4, -845, -0.46], [-391.6, -812.6, 0.8]],
  grill: [[-461.2, -844.2, 1.11], [-458.4, -849.6, -2.03]],
  seat_box: [-9, -4, 1, 6, 17.5, 22.5, 27.5].map((s): Place => [-478.4 + 0.4426 * s + 1.75, -819.6 - 0.897 * s + 0.86, CORAL_YAW + Math.PI]),
  raised_bed: [[-475.6, -806.4, 0], [-471.2, -805.8, 0], [-475.6, -803.6, 0], [-471.2, -803.2, 0]],
  bollard: [[-404.4, -793.7, 0], [-400.4, -793.7, 0], [-396.4, -793.8, 0], [-392.4, -793.8, 0], [-388.4, -793.9, 0],
    [-441.4, -727.9, 0], [-441.2, -732.6, 0], [-424.4, -727.9, 0], [-424.6, -732.8, 0], [-512, -726.4, 0], [-504, -726.6, 0]],
};

/** Collects sign letters outside a building. */
class SignLetters {
  readonly geometries: THREE.BufferGeometry[] = [];
  addLetters(_material: THREE.Material, geometry: THREE.BufferGeometry) { this.geometries.push(geometry); }
}

function signs(materials: DistrictMaterials, paint: THREE.Material, colliders: ColliderBox[]): THREE.Object3D[] {
  const dark = materials.plain(0x2c3033, 0.7), kit = new PartKit(), ink = new SignLetters();
  /** Text on an upright face: `u` metres to the reader's right of the post, `out` metres towards the reader. */
  const write = (text: string, at: THREE.Vector3, yaw: number, u: number, y: number, cap: number, out: number) => lettering(ink, dark, text,
    (a, t, d) => new THREE.Vector3(at.x + Math.cos(yaw) * (u + a) + Math.sin(yaw) * (out + d * 0.006), at.y + y + t * cap, at.z - Math.sin(yaw) * (u + a) + Math.cos(yaw) * (out + d * 0.006)), { cap });
  const block = (at: THREE.Vector3, yaw: number, w: number, h: number, d: number, u: number, y: number, out: number, color: number) =>
    kit.add(new THREE.BoxGeometry(w, h, d).translate(u, y, out).rotateY(yaw).translate(at.x, at.y, at.z), color);
  const spot = (x: number, z: number) => new THREE.Vector3(x, sampleElevation(x, z) + 0.1, z);

  // White pylon at the East Lawn crossing.
  const pylon = spot(-407.2, -792.6), turn = -1.75;
  block(pylon, turn, 0.74, 0.08, 0.34, 0, 0.04, 0, 0x9aa0a2);
  block(pylon, turn, 0.66, 1.85, 0.2, 0, 1, 0, 0xf0efea);
  for (const side of [0, Math.PI]) {
    write('SEVENTH', pylon, turn + side, -0.24, 0.52, 0.12, 0.1);
    write('COLLEGE', pylon, turn + side, -0.24, 0.36, 0.12, 0.1);
    for (let i = 0; i < 5; i++) block(pylon, turn + side, 0.3 - (i % 3) * 0.05, 0.022, 0.012, -0.08 - (i % 3) * 0.025, 1.66 - i * 0.12, 0.102, 0x5a6063);
  }
  colliders.push(solid({ x: pylon.x, y: pylon.y, z: pylon.z, yaw: turn }, 'seventh_pylon', 'seventh_sign', 0.35, 1.9, 0.12));

  // Finger post of exposed aggregate in front of Harbor.
  const post = spot(-438.7, -762.6);
  block(post, 0, 0.2, 2.75, 0.2, 0, 1.375, 0, 0x8f8779);
  for (const [text, y, yaw, dir] of [['SEVENTH WEST', 2.62, 1.4, -1], ['SEVENTH EAST', 2.6, 1.4, 1], ['RIDGE WALK', 2.28, 1.75, 1]] as const) {
    block(post, yaw, 1.05, 0.2, 0.04, dir * 0.6, y, 0.13, 0xe9e4d3);
    block(post, yaw, 0.18, 0.2, 0.045, dir * 1.04, y, 0.13, 0x27364a);
    write(text, post, yaw, dir > 0 ? 0.14 : -0.92, y - 0.045, 0.09, 0.155);
  }
  colliders.push(solid({ x: post.x, y: post.y, z: post.z, yaw: 0 }, 'seventh_finger_post', 'seventh_sign', 0.12, 2.7, 0.12));
  const boards = new THREE.Mesh(kit.build(), paint), text = new THREE.Mesh(mergeGeometries(ink.geometries)!, dark);
  boards.castShadow = true;
  return [boards, text];
}

export function buildGrounds(materials: DistrictMaterials): DistrictLandscape {
  const group = new THREE.Group(), colliders: ColliderBox[] = [], paint = createKitMaterial(0.7, 0.05);
  group.name = 'seventh_college_grounds';
  paint.side = THREE.DoubleSide;
  group.add(buildSeventhGround());
  for (const [type, places] of Object.entries(PLACES)) {
    const { body, half } = SITE_FURNITURE[type];
    const spots = places.map(([x, z, yaw]): Spot => ({ x, y: sampleElevation(x, z) + (/^(cafe|umbrella)_/.test(type) ? TERRACE : PAD), z, yaw }));
    group.add(scatter(body(), paint, spots, `seventh_${type}`));
    colliders.push(...spots.map((spot, i) => solid(spot, `seventh_place_${type}_${i}`, `seventh_${type}`, ...half)));
  }
  group.add(...signs(materials, paint, colliders));
  return { group, colliders };
}
