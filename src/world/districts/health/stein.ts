import * as THREE from 'three';
import type { FacadeBuilder, FacadeEdge, PlanPoint } from '../facadeKit';
import { lettering } from '../warren/kit';
import { box, Build, type Ring, type Vec3 } from './kit';

const FLOORS = [-3.9, 0.5, 5, 9.5];
/** The rotunda: centre, outer and inner radius, and roof height, from the survey, the aerial and the LiDAR. */
const X = 346, Z = 591.2, OUT = 11.1, IN = 6.3, TOP = 19.2;
/** Half widths of the splayed gateways as angles, and their heads. */
const SPLAY = { out: Math.asin(5 / OUT), in: Math.asin(3.5 / IN) };
const HEAD = { west: { out: 12.3, in: 10.9 }, east: { out: 9.2, in: 9.2 } };

const WING: Ring = [[339.3, 580.7], [328, 586], [327.1, 584], [324, 585.6], [321.8, 578], [317.7, 569.2], [311.4, 559.6], [314.5, 558], [313.4, 556.2], [335.3, 545.6], [341.9, 542.5], [342.8, 544.5], [345.6, 543.2], [350.7, 550.8], [353.9, 556.8], [358.4, 568.9], [355.1, 570.5], [356.2, 572.6], [346, 577.6]];
const BAY: Ring = [[320.6, 552.6], [319.5, 551.1], [321.8, 548.8], [324.8, 546.7], [331.1, 544.3], [334.5, 543.9], [335.5, 545.8]];
const CLINIC: Ring = [[326.4, 603.2], [364.2, 603], [364.3, 616.5], [350.8, 616.5], [348.7, 617.5], [345.3, 617.9], [342, 617.6], [339.9, 616.6], [326.4, 616.7]];

/** Stein Clinical Research (Arthur Erickson, 1991): a steel rotunda with a four-storey gateway between two glazed wings. */
export const stein: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p;
  for (const [ring, top] of [[WING, 14.1], [BAY, 12.9], [CLINIC, 9.6]] as const) {
    const foot = b.body(p.glassGreen, ring, top, { roof: p.gravel });
    for (const e of b.edges(ring)) wall(b, e, foot, top);
  }
  // Glazed links from the rotunda to the wings.
  for (const [ring, top] of [[box(341.4, 349.4, 576.4, 581.4), 13.6], [box(342.8, 350.4, 600.6, 603.4), 9.2]] as const) {
    const foot = b.body(p.glassGreen, ring, top);
    for (const e of b.edges(ring)) if (e.length < 6) { b.uprights(p.frame, e, foot, top, 1.3, 0.08, 0.12); for (const y of FLOORS.slice(1)) if (y < top) b.on(p.steelPanel, e, 0, e.length, y - 0.6, y + 0.4, 0, 0.12); }
  }
  // Laboratory exhaust and air handling in a sunk yard on the west half of the wing.
  const deck: Ring = [[315, 555.2], [331.4, 547.6], [341.4, 569.6], [326, 577.6]];
  for (const e of b.edges(deck)) { b.on(p.steelPanel, e, 0, e.length, 14.1, 15.2, -0.1, 0.18); b.on(p.aluminium, e, -0.1, e.length + 0.1, 15.2, 15.3, -0.16, 0.3); }
  const yaw = 0.434;
  for (const [x, z, w, d, h] of [[322.5, 554.5, 2, 5.5, 1.5], [327.4, 553, 2.2, 3.4, 1.9], [320.6, 561, 2.6, 2.2, 1.4], [332.6, 568.6, 2.6, 2.6, 2], [336.4, 566.4, 2.6, 2.6, 2], [325.6, 566.4, 1.6, 6, 1.1], [328, 573.4, 4.6, 2, 1.3], [330.2, 561.6, 3.4, 1.6, 1.2]] as const) b.box(p.unit, x, z, 14.1, 14.1 + h, w, d, yaw);
  for (let i = 0; i < 4; i++) b.cylinder(p.aluminium, 326.6 + i * 1.2, 559.6 - i * 0.55, 14.1, 16.8, 0.24, 0.2, 8);
  b.box(p.unit, 334, 610.4, 9.6, 10.8, 1.4, 1.2);

  rotunda(b);
  return b.done();
};

/** Curved lengths carry bands of green glass between steel spandrels; the short returns are solid panel. */
function wall(b: Build, e: FacadeEdge, foot: number, top: number) {
  const p = b.p;
  if (e.length < 3.2) return b.clad(p.steelPanel, e, foot, top + 0.6, 0, e.length, 0.28);
  b.clad(p.steelPanel, e, foot, -3, 0, e.length, 0.24);
  for (const y of FLOORS.slice(1)) if (y < top - 2) {
    b.clad(p.steelPanel, e, y - 0.8, y + 0.7, 0, e.length, 0.24);
    b.on(p.aluminium, e, 0, e.length, y + 0.7, y + 0.78, 0, 0.34);
  }
  for (const y of FLOORS) if (y < top - 2) {
    b.on(p.aluminium, e, 0, e.length, y + 2.72, y + 2.8, 0.18, 0.62);
    b.on(p.frame, e, 0, e.length, y + 2.55, y + 2.63, 0, 0.1);
  }
  b.clad(p.steelPanel, e, top - 0.75, top + 0.6, 0, e.length, 0.28);
  b.clad(p.aluminium, e, top + 0.6, top + 0.7, 0, e.length, 0.34, -0.06);
  b.uprights(p.frame, e, -3, top - 0.7, 1.5, 0.07, 0.13);
}

const spot = (r: number, a: number): PlanPoint => [X + r * Math.cos(a), Z + r * Math.sin(a)];

function rotunda(b: Build) {
  const p = b.p, foot = -4.9, n = 72;
  const skin: number[] = [];
  /** Quad facing `toward`. */
  const quad = (list: number[], points: readonly Vec3[], toward: Vec3) => {
    const [u, v, w] = points.map((q) => new THREE.Vector3(...q)), normal = v.clone().sub(u).cross(w.clone().sub(u));
    const order = normal.dot(new THREE.Vector3(...toward)) > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    for (const i of order) list.push(...points[i]);
  };
  const at = (r: number, a: number, y: number): Vec3 => { const [x, z] = spot(r, a); return [x, y, z]; };
  /** Which gateway an angle falls in, if any. */
  const gate = (a: number, half: number) => Math.abs(a - Math.PI) < half ? HEAD.west : Math.min(a, 2 * Math.PI - a) < half ? HEAD.east : undefined;
  for (const [r, half, key, sign] of [[OUT, SPLAY.out, 'out', 1], [IN, SPLAY.in, 'in', -1]] as const) {
    const stops = [...Array.from({ length: n + 1 }, (_, i) => i * 2 * Math.PI / n), half, Math.PI - half, Math.PI + half, 2 * Math.PI - half].sort((x, y) => x - y);
    for (let i = 0; i + 1 < stops.length; i++) {
      const [a, c] = [stops[i], stops[i + 1]], mid = (a + c) / 2;
      if (c - a < 1e-4) continue;
      const open = gate(mid, half), low = open ? open[key] : foot;
      quad(skin, [at(r, a, low), at(r, c, low), at(r, c, TOP), at(r, a, TOP)], [Math.cos(mid) * sign, 0, Math.sin(mid) * sign]);
      if (!open) { const [x, z] = spot(r - sign * 0.3, mid); b.collide(x, z, foot, TOP, r * (c - a) + 0.1, 0.6, Math.PI / 2 - mid); }
      // Mouldings below the frieze and along the rims.
      const [x, z] = spot(r, mid), wide = r * (c - a) + 0.05, turn = Math.PI / 2 - mid;
      if (key === 'out') for (const [y, h, d] of [[12.75, 0.32, 0.5], [13.5, 0.22, 0.34], [TOP - 0.35, 0.45, 0.4]]) b.box(p.steelPanel, x, z, y, y + h, wide + d * 0.1, d, turn);
      else for (const y of [11.2, 14.6, TOP - 0.3]) b.box(p.aluminium, x, z, y, y + 0.22, wide, 0.24, turn);
    }
  }
  for (const [mid, head] of [[Math.PI, HEAD.west], [0, HEAD.east]] as const) {
    for (const s of [1, -1]) {
      const [a, c] = [mid + s * SPLAY.out, mid + s * SPLAY.in];
      quad(skin, [at(OUT, a, foot), at(IN, c, foot), at(IN, c, head.in), at(OUT, a, head.out)], [0, 0, (mid ? 1 : -1) * s]);
      const [p0, p1] = [spot(OUT, a), spot(IN, c)], yaw = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]), out = Math.sign(p0[1] - Z) * 0.25;
      b.collide((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2 + out, foot, head.in, 0.5, Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), yaw);
    }
    for (let i = 0; i < 12; i++) {
      const [t, u] = [i / 6 - 1, (i + 1) / 6 - 1];
      quad(skin, [at(OUT, mid + t * SPLAY.out, head.out), at(OUT, mid + u * SPLAY.out, head.out), at(IN, mid + u * SPLAY.in, head.in), at(IN, mid + t * SPLAY.in, head.in)], [0, -1, 0]);
    }
  }
  // Open plant ring: a sunk floor between two rims, crossed by beams.
  const roof: number[] = [];
  for (let i = 0; i < n; i++) {
    const [a, c] = [i * 2 * Math.PI / n, (i + 1) * 2 * Math.PI / n], m = (a + c) / 2, way: Vec3 = [Math.cos(m), 0, Math.sin(m)], back: Vec3 = [-way[0], 0, -way[2]];
    quad(roof, [at(IN, a, 17.6), at(IN, c, 17.6), at(OUT, c, 17.6), at(OUT, a, 17.6)], [0, 1, 0]);
    for (const [r0, r1, side] of [[OUT - 0.5, OUT, back], [IN, IN + 0.4, way]] as const) {
      quad(skin, [at(r0, a, TOP), at(r0, c, TOP), at(r1, c, TOP), at(r1, a, TOP)], [0, 1, 0]);
      const r = side === back ? r0 : r1;
      quad(skin, [at(r, a, 17.6), at(r, c, 17.6), at(r, c, TOP), at(r, a, TOP)], side);
    }
    if (i % 6 === 0) b.bar(p.steelPanel, at(IN + 0.3, m, TOP - 0.35), at(OUT - 0.3, m, TOP - 0.35), 0.28, 0.45);
    if (i % 9 === 4) { const [x, z] = spot(8.7, m); b.box(p.unit, x, z, 17.6, 18.9, 2.2, 1.7, -m); }
  }
  for (const [list, material] of [[skin, p.steelPanel], [roof, p.gravel]] as const) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(list.length / 3 * 2), 2));
    geometry.computeVertexNormals();
    b.geometry(material, geometry);
  }

  // Curved bridges join the wings across the back of the court, above the way out to the east.
  for (const y of FLOORS.slice(1, 3)) for (let i = 0; i < 10; i++) {
    const m = (i + 0.5 - 5) * 0.128, wide = 0.128;
    const [x, z] = spot(7.4, m);
    b.box(p.concretePale, x, z, y - 0.4, y, 2.2, 7.4 * wide + 0.12, -m);
    for (const r of [6.35, 8.5]) { const [px, pz] = spot(r, m); b.box(p.steelPanel, px, pz, y - 0.45, y + 1.05, 0.1, r * wide + 0.02, -m); b.box(p.aluminium, px, pz, y + 1.05, y + 1.12, 0.18, r * wide + 0.02, -m); }
  }
  b.cylinder(p.steelPanel, X + 1.9, Z, 9.05, 9.7, 4.4, 4.4, 32);
  b.cylinder(p.steelPanel, X + 1.9, Z, 8.6, 9.05, 3.9, 4.35, 32);

  // Paving through the gateway, doors to both wings, seats around the court.
  const floor = -3.76;
  b.prism(p.paving, p.concretePale, Array.from({ length: 40 }, (_, i) => spot(OUT + 0.1, i * Math.PI / 20)), -4.6, floor);
  b.collide(X, Z, -4.6, floor, OUT * 2, 12.6, 0, true);
  for (const s of [-1, 1]) {
    const z = Z + s * 5.88, e = s < 0 ? b.run([X - 2, z], [X + 2, z]) : b.run([X + 2, z], [X - 2, z]);
    b.on(p.frame, e, 0, e.length, floor, floor + 3.3, -0.1, 0.12);
    b.doors(e, 2, floor, 3.4, 2.7, 0.03);
  }
  for (const [x, z] of [[348.6, 586.6], [343.4, 595.8], [348.6, 595.8]] as const) b.mass(p.concretePale, x, z, floor, floor + 0.45, 1.7, 0.5, (z < Z ? 1 : -1) * 0.45);

  // The name runs round the frieze over the west gateway.
  const name = lettering('STEIN CLINICAL RESEARCH', 1.5, '#f1efe6', '500 92px Georgia, serif');
  if (name) {
    const { width, height } = (name.geometry as THREE.PlaneGeometry).parameters, r = OUT + 0.06;
    const bent = new THREE.PlaneGeometry(width, height, 32, 1), pos = bent.attributes.position;
    for (let i = 0; i < pos.count; i++) { const [x, z] = spot(r, Math.PI - pos.getX(i) / r); pos.setXYZ(i, x - X, pos.getY(i), z - Z); }
    bent.computeVertexNormals();
    name.geometry.dispose();
    name.geometry = bent;
    b.place(name, X, 16.2, Z);
  }
}
