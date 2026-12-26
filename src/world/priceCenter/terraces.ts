import * as THREE from 'three';
import { surface, type CentralSite, type Vec3 } from '../districts/central/kit';
import { table } from '../districts/central/tables';
import type { FacadeEdge, PlanPoint } from '../districts/facadeKit';
import { EAST_FLIGHT, parasol, PLAZA_Y, SOUTH_FLIGHT, TERRACE_Y, type Beds } from './plaza';
import type { Soup } from './soup';

/**
 * Ground floors that stand in front of the Price Center West upper storeys, with their terraces, shopfronts
 * and signs. The survey mesh holds everything behind; scripts/setback_price_west.mjs moves its walls back by
 * the same depths. Sources are in map-agents/areas/price_center/refs/SOURCES.md.
 */
const ROOF_Y = 12.55, PARAPET = TERRACE_Y + 0.95, HEAD = 2.5, FOOT = -1.8;

type Opening = readonly [u0: number, u1: number, kind: 'window' | 'doors' | 'wall'];
interface Podium {
  /** Front wall from left to right as seen from the plaza, and how far back the upper wall stands. */
  a: PlanPoint; b: PlanPoint; depth: number;
  openings: readonly Opening[];
  /** Gap in the parapet for a flight of steps. */
  gap?: readonly [number, number];
  /** Upper storey walls that close the ends of the setback. */
  returns: readonly [left: boolean, right: boolean];
  canopy: readonly (readonly [number, number])[];
  signs: readonly (readonly [text: string, u: number, y: number, height: number])[];
}

const PODIUMS: readonly Podium[] = [
  { // Bookstore
    a: [78.62, 175.1], b: [45.36, 176.16], depth: 4.5, returns: [true, true], gap: [1.42, 5.02],
    openings: [[0, 7.6, 'wall'], [7.6, 9.4, 'window'], [9.4, 12.8, 'doors'], [13.4, 18, 'window'], [18.6, 23.2, 'window'], [24, 27, 'window'], [27, 33.2, 'wall']],
    canopy: [[7.2, 27.4]], signs: [['THE BOOKSTORE', 11.6, 3.52, 0.62]],
  },
  { // Theater, box office, The Zone and Jamba
    a: [60.67, 137.45], b: [84.64, 137.26], depth: 3, returns: [false, true],
    openings: [[0.5, 4.2, 'window'], [4.8, 8.2, 'window'], [8.8, 11.4, 'doors'], [12, 15.4, 'window'], [16, 18.6, 'doors'], [19.2, 23.4, 'window']],
    canopy: [[0.2, 23.6]], signs: [['THEATER', 2.8, 3.5, 0.72], ['TRITON', 9.6, 3.92, 0.42], ['BOX OFFICE', 9.6, 3.42, 0.42], ['THE ZONE', 15.8, 3.42, 0.46], ['JAMBA', 21.6, 3.42, 0.46]],
  },
  { // Food court
    a: [89.65, 142.95], b: [89.65, 161.2], depth: 2.8, returns: [false, false], gap: [12.45, 15.65],
    openings: [[0.5, 3.4, 'window'], [3.8, 7.2, 'doors'], [7.7, 11.4, 'window'], [11.4, 18.2, 'wall']],
    canopy: [[0.3, 11.6]], signs: [['FOOD COURT', 5.5, 3.5, 0.5]],
  },
];

export function buildTerraces(s: CentralSite, soup: Soup, beds: Beds) {
  const m = s.materials;
  const stone = surface(0xdccfb4), band = surface(0xe6dfcd), deck = surface(0xc2bdb2), roof = surface(0xcdc9bf);
  const bronze = m.plain(0x927c67, 0.75, 0.05), glass = m.glass(0x5f7f8c, 0xffdfa8), trim = m.plain(0xc9cbc8, 0.45, 0.3), joint = m.plain(0xb8ab91, 0.9);
  const letter = '#4a3f38';

  for (const { a, b, depth, openings, gap, returns, canopy, signs } of PODIUMS) {
    const e = s.edge(a, b), n = e.normal;
    const back = ([x, z]: PlanPoint, d: number): PlanPoint => [x - n[0] * d, z - n[1] * d];
    const wall = (u0: number, u1: number, y0: number, y1: number, out = -0.35, thick = 0.35) => s.on(stone, e, u0, u1, y0, y1, out, thick);
    let from = 0;
    for (const [u0, u1, kind] of openings) {
      wall(from, u0, FOOT, HEAD);
      from = u1;
      if (kind === 'wall') { wall(u0, u1, FOOT, HEAD); continue; }
      const sill = kind === 'doors' ? PLAZA_Y : PLAZA_Y + 0.35;
      wall(u0, u1, FOOT, sill);
      s.glazing(e, u0, u1, sill, HEAD, { frame: trim, glass, bay: kind === 'doors' ? 1.7 : 1.15, rows: kind === 'doors' ? 1 : 4, out: -0.3 });
      if (kind === 'doors') for (let u = u0 + 0.86; u < u1 - 0.4; u += 1.72) s.door(e, u, PLAZA_Y, trim, 1.5, -0.24, 2.2);
    }
    wall(from, e.length, FOOT, HEAD);
    // Fascia and parapet, broken where the steps arrive.
    const runs = gap ? [[0, gap[0]], [gap[1], e.length]] : [[0, e.length]];
    wall(0, e.length, HEAD, TERRACE_Y - 0.02);
    for (const [u0, u1] of runs) {
      wall(u0, u1, TERRACE_Y - 0.02, PARAPET);
      s.on(band, e, u0, u1, PARAPET, PARAPET + 0.1, -0.4, 0.45);
      const p = back([e.a[0] + e.dir[0] * (u0 + u1) / 2, e.a[1] + e.dir[1] * (u0 + u1) / 2], 0.2);
      s.solidTurned(p[0], p[1], u1 - u0, 0.4, TERRACE_Y, PARAPET, e.yaw);
      for (let u = u0 + 0.5; u < u1 - 0.3; u += 0.85) beds.shrubs.push([...at(back([e.a[0] + e.dir[0] * u, e.a[1] + e.dir[1] * u], 0.75), TERRACE_Y + 0.42)]);
      s.on(band, e, u0, u1, TERRACE_Y, TERRACE_Y + 0.5, -1.15, 0.12);
    }
    for (const y of [1.25, HEAD, TERRACE_Y]) for (const [u0, u1, kind] of openings) if (kind === 'wall' || y >= HEAD) s.on(joint, e, u0, u1, y - 0.012, y + 0.012, 0, 0.012);
    const quad = [e.a, e.b, back(e.b, depth + 0.3), back(e.a, depth + 0.3)];
    soup.cap(deck, quad, quad.map(() => TERRACE_Y));
    const mid = back([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], (depth + 0.3) / 2);
    s.solidTurned(mid[0], mid[1], e.length, depth + 0.3, FOOT, TERRACE_Y, e.yaw, true);
    // Brown timber canopy over the shopfronts.
    for (const [u0, u1] of canopy) {
      s.on(bronze, e, u0, u1, HEAD + 0.12, HEAD + 0.3, 1.25, 0.08);
      for (let u = u0; u <= u1; u += 0.42) s.on(bronze, e, u - 0.035, u + 0.035, HEAD + 0.16, HEAD + 0.28, 0, 1.3);
      for (let u = u0 + 0.6; u < u1; u += 3.2) s.on(bronze, e, u - 0.06, u + 0.06, HEAD - 0.25, HEAD + 0.12, 0, 0.5);
    }
    for (const [text, u, y, height] of signs) s.sign(text, e, u, y, height, letter, 0.08, '700');
    // End walls that join the upper storeys to the surveyed corners.
    returns.forEach((needed, right) => {
      if (!needed) return;
      const [p, q] = right ? [e.b, back(e.b, depth)] : [e.a, back(e.a, depth)], r = s.edge(p, q);
      s.on(stone, r, 0, r.length, TERRACE_Y, ROOF_Y, -0.15, 0.3);
      s.solidTurned((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, r.length, 0.3, TERRACE_Y, ROOF_Y, r.yaw);
    });
  }
  // Slivers of roof between the moved walls and the corners beside them.
  const patch = (ring: readonly PlanPoint[], y: number) => soup.cap(roof, ring, ring.map(() => y));
  patch([[45.36, 176.16], [45.5, 180.66], [42.47, 179.04]], ROOF_Y);
  patch([[84.64, 137.26], [87.84, 134], [84.6, 134.26]], 11.9);

  theaterCurve(s, stone, band, glass, trim, bronze);
  upperFronts(s, { stone, glass, trim, bronze, maroon: m.plain(0x8a2229, 0.85) });
  stairTower(s, soup, stone, band);
  terraceSeats(s);
}

const at = ([x, z]: PlanPoint, y: number): Vec3 => [x, y, z];

/** Curved corner with the theater doors under the long display. */
function theaterCurve(s: CentralSite, stone: THREE.Material, band: THREE.Material, glass: THREE.Material, trim: THREE.Material, bronze: THREE.Material) {
  const points: PlanPoint[] = [[48.5, 150.63], [49.68, 144.73], [53.52, 143.14], [55.99, 138.47], [60.67, 137.45]];
  const runs: FacadeEdge[] = points.slice(1).map((b, i) => s.edge(points[i], b));
  const screen = s.materials.plain(0x17191c, 0.5), glow = '#ffb24a';
  runs.forEach((e, i) => {
    s.on(stone, e, 0, e.length, HEAD + 0.05, TERRACE_Y + 0.95, 0, 0.16);
    s.on(band, e, 0, e.length, TERRACE_Y + 0.95, TERRACE_Y + 1.05, 0, 0.22);
    if (i === 0) return;
    s.glazing(e, 0.2, e.length - 0.2, PLAZA_Y, HEAD, { frame: trim, glass, bay: 1.2, rows: 3, out: 0.03 });
    s.on(bronze, e, 0, e.length, HEAD + 0.12, HEAD + 0.28, 1.05, 0.08);
    for (let u = 0.15; u < e.length; u += 0.42) s.on(bronze, e, u - 0.035, u + 0.035, HEAD + 0.15, HEAD + 0.27, 0.1, 1);
    if (i > 1) s.on(screen, e, 0, e.length, TERRACE_Y - 0.32, TERRACE_Y + 0.82, 0.16, 0.14);
  });
  for (const u of [1.5, 3.4]) s.door(runs[2], u, PLAZA_Y, trim, 1.6, 0.08, 2.2);
  s.sign('PC IS OPEN 24 HRS!', runs[3], 2.4, TERRACE_Y + 0.36, 0.42, glow, 0.32);
  s.sign('WELCOME TO PRICE CENTER', runs[2], 2.6, TERRACE_Y + 0.36, 0.3, glow, 0.32);
  // Store banner beside the display.
  s.on(s.materials.plain(0xf2f3f1, 0.8), runs[1], 0.9, 3.3, TERRACE_Y - 0.35, TERRACE_Y + 0.75, 0.17, 0.03);
  s.on(s.materials.plain(0x2a6f8f, 0.8), runs[1], 0.9, 3.3, TERRACE_Y - 0.35, TERRACE_Y - 0.05, 0.2, 0.012);
  s.sign('triton', runs[1], 2.1, TERRACE_Y + 0.34, 0.55, '#1c3f63', 0.215, '800');
  s.sign('OUTFITTERS', runs[1], 2.1, TERRACE_Y - 0.2, 0.17, '#f2f3f1', 0.23);
}

/** Awnings, trellis and signs on the set-back upper walls. */
function upperFronts(s: CentralSite, { stone, glass, trim, bronze, maroon }: Record<'stone' | 'glass' | 'trim' | 'bronze' | 'maroon', THREE.Material>) {
  const south = s.edge([78.76, 179.6], [45.5, 180.66]), north = s.edge([60.65, 134.45], [84.62, 134.26]);
  // The mesh spaces its windows evenly over the height. Behind the terraces the shops start at the terrace floor.
  const shops = [[6.6, 9.8], [11.6, 14.8], [16.6, 23], [24.8, 28]] as const, shopHead = 5.95;
  let from = 0;
  for (const [u0, u1] of [...shops, [south.length, south.length]] as const) {
    s.on(stone, south, from, u0, TERRACE_Y, 7.74, 0.02, 0.32);
    if (u1 === u0) break;
    s.on(stone, south, u0, u1, shopHead, 7.74, 0.02, 0.32);
    s.glazing(south, u0, u1, TERRACE_Y, shopHead, { frame: trim, glass, bay: 1.1, rows: 2, out: 0.1 });
    awning(s, maroon, south, u0 - 0.1, u1 + 0.1, 6.75, 1.35, 1.5);
    from = u1;
  }
  s.door(south, 8.2, TERRACE_Y, trim, 1.7, 0.16);
  s.door(south, 19.8, TERRACE_Y, trim, 1.7, 0.16);
  s.glazing(north, 0.4, 23.5, TERRACE_Y, 7.2, { frame: trim, glass, bay: 1.45, rows: 3, out: 0.06 });
  for (const u of [5, 19]) s.door(north, u, TERRACE_Y, trim, 1.8, 0.12);
  s.on(bronze, north, 0.4, 23.4, 7.3, 7.48, 2.1, 0.1);
  for (let u = 0.5; u <= 23.4; u += 0.5) s.on(bronze, north, u - 0.04, u + 0.04, 7.34, 7.46, 0, 2.15);
  for (let u = 1; u <= 23.4; u += 4.4) s.on(trim, north, u - 0.06, u + 0.06, TERRACE_Y, 7.3, 2.05, 0.12);
  s.sign('gameroom', north, 15.4, 6.65, 0.95, '#f4f4f0', 2.24, '800');
}

/** Sloping cloth canopy with closed ends. */
function awning(s: CentralSite, cloth: THREE.Material, e: FacadeEdge, u0: number, u1: number, y: number, drop: number, reach: number) {
  const p = (u: number, out: number, h: number): Vec3 => [e.a[0] + e.dir[0] * u + e.normal[0] * out, h, e.a[1] + e.dir[1] * u + e.normal[1] * out];
  s.plate(cloth, [p(u0, 0.05, y), p(u1, 0.05, y), p(u1, reach, y - drop * 0.75), p(u0, reach, y - drop * 0.75)], 0.04);
  s.on(cloth, e, u0, u1, y - drop, y - drop * 0.74, reach - 0.03, 0.03);
  for (const u of [u0, u1]) s.beam(cloth, p(u, 0.05, y - 0.35), p(u, reach, y - drop * 0.86), 0.03, 0.6);
}

/** Round banded stair tower with a glass slot, at the passage to the north side. */
function stairTower(s: CentralSite, soup: Soup, stone: THREE.Material, band: THREE.Material) {
  const [cx, cz, r, top] = [90.5, 139.6, 3.45, 14.2], n = 28, white = s.materials.plain(0xd9dcda, 0.45, 0.3);
  const p = (i: number, radius: number, y: number): Vec3 => { const a = i * 2 * Math.PI / n; return [cx + radius * Math.cos(a), y, cz + radius * Math.sin(a)]; };
  const slot = (i: number) => i >= 11 && i <= 13; // faces the plaza, west to south-west
  const rows = 14;
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) * 2 * Math.PI / n, out: Vec3 = [Math.cos(a), 0, Math.sin(a)];
    if (slot(i)) { soup.face(s.c.darkGlass, [p(i, r - 0.2, 0.6), p(i + 1, r - 0.2, 0.6), p(i + 1, r - 0.2, top), p(i, r - 0.2, top)], out); continue; }
    for (let k = 0; k < rows; k++) {
      const [y0, y1] = [-1.5 + (top + 1.5) * k / rows, -1.5 + (top + 1.5) * (k + 1) / rows];
      soup.face(k % 2 ? band : stone, [p(i, r, y0), p(i + 1, r, y0), p(i + 1, r, y1), p(i, r, y1)], out);
    }
  }
  const ring = Array.from({ length: n }, (_, i): PlanPoint => { const q = p(i, r, 0); return [q[0], q[2]]; });
  soup.cap(band, ring, ring.map(() => top));
  for (let y = 1; y < top; y += 1.1) s.beam(white, p(10.9, r + 0.12, y), p(14.1, r + 0.12, y), 0.05, 0.05);
  for (const i of [11, 12.5, 14]) { const [x, , z] = p(i, r + 0.05, 0); s.box(white, [x - 0.04, x + 0.04, z - 0.04, z + 0.04], 0.6, top); }
  for (let i = 0; i < 6; i++) {
    const a = (i + 0.5) * Math.PI / 6, d = r * Math.cos(Math.PI / 12);
    s.solidTurned(cx, cz, 2 * r * Math.sin(Math.PI / 12), d * 2, -1.5, top, a);
  }
}

function terraceSeats(s: CentralSite) {
  for (const x of [51, 56.4, 61.8, 67.2]) { table(s, x, TERRACE_Y, 177.9, { dark: true }); parasol(s, x, TERRACE_Y, 177.9, 0x4b4e52, 1.15); }
  for (const x of [64, 69.4, 74.8, 80.2]) table(s, x, TERRACE_Y, 135.7, { dark: true });
  for (const z of [144.4, 147.4, 150.4]) { table(s, 91.4, TERRACE_Y, z, {}); parasol(s, 91.4, TERRACE_Y, z, 0x2f86b0, 0.95); }
}

/** Routes the map audit walks: up each flight and along each terrace. */
export const TERRACE_ROUTES = [
  { start: [75.4, 159.6], up: SOUTH_FLIGHT.head, then: [[75.2, 178.6], [54, 179.4]] },
  { start: [79.6, 157], up: EAST_FLIGHT.head, then: [[90.6, 157], [90.4, 146]] },
] as const;
