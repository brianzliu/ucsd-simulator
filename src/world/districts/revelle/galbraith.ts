import * as THREE from 'three';
import type { FacadeBuilder, FacadeEdge } from '../facadeKit';
import { palette, surface } from './palette';
import { bays, Site, type Rect } from './site';

/**
 * Galbraith Hall (1965). A coffered roof slab on paired battered columns shelters two glazed storeys, raised on a
 * glazed lower level whose roof is a terrace. Plan and levels are from lidar, the roof plant from the aerial.
 */
export const galbraithHall: FacadeBuilder = (context) => {
  const s = Site.of(context), p = palette(context.materials);
  const shell = surface(0xcfc5b2), cast = surface(0xc3bdb1), wall = surface(0xdccda9), pit = surface(0xb0a690), bed = surface(0x6f5a42, 'mulch'), gravel = surface(0xa8a596), timber = surface(0x7c4a41);
  const [ground, low, terrace, gallery, soffit, top] = [11, 13.5, 17.5, 21.6, 25.9, 27.2];
  const roof: Rect = [-339.5, -276, 780, 843.5], base: Rect = [-333.7, -281.9, 773.5, 850.5], hall: Rect = [-332.8, -282.7, 786.7, 836.9];
  const middle = (roof[0] + roof[1]) / 2, under: Rect = [base[0] + 0.9, base[1] - 0.9, base[2] + 0.9, base[3] - 0.9];
  /** Railing of upright bars. */
  const pickets = (e: FacadeEdge, y: number, out: number, from = 0, to = e.length) => {
    s.on(p.frame, e, from, to, y + 1.02, y + 1.08, out, 0.06);
    s.on(p.frame, e, from, to, y + 0.1, y + 0.14, out + 0.01, 0.04);
    for (const [u0] of bays(to - from, 0.17)) s.on(p.frame, e, from + u0, from + u0 + 0.025, y + 0.1, y + 1.05, out + 0.015, 0.025);
    for (const [u0] of bays(to - from, 2.1)) s.on(p.frame, e, from + u0, from + u0 + 0.06, y, y + 1.05, out, 0.06);
  };

  // Lower level: dark glazing between slim piers, under the terrace slab.
  s.box(p.darkGlass, under, ground, terrace - 0.6);
  s.box(shell, base, terrace - 0.42, terrace);
  s.box(shell, [base[0] + 0.35, base[1] - 0.35, base[2] + 0.35, base[3] - 0.35], terrace - 0.75, terrace - 0.42);
  for (const e of Object.values(s.faces(under))) {
    s.on(p.dark, e, 0, e.length, ground, low + 0.45, 0, 0.1);
    s.on(p.frame, e, 0, e.length, low + 0.45, low + 0.52, 0, 0.13);
    for (const [u] of bays(e.length, 1.45)) s.on(p.frame, e, u, u + 0.06, low, terrace - 0.7, 0, 0.1);
    for (const c of [-21, -17, -2, 2, 17, 21]) s.on(shell, e, e.length / 2 + c - 0.28, e.length / 2 + c + 0.28, ground, terrace - 0.7, 0, 0.55);
  }
  const gate: [number, number] = [781.1, 784.1];
  const rims = s.faces(base);
  pickets(rims.n, terrace, -0.2);
  pickets(rims.s, terrace, -0.2);
  for (const [name, e] of [['w', rims.w], ['e', rims.e]] as const) {
    const cut = name === 'w' ? [gate[0] - base[2], gate[1] - base[2]] : [base[3] - gate[1], base[3] - gate[0]];
    pickets(e, terrace, -0.2, 0, cut[0]);
    pickets(e, terrace, -0.2, cut[1], e.length);
  }
  const guard = (x0: number, x1: number, z0: number, z1: number) => s.solid([x0, x1, z0, z1], terrace, terrace + 1.05);
  for (const z of [base[2], base[3] - 0.2]) guard(base[0], base[1], z, z + 0.2);
  for (const x of [base[0], base[1] - 0.2]) {
    guard(x, x + 0.2, base[2], gate[0]);
    guard(x, x + 0.2, gate[1], base[3]);
  }
  // Long benches face in along the railings: dark red slats on splayed concrete feet.
  for (const [z, places] of [[base[2] + 0.85, [-21, -14.5, -8, 1, 14.5, 21]], [base[3] - 0.95, [-19.5, -13, -7, 6.5, 13, 20.5]]] as const) {
    for (const c of places) {
      const x = middle + c;
      for (const d of [-0.24, 0, 0.24]) s.box(timber, [x - 2, x + 2, z + d - 0.1, z + d + 0.1], terrace + 0.4, terrace + 0.47);
      for (const d of [-1.3, 1.3]) {
        s.box(p.cream, [x + d - 0.42, x + d + 0.42, z - 0.32, z + 0.32], terrace + 0.3, terrace + 0.4);
        s.box(p.cream, [x + d - 0.16, x + d + 0.16, z - 0.24, z + 0.24], terrace, terrace + 0.3);
      }
      s.solid([x - 2, x + 2, z - 0.35, z + 0.35], terrace, terrace + 0.47);
    }
  }

  // Upper hall: two storeys of glass between piers, with a railed gallery between them.
  s.box(p.glass, [hall[0] + 0.3, hall[1] - 0.3, hall[2] + 0.3, hall[3] - 0.3], terrace, soffit);
  const pairs = [-17, 0, 17];
  for (const [name, e] of Object.entries(s.faces(hall))) {
    const c = e.length / 2;
    s.on(shell, e, -1.6, e.length + 1.6, gallery - 0.45, gallery, -0.2, 1.8);
    s.on(cast, e, 0, e.length, gallery - 0.75, gallery - 0.45, -0.3, 0.35);
    s.on(wall, e, 0, e.length, soffit - 1.35, soffit + 0.4, -0.3, 0.35);
    for (const [u] of bays(e.length, 3.2)) s.on(p.tan, e, u - 0.01, u + 0.02, soffit - 1.35, soffit + 0.4, 0.045, 0.01);
    pickets(e, gallery, 1.5, -1.55, e.length + 1.55);
    for (const [u] of bays(e.length, 1.7)) s.on(p.frame, e, u, u + 0.08, terrace, soffit - 1.3, -0.3, 0.16);
    for (const y of [terrace, gallery]) s.on(p.frame, e, 0, e.length, y, y + 0.12, -0.3, 0.17);
    for (const u of [0, ...pairs.flatMap((k) => [c + k - 4.2, c + k + 3.6]), e.length - 0.6]) s.on(wall, e, u, u + 0.6, terrace, soffit, -0.3, 0.4);
    if (name === 'e' || name === 'w') for (const k of [-8.5, 8.5]) s.on(wall, e, c + k - 4, c + k + 4, terrace, gallery - 0.45, -0.3, 0.33);
    // Doors to the terrace between the paired piers.
    for (const k of pairs) for (const u of [-1.05, 0]) {
      s.on(p.frame, e, c + k + u, c + k + u + 1.05, terrace + 2.2, terrace + 2.32, -0.3, 0.22);
      for (const v of [0, 0.97]) s.on(p.frame, e, c + k + u + v, c + k + u + v + 0.08, terrace, terrace + 2.25, -0.3, 0.22);
    }
  }

  // Roof slab with its coffered overhang.
  s.box(shell, roof, soffit + 0.75, top);
  s.box(gravel, [roof[0] + 0.45, roof[1] - 0.45, roof[2] + 0.45, roof[3] - 0.45], top, top + 0.02);
  for (const e of Object.values(s.faces(roof))) {
    s.on(p.aluminium, e, 0, e.length, top - 0.16, top + 0.12, -0.42, 0.5);
    s.on(shell, e, 0, e.length, soffit + 0.35, top, -0.5, 0.55);
    for (const d of [2.1, 3.7, 5.3]) s.on(shell, e, 0, e.length, soffit + 0.35, soffit + 0.8, -d - 0.15, 0.3);
    for (const [u] of bays(e.length, 1.6)) s.on(shell, e, u - 0.15, u + 0.15, soffit + 0.35, soffit + 0.8, -6, 5.6);
  }

  // Monitor over the middle: a tabbed parapet round nine rows of pyramid skylights.
  const monitor: Rect = [-321.9, -293.6, 797.7, 825.9], crown = 29.45;
  s.box(shell, monitor, top, crown);
  s.box(gravel, [monitor[0] + 0.3, monitor[1] - 0.3, monitor[2] + 0.3, monitor[3] - 0.3], crown, crown + 0.02);
  for (const e of Object.values(s.faces(monitor))) {
    s.on(shell, e, 0, e.length, crown, crown + 0.3, -0.25, 0.25);
    for (const [u0, u1] of bays(e.length, 2.83)) s.on(shell, e, (u0 + u1) / 2 - 0.75, (u0 + u1) / 2 + 0.75, crown - 0.55, crown + 0.42, -0.3, 0.55);
  }
  const pyramid = new THREE.CylinderGeometry(0.08, 0.92, 1, 4, 1).rotateY(Math.PI / 4);
  for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
    const x = monitor[0] + 2.85 + i * 2.82, z = monitor[2] + 2.8 + j * 2.82;
    s.box(p.aluminium, [x - 0.72, x + 0.72, z - 0.72, z + 0.72], crown, crown + 0.22);
    s.shape(pyramid, p.white, x, crown + 0.5, z, [1, 0.56, 1]);
  }
  s.solid(monitor, top, crown);

  // Roof plant: two air handlers, two screened wells with ducts to the monitor, four small units and the south enclosure.
  const unit = p.aluminium, shade = p.spandrel;
  for (const x of [-320.4, -295.4]) {
    s.box(p.white, [x - 1.5, x + 1.5, 789.4, 797.7], top + 0.3, 29.3);
    for (const z of [790.4, 793, 795.6]) s.box(shade, [x - 1.54, x + 1.54, z, z + 1.4], top + 0.7, 28.9);
    s.box(shade, [x - 1.2, x + 1.2, 790, 797], top, top + 0.3);
    s.solid([x - 1.5, x + 1.5, 789.4, 797.7], top, 29.3);
  }
  const well = ([x0, x1, z0, z1]: Rect, high: number, m = p.precast) => {
    for (const r of [[x0, x1, z0, z0 + 0.2], [x0, x1, z1 - 0.2, z1], [x0, x0 + 0.2, z0, z1], [x1 - 0.2, x1, z0, z1]] as Rect[]) s.box(m, r, top, high);
    s.solid([x0, x1, z0, z1], top, high);
  };
  for (const [r, to] of [[[-333, -326, 807.2, 815.7], monitor[0]], [[-289.7, -282.4, 805.9, 814.3], monitor[1]]] as const) {
    well(r, 28.9);
    const [cx, cz] = [(r[0] + r[1]) / 2, (r[2] + r[3]) / 2], side = Math.sign(to - cx), edge = side > 0 ? r[1] : r[0];
    s.box(p.white, [cx - 1.7, cx + 0.3, cz - 2.6, cz + 2.6], top, 28.7);
    s.box(unit, [cx + 0.6, cx + 2.2, cz - 1.4, cz + 1.8], top, 28.5);
    for (const d of [-1.3, 1.1]) s.box(unit, [Math.min(edge, to), Math.max(edge, to), cz + d - 0.4, cz + d + 0.4], top + 0.5, top + 1.1);
  }
  for (const [x, z, w, d] of [[-334.3, 799.3, 5.4, 2.8], [-334.3, 824.3, 5.4, 2.8], [-281.2, 823.9, 5.6, 2.8], [-279.7, 798.4, 2.4, 2.2]] as const) {
    s.box(p.precast, [x - w / 2, x + w / 2, z - d / 2, z + d / 2], top, top + 0.35);
    s.box(p.white, [x - w / 2 + 0.3, x + w / 2 - 0.3, z - d / 2 + 0.3, z + d / 2 - 0.3], top + 0.35, 28.6);
    s.box(shade, [x - w / 2 + 0.6, x, z - d / 2 + 0.27, z + d / 2 - 0.27], top + 0.6, 28.3);
  }
  well([-312.4, -301.3, 828, 838.3], 29.1, shell);
  s.box(p.white, [-312.6, -301.1, 835.2, 838.5], 29.1, 29.3);
  for (const x of [-310.4, -305.8]) s.box(unit, [x, x + 1.1, monitor[3], 828.1], top + 0.4, 28.6);
  s.box(p.white, [-309, -304.6, 830.4, 833], top, 28.7);

  // Paired columns: broad at the foot and leaning in, each under a deep beam with waisted sides.
  const outline = (points: Array<[number, number]>) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const column = new THREE.ExtrudeGeometry(outline([[-1.25, 0], [0.35, 0], [0.35, 1], [-0.45, 1]]), { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
  const beam = new THREE.ExtrudeGeometry(outline([[-0.45, 0], [0.45, 0], [0.3, 0.7], [0.45, 1.45], [-0.45, 1.45], [-0.3, 0.7]]), { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
  const seat = soffit - 0.95;
  for (const [name, e] of Object.entries(s.faces([roof[0] + 3, roof[1] - 3, roof[2] + 3, roof[3] - 3]))) {
    for (const pair of pairs) for (const side of [-2.1, 2.1]) {
      const u = e.length / 2 + pair + side, x = e.a[0] + e.dir[0] * u, z = e.a[1] + e.dir[1] * u;
      const foot = name === 'n' || name === 's' ? terrace : 12.5; // the side columns stand in the sunken areas
      s.shape(column, cast, x, foot, z, [1, seat - foot, 0.78], [0, e.yaw + Math.PI / 2, 0]);
      s.shape(beam, cast, x - e.normal[0] * 0.6, seat, z - e.normal[1] * 0.6, [1, 1, 5.6], [0, e.yaw, 0]);
      s.solid([x - 0.8, x + 0.8, z - 0.8, z + 0.8], foot, soffit);
    }
  }
  // Entrances: orange canopy on the terrace, glass doors below it on the axis.
  const north = s.face('n', hall[2], hall[0], hall[1]), door = north.length / 2 + 8.5;
  s.on(surface(0xc9552f), north, door - 3, door + 3, gallery - 1.2, gallery - 0.35, 0.3, 2.2);
  s.sign('Galbraith Hall', north, door, gallery - 0.78, 0.6, '#f4efe6', 2.56);
  const lower = s.face('n', under[2], under[0], under[1]), axis = lower.length / 2;
  s.on(p.aluminium, lower, axis - 1.7, axis + 1.7, low + 2.5, low + 2.66, 0, 0.3);
  s.on(p.glass, lower, axis - 1.6, axis + 1.6, low, low + 2.5, 0, 0.12);
  for (const k of [-1.65, -0.09, 0.01, 1.57]) s.on(p.aluminium, lower, axis + k, axis + k + 0.08, low, low + 2.5, 0.05, 0.13);
  for (const k of [-0.22, 0.18]) s.on(p.aluminium, lower, axis + k, axis + k + 0.04, low + 0.9, low + 1.4, 0.18, 0.06);

  // Sunken areas beside the lower level, with planted steps against the walls that hold up the walks.
  const leaf = new THREE.IcosahedronGeometry(1, 0), greens = [surface(0x63783f, 'lawn'), surface(0x78864e, 'lawn')];
  const plants = ([x0, x1, z0, z1]: Rect, y: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i * 0.61803 + Math.abs(x0) * 0.37) % 1, (i * 0.7548 + Math.abs(z0) * 0.21) % 1], r = 0.3 + 0.28 * ((i * 0.37) % 1);
      s.shape(leaf, greens[i % 2], x0 + r * 0.8 + (x1 - x0 - r * 1.6) * a, y + r * 0.35, z0 + 0.4 + (z1 - z0 - 0.8) * b, [r, r * 0.8, r]);
    }
  };
  for (const side of [-1, 1]) {
    const outer = side < 0 ? -343.8 : -272.9, inner = side < 0 ? base[0] : base[1], span = (a: number, b: number): [number, number] => [Math.min(a, b), Math.max(a, b)];
    s.box(pit, [...span(outer, inner), 785.6, 850.4], 12.6, 13.58);
    s.solid([...span(outer, inner), 785.6, 850.4], 12.6, 13.58, true);
    s.box(shell, [...span(outer, outer + side * 0.3), 785.4, 850.6], 12.6, 17.05);
    s.solid([...span(outer, outer + side * 0.3), 785.4, 850.6], 12.6, 17.05);
    for (let z = 786; z < 846; z += 9.2) {
      const r: Rect = [...span(outer, outer - side * 1.5), z, z + 8.6];
      s.box(shell, r, 12.8, 14.3);
      s.box(bed, [r[0] + 0.12, r[1] - 0.12, r[2] + 0.12, r[3] - 0.12], 14, 14.36);
      s.solid(r, 12.8, 14.3);
      plants(r, 14.36, 7);
    }
  }

  // Garden forecourt with four planting beds between the walks.
  s.box(pit, [-339.5, -278.5, 761.4, 774.4], 12.5, 13.64);
  s.solid([-339.5, -278.5, 761.4, 773.6], 12, 13.64, true);
  for (const x of [-330.4, -318.2, -305.8, -293.6]) {
    const r: Rect = [x, x + 8.6, 764.2, 772.6];
    s.box(bed, r, 13, 13.8);
    plants(r, 13.8, 26);
  }
  // Short bridges from Ridge Walk (west) and the York walk (east) to the terrace level.
  for (const [outer, inner] of [[-345.6, base[0]], [-269.6, base[1]]]) {
    s.beam(shell, [outer, 16.5, 782.6], [inner, 17.33, 782.6], 3, 0.35);
    s.ramp([outer, 16.67, 782.6], [inner, terrace, 782.6], 3);
    for (const z of [781.2, 784]) s.rail(p.frame, [[outer, 16.67, z], [inner, terrace, z]], 1.05, 5);
  }
  s.solid(base, 11, terrace, true);
  s.solid(hall, terrace, soffit);
  s.solid(roof, soffit, top, true);
  return { colliders: s.finish() };
};
