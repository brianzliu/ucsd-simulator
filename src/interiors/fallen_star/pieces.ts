/** The furniture of the cottage, a little under full size like the house. Shapes stand on y = 0 and face +z. */
import * as THREE from 'three';
import type { PartKit } from '../../world/propKit';

const OAK = 0x86654a, DARK = 0x4d3322, BRASS = 0xa98848, CREAM = 0xe6dcc6, BRICK = 0x8f4c3b, SOOT = 0x1c1917, WHITE = 0xe9e5da, SAGE = 0x7f8c74, ROSE = 0xa8655a, BLUE = 0x4d6980;
const SPINES = [0x7a3a32, 0x3b526b, 0x4f6347, 0x8b7040, 0x5a4660, 0xb9ab8c, 0x34363b, 0x94583f, 0xcdc2ab];
type Shape = (k: PartKit) => void;
const ball = (k: PartKit, r: number, x: number, y: number, z: number, c: number, squash: readonly [number, number, number] = [1, 1, 1]): void => { k.add(new THREE.SphereGeometry(r, 12, 9).scale(...squash).translate(x, y, z), c); };
const legs = (k: PartKit, w: number, d: number, h: number, c: number, r = 0.022): void => { for (const x of [-1, 1]) for (const z of [-1, 1]) k.post(r, r * 0.7, h, x * w, 0, z * d, c, 8); };

/** Wing chair with rolled arms, a seat cushion and a folded throw. */
export const wingChair = (cloth: number, throwOver: number): Shape => (k) => {
  legs(k, 0.3, 0.28, 0.16, DARK); k.box(0.7, 0.18, 0.68, 0, 0.24, 0, cloth).box(0.5, 0.13, 0.54, 0, 0.375, 0.05, cloth).box(0.6, 0.78, 0.14, 0, 0.72, -0.3, cloth, -0.14);
  for (const s of [-1, 1]) { k.box(0.1, 0.3, 0.6, s * 0.31, 0.46, 0.02, cloth).box(0.07, 0.44, 0.26, s * 0.31, 0.84, -0.2, cloth, -0.14); k.add(new THREE.CylinderGeometry(0.07, 0.07, 0.6, 12).rotateX(Math.PI / 2).translate(s * 0.32, 0.61, 0.03), cloth); }
  k.box(0.36, 0.05, 0.1, 0, 1.09, -0.36, throwOver, -0.14).box(0.36, 0.42, 0.03, 0, 0.9, -0.235, throwOver, -0.14);
  k.add(new THREE.BoxGeometry(0.34, 0.3, 0.1).rotateX(-0.3).rotateZ(0.12).translate(0.04, 0.58, -0.16), CREAM);
};
export const sofa: Shape = (k) => {
  legs(k, 0.78, 0.28, 0.14, DARK); k.box(1.76, 0.2, 0.74, 0, 0.23, 0, SAGE).box(1.6, 0.5, 0.18, 0, 0.62, -0.28, SAGE, -0.12);
  for (const x of [-0.4, 0.4]) k.box(0.76, 0.13, 0.56, x, 0.38, 0.06, SAGE);
  for (const s of [-1, 1]) { k.box(0.13, 0.3, 0.72, s * 0.83, 0.44, 0, SAGE); k.add(new THREE.CylinderGeometry(0.085, 0.085, 0.72, 12).rotateX(Math.PI / 2).translate(s * 0.84, 0.6, 0), SAGE); }
  for (const [x, c, a] of [[-0.6, ROSE, 0.3], [-0.34, CREAM, -0.2], [0.62, BLUE, -0.3]]) k.add(new THREE.BoxGeometry(0.34, 0.33, 0.1).rotateZ(a).rotateX(-0.25).translate(x, 0.6, -0.13), c);
  // Crocheted blanket over the back, in bands.
  for (let i = 0; i < 5; i++) k.box(0.11, 0.44, 0.03, 0.12 + i * 0.11, 0.7, -0.17, [ROSE, CREAM, BLUE, CREAM, 0xb58a48][i], -0.12).box(0.11, 0.03, 0.22, 0.12 + i * 0.11, 0.895, -0.31, [ROSE, CREAM, BLUE, CREAM, 0xb58a48][i]);
};
/** Coffee table with keys, a remote, a telephone, a mug and a puzzle under way. */
export const coffeeTable: Shape = (k) => {
  legs(k, 0.42, 0.22, 0.38, OAK); k.box(1, 0.035, 0.56, 0, 0.4, 0, OAK).box(0.9, 0.02, 0.48, 0, 0.14, 0, OAK).box(0.3, 0.05, 0.22, -0.2, 0.175, 0, BLUE).box(0.26, 0.04, 0.2, 0.18, 0.17, 0.02, ROSE);
  k.box(0.05, 0.02, 0.16, -0.36, 0.428, 0.08, 0x24262a).box(0.06, 0.012, 0.12, -0.22, 0.424, 0.16, 0x33363b).post(0.04, 0.035, 0.085, 0.38, 0.418, 0.14, WHITE, 12);
  k.add(new THREE.TorusGeometry(0.02, 0.003, 4, 12).rotateX(Math.PI / 2).translate(-0.08, 0.42, 0.18), BRASS).box(0.012, 0.004, 0.05, -0.05, 0.42, 0.2, BRASS).box(0.012, 0.004, 0.05, -0.1, 0.42, 0.21, BRASS);
  for (let i = 0; i < 26; i++) k.box(0.028, 0.006, 0.028, 0.02 + (i * 7 % 9) * 0.032, 0.421, -0.17 + (i * 5 % 8) * 0.032, [SAGE, BLUE, CREAM, ROSE][i % 4]);
};
/** Brick chimney breast with a fire laid but never lit, a mantel and what stands on it. Faces +z, 1.5 m wide. */
export const hearth: Shape = (k) => {
  for (const s of [-1, 1]) k.box(0.36, 1.02, 0.42, s * 0.57, 0.51, 0, BRICK);
  k.box(1.5, 0.28, 0.42, 0, 1.12, 0, BRICK).box(0.8, 1, 0.03, 0, 0.5, -0.01, 0x3a322d).box(1.6, 0.06, 0.42, 0, 0.03, 0.32, 0x9a5a48).box(0.78, 0.02, 0.4, 0, 0.07, 0, SOOT);
  // Brick joints.
  for (let r = 0; r < 14; r++) k.box(r < 10 ? 0.362 : 1.502, 0.008, 0.006, r < 10 ? -0.57 : 0, 0.1 + r * 0.088, 0.2085, 0xb9a99a).box(r < 10 ? 0.362 : 1.502, 0.008, 0.006, r < 10 ? 0.57 : 0, 0.1 + r * 0.088, 0.2085, 0xb9a99a);
  for (let r = 0; r < 13; r++) for (const s of [-1, 1]) for (const o of [0, 0.18]) k.box(0.007, 0.08, 0.006, s * (0.43 + o + (r % 2) * 0.09), 0.144 + r * 0.088, 0.2085, 0xb9a99a);
  k.box(1.7, 0.07, 0.56, 0, 1.3, 0.04, WHITE).box(1.58, 0.09, 0.48, 0, 1.22, 0.02, WHITE);
  for (const [x, a] of [[-0.12, 0.5], [0.1, -0.4], [0, 0.1]]) k.add(new THREE.CylinderGeometry(0.045, 0.05, 0.42, 9).rotateZ(Math.PI / 2 + a * 0.3).rotateY(a).translate(x, 0.16 + Math.abs(a) * 0.05, 0.09), 0x6b4c33);
  for (const x of [-0.22, 0.22]) k.box(0.02, 0.2, 0.02, x, 0.18, 0.12, SOOT).box(0.02, 0.02, 0.26, x, 0.1, 0, SOOT);
  // Tools on the hearth, a mantel clock, candlesticks and a jar of shells.
  for (let i = 0; i < 3; i++) { k.post(0.006, 0.006, 0.55, 0.62 + i * 0.05, 0.08, 0.36, BRASS, 6); ball(k, 0.016, 0.62 + i * 0.05, 0.64, 0.36, BRASS); }
  k.box(0.3, 0.2, 0.12, 0, 1.44, 0.03, OAK).add(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 20, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, 1.54, 0.03), OAK).add(new THREE.CylinderGeometry(0.075, 0.075, 0.01, 20).rotateX(Math.PI / 2).translate(0, 1.52, 0.095), CREAM).box(0.006, 0.055, 0.004, 0, 1.545, 0.102, SOOT).box(0.04, 0.006, 0.004, 0.02, 1.52, 0.102, SOOT);
  for (const s of [-1, 1]) k.post(0.045, 0.055, 0.02, s * 0.74, 1.335, 0.06, BRASS, 12).post(0.012, 0.018, 0.18, s * 0.74, 1.355, 0.06, BRASS, 8).post(0.012, 0.012, 0.16, s * 0.74, 1.53, 0.06, CREAM, 8);
  k.post(0.05, 0.04, 0.12, 0.5, 1.335, 0.1, 0xa9b7b2, 12); for (let i = 0; i < 4; i++) ball(k, 0.018, 0.48 + (i % 2) * 0.04, 1.37 + i * 0.022, 0.1, [CREAM, ROSE][i % 2]);
};
/** Boxy television of the nineties on a cabinet with a radio and a row of small toys. The screen is hung in front. */
export const television: Shape = (k) => {
  k.box(1.1, 0.5, 0.44, 0, 0.31, 0, OAK).box(1.16, 0.03, 0.48, 0, 0.575, 0, OAK).box(0.5, 0.4, 0.01, -0.27, 0.31, 0.223, DARK).box(0.5, 0.4, 0.01, 0.27, 0.31, 0.223, DARK); legs(k, 0.48, 0.17, 0.08, DARK);
  for (const x of [-0.06, 0.06]) ball(k, 0.012, x, 0.33, 0.235, BRASS);
  k.box(0.6, 0.46, 0.2, -0.16, 0.83, 0.06, 0x2a2826).box(0.46, 0.36, 0.24, -0.16, 0.82, -0.1, 0x2a2826).box(0.05, 0.3, 0.01, 0.1, 0.84, 0.163, 0x3d3a36);
  for (const s of [-1, 1]) k.tube([[-0.16, 1.06, 0], [-0.16 + s * 0.2, 1.42, -0.05]], 0.004, 0xa9a9a5, 1, 4, true);
  k.box(0.28, 0.17, 0.12, 0.38, 0.675, 0.03, 0x8c5b3c).box(0.12, 0.11, 0.006, 0.31, 0.68, 0.093, CREAM).post(0.02, 0.02, 0.012, 0.46, 0.7, 0.09, BRASS, 10);
  for (let i = 0; i < 4; i++) { ball(k, 0.022, 0.29 + i * 0.06, 0.785, 0.03, [ROSE, BLUE, 0xb58a48, SAGE][i]); ball(k, 0.014, 0.29 + i * 0.06, 0.815, 0.03, CREAM); }
};
/** Case crammed with books, boxes and toys. */
export const bookshelf = (w: number, h: number, seed: number): Shape => (k) => {
  const rows = Math.floor((h - 0.2) / 0.3);
  for (const s of [-1, 1]) k.box(0.03, h, 0.28, s * (w / 2 - 0.015), h / 2, 0, WHITE);
  k.box(w, h, 0.015, 0, h / 2, -0.13, WHITE).box(w + 0.05, 0.04, 0.32, 0, h, 0, WHITE);
  for (let r = 0; r <= rows; r++) {
    const y = 0.09 + r * 0.3; k.box(w, 0.022, 0.27, 0, y, 0, WHITE); if (r === rows) break;
    let x = -w / 2 + 0.04, i = r * 5 + seed;
    while (x < w / 2 - 0.09) {
      const run = 0.03 + (i * 7 % 5) * 0.012, tall = 0.17 + (i * 11 % 6) * 0.014;
      if (i % 9 === 4) { ball(k, 0.05, x + 0.06, y + 0.06, 0.02, [ROSE, BLUE, SAGE][i % 3]); ball(k, 0.032, x + 0.06, y + 0.13, 0.03, CREAM); x += 0.13; } else { k.box(run - 0.003, tall, 0.17, x + run / 2, y + 0.011 + tall / 2, -0.02 + (i % 3) * 0.008, SPINES[i % 9]); x += run; }
      i++;
    }
  }
};
/** Writing desk with pigeonholes, a lamp, a notepad and pencils. The sitter is on the +z side. */
export const desk: Shape = (k) => {
  legs(k, 0.44, 0.2, 0.68, DARK); k.box(1, 0.12, 0.5, 0, 0.62, 0, OAK).box(1.04, 0.025, 0.54, 0, 0.695, 0, OAK).box(0.9, 0.06, 0.01, 0, 0.62, 0.252, DARK); ball(k, 0.013, 0, 0.62, 0.262, BRASS);
  k.box(1, 0.2, 0.02, 0, 0.81, -0.24, OAK).box(1, 0.018, 0.17, 0, 0.91, -0.17, OAK); for (let i = 0; i < 6; i++) k.box(0.015, 0.2, 0.16, -0.49 + i * 0.196, 0.81, -0.17, OAK); for (let i = 0; i < 5; i++) k.box(0.13, 0.05 + (i % 3) * 0.03, 0.1, -0.39 + i * 0.196, 0.74 + (i % 3) * 0.015, -0.17, [CREAM, BLUE, CREAM, ROSE, 0xb58a48][i]);
  k.box(0.17, 0.014, 0.23, -0.05, 0.715, 0.09, 0xf0ecdf).box(0.006, 0.006, 0.14, 0.09, 0.716, 0.1, 0xb58a48).post(0.03, 0.03, 0.09, 0.36, 0.708, 0.02, ROSE, 10); for (let i = 0; i < 4; i++) k.post(0.004, 0.004, 0.15, 0.35 + (i % 2) * 0.02, 0.72, 0.01 + i * 0.008, [0xb58a48, BLUE, SAGE, ROSE][i], 5);
};
/** Ladder-back chair with a rush seat. */
export const sideChair: Shape = (k) => { legs(k, 0.17, 0.16, 0.42, DARK, 0.016); k.box(0.4, 0.035, 0.38, 0, 0.43, 0, 0xb59d6c); for (const s of [-1, 1]) k.tube([[s * 0.18, 0.42, -0.17], [s * 0.18, 0.95, -0.23]], 0.015, DARK, 1, 6, true); for (const y of [0.58, 0.72, 0.86]) k.box(0.34, 0.05, 0.015, 0, y, -0.17 - (y - 0.42) * 0.11, DARK); };
/** Longcase clock, 1.95 m. */
export const tallClock: Shape = (k) => {
  k.box(0.42, 0.42, 0.26, 0, 0.21, 0, DARK).box(0.3, 0.86, 0.2, 0, 0.85, 0, DARK).box(0.4, 0.44, 0.25, 0, 1.5, 0, DARK).box(0.46, 0.05, 0.3, 0, 1.74, 0, DARK).box(0.44, 0.04, 0.28, 0, 0.44, 0, DARK).box(0.2, 0.66, 0.006, 0, 0.86, 0.102, SOOT).post(0.004, 0.004, 0.5, 0, 0.62, 0.108, BRASS, 5);
  k.add(new THREE.CylinderGeometry(0.055, 0.055, 0.012, 18).rotateX(Math.PI / 2).translate(0, 0.64, 0.112), BRASS).add(new THREE.CylinderGeometry(0.15, 0.15, 0.01, 24).rotateX(Math.PI / 2).translate(0, 1.5, 0.128), CREAM).box(0.01, 0.1, 0.004, 0, 1.55, 0.135, SOOT).box(0.07, 0.01, 0.004, 0.035, 1.5, 0.135, SOOT);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; k.box(0.008, 0.018, 0.004, Math.sin(a) * 0.125, 1.5 + Math.cos(a) * 0.125, 0.134, SOOT); } for (const x of [-0.2, 0, 0.2]) ball(k, 0.025, x, 1.79, 0.05, BRASS);
};
/** Small round table with a lace cloth. */
export const sideTable: Shape = (k) => { k.post(0.25, 0.25, 0.02, 0, 0.54, 0, OAK, 24).post(0.02, 0.03, 0.5, 0, 0.05, 0, OAK, 10); for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; k.tube([[0, 0.14, 0], [Math.sin(a) * 0.13, 0.09, Math.cos(a) * 0.13], [Math.sin(a) * 0.2, 0.012, Math.cos(a) * 0.2]], 0.014, OAK, 6, 5); } k.post(0.19, 0.2, 0.006, 0, 0.56, 0, WHITE, 18); };
/** Foot and stem of a table lamp. Its shade is a light and is set separately. */
export const lampFoot: Shape = (k) => { k.add(new THREE.LatheGeometry([[0, 0], [0.07, 0], [0.075, 0.02], [0.03, 0.05], [0.07, 0.12], [0.075, 0.18], [0.03, 0.26], [0.012, 0.28], [0.012, 0.36]].map(([r, y]) => new THREE.Vector2(r, y)), 16), BLUE); };
export const floorLamp: Shape = (k) => { k.post(0.13, 0.14, 0.03, 0, 0, 0, BRASS, 18).post(0.011, 0.014, 1.3, 0, 0.03, 0, BRASS, 8); ball(k, 0.025, 0, 0.5, 0, BRASS); };
/** Chandelier of six arms on its chain, hanging from y = 0. The bulbs are set separately. */
export const CHAIN = 1.25, ARMS = 6, REACH = 0.36;
export const chandelier: Shape = (k) => {
  k.post(0.07, 0.05, 0.04, 0, -0.04, 0, BRASS, 16); for (let i = 0; i < 18; i++) k.add(new THREE.TorusGeometry(0.016, 0.0045, 5, 10).scale(1, 1.6, 1).rotateY(i % 2 ? Math.PI / 2 : 0).translate(0, -0.07 - i * 0.046, 0), BRASS);
  k.add(new THREE.LatheGeometry([[0, -0.36], [0.02, -0.35], [0.045, -0.3], [0.02, -0.25], [0.06, -0.17], [0.03, -0.08], [0.015, 0], [0.03, 0.05], [0.01, 0.1]].map(([r, y]) => new THREE.Vector2(r, y)), 16).translate(0, -CHAIN + 0.3, 0), BRASS);
  for (let i = 0; i < ARMS; i++) { const a = i / ARMS * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), at = (r: number, y: number): [number, number, number] => [s * r, -CHAIN + y, c * r]; k.tube([at(0.03, 0.12), at(0.16, 0), at(0.3, 0.02), at(REACH, 0.12)], 0.008, BRASS, 10, 5).post(0.036, 0.02, 0.02, s * REACH, -CHAIN + 0.12, c * REACH, BRASS, 12).post(0.011, 0.011, 0.075, s * REACH, -CHAIN + 0.14, c * REACH, CREAM, 8); ball(k, 0.014, s * 0.24, -CHAIN - 0.05, c * 0.24, 0xc9d6da, [1, 1.7, 1]); k.tube([at(0.24, -0.02), at(0.24, 0.01)], 0.002, BRASS, 1, 3, true); }
  ball(k, 0.026, 0, -CHAIN - 0.1, 0, 0xc9d6da, [1, 1.5, 1]);
};
/** Hooks by the door with coats, a hat and a scarf, on a board 0.9 m wide. */
export const coats: Shape = (k) => {
  k.box(0.9, 0.1, 0.02, 0, 0, 0, WHITE); for (let i = 0; i < 5; i++) k.tube([[-0.36 + i * 0.18, 0.01, 0.01], [-0.36 + i * 0.18, -0.02, 0.06], [-0.36 + i * 0.18, 0.03, 0.08]], 0.006, BRASS, 6, 4);
  k.box(0.3, 0.78, 0.09, -0.34, -0.42, 0.07, BLUE).box(0.08, 0.6, 0.08, -0.52, -0.36, 0.07, BLUE).box(0.26, 0.62, 0.08, 0, -0.34, 0.07, ROSE).box(0.09, 0.8, 0.03, 0.2, -0.38, 0.08, 0xb58a48).add(new THREE.CylinderGeometry(0.08, 0.09, 0.09, 14).rotateX(1.2).translate(0.37, 0, 0.12), 0xb59d6c).add(new THREE.CylinderGeometry(0.17, 0.17, 0.008, 18).rotateX(1.2).translate(0.37, -0.02, 0.085), 0xb59d6c);
};
export const boots: Shape = (k) => { for (const [x, c, s] of [[-0.24, 0x4d6980, 1], [-0.12, 0x4d6980, 1], [0.06, 0xa8655a, 0.75], [0.15, 0xa8655a, 0.75]]) k.box(0.08 * s, 0.07 * s, 0.22 * s, x, 0.035 * s, 0.04, c).post(0.045 * s, 0.045 * s, 0.24 * s, x, 0.05 * s, -0.03, c, 10); k.post(0.09, 0.075, 0.5, 0.36, 0, 0, 0x6b5a44, 14).tube([[0.36, 0.1, 0], [0.33, 0.82, 0.02], [0.37, 0.88, 0.02], [0.4, 0.84, 0.02]], 0.01, DARK, 8, 5); };
/** Basket of wool with needles. */
export const knitting: Shape = (k) => { k.post(0.17, 0.13, 0.17, 0, 0, 0, 0xa5814f, 16); for (const [x, z, c] of [[-0.06, 0, ROSE], [0.07, 0.03, BLUE], [0, -0.07, CREAM]]) ball(k, 0.075, x, 0.2, z, c); k.tube([[-0.05, 0.2, 0], [0.12, 0.44, 0.05]], 0.004, BRASS, 1, 4, true).tube([[0.04, 0.2, 0], [-0.1, 0.45, 0.03]], 0.004, BRASS, 1, 4, true); };
/** Flowerpot with a geranium. */
export const geranium: Shape = (k) => { k.post(0.065, 0.045, 0.1, 0, 0, 0, 0xa5603f, 14); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.03 + (i % 3) * 0.028; ball(k, 0.036, Math.sin(a) * r, 0.13 + (i % 4) * 0.02, Math.cos(a) * r, 0x54754a, [1, 0.5, 1]); if (i % 3 === 0) ball(k, 0.026, Math.sin(a) * r, 0.23, Math.cos(a) * r, 0xb5524a); } };
