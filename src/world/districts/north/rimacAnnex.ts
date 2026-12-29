import type * as THREE from 'three';
import { edgesOf, orientRing, type FacadeBuilder, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { Frame, groundAsl, offsetRing, Site, type Vec3 } from '../sio/kit';
import { seeded } from '../sio/metalBuilding';

/*
 * RIMAC Annex (2009): a glass lounge and a glass cafe at the ends of a red porch wall, behind one long screen of
 * wooden slats on Ridge Walk, with tan plaster toward the softball field. Slats, glazing, windows and the tilted
 * metal stair box follow the architects' west and east elevations and their photographs; the plan is the surveyed one.
 * `s` runs south along the walk front from the north-west corner, `t` out toward the walk. `h` is above the main floor.
 */
const F = new Frame(-275.2, -548.4, 0.0449, 0.999);
const FLOOR = 134.75, TOP = FLOOR + 8.4, GLASS_TOP = 7.2;
const H = (h: number) => FLOOR + h;
/** Screen plane in front of the white columns. */
const SCREEN = 0.95, BAY = 3.66;

type ST = readonly [s: number, t: number];
const plan = (points: readonly ST[]): PlanPoint[] => orientRing(points.map(([s, t]) => F.at(s, t)));
const BODY: readonly ST[] = [[10.8, -8.7], [11.05, -12.1], [25.8, -10.95], [35.9, -10], [46.1, -20.4], [55.2, -11.4], [52.5, -8.85], [48.7, -5], [48.7, -2.4], [43.7, -2.2], [13.9, -5.2], [13.9, -8.7]];
const LOUNGE: readonly ST[] = [[0, 0], [13.9, 0], [13.9, -8.7], [0, -8.7]], CAFE: readonly ST[] = [[48.7, 0], [55.8, 0], [55.8, -8.8], [52.5, -8.85], [48.7, -5]];

interface Paints { tan: THREE.Material; red: THREE.Material; white: THREE.Material; steel: THREE.Material; wood: THREE.Material; woodDark: THREE.Material; frame: THREE.Material; glass: THREE.Material; metal: THREE.Material; dark: THREE.Material; lamp: THREE.Material }
/** Wall of a ring between two of its corners, measured from the first. */
interface Side { edge: FacadeEdge; length: number; span(a: number, b: number): [number, number] }
function sideOf(ring: readonly PlanPoint[], from: ST, to: ST): Side {
  const p = F.at(...from), q = F.at(...to), near = (a: PlanPoint, b: PlanPoint) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05;
  const edge = edgesOf(ring).find((e) => (near(e.a, p) && near(e.b, q)) || (near(e.a, q) && near(e.b, p)));
  if (!edge) throw new Error('RIMAC Annex: no such wall.');
  const flip = near(edge.b, p);
  return { edge, length: edge.length, span: (a, b) => flip ? [edge.length - b, edge.length - a] : [a, b] };
}

/** Aluminium curtain wall with its white bracing seen through the glass. */
function curtain(site: Site, c: Paints, w: Side, a: number, b: number, h0: number, h1: number, braces: readonly (readonly [number, number, number])[] = [], pitch = 1.8) {
  const on = (m: THREE.Material, u0: number, u1: number, y0: number, y1: number, out: number, deep: number) => site.onEdge(m, w.edge, ...w.span(u0, u1), H(y0), H(y1), out, deep);
  const count = Math.max(1, Math.round((b - a) / pitch)), rows = [1.2, 2.5, 3.75, 5, 6.25].filter((h) => h > h0 + 0.3 && h < h1 - 0.3);
  on(c.glass, a, b, h0, h1, 0, 0.03);
  for (const [u0, peak, u1] of braces) for (const foot of [u0, u1]) {
    const at = (u: number, h: number): Vec3 => { const [k] = w.span(u, u), e = w.edge; return [e.a[0] + e.dir[0] * k + e.normal[0] * 0.035, H(h), e.a[1] + e.dir[1] * k + e.normal[1] * 0.035]; };
    site.beam(c.white, at(foot, h0), at(peak, h1 - 0.15), 0.02, 0.3);
  }
  for (let i = 0; i <= count; i++) { const u = a + (b - a) * i / count; on(c.frame, Math.max(a, u - 0.035), Math.min(b, u + 0.035), h0, h1, 0, 0.14); }
  for (const h of [h0 + 0.04, ...rows, h1 - 0.04]) on(c.frame, a, b, h - 0.04, h + 0.04, 0, 0.16);
  // Vents in the second and the fifth row.
  for (let i = 1; i < count; i += 2) for (const h of rows.filter((v) => v === 5 || v === 1.2)) {
    const u = a + (b - a) * i / count, half = (b - a) / count / 2;
    on(c.frame, u - half, u + half, h - 0.62, h - 0.57, 0, 0.12); on(c.frame, u - 0.02, u + 0.02, h - 0.6, h, 0, 0.12);
  }
}

function slats(site: Site, c: Paints, s0: number, s1: number, heights: readonly number[], t = SCREEN) {
  for (const h of heights) {
    // Boards butt at the posts, and no two have weathered alike.
    const n = Math.max(1, Math.round((s1 - s0) / (BAY * 2))), l = (s1 - s0) / n;
    for (let i = 0; i < n; i++) F.box(site, seeded(s0 + i, h) > 0.6 ? c.woodDark : c.wood, s0 + l * i + 0.01, s0 + l * (i + 1) - 0.01, t, t + 0.05, H(h - 0.075), H(h + 0.075));
  }
}
const run = (from: number, to: number, step: number) => Array.from({ length: Math.round((from - to) / step) + 1 }, (_, i) => from - step * i);

/** The screen on Ridge Walk, block by block as on the west elevation. */
function screen(site: Site, c: Paints) {
  const posts = Array.from({ length: 16 }, (_, i) => 0.9 + BAY * i);
  slats(site, c, 0, 56.1, [7.45, 7.08, 6.7]);
  slats(site, c, 2.8, 19.7, run(6.25, 4.6, 0.55)); slats(site, c, 0, 13.8, run(4.15, 2.75, 0.2)); slats(site, c, 13.8, 19.7, run(4.15, 2.75, 0.35));
  slats(site, c, 0, 2.8, run(2.45, 0, 0.3)); slats(site, c, 2.8, 13.5, run(2.4, -0.1, 0.5));
  slats(site, c, 27.4, 37.4, run(6.25, 4.6, 0.55)); slats(site, c, 37.4, 56.1, run(6.3, 4.5, 0.3)); slats(site, c, 27.4, 33.8, run(4.15, 2.75, 0.35)); slats(site, c, 33.8, 56.1, run(4.15, 2.75, 0.2));
  slats(site, c, 48.4, 56.1, run(2.5, 0.2, 0.3));
  for (const s of posts) {
    const box = s > 20 && s < 27.2, full = s < 14 || s > 48, [x, z] = F.at(s, SCREEN - 0.1), g = groundAsl(x, z);
    if (box) { F.box(site, c.steel, s - 0.05, s + 0.05, SCREEN - 0.16, SCREEN, H(6.5), H(7.55)); continue; }
    F.box(site, c.steel, s - 0.06, s + 0.06, SCREEN - 0.18, SCREEN, full ? Math.min(H(-0.2), g + 0.35) : H(2.6), H(7.55));
    // Knife plates tie the post back to the building.
    for (const h of [7.3, 3.4]) F.box(site, c.steel, s - 0.05, s + 0.05, 0, SCREEN - 0.1, H(h - 0.12), H(h));
  }
  // White frame of the porch: columns on the front line, a beam at each level and rafters back to the red wall.
  const porch = posts.filter((s) => s > 14 && s < 48);
  for (const h of [7.15, 3.15]) { F.box(site, c.white, 13.9, h > 5 ? 48.7 : 19.8, -0.15, 0.1, H(h - 0.3), H(h)); if (h < 5) F.box(site, c.white, 27.4, 48.7, -0.15, 0.1, H(h - 0.3), H(h)); }
  for (const s of porch) {
    const back = -5.2 + (s - 13.9) * 3 / 29.8;
    F.box(site, c.white, s - 0.09, s + 0.09, back, 0, H(6.88), H(7.12));
    if (s > 20 && s < 27.2) continue;
    const [x, z] = F.at(s, -0.03);
    F.box(site, c.white, s - 0.14, s + 0.14, -0.17, 0.11, H(-0.3), H(7)); site.collide(x, z, H(-0.3), H(7), 0.28, 0.28, F.yaw);
    F.box(site, c.lamp, s - 0.05, s + 0.05, back + 0.4, back + 1.3, H(6.84), H(6.88));
  }
  // Slatted canopies over the doors, on steel brackets.
  for (const [a, b] of [[13.4, 19.6], [27.6, 48.4]] as const) {
    for (let i = 0; i < 6; i++) F.box(site, i % 2 ? c.wood : c.woodDark, a, b, SCREEN + 0.12 + i * 0.24, SCREEN + 0.24 + i * 0.24, H(2.66), H(2.72));
    for (const s of posts.filter((p) => p > a - 0.4 && p < b + 0.4)) F.box(site, c.steel, s - 0.04, s + 0.04, SCREEN - 0.1, SCREEN + 1.7, H(2.5), H(2.66));
  }
}

/** The tilted metal box with the stair, propped over a glazed triangle. */
function stairBox(site: Site, c: Paints, rib: THREE.Material) {
  const outline: PlanPoint[] = [[16.9, 0.95], [26.2, 6.65], [27.5, 4.45], [20.4, -0.35], [16.9, -0.35]], t0 = -2.5, t1 = 0.75;
  const at = ([s, h]: PlanPoint, t: number): Vec3 => F.p(s, H(h), t + (h > 3 ? 0.35 * (h - 3) / 3 : 0));
  const front = outline.map((p) => at(p, t1)), back = outline.map((p) => at(p, t0));
  site.faces(c.metal, [front, back, ...front.map((p, i) => { const j = (i + 1) % front.length; return [p, front[j], back[j], back[i]] as Vec3[]; })]);
  // Joints between the wall panels.
  for (const k of [0.25, 0.5, 0.75]) {
    const low = [20.4 + 7.1 * k, -0.35 + 4.8 * k] as PlanPoint, high = [16.9 + 9.3 * k, 0.95 + 5.7 * k] as PlanPoint;
    site.beam(rib, at(low, t1 + 0.01), at(high, t1 + 0.01), 0.02, 0.03);
  }
  site.beam(rib, at([18.6, 0.3], t1 + 0.01), at([26.85, 5.55], t1 + 0.01), 0.02, 0.03);
  site.faces(c.glass, [[F.p(20.6, H(-0.2), 0.3), F.p(26, H(-0.2), 0.3), F.p(26, H(3.45), 0.3)]]);
  for (const s of [22, 23.4, 24.8, 26]) F.box(site, c.frame, s - 0.04, s + 0.04, 0.26, 0.4, H(-0.2), H((s - 20.6) * 0.676 - 0.2));
  F.box(site, c.frame, 23.2, 26, 0.26, 0.4, H(1.35), H(1.43)); F.box(site, c.frame, 20.6, 26, 0.26, 0.4, H(-0.2), H(-0.1));
  F.box(site, c.tan, 26, 26.5, -2.5, 0.5, H(-0.4), H(3)); // Pier beside the stair door.
  for (const [a, b] of [[16.9, 20.6], [20.6, 26.5]] as const) { const [x, z] = F.at((a + b) / 2, -0.9); site.collide(x, z, H(-1), H(a > 20 ? 5 : 3), b - a, 3.2, F.yaw); }
}

/** Leaning red fin that folds through the glass at each end. */
function fin(site: Site, c: Paints, s: number, out: number, t: number) {
  const profile: [h: number, lean: number][] = [[-0.3, 0], [4.1, -0.5], [8.9, 0.35]];
  for (let i = 0; i < 2; i++) {
    const [[h0, a], [h1, b]] = [profile[i], profile[i + 1]], quad = (k: number): Vec3[] => [F.p(s - out * 0.4, H(h0), t + a + k), F.p(s + out * 1.05, H(h0), t + a + k), F.p(s + out * 1.05, H(h1), t + b + k), F.p(s - out * 0.4, H(h1), t + b + k)];
    const p = quad(-0.2), q = quad(0.2);
    site.faces(c.red, [p, q, ...p.map((v, j) => { const k = (j + 1) % 4; return [v, p[k], q[k], q[j]] as Vec3[]; })]);
  }
  const [x, z] = F.at(s + out * 0.5, t); site.collide(x, z, H(-0.3), H(4), 1.2, 0.5, F.yaw);
}

/** Windows, slats, terrace doors and the scoreboard on the field side, from the east elevation. */
function fieldSide(site: Site, c: Paints, body: readonly PlanPoint[]) {
  const spineNorth = sideOf(body, [11.05, -12.1], [25.8, -10.95]), spineSouth = sideOf(body, [25.8, -10.95], [35.9, -10]);
  const wing = sideOf(body, [35.9, -10], [46.1, -20.4]), end = sideOf(body, [46.1, -20.4], [55.2, -11.4]);
  const ribbon = (w: Side, a: number, b: number, h0: number, h1: number, panes: number) => {
    const on = (m: THREE.Material, u0: number, u1: number, y0: number, y1: number, out: number, deep: number) => site.onEdge(m, w.edge, ...w.span(u0, u1), H(y0), H(y1), out, deep);
    on(c.glass, a, b, h0, h1, 0, 0.02);
    for (let i = 0; i <= panes; i++) { const u = a + (b - a) * i / panes; on(c.frame, Math.max(a, u - 0.04), Math.min(b, u + 0.04), h0, h1, 0, 0.08); }
    for (const h of h1 - h0 > 1 ? [h0 + 0.04, h0 + 0.65, h1 - 0.04] : [h0 + 0.04, h1 - 0.04]) on(c.frame, a, b, h - 0.04, h + 0.04, 0, 0.09);
  };
  /** Doors and shutters of the concourse, set in a shaded recess. */
  const recess = (w: Side, a: number, b: number, h1 = -1.35) => {
    const on = (m: THREE.Material, u0: number, u1: number, y0: number, y1: number, out: number, deep: number) => site.onEdge(m, w.edge, ...w.span(u0, u1), H(y0), H(y1), out, deep), y0 = -4.6;
    on(c.dark, a, b, y0, h1, 0, 0.02);
    for (const [p, q] of [[a - 0.25, a], [b, b + 0.25]] as const) on(c.tan, p, q, y0, h1 + 0.3, 0, 0.3);
    on(c.tan, a - 0.25, b + 0.25, h1, h1 + 0.3, 0, 0.3);
    if (b - a > 4) { on(c.metal, a + 0.4, a + 2.9, y0 + 1, h1 - 0.35, 0.02, 0.05); for (let h = y0 + 1.1; h < h1 - 0.4; h += 0.2) on(c.steel, a + 0.4, a + 2.9, h, h + 0.03, 0.05, 0.05); }
    on(c.white, b - 1.4, b - 0.4, y0, y0 + 2.15, 0.02, 0.06); on(c.steel, b - 0.62, b - 0.5, y0 + 0.95, y0 + 1, 0.08, 0.05);
  };
  ribbon(spineNorth, 1, 5.7, 4.9, 7.05, 2); ribbon(spineNorth, 6.6, 11.1, 4.9, 7.05, 2); ribbon(spineNorth, 1.6, 4.5, -3.1, -2.5, 2);
  ribbon(spineSouth, 1.8, 9.6, 4.9, 7.05, 3); ribbon(spineSouth, 3, 6, 1.5, 2.1, 2);
  recess(spineSouth, 0.6, 4); recess(spineSouth, 5.4, 8.4); recess(wing, 2, 9.4);
  ribbon(wing, 3.2, 10.8, 4.9, 7.05, 3); ribbon(end, 2.2, 10, 4.9, 7.05, 4);
  // Slats stand off the south-east wall in two steps.
  const board = (w: Side, a: number, b: number, h: number) => site.onEdge(seeded(a, h) > 0.5 ? c.woodDark : c.wood, w.edge, ...w.span(a, b), H(h - 0.07), H(h + 0.07), 0.55, 0.05);
  for (const h of run(7.45, 4.4, 0.3)) board(end, 0.6, 10.4, h);
  for (const h of run(4.1, 2.3, 0.3)) board(end, 4.2, 10.4, h);
  for (const u of [1.2, 4.6, 7.4, 10]) site.onEdge(c.steel, end.edge, ...end.span(u - 0.05, u + 0.05), H(u > 4 ? 2.2 : 4.2), H(7.5), 0, 0.55);
  // Scoreboard over the middle block of seats.
  const e = wing.edge, [u0, u1] = wing.span(4.1, 7.6), u = (u0 + u1) / 2, at = (out: number): PlanPoint => [e.a[0] + e.dir[0] * u + e.normal[0] * out, e.a[1] + e.dir[1] * u + e.normal[1] * out];
  site.onEdge(c.steel, e, u0 - 0.06, u1 + 0.06, H(0.94), H(2.46), 0, 0.12); site.onEdge(c.dark, e, u0, u1, H(1), H(2.4), 0.02, 0.13);
  const [x, z] = at(0.16);
  site.text('GUEST        UCSD', x, H(2.12), z, e.yaw, 0.32, '#e8e6dc'); site.text('INNING', x, H(1.62), z, e.yaw, 0.24, '#e8e6dc'); site.text('BALL  STRIKE  OUT  H-E', x, H(1.27), z, e.yaw, 0.26, '#e8e6dc');
}

/** North terrace on its plaster wall, the porch floor with its steps, benches and planters. */
function grounds(site: Site, c: Paints, paving: THREE.Material) {
  const steel = c.steel, g = (s: number, t: number) => groundAsl(...F.at(s, t));
  const terrace = plan([[0.2, -8.7], [-4.8, -10], [-11.3, -8], [-11.3, -2.7], [-8.4, -2.7], [-8.4, 0.9], [0.2, 0.9]]), low = Math.min(...terrace.map((p) => groundAsl(...p))) - 0.8;
  site.prism(c.tan, terrace, low, FLOOR - 0.08); site.prism(paving, offsetRing(terrace, 0.03), FLOOR - 0.08, FLOOR); site.deck(terrace, low, FLOOR);
  const foot = g(-9.8, 1.6) + 0.02;
  site.stairs(paving, F.p(-9.85, foot, 1.3), F.p(-9.85, FLOOR, -2.7), 2.7, 0.165);
  F.box(site, c.tan, -11.5, -11.2, -2.7, 1.3, low, foot + 0.3, true);
  const rail = { rails: 6, spacing: 1.5, size: 0.045, height: 1.07 };
  site.rail([F.p(-0.1, FLOOR, 0.8), F.p(-8.3, FLOOR, 0.8), F.p(-8.3, FLOOR, -2.7)], steel, rail);
  site.rail([F.p(-11.2, FLOOR, -2.7), F.p(-11.2, FLOOR, -7.95), F.p(-4.8, FLOOR, -9.9), F.p(0, FLOOR, -8.75)], steel, rail);
  for (const s of [-8.5, -11.2]) site.rail([F.p(s, FLOOR, -2.7), F.p(s, foot, 1.3)], steel, { ...rail, rails: 4 });
  // Tables under pale umbrellas.
  for (const [s, t] of [[-3, -2], [-3.4, -5.6], [-7.6, -5.8]] as const) {
    const [x, z] = F.at(s, t);
    site.column(steel, x, z, FLOOR, FLOOR + 0.72, 0.09); site.column(c.metal, x, z, FLOOR + 0.72, FLOOR + 0.76, 0.95, true);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + s, px = x + Math.cos(a) * 0.95, pz = z + Math.sin(a) * 0.95; site.box(steel, px, pz, FLOOR + 0.43, FLOOR + 0.47, 0.44, 0.44, -a); site.box(steel, px + Math.cos(a) * 0.21, pz + Math.sin(a) * 0.21, FLOOR, FLOOR + 0.88, 0.05, 0.42, -a); site.box(steel, px - Math.cos(a) * 0.19, pz - Math.sin(a) * 0.19, FLOOR, FLOOR + 0.43, 0.04, 0.42, -a); }
    site.column(steel, x, z, FLOOR + 0.76, FLOOR + 2.55, 0.05);
    const cloth = site.m.plain(0xe4e0d2, 0.9), rim = Array.from({ length: 8 }, (_, k): Vec3 => [x + Math.cos(k * Math.PI / 4) * 1.35, FLOOR + 2.25, z + Math.sin(k * Math.PI / 4) * 1.35]);
    site.faces(cloth, rim.map((p, k) => [p, rim[(k + 1) % 8], [x, FLOOR + 2.7, z]]));
  }
  // Porch floor, level with the rooms, with steps from the walk at the lounge and a gentle apron farther south.
  const porch = plan([[13.9, 0.4], [48.7, 0.4], [48.7, -2.4], [43.7, -2.2], [13.9, -5.2]]);
  site.prism(paving, porch, FLOOR - 1.6, FLOOR); site.deck(porch, FLOOR - 1.6, FLOOR);
  const step = g(15.3, 3) + 0.02;
  if (FLOOR - step > 0.1) site.stairs(paving, F.p(15.3, step, 0.4 + Math.max(0.6, (FLOOR - step) * 2.2)), F.p(15.3, FLOOR, 0.4), 2.7, 0.165);
  for (let s = 27.6; s < 48.6; s += 2.1) {
    const y0 = g(s + 1.05, 3.4) + 0.03;
    site.slab(paving, [F.p(s, FLOOR, 0.4), F.p(s + 2.1, FLOOR, 0.4), F.p(s + 2.1, g(s + 2.1, 3.4) + 0.03, 3.4), F.p(s, g(s, 3.4) + 0.03, 3.4)], 0.4);
    site.ramp(F.p(s + 1.05, y0, 3.4), F.p(s + 1.05, FLOOR, 0.4), 2.1);
  }
  F.box(site, c.tan, 16.9, 19.6, 1, 1.35, g(18, 1.2) - 0.4, FLOOR + 0.35, true);
  const planter = (s0: number, s1: number, t0: number, t1: number) => {
    const y = Math.max(g(s0, t1), g(s1, t1));
    F.box(site, c.white, s0, s1, t1 - 0.45, t1, y - 0.5, y + 0.45, true, true); F.box(site, c.white, s0, s0 + 0.3, t0, t1, y - 0.5, y + 0.45, true, true); F.box(site, c.white, s1 - 0.3, s1, t0, t1, y - 0.5, y + 0.45, true, true);
    F.box(site, site.ground('mulch', 0x6d543d), s0 + 0.3, s1 - 0.3, t0, t1 - 0.45, y - 0.4, y + 0.3);
    const leaf = site.m.plain(0x7c8f62, 0.95), blade = site.m.plain(0x93a06b, 0.95);
    for (let s = s0 + 0.6; s < s1 - 0.4; s += 0.55) for (let k = 0; k < 5; k++) {
      const p = F.p(s + (seeded(s, k) - 0.5) * 0.4, y + 0.28, t0 + 0.4 + (t1 - t0 - 1) * seeded(k, s)), a = seeded(s, k, 3) * 6.28, r = 0.22 + 0.2 * seeded(k, s, 4);
      site.beam(k % 2 ? leaf : blade, p, [p[0] + Math.cos(a) * r, p[1] + 0.35 + 0.25 * seeded(s, k, 5), p[2] + Math.sin(a) * r], 0.05, 0.012);
    }
  };
  planter(20.8, 26.4, 0.9, 2.7);
}

export const rimacAnnex: FacadeBuilder = (context) => {
  const site = Site.facade(context), { m } = site;
  const c: Paints = {
    tan: site.tone(0xc9b490), red: site.tone(0xb04a2f), white: m.plain(0xdcd8cd, 0.65), steel: m.plain(0x9ea3a4, 0.5, 0.35), wood: m.plain(0xb4723f, 0.75), woodDark: m.plain(0x9c5f35, 0.78),
    frame: m.plain(0xbcc2bf, 0.45, 0.35), glass: m.glass(0x4d6d70, 0xffd28c), metal: m.plain(0xc7cac9, 0.45, 0.3), dark: m.plain(0x2b2927, 0.9), lamp: m.glass(0xf2ead6, 0xffe2b0),
  };
  const body = plan(BODY), lounge = plan(LOUNGE), cafe = plan(CAFE);
  const floor = Math.min(...[...body, ...lounge].map((p) => groundAsl(...p))) - 1.2;
  for (const ring of [body, lounge, cafe]) {
    site.prism(c.tan, ring, floor, TOP - 0.45); site.band(c.tan, ring, TOP - 0.45, TOP, -0.25, 0.25); site.band(c.metal, ring, TOP, TOP + 0.05, -0.28, 0.32);
    site.prism(site.tone(0xcfccc2), offsetRing(ring, -0.2), TOP - 0.45, TOP - 0.38); site.collideRing(ring, floor, TOP);
  }
  // Lounge and cafe.
  curtain(site, c, sideOf(lounge, [0, 0], [13.9, 0]), 0, 13.9, 0, GLASS_TOP, [[1.25, 4.9, 8.9]]);
  curtain(site, c, sideOf(lounge, [0, -8.7], [0, 0]), 0, 8.7, 0, GLASS_TOP, [[4.1, 5.4, 8.2]], 1.45);
  const east = sideOf(lounge, [0, -8.7], [13.9, -8.7]);
  curtain(site, c, east, 0.3, 10.7, 0, GLASS_TOP); curtain(site, c, east, 0.3, 10.6, -4.35, -1.3);
  curtain(site, c, sideOf(cafe, [48.7, 0], [55.8, 0]), 0, 7.1, 0, GLASS_TOP, [[0.3, 3.1, 5.9]]);
  curtain(site, c, sideOf(cafe, [55.8, 0], [55.8, -8.8]), 0, 8.8, 0, GLASS_TOP, [[2, 5, 8]], 1.45);
  curtain(site, c, sideOf(body, [43.7, -2.2], [48.7, -2.4]), 0, 5, 0, GLASS_TOP);
  // Cafe doors between two columns of the porch.
  const cafeWall = sideOf(body, [43.7, -2.2], [48.7, -2.4]);
  for (const [a, b, h0, h1] of [[1.6, 1.72, 0, 2.5], [2.54, 2.66, 0, 2.5], [3.48, 3.6, 0, 2.5], [1.6, 3.6, 2.42, 2.5], [1.6, 3.6, 0, 0.2]] as const) site.onEdge(c.white, cafeWall.edge, ...cafeWall.span(a, b), H(h0), H(h1), 0.02, 0.2);
  for (const u of [2.42, 2.74]) site.onEdge(c.steel, cafeWall.edge, ...cafeWall.span(u, u + 0.04), H(0.85), H(1.35), 0.22, 0.05);
  fin(site, c, 0, -1, -5.6); fin(site, c, 55.8, 1, -0.9);

  // Red wall of the porch with its doors and the four little windows, each a bit out of true.
  const porch = sideOf(body, [13.9, -5.2], [43.7, -2.2]), on = (mat: THREE.Material, a: number, b: number, h0: number, h1: number, out: number, deep: number) => site.onEdge(mat, porch.edge, ...porch.span(a, b), H(h0), H(h1), out, deep);
  on(c.red, 0, porch.length, -0.3, 8.42, 0, 0.09);
  const door = (a: number, b: number, leaves: number, h = 2.5) => {
    on(c.glass, a, b, 0, h, 0.09, 0.02);
    for (let i = 0; i <= leaves; i++) { const u = a + (b - a) * i / leaves; on(c.white, Math.max(a, u - 0.06), Math.min(b, u + 0.06), 0, h, 0.09, 0.07); }
    for (const v of [[0, 0.2], [2.1, 2.2], [h - 0.08, h]] as const) on(c.white, a, b, v[0], v[1], 0.09, 0.07);
    for (let i = 1; i < leaves; i += 2) { const u = a + (b - a) * i / leaves; for (const k of [-0.16, 0.12]) on(c.steel, u + k, u + k + 0.04, 0.85, 1.35, 0.16, 0.05); }
  };
  door(15.2, 18.6, 4); door(9.7, 11, 1); door(23.4, 26.4, 3); door(0.6, 1.9, 1);
  for (const [i, u] of [9.9, 14, 17.5, 21].entries()) {
    const e = porch.edge, [k] = porch.span(u, u), lean = [0.12, -0.1, 0.14, -0.08][i], at = (x: number, h: number, out = 0.1): Vec3 => [e.a[0] + e.dir[0] * (k + x) + e.normal[0] * out, H(h), e.a[1] + e.dir[1] * (k + x) + e.normal[1] * out];
    const quad: [number, number][] = [[-0.5 - lean, 5.35], [0.5 - lean * 0.4, 5.3], [0.5 + lean, 6.55], [-0.5 + lean * 0.6, 6.6]];
    site.faces(c.glass, [quad.map(([x, h]) => at(x, h))]);
    quad.forEach((p, j) => { const q = quad[(j + 1) % 4]; site.beam(c.frame, at(p[0], p[1], 0.13), at(q[0], q[1], 0.13), 0.09, 0.09); });
  }
  for (const u of [4.5, 13, 20.2, 28]) { on(c.steel, u - 0.03, u + 0.03, 3.25, 3.3, 0.09, 0.4); on(c.lamp, u - 0.14, u + 0.14, 2.98, 3.22, 0.36, 0.28); }

  screen(site, c); stairBox(site, c, m.plain(0x8f9596, 0.6, 0.2)); fieldSide(site, c, body);
  // Slats outside the lounge on the field side.
  slats(site, c, 0.4, 9.6, run(7.5, 2.7, 0.32), -9.4);
  for (const s of [0.9, 3.8, 6.7, 9.3]) F.box(site, c.steel, s - 0.05, s + 0.05, -9.35, -8.7, H(2.6), H(7.55));
  // Plant wells on the roof.
  const rib = m.plain(0xb9ae98, 0.8);
  for (const [s0, s1, t0, t1] of [[19.8, 26.4, -10.2, -5.8], [37.4, 44.6, -10.6, -4.4]] as const) {
    for (const [a, b, d, e] of [[s0, s1, t0, t0 + 0.15], [s0, s1, t1 - 0.15, t1], [s0, s0 + 0.15, t0, t1], [s1 - 0.15, s1, t0, t1]] as const) F.box(site, rib, a, b, d, e, TOP - 0.4, TOP + 1.15);
    F.box(site, c.metal, s0 + 1, s0 + 3.6, t0 + 1.1, t1 - 1.2, TOP - 0.4, TOP + 0.95); F.box(site, c.metal, s1 - 2.2, s1 - 0.9, t0 + 1, t0 + 2.4, TOP - 0.4, TOP + 0.8);
    const [x, z] = F.at(s1 - 1.5, t1 - 1.2); site.column(c.dark, x, z, TOP - 0.4, TOP + 0.7, 0.7);
  }
  grounds(site, c, site.tone(0xc4b19c));
  return site.finish();
};
