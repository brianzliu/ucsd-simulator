import type { FacadeBuilder } from '../facadeKit';
import { bays, insetRing } from '../revelle/site';
import { arc, CentralSite, lined, ringOf, surface, type Rect, type Vec3 } from './kit';

const FLOOR = 16.4, EAVE = 19.4, LOW_RIDGE = 22.6, HIGH_RIDGE = 26.1;

/** Green Faculty Club (Mosher, 1988): low plaster walls under big standing-seam hips, around a trellised court. */
export const facultyClub: FacadeBuilder = (context) => {
  const s = CentralSite.on(context), c = s.c, m = context.materials;
  const plaster = lined(m, 0xb3a48e, { pitch: 0.3, line: 0.2 }), metal = m.plain(0x8f8d83, 0.5, 0.3), rib = m.plain(0xa9a79c, 0.5, 0.3), fascia = m.plain(0x524b45, 0.7), wood = m.plain(0x8d7356, 0.85), sky = m.plain(0xcfd3c6, 0.25, 0.1);
  const walls = (r: Rect, top = EAVE) => { const foot = s.foot(r); s.box(plaster, r, foot, top); s.solid(r, foot, top); };
  const WEST: Rect = [-200.4, -187.6, 196.3, 237.8], LINK: Rect = [-197, -170, 222.4, 241.2], HALL: Rect = [-176.8, -162.2, 185, 247.2], EAST: Rect = [-162.2, -155.8, 203, 226.2], SOUTH_EAST: Rect = [-162.2, -155.2, 233, 247.2], KITCHEN: Rect = [-162.2, -155.6, 192.4, 201.6];
  for (const r of [WEST, LINK, HALL]) walls(r);
  for (const r of [EAST, SOUTH_EAST, KITCHEN]) {
    walls(r, EAVE - 0.1);
    s.box(plaster, [r[0], r[1] + 0.3, r[2] - 0.3, r[3] + 0.3], EAVE - 0.1, EAVE + 0.3);
    s.box(c.roof, [r[0], r[1], r[2], r[3]], EAVE + 0.3, EAVE + 0.33);
  }
  for (const z of [208, 219]) s.unit([-161, -156.6, z - 1.4, z + 1.4], EAVE + 0.3, 1);

  // Hipped roofs. Corners run a→b along the eave, then back along the ridge.
  const slope = (a: Vec3, b: Vec3, b2: Vec3, a2: Vec3) => {
    s.seamRoof(metal, rib, a, b, b2, a2, 0.62);
    s.beam(fascia, [a[0], a[1] - 0.18, a[2]], [b[0], b[1] - 0.18, b[2]], 0.1, 0.34);
  };
  const hip = (x0: number, x1: number, z0: number, z1: number, x: number, za: number, zb: number, y: number, east = EAVE) => {
    const [north, south]: Vec3[] = [[x, y, za], [x, y, zb]], w = EAVE;
    slope([x0, w, z1], [x0, w, z0], north, south);
    slope([x1, east, z0], [x1, east, z1], south, north);
    slope([x0, w, z0], [x1, w, z0], north, north);
    slope([x1, w, z1], [x0, w, z1], south, south);
  };
  hip(-201.6, -186.6, 195.2, 239, -194, 200, 232, LOW_RIDGE);
  hip(-178.2, -160.8, 183.8, 249, -168.4, 191, 236.6, HIGH_RIDGE);
  slope([-172, EAVE, 242.6], [-198, EAVE, 242.6], [-194, LOW_RIDGE, 230.4], [-171, LOW_RIDGE, 230.4]);
  slope([-190, EAVE, 221.4], [-176, EAVE, 221.4], [-171, LOW_RIDGE, 230.4], [-194, LOW_RIDGE, 230.4]);
  // Ridge skylights.
  const pane = (x0: number, y0: number, x1: number, y1: number, z0: number, z1: number) => {
    s.plate(sky, [[x0, y0, z0], [x1, y1, z0], [x1, y1, z1], [x0, y0, z1]], 0.1);
    for (const [z] of [...bays(z1 - z0, 1.6), [z1 - z0]]) s.beam(fascia, [x0, y0 + 0.02, z0 + z], [x1, y1 + 0.02, z0 + z], 0.05, 0.06);
  };
  const fall = (HIGH_RIDGE - EAVE) / 9.8, steep = (HIGH_RIDGE - EAVE) / 7.6;
  pane(-171.4, HIGH_RIDGE + 0.14 - 3 * fall, -168.4, HIGH_RIDGE + 0.14, 200, 236);
  pane(-166.8, HIGH_RIDGE + 0.14 - 1.6 * steep, -168.4, HIGH_RIDGE + 0.14, 200, 236);
  pane(-196, LOW_RIDGE - 0.72, -194, LOW_RIDGE + 0.14, 205, 221);

  // South entrance porch under its own small hip, with the club name on the beam.
  slope([-186.6, EAVE - 0.35, 245.6], [-197.4, EAVE - 0.35, 245.6], [-194.4, EAVE + 1.7, 238.5], [-189.6, EAVE + 1.7, 238.5]);
  slope([-197.4, EAVE - 0.35, 245.6], [-197.4, EAVE - 0.35, 238], [-194.4, EAVE + 1.7, 238.5], [-194.4, EAVE + 1.7, 238.5]);
  slope([-186.6, EAVE - 0.35, 238], [-186.6, EAVE - 0.35, 245.6], [-189.6, EAVE + 1.7, 238.5], [-189.6, EAVE + 1.7, 238.5]);
  s.box(m.plain(0xb79f7c, 0.85), [-196.8, -187.2, 245, 245.5], EAVE - 1.1, EAVE - 0.55);
  s.sign('GREEN FACULTY CLUB', s.face('s', 245.5, -196.8, -187.2), 4.8, EAVE - 0.83, 0.38, '#2f2a25', 0.03);
  for (const x of [-196.6, -187.4]) {
    s.box(plaster, [x - 0.3, x + 0.3, 244.3, 244.95], s.ground(x, 245) - 0.6, EAVE - 0.5);
    s.solid([x - 0.3, x + 0.3, 244.3, 244.95], FLOOR - 1, EAVE - 0.5);
  }
  const porch = s.face('s', 241.2, -197, -170), entrance = 5.2, sill = s.ground(-191.8, 242) + 0.05;
  s.glazing(porch, entrance - 3.4, entrance + 3.4, sill, EAVE - 0.5, { frame: wood, glass: c.darkGlass, bay: 1.1, rows: 2 });
  s.door(porch, entrance, sill, wood, 2.2, 0.12);
  s.drape(c.brick, [-197, -187, 241.2, 246.5]);

  // Dining room glazing between timber piers, facing the south terrace and the grove.
  const glazed = (side: 's' | 'e' | 'w', at: number, lo: number, hi: number, pitch = 2.6) => {
    const e = s.face(side, at, lo, hi);
    for (const [u0, u1] of bays(e.length, pitch)) {
      const x = e.a[0] + e.dir[0] * (u0 + u1) / 2 + e.normal[0], z = e.a[1] + e.dir[1] * (u0 + u1) / 2 + e.normal[1];
      const y = Math.max(FLOOR, s.ground(x, z));
      s.glazing(e, u0 + 0.35, u1 - 0.35, y + 0.35, EAVE - 0.45, { frame: wood, glass: c.darkGlass, bay: 1, rows: 1 });
    }
  };
  glazed('s', 247.2, -176, -163);
  glazed('s', 247.2, -162, -155.6);
  glazed('w', -176.8, 198.5, 221);
  glazed('e', -187.6, 198.5, 221);
  glazed('e', -155.8, 205, 225, 4);
  glazed('w', -200.4, 200, 236, 5.2);
  s.box(plaster, [-187.6, -176.8, 221.2, 222.4], FLOOR - 0.8, EAVE);

  // Timber trellis over the dining court.
  s.drape(surface(0xb4a48c), [-188, -176.6, 185, 222]);
  for (const x of [-186.6, -183.6, -180.6, -177.8]) {
    s.box(wood, [x - 0.12, x + 0.12, 198.4, 221.2], EAVE - 0.35, EAVE - 0.05);
    for (const [z] of [...bays(20.4, 5.1), [20.4]]) {
      const pz = 199.4 + z;
      s.box(wood, [x - 0.13, x + 0.13, pz - 0.13, pz + 0.13], FLOOR - 0.5, EAVE - 0.3);
      s.solid([x - 0.15, x + 0.15, pz - 0.15, pz + 0.15], FLOOR - 0.5, EAVE - 0.3);
    }
  }
  for (const [z] of bays(22.8, 0.42)) s.box(wood, [-187.4, -177, 198.4 + z, 198.4 + z + 0.13], EAVE - 0.05, EAVE + 0.09);

  // Atkinson Pavilion: gabled hall inside a curved screen wall.
  const curve = arc(-182.4, 182.7, 17.9, Math.PI * 0.82, Math.PI * 2.03, 26);
  const pavilion = ringOf([...curve, [-164.4, 185], [-176.8, 185], [-188.8, 185], [-189.2, 192]]), top = FLOOR + 3.9;
  const foot = s.footOf(pavilion);
  s.mass(plaster, pavilion, foot, top);
  s.mass(c.roof, insetRing(pavilion, 0.4), top, top + 0.03);
  s.solidRing(pavilion, foot, top);
  curve.slice(1).forEach((b, i) => {
    const e = s.edge(b, curve[i]);
    s.on(plaster, e, -0.03, e.length + 0.03, foot, top + 0.9, 0, 0.35);
    s.on(fascia, e, -0.03, e.length + 0.03, top + 0.9, top + 0.98, -0.03, 0.41);
  });
  const gable: Rect = [-189.6, -175.2, 167.4, 184.8], ge = top + 0.5, gr = top + 2.9, gx = -182.4;
  s.box(plaster, gable, top - 0.2, ge);
  slope([gable[0] - 0.6, ge, 185.4], [gable[0] - 0.6, ge, 166.8], [gx, gr, 166.8], [gx, gr, 185.4]);
  slope([gable[1] + 0.6, ge, 166.8], [gable[1] + 0.6, ge, 185.4], [gx, gr, 185.4], [gx, gr, 166.8]);
  for (const z of [167.5, 184.6]) for (let k = 0; k < 6; k++) {
    const half = 7.1 * (1 - k / 6);
    s.box(plaster, [gx - half, gx + half, z - 0.1, z + 0.1], ge + (gr - ge) * k / 6 - 0.1, ge + (gr - ge) * (k + 0.9) / 6 - 0.1);
  }
  const patio = s.face('s', 185, -188.6, -176.9);
  s.glazing(patio, 0.6, 11, FLOOR + 0.1, FLOOR + 3.2, { frame: wood, glass: c.darkGlass, bay: 1.3, rows: 2 });
  s.unit([-173.8, -168, 176.4, 182], top, 1.4);
  return { colliders: s.finish() };
};

