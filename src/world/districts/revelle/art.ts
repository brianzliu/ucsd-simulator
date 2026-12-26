import * as THREE from 'three';
import { sampleElevation } from '../../terrain';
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

const MORSE: Record<string, string> = {
  W: '.--', H: '....', A: '.-', T: '-', G: '--.', O: '---', D: '-..', R: '.-.', U: '..-',
};
/** On/off units: dot 1, dash 3, gaps 1/3/7. */
const signal = [...'WHAT HATH GOD WROUGHT '].flatMap((c) => c === ' ' ? [0, 0, 0, 0]
  : [...[...MORSE[c]].flatMap((mark) => mark === '.' ? [1, 0] : [1, 1, 1, 0]), 0, 0]);

/** Mark Bradford, What Hath God Wrought, 2018: a 59.4 m tapered pole whose lamp blinks the first telegram. */
export function buildMorsePole(s: Site, group: THREE.Group) {
  const [x, z] = [-290.7, 613.5], base = sampleElevation(x, z), height = 59.4;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.42, height, 14), new THREE.MeshStandardMaterial({ color: 0x3b3a3a, roughness: 0.55, metalness: 0.5 }));
  pole.position.set(x, base + height / 2, z);
  const lampMaterial = new THREE.MeshStandardMaterial({ color: 0xf6e9e4, emissive: 0xff5a48, emissiveIntensity: 0 });
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.6, 12), lampMaterial);
  lamp.position.set(x, base + height + 0.3, z);
  group.add(pole, lamp);
  s.solid([x - 0.42, x + 0.42, z - 0.42, z + 0.42], base - 1, base + 8);
  return (t: number) => { lampMaterial.emissiveIntensity = signal[Math.floor(t / 0.22) % signal.length] ? 3 : 0; };
}
