/** Walls with windows, wooden ceilings and pierced blocks, for the two dining halls. */
import * as THREE from 'three';
import type { Room } from '../room';
import type { Wall } from './site';

/**
 * Builds a wall behind the glass it was drawn with, leaving the windows open. `pane` shows the campus and `frame` goes round it.
 * `faces` gives other materials to bands of the wall: below the first height, below the second, and so on.
 * With `shadow` the wall stops the sun, which then falls in through the windows only.
 */
export function pierced(room: Room, faces: readonly (readonly [below: number, material: THREE.Material])[], { a, b, holes }: Wall, y0: number, y1: number, pane: (t: number) => THREE.Material, frame: THREE.Material, thick = 0.26, shadow = false): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, yaw = Math.atan2(-dz, dx);
  const slab = (material: THREE.Material, t0: number, t1: number, low: number, high: number, deep: number, depth: number): void => {
    if (t1 - t0 < 0.004 || high - low < 0.004) return;
    const t = (t0 + t1) / 2;
    room.block(material, a[0] + dx * t + dz * deep, low, a[1] + dz * t - dx * deep, yaw, t1 - t0, high - low, depth, false, shadow && depth === thick);
  };
  const solid = (t0: number, t1: number, low: number, high: number): void => {
    let from = low;
    for (const [below, material] of faces) { const to = Math.min(high, below); if (to > from) { slab(material, t0, t1, from, to, thick / 2, thick); from = to; } }
  };
  const open = holes.filter((h) => h.y1 > y0 && h.y0 < y1).map((h) => ({ ...h, y0: Math.max(h.y0, y0), y1: Math.min(h.y1, y1) }));
  const cuts = [...new Set([0, l, ...open.flatMap(({ from, to }) => [Math.max(0, from), Math.min(l, to)])])].sort((p, q) => p - q);
  for (let i = 1; i < cuts.length; i++) {
    const middle = (cuts[i] + cuts[i - 1]) / 2;
    let from = y0;
    for (const hole of open.filter((h) => h.from < middle && h.to > middle).sort((p, q) => p.y0 - q.y0)) { solid(cuts[i - 1], cuts[i], from, hole.y0); from = Math.max(from, hole.y1); }
    solid(cuts[i - 1], cuts[i], from, y1);
  }
  // The frame lies right behind the real one, or the glass would show both from the street.
  for (const { from, to, y0: low, y1: high, bars = [], rail } of open) {
    slab(pane((from + to) / 2), from, to, low, high, 0.05, 0.006);
    const bar = 0.05, piece = (t0: number, t1: number, bottom: number, top: number): void => slab(frame, t0, t1, bottom, top, 0.03, 0.06);
    for (const t of [bar / 2, ...bars, to - from - bar / 2]) piece(from + t - bar / 2, from + t + bar / 2, low, high);
    for (const y of [low, high - bar, ...(rail ? [rail - bar / 2] : [])]) piece(from, to, y, y + bar);
  }
  room.solidAt((a[0] + b[0]) / 2 + dz * thick / 2, y0, (a[1] + b[1]) / 2 - dx * thick / 2, yaw, l, y1 - y0, thick);
}

/** Boards on edge, each cut to the curve `height(x, z)` along its lower side. `runs` gives where each one starts and ends. */
export function waveSlats(room: Room, material: THREE.Material, runs: readonly { z: number; x0: number; x1: number }[], height: (x: number, z: number) => number, thick = 0.05, deep = 0.16): void {
  const at: number[] = [], out: number[] = [];
  const quad = (n: readonly number[], ...p: readonly (readonly number[])[]): void => { for (const i of [0, 1, 2, 0, 2, 3]) { at.push(...p[i]); out.push(...n); } };
  for (const { z, x0, x1 } of runs) {
    const n = Math.max(2, Math.ceil((x1 - x0) / 0.7)), f = z + thick / 2, b = z - thick / 2;
    for (let i = 0; i < n; i++) {
      const p = x0 + (x1 - x0) * i / n, q = x0 + (x1 - x0) * (i + 1) / n, h = height(p, z), k = height(q, z), s = (k - h) / (q - p), m = Math.hypot(1, s);
      quad([0, 0, 1], [p, h, f], [q, k, f], [q, k + deep, f], [p, h + deep, f]);
      quad([0, 0, -1], [q, k, b], [p, h, b], [p, h + deep, b], [q, k + deep, b]);
      quad([s / m, -1 / m, 0], [p, h, b], [q, k, b], [q, k, f], [p, h, f]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(out, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(at.length / 3 * 2), 2));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  room.group.add(mesh);
}

/** A clay block, `size` square, with a round opening and a leaf across it. It stands on its lower edge and faces along z. */
export function breezeBlock(size = 0.3, deep = 0.1): THREE.BufferGeometry {
  const half = size / 2, shape = new THREE.Shape([[-half, -half], [half, -half], [half, half], [-half, half]].map(([x, y]) => new THREE.Vector2(x, y)));
  // Two openings between the rim and a pointed leaf in the middle.
  for (const side of [-1, 1]) {
    const hole = new THREE.Path(), r = half * 0.84, n = 5;
    for (let i = 0; i <= n; i++) { const t = -Math.PI / 4 + Math.PI / 2 * i / n; hole[i ? 'lineTo' : 'moveTo'](side * (r * 1.3 * Math.cos(t) - r * 0.42), r * 1.3 * Math.sin(t)); }
    for (let i = n - 1; i > 0; i--) { const t = -1 + 2 * i / n; hole.lineTo(side * r * 0.36 * (1 - t * t) + side * r * 0.1, r * 0.9 * t); }
    hole.closePath();
    shape.holes.push(hole);
  }
  return new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false }).translate(0, half, -deep / 2);
}
/** A wall of blocks from a to b, `rows` high. */
export function blockScreen(room: Room, block: THREE.BufferGeometry, material: THREE.Material, a: readonly [x: number, z: number], b: readonly [x: number, z: number], y: number, rows: number, size = 0.3, solid = true): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / size), yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
  for (let i = 0; i < n; i++) for (let r = 0; r < rows; r++) { const t = (i + 0.5) / n; room.thing(block, material, a[0] + (b[0] - a[0]) * t, y + r * size, a[1] + (b[1] - a[1]) * t, yaw, 1, false); }
  if (solid) room.solidAt((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, yaw, l, rows * size, 0.12);
}
