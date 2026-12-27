import type { FacadeBuilder } from '../facadeKit';
import { box, Build, type Ring } from './kit';

/**
 * Central Research Services: a two-level animal and cage-washing plant with docks on the low west side.
 * Masses, plant and dock come from the aerial and the LiDAR; no photograph shows the walls.
 */
export const researchServices: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p;
  const ring: Ring = [[120.3, 827.9], [142.9, 828.2], [143.7, 889.1], [137.1, 888.9], [137.1, 892.1], [120.9, 892.1]];
  const foot = b.body(p.concretePale, ring, 2.4, { roof: p.roofWhite });
  for (const e of b.edges(ring)) {
    // Tilt-up panels: a plain base course, joints, and a coping.
    b.clad(p.concreteDark, e, foot, Math.min(-6.4, b.ground(...b.at(e, e.length / 2, 1)) + 1.2), 0, e.length, 0.06);
    b.clad(p.concretePale, e, 1.9, 2.8, 0, e.length, 0.2);
    const n = Math.max(1, Math.round(e.length / 6.1)), step = e.length / n;
    for (let i = 1; i < n; i++) b.on(p.concreteDark, e, i * step - 0.03, i * step + 0.03, foot, 1.9, 0, 0.03);
    if (e.length > 15) for (let i = 0; i < n; i++) if (i % 3 !== 2) {
      const u = (i + 0.5) * step;
      b.on(p.frame, e, u - 1.4, u + 1.4, -2.7, -0.9, 0, 0.05);
      b.on(p.glassDark, e, u - 1.3, u + 1.3, -2.6, -1, 0.03, 0.05);
      b.on(p.concretePale, e, u - 1.5, u + 1.5, -0.9, -0.78, 0, 0.4);
    }
  }
  // Raised dock with roller doors, bumpers and a canopy.
  const dock = b.face(ring, 120.6, 860), g = b.ground(118, 860), [dx, dz] = b.at(dock, dock.length / 2, 1.3);
  b.mass(p.concrete, dx, dz, g - 0.8, g + 1.1, 50, 2.6, dock.yaw, true);
  for (let i = 0; i < 6; i++) {
    const u = dock.length / 2 - 21 + i * 8.4;
    b.on(p.steel, dock, u - 1.75, u + 1.75, g + 1.1, g + 4.5, 0, 0.1);
    b.on(p.rib, dock, u - 1.6, u + 1.6, g + 1.1, g + 4.3, 0.06, 0.08);
    for (const o of [-1.1, 1.1]) b.on(p.black, dock, u + o - 0.15, u + o + 0.15, g + 0.5, g + 1, 2.6, 0.12);
  }
  b.on(p.rib, dock, dock.length / 2 - 25, dock.length / 2 + 25, g + 4.9, g + 5.15, 0, 3.6);
  for (let i = 0; i <= 6; i++) { const u = dock.length / 2 - 24.6 + i * 8.2, [x, z] = b.at(dock, u, 0.1), [ox, oz] = b.at(dock, u, 3.4); b.bar(p.rail, [x, g + 6.6, z], [ox, g + 5.15, oz], 0.09); }
  const door = b.face(ring, 143.3, 858), dg = b.ground(145, 858);
  b.doors(door, door.length / 2, dg, 2.6, 2.4, 0.04);
  b.on(p.steel, door, door.length / 2 - 2, door.length / 2 + 2, dg + 2.8, dg + 2.95, 0, 1.6);
  b.sign('Central Research Services Facility', door, door.length / 2, dg + 3.5, 0.5, '#4b4a48', 0.06);
  // Screened air handling along the east half, exhaust stacks and a lower roof over the south end.
  b.plant(p.rib, box(131.6, 142, 834, 860), 2.4, 2.2);
  for (const [x, z, w, d, h] of [[136.6, 866, 6, 6.4, 3.2], [137, 875, 7, 5, 2.4], [126, 846, 2.6, 4, 1.5], [126.4, 870, 3, 3, 1.7]] as const) b.box(p.unit, x, z, 2.4, 2.4 + h, w, d);
  for (let i = 0; i < 5; i++) b.cylinder(p.aluminium, 132.6 + i * 1.9, 882, 2.4, 6, 0.4, 0.32);
  b.box(p.rib, 128.6, 890.4, 3.3, 3.45, 17, 3.6);
  return b.done();
};
