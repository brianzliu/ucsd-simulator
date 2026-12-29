import type * as THREE from 'three';
import { edgesOf, orientRing, type FacadeBuilder, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { Frame, groundAsl, Site, type Opening } from '../sio/kit';
import { seeded } from '../sio/metalBuilding';

/*
 * East Campus Office Building (Gensler with C.W. Driver, 2012). Tilt-up concrete panels with a rhythm of narrow windows
 * and folded metal shutters, and a glass corner under a slatted steel canopy. The north-west and north-east sides follow
 * the builders' photographs, the plan and roof plant the aerial. The other two sides continue the same panels.
 * `s` runs from the north corner along the entrance front and `t` out of that front.
 */
const F = new Frame(970.4, 491.6, -0.8276, 0.5615);
const FLOOR = 102.45, ROOF = 115, STOREY = 4.25, GLASS_S = 16, GLASS_T = -10.6;
/** The canopy, 28 m along the front and 18 m along the side. */
const CANOPY = { s0: -6.4, s1: 22, t0: -10.7, t1: 7.2, y: ROOF + 1.35 };
const PANEL = 6.1, WINDOW = 1.3;
const storeys = [0, 1, 2].map((i) => FLOOR + STOREY * i);

interface Paints { concrete: THREE.Material; strip: THREE.Material; brown: THREE.Material; slat: THREE.Material; silver: THREE.Material; frost: THREE.Material; clear: THREE.Material; lamp: THREE.Material; lime: THREE.Material; dark: THREE.Material }

/** Bays of a panel wall, counted from the end nearest the glass corner, with the way the shutters open. */
function bays(edge: FacadeEdge, near: PlanPoint) {
  const from = (p: PlanPoint) => Math.hypot(p[0] - near[0], p[1] - near[1]), flip = from(edge.a) > from(edge.b);
  const count = Math.max(1, Math.round(edge.length / PANEL)), width = edge.length / count;
  return { count, width, span: (a: number, b: number): [number, number] => flip ? [edge.length - b, edge.length - a] : [a, b], flip };
}

const windowsOf = (edge: FacadeEdge, near: PlanPoint, glassPart = 0) => {
  const { count, width, span } = bays(edge, near), out: (Opening & { from: number; to: number; row: number })[] = [];
  for (let i = 0; i < count; i++) for (let k = 0; k < 2; k++) for (const [row, y] of storeys.entries()) {
    const at = width * i + width * (k ? 0.76 : 0.3) + (seeded(edge.a[0] + i * 2 + k, edge.a[1], row) - 0.5) * 0.5;
    if (at < glassPart) continue;
    const [u0, u1] = span(at - WINDOW / 2, at + WINDOW / 2);
    out.push({ u0, u1, y0: y + (row ? 0.95 : 0.12), y1: y + (row ? 3.35 : 2.75), from: at - WINDOW / 2, to: at + WINDOW / 2, row });
  }
  return out;
};

/** Raised strips, the notch at each panel joint and a shutter at each window. */
function dress(site: Site, c: Paints, edge: FacadeEdge, near: PlanPoint) {
  const { count, width, span } = bays(edge, near), on = (m: THREE.Material, a: number, b: number, y0: number, y1: number, out: number, deep: number) => site.onEdge(m, edge, ...span(a, b), y0, y1, out, deep);
  for (let i = 0; i < count; i++) {
    const a = width * i;
    on(c.concrete, a, a + width - 0.36, ROOF + 0.28, ROOF + 0.82, -0.3, 0.3);
    on(c.strip, a, a + 0.62, FLOOR - 0.5, ROOF + 0.82, 0, 0.17);
    const seam = a + width * 0.53;
    on(c.strip, seam - 0.25, seam + 0.3, FLOOR - 0.5, ROOF + 0.82, 0, 0.09);
    // Blocks between the windows stand forward by a few centimetres, as the form liner left them.
    for (const [row, y] of storeys.entries()) for (const k of [0.3, 0.76]) {
      const at = a + width * k, w = 0.5 + 0.35 * seeded(a, k, row);
      on(c.strip, at - w, at + w * 0.4, y + (row ? 3.5 : 2.95), y + STOREY + (row === 2 ? 0.5 : 0.8), 0, 0.035 + 0.03 * seeded(k, a, row));
    }
  }
  for (const w of windowsOf(edge, near)) {
    const mid = (w.y0 + w.y1) / 2;
    // The leaf covers the far part of the opening; a side plate holds it off the wall.
    const a = w.from + 0.34, b = w.to + 0.12, foot = w.y0 - 0.12, head = w.y1 + 0.1, out = w.row ? 0.42 : 0.2;
    on(c.brown, a, b, foot, head, out, 0.03);
    for (let k = 0; k <= 3; k++) { const u = a + (b - a - 0.07) * k / 3; on(c.slat, u, u + 0.07, foot, head, out + 0.03, 0.05); }
    for (const y of [foot, mid, head - 0.05]) on(c.slat, a, b, y, y + 0.05, out + 0.03, 0.065);
    on(c.brown, b - 0.035, b, foot, head, 0, out + 0.03);
    on(c.slat, a, a + 0.05, mid, mid + 0.05, 0, out);
  }
}

/** Curtain wall: mullions every 1.33 m and frosted panes that slip up and down from one column to the next. */
function curtain(site: Site, c: Paints, edge: FacadeEdge, open: (u: number, y: number) => boolean) {
  const count = Math.round(edge.length / 1.33), w = edge.length / count, top = ROOF + 0.35;
  for (let i = 0; i < count; i++) {
    const u0 = i * w, u1 = u0 + w;
    for (const [row, y] of storeys.entries()) {
      const slip = [-0.5, 0, 0, 0.45][Math.floor(seeded(u0 + edge.a[0], edge.a[1], row) * 4)], y0 = row ? y - 0.75 + slip : FLOOR, y1 = row ? y + 0.55 + slip : FLOOR + 0.9;
      if (open((u0 + u1) / 2, (y0 + y1) / 2)) continue;
      site.onEdge(c.frost, edge, u0 + 0.02, u1 - 0.02, y0, y1, 0, 0.035);
      for (const k of [y0, y1]) site.onEdge(c.silver, edge, u0, u1, k - 0.025, k + 0.025, 0, 0.06);
      if (row && seeded(u0, edge.a[1], row + 7) > 0.72) site.onEdge(c.frost, edge, u0 + 0.02, u0 + w * 0.55, y1, Math.min(top - 0.1, y1 + 2.2), 0, 0.035);
    }
  }
  for (let i = 0; i <= count; i++) site.onEdge(c.silver, edge, i * w - 0.03, i * w + 0.03, open(i * w - 0.05, FLOOR + 1) && open(i * w + 0.05, FLOOR + 1) ? FLOOR + 7.9 : FLOOR, top, 0, 0.09);
  for (const y of [FLOOR + 0.02, top]) site.onEdge(c.silver, edge, 0, edge.length, y - 0.04, y + 0.05, 0, 0.1);
}

/** Slats in panels of eight, some let down a little and a few left open to the sky. */
function canopy(site: Site, c: Paints) {
  const { s0, s1, t0, t1, y } = CANOPY, bay = (s1 - s0) / 10;
  const strip = (a: number, b: number, from: number, to: number) => {
    const n = Math.max(1, Math.round((b - a) / bay)), rows = Math.round((to - from) / 0.3), len = (b - a) / n;
    for (let i = 0; i < n; i++) for (let k = 0; k < rows; k++) {
      const group = Math.floor(k / 6), pick = seeded(a + i, from + group, 3), t = from + (k + 0.5) * (to - from) / rows;
      if (pick > 0.86 && k % 6 > 1 && k % 6 < 5) continue;
      F.box(site, c.slat, a + len * i + 0.02, a + len * (i + 1) - 0.02, t - 0.06, t + 0.06, y - (pick < 0.3 ? 0.16 : 0), y + 0.06 - (pick < 0.3 ? 0.16 : 0));
    }
  };
  strip(s0, s1, 0.4, t1); strip(s0, -0.4, t0, 0.4);
  // Edge channels, the beams over the columns and outriggers that run back over the roof.
  const line = (a: readonly [number, number], b: readonly [number, number], w: number, h: number, lift = 0.12) => site.beam(c.brown, F.p(a[0], y + lift, a[1]), F.p(b[0], y + lift, b[1]), w, h);
  line([s0, t1], [s1, t1], 0.12, 0.42); line([s0, t0], [s0, t1], 0.12, 0.42); line([s1, 0], [s1, t1], 0.12, 0.42); line([s0, t0], [0, t0], 0.12, 0.42);
  for (const t of [0.4, 2.7, 4.9]) line([s0, t], [s1, t], 0.14, 0.24, 0.2);
  for (const s of [-3.4, -0.5]) line([s, t0], [s, t1], 0.14, 0.24, 0.2);
  for (const s of COLUMNS) line([s, t1], [s, -2.4], 0.16, 0.3, 0.3);
  for (const t of [-3, -8.6]) line([s0, t], [2.4, t], 0.16, 0.3, 0.3);
  for (const s of COLUMNS.slice(1)) site.beam(c.brown, F.p(s, ROOF, -2.3), F.p(s, y + 0.3, -2.3), 0.12);
  for (const [s, t] of [...COLUMNS.map((s) => [s, 4.9] as const), [-4.9, -3] as const]) {
    const [x, z] = F.at(s, t), g = groundAsl(x, z);
    site.column(c.brown, x, z, g - 0.3, y - 0.1, 0.4, true);
    site.column(c.dark, x, z, y - 2.6, y - 2.5, 0.52); site.column(c.brown, x, z, y - 0.5, y - 0.1, 0.5);
    // Up-and-down lights on the columns.
    F.box(site, c.dark, s + 0.2, s + 0.5, t - 0.14, t + 0.14, FLOOR + 5.6, FLOOR + 6.2);
    F.box(site, c.lamp, s + 0.24, s + 0.46, t - 0.1, t + 0.1, FLOOR + 5.57, FLOOR + 5.6); F.box(site, c.lamp, s + 0.24, s + 0.46, t - 0.1, t + 0.1, FLOOR + 6.2, FLOOR + 6.23);
  }
  // The canopy folds down as a screen across the north-east side.
  const foot = FLOOR + 3.5, rows = 4, high = (y - foot) / rows;
  for (let r = 0; r <= rows; r++) line([s0, t0], [0, t0], 0.08, 0.12, foot + high * r - y);
  for (const s of [s0 + 0.06, -4.3, -2.1, -0.1]) site.beam(c.brown, F.p(s, foot, t0), F.p(s, y, t0), 0.12);
  for (let r = 0; r < rows; r++) for (let i = 0; i < 3; i++) {
    const a = s0 + 0.1 + i * 2.13, dense = seeded(r, i, 5), n = dense > 0.78 ? 0 : dense > 0.4 ? 13 : 9;
    for (let k = 0; k < n; k++) F.box(site, c.slat, a + 2.1 * (k + 0.5) / n - 0.035, a + 2.1 * (k + 0.5) / n + 0.035, t0 - 0.05, t0 + 0.05, foot + high * r, foot + high * (r + 1));
  }
}
const COLUMNS = [-3.6, 2, 7.6, 13.2, 18.8];

/** Two-storey doorway in a folded brown frame, with lime walls behind the glass. */
function entrance(site: Site, c: Paints) {
  const a = 9.4, b = GLASS_S, head = FLOOR + 7.6;
  F.box(site, c.brown, a - 0.3, b + 0.35, -0.2, 2.6, head, head + 0.3);
  F.box(site, c.lamp, a + 0.6, b - 0.6, 1.2, 1.3, head - 0.03, head);
  F.box(site, c.brown, b, b + 0.35, -0.1, 2.6, FLOOR - 0.4, head, true);
  for (let i = 0; i < 12; i++) F.box(site, c.slat, b - 0.05, b, i * 0.21 + 0.05, i * 0.21 + 0.15, FLOOR, head);
  const cols = 5, w = (b - a) / cols;
  for (let i = 0; i < cols; i++) for (const [y0, y1] of [[FLOOR + 2.6, FLOOR + 5.1], [FLOOR + 5.1, head]] as const) if ((i + (y0 > FLOOR + 4 ? 1 : 0)) % 3 === 0) F.box(site, c.lime, a + w * i + 0.05, a + w * (i + 1) - 0.05, 0, 0.03, y0 + 0.05, y1 - 0.05);
  for (let i = 0; i <= cols; i++) F.box(site, c.silver, a + w * i - 0.035, a + w * i + 0.035, 0, 0.12, FLOOR, head);
  for (const y of [FLOOR + 2.6, FLOOR + 5.1]) F.box(site, c.silver, a, b, 0, 0.11, y - 0.04, y + 0.04);
  // One pair of doors in pale frames, left of the column.
  for (const k of [1]) {
    const l = a + w * k;
    for (const [p, q] of [[l + 0.06, l + w / 2 - 0.01], [l + w / 2 + 0.01, l + w - 0.06]] as const) {
      for (const [m, n] of [[p, p + 0.09], [q - 0.09, q]] as const) F.box(site, c.silver, m, n, 0, 0.14, FLOOR + 0.02, FLOOR + 2.5);
      for (const [m, n] of [[0.02, 0.26], [2.4, 2.5]] as const) F.box(site, c.silver, p, q, 0, 0.14, FLOOR + m, FLOOR + n);
    }
    F.box(site, c.dark, l + w / 2 - 0.12, l + w / 2 - 0.08, 0.14, 0.2, FLOOR + 0.9, FLOOR + 1.4); F.box(site, c.dark, l + w / 2 + 0.08, l + w / 2 + 0.12, 0.14, 0.2, FLOOR + 0.9, FLOOR + 1.4);
  }
}

/** Louvred enclosure in the middle of the roof with its air handlers. */
function plant(site: Site, c: Paints, metal: THREE.Material, rib: THREE.Material) {
  const s0 = 6.8, s1 = 44.3, t0 = -26, t1 = -10, h = ROOF + 2.7, ring = F.rect(s0, t0, s1, t1);
  for (const edge of edgesOf(ring)) {
    for (let y = ROOF + 0.4; y < h; y += 0.3) site.onEdge(metal, edge, 0, edge.length, y, y + 0.2, 0, 0.05);
    const n = Math.round(edge.length / 2.5);
    for (let i = 0; i <= n; i++) site.onEdge(c.silver, edge, edge.length * i / n - 0.05, edge.length * i / n + 0.05, ROOF, h + 0.1, -0.12, 0.12);
  }
  for (const [a, b, d, e, top] of [[9.5, 12.5, -23, -13, 2.4], [17, 25, -17.4, -13.4, 2.2], [17, 25, -23, -19.2, 2.2], [31, 39, -23.4, -19.4, 2.2], [30, 34, -16, -13, 1.6]] as const) {
    F.box(site, metal, a, b, d, e, ROOF + 0.3, ROOF + top);
    const n = Math.floor((b - a) / 1.6);
    for (let i = 0; i < n; i++) F.box(site, rib, a + 0.2 + i * 1.6, a + 1.5 + i * 1.6, d - 0.02, e + 0.02, ROOF + 0.6, ROOF + top - 0.25);
  }
  for (const s of [27, 28.4, 36, 37.4, 41]) for (const t of [-15, -13.4]) { F.box(site, metal, s - 0.5, s + 0.5, t - 0.5, t + 0.5, ROOF + 0.2, ROOF + 1.3); const [x, z] = F.at(s, t); site.column(c.dark, x, z, ROOF + 1.3, ROOF + 1.36, 0.8); }
}

function forecourt(site: Site, c: Paints) {
  const paving = site.tone(0xc3bcae), stone = site.tone(0x8f7a66), lawn = site.ground('lawn', 0x5f7f3c), pale = site.tone(0xaaa59a);
  const g = (s: number, t: number) => groundAsl(...F.at(s, t));
  site.drape(paving, F.rect(-9, 0, 34, 9.5), 0.1); site.drape(paving, F.rect(-9, -12, 0, 0), 0.1);
  site.drape(paving, orientRing([F.at(6, 9.5), F.at(8.6, 9.5), F.at(8.6, 23), F.at(6, 23)]), 0.1);
  site.drape(lawn, orientRing([F.at(-8, 9.7), F.at(5.8, 9.7), F.at(5.8, 17), F.at(-1, 17)]), 0.1);
  site.drape(lawn, orientRing([F.at(8.8, 9.7), F.at(24, 9.7), F.at(18, 17), F.at(8.8, 17)]), 0.1);
  // Beds of river stone at the foot of the glass and round the corner column.
  for (const [a, b, d, e] of [[-2.2, 7, 0.1, 1.5], [-1.5, -0.1, -9.6, 0.1], [-6.4, 1.2, 5.6, 8.6]] as const) site.drape(stone, F.rect(a, d, b, e), 0.14);
  const bench = (s0: number, s1: number, t: number) => {
    const y = g((s0 + s1) / 2, t);
    F.box(site, pale, s0, s1, t - 0.25, t + 0.25, y - 0.3, y + 0.42, true, true);
    F.box(site, c.brown, s0 + 0.4, s1 - 0.4, t - 0.3, t + 0.3, y + 0.46, y + 0.52);
  };
  bench(2.2, 6.4, 1.9); bench(-7.4, -2.6, 5.2); bench(17.6, 24.4, 1.6);
  for (let i = 0; i < 4; i++) { const [x, z] = F.at(26 + i * 1.5, 7.6), y = groundAsl(x, z); site.column(pale, x, z, y - 0.2, y + 0.95, 0.24, true); }
  { const [x, z] = F.at(17.4, 3.4), y = groundAsl(x, z); site.column(pale, x, z, y - 0.1, y + 0.85, 0.75, true); site.column(c.dark, x, z, y + 0.85, y + 0.88, 0.6); }
  // Bamboo: thin canes in clumps, leaves in the upper half.
  const cane = site.m.plain(0x8a8f43, 0.7), leaf = site.m.plain(0x7d9440, 0.85);
  for (const [s, t] of [[-5.4, 7.6], [-4, 6.6], [-1.6, 7.4], [0.2, 6.8], [-1, 0.9], [1.4, 0.8], [3.6, 0.9], [5.8, 0.8], [-0.8, -3], [-0.8, -6]] as const) for (let k = 0; k < 6; k++) {
    const [x, z] = F.at(s + (seeded(s, t, k) - 0.5) * 1.1, t + (seeded(t, s, k) - 0.5) * 0.8), y = groundAsl(x, z), h = 2.6 + seeded(s, k, 2) * 1.6, dx = (seeded(k, s, 4) - 0.5) * 0.7, dz = (seeded(k, t, 5) - 0.5) * 0.7;
    site.beam(cane, [x, y, z], [x + dx, y + h, z + dz], 0.025);
    for (let j = 0; j < 7; j++) {
      const f = 0.3 + 0.1 * j, a = seeded(x, z, j) * 6.28, r = 0.32 + 0.2 * seeded(z, x, j), px = x + dx * f, pz = z + dz * f, py = y + h * f;
      site.beam(leaf, [px, py, pz], [px + Math.cos(a) * r, py - 0.02 + 0.14 * seeded(x, j, 1), pz + Math.sin(a) * r], 0.09, 0.012);
    }
  }
}

export const eastCampusOffice: FacadeBuilder = (context) => {
  const site = Site.facade(context), { m } = site;
  const c: Paints = {
    concrete: site.tone(0xb3a998), strip: site.tone(0xbbb1a0), brown: m.plain(0x65504a, 0.6, 0.15), slat: m.plain(0x7a6257, 0.65, 0.1), silver: m.plain(0xc4ccc9, 0.4, 0.35),
    frost: m.glass(0x9dbdb0, 0x8f8a62), clear: m.glass(0x44625f, 0xc9a868), lamp: m.glass(0xf2ead6, 0xffe0ac), lime: m.glass(0x9fae3f, 0xc9cf5a), dark: m.plain(0x24211f, 0.7),
  };
  const near = F.at(0, 0), inner = F.at(GLASS_S, GLASS_T);
  const ring = orientRing([F.at(GLASS_S, 0), F.at(65, 0), F.at(65, -25.85), F.at(59.7, -25.85), F.at(59.7, -37.2), F.at(0, -37.2), F.at(0, GLASS_T), inner]);
  const hidden = (e: FacadeEdge) => [e.a, e.b].some((p) => Math.hypot(p[0] - inner[0], p[1] - inner[1]) < 0.1);
  site.walls(ring, ROOF + 0.3, c.concrete, (e) => hidden(e) ? [] : windowsOf(e, near).map(({ u0, u1, y0, y1 }) => ({ u0, u1, y0, y1, rows: 2, frame: c.dark })), { glass: site.glazing(0x26333a, 0xb59a68), depth: 0.32 });
  for (const e of edgesOf(ring)) if (!hidden(e)) dress(site, c, e, near);
  const box = F.rect(0, GLASS_T, GLASS_S, 0);
  site.prism(c.clear, box, FLOOR - 0.5, ROOF + 0.3); site.collideRing(box, FLOOR - 1, ROOF);
  for (const e of edgesOf(box)) {
    const out = [e.a[0] + e.dir[0] * e.length / 2 + e.normal[0], e.a[1] + e.dir[1] * e.length / 2 + e.normal[1]] as const, rel = [out[0] - F.at(8, -5.3)[0], out[1] - F.at(8, -5.3)[1]];
    const front = -0.5615 * rel[0] - 0.8276 * rel[1], side = 0.8276 * rel[0] - 0.5615 * rel[1];
    if (front > 6 && front > side) curtain(site, c, e, (u, y) => { const [x, z] = [e.a[0] + e.dir[0] * u, e.a[1] + e.dir[1] * u], s = -0.8276 * (x - F.x) + 0.5615 * (z - F.z); return s > 9.4 && y < FLOOR + 7.9; });
    else if (side > 8) curtain(site, c, e, () => false);
  }
  const roof = site.tone(0xe6e5df);
  site.prism(roof, ring, ROOF - 0.2, ROOF); site.prism(roof, F.rect(0.1, GLASS_T - 0.1, GLASS_S, -0.1), ROOF - 0.2, ROOF + 0.33);
  canopy(site, c); entrance(site, c); plant(site, c, m.plain(0xb9bcb8, 0.55, 0.3), m.plain(0x8d918e, 0.6, 0.3)); forecourt(site, c);
  return site.finish();
};
