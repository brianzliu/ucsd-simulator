import * as THREE from 'three';
import type { FacadeEdge } from '../facadeKit';
import type { Parts } from './kit';

/*
 * The condensed bold capitals of the Village signs, as strokes in a unit box (x right, y up). Each stroke is a
 * convex quad, so a sign can be bent to any outline: THE STRAND fills the whole slanting wall of the Bistro.
 */
type Quad = readonly [number, number, number, number, number, number, number, number];
const rect = (x0: number, y0: number, x1: number, y1: number): Quad => [x0, y0, x1, y0, x1, y1, x0, y1];
const S = 0.34, B = 0.16;
const left = rect(0, 0, S, 1), right = rect(1 - S, 0, 1, 1), top = rect(0, 1 - B, 1, 1), foot = rect(0, 0, 1, B), waist = rect(0, 0.42, 1, 0.58);
const C = 0.12;
const topRound: Quad[] = [[C, 1 - B, 1 - C, 1 - B, 1 - C, 1, C, 1]], footRound: Quad[] = [[C, 0, 1 - C, 0, 1 - C, B, C, B]];
/** Half-height upright with one bevelled end, for round letters. */
const upright = (x0: number, x1: number, y0: number, y1: number): Quad[] => {
  const outer = x0 < 0.5 ? x0 : x1, inner = x0 < 0.5 ? x1 : x0, bevel = outer + (inner - outer) * 0.4;
  const slab = (ya: number, yb: number, xa: number, xb: number): Quad => x0 < 0.5
    ? [xa, ya, inner, ya, inner, yb, xb, yb] : [inner, ya, xa, ya, xb, yb, inner, yb];
  return [slab(y0, y0 + 0.07, bevel, outer), slab(y0 + 0.07, y1 - 0.07, outer, outer), slab(y1 - 0.07, y1, outer, bevel)];
};
const bowl = (y0: number, y1: number) => upright(1 - S, 1, y0, y1);
const O = [...upright(0, S, 0, 1), ...upright(1 - S, 1, 0, 1), ...topRound, ...footRound];

const GLYPHS: Record<string, readonly Quad[]> = {
  A: [[0, 0, S * 0.95, 0, 0.62, 1, 0.3, 1], [1 - S * 0.95, 0, 1, 0, 0.7, 1, 0.38, 1], rect(0.24, 0.2, 0.76, 0.35)],
  B: [left, ...bowl(0, 0.52), ...bowl(0.48, 1), rect(0, 0, 0.85, B), rect(0, 0.42, 0.85, 0.58), rect(0, 1 - B, 0.85, 1)],
  C: [...upright(0, S, 0, 1), ...topRound, ...footRound, ...upright(1 - S, 1, 0.66, 1), ...upright(1 - S, 1, 0, 0.34)],
  D: [left, ...bowl(0, 1), rect(0, 0, 0.85, B), rect(0, 1 - B, 0.85, 1)],
  E: [left, rect(0, 1 - B, 0.95, 1), rect(0, 0.42, 0.85, 0.58), rect(0, 0, 0.95, B)],
  F: [left, rect(0, 1 - B, 0.95, 1), rect(0, 0.42, 0.82, 0.58)],
  G: [...upright(0, S, 0, 1), ...topRound, ...footRound, ...upright(1 - S, 1, 0.66, 1), rect(1 - S, 0.05, 1, 0.5), rect(0.5, 0.38, 1, 0.52)],
  H: [left, right, waist], I: [rect(0.2, 0, 0.8, 1)],
  K: [left, [S * 0.8, 0.45, S * 1.6, 0.45, 1, 1, 0.66, 1], [0.62, 0, 1, 0, S * 1.7, 0.62, S * 0.9, 0.5]],
  L: [left, rect(0, 0, 0.92, B)],
  M: [rect(0, 0, 0.27, 1), rect(0.73, 0, 1, 1), [0.37, 0.2, 0.55, 0.2, 0.3, 1, 0.08, 1], [0.45, 0.2, 0.63, 0.2, 0.92, 1, 0.7, 1]],
  N: [rect(0, 0, 0.3, 1), rect(0.7, 0, 1, 1), [0.64, 0, 0.98, 0, 0.36, 1, 0.02, 1]],
  O, R: [left, ...bowl(0.42, 1), rect(0, 1 - B, 0.85, 1), rect(0, 0.42, 0.85, 0.57), [0.62, 0, 1, 0, 0.86, 0.45, 0.48, 0.45]],
  S: [...topRound, ...footRound, ...upright(0, S, 0.46, 1), ...upright(1 - S, 1, 0, 0.56), [0.08, 0.52, 0.7, 0.36, 0.92, 0.5, 0.3, 0.66], ...upright(1 - S, 1, 0.7, 1), ...upright(0, S, 0, 0.3)],
  T: [rect(0, 1 - B, 1, 1), rect(0.33, 0, 0.67, 1)],
  U: [...upright(0, S, 0, 1.0), ...upright(1 - S, 1, 0, 1), ...footRound],
  V: [[0.34, 0, 0.6, 0, S, 1, 0, 1], [0.4, 0, 0.66, 0, 1, 1, 1 - S, 1]],
  W: [[0.14, 0, 0.36, 0, 0.24, 1, 0, 1], [0.64, 0, 0.86, 0, 1, 1, 0.76, 1], [0.14, 0, 0.36, 0, 0.58, 0.9, 0.4, 0.9], [0.64, 0, 0.86, 0, 0.6, 0.9, 0.42, 0.9]],
  1: [rect(0.36, 0, 0.72, 1), [0.1, 0.72, 0.4, 0.8, 0.4, 1, 0.1, 0.88]],
  2: [...topRound, ...upright(1 - S, 1, 0.5, 1), ...upright(0, S, 0.7, 1), [0, 0.1, 0.4, 0.1, 1, 0.58, 0.64, 0.6], foot],
  3: [...topRound, ...footRound, ...bowl(0.46, 1), ...bowl(0, 0.54), rect(0.35, 0.42, 0.85, 0.58), ...upright(0, S, 0, 0.3), ...upright(0, S, 0.7, 1)],
  4: [rect(0.52, 0, 0.84, 1), rect(0, 0.2, 1, 0.36), [0, 0.34, 0.3, 0.34, 0.8, 1, 0.52, 1]],
  5: [top, rect(0, 0.46, S, 1), rect(0, 0.46, 0.85, 0.62), ...bowl(0, 0.62), ...footRound, ...upright(0, S, 0, 0.26)],
  6: [...O.slice(0, 3), ...topRound, ...footRound, ...bowl(0, 0.6), rect(0.2, 0.46, 0.85, 0.6), ...upright(1 - S, 1, 0.72, 1)],
  7: [top, [0.12, 0, 0.5, 0, 1, 0.86, 0.62, 0.86]],
  8: [...topRound, ...footRound, ...upright(0, S, 0, 0.53), ...upright(0, S, 0.47, 1), ...bowl(0, 0.53), ...bowl(0.47, 1), rect(0.2, 0.43, 0.8, 0.57)],
};
const WIDTH: Record<string, number> = { I: 0.55, M: 1.35, W: 1.4, ' ': 0.45, 1: 0.8 };

/** Maps a point of the sign to the building: metres along, 0..1 up the line, 0..1 through the letter. */
export type Placing = (along: number, up: number, through: number) => THREE.Vector3;

/** One line of raised letters `width` metres wide in all, or by letter width when `cap` is given. */
export function lettering(parts: Pick<Parts, 'addLetters'>, material: THREE.Material, text: string, place: Placing, { width, cap = 1 }: { width?: number; cap?: number }) {
  const wide = (ch: string) => WIDTH[ch] ?? 1, gap = 0.16;
  const units = [...text].reduce((sum, ch) => sum + wide(ch) + gap, -gap), size = width ? width / units : cap * 0.52;
  const positions: number[] = [];
  const tri = (...p: THREE.Vector3[]) => p.forEach(({ x, y, z }) => positions.push(x, y, z));
  let at = 0;
  for (const ch of text) {
    for (const q of GLYPHS[ch] ?? []) {
      const ring = [0, 2, 4, 6].map((i) => [at + q[i] * wide(ch) * size, q[i + 1]] as const);
      const [front, back] = [1, 0].map((d) => ring.map(([a, y]) => place(a, y, d)));
      tri(front[0], front[1], front[2], front[0], front[2], front[3]);
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; tri(back[i], back[j], front[j], back[i], front[j], front[i]); }
    }
    at += (wide(ch) + gap) * size;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  parts.addLetters(material, geometry);
  return units * size;
}

/** A flat line of letters on a wall: left end at u, baseline at y. */
export function wallSign(parts: Parts, material: THREE.Material, e: FacadeEdge, text: string, u: number, y: number, cap: number, out = 0.02, depth = 0.08) {
  return lettering(parts, material, text, (a, t, d) => parts.at(e, u + a, y + t * cap, out + d * depth), { cap });
}

/** The rusted building number, standing off its pier. */
export function numeral(parts: Parts, material: THREE.Material, e: FacadeEdge, digit: number, u: number, y: number, cap = 2, depth = 0.3) {
  lettering(parts, material, String(digit), (a, t, d) => parts.at(e, u - cap * 0.3 + a, y - cap / 2 + t * cap, 0.12 + d * depth), { width: cap * 0.6 });
}
