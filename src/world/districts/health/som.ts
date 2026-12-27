import type { FacadeBuilder } from '../facadeKit';
import { box, Build, type Ring } from './kit';

/** Central Research Services: plain two-level service building with docks on the low side. */
export const researchServices: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p;
  const ring: Ring = [[120.3, 827.9], [142.9, 828.2], [143.7, 889.1], [137.1, 888.9], [137.1, 892.1], [120.9, 892.1]];
  b.body(p.plaster, ring, 2.4, { roof: p.roofWhite });
  for (const e of b.edges(ring)) {
    b.clad(p.concretePale, e, 1.9, 2.8, 0, e.length, 0.2);
    if (e.length > 15) for (let u = 4; u < e.length - 4; u += 6.4) b.on(p.glassDark, e, u, u + 2.6, -2.6, -1, 0, 0.05);
  }
  const dock = b.face(ring, 120.6, 860), g = b.ground(118, 860);
  for (let i = 0; i < 6; i++) b.on(p.rib, dock, 8 + i * 8.4, 12 + i * 8.4, g + 0.9, g + 4.4, 0, 0.08);
  b.on(p.steel, dock, 5, dock.length - 6, g + 4.9, g + 5.2, 0, 3.4);
  const door = b.face(ring, 143.3, 858);
  b.doors(door, door.length / 2, b.ground(145, 858), 2.6, 2.4, 0.04);
  b.plant(p.unit, box(131, 142, 834, 884), 2.4, 3.2);
  return b.done();
};
