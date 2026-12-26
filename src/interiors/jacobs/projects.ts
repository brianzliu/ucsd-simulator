/** What the engineering students have built, and the machines they built it with. Shapes stand on y = 0 and face +z. */
import * as THREE from 'three';
import type { PartKit } from '../../world/propKit';

const NAVY = 0x1f3552, CARBON = 0x202226, ALLOY = 0xaeb4b9, WHITE = 0xe3e1da, RED = 0x8b3a32, PLY = 0xbf9f74, RUBBER = 0x17181a, TEAL = 0x3b7f86;
type P = [number, number, number];
type Shape = (k: PartKit) => void;

const rod = (k: PartKit, a: P, b: P, r: number, c: number): void => { k.tube([a, b], r, c, 1, 6, true); };
/** A slender body turned around z, from stations of [z, radius]. */
const spindle = (k: PartKit, stations: readonly (readonly [number, number])[], x: number, y: number, z: number, c: number, sides = 14): void => {
  k.add(new THREE.LatheGeometry(stations.map(([l, r]) => new THREE.Vector2(r, l)), sides).rotateX(Math.PI / 2).translate(x, y, z), c);
};
const wheel = (k: PartKit, x: number, y: number, z: number, r: number, w: number): void => {
  k.add(new THREE.CylinderGeometry(r, r, w, 18).rotateZ(Math.PI / 2).translate(x, y, z), RUBBER); k.add(new THREE.CylinderGeometry(r * 0.58, r * 0.58, w + 0.012, 14).rotateZ(Math.PI / 2).translate(x, y, z), ALLOY);
};

/** Liquid-fuelled rocket on its stand, 5.2 m tall. */
export const rocket: Shape = (k) => {
  k.post(0.55, 0.6, 0.12, 0, 0, 0, CARBON, 20);
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; rod(k, [Math.sin(a) * 0.5, 0.1, Math.cos(a) * 0.5], [Math.sin(a) * 0.12, 0.75, Math.cos(a) * 0.12], 0.02, ALLOY); }
  k.post(0.06, 0.12, 0.22, 0, 0.42, 0, CARBON, 14).post(0.14, 0.14, 1.5, 0, 0.64, 0, NAVY, 20).post(0.142, 0.142, 0.05, 0, 2.14, 0, ALLOY, 20).post(0.14, 0.14, 1.7, 0, 2.19, 0, WHITE, 20).post(0.142, 0.142, 0.3, 0, 3.3, 0, RED, 20).post(0.142, 0.142, 0.04, 0, 3.89, 0, ALLOY, 20);
  k.add(new THREE.LatheGeometry([[0.14, 0], [0.13, 0.3], [0.1, 0.62], [0.055, 0.95], [0, 1.16]].map(([r, y]) => new THREE.Vector2(r, y)), 20).translate(0, 3.93, 0), NAVY);
  for (let i = 0; i < 4; i++) { const fin = new THREE.Shape([[0.13, 0], [0.42, -0.1], [0.42, 0.18], [0.13, 0.62]].map(([x, y]) => new THREE.Vector2(x, y))); k.add(new THREE.ExtrudeGeometry(fin, { depth: 0.012, bevelEnabled: false }).translate(0, 0.72, -0.006).rotateY(i / 4 * Math.PI * 2), RED); }
};
/** Small single-seat race car, 2.8 m long. */
export const raceCar: Shape = (k) => {
  spindle(k, [[-0.95, 0.12], [-0.6, 0.27], [0, 0.32], [0.55, 0.25], [1.15, 0.15], [1.45, 0.02]], 0, 0.36, 0, NAVY, 10);
  k.box(0.46, 0.3, 0.6, 0, 0.55, -0.62, NAVY).box(0.4, 0.05, 0.52, 0, 0.62, -0.12, CARBON).box(0.36, 0.45, 0.07, 0, 0.72, -0.4, CARBON, 0.3);
  k.tube([[-0.2, 0.42, -0.42], [-0.17, 1.05, -0.46], [0.17, 1.05, -0.46], [0.2, 0.42, -0.42]], 0.02, ALLOY, 12, 6).tube([[-0.2, 0.5, 0.2], [0, 0.78, 0.22], [0.2, 0.5, 0.2]], 0.017, ALLOY, 8, 6);
  for (const s of [-1, 1]) {
    wheel(k, s * 0.6, 0.23, 0.88, 0.23, 0.18); wheel(k, s * 0.58, 0.23, -0.78, 0.23, 0.2);
    for (const z of [0.88, -0.78]) for (const y of [0.3, 0.17]) { rod(k, [s * 0.14, y + 0.08, z - 0.13], [s * 0.5, y, z], 0.011, ALLOY); rod(k, [s * 0.14, y + 0.08, z + 0.13], [s * 0.5, y, z], 0.011, ALLOY); }
    k.box(0.32, 0.2, 0.75, s * 0.38, 0.28, -0.05, WHITE).box(0.02, 0.34, 0.42, s * 0.44, 0.98, -1.15, CARBON).box(0.02, 0.18, 0.34, s * 0.62, 0.2, 1.5, CARBON);
  }
  k.box(0.88, 0.02, 0.28, 0, 0.92, -1.08, WHITE, 0.2).box(0.88, 0.02, 0.16, 0, 1.07, -1.26, RED, 0.5).box(1.24, 0.02, 0.24, 0, 0.13, 1.45, WHITE, -0.12).box(1.24, 0.02, 0.12, 0, 0.21, 1.3, RED, -0.4);
  rod(k, [-0.1, 0.6, -0.95], [-0.1, 0.9, -1.1], 0.015, ALLOY); rod(k, [0.1, 0.6, -0.95], [0.1, 0.9, -1.1], 0.015, ALLOY);
};
/** Unmanned aeroplane with a wing of 3.6 m, hung by its middle. */
export const plane: Shape = (k) => {
  spindle(k, [[-1.3, 0.03], [-0.6, 0.07], [0, 0.15], [0.5, 0.16], [0.82, 0.08], [0.88, 0.01]], 0, 0, 0, WHITE);
  for (const s of [-1, 1]) k.add(new THREE.BoxGeometry(1.8, 0.035, 0.36, 4, 1, 1).rotateZ(s * 0.05).translate(s * 0.9, 0.14, 0.1), WHITE).add(new THREE.BoxGeometry(0.42, 0.037, 0.365).rotateZ(s * 0.05).translate(s * 1.5, 0.17, 0.1), RED);
  k.box(1, 0.022, 0.2, 0, 0.04, -1.2, WHITE).box(0.022, 0.36, 0.24, 0, 0.2, -1.2, RED).box(0.62, 0.012, 0.05, 0, 0, 0.9, CARBON);
  rod(k, [0, 0.15, 0.1], [0, 6, 0.1], 0.004, CARBON); rod(k, [-0.7, 0.18, 0.1], [0, 1.6, 0.1], 0.004, CARBON); rod(k, [0.7, 0.18, 0.1], [0, 1.6, 0.1], 0.004, CARBON);
};
export const drone: Shape = (k) => {
  k.box(0.17, 0.07, 0.24, 0, 0.12, 0, CARBON).box(0.1, 0.05, 0.12, 0, 0.18, 0, TEAL).post(0.035, 0.035, 0.05, 0, 0.04, 0.08, ALLOY, 10);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { rod(k, [0, 0.13, 0], [x * 0.3, 0.13, z * 0.3], 0.013, CARBON); k.post(0.03, 0.03, 0.06, x * 0.3, 0.12, z * 0.3, ALLOY, 8).post(0.165, 0.165, 0.004, x * 0.3, 0.19, z * 0.3, 0x5a5f66, 18); rod(k, [x * 0.08, 0.1, z * 0.09], [x * 0.13, 0, z * 0.13], 0.007, CARBON); }
};
/** Racing canoe cast in thin concrete, 6 m, with its ribs showing. */
export const canoe: Shape = (k) => {
  const hull = new THREE.CylinderGeometry(0.36, 0.36, 6, 14, 20, true, 0, Math.PI), at = hull.getAttribute('position');
  for (let i = 0; i < at.count; i++) { const l = at.getY(i) / 3, w = Math.pow(1 - l * l, 0.55); at.setX(i, at.getX(i) * (0.35 + 0.65 * w)); at.setZ(i, at.getZ(i) * w); }
  hull.rotateZ(Math.PI / 2); hull.computeVertexNormals();
  k.add(hull, 0x8f979a);
  k.box(4.6, 0.09, 0.012, 0, -0.2, 0.29, NAVY);
  for (const x of [-1.7, 1.7]) k.box(0.06, 0.05, 0.5, x, 0.02, 0, ALLOY).box(0.06, 0.4, 0.03, x, -0.12, -0.3, ALLOY);
};
/** Six-jointed arm on a plinth. */
export const robotArm: Shape = (k) => {
  k.post(0.2, 0.24, 0.1, 0, 0, 0, CARBON, 18).post(0.14, 0.16, 0.24, 0, 0.1, 0, RED, 18);
  const joints: P[] = [[0, 0.42, 0], [0, 0.95, -0.18], [0, 1.05, 0.42], [0, 0.78, 0.6]];
  joints.forEach(([x, y, z], i) => { k.add(new THREE.CylinderGeometry(0.11 - i * 0.02, 0.11 - i * 0.02, 0.26 - i * 0.04, 14).rotateZ(Math.PI / 2).translate(x, y, z), CARBON); if (i) rod(k, joints[i - 1], joints[i], 0.075 - i * 0.012, i === 3 ? ALLOY : RED); });
  for (const s of [-1, 1]) k.box(0.02, 0.14, 0.04, s * 0.045, 0.66, 0.66, ALLOY);
};
/** Truss bridge of basswood under test, 1.3 m. */
export const bridge: Shape = (k) => {
  for (const z of [-0.12, 0.12]) { for (let i = 0; i < 8; i++) { const x = -0.6 + i * 0.15; rod(k, [x, i % 2 ? 0.28 : 0.05, z], [x + 0.15, i % 2 ? 0.05 : 0.28, z], 0.008, PLY); } k.box(1.24, 0.016, 0.016, 0, 0.05, z, PLY).box(0.95, 0.016, 0.016, 0, 0.28, z, PLY); }
  for (let i = 0; i <= 10; i++) k.box(0.014, 0.012, 0.25, -0.6 + i * 0.12, 0.06, 0, PLY);
  for (const s of [-1, 1]) k.box(0.1, 0.05, 0.34, s * 0.63, 0.02, 0, CARBON);
};
export const turbine: Shape = (k) => {
  k.post(0.07, 0.16, 0.12, 0, 0, 0, CARBON, 16).post(0.035, 0.05, 0.62, 0, 0.12, 0, WHITE, 12).box(0.1, 0.1, 0.28, 0, 0.78, 0, WHITE);
  for (let i = 0; i < 3; i++) k.add(new THREE.BoxGeometry(0.055, 0.42, 0.014).rotateY(0.3).translate(0, 0.23, 0).rotateZ(i / 3 * Math.PI * 2).translate(0, 0.78, 0.16), WHITE);
};

// ---- Machines and furniture of the maker space ----
const PRINTS = [0xc26a3a, 0x3b7f86, 0xd8d4c8, 0x8b3a32, 0x5c7a45, 0x40557a];
/** Printers two high on a steel rack, one bay of 1.2 m with two machines to a shelf. */
export const printers: Shape = (k) => {
  for (const y of [0.32, 1.02, 1.72]) k.box(1.2, 0.03, 0.6, 0, y, 0, ALLOY);
  for (const x of [-0.58, 0.58]) for (const z of [-0.28, 0.28]) k.box(0.035, 2.1, 0.035, x, 1.05, z, CARBON);
  [0.335, 1.035].forEach((y, r) => { for (const [c, x] of [-0.3, 0.3].entries()) {
    k.box(0.46, 0.05, 0.42, x, y + 0.03, 0, CARBON).box(0.46, 0.04, 0.42, x, y + 0.5, 0, CARBON).box(0.46, 0.5, 0.02, x, y + 0.27, -0.2, 0x34383e).box(0.34, 0.012, 0.3, x, y + 0.11, 0, 0x6b5a3a).box(0.4, 0.02, 0.02, x, y + 0.33, 0, ALLOY).box(0.07, 0.09, 0.07, x + 0.05 - c * 0.1, y + 0.3, 0.02, RED);
    for (const s of [-1, 1]) k.box(0.03, 0.5, 0.03, x + s * 0.21, y + 0.27, 0.19, CARBON);
    k.post(0.035 + r * 0.02, 0.06, 0.1 + c * 0.06, x + 0.02, y + 0.116, 0.02, PRINTS[r * 2 + c], 9);
  } });
  for (let i = 0; i < 5; i++) k.add(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 16).rotateZ(Math.PI / 2).translate(-0.45 + i * 0.22, 1.84, 0), PRINTS[i]);
};
export const laser: Shape = (k) => { k.box(1.5, 0.72, 0.9, 0, 0.36, 0, 0x4a4f56).box(1.5, 0.2, 0.9, 0, 0.82, 0, WHITE).box(1.1, 0.03, 0.6, -0.12, 0.935, 0.05, 0x394b55, 0.04).box(0.24, 0.1, 0.18, 0.58, 0.96, 0.24, CARBON, 0.4).post(0.06, 0.06, 0.05, 0.6, 0.9, 0.42, RED, 10); k.tube([[0.4, 0.8, -0.45], [0.4, 1.6, -0.55], [0.4, 3, -0.55]], 0.09, ALLOY, 8, 10); };
export const router: Shape = (k) => {
  k.box(2.4, 0.75, 1.4, 0, 0.375, 0, 0x4a4f56).box(2.3, 0.04, 1.3, 0, 0.77, 0, PLY).box(1.3, 0.03, 0.8, -0.2, 0.805, 0.05, 0xcdb48c).box(0.14, 0.5, 1.46, 0.45, 1.05, 0, NAVY).box(0.24, 0.36, 0.2, 0.58, 1.08, 0.1, CARBON).post(0.01, 0.02, 0.1, 0.62, 0.82, 0.1, ALLOY, 8);
  for (const x of [-1.18, 1.18]) for (const z of [-0.68, 0.68]) k.box(0.04, 1.2, 0.04, x, 1.35, z, ALLOY);
  k.box(2.4, 0.04, 1.4, 0, 1.96, 0, ALLOY);
};
/** Tools on a pegboard over a workbench, 2.4 m wide. */
export const toolWall: Shape = (k) => {
  k.box(2.4, 0.05, 0.7, 0, 0.9, 0.05, PLY).box(2.4, 1.1, 0.02, 0, 1.65, -0.27, 0xcfcabc).box(2.3, 0.04, 0.55, 0, 0.3, 0.05, ALLOY);
  for (const x of [-1.15, 1.15]) k.box(0.06, 0.88, 0.62, x, 0.44, 0.05, CARBON);
  for (let i = 0; i < 9; i++) { const x = -1.05 + i * 0.26, c = [RED, NAVY, CARBON][i % 3], l = 0.2 + (i * 7 % 5) * 0.03; k.box(0.03, l, 0.02, x, 1.95 - l / 2, -0.245, ALLOY).box(0.05, 0.12, 0.03, x, 1.95 - l - 0.05, -0.24, c); if (i % 2) k.box(0.14, 0.05, 0.03, x, 1.42, -0.24, ALLOY).box(0.03, 0.22, 0.03, x, 1.3, -0.24, c); }
  k.box(0.2, 0.16, 0.26, -0.85, 1.0, 0.12, 0x3f5f87).box(0.05, 0.06, 0.34, -0.85, 1.11, 0.12, ALLOY).box(0.4, 0.2, 0.22, 0.1, 1.025, -0.08, RED).box(0.5, 0.16, 0.3, 0.7, 0.41, 0.05, NAVY).box(0.4, 0.22, 0.3, -0.4, 0.44, 0.05, 0x6d6a60).post(0.09, 0.09, 0.03, 0.75, 0.93, 0.15, CARBON, 14);
};
/** What lies on an electronics bench: supply, scope, iron and board. The user sits on the -z side. */
export const electronics: Shape = (k) => {
  k.box(0.34, 0.16, 0.24, -0.3, 0.08, 0.14, 0xc9cac6).box(0.17, 0.11, 0.006, -0.345, 0.09, 0.018, 0x2f5f56).box(0.2, 0.1, 0.22, 0.06, 0.05, 0.16, CARBON).box(0.09, 0.03, 0.005, 0.03, 0.065, 0.048, 0xd08a3a).box(0.12, 0.08, 0.14, 0.4, 0.04, 0.12, NAVY).box(0.2, 0.006, 0.14, 0.02, 0.004, -0.12, 0x2f6b48).box(0.04, 0.012, 0.03, 0.0, 0.012, -0.1, CARBON).box(0.03, 0.012, 0.03, 0.06, 0.012, -0.14, CARBON);
  k.tube([[0.4, 0.08, 0.05], [0.45, 0.2, 0], [0.38, 0.02, -0.12], [0.2, 0.03, -0.12]], 0.007, CARBON, 10, 4).tube([[-0.45, 0, 0.26], [-0.48, 0.42, 0.24], [-0.2, 0.56, 0.05]], 0.012, ALLOY, 10, 5).box(0.22, 0.03, 0.07, -0.12, 0.55, 0.03, WHITE);
};
/** Sheets of plywood and acrylic on edge, with lengths of tube and extrusion beside them. */
export const stock: Shape = (k) => {
  k.box(1.6, 0.1, 0.7, 0, 0.05, 0, CARBON); for (const x of [-0.78, -0.25, 0.3, 0.78]) k.box(0.04, 1.3, 0.7, x, 0.7, 0, CARBON);
  for (let i = 0; i < 9; i++) k.box(0.022, 1.15 + (i % 3) * 0.1, 0.62, -0.7 + i * 0.045, 0.7, 0, [PLY, 0xcdb48c, 0xa8c4cc, PLY, RED][i % 5]);
  for (let i = 0; i < 12; i++) k.post(0.02, 0.02, 1.7 + (i * 5 % 4) * 0.22, 0.38 + (i % 4) * 0.09, 0.1, -0.2 + Math.floor(i / 4) * 0.2, [ALLOY, CARBON, WHITE][i % 3], 7);
};
export const lockers: Shape = (k) => { k.box(2.4, 1.9, 0.5, 0, 1, 0, NAVY).box(2.4, 0.05, 0.46, 0, 0.025, 0, CARBON); for (let i = 0; i < 8; i++) for (let r = 0; r < 3; r++) { k.box(0.28, 0.6, 0.012, -1.05 + i * 0.3, 0.38 + r * 0.62, 0.252, (i * 3 + r) % 7 ? 0x2b456a : RED).box(0.015, 0.08, 0.02, -0.95 + i * 0.3, 0.38 + r * 0.62, 0.262, ALLOY); } };
/** Toolbox on castors. */
export const cart: Shape = (k) => { k.box(0.7, 0.7, 0.45, 0, 0.5, 0, RED).box(0.74, 0.03, 0.49, 0, 0.87, 0, CARBON); for (let i = 0; i < 4; i++) k.box(0.62, 0.012, 0.02, 0, 0.32 + i * 0.16, 0.235, ALLOY); for (const x of [-0.3, 0.3]) for (const z of [-0.18, 0.18]) k.post(0.045, 0.045, 0.09, x, 0, z, RUBBER, 8); k.box(0.16, 0.05, 0.1, -0.15, 0.91, 0, NAVY).box(0.28, 0.02, 0.03, 0.12, 0.895, 0.05, ALLOY); };
/** Glazed case on a plinth for one of the smaller pieces, 1.6 m wide. */
export const plinth: Shape = (k) => { k.box(1.6, 0.72, 0.66, 0, 0.42, 0, WHITE).box(1.5, 0.06, 0.56, 0, 0.03, 0, CARBON).box(1.64, 0.03, 0.7, 0, 0.795, 0, CARBON).box(1.64, 0.03, 0.7, 0, 1.96, 0, CARBON); for (const x of [-0.805, 0.805]) for (const z of [-0.335, 0.335]) k.box(0.02, 1.15, 0.02, x, 1.38, z, CARBON); };
/** Upholstered bench booth, two facing seats and a table, 2 m long. */
export const booth: Shape = (k) => { for (const s of [-1, 1]) { k.box(0.5, 0.16, 1.15, s * 0.72, 0.37, 0, RED).box(0.46, 0.29, 1.1, s * 0.74, 0.145, 0, CARBON).box(0.12, 1.3, 1.15, s * 1.03, 0.65, 0, 0x7c3a33); } k.box(0.72, 0.035, 1.05, 0, 0.735, 0, PLY).box(0.08, 0.72, 0.08, 0, 0.36, 0.1, CARBON).box(0.4, 0.02, 0.5, 0, 0.01, 0.1, CARBON); };
/** Offcuts, a caliper, tape and small parts left on a table. */
export const scraps: Shape = (k) => { k.box(0.3, 0.012, 0.2, 0.3, 0.006, 0.2, PLY).box(0.14, 0.012, 0.26, 0.05, 0.008, -0.25, 0xa8c4cc).box(0.02, 0.012, 0.2, 0.55, 0.006, -0.1, ALLOY).box(0.06, 0.012, 0.02, 0.55, 0.012, -0.02, CARBON).post(0.05, 0.05, 0.03, -0.35, 0, 0.3, RED, 14).box(0.24, 0.1, 0.16, -0.6, 0.05, -0.3, NAVY).box(0.07, 0.05, 0.07, -0.15, 0.025, 0.25, TEAL).box(0.04, 0.07, 0.04, -0.05, 0.035, 0.32, PRINTS[0]); };
export const bag: Shape = (k) => { k.add(new THREE.SphereGeometry(0.5, 12, 9).scale(0.34, 0.46, 0.22).translate(0, 0.22, 0), NAVY).add(new THREE.SphereGeometry(0.5, 10, 8).scale(0.26, 0.24, 0.12).translate(0, 0.15, 0.11), 0x2d4767); k.tube([[-0.05, 0.42, -0.02], [0, 0.5, -0.02], [0.05, 0.42, -0.02]], 0.01, CARBON, 6, 4); };
