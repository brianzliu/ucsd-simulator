import * as THREE from 'three';
import type { FacadeBuilder } from '../facadeKit';
import { palette, surface } from './palette';
import { bays, Site, type Rect } from './site';

/**
 * Galbraith Hall (1965). A coffered roof slab on paired battered columns shelters two glazed storeys,
 * raised on a glazed lower level whose roof is the terrace facing Revelle Plaza. Levels are from lidar.
 */
export const galbraithHall: FacadeBuilder = (context) => {
  const s = Site.of(context), p = palette(context.materials);
  const shell = surface(0xd6cbb6), pit = surface(0xb0a690);
  const [low, terrace, gallery, soffit, top] = [13.5, 17.5, 21.6, 25.9, 27.2];
  const roof: Rect = [-341.7, -279, 779, 842], base: Rect = [-336.2, -284.5, 773.2, 847.8], hall: Rect = [-335.4, -285.3, 785.4, 835.6];

  // Lower level: dark glazing between slim piers, under the terrace slab.
  s.box(p.darkGlass, [base[0] + 0.9, base[1] - 0.9, base[2] + 0.9, base[3] - 0.9], 11, terrace - 0.6);
  s.box(shell, base, terrace - 0.7, terrace);
  for (const e of Object.values(s.faces([base[0] + 0.9, base[1] - 0.9, base[2] + 0.9, base[3] - 0.9]))) {
    s.on(shell, e, 0, e.length, 11, low + 0.35, 0, 0.12);
    for (const [u] of bays(e.length, 1.45)) s.on(p.frame, e, u, u + 0.06, low, terrace - 0.7, 0, 0.09);
    for (const c of [-21, -12.6, -4.2, 4.2, 12.6, 21]) s.on(shell, e, e.length / 2 + c - 0.25, e.length / 2 + c + 0.25, 11, terrace - 0.7, 0, 0.6);
  }
  s.rail(p.frame, [[base[0], terrace, 780.8], [base[0], terrace, base[2]], [base[1], terrace, base[2]], [base[1], terrace, 780.8]], 1.05, 5);

  // Upper hall: two storeys of glass with a railed gallery between them.
  s.box(p.glass, [hall[0] + 0.2, hall[1] - 0.2, hall[2] + 0.2, hall[3] - 0.2], terrace, soffit);
  for (const [name, e] of Object.entries(s.faces(hall))) {
    s.on(shell, e, -1.6, e.length + 1.6, gallery - 0.45, gallery, -0.2, 1.8);
    s.on(shell, e, 0, e.length, soffit - 1.15, soffit, -0.2, 0.25);
    s.on(p.frame, e, -1.6, e.length + 1.6, gallery + 1, gallery + 1.06, 1.52, 0.06);
    for (const [u] of bays(e.length + 3.2, 0.34)) s.on(p.frame, e, u - 1.6, u - 1.57, gallery, gallery + 1, 1.53, 0.03);
    for (const [u] of bays(e.length, 1.7)) s.on(p.frame, e, u, u + 0.07, terrace, soffit - 1, -0.2, 0.28);
    for (const [u] of [...bays(e.length, 8.35), [e.length - 0.5, 0]]) s.on(shell, e, u, u + 0.5, terrace, soffit, -0.2, 0.4);
    if (name === 'e' || name === 'w') for (const u of [4, 38]) s.on(shell, e, u, u + 8, terrace, gallery - 0.4, -0.2, 0.32);
  }

  // Roof slab, coffered overhang and rooftop monitor with its grid of skylights.
  s.box(shell, roof, soffit + 0.75, top);
  s.box(p.gravel, [roof[0] + 0.5, roof[1] - 0.5, roof[2] + 0.5, roof[3] - 0.5], top, top + 0.02);
  for (const e of Object.values(s.faces(roof))) {
    s.on(shell, e, 0, e.length, soffit + 0.35, top, -0.5, 0.55);
    for (const d of [2.1, 3.7, 5.3]) s.on(shell, e, 0, e.length, soffit + 0.35, soffit + 0.8, -d - 0.15, 0.3);
    for (const [u] of bays(e.length, 1.6)) s.on(shell, e, u - 0.15, u + 0.15, soffit + 0.35, soffit + 0.8, -6, 5.6);
  }
  s.box(shell, [-324.3, -296.2, 795.8, 824], top, 29.7);
  for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) s.box(p.white, [-322.4 + i * 2.8, -321 + i * 2.8, 797.5 + j * 2.8, 798.9 + j * 2.8], 29.7, 30.1);
  for (const r of [[-334, -328, 805, 814], [-292, -285, 804, 813], [-315, -303, 829, 838], [-324, -320.8, 787, 795], [-299.4, -296, 787, 795]] as const) s.box(shell, r, top, 29.2);

  // Paired columns: broad at the foot, leaning in, with a haunch carrying the roof edge.
  const profile = new THREE.Shape([[-1.25, 0], [0.35, 0], [0.35, 1], [-0.45, 1]].map(([x, y]) => new THREE.Vector2(x, y)));
  const column = new THREE.ExtrudeGeometry(profile, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
  for (const e of Object.values(s.faces([roof[0] + 3, roof[1] - 3, roof[2] + 3, roof[3] - 3]))) {
    for (const pair of [-17, 0, 17]) for (const side of [-2.1, 2.1]) {
      const u = e.length / 2 + pair + side, x = e.a[0] + e.dir[0] * u, z = e.a[1] + e.dir[1] * u;
      const foot = Math.abs(e.normal[1]) > 0.5 ? terrace : 12.5; // the side columns stand in the sunken areas
      s.shape(column, shell, x, foot, z, [1, soffit - foot, 0.72], [0, e.yaw + Math.PI / 2, 0]);
      s.beam(shell, [x - e.normal[0] * 2.6, soffit - 0.1, z - e.normal[1] * 2.6], [x + e.normal[0] * 2.7, soffit + 0.55, z + e.normal[1] * 2.7], 0.72, 0.95);
      s.solid([x - 0.8, x + 0.8, z - 0.8, z + 0.8], foot, soffit);
    }
  }
  // Entrances: orange canopy on the terrace, glass doors below it on the axis.
  const north = s.face('n', hall[2], hall[0], hall[1]), door = north.length / 2 + 8.5;
  s.on(surface(0xc9552f), north, door - 3, door + 3, gallery - 1.2, gallery - 0.35, 0.3, 2.2);
  s.sign('Galbraith Hall', north, door, gallery - 0.78, 0.6, '#f4efe6', 2.56);
  const lower = s.face('n', base[2] + 0.9, base[0], base[1]);
  s.on(p.aluminium, lower, lower.length / 2 - 1.6, lower.length / 2 + 1.6, low + 2.5, low + 2.62, 0, 0.25);
  for (const k of [-1.6, -0.05, 1.5]) s.on(p.aluminium, lower, lower.length / 2 + k, lower.length / 2 + k + 0.1, low, low + 2.5, 0.05, 0.12);

  // Garden forecourt with four planting beds between the walks.
  s.box(pit, [-340.5, -279.5, 761.4, 774.2], 12.5, 13.64);
  s.solid([-340.5, -279.5, 761.4, 773.4], 12, 13.64, true);
  const leaf = new THREE.IcosahedronGeometry(1, 0), green = surface(0x63783f, 'lawn'), soil = surface(0x6f5a42, 'mulch');
  for (const x of [-331.8, -319.7, -307.5, -295.4]) {
    s.box(soil, [x, x + 9.4, 764.2, 773], 13, 13.86);
    for (let i = 0; i < 16; i++) {
      const [a, b] = [(i * 0.61803 + x) % 1 + 1, (i * 0.7548) % 1], r = 0.35 + 0.25 * b;
      s.shape(leaf, green, x + 0.5 + 8.4 * (a % 1), 13.92, 764.8 + 7.4 * b, [r, r * 0.8, r]);
    }
  }
  // Short bridges from Ridge Walk (west) and the York walk (east) to the terrace level.
  for (const [outer, inner] of [[-345.6, base[0]], [-267.5, base[1]]]) {
    s.beam(shell, [outer, 16.5, 782.6], [inner, 17.33, 782.6], 3, 0.35);
    s.ramp([outer, 16.67, 782.6], [inner, terrace, 782.6], 3);
    for (const z of [781.2, 784]) s.rail(p.frame, [[outer, 16.67, z], [inner, terrace, z]], 1.05, 5);
  }
  s.solid([base[0], base[1], base[2], base[3]], 11, terrace, true);
  s.solid(hall, terrace, soffit);
  s.solid(roof, soffit, top, true);
  return { colliders: s.finish() };
};
