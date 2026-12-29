import * as THREE from 'three';
import { OCEAN_Y } from '../../terrain';
import { orientRing, type FacadeBuilder, type PlanPoint } from '../facadeKit';
import { Frame, groundAsl, Site, type Vec3 } from '../sio/kit';
import { tubSeats, type Seat } from './seating';

/*
 * Triton Softball Field: the stand folded into the corner of the RIMAC Annex, the padded wall, backstop poles and
 * dugouts. The plan is read on the aerial, rows, rails and colours on the athletics department's photographs.
 * World plan metres, heights above sea level. The middle block runs along the slanted wall of the annex, and the
 * rows turn north and east at its ends.
 */
const N: PlanPoint = [0.668, -0.744], A: PlanPoint = [0.744, 0.668];
const FRONT = 213.7, WEST = -256.9, EAST = -512.2, NORTH_END = -523.7, EAST_END = -245, STAIR = 0.95;
const ROWS = 7, TREAD = 0.82, RISE = 0.43, WALK = 127.1, CONCOURSE = WALK + ROWS * RISE, DEPTH = ROWS * TREAD, WALL = 8.1, APRON = 1.15;

/** Front edge of a row, `t` metres behind the first one: north end, two corners, east end. */
function contour(t: number): PlanPoint[] {
  const x = WEST - t, z = EAST + t, d = FRONT - t;
  return [[x, NORTH_END], [x, (N[0] * x - d) / -N[1]], [(d - N[1] * z) / N[0], z], [EAST_END + STAIR, z]];
}

export const softballStand: FacadeBuilder = (context) => {
  const site = Site.facade(context), { m } = site;
  const concrete = site.tone(0xb9b0a1), tread = site.tone(0xa99f90), stucco = site.tone(0xb09c84), steel = m.plain(0xaeb4b5, 0.45, 0.45), navy = m.plain(0x1f3157, 0.7), seats: Seat[] = [];
  const corner = contour(0), f = new Frame(corner[1][0], corner[1][1], A[0], A[1]), long = Math.hypot(corner[2][0] - corner[1][0], corner[2][1] - corner[1][1]);
  // Two aisles climb straight up beside the middle block, a third along the east end.
  const aisles = [[-0.55, 0.5], [long - 0.5, long + 0.55]] as const, half = 0.24;

  for (let r = 0; r < ROWS; r++) {
    const t = r * TREAD, a = contour(t), b = contour(t + TREAD), y = WALK + (r + 1) * RISE, spine = contour(t + 0.42);
    for (let i = 0; i < 3; i++) {
      site.prism(tread, [a[i], a[i + 1], b[i + 1], b[i]], y - 0.95, y);
      const [p, q] = [contour(t + TREAD / 2)[i], contour(t + TREAD / 2)[i + 1]], length = Math.hypot(q[0] - p[0], q[1] - p[1]), dir: PlanPoint = [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
      site.collide((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, y - 0.95, y, length, TREAD, Math.atan2(-dir[1], dir[0]), true, 'stand_row');
      // Seats fill what the aisles and the folds leave free.
      const [u, v] = [spine[i], spine[i + 1]], run = Math.hypot(v[0] - u[0], v[1] - u[1]), facing: PlanPoint = [dir[1], -dir[0]];
      const free = (s: number) => {
        const x = u[0] + dir[0] * s, z = u[1] + dir[1] * s, along = (x - corner[1][0]) * A[0] + (z - corner[1][1]) * A[1];
        return s > (i ? 0.3 : 0.32) && s < run - (i === 2 ? STAIR + half + 0.06 : 0.3) && aisles.every(([s0, s1]) => along < s0 - half || along > s1 + half);
      };
      let first = -1;
      for (let s = 0.05; s < run; s += 0.05) {
        if (first < 0 && free(s)) first = s;
        if (first < 0 || free(s + 0.05)) continue;
        const count = Math.floor((s - first) / 0.51) + 1, start = (first + s - (count - 1) * 0.51) / 2;
        const at = (d: number): PlanPoint => [u[0] + dir[0] * d, u[1] + dir[1] * d];
        for (let k = 0; k < count; k++) { const [x, z] = at(start + k * 0.51); seats.push({ x, y, z, facing }); }
        const [p0, p1] = [at(start - 0.2), at(start + (count - 1) * 0.51 + 0.2)];
        site.beam(steel, [p0[0], y + 0.36, p0[1]], [p1[0], y + 0.36, p1[1]], 0.05);
        for (let d = start; d <= start + count * 0.51; d += 1.53) { const [x, z] = at(Math.min(d, start + (count - 1) * 0.51)); site.beam(steel, [x, y, z], [x, y + 0.36, z], 0.05); }
        first = -1;
      }
    }
    for (const [s0, s1] of aisles) f.box(site, concrete, s0, s1, t, t + TREAD / 2, y - RISE, y - RISE / 2);
    site.box(concrete, EAST_END + STAIR / 2, EAST + t + TREAD / 4, y - RISE, y - RISE / 2, STAIR, TREAD / 2);
  }
  tubSeats(site, context, seats, [0x243453, 0x2e4061]);
  const climb = (foot: PlanPoint, head: PlanPoint, width: number) => site.ramp([foot[0], WALK, foot[1]], [head[0], CONCOURSE, head[1]], width);
  for (const [s0, s1] of aisles) {
    const s = (s0 + s1) / 2;
    climb(f.at(s, -0.1), f.at(s, DEPTH), s1 - s0);
    for (const [r0, r1] of [[0.4, 3], [3.8, 6.4]]) {
      const p = (r: number, lift: number): Vec3 => { const [x, z] = f.at(s, r * TREAD); return [x, WALK + r * RISE + 0.25 + lift, z]; };
      site.beam(steel, p(r0, 0.9), p(r1, 0.9), 0.045, 0.045, 'cylinder');
      for (const r of [r0, r1]) site.beam(steel, p(r, -0.2), p(r, 0.9), 0.045, 0.045, 'cylinder');
    }
  }
  climb([EAST_END + STAIR / 2, EAST - 0.1], [EAST_END + STAIR / 2, EAST + DEPTH], STAIR);

  // Front walk on its retaining wall, with a stair down at each end inside a raking wall.
  const outer = contour(-APRON), y0 = WALK - 2.4;
  for (let i = 0; i < 3; i++) site.prism(concrete, [outer[i], outer[i + 1], corner[i + 1], corner[i]], y0, WALK);
  site.deck([...outer, ...[...corner].reverse()], y0, WALK);
  const guard = { rails: 3, spacing: 1.7, size: 0.045, height: 1.05 };
  site.rail(contour(-APRON + 0.08).map(([x, z]) => [x, WALK, z] as const), steel, guard);
  const raking = (a: PlanPoint, b: PlanPoint, ya: number, yb: number) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), side: PlanPoint = [-(b[1] - a[1]) / l * 0.13, (b[0] - a[0]) / l * 0.13];
    site.slab(concrete, [[a[0] - side[0], ya, a[1] - side[1]], [b[0] - side[0], yb, b[1] - side[1]], [b[0] + side[0], yb, b[1] + side[1]], [a[0] + side[0], ya, a[1] + side[1]]], 2.7);
    for (let k = 0; k < 4; k++) { const u = (k + 0.5) / 4, top = ya + (yb - ya) * u; site.collide(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, top - 2.7, top + 0.1, l / 4, 0.26, Math.atan2(-(b[1] - a[1]), b[0] - a[0])); }
  };
  const nx = WEST + APRON / 2, nFoot = groundAsl(nx, NORTH_END - 3) + 0.02, ez = EAST - APRON / 2, eFoot = groundAsl(EAST_END + STAIR + 3, ez) + 0.02;
  site.stairs(concrete, [nx, nFoot, NORTH_END - 2.75], [nx, WALK, NORTH_END], APRON, 0.17);
  site.stairs(concrete, [EAST_END + STAIR + 2.75, eFoot, ez], [EAST_END + STAIR, WALK, ez], APRON, 0.17);
  raking([WEST - DEPTH, NORTH_END - 0.13], [WEST, NORTH_END - 0.13], CONCOURSE + 0.45, WALK + 0.45); raking([WEST - 0.1, NORTH_END], [WEST - 0.1, NORTH_END - 3.3], WALK + 0.4, nFoot + 0.35);
  raking([EAST_END + STAIR + 0.13, EAST + DEPTH], [EAST_END + STAIR + 0.13, EAST], CONCOURSE + 0.45, WALK + 0.45); raking([EAST_END + STAIR, EAST + 0.1], [EAST_END + STAIR + 3.3, EAST + 0.1], WALK + 0.4, eFoot + 0.35);
  site.rail([[WEST + APRON - 0.06, WALK, NORTH_END], [WEST + APRON - 0.06, nFoot, NORTH_END - 2.75]], steel, { rails: 3, spacing: 1.4, size: 0.045 });
  site.rail([[EAST_END + STAIR, WALK, EAST - APRON + 0.06], [EAST_END + STAIR + 2.75, eFoot, EAST - APRON + 0.06]], steel, { rails: 3, spacing: 1.4, size: 0.045 });

  // Concourse under the annex, open at the east end to the steps of the upper terrace.
  const last = contour(DEPTH), wall = [f.at(-6, WALL), f.at(long + 6, WALL)];
  const floor: PlanPoint[] = [last[1], last[2], last[3], [EAST_END + STAIR, -503.6], [-252.9, -503.6], [-263.4, -513], [-263.4, last[1][1]]];
  site.prism(concrete, floor, CONCOURSE - 1.2, CONCOURSE); site.deck(floor, CONCOURSE - 1.2, CONCOURSE);
  const strip: PlanPoint[] = [last[0], last[1], [-263.4, last[1][1]], [-263, NORTH_END]];
  site.prism(concrete, strip, CONCOURSE - 1.2, CONCOURSE); site.deck(strip, CONCOURSE - 1.2, CONCOURSE);
  const head = (s0: number, s1: number) => { const [a, b] = [f.at(s0, DEPTH + 0.1), f.at(s1, DEPTH + 0.1)]; site.rail([[a[0], CONCOURSE, a[1]], [b[0], CONCOURSE, b[1]]], steel, { rails: 2, spacing: 1.6, size: 0.045, height: 1 }); };
  head(aisles[0][1] + 0.1, aisles[1][0] - 0.1);
  // Retaining wall of the terrace, and the steps up to it.
  const terrace = groundAsl(-250, -500.5), up: Vec3 = [-246.1, groundAsl(-246.1, -502.6) + 0.03, -502.8];
  site.box(stucco, -250.1, -503.4, CONCOURSE - 1, terrace + 0.25, 5.8, 0.35, 0, true);
  site.rail([[-252.9, terrace + 0.25, -503.4], [-247.3, terrace + 0.25, -503.4]], steel, { rails: 4, spacing: 1.6, size: 0.045, height: 1 });
  if (up[1] - CONCOURSE > 0.1) site.stairs(concrete, [-246.1, CONCOURSE, up[2] - Math.max(0.6, (up[1] - CONCOURSE) * 1.8)], up, 1.7, 0.17);
  site.rail([[EAST_END + STAIR + 0.1, CONCOURSE + 0.02, EAST + DEPTH], [EAST_END + STAIR + 0.1, CONCOURSE + 0.02, -503.8]], steel, guard);

  // Plain concrete between the stand and the padded wall.
  site.drape(site.tone(0xb5ad9f), orientRing([[-252.6, -528], [-252.3, -525.1], [-243.3, -517], [-239.5, -517], [-239.5, EAST - APRON], ...[...outer].reverse(), [WEST + APRON, -528]]), 0.14);

  field(site, { concrete, steel, navy });
  // Knotless net between the poles and up to the annex, over the seats.
  const lift = (v: Vec3): Vec3 => [v[0] - context.origin.x, v[1] - (context.baseY - OCEAN_Y), v[2] - context.origin.z], net: number[] = [];
  const west: PlanPoint = [-252.9, -526], south: PlanPoint = [-243.7, -517.2], top = 134.6, steps = 10;
  const front = (u: number): Vec3 => [west[0] + (south[0] - west[0]) * u, top - 1.5 * Math.sin(Math.PI * u), west[1] + (south[1] - west[1]) * u];
  const rear = (u: number): Vec3 => [wall[0][0] + (wall[1][0] - wall[0][0]) * u, 134.4, wall[0][1] + (wall[1][1] - wall[0][1]) * u];
  for (let i = 0; i < steps; i++) {
    const [p, q, r, s] = [front(i / steps), front((i + 1) / steps), rear((i + 1) / steps), rear(i / steps)].map(lift);
    net.push(...p, ...q, ...r, ...p, ...r, ...s);
    site.beam(steel, front(i / steps), front((i + 1) / steps), 0.025, 0.025, 'cylinder');
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(net, 3)); geometry.computeVertexNormals();
  const sheet = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0x6f7270, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, roughness: 1 }));
  sheet.name = 'backstop_net';
  site.batch.add(sheet);
  return site.finish();
};

/** Padded wall behind the plate, backstop poles in pairs and the two dugouts. */
function field(site: Site, p: { concrete: THREE.Material; steel: THREE.Material; navy: THREE.Material }) {
  const { m } = site, yellow = m.plain(0xe3a71d, 0.6), seam = m.plain(0x17264a, 0.8), dark = m.plain(0x23262c, 0.9), blue = m.plain(0x24458a, 0.55), wood = m.plain(0x8f8a80, 0.8);
  const line: readonly PlanPoint[] = [[-252.7, -534.6], [-252.4, -525.2], [-243.4, -517.2], [-234.9, -517.3]];
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]], g = new Frame(a[0], a[1], b[0] - a[0], b[1] - a[1]), l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 1.83), base = Math.min(groundAsl(...a), groundAsl(...b), groundAsl(...g.at(l / 2, 0)));
    g.box(site, p.navy, 0, l, -0.09, 0.09, base - 0.2, base + 1.2);
    for (let k = 1; k < n; k++) g.box(site, seam, l * k / n - 0.012, l * k / n + 0.012, -0.1, 0.1, base, base + 1.2);
    const [x, z] = g.at(l / 2, 0); site.collide(x, z, base - 0.2, base + 1.2, l, 0.2, g.yaw);
    if (i === 1) { const [tx, tz] = g.at(l / 2, -0.115); site.text('UC San Diego', tx, base + 0.68, tz, Math.atan2(N[0], N[1]), 0.75, '#e9e6da', 'italic 900 100px "Arial Black", Arial, sans-serif'); }
  }
  for (const [a, b] of [[[-252.95, -536.8], [-252.95, -534.2]], [[-252.95, -528.7], [-252.9, -526]], [[-243.7, -517], [-241.1, -517]], [[-236.2, -517], [-233.6, -517]]] as const) {
    const y = groundAsl(a[0], a[1]), top = 134.6;
    for (const [x, z] of [a, b]) { site.column(p.steel, x, z, y - 0.3, top, 0.2, true); site.box(p.steel, x, z, top, top + 0.06, 0.26, 0.26); }
    for (const h of [y + 2.9, y + 5.6]) site.beam(p.steel, [a[0], h, a[1]], [b[0], h, b[1]], 0.07, 0.07, 'cylinder');
  }
  // Dugouts: `s` along the field side, `t` away from it.
  for (const g of [new Frame(-219.2, -519, -1, 0), new Frame(-252.6, -549.4, 0, 1)]) {
    const long = 14.2, away = g.at(0, 1)[1] > g.at(0, 0)[1] || g.at(0, 1)[0] < g.at(0, 0)[0] ? 1 : -1, deep = 2.3 * away, y = Math.min(...[0, long / 2, long].map((s) => groundAsl(...g.at(s, deep / 2)))), lo = Math.min(0, deep), hi = Math.max(0, deep), back = away > 0 ? [hi - 0.2, hi] : [lo, lo + 0.2];
    const box = (material: THREE.Material, s0: number, s1: number, t0: number, t1: number, b: number, t: number, solid = false) => { g.box(site, material, s0, s1, Math.min(t0, t1), Math.max(t0, t1), y + b, y + t); if (solid) { const [x, z] = g.at((s0 + s1) / 2, (t0 + t1) / 2); site.collide(x, z, y + b, y + t, s1 - s0, Math.abs(t1 - t0), g.yaw); } };
    box(p.concrete, 0, long, back[0], back[1], -0.4, 2.35, true); box(p.navy, 0.2, long - 0.2, deep - 0.26 * away, deep - 0.2 * away, 0.1, 2.2);
    box(p.concrete, 0, 0.2, 0, deep, -0.4, 2.35, true); box(p.concrete, long - 0.2, long, 0, deep, -0.4, 2.35, true);
    box(p.concrete, -0.1, long + 0.1, lo - 0.1, hi + 0.1, 2.35, 2.55); box(yellow, -0.1, long + 0.1, -0.22 * away, -0.1 * away, 2.3, 2.6);
    box(wood, 0.7, long - 0.7, deep - 0.75 * away, deep - 0.35 * away, 0.42, 0.48); box(wood, 0.7, long - 0.7, deep - 0.36 * away, deep - 0.3 * away, 0.62, 0.86);
    for (let k = 0; k <= 5; k++) box(dark, 0.9 + (long - 1.9) * k / 5, 1 + (long - 1.9) * k / 5, deep - 0.7 * away, deep - 0.4 * away, 0, 0.42);
    for (let k = 0; k <= 4; k++) box(blue, long * k / 4 - 0.06 + (k ? k === 4 ? -0.08 : 0 : 0.08), long * k / 4 + 0.06 + (k ? k === 4 ? -0.08 : 0 : 0.08), 0, 0.12 * away, 0, 2.35);
    // Fence rail with a gap at each end to step out.
    for (const h of [0.35, 0.72, 1.08]) box(p.steel, 1.6, long - 1.6, 0.03 * away, 0.08 * away, h - 0.025, h + 0.025);
    { const [x, z] = g.at(long / 2, 0.06 * away); site.collide(x, z, y, y + 1.1, long - 3.2, 0.1, g.yaw); }
  }
}
