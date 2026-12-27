import { edgesOf, orientRing, type DistrictMaterials, type FacadeBuilder, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { groundAsl, offsetRing, Site, type Vec3 } from '../sio/kit';
import { block, box4, edgeNear, faces, on, pane, planter, random, shrub, up, type Ring, type WallLook } from './kit';

/*
 * Robinson Building Complex (KMD Architects, 1990): honed limestone laid in random tones, a band of mauve stone
 * round the top, thin steel lines with square bosses, teal glass and white steelwork.
 */
const v = (x: number, y: number, z: number): Vec3 => [x, up(y), z];

type StoneLook = WallLook & { mauve: WallLook['wall']; steel: WallLook['wall']; line: WallLook['wall']; black: WallLook['wall']; tan: WallLook['wall'] };

function stoneLook(s: Site): StoneLook {
  const { m } = s, steel = m.plain(0xe4e4dd, 0.5, 0.1);
  return {
    wall: s.pattern('ashlar', 0xd9cdb6), mauve: s.pattern('ashlar', 0xb5a29c), frame: steel, steel, glass: pane(s, 0x39736f, 0x94805a), dark: m.plain(0x26302f, 0.6), metal: steel,
    line: m.plain(0x858886, 0.6, 0.25), black: m.plain(0x1f2a2c, 0.35, 0.3), tan: s.tone(0xcdb68d), roof: s.tone(0xb0a697), parapet: 0.35,
    cells: {
      q: { width: 0.95, gap: 1.2, sill: 0.75, head: 2.35, cols: 2 },
      s: { width: 0.95, gap: 1.2, sill: 1.05, head: 1.45 },
      M: { width: 3.9, gap: 2.5, sill: 0.35, head: 0.75, cols: 4, rows: 2 },
      w: { width: 1.7, gap: 1.5, sill: 0.8, head: 1.1, cols: 2, rows: 2 },
      Q: { width: 2.7, gap: 1.6, sill: 0.35, head: 0.9, cols: 3, rows: 3 },
      G: { width: 3.2, gap: 0.35, sill: 0.05, head: 0.6, cols: 3, rows: 3 },
      g: { width: 1.3, gap: 0.12, sill: 0.35, head: 0.5, cols: 1, rows: 2, flex: true },
      D: { width: 2.2, gap: 1.2, sill: 0.02, head: 1.2, cols: 2, rows: 2, kind: 'door' },
    },
  };
}

/** Steel courses let into the stone, with a square boss every couple of metres on the first one. */
function courses(s: Site, look: StoneLook, e: FacadeEdge, levels: readonly number[], u0 = 0, u1 = e.length) {
  levels.forEach((y, i) => {
    s.onEdge(look.line, e, u0 - 0.02, u1 + 0.02, up(y - 0.035), up(y + 0.035), 0, 0.025);
    if (i) return;
    const n = Math.max(1, Math.round((u1 - u0) / 2.7));
    for (let k = 0; k < n; k++) { const u = u0 + (u1 - u0) * (k + 0.5) / n; s.onEdge(look.line, e, u - 0.08, u + 0.08, up(y - 0.08), up(y + 0.08), 0, 0.06); }
  });
}

/** Round window with steel louvres. */
function porthole(s: Site, look: StoneLook, e: FacadeEdge, u: number, y: number, r: number) {
  const disc = (radius: number, out: number): Vec3[] => Array.from({ length: 20 }, (_, i) => { const a = i * Math.PI / 10, [x, z] = on(e, u + Math.cos(a) * radius, out); return [x, up(y) + Math.sin(a) * radius, z]; });
  s.faces(look.line, [disc(r + 0.1, 0.02)]); s.faces(look.black, [disc(r, 0.035)]);
  for (let k = -3; k <= 3; k++) { const h = k * r / 3.6, half = Math.sqrt(r * r - h * h) - 0.02; s.onEdge(look.line, e, u - half, u + half, up(y + h) - 0.05, up(y + h) + 0.05, 0.04, 0.05); }
}

/** Cuts an acute corner back by `d` and returns the wedge that fills it: thick walls would stick out of each other there. */
function clipCorner(ring: Ring, [x, z]: PlanPoint, d: number): { ring: PlanPoint[]; wedge: PlanPoint[] } {
  const o = orientRing(ring), i = o.findIndex((p) => Math.hypot(p[0] - x, p[1] - z) < 0.3), tip = o[i], back = (q: PlanPoint): PlanPoint => { const l = Math.hypot(q[0] - tip[0], q[1] - tip[1]); return [tip[0] + (q[0] - tip[0]) * d / l, tip[1] + (q[1] - tip[1]) * d / l]; };
  const before = back(o[(i + o.length - 1) % o.length]), after = back(o[(i + 1) % o.length]);
  return { ring: [...o.slice(0, i), before, after, ...o.slice(i + 1)], wedge: orientRing([before, tip, after]) };
}

/** Triangular steel wall light. */
function sconce(s: Site, look: StoneLook, e: FacadeEdge, u: number, y: number) {
  const [a, b] = [on(e, u - 0.42, 0.02), on(e, u + 0.42, 0.02)], tip = on(e, u, 0.3), top = on(e, u, 0.02);
  const A: Vec3 = [a[0], up(y), a[1]], B: Vec3 = [b[0], up(y), b[1]], T: Vec3 = [tip[0], up(y), tip[1]], low: Vec3 = [top[0], up(y - 0.5), top[1]];
  s.faces(look.steel, [[A, T, low], [T, B, low], [A, B, T]]);
}

/** Two-storey glass corner: tall teal panes between white posts, black spandrels and a black head. */
function prow(s: Site, look: StoneLook, e: FacadeEdge, u0: number, u1: number, foot: number, mid: number, top: number, bays: number) {
  s.onEdge(look.glass, e, u0, u1, up(foot), up(top), 0, 0.07);
  for (const [a, b] of [[mid - 0.85, mid + 0.25], [top - 1.25, top + 0.1]] as const) {
    s.onEdge(look.black, e, u0, u1, up(a), up(b), 0.07, 0.03);
    for (const y of [a, (a + b) / 2, b]) s.onEdge(look.steel, e, u0, u1, up(y) - 0.05, up(y) + 0.05, 0.08, 0.09);
  }
  s.onEdge(look.steel, e, u0, u1, up(foot), up(foot) + 0.1, 0.05, 0.09);
  for (let i = 0; i <= bays; i++) { const u = u0 + (u1 - u0) * i / bays; for (const k of i && i < bays ? [-0.11, 0.11] : [0]) s.onEdge(look.steel, e, u + k - 0.05, u + k + 0.05, up(foot), up(top + 0.1), 0.05, 0.12); }
}

/** Classroom and library wing: a stone wedge to Ridge Walk, and a triangle with a glass corner to the street. */
export const policyLibrary: FacadeBuilder = (context) => {
  const s = Site.facade(context), look = stoneLook(s), roof = 25.3, mauve = 23.1;
  const wedge: Ring = [[-350.3, -323.5], [-313.6, -323.9], [-285.6, -296.4], [-322.4, -296.2]];
  const { ring: body, wedge: point } = clipCorner(wedge, [-285.6, -296.4], 1.3);
  s.prism(look.wall, point, up(17), up(mauve)); s.prism(look.mauve, point, up(mauve), up(roof + 0.35));
  // Low windows run along the street side; the wall over them carries the name.
  block(s, look, body, [17.3], mauve + 0.26, (e) => e.normal[0] < -0.4 && e.normal[1] > 0 ? 'q' : '', { depth: 0.4, roof: false });
  block(s, { ...look, wall: look.mauve }, body, [], roof, () => '', { depth: 0.4, foot: mauve, solid: false });
  const edges = edgesOf(orientRing(wedge)), street = edges.find((e) => e.normal[0] < -0.4 && e.normal[1] > 0.4)!, south = edges.find((e) => e.normal[1] > 0.95)!, garden = edges.find((e) => e.normal[0] > 0.4)!;
  for (const e of [street, south, garden]) courses(s, look, e, [21.6, 23.05, 24.1, 24.85]);
  for (const e of [street, garden]) {
    // The holes are measured from the end nearer Ridge Walk.
    const far = Math.hypot(e.a[0] + 300, e.a[1] + 297) < Math.hypot(e.b[0] + 300, e.b[1] + 297) ? 0 : e.length, step = far ? -1 : 1;
    for (let k = 0; k < 3; k++) porthole(s, look, e, far + step * (4.6 + k * 2.6), 21.9 - 0.02, 0.98);
    sconce(s, look, e, far + step * e.length * 0.6, 21.2);
  }
  // Deep doorway beside the point.
  {
    const u = south.dir[0] > 0 ? south.length - 6.4 : 6.4, g = groundAsl(...on(south, u, 0.8));
    s.onEdge(look.line, south, u - 1.05, u + 1.05, g - 0.3, g + 3.5, 0, 0.04); s.onEdge(look.black, south, u - 0.92, u + 0.92, g - 0.1, g + 3.36, 0.04, 0.02);
    for (const k of [-0.45, 0.45]) s.onEdge(look.glass, south, u + k - 0.4, u + k + 0.4, g + 0.05, g + 2.2, 0.06, 0.02);
    s.onEdge(look.steel, south, u - 0.92, u + 0.92, g + 2.24, g + 2.32, 0.05, 0.05);
    porthole(s, look, south, u + (south.dir[0] > 0 ? -4 : 4), 22.2, 0.8);
    const [px, pz] = on(south, u, 1.2); s.drape(s.pattern('paving', 0xc9bfa9), box4(px - 1.5, pz - 1.2, px + 1.5, pz + 2.2), 0.07, 1.2);
  }
  // Three-corner block at the street end.
  const tri: Ring = [[-342.6, -340.5], [-327.9, -325.2], [-357, -325.3]];
  const first = clipCorner(tri, [-357, -325.3], 1.3), { ring: cut, wedge: spur } = clipCorner(first.ring, [-327.9, -325.2], 1.2);
  s.prism(look.black, first.wedge, up(16), up(roof + 0.64)); s.prism(look.wall, spur, up(17), up(roof + 0.65));
  block(s, look, cut, [17.1, 21.2], roof + 0.3, (e) => faces(e) === 's' ? '' : e.normal[0] < 0 ? '.QQ' : 'w.', { depth: 0.4 });
  const west = edgeNear(tri, -350, -333), slot = edgeNear(tri, -342, -325.2);
  prow(s, look, west, west.length - 3.1, west.length, 17, 21.1, roof + 0.55, 2);
  prow(s, look, slot, 0, 3.1, 17, 21.1, roof + 0.55, 2);
  if (Math.hypot(west.b[0] + 357, west.b[1] + 325.3) > 1) prow(s, look, west, 0, 3.1, 17, 21.1, roof + 0.55, 2);
  for (const e of [west, edgeNear(tri, -335, -333)]) courses(s, look, e, [21, 23.4, 24.3, 24.95], e === west ? 0 : 0, e === west ? west.length - 3.2 : e.length);
  // Infill behind the triangle, a step lower.
  block(s, look, [[-336.5, -335], [-327.9, -335.4], [-314.4, -323.7], [-327, -325.2]], [19.4], 24.1, (e) => e.normal[0] > 0.4 ? 'D.M' : e.normal[1] < -0.8 ? 'M' : '', { depth: 0.4 });
  // Stair in the cleft between the two, up to a teal door.
  const base = groundAsl(-351.4, -324.4);
  s.stairs(look.tan, [-350.4, base, -324.35], [-346.4, base + 2.5, -324.35], 1.55, 0.18); s.box(look.tan, -345.6, -324.35, base, base + 2.5, 1.7, 1.55, 0, true, true);
  s.box(look.wall, -344.4, -324.35, base, up(23.6), 0.7, 1.7, 0, true); s.box(look.dark, -344.8, -324.35, base + 2.55, base + 4.75, 0.06, 1); s.box(look.steel, -344.79, -324.35, base + 4.75, base + 4.85, 0.12, 1.2);
  const rail = Math.atan2(2.5, 4);
  s.beam(look.steel, [-350.4, base + 0.95, -323.75], [-346.4, base + 2.5 + 0.95, -323.75], 0.06); void rail;

  // The name stands near the high corner over the street.
  const near = on(street, 5.6, 0.07), other = on(street, street.length - 5.6, 0.07), pick = near[0] < other[0] ? near : other;
  s.text('School of\nGlobal Policy and Strategy', pick[0], up(23.55), pick[1], street.yaw, 0.5, '#2c2d2e');
  // White bicycle rail and a bollard on the forecourt.
  for (const x of [-349.6, -346.8]) s.rail([[x, groundAsl(x, -318.4), -318.4], [x + 2.2, groundAsl(x + 2.2, -316.4), -316.4]], look.steel, { height: 0.95, infill: 'pickets', spacing: 1.4 });
  s.box(look.metal, -309, -315, up(roof), up(roof + 0.9), 3.4, 2.2, Math.PI / 4); s.box(look.metal, -331, -307, up(roof), up(roof + 0.7), 2, 2);
  return s.finish();
};

/** Faculty offices: the long three-storey bar, its open stair to the court, the braced link and the pavilions. */
export const policyOffices: FacadeBuilder = (context) => {
  const s = Site.facade(context), look = stoneLook(s), upper = { ...look, wall: look.mauve }, thin = { depth: 0.45 };
  const x0 = -335.2, x1 = -329, back = -376.4, mouth = -369.65;
  const bar: Ring = [[-341.7, -380.5], [-334.9, -380.8], [-310.5, -406.1], [-307, -402.7], [-305.2, -402.7], [-305.3, -407.6], [-295.8, -407.7], [-291.2, -404.8], [-290.3, -397.1], [-303.6, -397], [-328, -371.4], [-326.2, -369.6],
    [x1, -369.6], [x1, back], [x0, back], [x0, -369.7], [-336.3, -369.7], [-341.4, -375.3]];
  const long = (e: FacadeEdge) => e.length > 25, tower = (e: FacadeEdge) => faces(e) === 'w' && e.length > 4 && e.a[0] < -340;
  block(s, look, bar, [18.4, 22.4], 26.66, (e, i) => tower(e) || e.length < 5.5 ? '' : long(e) ? (i || e.normal[0] > 0 ? 'M' : '') : faces(e) === 'e' && e.a[0] > -300 ? 'M' : '', { ...thin, roof: false });
  block(s, upper, bar, [26.5], 30.7, (e) => long(e) ? 'ss' : e.a[0] > -312 && e.length > 5.5 ? 's' : '', { ...thin, foot: 26.4, solid: false });
  for (const e of edgesOf(orientRing(bar))) if (e.length > 5 && Math.hypot(e.a[0] + 332, e.a[1] + 373) > 4.5) courses(s, look, e, [29.7, 26.4]);
  // Stair hall: a stone frame three storeys high, open to the court.
  const front = edgeNear(bar, -327.6, -369.6), z = mouth;
  s.box(look.mauve, (x0 + x1) / 2, (z + back) / 2, up(29.4), up(30.95), x1 - x0 + 0.1, z - back);
  s.box(look.steel, (x0 + x1) / 2, (z + back) / 2, up(29.34), up(29.4), x1 - x0 - 0.05, z - back - 0.05);
  const g = 20, landings = [22.4, 26.5], hall = s.tone(0xd9d0bf);
  s.box(hall, (x0 + x1) / 2, (z + back) / 2, up(18), up(g), x1 - x0, z - back, 0, true, true);
  let from = g;
  for (const to of landings) {
    const mid = (from + to) / 2;
    // Up the left side to a half landing, back down the right side to the deck in front.
    s.stairs(hall, v(x0 + 0.85, from, -372.1), v(x0 + 0.85, mid, -375), 1.5, 0.17, 0.22, true);
    s.box(hall, (x0 + x1) / 2, -375.7, up(mid - 0.25), up(mid), x1 - x0, 1.45, 0, true, true);
    s.stairs(hall, v(x1 - 0.85, mid, -375), v(x1 - 0.85, to, -372.1), 1.5, 0.17, 0.22, true);
    s.rail([v(x0 + 1.65, from, -372.1), v(x0 + 1.65, mid, -375), v(x1 - 1.65, mid, -375), v(x1 - 1.65, to, -372.1)], look.steel, { rails: 3, height: 1 });
    // Deck with a bowed edge.
    const bow: PlanPoint[] = [[x0, -372.1], [x1, -372.1], [x1, z - 0.1], ...Array.from({ length: 7 }, (_, i): PlanPoint => { const t = i / 6; return [x1 - 0.5 - (x1 - x0 - 1) * t, z + 0.55 * Math.sin(Math.PI * t) ** 0.5]; }), [x0, z - 0.1]];
    s.prism(look.steel, orientRing(bow), up(to - 0.3), up(to - 0.02)); s.box(hall, (x0 + x1) / 2, (-372.1 + z) / 2, up(to - 0.05), up(to), x1 - x0, z + 372.1, 0, true, true);
    s.rail(bow.slice(2).map(([x, zz]) => v(x, to, zz)), look.steel, { rails: 5, size: 0.055, spacing: 2 });
    s.rail([v(x0 + 1.65, to, -372.05), v(x1 - 1.65, to, -372.05)], look.steel, { rails: 4, height: 1 });
    from = to;
  }
  s.column(look.mauve, -332.1, z - 0.55, up(g), up(29.4), 0.62, true);
  for (const y of [g, ...landings]) { s.box(look.dark, x0 + 0.03, -371, up(y + 0.02), up(y + 2.15), 0.06, 1); s.box(look.dark, x1 - 0.03, -371, up(y + 0.02), up(y + 2.15), 0.06, 1); }
  courses(s, look, front, [29.7, 27.5]);
  // Two steps from the court.
  const step = groundAsl(-332, -367.6);
  s.stairs(hall, [-332.1, step - 0.05, -367.9], [-332.1, up(g), z + 0.1], x1 - x0 - 0.4, 0.16);

  // Louvred glass end over the street lawn.
  const glassEnd = edgeNear(bar, -341.55, -378);
  s.onEdge(look.glass, glassEnd, 0.2, glassEnd.length - 0.2, up(18.8), up(31.05), 0, 0.12);
  for (let y = 18.8; y < 31.1; y += 1.02) { s.onEdge(look.steel, glassEnd, 0.15, glassEnd.length - 0.15, up(y) - 0.05, up(y) + 0.05, 0.1, 0.1); s.onEdge(look.black, glassEnd, 0.2, glassEnd.length - 0.2, up(y) + 0.05, up(y) + 0.35, 0.11, 0.03); }
  for (let i = 0; i <= 3; i++) { const u = 0.2 + (glassEnd.length - 0.4) * i / 3; s.onEdge(look.steel, glassEnd, u - 0.05, u + 0.05, up(18.8), up(31.1), 0.1, 0.12); }

  // Link: glass below, white cross-braced frame above.
  const link: Ring = [[-350.3, -366], [-341.4, -375.3], [-336.5, -370.1], [-342.4, -365.9]];
  block(s, look, link, [18.6], 20.9, (e) => e.length > 7 ? 'g' : '', { depth: 0.3, roof: false });
  block(s, { ...look, wall: look.steel }, link, [20.9], 24.6, (e) => e.length > 7 ? 'g' : '', { depth: 0.3, foot: 20.6, solid: false });
  for (const e of edgesOf(orientRing(link))) {
    if (e.length < 7) continue;
    const n = Math.round(e.length / 3), top = up(24.3), low = up(21.1), at = (u: number, y: number): Vec3 => { const [x, zz] = on(e, u, 0.16); return [x, y, zz]; };
    for (let i = 0; i < n; i++) {
      const a = e.length * i / n, b = e.length * (i + 1) / n;
      s.beam(look.steel, at(a, low), at(b, top), 0.12, 0.12); s.beam(look.steel, at(a, top), at(b, low), 0.12, 0.12);
      s.onEdge(look.steel, e, a - 0.1, a + 0.1, up(20.6), up(24.6), 0.05, 0.2);
    }
  }

  // West pavilion: white upper box pushed out over the corner, with a gridded window that turns it.
  const pavilion: Ring = [[-357.7, -365.9], [-342.4, -365.8], [-342.3, -348.1], [-357.6, -348]];
  block(s, look, pavilion, [16.9], 20.9, (e) => faces(e) === 'e' ? 'GDG' : 'w.', { depth: 0.45, roof: false });
  const box = offsetRing(orientRing(pavilion), 0.55), lifted = { ...look, wall: s.pattern('panels', 0xe2ddd0, 0.6, 0.05), cells: { ...look.cells, w: { width: 2.3, gap: 1.7, sill: 1, head: 1, cols: 2, rows: 2 } } };
  block(s, lifted, box, [20.9], 25, (e) => faces(e) === 'e' ? 'w.w' : '.ww', { depth: 0.4, foot: 20.5, solid: false });
  for (const e of edgesOf(box)) {
    const west = faces(e) === 'w', north = faces(e) === 'n';
    if (!west && !north) continue;
    const corner = Math.hypot(e.a[0] + 358.2, e.a[1] + 366.4) < 1.5 ? 0 : e.length, u0 = corner ? e.length - 4.2 : 0, u1 = corner ? e.length : 4.2;
    s.onEdge(look.glass, e, u0, u1, up(21.4), up(24.6), 0, 0.08);
    for (let i = 0; i <= 3; i++) { const u = u0 + 1.4 * i; s.onEdge(look.steel, e, u - 0.05, u + 0.05, up(21.4), up(24.6), 0.05, 0.1); s.onEdge(look.steel, e, u0, u1, up(21.4 + 3.2 * i / 3) - 0.05, up(21.4 + 3.2 * i / 3) + 0.05, 0.05, 0.1); }
  }
  s.box(look.metal, -351, -356, up(25), up(25.7), 1.2, 1.2);
  // Garden walls in front of the link.
  for (const [a, b, top] of [[[-355.4, -371.6], [-347.6, -379.4], 19.7], [[-346.6, -384.4], [-339.6, -390.6], 21.4]] as [PlanPoint, PlanPoint, number][]) {
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; s.box(look.tan, mx, mz, groundAsl(mx, mz) - 1.4, up(top), Math.hypot(b[0] - a[0], b[1] - a[1]), 0.4, Math.atan2(a[1] - b[1], b[0] - a[0]), true);
  }

  // East: a glazed hall by the auditorium, reached under a slatted walk.
  block(s, look, [[-303.1, -378.1], [-290.4, -378.2], [-290.4, -370.3], [-303.1, -366.5]], [20.9], 26.1, (e) => faces(e) === 'e' ? 'M' : e.normal[1] > 0.5 ? 'GDG' : 'Q', { depth: 0.4 });
  for (const e of edgesOf(orientRing([[-303.1, -378.1], [-290.4, -378.2], [-290.4, -370.3], [-303.1, -366.5]]))) courses(s, look, e, [25.2, 25.75]);
  block(s, { ...look, parapet: 0.1 }, [[-307.3, -376.8], [-303.1, -377], [-303.1, -370.4], [-307.3, -370.3]], [21], 23.9, (e) => e.length > 3 ? 'g' : '', { depth: 0.3 });
  s.trellis(look.steel, look.steel, -299.8, -397, -293.3, -378.3, up(24.4), 'z', { posts: 4.6, pitch: 0.34 });
  s.drape(s.pattern('paving', 0xc9bfa9), box4(-299.8, -397, -293.3, -378.3), 0.07, 1.6);

  const crest = edgeNear(bar, -322, -393.5);
  for (const [t, w] of [[0.24, 5], [0.5, 3], [0.74, 4]]) { const [x, zz] = on(crest, crest.length * t, -4.4); s.box(look.metal, x, zz, up(30.7), up(31.6), w, 2, crest.yaw); }
  return s.finish();
};

const arc = (cx: number, cz: number, r: number, from: number, to: number, n: number): PlanPoint[] => Array.from({ length: n + 1 }, (_, i) => { const a = from + (to - from) * i / n; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });

/** Robinson Auditorium: a curved stone hall, cut straight on the north-east, with a glass lobby and planted terraces on the west. */
export const robinsonAuditorium: FacadeBuilder = (context) => {
  const s = Site.facade(context), look = stoneLook(s), { m } = s, cx = -302.4, cz = -346.6;
  const hall: Ring = [[-303.4, -358.3], [-290.7, -350.2], ...arc(cx, cz, 12.1, -0.06, Math.PI * 0.6, 14), [-307.6, -340.4], [-309, -346.6], [-307, -353.6]];
  const lobby: Ring = [...arc(cx, cz, 12.1, Math.PI * 0.6, Math.PI * 1.44, 14), [-303.4, -358.3], [-307, -353.6], [-309, -346.6], [-307.6, -340.4]];
  const curved = (e: FacadeEdge) => e.length < 3 && Math.hypot((e.a[0] + e.b[0]) / 2 - cx, (e.a[1] + e.b[1]) / 2 - cz) > 11;
  // Only outside walls are built twice: stone below, mauve stone above.
  const inside = (e: FacadeEdge) => (e.a[0] + e.b[0]) / 2 < -304.5 && Math.hypot((e.a[0] + e.b[0]) / 2 - cx, (e.a[1] + e.b[1]) / 2 - cz) < 10.2;
  block(s, look, hall, [20.4], 23.96, () => '', { depth: 0.35, roof: false, skip: inside });
  block(s, { ...look, wall: look.mauve }, hall, [], 26, () => '', { depth: 0.35, foot: 23.7, solid: false });
  for (const e of edgesOf(orientRing(hall))) if (!inside(e)) { courses(s, look, e, [25.6]); for (const y of [24.9, 23.7, 21.9]) s.onEdge(look.line, e, -0.02, e.length + 0.02, up(y) - 0.035, up(y) + 0.035, 0, 0.025); }
  // Lobby with tall glazing to the south-west and an open steel frame on its roof.
  const glazed = (e: FacadeEdge) => e.normal[0] < -0.1 && e.normal[1] > 0.12;
  block(s, { ...look, parapet: 0.4 }, lobby, [20.6], 24.6, (e) => curved(e) ? (glazed(e) ? '' : e.normal[1] > -0.5 ? 's' : '') : '', { depth: 0.3, skip: inside });
  for (const e of edgesOf(orientRing(lobby))) {
    if (!curved(e) || !glazed(e)) { if (curved(e)) s.onEdge(look.line, e, 0, e.length, up(23.8), up(23.87), 0, 0.025); continue; }
    s.onEdge(look.glass, e, 0.06, e.length - 0.06, up(20.7), up(24.1), 0, 0.06);
    for (const y of [20.7, 23, 24.1]) s.onEdge(look.steel, e, 0, e.length, up(y) - 0.05, up(y) + 0.05, 0.04, 0.09);
    for (const u of [0, e.length / 2, e.length]) s.onEdge(look.steel, e, u - 0.05, u + 0.05, up(20.6), up(24.1), 0.04, 0.1);
  }
  for (let i = 0; i < 9; i++) { const a = Math.PI * (0.68 + 0.08 * i), p = [cx + Math.cos(a) * 11.6, cz + Math.sin(a) * 11.6], q = [cx + Math.cos(a) * 7.4, cz + Math.sin(a) * 7.4]; s.beam(look.steel, v(p[0], 25.6, p[1]), v(q[0], 25.6, q[1]), 0.12, 0.2); s.box(look.steel, p[0], p[1], up(24.6), up(25.6), 0.12, 0.12, -a); }
  s.box(m.plain(0x36464a, 0.4, 0.3), -309.4, -350.6, up(24.6), up(24.95), 2.4, 4, 0.2); s.box(look.metal, -299, -345, up(26), up(26.5), 1.3, 1.3);
  // Entrance: glass doors under a thin steel canopy, facing the court.
  const door = edgeNear(lobby, -310.4, -337.4), u = door.length / 2, [gx, gz] = on(door, u, 0.6), g = groundAsl(gx, gz);
  s.onEdge(look.steel, door, u - 1.2, u + 1.2, g - 0.3, g + 2.5, 0.05, 0.14); for (const k of [-0.55, 0.55]) s.onEdge(look.glass, door, u + k - 0.48, u + k + 0.48, g + 0.08, g + 2.38, 0.19, 0.03);
  const [kx, kz] = on(door, u, 1.3); s.box(look.steel, kx, kz, g + 2.75, g + 2.92, 4.6, 2.4, door.yaw);
  for (const k of [-2, 2]) { const [px, pz] = on(door, u + k, 2.2); s.column(look.steel, px, pz, groundAsl(px, pz) - 0.3, g + 2.8, 0.12, true); }
  const sign = edgeNear(hall, -300.6, -334.5), [tx, tz] = on(sign, sign.length / 2, 0.08);
  s.text('Robinson Auditorium', tx, up(23), tz, sign.yaw, 0.42, '#3a3b3c');
  // Terraced beds that wrap the west side.
  const soil = s.ground('mulch', 0x5d4736), leaf = m.plain(0x55702f, 1), red = m.plain(0x74503a, 1);
  for (const [r0, r1, top, seed] of [[12.4, 14.1, 22.1, 5], [14.1, 16.2, 21.3, 11]] as const) {
    const a0 = Math.PI * 0.94, a1 = Math.PI * 1.25, ring = orientRing([...arc(cx, cz, r1, a0, a1, 9), ...arc(cx, cz, r0, a1, a0, 9)]), r = random(seed);
    s.prism(look.tan, ring, up(19), up(top)); s.prism(soil, offsetRing(ring, -0.25), up(top - 0.2), up(top + 0.03)); s.collideRing(ring, up(19), up(top));
    for (let i = 0; i < 16; i++) { const a = a0 + (a1 - a0) * (i + 0.5) / 16, q = r0 + 0.5 + r() * (r1 - r0 - 1); shrub(s, i % 3 ? leaf : red, cx + Math.cos(a) * q, up(top), cz + Math.sin(a) * q, 0.55, 0.55 + r() * 0.35, i * 7 + seed, 26); }
  }
  return s.finish();
};

/** Circular court in the middle of the complex, with its name on the seat wall. */
export function policyCourt(m: DistrictMaterials) {
  const s = Site.ground('policy_court', m), pale = s.pattern('paving', 0xcfc3aa), wall = s.tone(0xb9b3a6), dark = m.plain(0x9c8d79, 0.9), steel = m.plain(0xe4e4dd, 0.5, 0.1), tan = s.tone(0xcdb68d);
  const cx = -332.6, cz = -355.4, circle = (r: number): PlanPoint[] => orientRing(Array.from({ length: 36 }, (_, i) => [cx + Math.cos(i * Math.PI / 18) * r, cz + Math.sin(i * Math.PI / 18) * r]));
  s.drape(pale, circle(7.8), 0.055, 1.2);
  s.drape(s.tone(0xcfc3aa), box4(-335.2, -368.2, -329.2, -361.8), 0.06, 0.8);
  for (const r of [2.6, 7.2]) { const ring = circle(r); for (let i = 0; i < 36; i++) s.path(dark, [ring[i], ring[(i + 1) % 36]], 0.22, 0.085); }
  // Seat walls on the uphill side, open to the paths and the stair.
  for (const e of edgesOf(circle(8.1))) {
    const a = Math.atan2((e.a[1] + e.b[1]) / 2 - cz, (e.a[0] + e.b[0]) / 2 - cx);
    if (!(a > -1.12 && a < 0.35 || a > 1.95 && a < 2.7)) continue;
    const g = groundAsl(...on(e, e.length / 2, -0.6));
    s.onEdge(wall, e, -0.05, e.length + 0.05, g - 0.6, g + 0.48, -0.2, 0.45);
    s.collide((e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2, g - 0.4, g + 0.48, e.length, 0.45, e.yaw, true);
  }
  // Sloping name stone behind the seat wall.
  const a = -0.78, nx = cx + Math.cos(a) * 8.75, nz = cz + Math.sin(a) * 8.75, ng = groundAsl(nx, nz), yaw = -a - Math.PI / 2;
  s.box(tan, nx, nz, ng - 0.5, ng + 0.95, 5.2, 0.5, yaw, true);
  s.text('Robinson Building Complex', nx - Math.cos(a) * 0.27, ng + 0.68, nz - Math.sin(a) * 0.27, yaw, 0.3, '#6f6a5f', '500 90px Optima, Georgia, serif');
  // Steps with white handrails down to the library.
  for (const x of [-332.6, -329.8]) s.rail([[x, groundAsl(x, -346.6), -346.6], [x, groundAsl(x, -341.8), -341.8]], steel, { rails: 0, height: 0.9, size: 0.06, spacing: 2.2 });
  // Clipped hedges and low planting beside the walks.
  const hedge = m.plain(0x3f5a2a, 1), soil = s.ground('mulch', 0x5d4736), r = random(17);
  planter(s, tan, soil, [[-325.4, -363.2], [-318.8, -366.6], [-318, -364.2], [-323.6, -360.4]], 0.35);
  for (let i = 0; i < 14; i++) { const x = -324.4 + r() * 5, z = -363 - (x + 324.4) * 0.38 + r() * 1.4, y = groundAsl(x, z); shrub(s, hedge, x, y + 0.3, z, 0.55, 0.7, i + 3, 24); }
  const { colliders = [] } = s.finish();
  return { group: s.batch.finish(), colliders };
}
