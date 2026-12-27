import * as THREE from 'three';
import { OCEAN_Y } from '../../terrain';
import type { DistrictMaterials, FacadeEdge, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { groundAsl, offsetRing, type Opening, type Site, type Vec3 } from '../sio/kit';

/** Metres above sea level at world y = 0. Site takes heights above sea level. */
export const UP = -OCEAN_Y;
export type Mat = THREE.Material;

/** Does this wall run through the plan point? */
export const holds = (e: FacadeEdge, x: number, z: number, slack = 0.7) => {
  const u = (x - e.a[0]) * e.dir[0] + (z - e.a[1]) * e.dir[1];
  return u > -0.1 && u < e.length + 0.1 && Math.abs((x - e.a[0]) * e.normal[0] + (z - e.a[1]) * e.normal[1]) < slack;
};
/** Distance along a wall of the point nearest (x, z). */
export const along = (e: FacadeEdge, x: number, z: number) => (x - e.a[0]) * e.dir[0] + (z - e.a[1]) * e.dir[1];
/** World point `u` along a wall and `out` metres in front of it. */
export const point = (e: FacadeEdge, u: number, y: number, out = 0): Vec3 =>
  [e.a[0] + e.dir[0] * u + e.normal[0] * out, y, e.a[1] + e.dir[1] * u + e.normal[1] * out];
export const wallAt = (ring: readonly PlanPoint[], x: number, z: number): FacadeEdge => {
  const gap = (e: FacadeEdge) => {
    const u = Math.min(e.length, Math.max(0, along(e, x, z)));
    return Math.hypot(e.a[0] + e.dir[0] * u - x, e.a[1] + e.dir[1] * u - z);
  };
  return edgesOf(orientRing(ring)).reduce((best, e) => gap(e) < gap(best) ? e : best);
};

/** Openings repeated at `pitch` between two points of a wall. */
export function repeat(from: number, to: number, pitch: number, width: number, y: readonly [number, number], extra: Partial<Opening> = {}): Opening[] {
  const n = Math.max(1, Math.round((to - from) / pitch)), step = (to - from) / n;
  return Array.from({ length: n }, (_, i) => ({ u0: from + (i + 0.5) * step - width / 2, u1: from + (i + 0.5) * step + width / 2, y0: y[0], y1: y[1], ...extra }));
}

export interface Shell {
  wall: Mat; roof: Mat; coping: Mat;
  /** Top of the parapet and how far the roof lies below it. */
  top: number; well?: number;
  glass: Mat; depth?: number; foot?: number;
}
/** Walls with real openings, a sunk roof, a parapet and its metal cap. */
export function shell(s: Site, points: readonly PlanPoint[], o: Shell, openings: (e: FacadeEdge) => Opening[]): PlanPoint[] {
  const ring = orientRing(points), well = o.well ?? 0.5;
  s.walls(ring, o.top, o.wall, openings, { glass: o.glass, depth: o.depth ?? 0.24, ...o.foot === undefined ? {} : { y0: o.foot } });
  s.prism(o.roof, offsetRing(ring, -0.2), o.top - well - 0.2, o.top - well);
  s.band(o.coping, ring, o.top, o.top + 0.07, -0.3, 0.34);
  return ring;
}

/** Trellis eave: open slats on outriggers, along part of a wall. */
export function eaveSlats(s: Site, m: Mat, e: FacadeEdge, u0: number, u1: number, y: number, reach: number, slats = 6) {
  for (let i = 0; i < slats; i++) { const n = 0.12 + (reach - 0.12) * i / (slats - 1); s.onEdge(m, e, u0, u1, y, y + 0.07, n, 0.09); }
  const n = Math.max(1, Math.round((u1 - u0) / 1.2));
  for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n; s.onEdge(m, e, u - 0.05, u + 0.05, y - 0.15, y, 0, reach + 0.1); }
}

/** Pair of glazed leaves in a frame, standing on `y`; pulls sit on the meeting stiles. */
export function doors(s: Site, frame: Mat, glass: Mat, e: FacadeEdge, u: number, y: number, width = 1.9, height = 2.3, out = 0.02) {
  s.onEdge(frame, e, u - width / 2 - 0.09, u + width / 2 + 0.09, y, y + height + 0.1, out, 0.07);
  const n = width > 1.4 ? 2 : 1, leaf = width / n, pull = s.m.plain(0xc3c7c7, 0.45, 0.4);
  for (let i = 0; i < n; i++) {
    const u0 = u - width / 2 + leaf * i;
    s.onEdge(glass, e, u0 + 0.08, u0 + leaf - 0.08, y + 0.2, y + height - 0.08, out + 0.06, 0.03);
    const h = n === 2 ? (i ? u0 + 0.1 : u0 + leaf - 0.1) : u0 + leaf - 0.14;
    s.onEdge(pull, e, h - 0.018, h + 0.018, y + 0.85, y + 1.3, out + 0.08, 0.06);
  }
}
/** Flush panel door. */
export function leaf(s: Site, colour: Mat, frame: Mat, e: FacadeEdge, u: number, y: number, width = 0.95, height = 2.1, out = 0.01) {
  s.onEdge(frame, e, u - width / 2 - 0.06, u + width / 2 + 0.06, y, y + height + 0.06, out, 0.05);
  s.onEdge(colour, e, u - width / 2, u + width / 2, y + 0.02, y + height, out + 0.04, 0.035);
  s.onEdge(s.m.plain(0xc3c7c7, 0.45, 0.4), e, u + width / 2 - 0.16, u + width / 2 - 0.05, y + 0.95, y + 1.02, out + 0.07, 0.05);
}

/** Straight flight of open treads between two stringers, with a ramp to walk on. */
export function openStair(s: Site, tread: Mat, stringer: Mat, foot: Vec3, top: Vec3, width: number, riser = 0.18) {
  const dx = top[0] - foot[0], dz = top[2] - foot[2], run = Math.hypot(dx, dz), rise = top[1] - foot[1], n = Math.max(2, Math.round(rise / riser)), yaw = Math.atan2(-dz, dx);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; s.box(tread, foot[0] + dx * t, foot[2] + dz * t, foot[1] + rise * (i + 1) / n - 0.06, foot[1] + rise * (i + 1) / n, run / n + 0.03, width, yaw); }
  for (const side of [-1, 1]) {
    const ox = -dz / run * side * (width / 2 + 0.04), oz = dx / run * side * (width / 2 + 0.04);
    s.beam(stringer, [foot[0] + ox, foot[1] - 0.05, foot[2] + oz], [top[0] + ox, top[1] - 0.05, top[2] + oz], 0.07, 0.3);
  }
  // Thin pieces, so that one flight can pass under another.
  const parts = Math.max(1, Math.ceil(rise / 0.3)), halfH = rise / parts / 2 + 0.08;
  for (let i = 0; i < parts; i++) {
    const t = (i + 0.5) / parts;
    s.colliders.push({ id: `stair_${foot[0].toFixed(2)}_${foot[1].toFixed(2)}_${foot[2].toFixed(2)}_${i}`, cx: foot[0] + dx * t, cy: foot[1] + rise * t - halfH + OCEAN_Y, cz: foot[2] + dz * t,
      halfW: width / 2, halfH, halfD: run / parts / 2 + 0.06, rotY: Math.atan2(dx, dz), walkableTop: true, rampSlopeZ: rise / run, tag: 'sio_stair' });
  }
}

/** Half-cylinder wall light. */
export function sconce(s: Site, m: Mat, e: FacadeEdge, u: number, y: number) {
  const [x, , z] = point(e, u, 0, 0.09);
  s.column(m, x, z, y, y + 0.42, 0.24);
}

/** Roof-top unit with a louvred band and a curb. */
export function unit(s: Site, body: Mat, louvre: Mat, x: number, z: number, y: number, w: number, d: number, h: number, yaw = 0) {
  s.box(louvre, x, z, y, y + 0.18, w * 0.94, d * 0.94, yaw);
  s.box(body, x, z, y + 0.18, y + h, w, d, yaw);
  s.box(louvre, x, z, y + h * 0.45, y + h * 0.8, w + 0.03, d * 0.72, yaw);
  s.column(louvre, x, z, y + h, y + h + 0.12, Math.min(w, d) * 0.6);
}

/** Timber-slat bench on two concrete feet. */
export function bench(s: Site, wood: Mat, foot: Mat, x: number, z: number, yaw: number, length = 1.9, y = groundAsl(x, z)) {
  const c = Math.cos(yaw), k = Math.sin(yaw);
  for (const t of [-0.36, 0.36]) s.box(foot, x + c * length * t, z - k * length * t, y - 0.2, y + 0.38, 0.14, 0.42, yaw);
  for (const v of [-0.17, 0, 0.17]) s.box(wood, x + k * v, z + c * v, y + 0.38, y + 0.44, length, 0.14, yaw);
  s.collide(x, z, y - 0.2, y + 0.44, length, 0.5, yaw, true);
}

/** Raised bed: a rim the height of a seat around soil and low clumps. */
export function planter(s: Site, rim: Mat, soil: Mat, leaves: readonly Mat[], x: number, z: number, w: number, d: number, yaw = 0, height = 0.45, y = groundAsl(x, z)) {
  const c = Math.cos(yaw), k = Math.sin(yaw), at = (u: number, v: number): PlanPoint => [x + u * c + v * k, z - u * k + v * c];
  for (const v of [-1, 1]) { const [px, pz] = at(0, v * (d / 2 - 0.1)); s.box(rim, px, pz, y - 0.5, y + height, w, 0.2, yaw); }
  for (const u of [-1, 1]) { const [px, pz] = at(u * (w / 2 - 0.1), 0); s.box(rim, px, pz, y - 0.5, y + height, 0.2, d, yaw); }
  s.box(soil, x, z, y - 0.5, y + height - 0.08, w - 0.3, d - 0.3, yaw);
  s.collide(x, z, y - 0.5, y + height, w, d, yaw, true);
  clumps(s, leaves, w, d, (u, v) => { const [px, pz] = at(u, v); return [px, y + height - 0.1, pz]; });
}

const LEAF = new THREE.IcosahedronGeometry(0.5, 0).toNonIndexed();
/** Low rounded shrubs over a rectangle, joined into one mesh per colour. */
export function clumps(s: Site, leaves: readonly Mat[], w: number, d: number, at: (u: number, v: number) => Vec3, size = 0.55) {
  const nu = Math.max(1, Math.round(w / (size * 1.25))), nv = Math.max(1, Math.round(d / (size * 1.35)));
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const wobble = Math.sin((i * 12.9 + j * 78.2 + w * 3.1) * 1.7), r = size * (0.95 + 0.3 * wobble);
    const [x, y, z] = at(((i + 0.5) / nu - 0.5) * (w - size) + wobble * 0.08, ((j + 0.5) / nv - 0.5) * (d - size) + wobble * 0.06);
    s.solid(leaves[(i * 3 + j) % leaves.length], LEAF.clone().scale(r * 1.15, r, r * 1.1).rotateY(wobble * 3).translate(x, y + r * 0.28, z));
  }
}

/** Table with four fixed seats and, given a colour, an umbrella. */
export function picnic(s: Site, m: { top: Mat; leg: Mat }, x: number, z: number, o: { cloth?: Mat; folded?: boolean; turn?: number; y?: number } = {}) {
  const y = o.y ?? groundAsl(x, z), turn = o.turn ?? 0.4;
  s.column(m.top, x, z, y + 0.7, y + 0.75, 1.1);
  s.column(m.leg, x, z, y - 0.1, o.cloth ? y + 2.5 : y + 0.7, 0.07);
  for (let i = 0; i < 4; i++) {
    const a = turn + i * Math.PI / 2, px = x + Math.cos(a) * 0.92, pz = z + Math.sin(a) * 0.92;
    s.box(m.leg, (x + px) / 2, (z + pz) / 2, y + 0.16, y + 0.21, 0.92, 0.05, -a);
    s.column(m.leg, px, pz, y, y + 0.42, 0.05);
    s.column(m.top, px, pz, y + 0.42, y + 0.46, 0.38);
  }
  if (o.cloth) {
    const r = o.folded ? 0.16 : 1.25, low = o.folded ? 1.35 : 2.12, rim = Array.from({ length: 8 }, (_, i): Vec3 =>
      [x + r * Math.cos(i * Math.PI / 4 + turn), y + low, z + r * Math.sin(i * Math.PI / 4 + turn)]);
    s.faces(o.cloth, rim.map((p, i) => [p, [x, y + 2.55, z], rim[(i + 1) % 8]] as Vec3[]));
  }
  s.collide(x, z, y - 0.1, y + 0.75, 1, 1);
}

/** Flat walkway roof on slim posts between two plan points. */
export function coveredWalk(s: Site, roof: Mat, post: Mat, a: PlanPoint, b: PlanPoint, width: number, y: number, pitch = 3) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / length, dz = (b[1] - a[1]) / length, yaw = Math.atan2(-dz, dx);
  s.box(roof, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, y, y + 0.16, length, width, yaw);
  for (const side of [-1, 1]) {
    s.box(post, (a[0] + b[0]) / 2 - dz * side * (width / 2 - 0.02), (a[1] + b[1]) / 2 + dx * side * (width / 2 - 0.02), y - 0.18, y + 0.02, length, 0.12, yaw);
    const n = Math.max(1, Math.round(length / pitch));
    for (let i = 0; i <= n; i++) {
      const t = 0.3 + (length - 0.6) * i / n, x = a[0] + dx * t - dz * side * (width / 2 - 0.15), z = a[1] + dz * t + dx * side * (width / 2 - 0.15);
      s.box(post, x, z, groundAsl(x, z) - 0.3, y, 0.12, 0.12, yaw, true);
    }
  }
}

const painted = new WeakMap<DistrictMaterials, THREE.MeshStandardMaterial>();
const SLOTS = 6;
/**
 * Six original paintings on one sheet. They share the spirit of student wall painting, bold flat shapes from the
 * coast and the grove, and copy no real mural.
 */
function paintings(m: DistrictMaterials): THREE.MeshStandardMaterial {
  const known = painted.get(m);
  if (known) return known;
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });
  painted.set(m, material);
  if (typeof document === 'undefined') return material;
  const W = 768, H = 192, canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H * SLOTS;
  const pen = canvas.getContext('2d');
  if (!pen) return material;
  const ink = (color: string, draw: () => void) => { pen.fillStyle = color; pen.beginPath(); draw(); pen.fill(); };
  const disc = (x: number, y: number, r: number) => { pen.moveTo(x + r, y); pen.arc(x, y, r, 0, Math.PI * 2); };
  const wave = (y: number, high: number, long: number, shift: number) => {
    pen.moveTo(0, H); pen.lineTo(0, y);
    for (let x = 0; x < W; x += long) pen.bezierCurveTo(x + long * 0.3 + shift, y - high, x + long * 0.6 + shift, y - high, x + long, y);
    pen.lineTo(W, H);
  };
  const frond = (x: number, y: number, size: number, turn: number) => {
    pen.save(); pen.translate(x, y); pen.rotate(turn);
    pen.moveTo(0, 0); pen.quadraticCurveTo(size * 0.32, -size * 0.45, 0, -size); pen.quadraticCurveTo(-size * 0.32, -size * 0.45, 0, 0);
    pen.restore();
  };
  const scenes: (() => void)[] = [
    () => { // sun over three swells
      ink('#e8b04a', () => pen.rect(0, 0, W, H)); ink('#d4542f', () => disc(560, 96, 66)); ink('#f2dca0', () => disc(560, 96, 40));
      ink('#2b7f86', () => wave(112, 46, 128, 0)); ink('#1f4f73', () => wave(140, 34, 96, 18)); ink('#f1ead6', () => wave(172, 16, 64, 8));
    },
    () => { // grove of leaves
      ink('#27423a', () => pen.rect(0, 0, W, H));
      for (let i = 0; i < 26; i++) ink(['#6f9a4c', '#c9b14b', '#3d7c72', '#d77b45'][i % 4], () => frond(14 + i * 30, 176 - (i * 37 % 50), 78 + (i * 23 % 60), Math.sin(i * 2.1) * 0.5));
      ink('#efe5c8', () => disc(664, 42, 24));
    },
    () => { // hills in bands
      ink('#6fb1c4', () => pen.rect(0, 0, W, H)); ink('#f0d9a0', () => disc(170, 60, 34));
      ['#8c4a6b', '#c8603f', '#dfa03f', '#48795a'].forEach((color, i) => ink(color, () => wave(92 + i * 26, 60 - i * 9, 256 - i * 40, 30 - i * 20)));
    },
    () => { // tile pattern of quarter rounds
      const tones = ['#c9473a', '#e9c25a', '#2c6e78', '#f0e7d3', '#223a5c'];
      for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) {
        ink(tones[(i * 2 + j) % 5], () => pen.rect(i * 48, j * 48, 48, 48));
        const [cx, cy, a] = [[0, 0, 0], [48, 0, 0.5], [48, 48, 1], [0, 48, 1.5]][(i * 3 + j * 5) % 4];
        ink(tones[(i + j * 2 + 3) % 5], () => { pen.moveTo(i * 48 + cx, j * 48 + cy); pen.arc(i * 48 + cx, j * 48 + cy, 46, a * Math.PI, (a + 0.5) * Math.PI); });
      }
    },
    () => { // kelp and fish
      ink('#174a63', () => pen.rect(0, 0, W, H));
      for (let i = 0; i < 13; i++) for (let k = 0; k < 6; k++) ink(i % 2 ? '#7d9a3a' : '#a9862f', () => frond(30 + i * 60, 196 - k * 30, 44, (k % 2 ? 0.8 : -0.8)));
      for (let i = 0; i < 8; i++) { const x = 70 + i * 90, y = 50 + (i * 53 % 90); ink(i % 3 ? '#ee8a42' : '#f3dd8a', () => { pen.ellipse(x, y, 25, 11, 0, 0, Math.PI * 2); pen.moveTo(x - 22, y); pen.lineTo(x - 42, y - 12); pen.lineTo(x - 42, y + 12); }); }
    },
    () => { // kites
      ink('#efe6d2', () => pen.rect(0, 0, W, H));
      for (let i = 0; i < 9; i++) { const x = 50 + i * 86, y = 60 + (i * 47 % 70); ink(['#cf4a37', '#2d7f86', '#e2a83e', '#5b4a86'][i % 4], () => { pen.moveTo(x, y - 46); pen.lineTo(x + 32, y); pen.lineTo(x, y + 46); pen.lineTo(x - 32, y); }); ink('#efe6d2', () => { pen.rect(x - 1.5, y - 46, 3, 92); pen.rect(x - 32, y - 1.5, 64, 3); }); }
    },
  ];
  scenes.forEach((draw, i) => { pen.save(); pen.translate(0, i * H); pen.beginPath(); pen.rect(0, 0, W, H); pen.clip(); draw(); pen.restore(); });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  material.map = map;
  return material;
}

/** Painted wall panel; `part` picks a horizontal share of the painting so its shapes keep their proportions. */
export function mural(s: Site, e: FacadeEdge, u0: number, u1: number, y0: number, y1: number, slot: number, out = 0.03, part?: readonly [number, number]) {
  const share = part ?? [0, Math.min(1, (u1 - u0) / (y1 - y0) / 4)], v1 = 1 - (slot % SLOTS) / SLOTS - 0.003, v0 = v1 - 1 / SLOTS + 0.006;
  const [a, b, c, d] = [point(e, u0, y0, out), point(e, u1, y0, out), point(e, u1, y1, out), point(e, u0, y1, out)];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([share[0], v0, share[1], v0, share[1], v1, share[0], v0, share[1], v1, share[0], v1], 2));
  g.computeVertexNormals();
  s.solid(paintings(s.m), g);
}

/** Free-standing board painted on both faces, like the ones students repaint in the grove. */
export function paintedBoard(s: Site, post: Mat, x: number, z: number, yaw: number, slot: number, width = 2.5) {
  const y = groundAsl(x, z), c = Math.cos(yaw), k = Math.sin(yaw), h = 1.22;
  const [a, b]: PlanPoint[] = [[x - c * width / 2, z + k * width / 2], [x + c * width / 2, z - k * width / 2]];
  for (const [px, pz] of [a, b]) s.box(post, px, pz, y - 0.4, y + 0.6 + h, 0.12, 0.12, yaw);
  s.box(post, x, z, y + 0.6, y + 0.6 + h, width, 0.05, yaw);
  for (const e of edgesOf([a, b])) mural(s, e, 0.02, e.length - 0.02, y + 0.62, y + 0.58 + h, slot, 0.035, slot % 2 ? [0.5, 1] : [0, 0.5]);
  s.collide(x, z, y, y + 1.8, width, 0.16, yaw);
}

/** Small courtyard tree: a forked trunk under a crown of leaf clumps. */
export function courtTree(s: Site, bark: Mat, leaves: readonly Mat[], x: number, z: number, height: number, spread: number, y = groundAsl(x, z)) {
  const fork: Vec3 = [x, y + height * 0.36, z];
  s.beam(bark, [x, y - 0.2, z], fork, 0.2, 0.2, 'cylinder');
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + x; s.beam(bark, fork, [x + Math.cos(a) * spread * 0.55, y + height * 0.72, z + Math.sin(a) * spread * 0.55], 0.09, 0.09, 'cylinder'); }
  for (let i = 0; i < 70; i++) {
    const t = (i + 0.5) / 70, a = i * 2.4 + z, lift = 1 - 2 * t, r = spread * Math.sqrt(1 - lift * lift * 0.92), size = spread * (0.21 + 0.07 * Math.sin(i * 7.3 + x));
    s.solid(leaves[i % leaves.length], LEAF.clone().scale(size * 2, size * 1.25, size * 1.8).rotateY(a).translate(x + Math.cos(a) * r * 0.8, y + height * 0.76 + lift * height * 0.24, z + Math.sin(a) * r * 0.8));
  }
  s.collide(x, z, y - 0.2, y + height * 0.36, 0.22, 0.22);
}
