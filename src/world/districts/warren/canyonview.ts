import type * as THREE from 'three';
import { edgesOf, orientRing, type FacadeBuilder, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { OCEAN_Y } from '../../terrain';
import { Frame, groundAsl, lowest, offsetRing, Site, type Opening, type Vec3 } from '../sio/kit';

/*
 * Canyonview Aquatic and Climbing Center. Two boxes with sunken roofs full of pool-heating collectors, joined by a
 * low office and a glazed entrance bay under a leaning metal roof. Layout from the aerial and the recreation
 * department's drone photograph, which shows the east and south sides; the west side is seen from the pool stands.
 * World plan metres; heights below are over the pool deck.
 */
const LOCKERS: PlanPoint[] = [[526.2, 33.6], [541, 31.6], [545.6, 64], [531, 66.8]];
const HALL: PlanPoint[] = [[525.4, 69.4], [556.6, 64.7], [558.2, 79.4], [527.6, 83.2]];
const OFFICE: PlanPoint[] = [[544.6, 56.3], [555.5, 54.7], [556.1, 58.8], [545.2, 60.4]];
/** Entrance bay: its front, seen from the court, runs from the hall to the pool gate. */
const BAY_SOUTH: PlanPoint = [559.8, 65.9], BAY_NORTH: PlanPoint = [558.7, 58.4];

export const canyonview: FacadeBuilder = (context) => {
  const site = Site.facade(context), { m } = site, deck = context.baseY - OCEAN_Y, up = (y: number) => deck + y;
  const cast = site.pattern('boardForm', 0xcabfae, 0.92), stucco = site.pattern('sheetMetal', 0xdccfb9, 0.94), cap = site.tone(0xe4dccb), roof = site.tone(0x9b968c), joint = m.plain(0xb3a68f, 0.95);
  const seam = site.pattern('seam', 0x8fa09c, 0.5, 0.3), steel = m.plain(0xb9bcb8, 0.45, 0.4), timber = site.pattern('boardsH', 0xb0a48f, 0.9), dark = m.plain(0x2d3032, 0.6, 0.2), white = m.plain(0xf0eee6, 0.7), door = m.plain(0x515a5c, 0.55, 0.2);

  // Boxes with parapets round a sunken roof, cast or plastered in panels.
  const box = (ring: PlanPoint[], top: number, wall: THREE.Material, panel: number, openings: (edge: FacadeEdge) => Opening[]) => {
    site.walls(ring, up(top), wall, openings, { depth: 0.24 });
    const inner = offsetRing(orientRing(ring), -0.45);
    site.prism(roof, inner, up(top - 1.25), up(top - 1.1));
    // The core of the walls stops at the top, so the well is lined and closed by its coping.
    site.prism(cap, offsetRing(orientRing(ring), 0.06), up(top), up(top + 0.12), [inner]);
    for (const e of edgesOf(orientRing(ring))) for (let u = panel; u < e.length - 1; u += panel) site.onEdge(joint, e, u - 0.012, u + 0.012, lowest(orientRing(ring)), up(top), 0, 0.006);
    return inner;
  };
  const facing = (e: FacadeEdge, x: number, z: number) => e.normal[0] * x + e.normal[1] * z > 0.85;
  box(LOCKERS, 5.2, cast, 4.8, (e) => {
    const glazed = (u: number, w: number, y0: number, y1: number, cols = 2): Opening => ({ u0: u - w / 2, u1: u + w / 2, y0: up(y0), y1: up(y1), cols, frame: dark });
    const leaf = (u: number, w = 1.1): Opening => ({ u0: u - w / 2, u1: u + w / 2, y0: up(0), y1: up(2.2), fill: door, door: true });
    // Pool side east: glazed team room doors at the north end, then plain doors under the pergola.
    if (facing(e, 1, 0)) { const from = (north: number) => e.dir[1] > 0 ? north : e.length - north; return [{ ...glazed(from(4.6), 2.4, 0, 2.3, 3), door: true }, glazed(from(8.2), 1.6, 1.1, 2.3), leaf(from(13)), leaf(from(19.5))]; }
    if (facing(e, -1, 0)) return [5, 10.5, 16, 21.5, 27].flatMap((u, i) => [leaf(u), glazed(u + 2.4, 1.6, 1.5, 2.4, i % 2 ? 1 : 2)]);
    return facing(e, 0, -1) ? [leaf(4), leaf(10)] : [];
  });
  box(HALL, 7.4, stucco, 7.6, (e) => facing(e, -1, 0) ? [3, 7.4, 11.6].map((u) => ({ u0: u - 0.9, u1: u + 0.9, y0: up(0), y1: up(2.3), cols: 2, frame: dark, door: true })) : []);

  // Collector racks: black tube mats on struts, high side to the north. `lines` are the header pipes.
  const rack = (f: Frame, s0: number, s1: number, t: number, deep: number, roofY: number, lines: number) => {
    const mat = m.plain(0x1d1b1d, 0.8), low = up(roofY + 0.25), high = up(roofY + 0.25 + deep * 0.36), at = (s: number, k: number): Vec3 => f.p(s, high + (low - high) * k, t + deep * k);
    site.slab(mat, [at(s0, 0), at(s1, 0), at(s1, 1), at(s0, 1)], 0.05);
    for (let i = 0; i <= lines; i++) { const s = s0 + (s1 - s0) * i / lines, a = at(s, 0), b = at(s, 1); site.beam(steel, [a[0], a[1] + 0.03, a[2]], [b[0], b[1] + 0.03, b[2]], 0.05, 0.03); }
    for (const k of [0, 1]) site.beam(steel, at(s0, k), at(s1, k), 0.07);
    const legs = Math.round((s1 - s0) / 3.2);
    for (let i = 0; i <= legs; i++) { const s = s0 + 0.15 + (s1 - s0 - 0.3) * i / legs, a = at(s, 0.02), [x, y, z] = a; site.beam(steel, [x, up(roofY), z], [x, y, z], 0.06); site.beam(steel, [x, up(roofY), z], at(s, 0.7), 0.05); }
  };
  const lockers = new Frame(526.2, 33.6, 14.8, -2), hall = new Frame(525.4, 69.4, 31.2, -4.7);
  for (let i = 0; i < 6; i++) rack(lockers, 1.1, 13.7, 1.2 + i * 4.65, 3.5, 4.1, 5);
  for (const [s0, s1] of [[1.2, 14], [16.2, 30]]) for (let i = 0; i < 3; i++) rack(hall, s0, s1, 1 + i * 4.35, 3.7, 6.3, 12);
  // Pipes along the middle of the hall roof, and the plant at the south end of the locker roof.
  for (const s of [14.7, 15.2]) site.beam(steel, hall.p(s, up(6.6), 0.8), hall.p(s, up(6.6), 13), 0.16, 0.16, 'cylinder');
  for (const [s, t, w, h] of [[3, 29.8, 1.4, 1], [7.4, 30.2, 2.2, 1.3], [11.6, 29.4, 1.2, 0.8]]) lockers.box(site, steel, s - w / 2, s + w / 2, t - 0.6, t + 0.6, up(4.1), up(4.1 + h));

  // Low office with an overhanging metal-edged roof.
  site.walls(OFFICE, up(3), timber, (e) => facing(e, 0, -1) ? [1.7, 4.4, 7.1, 9.6].map((u) => ({ u0: u - 1, u1: u + 1, y0: up(0.95), y1: up(2.3), cols: 2, frame: white })) : facing(e, 1, 0) ? [{ u0: 1.2, u1: 3, y0: up(0.1), y1: up(2.35), cols: 2, frame: dark, door: true }] : []);
  site.prism(site.tone(0xcac3b4), offsetRing(orientRing(OFFICE), 0.55), up(3), up(3.2)); site.band(steel, offsetRing(orientRing(OFFICE), 0.55), up(2.94), up(3.26), 0, 0.05);

  entranceBay(site, up, { seam, cast, white, dark, steel, timber });

  // Pergola along the pool side of the lockers: paired beams on square posts, the inner half roofed.
  const wall = new Frame(541, 31.6, 4.6, 32.4), top = 2.95;
  for (const t of [-0.55, -2.9]) wall.box(site, cast, 6, 23.6, t - 0.09, t + 0.09, up(top), up(top + 0.3));
  for (let s = 6.1; s < 23.6; s += 1.46) wall.box(site, cast, s - 0.06, s + 0.06, -3.4, -0.1, up(top + 0.3), up(top + 0.52));
  for (let s = 6.6; s < 23.6; s += 4.2) wall.box(site, cast, s - 0.16, s + 0.16, -3.06, -2.74, up(-0.4), up(top), true);
  site.slab(seam, [wall.p(14.6, up(top + 0.85), -0.1), wall.p(23.6, up(top + 0.85), -0.1), wall.p(23.6, up(top + 0.56), -1.7), wall.p(14.6, up(top + 0.56), -1.7)], 0.07, steel);
  // Lean-to roofs over the doors on the north and west.
  const lean = (f: Frame, s0: number, s1: number, reach: number) => {
    site.slab(seam, [f.p(s0, up(3.2), 0), f.p(s1, up(3.2), 0), f.p(s1, up(2.75), reach), f.p(s0, up(2.75), reach)], 0.08, steel);
    const n = Math.round((s1 - s0) / 3.4), out = Math.sign(reach);
    for (let i = 0; i <= n; i++) { const s = s0 + 0.12 + (s1 - s0 - 0.24) * i / n, [x, z] = f.at(s, reach - out * 0.15); site.box(steel, x, z, groundAsl(x, z) - 0.3, up(2.72), 0.1, 0.1, f.yaw, true); site.beam(steel, f.p(s, up(3.05), 0), f.p(s, up(2.64), reach), 0.07, 0.12); }
  };
  lean(lockers, 0, 14.9, -2.3); lean(new Frame(526.2, 33.6, 4.8, 33.2), 18.6, 32.8, 2.2);
  lean(new Frame(525.4, 69.4, 2.2, 13.8), 0.2, 13.8, 2.1);

  // White board with the university's name towards the west pool.
  const west = edgesOf(orientRing(HALL)).find((e) => facing(e, -1, 0))!, mid = west.length / 2, bx = west.a[0] + west.dir[0] * mid, bz = west.a[1] + west.dir[1] * mid;
  site.onEdge(white, west, mid - 5, mid + 5, up(3.5), up(6.9), 0, 0.08);
  site.text('UC San Diego', bx + west.normal[0] * 0.1, up(5.2), bz + west.normal[1] * 0.1, west.yaw, 1.5, '#1f3a60', '700 100px "Trebuchet MS", Arial, sans-serif');
  return site.finish();
};

interface Paints { seam: THREE.Material; cast: THREE.Material; white: THREE.Material; dark: THREE.Material; steel: THREE.Material; timber: THREE.Material }

/** Glazed prow on posts, with pictures of the sports in its panes, under a metal roof that leans on the hall. */
function entranceBay(site: Site, up: (y: number) => number, p: Paints) {
  const f = new Frame(BAY_NORTH[0], BAY_NORTH[1], BAY_SOUTH[0] - BAY_NORTH[0], BAY_SOUTH[1] - BAY_NORTH[1]), long = Math.hypot(BAY_SOUTH[0] - BAY_NORTH[0], BAY_SOUTH[1] - BAY_NORTH[1]);
  // Along the front `s` runs south; `t` grows away from the court. Heads climb with the roof.
  const sill = 2.65, head = (s: number) => 3.75 + 1.55 * s / long, roofAt = (s: number) => up(head(s) + 0.38), deep = 3;
  site.slab(p.seam, [f.p(-0.6, roofAt(-0.6), -0.75), f.p(long + 0.5, roofAt(long + 0.5), -0.75), f.p(long + 0.5, roofAt(long + 0.5), 2.9), f.p(-0.6, roofAt(-0.6), 2.9)], 0.16, p.white);
  site.slab(p.seam, [f.p(-0.6, roofAt(-0.6), 2.9), f.p(long - 1.5, roofAt(long - 1.5), 2.9), f.p(long - 1.5, roofAt(long - 1.5), 13.4), f.p(-0.6, roofAt(-0.6), 13.4)], 0.16, p.white);
  site.beam(p.white, f.p(-0.65, roofAt(-0.6) - 0.16, -0.76), f.p(long + 0.55, roofAt(long + 0.5) - 0.16, -0.76), 0.09, 0.34);
  f.box(site, p.cast, 0, long, -0.05, 0.25, up(sill - 0.35), up(sill)); f.box(site, p.cast, long - 0.25, long, 0, deep, up(sill - 0.35), up(sill)); f.box(site, p.cast, 0, long, 0.2, deep, up(sill - 0.3), up(sill - 0.18));
  const panes = 5, pictures = [0x4f86a8, 0x3f7aa0, 0xc78a4d, 0x4d9aa8, 0xb8623f];
  const glazing = (s0: number, s1: number, t0: number, t1: number, h0: number, h1: number, picture: number, k: number) => {
    const [a, b] = [f.at(s0, t0), f.at(s1, t1)], quad = (lift: number, drop: number): Vec3[] => [[a[0], up(sill + lift), a[1]], [b[0], up(sill + lift), b[1]], [b[0], up(h1 - drop), b[1]], [a[0], up(h0 - drop), a[1]]];
    site.faces(site.glazing(0x2b3b44, 0xe2c48a), [quad(0, 0)]);
    // A swimmer or climber behind the glass: a band of water or rock, a body and a raised arm.
    const out = f.at(0, -0.02), o = f.at(0, 0), n = [out[0] - o[0], out[1] - o[1]], along = [b[0] - a[0], b[1] - a[1]], side = k > 4 ? [f.at(0.02, 0)[0] - o[0], f.at(0.02, 0)[1] - o[1]] : n;
    const at = (u: number, v: number): Vec3 => { const h = (h0 + (h1 - h0) * u) - sill; return [a[0] + along[0] * u + side[0], up(sill + 0.1 + (h - 0.25) * v), a[1] + along[1] * u + side[1]]; };
    site.faces(site.m.plain(picture, 0.6), [[at(0.08, 0), at(0.92, 0), at(0.92, 0.42 + 0.1 * (k % 2)), at(0.08, 0.55)]]);
    site.faces(site.m.plain(0xd9e5e6, 0.6), [[at(0.08, 0.55), at(0.92, 0.42 + 0.1 * (k % 2)), at(0.92, 1), at(0.08, 1)]]);
    const lift = (v: Vec3): Vec3 => [v[0] + side[0], v[1], v[2] + side[1]];
    site.faces(site.m.plain([0xa86b4c, 0xc08a68, 0x7c4e39][k % 3], 0.7), [[at(0.2, 0.36), at(0.62, 0.5), at(0.66, 0.62), at(0.22, 0.5)].map(lift), [at(0.52, 0.52), at(0.6, 0.5), at(0.86, 0.84), at(0.8, 0.88)].map(lift), [at(0.64, 0.6), at(0.74, 0.6), at(0.75, 0.74), at(0.65, 0.76)].map(lift)]);
  };
  const post = (s: number, t: number, foot: number, top: number) => f.box(site, p.cast, s - 0.1, s + 0.1, t - 0.12, t + 0.12, up(foot), up(top));
  for (let i = 0; i < panes; i++) { const [a, b] = [long * i / panes, long * (i + 1) / panes]; glazing(a, b, 0, 0, head(a), head(b), pictures[i], i); }
  for (let i = 0; i < 2; i++) glazing(long, long, deep * i / 2, deep * (i + 1) / 2, head(long), head(long), [0x2e5f49, 0x9b5134][i], 5 + i);
  for (let i = 0; i <= panes; i++) post(long * i / panes, 0, i % 2 ? sill - 0.3 : -0.5, head(long * i / panes) + 0.2);
  for (const t of [deep / 2, deep]) post(long, t, t === deep ? -0.5 : sill - 0.3, head(long) + 0.2);
  for (const i of [0, 2, 4, 5]) { const [x, z] = f.at(long * Math.min(i, 5) / panes, 0); if (i !== 5) site.collide(x, z, up(-0.4), up(sill), 0.24, 0.24, f.yaw); }

  // Recessed front: desk window, glazed doors and the lit lobby wall behind.
  const back = new Frame(...f.at(0, deep - 0.05), BAY_SOUTH[0] - BAY_NORTH[0], BAY_SOUTH[1] - BAY_NORTH[1]);
  const inner = back.rect(-0.2, 0, long, 0.5);
  site.walls(inner, up(3.8), p.timber, (e) => e.length > 5 && e.normal[0] > 0.8 ? [
    { u0: 0.9, u1: 2.7, y0: up(0), y1: up(2.35), cols: 2, frame: p.dark, door: true }, { u0: 3.2, u1: 5, y0: up(0), y1: up(2.35), cols: 2, frame: p.dark, door: true }, { u0: 5.4, u1: 7, y0: up(1), y1: up(2.3), cols: 2, frame: p.white },
  ] : [], { depth: 0.18 });
  f.box(site, site.m.glass(0xf0e8d2, 0xffe3b4), 1.2, long - 1.2, 1.35, 1.6, up(sill - 0.33), up(sill - 0.29));
  // Vending machines, bench, bins and the letters on the sill beam.
  const [sx, sz] = f.at(long / 2, -0.17);
  f.box(site, p.cast, 0.1, long - 0.1, -0.15, -0.05, up(sill - 0.3), up(sill - 0.05));
  site.text('CANYONVIEW AQUATIC & CLIMBING CENTER', sx, up(sill - 0.175), sz, f.yaw + Math.PI, 0.2, '#33434a');
  const front = edgesOf(orientRing(HALL)).find((e) => e.normal[0] > 0.85)!, u0 = front.dir[1] > 0 ? 0 : front.length, step = front.dir[1] > 0 ? 1 : -1;
  const against = (material: THREE.Material, from: number, to: number, y0: number, y1: number, out: number, d: number, solid = false) => {
    const a = u0 + step * from, b = u0 + step * to, u = (a + b) / 2, n = out + d / 2;
    site.box(material, front.a[0] + front.dir[0] * u + front.normal[0] * n, front.a[1] + front.dir[1] * u + front.normal[1] * n, up(y0), up(y1), Math.abs(b - a), d, front.yaw, solid);
  };
  against(p.dark, 2, 3, 0, 1.85, 0.05, 0.8, true); against(site.m.glass(0x7fa4b8, 0xbfe3ff), 2.08, 2.72, 0.5, 1.7, 0.85, 0.02);
  for (const x of [5.1, 7]) against(p.dark, x, x + 0.08, 0, 0.42, 0.25, 0.45);
  for (let i = 0; i < 4; i++) against(p.timber, 4.9, 7.3, 0.42, 0.46, 0.24 + i * 0.13, 0.1); against(p.timber, 4.9, 7.3, 0.62, 0.84, 0.16, 0.04); against(p.dark, 4.9, 7.3, 0, 0.4, 0.3, 0.3, true);
  for (const x of [9, 9.75]) { against(p.dark, x, x + 0.62, 0, 1.15, 0.1, 0.62, true); against(p.white, x + 0.12, x + 0.5, 0.82, 0.98, 0.72, 0.01); }
}
