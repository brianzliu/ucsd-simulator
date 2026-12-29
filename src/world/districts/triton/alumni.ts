import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { orientRing } from '../facadeKit';
import { Site, offsetRing } from '../sio/kit';
import { doors } from '../central/shell';
import { airHandler, circle, drum, onCircle, palette, run, UP } from './kit';
import { BLADE, buildMediaMesh, DRUM_CENTRE, DRUM_GRADE, VEIL } from './mediaMesh';

const GRADE = DRUM_GRADE;
const y = (h: number) => UP + GRADE + h;
const C = DRUM_CENTRE, RAD = Math.PI / 180;
const FLOORS = [5.6, 10, 14.1, 18.2, 22.4] as const;
const TERRACE = 22.4, PENTHOUSE = 29.2;

/** Where two circles overlap: the penthouse is the drum cut by a second circle further west. */
function lens(r: number, west: PlanPoint, w: number): PlanPoint[] {
  const inside = (p: PlanPoint, c: PlanPoint, q: number) => Math.hypot(p[0] - c[0], p[1] - c[1]) <= q + 1e-6;
  const points = [...circle(C, r, 72).filter((p) => inside(p, west, w)), ...circle(west, w, 72).filter((p) => inside(p, C, r))];
  const cx = points.reduce((a, p) => a + p[0], 0) / points.length, cz = points.reduce((a, p) => a + p[1], 0) / points.length;
  return orientRing(points.sort((a, b) => Math.atan2(a[1] - cz, a[0] - cx) - Math.atan2(b[1] - cz, b[0] - cx)));
}

export const alumni: FacadeBuilder = (context) => {
  const s = Site.facade(context), p = palette(s.m), foot = y(-1.6), all = Math.PI * 2;
  // Drum: clear glass at the ground, tinted glass between dark floor edges above, ribbed metal behind the west sheet.
  s.prism(p.glassDark, circle(C, 12.1), foot, y(5));
  s.prism(p.glassBlue, circle(C, 12.7), y(4.6), y(TERRACE - 0.1));
  s.prism(p.blackPanel, circle(C, 13), y(4.5), y(5.2));
  for (const h of FLOORS.slice(1, 4)) drum(s, p.blackPanel, C, 12.8, y(h - 0.45), y(h + 0.35), VEIL.from, VEIL.to);
  drum(s, p.blackRib, C, 12.95, foot, y(PENTHOUSE), BLADE.from - 0.05, VEIL.from + 0.02);
  for (let a = BLADE.from - 0.05; a < VEIL.from; a += 0.055) { const [x, z] = onCircle(C, 12.97, a); s.box(p.blackPanel, x, z, foot, y(PENTHOUSE), 0.12, 0.1, a); }
  for (let i = 0; i < 50; i++) {
    const a = i / 50 * all, west = a > VEIL.to && a < all + VEIL.from;
    if (west) continue;
    const [x, z] = onCircle(C, 12.72, a), [gx, gz] = onCircle(C, 12.14, a);
    s.box(p.mullion, x, z, y(5.2), y(TERRACE), 0.08, 0.16, a); s.box(p.mullion, gx, gz, foot, y(4.5), 0.08, 0.14, a);
  }
  for (const h of [0.1, 2.7]) drum(s, p.mullion, C, 12.17, y(h - 0.05), y(h + 0.05), VEIL.from, VEIL.to);
  s.collideRing(circle(C, 12.4, 24), foot, y(TERRACE));

  // Sixth-floor terrace on the east side and the ribbed penthouse beside it.
  s.prism(p.slab, circle(C, 13.05), y(TERRACE - 0.35), y(TERRACE));
  s.deck(circle(C, 13, 24), y(TERRACE - 0.4), y(TERRACE), 1.6);
  const pent = lens(12.8, [136.2, 333], 12);
  s.prism(p.glassDark, offsetRing(pent, -1), y(TERRACE), y(25.7));
  s.prism(p.blackRib, pent, y(25.6), y(PENTHOUSE));
  s.prism(p.roofWhite, offsetRing(pent, -0.35), y(PENTHOUSE - 0.1), y(PENTHOUSE + 0.02));
  s.collideRing(offsetRing(pent, -1), y(TERRACE), y(PENTHOUSE));
  for (let i = 0; i < pent.length; i++) {
    const [x, z] = pent[i], a = Math.atan2(x - 136.2, z - 333);
    if (x > C[0] - 1) { s.box(p.blackPanel, x, z, y(25.6), y(PENTHOUSE), 0.1, 0.1, a); s.box(p.mullion, x - Math.sin(a) * 1.02, z - Math.cos(a) * 1.02, y(TERRACE), y(25.6), 0.08, 0.12, a); }
  }
  airHandler(s, p, (u, v) => [135.2 + v, 333.4 + u], Math.PI / 2, y(PENTHOUSE), 9, 3);
  for (const [deg, r, high] of [[60, 11.2, 0.74], [85, 11, 1.02], [104, 11.3, 0.74], [122, 11, 0.74]] as const) {
    const [x, z] = onCircle(C, r, deg * RAD);
    s.box(high > 1 ? p.dark : p.lime, x, z, y(TERRACE + high - 0.05), y(TERRACE + high), 0.8, 0.8, deg * RAD);
    s.box(p.dark, x, z, y(TERRACE), y(TERRACE + high - 0.05), 0.1, 0.1);
    for (const k of [-1, 1]) { const q = onCircle([x, z], 0.75, deg * RAD + k * 1.57); s.box(p.charcoal, q[0], q[1], y(TERRACE + high * 0.6 - 0.04), y(TERRACE + high * 0.6), 0.44, 0.44, deg * RAD); s.box(p.charcoal, q[0], q[1], y(TERRACE), y(TERRACE + high * 0.6), 0.32, 0.05, deg * RAD); }
  }

  // The sheets hang clear of the drum on pale posts and hoops.
  for (const v of [VEIL, BLADE]) {
    const n = Math.round((v.to - v.from) / 0.142), step = (v.to - v.from) / n, tall = v === BLADE;
    const hoops = [v.low + 0.05, ...FLOORS.slice(tall ? 1 : 0).map((h) => h + 0.2), ...tall ? [26] : [], v.high - 0.06].filter((h) => h >= v.low);
    for (let i = 0; i <= n; i++) {
      const a = v.from + step * i, [x, z] = onCircle(C, v.r, a);
      s.box(p.veilSteel, x, z, y(v.low), y(v.high), 0.09, 0.16, a);
      if (i === n) continue;
      const [bx, bz] = onCircle(C, v.r, a + step);
      hoops.forEach((h, k) => { const w = k === 0 || k === hoops.length - 1 ? 0.18 : 0.1; s.beam(p.veilSteel, [x, y(h), z], [bx, y(h), bz], w, w); });
      if (i % 4 === 2) for (const h of FLOORS) if (h > v.low) { const [ix, iz] = onCircle(C, 12.7, a); s.beam(p.veilSteel, [ix, y(h - 0.1), iz], [x, y(h - 0.1), z], 0.1); }
    }
    // Heavier portal frames where the sheet rises above the terrace.
    if (!tall) for (const deg of [20, 62, 104, 146]) { const a = deg * RAD, [x, z] = onCircle(C, v.r - 0.2, a), [ix, iz] = onCircle(C, v.r - 1.9, a); s.box(p.veilSteel, x, z, y(TERRACE), y(v.high), 0.26, 0.3, a); s.beam(p.veilSteel, [x, y(v.high - 0.15), z], [ix, y(v.high - 0.15), iz], 0.26, 0.3); if (deg === 62 || deg === 104) s.box(p.veilSteel, ix, iz, y(TERRACE), y(v.high), 0.26, 0.3, a); }
  }
  // Hung on them is the LED media mesh.
  const mesh = buildMediaMesh();
  mesh.position.set(C[0] - context.origin.x, GRADE - context.baseY, C[1] - context.origin.z);
  s.batch.add(mesh);

  // Doors on the plaza side.
  const south = run([C[0] - 3, C[1] + 12.02], [C[0] + 3, C[1] + 12.02]);
  s.onEdge(p.mullion, south, 0.9, 5.9, y(-0.05), y(3.1), 0, 0.14);
  doors(s, p.dark, p.glassDark, south, 2.2, y(0.03), 2, 2.5, 0.15);
  doors(s, p.dark, p.glassDark, south, 4.6, y(0.03), 2, 2.5, 0.15);
  for (let i = 0; i < 9; i++) { const [x, z] = onCircle(C, 13.45, (-10 + i * 12) * RAD); s.column(p.lamp, x, z, y(4.48), y(4.52), 0.16); }
  return s.finish();
};
