import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { air, createBeacon } from '../../../engine/lightVolume';
import { sampleElevation } from '../../terrain';
import { isLit } from './morse';
import { surface } from './palette';
import type { Site } from './site';

const T = 0.46; // the 18 inch section used throughout

/**
 * Richard Fleischner, La Jolla Project, 1984. Groups are placed where the aerial shows them; members
 * follow the Stuart Collection photographs. Stones under the trees are not visible and are left out.
 */
export function laJollaProject(s: Site) {
  const grey = surface(0xc3c2be), pink = surface(0xc6aa9b);
  type Piece = [u: number, v: number, y: number, w: number, h: number, d: number];
  const group = (x: number, z: number, yaw: number, stone: THREE.Material, pieces: Piece[]) => {
    const [c, n] = [Math.cos(yaw), Math.sin(yaw)], ground = sampleElevation(x, z);
    for (const [u, v, y, w, h, d] of pieces) {
      const [px, pz] = [x + u * c + v * n, z - u * n + v * c];
      s.turned(stone, px, pz, w, d, ground + y - (y ? 0 : 0.4), ground + y + h, yaw);
      s.solidTurned(px, pz, w, d, ground + y - 0.4, ground + y + h, yaw);
    }
  };
  const block = (u: number, v: number, w = 0.95, h = T): Piece => [u, v, 0, w, h, T];
  // Pink gate with the tilted lintel.
  group(-245, 913, -0.98, pink, [[-1, 0, 0, T, 2.1, T], [1, 0, 0, T, 2.45, T], block(-1.95, 0.35), block(1.4, 0.75, 1.7)]);
  const y = sampleElevation(-245, 913);
  const tip = (u: number, h: number): [number, number, number] => [-245 + u * Math.cos(0.98), y + h, 913 + u * Math.sin(0.98)];
  s.beam(pink, tip(-1.3, 2.28), tip(1.35, 2.74), T, T);
  // Paired posts, one with a foot stone.
  group(-234.5, 925, 0.3, grey, [[-1, 0, 0, T, 2.3, T], [-0.45, 0.2, 0, T, 1.9, T], [0.9, 0, 0, T, 1.75, T], block(1.9, 0, 1.6)]);
  group(-235.6, 928, 0.9, grey, [block(0, 0)]);
  // Square frame: sill, two posts and lintel.
  group(-239.6, 930.4, -0.35, grey, [[0, 0, 0, 2.9, 0.42, T], [-1.15, 0, 0.42, T, 1.95, T], [1.15, 0, 0.42, T, 1.95, T], [0, 0, 2.37, 2.6, T, T], block(-2.6, 0.5)]);
  // Closed gate with an overhanging lintel.
  group(-242.2, 935.6, 1.2, grey, [[0, 0, 0, 2.1, 0.45, T + 0.1], [-0.6, 0, 0.45, T, 2.1, T], [0.55, 0, 0.45, T, 2.1, T], [0.12, 0, 2.55, 2.1, T, T], [-1.7, -0.5, 0, T, 2.2, T]]);
  // Bench on two blocks and loose stones.
  group(-246, 934, 0.5, grey, [[-0.65, 0, 0, 0.55, 0.42, T], [0.65, 0, 0, 0.55, 0.42, T], [0, 0, 0.42, 2.4, 0.4, 0.5], block(2.2, 0.8)]);
  group(-244.7, 939, 0.1, grey, [block(0, 0, 1.2), block(3, -1)]);
  // Round table on its recessed drum, north-west of the lawn.
  const [x, z] = [-313.8, 893.5], base = sampleElevation(x, z);
  s.column(grey, x, z, 1.25, base - 0.4, base + 0.25);
  s.column(grey, x, z, 1.45, base + 0.25, base + 0.68);
  s.solid([x - 1.25, x + 1.25, z - 1.25, z + 1.25], base - 0.4, base + 0.68);
}

/** Height of the pole with its lantern. */
const POLE_TOP = 59.4, LANTERN = 1.95, POLE_HEIGHT = POLE_TOP - LANTERN;

/** The red lantern: an eight-sided glass body that widens upwards behind ribs and hoops, under a peaked roof in two pitches. */
function lantern(): { frame: THREE.BufferGeometry; glass: THREE.BufferGeometry } {
  const sides = 8, foot = 0.27, head = 0.41, low = 0.08, high = 1.2;
  const parts: THREE.BufferGeometry[] = [
    new THREE.CylinderGeometry(0.34, 0.34, low, sides).translate(0, low / 2, 0),
    new THREE.CylinderGeometry(0.3, 0.55, 0.38, sides).translate(0, high + 0.19, 0),
    new THREE.CylinderGeometry(0.02, 0.3, 0.37, sides).translate(0, high + 0.565, 0),
  ];
  const lean = Math.atan2(head - foot, high - low), length = Math.hypot(head - foot, high - low);
  for (let i = 0; i < sides; i++) {
    parts.push(new THREE.BoxGeometry(0.045, length, 0.05).rotateX(lean).translate(0, (low + high) / 2, (foot + head) / 2 + 0.01).rotateY(i / sides * Math.PI * 2));
  }
  for (let i = 1; i < 5; i++) {
    const t = i / 5, r = foot + (head - foot) * t + 0.015;
    parts.push(new THREE.CylinderGeometry(r, r, 0.025, sides, 1, true).translate(0, low + (high - low) * t, 0));
  }
  return { frame: mergeGeometries(parts.map((part) => part.toNonIndexed()))!, glass: new THREE.CylinderGeometry(head - 0.02, foot - 0.02, high - low, sides).translate(0, (low + high) / 2, 0) };
}

/** Mark Bradford, What Hath God Wrought, 2018: a galvanised pole whose red lantern blinks the first telegram in white light. */
export function buildMorsePole(s: Site, group: THREE.Group): void {
  const [x, z] = [-290.7, 613.5], base = sampleElevation(x, z), top = base + POLE_HEIGHT;
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, y: number) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  add(new THREE.CylinderGeometry(0.25, 0.53, POLE_HEIGHT + 0.5, 20), new THREE.MeshStandardMaterial({ color: 0xa3abae, roughness: 0.55, metalness: 0.3 }), base + (POLE_HEIGHT - 0.5) / 2);
  const { frame, glass } = lantern();
  add(frame, new THREE.MeshStandardMaterial({ color: 0xb51f2c, roughness: 0.6, side: THREE.DoubleSide }), top);
  const lens = new THREE.MeshStandardMaterial({ color: 0x9fb0b4, roughness: 0.25, emissive: 0xe6ebff });
  // The code is read as each part is drawn, so it goes on while the player looks out of a window. Joined meshes cannot do that.
  const blink = () => { lens.emissiveIntensity = beacon.level.value = isLit(air.uTime.value) ? 1 : 0; lens.emissiveIntensity *= 2.6; };
  const beacon = createBeacon(new THREE.Vector3(x, top + 0.66, z), 0xdfe4ff, 15, 26, blink);
  add(glass, lens, top).onBeforeRender = blink;
  group.add(beacon.mesh);
  s.solid([x - 0.5, x + 0.5, z - 0.5, z + 0.5], base - 1, base + 8);
}
