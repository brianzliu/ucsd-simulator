import * as THREE from 'three';
import { edgesOf, orientRing, type FacadeBuilder, type FacadeContext, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { groundAsl, lowest, Site, turned, windows, type Vec3 } from '../sio/kit';
import { coolGlass, UP } from './shared';

/** Visual Arts Facility (Rebecca Binder, 1993): split-face block studios under standing-seam metal roofs. */
const FLOOR = UP - 5.1;

function kit(context: FacadeContext) {
  const s = Site.facade(context), { m } = s;
  return {
    s, m, block: s.pattern('block', 0xb89a74), seam: s.pattern('seam', 0xc9c8c0, 0.45, 0.35), dim: s.pattern('seam', 0x9a9c99, 0.5, 0.35),
    blue: s.pattern('seam', 0x7fa5ad, 0.45, 0.35), glass: coolGlass(m, 0x26363d), frame: m.plain(0x3c4a52, 0.5, 0.3), steel: m.plain(0xb9bfc0, 0.45, 0.5),
    trim: m.plain(0xe3e2db, 0.6), pierced: m.plain(0xa7a69e, 0.6, 0.25), teal: m.plain(0x3f6470, 0.6), slab: s.tone(0xbcb6aa), door: m.plain(0xc9cdcc, 0.5, 0.2),
  };
}

const face = (s: Site, wall: THREE.Material, frame: THREE.Material, glass: THREE.Material, ring: readonly PlanPoint[], top: number,
  rows: (e: FacadeEdge) => readonly (readonly [number, number])[], pitch = 3.6, width = 1.5) =>
  s.walls(ring, top, wall, (e) => windows(e, { rows: rows(e), pitch, width, frame, cols: 2, end: 1 }), { glass });

/** Building 1: one storey with hipped blue roofs around a mechanical well. */
const one: FacadeBuilder = (context) => {
  const { s, block, blue, glass, frame, slab, trim, dim, door } = kit(context);
  const ring = orientRing([[307.5, 206.2], [303.9, 185.3], [316.8, 183.4], [325.2, 184.8], [332.5, 183.5], [334.8, 199.6], [317.7, 201.9]]);
  face(s, block, frame, glass, ring, FLOOR + 3.5, () => [[FLOOR + 1.1, FLOOR + 2.6]], 5.2, 1.6);
  s.prism(slab, ring, FLOOR + 3.5, FLOOR + 3.8);
  s.band(trim, ring, FLOOR + 3.45, FLOOR + 3.8, 0, 0.7);
  s.pitched(blue, 321.5, 192.2, 24.5, 15.5, 0.158, FLOOR + 3.75, 1.9, true, trim);
  s.box(dim, 325.6, 193.6, FLOOR + 4.3, FLOOR + 5.5, 11, 5.2, 0.158);
  s.box(door, 325.6, 193.6, FLOOR + 5.5, FLOOR + 6.1, 3.2, 2.2, 0.158);
  s.box(door, 335, 191, FLOOR - 0.1, FLOOR + 2.3, 0.1, 2, 0.158);
  return s.finish();
};

/** Building 2: two long sheds with floating roofs carried on raking steel fins. */
const two: FacadeBuilder = (context) => {
  const { s, block, seam, glass, frame, trim, pierced, steel, door, teal } = kit(context);
  const yaw = 0.16, eave = FLOOR + 6.9;
  for (const [cx, cz] of [[329.4, 217.2], [332.2, 236.2]] as const) {
    const ring = turned(cx, cz, 28.4, 13, yaw);
    s.walls(ring, FLOOR + 4.4, block, (e) => e.length > 20
      ? [6, 13.5, 21].map((u) => ({ u0: u, u1: u + 2, y0: FLOOR, y1: FLOOR + 2.4, fill: door, frame, door: true })) : [], { glass });
    // Clerestory between the block walls and the floating roof.
    s.prism(glass, turned(cx, cz, 27.6, 12.2, yaw), FLOOR + 4.4, eave + 0.2);
    for (const e of edgesOf(ring)) {
      const n = Math.round(e.length / 2.4);
      for (let i = 0; i <= n; i++) s.onEdge(frame, e, e.length * i / n - 0.05, e.length * i / n + 0.05, FLOOR + 4.4, eave + 0.2, -0.35, 0.12);
      s.onEdge(teal, e, 0, e.length, FLOOR + 5.9, eave, -0.38, 0.12);
      if (e.normal[1] > 0.8 && cz > 230) continue; // fins line the lane end and the north walls
      if (e.normal[0] > 0.8) continue;
      for (let i = 0; i <= Math.round(e.length / 3.3); i++) fin(e, Math.min(e.length - 0.2, 0.2 + i * 3.3));
    }
    s.pitched(seam, cx, cz, 31.5, 13.4, yaw, eave + 0.32, 1.35, false, trim, trim, 0.22);
    // Perforated overhang around the solid roof.
    const c = Math.cos(yaw), k = Math.sin(yaw);
    for (const side of [-1, 1]) s.box(pierced, cx + k * side * 7.5, cz + c * side * 7.5, eave + 0.12, eave + 0.3, 31.5, 2, yaw);
  }
  function fin(e: FacadeEdge, u: number) {
    const at = (along: number, out: number, y: number): Vec3 => [e.a[0] + e.dir[0] * (u + along) + e.normal[0] * out, y, e.a[1] + e.dir[1] * (u + along) + e.normal[1] * out];
    for (const side of [-0.42, 0.42]) s.beam(steel, at(0, 0.12, FLOOR + 0.5), at(side, 1.1, eave + 0.2), 0.1, 0.3);
  }
  // Covered gate on Russell Lane.
  s.box(seam, 312, 229.8, FLOOR + 3.5, FLOOR + 3.75, 6, 12.6, yaw);
  for (const [x, z] of [[309.4, 224.8], [311, 235.4]]) s.column(steel, x, z, FLOOR - 0.6, FLOOR + 3.5, 0.2, true);
  return s.finish();
};

/** Building 3: an L of studios and a taller square studio, both with blue hipped roofs. */
const three: FacadeBuilder = (context) => {
  const { s, block, blue, glass, frame, slab, trim, door } = kit(context);
  const ring = orientRing([[319.4, 277], [315.9, 253.6], [338.3, 250.2], [340.2, 261.9], [331.9, 263.2], [333.7, 274.8]]);
  face(s, block, frame, glass, ring, FLOOR + 5.6, () => [[FLOOR + 1.1, FLOOR + 2.4], [FLOOR + 3.8, FLOOR + 5]], 4.2, 1.3);
  s.prism(slab, ring, FLOOR + 5.6, FLOOR + 5.9);
  s.band(trim, ring, FLOOR + 5.55, FLOOR + 5.95, 0, 0.5);
  s.pitched(blue, 325.4, 265.4, 15, 8.4, -1.41, FLOOR + 5.9, 2, true, trim);
  s.pitched(blue, 330.6, 257.2, 16.5, 6, 0.158, FLOOR + 5.9, 1.8, true, trim);
  s.box(door, 328, 276, FLOOR - 0.1, FLOOR + 2.2, 1.8, 0.16, 0.158);
  return s.finish();
};
const threeB: FacadeBuilder = (context) => {
  const { s, block, blue, dim, seam, glass, frame, trim } = kit(context);
  const square = turned(347.2, 267.1, 11, 8.8, -0.256);
  face(s, block, frame, glass, square, FLOOR + 8.4, () => [[FLOOR + 1.1, FLOOR + 2.4], [FLOOR + 5.6, FLOOR + 7.4]], 3.6, 1.6);
  s.pitched(blue, 347.2, 267.1, 13.2, 11, -0.256, FLOOR + 8.4, 2.7, true, trim);
  face(s, block, frame, glass, turned(346.8, 256.6, 6.2, 7, -0.256), FLOOR + 5.4, () => [[FLOOR + 1.1, FLOOR + 2.6]], 3, 1.4);
  s.slab(seam, roofEdge(346.8, 258.4, 7.4, 4, FLOOR + 5.5, FLOOR + 6.4), 0.2, trim);
  s.slab(dim, roofEdge(346.8, 254.8, 7.4, 4, FLOOR + 6.4, FLOOR + 5.5), 0.2, trim);
  return s.finish();
};

/** Tilted rectangle whose south edge sits at `south` and north edge at `north`. */
function roofEdge(cx: number, cz: number, w: number, d: number, south: number, north: number): Vec3[] {
  const c = Math.cos(-0.256), k = Math.sin(-0.256), at = (u: number, v: number, y: number): Vec3 => [cx + u * c + v * k, y, cz - u * k + v * c];
  return [at(-w / 2, d / 2, south), at(w / 2, d / 2, south), at(w / 2, -d / 2, north), at(-w / 2, -d / 2, north)];
}

interface Bar {
  /** Corners of the bar: gallery side start and end, then the far side start and end. */
  near: [PlanPoint, PlanPoint];
  far: [PlanPoint, PlanPoint];
  bays: number;
  mural?: boolean;
}

/** Buildings 4 and 5: saw-tooth studios with an upper access gallery on the campus side. */
const bar = ({ near, far, bays, mural }: Bar): FacadeBuilder => (context) => {
  const { s, m, block, seam, dim, glass, frame, trim, steel, pierced, slab, door } = kit(context);
  const white = m.plain(0xdfe0dc, 0.85), sky = m.plain(0x6f9fc4, 0.85), deep = m.plain(0x24549a, 0.85), orange = m.plain(0xd9682c, 0.8), gold = m.plain(0xdba63a, 0.8);
  const mix = (a: PlanPoint, b: PlanPoint, t: number): PlanPoint => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const LOW = FLOOR + 6.2, HIGH = FLOOR + 8.4;
  const foot = lowest(orientRing([...near, ...far])) - 0.9;
  for (let i = 0; i < bays; i++) {
    const [t0, t1] = [i / bays, (i + 1) / bays];
    const p = [mix(...near, t0), mix(...near, t1), mix(...far, t1), mix(...far, t0)] as const;
    const ring = orientRing(p);
    s.prism(mural ? white : block, ring, foot, LOW);
    const [a, b] = i % 2 ? [LOW, HIGH] : [HIGH, LOW];
    // Shed roof rising along the bar, with a triangular clerestory where it steps.
    const y = (q: number) => q ? b : a;
    const loop = (over: number): Vec3[] => {
      const out = (from: PlanPoint, to: PlanPoint): PlanPoint => { const l = Math.hypot(to[0] - from[0], to[1] - from[1]); return [to[0] + (to[0] - from[0]) / l * over, to[1] + (to[1] - from[1]) / l * over]; };
      const n0 = out(p[3], p[0]), n1 = out(p[2], p[1]), f1 = out(p[1], p[2]), f0 = out(p[0], p[3]);
      return [[n0[0], y(0), n0[1]], [n1[0], y(1), n1[1]], [f1[0], y(1), f1[1]], [f0[0], y(0), f0[1]]];
    };
    s.slab(i % 2 ? dim : seam, loop(0.5).map(([x, h, z]) => [x, h + 0.25, z] as Vec3), 0.22, trim);
    for (const [q, r] of [[p[0], p[1]], [p[3], p[2]]] as const) {
      const wall = q === p[3] && mural ? white : block;
      s.faces(wall, [[[q[0], LOW, q[1]], [r[0], LOW, r[1]], [i % 2 ? r[0] : q[0], HIGH + 0.05, i % 2 ? r[1] : q[1]]]]);
    }
    const t = i % 2 ? t1 : t0, [g0, g1] = [mix(...near, t), mix(...far, t)];
    s.faces(glass, [[[g0[0], LOW, g0[1]], [g1[0], LOW, g1[1]], [g1[0], HIGH + 0.05, g1[1]], [g0[0], HIGH + 0.05, g0[1]]]]);
  }
  const whole = orientRing([near[0], near[1], far[1], far[0]]);
  s.collideRing(whole, foot, LOW);
  const mid = (a: PlanPoint, b: PlanPoint) => mix(a, b, 0.5), nearest = ([x, z]: PlanPoint) => edgesOf(whole)
    .reduce((p, q) => Math.hypot((p.a[0] + p.b[0]) / 2 - x, (p.a[1] + p.b[1]) / 2 - z) < Math.hypot((q.a[0] + q.b[0]) / 2 - x, (q.a[1] + q.b[1]) / 2 - z) ? p : q);
  const gallery = nearest(mid(...near)), back = nearest(mid(...far)), pitch = gallery.length / bays;
  // Gallery: slab, steel rail, posts, perforated canopies and a door per studio on both levels.
  const deck = FLOOR + 3.1;
  s.onEdge(slab, gallery, 0, gallery.length, deck - 0.25, deck, 0, 2.4);
  for (let r = 0; r < 5; r++) s.onEdge(steel, gallery, 0, gallery.length, deck + 0.2 + r * 0.2, deck + 0.24 + r * 0.2, 2.3, 0.04);
  for (let u = 0; u <= gallery.length; u += pitch / 4) s.onEdge(steel, gallery, u - 0.03, u + 0.03, deck, deck + 1.05, 2.28, 0.07);
  for (let i = 0; i < bays; i++) {
    s.onEdge(pierced, gallery, i * pitch + 0.4, (i + 1) * pitch - 0.8, FLOOR + 5.7 + (i % 2) * 0.3, FLOOR + 5.82 + (i % 2) * 0.3, 0, 2.5);
    for (const y of [FLOOR, deck]) {
      s.onEdge(door, gallery, i * pitch + 1, i * pitch + 2, y, y + 2.15, 0, 0.06);
      s.onEdge(frame, gallery, i * pitch + 2.6, i * pitch + 5.2, y + 0.9, y + 2.3, 0, 0.05);
      s.onEdge(glass, gallery, i * pitch + 2.7, i * pitch + 5.1, y + 1, y + 2.2, 0.03, 0.05);
    }
    const u = gallery.a[0] + gallery.dir[0] * (i * pitch + 0.3) + gallery.normal[0] * 2.2, v = gallery.a[1] + gallery.dir[1] * (i * pitch + 0.3) + gallery.normal[1] * 2.2;
    s.column(steel, u, v, groundAsl(u, v) - 0.4, FLOOR + 5.8, 0.16, true);
  }
  // Canyon side: tall paired studio windows, over a lower storey where the ground falls away.
  const span = back.length / bays;
  for (let i = 0; i < bays; i++) {
    const c = (i + 0.5) * span;
    if (mural) {
      s.onEdge(deep, back, i * span, (i + 1) * span, foot, FLOOR + 0.2, 0, 0.04);
      s.onEdge(sky, back, i * span, (i + 1) * span, FLOOR + 0.2, FLOOR + 2 + (i % 2) * 0.8, 0, 0.04);
      s.onEdge(i % 2 ? gold : orange, back, i * span + 0.15, i * span + 1.05, FLOOR - 0.4, LOW - 0.2, 0.03, 0.04);
    }
    for (const [u0, u1, y0, y1] of [[c - 1.9, c - 0.2, FLOOR + 1.6, FLOOR + 5.7], [c + 0.2, c + 1.9, FLOOR + 1.6, FLOOR + 5.7], [c - 3.6, c - 2.4, FLOOR + 2.4, FLOOR + 4], [c + 2.4, c + 3.6, FLOOR + 2.4, FLOOR + 4]] as const) {
      s.onEdge(trim, back, u0 - 0.1, u1 + 0.1, y0 - 0.1, y1 + 0.1, 0, 0.08);
      s.onEdge(glass, back, u0, u1, y0, y1, 0.05, 0.06);
      for (let y = y0 + 1; y < y1 - 0.3; y += 1) s.onEdge(trim, back, u0, u1, y - 0.03, y + 0.03, 0.08, 0.05);
      s.onEdge(trim, back, (u0 + u1) / 2 - 0.03, (u0 + u1) / 2 + 0.03, y0, y1, 0.08, 0.05);
    }
  }
  return s.finish();
};

/** Building 6: two-tone folded roof and a painted canyon end. */
const six: FacadeBuilder = (context) => {
  const { s, block, seam, dim, glass, frame, trim, pierced } = kit(context);
  const nw: PlanPoint = [372.7, 205.8], ne: PlanPoint = [386.2, 203.7], se: PlanPoint = [390.4, 230.3], sw: PlanPoint = [376.8, 232.4];
  const ring = orientRing([nw, ne, se, sw]), base = UP - 7.2, eave = base + 6.3;
  face(s, block, frame, glass, ring, eave, (e) => e.length > 20 ? [[base + 1.2, base + 2.6], [base + 4, base + 5.4]] : [], 4.4, 1.7);
  const w: Vec3 = [374, eave, 213.6], x: Vec3 = [388.6, eave + 0.2, 219.4], out = 0.6;
  // Fold lines run diagonally across the roof, as the seams change tone in the orthophoto.
  s.slab(seam, [[nw[0] - out, eave + 0.1, nw[1] - out], [ne[0] + out, eave + 1.9, ne[1] - out], [x[0], eave + 1.9, 214.2]], 0.2, trim);
  s.slab(dim, [[nw[0] - out, eave + 0.1, nw[1] - out], [x[0], eave + 1.9, 214.2], [x[0] + 0.7, eave + 1.7, 224], [w[0] - 0.6, eave + 0.1, w[2]]], 0.2, trim);
  s.slab(seam, [[w[0] - 0.6, eave + 0.1, w[2]], [x[0] + 0.7, eave + 1.7, 224], [se[0] + out, eave + 0.4, se[1] + out], [sw[0] - out, eave + 0.1, sw[1] + out]], 0.2, trim);
  s.prism(block, orientRing([[ne[0] - 2.2, ne[1] + 0.4], ne, se, [se[0] - 2.2, se[1] + 0.1]].map(([a, b]) => [a - 0.25, b] as PlanPoint)), eave - 0.1, eave + 0.3);
  s.onEdge(pierced, edgesOf(ring).find((e) => e.normal[1] > 0.8)!, 0, 13.7, eave - 1.6, eave - 1.45, 0, 2.6);
  // Painted walls towards the amphitheatre, as broad colour shapes rather than a copy of the artwork.
  for (const e of edgesOf(ring)) if (e.normal[1] < -0.8 || e.normal[0] > 0.8) paint(s, e, base + 0.1, eave - 0.1);
  return s.finish();
};

/** Mural wall: navy ground with sweeping orange, teal and yellow shapes, windows left dark. */
function paint(s: Site, e: FacadeEdge, y0: number, y1: number) {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas'), h = 256, w = Math.round(h * e.length / (y1 - y0));
  canvas.width = w; canvas.height = h;
  const pen = canvas.getContext('2d');
  if (!pen) return;
  pen.fillStyle = '#1e3f7d'; pen.fillRect(0, 0, w, h);
  const shape = (color: string, draw: () => void) => { pen.fillStyle = color; pen.beginPath(); draw(); pen.fill(); };
  for (let x = -60; x < w; x += 330) {
    shape('#d9682c', () => { pen.moveTo(x + 90, h); pen.bezierCurveTo(x + 60, 150, x + 150, 40, x + 280, 20); pen.bezierCurveTo(x + 240, 110, x + 260, 190, x + 330, h); });
    shape('#e6a64a', () => { pen.moveTo(x + 150, h); pen.bezierCurveTo(x + 150, 170, x + 190, 100, x + 262, 62); pen.bezierCurveTo(x + 214, 140, x + 220, 200, x + 250, h); });
    shape('#2f8f98', () => { pen.ellipse(x + 40, 190, 62, 62, 0, 0, Math.PI * 2); });
    shape('#e4c84f', () => { pen.moveTo(x + 300, h); pen.lineTo(x + 350, 150); pen.lineTo(x + 400, h); });
    shape('#4f86b8', () => { pen.moveTo(x, 0); pen.bezierCurveTo(x + 60, 70, x + 130, 60, x + 190, 0); });
  }
  pen.fillStyle = '#1c262b';
  const step = w / Math.round(e.length / 4.4);
  if (e.length > 20) for (let x = step / 2; x < w; x += step) for (const y of [0.18, 0.6]) pen.fillRect(x - 18, h * y, 36, h * 0.2);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const at = (u: number, y: number): Vec3 => [e.a[0] + e.dir[0] * u + e.normal[0] * 0.04, y, e.a[1] + e.dir[1] * u + e.normal[1] * 0.04];
  const g = new THREE.BufferGeometry(), [a, b, c, d] = [at(0, y0), at(e.length, y0), at(e.length, y1), at(0, y1)];
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
  g.computeVertexNormals();
  s.solid(new THREE.MeshStandardMaterial({ map, roughness: 0.85 }), g);
}

export const arts: Record<string, FacadeBuilder> = {
  osm_visual_arts_facility_building_1_31817636: one,
  osm_visual_arts_facility_building_2_31843857: two,
  osm_visual_arts_facility_building_3_31842162: three,
  osm_visual_arts_facility_building_3_31808118: threeB,
  osm_visual_arts_facility_building_4_31841431: bar({ near: [[351.8, 227.1], [368.4, 264.1]], far: [[364.3, 221.6], [380.9, 258.6]], bays: 5, mural: true }),
  osm_visual_arts_facility_building_5_31842117: bar({ near: [[346.9, 183.4], [352.8, 215.5]], far: [[359.8, 181], [365.7, 213.1]], bays: 4 }),
  osm_visual_arts_facility_building_6_31839441: six,
};
