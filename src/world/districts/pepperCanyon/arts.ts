import * as THREE from 'three';
import { edgesOf, orientRing, type FacadeBuilder, type FacadeContext, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { bench, leaf, openStair, picnic, point, repeat, sconce, unit, wallAt } from '../central/shell';
import { groundAsl, lowest, Site, turned, windows, type Vec3 } from '../sio/kit';
import { coolGlass, UP } from './shared';

/** Visual Arts Facility (Rebecca Binder, 1993): split-face block studios under standing-seam metal roofs. */
const FLOOR = UP - 5.1;
/** Level of the upper galleries. */
const DECK = FLOOR + 3.1;

function kit(context: FacadeContext) {
  const s = Site.facade(context), { m } = s;
  return {
    s, m, block: s.pattern('block', 0xb89a74), seam: s.pattern('seam', 0xc9c8c0, 0.45, 0.35), dim: s.pattern('seam', 0x9a9c99, 0.5, 0.35),
    blue: s.pattern('seam', 0x7fa5ad, 0.45, 0.35), glass: coolGlass(m, 0x26363d), frame: m.plain(0x3c4a52, 0.5, 0.3), steel: m.plain(0xb9bfc0, 0.45, 0.5),
    trim: m.plain(0xe3e2db, 0.6), pierced: m.plain(0xa7a69e, 0.6, 0.25), teal: m.plain(0x3f6470, 0.6), slab: s.tone(0xbcb6aa), door: m.plain(0xc9cdcc, 0.5, 0.2),
    doors: [m.plain(0x1f5fd0, 0.55), m.plain(0x9ab32c, 0.55), m.plain(0x1c9c94, 0.55)] as const, transom: m.plain(0xa9ad8e, 0.35, 0.1), lamp: m.plain(0xc6cacb, 0.35, 0.6),
    pale: m.plain(0xdfe5df, 0.45, 0.05), lattice: m.plain(0x4a4f50, 0.55, 0.3), wood: s.pattern('boardsH', 0xc08a4c), slat: m.plain(0xbd8a50, 0.75),
  };
}
type Kit = ReturnType<typeof kit>;

/** Studio door in one of the three door colours, with a tall transom and a cylinder light beside it. */
function studio(k: Kit, e: FacadeEdge, u: number, y: number, i: number, light = true) {
  leaf(k.s, k.doors[((i % 3) + 3) % 3], k.steel, e, u, y, 1.06, 2.15);
  k.s.onEdge(k.steel, e, u - 0.59, u + 0.59, y + 2.2, y + 3.02, 0.01, 0.05);
  k.s.onEdge(k.transom, e, u - 0.53, u + 0.53, y + 2.26, y + 2.96, 0.05, 0.03);
  if (light) sconce(k.s, k.lamp, e, u + 1, y + 2.1);
}

/** Shallow curved roof over a turned rectangle, with its ridge along local X. */
function vault(s: Site, mat: THREE.Material, trim: THREE.Material, cx: number, cz: number, w: number, d: number, yaw: number, eave: number, rise: number, n = 8) {
  const c = Math.cos(yaw), k = Math.sin(yaw);
  const at = (u: number, t: number): Vec3 => { const v = (t - 0.5) * d; return [cx + u * c + v * k, eave + rise * (1 - (2 * t - 1) ** 2), cz - u * k + v * c]; };
  for (let i = 0; i < n; i++) s.slab(mat, [at(-w / 2, (i + 1) / n), at(w / 2, (i + 1) / n), at(w / 2, i / n), at(-w / 2, i / n)], 0.2, trim);
}

/** Split-face piers with timber slats between them, as along Russell Lane. */
function screen(k: Kit, a: PlanPoint, b: PlanPoint, top: number, bays: number) {
  const { s, block, slat, slab } = k, dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz), yaw = Math.atan2(-dz, dx);
  for (let i = 0; i <= bays; i++) {
    const x = a[0] + dx * i / bays, z = a[1] + dz * i / bays;
    s.box(block, x, z, groundAsl(x, z) - 0.6, top, 0.85, 0.6, yaw);
    s.box(slab, x, z, top, top + 0.09, 0.95, 0.7, yaw);
    if (i === bays) continue;
    const mx = x + dx / bays / 2, mz = z + dz / bays / 2, foot = groundAsl(mx, mz);
    for (let y = foot + 0.2; y < top - 0.25; y += 0.46) s.box(slat, mx, mz, y, y + 0.36, length / bays - 0.8, 0.07, yaw);
  }
  s.collide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, groundAsl(a[0], a[1]) - 0.6, top, length + 0.85, 0.6, yaw);
}

const face = (s: Site, wall: THREE.Material, frame: THREE.Material, glass: THREE.Material, ring: readonly PlanPoint[], top: number,
  rows: (e: FacadeEdge) => readonly (readonly [number, number])[], pitch = 3.6, width = 1.5) =>
  s.walls(ring, top, wall, (e) => windows(e, { rows: rows(e), pitch, width, frame, cols: 2, end: 1 }), { glass });

/** Building 1: one storey under folded blue roofs that fall outwards from a plant well and a sunken white deck. */
const one: FacadeBuilder = (context) => {
  const k = kit(context), { s, block, blue, glass, frame, slab, trim, dim, door } = k;
  const ring = orientRing([[307.5, 206.2], [303.9, 185.3], [316.8, 183.4], [325.2, 184.8], [332.5, 183.5], [334.8, 199.6], [317.7, 201.9]]);
  s.walls(ring, FLOOR + 3.5, block, (e) => windows(e, { rows: [[FLOOR + 1.1, FLOOR + 2.6]], pitch: 5.2, width: 1.6, frame, cols: 2, end: 1.6 }), { glass });
  s.prism(slab, ring, FLOOR + 3.5, FLOOR + 3.6);
  s.band(trim, ring, FLOOR + 3.45, FLOOR + 3.8, 0, 0.7);
  const low = FLOOR + 3.75, high = FLOOR + 5.3;
  const P: Record<string, Vec3> = Object.fromEntries((Object.entries({
    a: [306.2, 188.3], b: [315.8, 186.7], c: [316.2, 184.5], d: [331.5, 183.6], e: [333.9, 199.6], f: [318.6, 201], g: [308.8, 205.9],
    p: [308.1, 192.5], q: [310, 191.2], r: [314.2, 194.7], t: [310.6, 199.8], u: [308.1, 198], h: [317.6, 192.8], i: [330.2, 190.6], j: [331.3, 197.4], l: [318.8, 198.7],
  }) as [string, PlanPoint][]).map(([key, [x, z]]) => [key, [x, 'abcdefg'.includes(key) ? low : high, z] as Vec3]));
  for (const facet of ['abq', 'aqp', 'apg', 'pug', 'gut', 'gtf', 'tlf', 'trl', 'rhl', 'qhr', 'bhq', 'bch', 'cdi', 'cih', 'dej', 'dji', 'efl', 'elj']) s.slab(blue, [...facet].map((key) => P[key]), 0.14, trim);
  for (const well of ['pqrtu', 'hijl']) {
    const loop = [...well].map((key) => P[key]);
    s.faces(trim, loop.map((a, n) => { const b = loop[(n + 1) % loop.length]; return [a, b, [b[0], low - 0.1, b[2]], [a[0], low - 0.1, a[2]]] as Vec3[]; }));
    s.prism(well.length > 4 ? dim : trim, orientRing(loop.map(([x, , z]): PlanPoint => [x, z])), low - 0.12, low);
  }
  for (const [x, z] of [[310.1, 194.6], [311.8, 195.6], [309.8, 196.8]]) unit(s, door, dim, x, z, low, 1.3, 1.3, 1.1, 0.5);
  unit(s, door, dim, 324, 195.6, low, 3.2, 2.2, 1.2, 0.158);
  const south = wallAt(ring, 326, 200.7), east = wallAt(ring, 333.8, 191), west = wallAt(ring, 305.7, 196);
  for (const [n, u] of [3, 8.4, 13.8].entries()) studio(k, south, u, FLOOR, n);
  studio(k, east, east.length / 2 - 0.6, groundAsl(335, 191), 0, false);
  studio(k, east, east.length / 2 + 0.6, groundAsl(335, 191), 0);
  for (const u of [2, west.length - 2]) sconce(s, k.lamp, west, u, FLOOR + 2);
  return s.finish();
};

/** Building 2: two long sheds with floating curved roofs, latticed eaves and a court between them. */
const two: FacadeBuilder = (context) => {
  const k = kit(context), { s, m, block, seam, glass, frame, trim, steel, teal, pale, lattice } = k;
  const yaw = 0.16, eave = FLOOR + 6.9;
  for (const [n, [cx, cz]] of ([[329.4, 217.2], [332.2, 236.2]] as const).entries()) {
    const ring = turned(cx, cz, 28.4, 13, yaw);
    s.walls(ring, FLOOR + 4.4, block, (e) => e.length > 20 ? repeat(1.6, e.length - 1.6, 5, 1.2, [FLOOR + 3.1, FLOOR + 3.9], { frame, cols: 1 }) : [], { glass });
    // Clerestory between the block walls and the floating roof.
    s.prism(glass, turned(cx, cz, 27.6, 12.2, yaw), FLOOR + 4.4, eave + 0.2);
    for (const e of edgesOf(ring)) {
      const bars = Math.round(e.length / 2.4), long = e.length > 20;
      for (let i = 0; i <= bars; i++) s.onEdge(frame, e, e.length * i / bars - 0.05, e.length * i / bars + 0.05, FLOOR + 4.4, eave + 0.2, -0.35, 0.12);
      s.onEdge(teal, e, 0, e.length, FLOOR + 5.9, eave, -0.38, 0.12);
      if (long) {
        for (let i = 0; i < 5; i++) studio(k, e, 2.6 + i * (e.length - 5.2) / 4, FLOOR, i + n);
        const bays = Math.round(e.length / 3.3), step = e.length / bays;
        for (let i = 0; i <= bays; i++) {
          s.beam(lattice, point(e, i * step, FLOOR + 4.5, 0.08), point(e, i * step, eave + 0.1, 1.9), 0.1, 0.14);
          s.beam(lattice, point(e, i * step, eave + 0.02, -0.3), point(e, i * step, eave + 0.1, 2.05), 0.1, 0.16);
          if (i === bays) continue;
          s.beam(lattice, point(e, i * step, eave, 0), point(e, (i + 1) * step, eave + 0.08, 2), 0.06, 0.08);
          s.beam(lattice, point(e, (i + 1) * step, eave, 0), point(e, i * step, eave + 0.08, 2), 0.06, 0.08);
        }
      } else for (let i = 0; i <= 4; i++) for (const side of [-0.42, 0.42]) {
        const u = Math.min(e.length - 0.2, 0.2 + i * 3.2);
        if (n && e.normal[0] < 0 && i === 2) continue; // the performance studio's door
        s.beam(steel, point(e, u, FLOOR + 0.5, 0.12), point(e, u + side, eave + 0.2, 1.1), 0.1, 0.3);
      }
    }
    vault(s, seam, trim, cx, cz, 31.5, 13, yaw, eave + 0.3, 1.15);
    // Translucent panels carry the eaves on over the court and the lane.
    const c = Math.cos(yaw), q = Math.sin(yaw);
    for (const side of [-1, 1]) {
      s.box(pale, cx + q * side * 7.55, cz + c * side * 7.55, eave + 0.2, eave + 0.28, 31.5, 2.2, yaw);
      for (let i = 0; i <= 14; i++) { const u = (i / 14 - 0.5) * 31.3; s.box(lattice, cx + u * c + q * side * 7.55, cz - u * q + c * side * 7.55, eave + 0.28, eave + 0.31, 0.06, 2.2, yaw); }
    }
  }
  // Lane front: slatted piers, and the performance studio's recessed door between tall blue panels.
  const south = wallAt(turned(332.2, 236.2, 28.4, 13, yaw), 318.2, 238.5), north = wallAt(turned(329.4, 217.2, 28.4, 13, yaw), 315.4, 219.5);
  const at = (e: FacadeEdge, u: number): PlanPoint => { const [x, , z] = point(e, u, 0, 1.75); return [x, z]; };
  screen(k, at(north, 0.5), at(north, north.length - 0.6), FLOOR + 2.7, 5);
  screen(k, at(south, 0.6), at(south, 4.2), FLOOR + 2.7, 2);
  screen(k, at(south, south.length - 4.2), at(south, south.length - 0.5), FLOOR + 2.7, 2);
  const mid = south.length / 2, sky = m.plain(0x6d9cbb, 0.6);
  s.onEdge(sky, south, mid - 1.35, mid + 1.35, FLOOR + 2.75, FLOOR + 4.6, 0, 0.08);
  s.onEdge(m.plain(0x23292c, 0.6), south, mid - 1.3, mid + 1.3, FLOOR - 0.1, FLOOR + 2.45, 0, 0.05);
  leaf(s, k.doors[0], steel, south, mid - 0.55, FLOOR, 1.02, 2.2, 0.05); leaf(s, k.doors[0], steel, south, mid + 0.55, FLOOR, 1.02, 2.2, 0.05);
  s.onEdge(steel, south, mid - 1.5, mid + 1.5, FLOOR + 2.42, FLOOR + 2.8, 0, 0.5);
  const [sx, , sz] = point(south, mid, 0, 0.53);
  s.text('PERFORMANCE', sx, FLOOR + 2.62, sz, south.yaw, 0.42, '#eceeea', '700 100px Helvetica, Arial, sans-serif');
  s.rail([point(south, mid - 1.3, FLOOR + 3.4, 0.2), point(south, mid + 1.3, FLOOR + 3.4, 0.2)], steel, { rails: 6, spacing: 1.3, collide: false });
  for (const u of [mid - 2.1, mid + 2.1]) sconce(s, k.lamp, south, u, FLOOR + 2.6);

  // Entrance canopy on the lane: a curved roof held by raking struts on two round piers.
  const cx = 310.3, cz = 230, roof = FLOOR + 5.6, c = Math.cos(yaw), q = Math.sin(yaw);
  const plan = (u: number, v: number): PlanPoint => [cx + u * c + v * q, cz - u * q + v * c];
  vault(s, seam, trim, cx, cz, 6.3, 13, yaw, roof, 1);
  for (const v of [-2.6, 2.6]) {
    const [x, z] = plan(0.3, v), ground = groundAsl(x, z);
    s.column(k.slab, x, z, ground - 0.6, FLOOR + 3.4, 1.25, true);
    for (const [u, w] of [[-2.3, -2], [2.3, -2], [-2.3, 2], [2.3, 2]] as const) {
      const [tx, tz] = plan(u, v + w), out = Math.abs(v + w) / 6.5;
      s.beam(steel, [x + (tx - x) * 0.12, FLOOR + 3.1, z + (tz - z) * 0.12], [tx, roof + 1 - out * out - 0.15, tz], 0.28, 0.4);
    }
  }
  // Court between the sheds.
  s.drape(k.slab, turned(331, 226.7, 28.6, 5.8, yaw), 0.05);
  const red = m.plain(0xb8322b, 0.85);
  for (const [x, z] of [[327.4, 228.4], [331.4, 227.8], [335.4, 227.2]] as const) picnic(s, { top: steel, leg: frame }, x, z, { cloth: red });
  bench(s, k.slat, k.slab, 322, 226.2, yaw, 2);
  return s.finish();
};

/** Building 3: an L of studios and a taller square studio, both with blue hipped roofs. */
const three: FacadeBuilder = (context) => {
  const k = kit(context), { s, block, blue, glass, frame, slab, trim } = k;
  const ring = orientRing([[319.4, 277], [315.9, 253.6], [338.3, 250.2], [340.2, 261.9], [331.9, 263.2], [333.7, 274.8]]);
  face(s, block, frame, glass, ring, FLOOR + 5.6, () => [[FLOOR + 1.1, FLOOR + 2.4], [FLOOR + 3.8, FLOOR + 5]], 4.2, 1.3);
  s.prism(slab, ring, FLOOR + 5.6, FLOOR + 5.9);
  s.band(trim, ring, FLOOR + 5.55, FLOOR + 5.95, 0, 0.5);
  s.pitched(blue, 325.4, 265.4, 15, 8.4, -1.41, FLOOR + 5.9, 2, true, trim);
  s.pitched(blue, 330.6, 257.2, 16.5, 6, 0.158, FLOOR + 5.9, 1.8, true, trim);
  const south = wallAt(ring, 328, 275.8), north = wallAt(ring, 327, 252), court = wallAt(ring, 332.8, 269), side = wallAt(ring, 339.3, 256);
  studio(k, south, south.length / 2 - 0.6, groundAsl(328, 277), 0, false); studio(k, south, south.length / 2 + 0.6, groundAsl(328, 277), 0);
  for (const [i, u] of [2.1, 6.3, 10.5, 14.7, 18.9].entries()) if (north.length > u + 1) studio(k, north, u + 0.9, FLOOR, i);
  studio(k, court, court.length / 2, FLOOR, 1); studio(k, side, side.length / 2, FLOOR, 2);
  // Timber infill under the deep eaves at the lane corner.
  screen(k, [314.2, 255.6], [316.9, 273.8], FLOOR + 2.4, 5);
  return s.finish();
};
const threeB: FacadeBuilder = (context) => {
  const k = kit(context), { s, block, blue, dim, seam, glass, frame, trim } = k;
  const square = turned(347.2, 267.1, 11, 8.8, -0.256);
  face(s, block, frame, glass, square, FLOOR + 8.4, () => [[FLOOR + 1.1, FLOOR + 2.4], [FLOOR + 5.6, FLOOR + 7.4]], 3.6, 1.6);
  s.pitched(blue, 347.2, 267.1, 13.2, 11, -0.256, FLOOR + 8.4, 2.7, true, trim);
  face(s, block, frame, glass, turned(346.8, 256.6, 6.2, 7, -0.256), FLOOR + 5.4, () => [[FLOOR + 1.1, FLOOR + 2.6]], 3, 1.4);
  s.slab(seam, roofEdge(346.8, 258.4, 7.4, 4, FLOOR + 5.5, FLOOR + 6.4), 0.2, trim);
  s.slab(dim, roofEdge(346.8, 254.8, 7.4, 4, FLOOR + 6.4, FLOOR + 5.5), 0.2, trim);
  const south = wallAt(square, 346, 271.4);
  studio(k, south, south.length / 2, groundAsl(345.6, 272.8), 1);
  studio(k, wallAt(turned(346.8, 256.6, 6.2, 7, -0.256), 343.6, 256), 2, FLOOR, 2);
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
  extra?: (k: Kit) => void;
}

/** Buildings 4 and 5: saw-tooth studios with an upper access gallery on the campus side. */
const bar = ({ near, far, bays, mural, extra }: Bar): FacadeBuilder => (context) => {
  const k = kit(context), { s, m, block, seam, dim, glass, frame, trim, steel, slab } = k;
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
  // Gallery: a deck you can walk on, coloured studio doors on both levels and translucent canopies.
  const deck = DECK;
  s.onEdge(slab, gallery, 0, gallery.length, deck - 0.25, deck, 0, 2.4);
  const [gx, , gz] = point(gallery, gallery.length / 2, 0, 1.2);
  s.collide(gx, gz, deck - 0.25, deck, gallery.length, 2.4, gallery.yaw, true, 'sio_deck');
  const linked = Math.hypot(gallery.a[0] - 351, gallery.a[1] - 221) < Math.hypot(gallery.b[0] - 351, gallery.b[1] - 221);
  const [from, to] = linked ? [0, gallery.length] : [gallery.length, 0];
  s.rail([point(gallery, from, deck, 2.3), point(gallery, to, deck, 2.3), point(gallery, to, deck, 0.1)], steel, { rails: 5 });
  for (let i = 0; i < bays; i++) {
    const u0 = i * pitch + 0.4, u1 = (i + 1) * pitch - 0.8, top = FLOOR + 5.7 + (i % 2) * 0.3;
    s.onEdge(k.pale, gallery, u0, u1, top, top + 0.08, 0, 2.5);
    for (let n = 0; n <= 4; n++) { const u = u0 + (u1 - u0) * n / 4; s.onEdge(k.lattice, gallery, u - 0.04, u + 0.04, top - 0.1, top, 0, 2.5); }
    for (const [n, y] of [FLOOR, deck].entries()) {
      studio(k, gallery, i * pitch + 1.5, y, i + n);
      studio(k, gallery, (i + 1) * pitch - 1.7, y, i + n + 1, false);
      s.onEdge(frame, gallery, i * pitch + 3, (i + 1) * pitch - 3, y + 0.9, y + 2.5, 0, 0.05);
      s.onEdge(glass, gallery, i * pitch + 3.08, (i + 1) * pitch - 3.08, y + 1, y + 2.4, 0.03, 0.05);
      s.onEdge(frame, gallery, (i + 0.5) * pitch - 0.03, (i + 0.5) * pitch + 0.03, y + 0.9, y + 2.5, 0.07, 0.03);
    }
    const [u, , v] = point(gallery, i * pitch + 0.3, 0, 2.2);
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
    // Lower studios open on the canyon where the ground drops, under a thin lit canopy.
    const [lx, , lz] = point(back, c, 0, 1), ground = groundAsl(lx, lz);
    if (ground > FLOOR - 1.4) continue;
    s.onEdge(dim, back, c - span * 0.42, c + span * 0.42, FLOOR + 0.42, FLOOR + 0.54, 0, 1.3);
    for (const u of [c - 1.6, c + 1.6]) { s.onEdge(k.lattice, back, u - 0.95, u + 0.95, ground, ground + 2.12, 0, 0.09); s.onEdge(k.door, back, u - 0.88, u - 0.03, ground, ground + 2.05, 0.08, 0.05); s.onEdge(k.door, back, u + 0.03, u + 0.88, ground, ground + 2.05, 0.08, 0.05); }
    sconce(s, k.lamp, back, c, ground + 1.7);
  }
  extra?.(k);
  return s.finish();
};

/** Upper court between Buildings 4 and 5: steel stair, block tower under a translucent canopy, timber prow and canyon steps. */
function gap(k: Kit) {
  const { s, m, slab, steel, block, pale, lattice, slat } = k;
  const deck: PlanPoint[] = [[350.44, 215.93], [352.8, 215.5], [359.6, 214.3], [362.2, 218.6], [357.6, 224.1], [351.9, 226.8], [349.6, 228.1], [348.3, 221.6], [348, 219.5], [350, 219.1]];
  s.prism(slab, orientRing(deck), DECK - 0.25, DECK);
  s.deck(orientRing(deck), DECK - 0.25, DECK, 0.5);
  const v3 = (points: readonly PlanPoint[], y: number) => points.map(([x, z]): Vec3 => [x, y, z]);
  s.rail(v3([[359.7, 214.6], [362.1, 218.6], [357.9, 223.6]], DECK), steel, { rails: 5 });
  s.rail(v3([[349.7, 227.8], [348.4, 221.6], [348.1, 219.6]], DECK), steel, { rails: 5 });
  s.rail(v3([[350, 218.9], [350.5, 216]], DECK), steel, { rails: 5 });
  // Stair up from the court beside the gallery of Building 5.
  const low = groundAsl(348, 213), foot: Vec3 = [347.95, low, 213.2], top: Vec3 = [349.05, DECK, 219.3];
  openStair(s, steel, k.lattice, foot, top, 1.6);
  for (const o of [-0.85, 0.85]) s.rail([[foot[0] + o, low, foot[2] - o * 0.18], [top[0] + o, DECK, top[2] - o * 0.18]], steel, { rails: 5 });
  for (const [x, z] of [[349, 221.6], [350.3, 227], [359.6, 218.8]] as const) s.column(steel, x, z, groundAsl(x, z) - 0.5, DECK - 0.2, 0.22, true);
  // Stepped block wall on the deck, carrying the gabled canopy.
  for (const [u, w, h] of [[-0.9, 2.2, 4.4], [1.2, 2, 3.4]] as const) s.box(block, 354.6 + u * 0.92, 222.9 - u * 0.39, DECK - 3.2, DECK + h, w, 0.6, 0.4, true);
  for (const u of [-1, 1.2]) s.column(k.lamp, 354.6 + u * 0.92 - 0.14, 222.9 - u * 0.39 - 0.42, DECK + 2, DECK + 2.6, 0.28);
  const yaw = 0.4, c = Math.cos(yaw), q = Math.sin(yaw), at = (u: number, v: number, y: number): Vec3 => [354.4 + u * c + v * q, y, 221 - u * q + v * c];
  const crown = DECK + 5.9, eave = DECK + 4.7;
  for (const side of [-1, 1]) {
    s.slab(pale, [at(0, 2.6, crown), at(side * 3.9, 2.6, eave), at(side * 3.9, -2.6, eave), at(0, -2.6, crown)], 0.08, m.plain(0xe3e2db, 0.6));
    for (let i = 0; i <= 3; i++) s.beam(lattice, at(side * 3.9 * i / 3, -2.6, crown - 1.2 * i / 3 - 0.18), at(side * 3.9 * i / 3, 2.6, crown - 1.2 * i / 3 - 0.18), 0.09, 0.16);
    for (const v of [-2, 0, 2]) s.beam(lattice, at(0, v, crown - 0.2), at(side * 3.9, v, eave - 0.2), 0.1, 0.18);
    s.beam(lattice, at(side * 0.8, 1.9, DECK + 3), at(side * 2.6, 0, eave + 0.2), 0.12, 0.14);
  }
  for (const side of [-1, 1]) { const [x, , z] = at(side * 1.5, 1.9, 0); s.column(steel, x, z, DECK, DECK + 5.2, 0.16, true); }
  // Faceted prow of horizontal timber slats at the canyon end.
  const keel = (y: number): Vec3 => [365.4 + 1.6 * y, FLOOR - 0.6 + 7.4 * y, 215.6 - 0.8 * y];
  for (const [corner, knee] of [[[361.9, 220.2], 0.42], [[365.9, 212.9], 0.62]] as const) {
    const side = (y: number): Vec3 => {
      const t = y < knee ? y / knee : (1 - y) / (1 - knee), h = keel(y);
      return [h[0] + (corner[0] - h[0]) * t, h[1], h[2] + (corner[1] - h[2]) * t];
    };
    for (let i = 1; i < 28; i++) s.beam(slat, keel(i / 28), side(i / 28), 0.06, 0.21);
    s.beam(lattice, keel(0.02), side(knee), 0.1, 0.12); s.beam(lattice, side(knee), keel(0.99), 0.1, 0.12);
  }
  s.beam(lattice, keel(0), keel(1), 0.12, 0.12);
  s.collide(364.4, 215.9, FLOOR - 2.6, FLOOR + 6, 2.6, 2.2, 0.5);
  // Concrete steps from the canyon walk up to the court, under the deck.
  const upper = groundAsl(361, 219.8) + 0.02, lower = groundAsl(365.4, 220.8);
  s.stairs(slab, [365.3, lower, 220.7], [361.9, upper, 219.95], 2);
  for (const o of [-1, 1]) s.rail([[365.3 - o * 0.2, lower, 220.7 + o], [361.9 - o * 0.2, upper, 219.95 + o]], steel, { rails: 1 });
  picnic(s, { top: steel, leg: lattice }, 359.4, 217.4, { cloth: m.plain(0xb8322b, 0.85), y: DECK });
}

/** Building 6: two-tone folded roof and a painted canyon end. */
const six: FacadeBuilder = (context) => {
  const k = kit(context), { s, block, seam, dim, glass, frame, trim, pierced } = k;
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
  const lane = wallAt(ring, 374.7, 219);
  for (const [i, u] of [4.6, lane.length / 2, lane.length - 4.6].entries()) studio(k, lane, u, groundAsl(...([point(lane, u, 0, 1)].map(([x, , z]) => [x, z])[0] as [number, number])), i);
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
  osm_visual_arts_facility_building_5_31842117: bar({ near: [[346.9, 183.4], [352.8, 215.5]], far: [[359.8, 181], [365.7, 213.1]], bays: 4, extra: gap }),
  osm_visual_arts_facility_building_6_31839441: six,
};
