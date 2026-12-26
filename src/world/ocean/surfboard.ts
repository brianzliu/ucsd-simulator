import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface BoardShape { length: number; width: number; thickness: number; round: boolean; deck: number; band: number }

const NOSE = 0.34;

/** A shaped board with rocker, soft rails, stringer, painted bands and three fins. +Z is the nose and the deck lies at y = 0. */
export function buildSurfboard({ length, width, thickness, round, deck, band }: BoardShape): THREE.BufferGeometry {
  const along = 26, around = 14, position: number[] = [], colour: number[] = [], index: number[] = [];
  const base = new THREE.Color(deck), stripe = new THREE.Color(band), wood = new THREE.Color(0x9a7448), wax = new THREE.Color(deck).lerp(new THREE.Color(0xe9e4d6), 0.6);
  for (let i = 0; i <= along; i++) {
    const t = i / along, ahead = Math.max(0, (t - 0.45) / 0.55), behind = Math.max(0, (0.45 - t) / 0.45);
    const outline = round ? (1 - ahead ** 3.6) ** 0.5 * (1 - 0.42 * behind ** 2.6) : (1 - ahead ** 2.1) ** 0.72 * (1 - 0.56 * behind ** 2.2);
    const half = Math.max(0.004, width / 2 * outline), thick = thickness * (0.30 + 0.70 * Math.sin(Math.PI * Math.min(1, 0.10 + 0.86 * t)) ** 0.7);
    const rocker = length * (0.045 * ahead ** 2.6 + 0.014 * behind ** 2);
    for (let k = 0; k < around; k++) {
      const a = k / around * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const x = half * Math.sign(c) * Math.abs(c) ** 0.72, y = thick / 2 * Math.sign(s) * Math.abs(s) ** 0.8;
      position.push(x, y - thickness / 2 + rocker, (t - 0.5) * length);
      const middle = Math.abs(x) < 0.012, painted = (t > 0.80 && t < 0.86) || (t > 0.885 && t < 0.90);
      const use = painted ? stripe : middle ? wood : s > 0.2 && t > 0.12 && t < 0.62 ? wax : base;
      colour.push(use.r, use.g, use.b);
    }
  }
  for (let i = 0; i < along; i++) for (let k = 0; k < around; k++) {
    const a = i * around + k, b = i * around + (k + 1) % around;
    index.push(a, a + around, b, b, a + around, b + around);
  }
  const hull = new THREE.BufferGeometry();
  hull.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  hull.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  hull.setIndex(index);
  hull.computeVertexNormals();
  const parts = [hull.toNonIndexed()];
  for (const [x, z, size] of [[0, 0.07, 0.115], [width * NOSE, 0.27, 0.10], [-width * NOSE, 0.27, 0.10]]) {
    const outline = new THREE.Shape();
    outline.moveTo(0, 0);
    outline.quadraticCurveTo(-0.02, -size * 0.7, -size * 0.75, -size);
    outline.quadraticCurveTo(-size * 0.5, -size * 0.35, -size * 0.78, 0);
    const fin = new THREE.ExtrudeGeometry(outline, { depth: 0.006, bevelEnabled: false, curveSegments: 5 });
    fin.rotateY(-Math.PI / 2);
    fin.translate(x, -thickness * 0.86, -length / 2 + z + size);
    fin.deleteAttribute('uv');
    const count = fin.getAttribute('position').count;
    fin.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [0.03, 0.035, 0.04]).flat(), 3));
    parts.push(fin);
  }
  const merged = mergeGeometries(parts)!;
  parts.forEach((g) => g.dispose());
  hull.dispose();
  return merged;
}
