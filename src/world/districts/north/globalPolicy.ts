import { edgesOf, orientRing, type DistrictMaterials, type FacadeBuilder, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { groundAsl, Site, type Vec3 } from '../sio/kit';
import { block, box4, edgeNear, faces, on, pane, up, type Ring, type WallLook } from './kit';


/** Robinson complex: pale stone-faced block scored with thin grey courses, teal glass and exposed steel stairs. */
function stoneLook(s: Site): WallLook {
  const { m } = s;
  return {
    wall: s.pattern('panels', 0xcfc6b4), frame: m.plain(0xa9b3b2, 0.5, 0.35), glass: pane(s, 0x6fa39c, 0xffe0a0), dark: m.plain(0x303436, 0.7), metal: m.plain(0xb9b4a8, 0.5, 0.25), roof: s.tone(0xa9a297), parapet: 0.35,
    cells: {
      q: { width: 1, gap: 1.35, sill: 1, head: 2.3 }, w: { width: 1.5, gap: 1.6, sill: 0.9, head: 0.9, cols: 1, rows: 2 }, W: { width: 2.6, gap: 1.9, sill: 0.5, head: 0.6, cols: 2, rows: 2 },
      G: { width: 3.4, gap: 0.5, sill: 0.05, head: 0.7, cols: 3, rows: 3 }, D: { width: 2.2, gap: 1.4, sill: 0.02, head: 1.3, cols: 2, rows: 2, kind: 'door' },
    },
    bands: { material: m.plain(0x8e8f8c, 0.85), lines: [[-0.05, 0.05], [-0.75, -0.67]], top: [[-0.65, -0.55], [-1.35, -1.25], [-2.05, -1.95]] },
  };
}

/** Round window with a dark reveal. */
function porthole(s: Site, look: WallLook, e: FacadeEdge, u: number, y: number, r: number) {
  const disc = (radius: number, out: number): Vec3[] => Array.from({ length: 18 }, (_, i) => { const a = i * Math.PI / 9, [x, z] = on(e, u + Math.cos(a) * radius, out); return [x, up(y) + Math.sin(a) * radius, z]; });
  s.faces(look.metal, [disc(r + 0.09, 0.03)]); s.faces(look.glass, [disc(r, 0.05)]);
}

/** Classroom and library wing: a long wedge with a glazed prow facing Ridge Walk. */
export const policyLibrary: FacadeBuilder = (context) => {
  const s = Site.facade(context), look = stoneLook(s), floors = [17.1, 21.2], roof = 25.3;
  const ring: Ring = [[-342.6, -340.5], [-336.5, -335], [-327.9, -335.4], [-316.2, -323.8], [-313.6, -323.9], [-289.6, -300.3], [-289.6, -296.4], [-322.4, -296.2], [-350.3, -323.4], [-345, -323.5], [-345, -325.2], [-357, -325.3]];
  block(s, look, ring, floors, roof, (e, i) => {
    if (e.length < 6) return '';
    if (faces(e) === 'w' || e.normal[0] < -0.5) return i ? 'w.w' : 'W.';
    return faces(e) === 's' ? (i ? 'w.' : 'w..') : i ? '' : 'q';
  }, { depth: 0.45 });
  const long = edgeNear(ring, -301.6, -312.1);
  for (let k = 0; k < 5; k++) porthole(s, look, long, long.length * 0.42 + k * 2.7, 23.4, 0.52);
  // Glass tower at the point.
  const tip: Ring = [[-285.4, -296.3], [-289.8, -296.3], [-289.8, -300.6]];
  s.prism(look.glass, orientRing(tip), up(18), up(25.9));
  for (const y of [20.1, 22.6, 23, 25.8]) s.band(look.frame, orientRing(tip), up(y), up(y + 0.12), -0.02, 0.1);
  for (const e of edgesOf(orientRing(tip))) for (let i = 0; i <= 3; i++) s.onEdge(look.frame, e, e.length * i / 3 - 0.05, e.length * i / 3 + 0.05, up(18.5), up(25.9), 0, 0.1);
  s.collideRing(orientRing(tip), up(17), up(26));
  const [tx, tz] = on(long, long.length - 5.4, 0.06), near = on(long, 5.4, 0.06), pick = Math.hypot(tx + 289, tz + 300) < Math.hypot(near[0] + 289, near[1] + 300) ? [tx, tz] : near;
  s.text('School of\nGlobal Policy and Strategy', pick[0], up(24.4), pick[1], long.yaw, 0.52, '#3f4243');
  // Low ridge of rooflights along the older seam.
  s.box(look.metal, -330, -325, up(roof), up(25.75), 34, 1.6);
  return s.finish();
};

/** Faculty offices: a three-storey diagonal bar, its west pavilion and the glazed link to the east. */
export const policyOffices: FacadeBuilder = (context) => {
  const s = Site.facade(context), look = stoneLook(s);
  const bar: Ring = [[-341.7, -380.5], [-334.9, -380.8], [-310.5, -406.1], [-307, -402.7], [-305.2, -402.7], [-305.3, -407.6], [-295.8, -407.7], [-291.2, -404.8], [-290.3, -397], [-303.6, -397], [-328, -371.4], [-332.3, -366.8], [-341.4, -375.3]];
  block(s, look, bar, [18.4, 22.4, 26.5], 30.7, (e, i) => e.length < 5 ? '' : e.length > 25 ? (i ? 'WwWw' : 'GwW') : i ? 'W' : '', { depth: 0.45 });
  block(s, look, [[-350.3, -366], [-341.4, -375.3], [-336.5, -370.1], [-342.4, -363.8]], [16.5, 20.7], 24.9, (e) => e.length > 7 ? 'w' : '', { depth: 0.45 });
  block(s, look, [[-357.8, -365.9], [-342.4, -365.8], [-342.3, -348.1], [-357.6, -348]], [16.6, 20.9], 25.3, (e, i) => faces(e) === 'e' ? (i ? 'w' : 'GDG') : i ? 'w' : 'W', { depth: 0.45 });
  block(s, look, box4(-299.9, -397, -293.2, -378.2), [20.6], 25, () => 'G', { depth: 0.3 });
  block(s, look, [[-303.1, -378.1], [-290.4, -378.2], [-290.4, -370.3], [-303.1, -366.5]], [20.9], 26.4, (e) => faces(e) === 'e' ? 'G' : faces(e) === 's' ? 'GG' : 'w', { depth: 0.4 });
  // Open steel stair in the angle of the court, as photographed.
  const c = Math.SQRT1_2, at = (a: number, b: number): PlanPoint => [-329.6 + a * c + b * c, -367.4 - a * c + b * c];
  const conc = s.tone(0xbab2a2), pipe = look.metal;
  for (const [i, y] of [22.4, 26.5].entries()) {
    const ring = orientRing([at(0, 0), at(6.4, 0), at(6.4, 2.6), at(0, 2.6)]);
    s.prism(conc, ring, up(y - 0.3), up(y)); s.deck(ring, up(y - 0.3), up(y));
    s.rail([at(0, 0), at(0, 2.6), at(6.4, 2.6), at(6.4, 0)].map(([x, z]) => [x, up(y), z] as Vec3), pipe, { rails: 4, size: 0.07 });
    const low = i ? 22.4 : 19.9, a = at(i ? 0.6 : 7, 3.4), b = at(i ? 6.2 : 0.8, 3.4);
    s.stairs(conc, [a[0], up(low), a[1]], [b[0], up(y), b[1]], 1.4, 0.17, 0.2);
    for (const side of [2.72, 4.08]) { const p = at(i ? 0.6 : 7, side), q = at(i ? 6.2 : 0.8, side); s.rail([[p[0], up(low), p[1]], [q[0], up(y), q[1]]], pipe, { rails: 3, size: 0.06 }); }
  }
  for (const [a, b] of [[0.3, 2.4], [6.1, 2.4]]) { const [x, z] = at(a, b); s.box(conc, x, z, groundAsl(x, z) - 0.5, up(30.2), 0.5, 0.5, Math.PI / 4, true); }
  const roof = orientRing([at(-0.6, -0.3), at(7, -0.3), at(7, 3.2), at(-0.6, 3.2)]);
  s.prism(conc, roof, up(30.2), up(30.45));
  for (const [t, w] of [[0.3, 5], [0.62, 3]]) { const e = edgeNear(bar, -322, -393.5), [x, z] = on(e, e.length * t, -3); s.box(look.metal, x, z, up(30.7), up(31.7), w, 2, e.yaw); }
  return s.finish();
};

/** Robinson Auditorium: a stone drum with a lower crescent to the west. */
export const robinsonAuditorium: FacadeBuilder = (context) => {
  const s = Site.facade(context), look = stoneLook(s), arc = (cx: number, cz: number, r: number, from: number, to: number, n: number): PlanPoint[] => Array.from({ length: n + 1 }, (_, i) => { const a = from + (to - from) * i / n; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });
  const drum = orientRing(arc(-302, -346.4, 12, 0, Math.PI * 2 * 27 / 28, 27)), low: Ring = [[-309.6, -336.9], [-313.7, -342.2], [-318, -341.9], [-318.4, -345.7], [-317.7, -349.3], [-314.8, -356.4], [-311.9, -359.1], [-306, -355], [-306, -339]];
  block(s, look, drum, [20.4], 25.7, () => '', { depth: 0.3 });
  block(s, look, low, [20.2], 23.9, (e) => faces(e) === 'w' && e.length > 3 ? 'G' : '', { depth: 0.3 });
  // Slot windows and the entrance facing the court.
  for (const a of [0.45, 0.72, 0.99, 2.5, 2.77, 4.1, 4.37, 5.6]) { const e = edgeNear(drum, -302 + Math.cos(a) * 12, -346.4 + Math.sin(a) * 12); s.onEdge(look.frame, e, e.length / 2 - 0.45, e.length / 2 + 0.45, up(21), up(24), 0, 0.05); s.onEdge(look.glass, e, e.length / 2 - 0.38, e.length / 2 + 0.38, up(21.07), up(23.93), 0.03, 0.04); }
  const [dx, dz] = [-302 + Math.cos(1.55) * 12, -346.4 + Math.sin(1.55) * 12], g = groundAsl(dx, dz + 0.6);
  s.box(look.metal, dx, dz + 0.1, g - 0.2, g + 2.6, 3.4, 0.4); for (const k of [-0.75, 0.75]) s.box(look.glass, dx + k, dz + 0.32, g + 0.1, g + 2.45, 1.3, 0.06);
  s.box(look.metal, dx, dz + 1.1, g + 2.75, g + 2.95, 5, 2.4);
  s.text('Robinson Auditorium', dx, g + 3.6, dz + 0.16, 0, 0.42, '#3f4243');
  s.column(look.metal, -302, -346.4, up(25.7), up(26.3), 4);
  return s.finish();
};

/** Circular court in the middle of the complex. */
export function policyCourt(m: DistrictMaterials) {
  const s = Site.ground('policy_court', m), pale = s.pattern('paving', 0xc6baa2), wall = s.tone(0xcfc6b4), dark = m.plain(0x8f7f6c, 0.9);
  const circle = (r: number): PlanPoint[] => orientRing(Array.from({ length: 36 }, (_, i) => [-333 + Math.cos(i * Math.PI / 18) * r, -355 + Math.sin(i * Math.PI / 18) * r]));
  s.drape(pale, circle(7.8), 0.055, 1.2);
  for (const r of [3, 5.4]) { const ring = circle(r); for (let i = 0; i < 36; i++) s.path(dark, [ring[i], ring[(i + 1) % 36]], 0.3, 0.085); }
  // Seat walls on the uphill side, open to the paths.
  const ring = circle(8.1), edges = edgesOf(ring);
  for (const e of edges) { const a = Math.atan2(e.a[1] + 355, e.a[0] + 333); if (a > -1.15 && a < 0.5 || a > 1.9 && a < 2.7) { const g = groundAsl(e.a[0], e.a[1]); s.onEdge(wall, e, -0.05, e.length + 0.05, g - 0.6, g + 0.48, -0.2, 0.45); s.collide((e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2, g - 0.4, g + 0.48, e.length, 0.45, e.yaw, true); } }
  const { colliders = [] } = s.finish();
  return { group: s.batch.finish(), colliders };
}
