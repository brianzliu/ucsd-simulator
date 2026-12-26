import type * as THREE from 'three';
import type { PlanPoint } from '../facadeKit';
import { type Build, rect, type Ring } from '../health/kit';
import plans from './plans.json';

/*
 * Offices, shops, flats and houses around the campus. Footprints are OpenStreetMap's, roof levels, slopes and
 * upper storeys come from the 2014 USGS lidar and roof colours from the aerial (scripts/build_east_side.py).
 */

/** cx, cz, width, depth, eave, ridge and form: 1 = ridge along the width, 2 = hipped, 8 = flat. */
type Roof = readonly number[];
export interface Plan {
  k: string;
  /** Colour family within the kind. */
  s?: number;
  /** Roof level of the main mass. */
  t: number;
  /** Roof colour in the aerial. */
  c: string;
  /** Nearest road or drive. */
  f: readonly number[];
  y?: number;
  r?: readonly Roof[];
  /** Higher masses: cx, cz, width, depth, top. */
  u?: ReadonlyArray<readonly number[]>;
  /** Name over the entrance. */
  n?: string;
  /** Directions the shop fronts face. */
  d?: ReadonlyArray<readonly number[]>;
}

export const PLANS = plans.buildings as unknown as Record<string, Plan>;
export const NEIGHBOURS = plans.neighbours as unknown as readonly Plan[];

type Edge = ReturnType<Build['edges']>[number];
type Material = THREE.Material;

const pick = <T,>(list: readonly T[], seed: number): T => list[Math.abs(seed) % list.length];
const seedOf = ({ f, t }: Plan) => Math.round(f[0] * 7 + f[1] * 13 + t * 10);

/** Roofing sold here: grey, brown and tan shingle, terracotta tile and pale membranes. */
const ROOFING = [0x5f5b57, 0x7d7873, 0x9a9590, 0xb9b5ac, 0xd6d3ca, 0xe6e4dd, 0x6b5f55, 0x83695a, 0xa08873, 0xc9b59a, 0xa5705a, 0xb5846c];
const channels = (v: number) => [v >> 16, (v >> 8) & 255, v & 255];

/** The roofing nearest the aerial colour, which is a little dull. */
function roofPaint(b: Build, hex: string): Material {
  const seen = channels(parseInt(hex, 16)).map((v) => v * 1.12);
  const miss = (colour: number) => channels(colour).reduce((sum, v, i) => sum + (v - seen[i]) ** 2, 0);
  return b.m.masonry(ROOFING.reduce((best, colour) => miss(colour) < miss(best) ? colour : best));
}

/** Pitched roof over a rectangle, with its gable walls. */
function pitched(b: Build, tiles: Material, wall: Material, yaw: number, [cx, cz, w, d, eave, ridge, form]: Roof, out: number) {
  const along = form & 1 ? 0 : -Math.PI / 2, [L, D] = form & 1 ? [w / 2, d / 2] : [d / 2, w / 2];
  const c = Math.cos(yaw + along), s = Math.sin(yaw + along);
  const at = (u: number, v: number): PlanPoint => [cx + u * c + v * s, cz - u * s + v * c];
  const slope = (ridge - eave) / D, hip = (form & 2) > 0, half = hip ? Math.max(0.05, L - D) : L + out;
  const across = (x: number, z: number) => Math.abs((x - cx) * s + (z - cz) * c), length = (x: number, z: number) => Math.abs((x - cx) * c - (z - cz) * s);
  for (const side of [1, -1]) {
    const reach = hip ? L + out : half;
    b.sheet(tiles, [at(-reach, side * (D + out)), at(reach, side * (D + out)), at(half, 0), at(-half, 0)], 0.16, (x, z) => ridge + 0.16 - slope * across(x, z));
    if (hip) {
      const fall = (ridge - eave) / (L - half);
      b.sheet(tiles, [at(side * reach, -D - out), at(side * reach, D + out), at(side * half, 0)], 0.16, (x, z) => ridge + 0.16 - fall * Math.max(0, length(x, z) - half));
    } else if (ridge > eave + 0.2) {
      const e = side > 0 ? b.run(at(L, D), at(L, -D)) : b.run(at(-L, -D), at(-L, D));
      b.wall(wall, e, () => eave - 0.1, (u) => ridge - slope * Math.abs(u - D) - 0.02, -0.12, 0.12, 2);
    }
  }
}

interface Shell { edges: Edge[]; foot: number; eaveAt(x: number, z: number): number; hidden(x: number, z: number): boolean }

/** Walls and roofs of a building with several pitched or flat parts. */
function shell(b: Build, plan: Plan, ring: Ring | null, wall: Material, tiles: Material, out: number): Shell {
  const yaw = plan.y ?? 0, parts = plan.r ?? [];
  const rings = parts.map(([x, z, w, d]) => rect(x, z, w, d, yaw));
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const holds = ([cx, cz, w, d]: Roof, x: number, z: number, grow: number) => Math.abs((x - cx) * c - (z - cz) * s) < w / 2 + grow && Math.abs((x - cx) * s + (z - cz) * c) < d / 2 + grow;
  let foot = Infinity, low = plan.t;
  for (const part of parts) low = Math.min(low, part[4]);
  if (ring) {
    foot = b.foot(ring);
    b.prism(tiles, wall, ring, foot, low - 0.04);
    b.blockRing(ring, foot, low);
  }
  parts.forEach((part, i) => {
    const [x, z, w, d, eave, , form] = part, base = ring ? foot : b.foot(rings[i]);
    foot = Math.min(foot, base);
    const inset = ring ? 0.05 : 0;
    if (!ring || eave > low + 0.15) b.box(wall, x, z, base, eave, w - inset, d - inset, yaw);
    if (!ring) b.collide(x, z, base, eave + 0.3, w, d, yaw);
    if (form & 8) {
      b.box(tiles, x, z, eave - 0.05, eave + 0.02, w - 0.4, d - 0.4, yaw);
      for (const e of b.edges(rings[i])) b.clad(wall, e, eave - 0.1, eave + 0.45, 0, e.length, 0.08, -0.04);
    } else pitched(b, tiles, wall, yaw, part, out);
  });
  return {
    foot, edges: ring ? b.edges(ring) : rings.flatMap((r) => b.edges(r)),
    eaveAt: (x, z) => parts.reduce((best, part) => holds(part, x, z, 0.6) ? Math.max(best, part[4]) : best, low),
    hidden: (x, z) => !ring && parts.some((part) => holds(part, x, z, -0.05)),
  };
}

/** The wall that faces the road. */
function frontOf(edges: readonly Edge[], [x, z]: readonly number[], least = 2.4): Edge | undefined {
  let best: Edge | undefined, score = Infinity;
  for (const e of edges) {
    const mx = (e.a[0] + e.b[0]) / 2, mz = (e.a[1] + e.b[1]) / 2, dx = x - mx, dz = z - mz, away = Math.hypot(dx, dz);
    if (e.length < least || (dx * e.normal[0] + dz * e.normal[1]) / (away || 1) < 0.2) continue;
    const value = away - Math.min(e.length, 9) * 0.7;
    if (value < score) [best, score] = [e, value];
  }
  return best;
}

const HOUSE_WALLS = [0xf2ece0, 0xe8dcc6, 0xd8c7ab, 0xf6f4ee, 0xc9c6bb, 0xddd2c2, 0xb9ad98, 0xe9e3d6, 0xa8b0ab, 0xefe2cc];

/** One- and two-storey houses with a garage door towards the street. */
export function house(b: Build, plan: Plan, ring: Ring | null) {
  const p = b.p, seed = seedOf(plan), wall = b.m.masonry(pick(HOUSE_WALLS, seed)), trim = pick([p.white, p.charcoal, p.white, p.shingle], seed >> 1);
  const flat = !plan.r?.some((part) => !(part[6] & 8));
  const { edges, eaveAt, hidden } = shell(b, plan, ring, wall, roofPaint(b, plan.c), 0.55);
  if (flat && ring) for (const e of edges) b.clad(wall, e, plan.t - 0.1, plan.t + 0.4, 0, e.length, 0.06);
  uppers(b, plan, wall, true);
  const front = frontOf(edges, plan.f, 5);
  edges.forEach((e, n) => {
    if (e.length < 2.2) return;
    const wide = e === front && e.length > 7.5, count = Math.max(1, Math.round((e.length - (wide ? 5.4 : 0)) / 3.4));
    if (wide) {
      const [gx, gz] = b.at(e, 2.9, 0.6), g = b.ground(gx, gz);
      if (eaveAt(...b.at(e, 2.9, -0.4) as [number, number]) > g + 2.4) {
        b.on(trim, e, 0.4, 5.4, g - 0.2, g + 2.35, 0, 0.05);
        b.on(pick([p.white, p.sand, p.wood, p.aluminium], seed), e, 0.5, 5.3, g - 0.2, g + 2.25, 0, 0.08);
        for (const y of [0.55, 1.1, 1.65]) b.on(p.rail, e, 0.5, 5.3, g + y, g + y + 0.02, 0, 0.09);
      }
    }
    for (let i = 0; i < count; i++) {
      const from = wide ? 5.6 : 0, u = from + (e.length - from) * (i + 0.5) / count, k = seed + n * 5 + i * 3;
      const [ix, iz] = b.at(e, u, -0.4), [x, z] = b.at(e, u, 0.4);
      if (hidden(x, z)) continue;
      const g = b.ground(x, z), eave = eaveAt(ix, iz), width = Math.min(pick([1.1, 1.6, 2.2, 1.3], k), (e.length - from) / count - 0.4);
      if (e === front && i === 0) {
        b.on(trim, e, u - 0.62, u + 0.62, g - 0.2, g + 2.2, 0, 0.05);
        b.on(pick([p.wood, p.slate, p.red, p.copperDark], seed >> 2), e, u - 0.5, u + 0.5, g - 0.2, g + 2.1, 0, 0.09);
      }
      for (let head = eave - 0.42, floor = 0; floor < 3; floor++, head -= 2.85) {
        const lowest = head - 1.2 < g + 1.9, door = lowest && !(k % 3) && e !== front, sill = door ? Math.max(g + 0.1, head - 2.2) : head - 1.15;
        if (sill < g + (door ? 0 : 0.35)) break;
        if ((k + floor) % 4 === 1 || (e === front && i === 0 && lowest)) continue;
        const w = door ? Math.max(width, 1.7) / 2 : width / 2;
        b.on(trim, e, u - w - 0.08, u + w + 0.08, sill - 0.08, head + 0.08, 0, 0.05);
        b.on(p.glassDark, e, u - w, u + w, sill, head, 0, 0.08);
        if (w > 0.7) b.on(trim, e, u - 0.03, u + 0.03, sill, head, 0, 0.11);
      }
    }
  });
  const part = plan.r?.[0];
  if (part && seed % 5 < 2) {
    const s = Math.sin(plan.y ?? 0), c = Math.cos(plan.y ?? 0), o = part[2] * 0.3;
    b.box(pick([p.brick, wall], seed), part[0] + c * o + s, part[1] - s * o + c, part[4], part[5] + 0.9, 0.9, 0.7, plan.y);
  }
}

interface Flat { wall: number; second?: number; rail: number; out: number }
const CONDO: Flat[] = [
  { wall: 0xf1e6d2, rail: 0xf4f0e6, out: 0.7 }, { wall: 0xdcb99a, rail: 0x6e4a38, out: 0.7 }, { wall: 0xeadbc0, rail: 0x7b5b45, out: 0.7 },
  { wall: 0xbfa98c, second: 0x8a6f58, rail: 0x6f5a4a, out: 0.8 }, { wall: 0xcdbca2, second: 0xe5dcc9, rail: 0x7d6a58, out: 0.6 }, { wall: 0xb9ab99, second: 0x8f8273, rail: 0x6d6055, out: 0.6 },
];
const FLATS: Flat[] = [
  { wall: 0xe6dccb, second: 0xb7a791, rail: 0xf0ece2, out: 0 }, { wall: 0xe9e4d8, second: 0xc7b79d, rail: 0xf4f2ec, out: 0 },
  { wall: 0xe2c19c, second: 0xc98e6a, rail: 0x5c5148, out: 0 }, { wall: 0xe9e0cf, second: 0x8f7a63, rail: 0x4a4c4c, out: 0 },
];

/** Apartments and hotels: stacked windows with a balcony in every other bay. */
export function flats(b: Build, plan: Plan, ring: Ring | null) {
  const p = b.p, look = (plan.k === 'condo' ? CONDO : FLATS)[plan.s ?? 0], seed = seedOf(plan);
  const wall = b.m.masonry(look.wall), second = b.m.masonry(look.second ?? look.wall), rail = b.m.plain(look.rail, 0.7);
  const pitchedRoof = plan.r?.some((part) => !(part[6] & 8));
  const { edges, eaveAt, hidden } = shell(b, plan, ring, wall, roofPaint(b, plan.c), look.out);
  if (!pitchedRoof && ring) {
    for (const e of edges) { b.clad(wall, e, plan.t - 0.2, plan.t + 0.75, 0, e.length, 0.14); b.clad(second, e, plan.t + 0.75, plan.t + 0.95, 0, e.length, 0.24); }
    units(b, ring, plan.t, seed);
  }
  uppers(b, plan, wall, false);
  const front = frontOf(edges, plan.f, 5);
  edges.forEach((e, n) => {
    if (e.length < 2.4) return;
    const count = Math.max(1, Math.round(e.length / 3.5));
    for (let i = 0; i < count; i++) {
      const u = e.length * (i + 0.5) / count, [ix, iz] = b.at(e, u, -0.4), [x, z] = b.at(e, u, 0.5);
      if (hidden(x, z)) continue;
      const g = b.ground(x, z), eave = eaveAt(ix, iz), balcony = count > 2 && (i + n) % 3 === 1, w = balcony ? 1.05 : 0.75;
      for (let head = eave - 0.55; head > g + 1.9; head -= 2.95) {
        const sill = balcony ? Math.max(head - 2.15, g + 0.05) : head - 1.35;
        if (e === front && i === count >> 1 && head < g + 4) { b.doors(e, u, g, 1.9, Math.min(2.4, head - g), 0.02); break; }
        b.on(p.white, e, u - w - 0.07, u + w + 0.07, sill - 0.07, head + 0.07, 0, 0.05);
        b.on(p.glassDark, e, u - w, u + w, sill, head, 0, 0.08);
        b.on(p.white, e, u - 0.03, u + 0.03, sill, head, 0, 0.11);
        if (!balcony || head < g + 3.2) continue;
        b.on(second, e, u - 1.5, u + 1.5, sill - 0.3, sill - 0.08, 0, 1.35);
        for (const y of [0.18, 0.46, 0.74, 1.0]) b.on(rail, e, u - 1.5, u + 1.5, sill - 0.08 + y, sill + 0.08 + y, 1.29, 0.06);
        for (const side of [-1.5, 1.44]) b.on(rail, e, u + side, u + side + 0.06, sill - 0.08, sill + 1.08, 0, 1.33);
      }
    }
  });
}

/** Air handlers scattered over a flat roof, clear of its edge. */
function units(b: Build, ring: Ring, y: number, seed: number) {
  const xs = ring.map((q) => q[0]), zs = ring.map((q) => q[1]), edges = b.edges(ring), yaw = [...edges].sort((q, r) => r.length - q.length)[0].yaw;
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)], n = Math.min(14, Math.round((x1 - x0) * (z1 - z0) / 320));
  for (let i = 0; i < n; i++) {
    const h = (k: number) => (((seed + i * 71) * k) % 97 + 97) % 97 / 97, x = x0 + (x1 - x0) * h(31), z = z0 + (z1 - z0) * h(53);
    // Inside every nearby wall by at least three metres.
    let odd = false, near = Infinity;
    for (const { a, b: q, length } of edges) {
      if ((a[1] > z) !== (q[1] > z) && x < (q[0] - a[0]) * (z - a[1]) / (q[1] - a[1]) + a[0]) odd = !odd;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * (q[0] - a[0]) + (z - a[1]) * (q[1] - a[1])) / length ** 2));
      near = Math.min(near, Math.hypot(a[0] + (q[0] - a[0]) * t - x, a[1] + (q[1] - a[1]) * t - z));
    }
    if (odd && near > 3) b.box(b.p.unit, x, z, y, y + 1 + h(17) * 0.9, 1.6 + h(11) * 2.4, 1.4 + h(23), yaw);
  }
}

/** Higher masses measured by the lidar: storeys when large, screened plant when small. */
function uppers(b: Build, plan: Plan, wall: Material, home: boolean) {
  for (const [x, z, w, d, top] of plan.u ?? []) {
    const ring = rect(x, z, w - 0.1, d - 0.1, plan.y ?? 0);
    if (home || w * d > 260) {
      b.prism(roofPaint(b, plan.c), wall, ring, plan.t - 0.2, top);
      for (const e of b.edges(ring)) {
        b.clad(wall, e, top - 0.1, top + 0.4, 0, e.length, 0.1);
        if (e.length > 3) b.openings(wall, e, plan.t, top, { rows: [[top - 1.7, top - 0.6]], bay: 2.6, pier: 0.9, depth: 0.08 });
        if (e.length > 3) b.on(b.p.glassDark, e, 0.9, e.length - 0.9, top - 1.7, top - 0.6, 0, 0.03);
      }
    } else b.plant(b.m.plain(0xb9b8b1, 0.75), ring, plan.t, Math.min(5, top - plan.t));
  }
}

interface Office { wall: number; band: number; floor: number; glass: 'glassDark' | 'glass' | 'glassBlue' | 'glassNavy' | 'glassGreen'; bay: number; pier: number; high: number }
const OFFICE: Office[] = [
  { wall: 0xf3f1ea, band: 0xf8f7f2, floor: 4.1, glass: 'glassDark', bay: 30, pier: 0.4, high: 1.9 },
  { wall: 0xe7e0d1, band: 0xd3c8b4, floor: 4.3, glass: 'glassBlue', bay: 7.2, pier: 1.4, high: 2.2 },
  { wall: 0xbda88c, band: 0x8f7a63, floor: 3.9, glass: 'glassDark', bay: 9, pier: 0.9, high: 1.7 },
  { wall: 0xe3d7c2, band: 0xc9b99f, floor: 4.4, glass: 'glassBlue', bay: 8.4, pier: 1, high: 2.5 },
  { wall: 0xdad5c9, band: 0xb1aa9d, floor: 4.3, glass: 'glass', bay: 5.4, pier: 1.1, high: 2.3 },
  { wall: 0xf1ebdf, band: 0xd9cdb8, floor: 4.2, glass: 'glass', bay: 6, pier: 2.2, high: 2 },
  { wall: 0xcbb596, band: 0x7d6552, floor: 3.4, glass: 'glassDark', bay: 5, pier: 1.3, high: 1.7 },
  { wall: 0xa8644a, band: 0xefeae0, floor: 4.6, glass: 'glassNavy', bay: 24, pier: 0.8, high: 2.7 },
];

/** Offices and laboratories: a glazed body behind opaque spandrels and piers. */
export function office(b: Build, plan: Plan, ring: Ring) {
  const p = b.p, look = OFFICE[plan.s ?? 0], wall = b.m.masonry(look.wall), band = b.m.masonry(look.band), top = plan.t, tiled = !!plan.r;
  const foot = b.body(p[look.glass], ring, top - 0.05, { roof: tiled ? p.dark : roofPaint(b, plan.c) }), edges = b.edges(ring);
  if (tiled) for (const part of plan.r!) pitched(b, roofPaint(b, plan.c), wall, plan.y ?? 0, [part[0], part[1], part[2], part[3], Math.max(part[4], top), Math.max(part[5], top + 0.8), part[6]], 1);
  const front = frontOf(edges, plan.f, 9), low = foot + 0.8;
  for (const e of edges) {
    const rows: Array<[number, number]> = [];
    for (let head = top - (tiled ? 0.6 : 1); head - look.high > low + 0.6; head -= look.floor) rows.unshift([head - look.high, head]);
    b.openings(wall, e, foot, top + (tiled ? 0 : 0.7), { rows, bay: look.bay, pier: look.pier, end: Math.min(2.2, e.length * 0.12), depth: 0.32, frame: p.frame, lites: Math.max(2, Math.round(look.bay / 1.8)) });
    if (e.length < 1.2) continue;
    if (!tiled) b.clad(band, e, top + 0.45, top + 0.75, 0, e.length, 0.42);
    for (const [sill] of rows.slice(1)) b.clad(band, e, sill - 0.35, sill - 0.12, 0, e.length, 0.4);
    if (e !== front) continue;
    const u = e.length / 2, [x, z] = b.at(e, u, 1.5), g = b.ground(x, z), half = Math.min(4.2, e.length / 2 - 1), high = Math.min(3.6, top - g - 0.8);
    b.on(p.glassDark, e, u - half, u + half, g - 0.3, g + high, 0.3, 0.1);
    b.doors(e, u, g, 3.8, Math.min(2.6, high - 0.3), 0.42);
    b.uprights(p.frame, e, g, g + high, 2.1, 0.08, 0.14, 0.38, u - half, u + half);
    b.on(band, e, u - half - 0.5, u + half + 0.5, g + high, g + high + 0.35, 0.1, 2.8);
    if (plan.n) b.sign(plan.n, e, u, Math.min(top - 0.35, g + high + 1.7), 0.9, '#3a4046', 0.5);
  }
  uppers(b, plan, wall, false);
  if (!tiled) units(b, ring, top, seedOf(plan));
}

const SHOP = [[0xece4d4, 0xc8b69a, 0x7a6655], [0xf1ece1, 0xb8a68c, 0x5e6a70], [0xeee8dc, 0xd2bd9e, 0x8c5f4a], [0xe9dfcd, 0xb98a68, 0x5b4a40], [0xcf9270, 0xb06b4e, 0x5f7f86]];

/** Shops: a glazed front under an awning and sign band, plain walls behind. */
export function shop(b: Build, plan: Plan, ring: Ring | null) {
  const p = b.p, seed = seedOf(plan), [wallColour, base, cloth] = SHOP[plan.s ?? 0], wall = b.m.masonry(wallColour), dado = b.m.masonry(base), canvas = b.m.plain(cloth, 0.85);
  const outline = ring ?? rect(plan.r![0][0], plan.r![0][1], plan.r![0][2], plan.r![0][3], plan.y ?? 0), top = plan.t;
  const foot = b.foot(outline);
  b.prism(roofPaint(b, plan.c), wall, outline, foot, top - 0.3);
  b.blockRing(outline, foot, top);
  uppers(b, plan, wall, false);
  units(b, outline, top - 0.3, seed);
  const edges = b.edges(outline), front = frontOf(edges, plan.f, 6);
  let named = false;
  for (const e of [...edges].sort((q, r) => r.length - q.length)) {
    const facing = plan.d ? plan.d.some(([x, z]) => x * e.normal[0] + z * e.normal[1] > 0.7) : e === front || (plan.s === 3 && e.length > 7);
    b.clad(wall, e, top - 0.6, top + 0.5, 0, e.length, 0.12);
    b.clad(dado, e, top + 0.5, top + 0.72, 0, e.length, 0.24);
    if (!facing || e.length < 5) {
      b.clad(dado, e, foot, b.ground(...b.at(e, e.length / 2, 1) as [number, number]) + 0.9, 0, e.length, 0.08);
      continue;
    }
    const bays = Math.max(1, Math.round(e.length / 9));
    for (let i = 0; i < bays; i++) {
      const u0 = e.length * i / bays, u1 = e.length * (i + 1) / bays, mid = (u0 + u1) / 2, [x, z] = b.at(e, mid, 1.5), g = b.ground(x, z), head = Math.min(g + 3.3, top - 0.8);
      b.on(p.glassDark, e, u0 + 0.6, u1 - 0.6, g + 0.35, head, 0, 0.06);
      b.on(dado, e, u0 + 0.6, u1 - 0.6, g - 0.4, g + 0.35, 0, 0.14);
      b.uprights(p.charcoal, e, g + 0.35, head, 1.7, 0.07, 0.12, 0, u0 + 0.6, u1 - 0.6);
      b.on(dado, e, u0 - 0.55, u0 + 0.55, g - 0.4, top + 0.5, 0, 0.34);
      if ((i + seed) % 2) b.on(canvas, e, u0 + 0.7, u1 - 0.7, head - 0.05, head + 0.5, 0, 1.5);
      else b.on(p.charcoal, e, u0 + 0.7, u1 - 0.7, head + 0.1, head + 0.28, 0, 1.7);
      if (i % 2 === 0) b.doors(e, mid, g, 2, Math.min(2.4, head - g), 0.06);
    }
    if (e.length > 26) {
      // Raised gable over the main entrance.
      const u = e.length / 2, [x, z] = b.at(e, u, 1.5), g = b.ground(x, z), w = Math.min(9, e.length * 0.2);
      b.on(wall, e, u - w, u + w, Math.min(g + 3.4, top - 0.6), top + 2, 0.05, 0.75);
      b.on(dado, e, u - w - 0.2, u + w + 0.2, top + 2, top + 2.3, 0, 1);
    }
    if (plan.n && !named) { b.sign(plan.n, e, e.length / 2, e.length > 26 ? top + 0.5 : top - 0.1, Math.min(1.5, e.length / plan.n.length * 1.1), '#3b3f44', e.length > 26 ? 0.86 : 0.42); named = true; }
  }
}

/** Open parking decks on any outline. */
export function decks(b: Build, plan: Plan, ring: Ring) {
  const p = b.p, foot = b.foot(ring), top = plan.t, slab = plan.s ? p.aggregate : p.concretePale, edges = b.edges(ring), yaw = [...edges].sort((q, r) => r.length - q.length)[0].yaw;
  const core = ring.map(([x, z]): PlanPoint => { const cx = ring.reduce((s, q) => s + q[0], 0) / ring.length, cz = ring.reduce((s, q) => s + q[1], 0) / ring.length; return [cx + (x - cx) * 0.86, cz + (z - cz) * 0.86]; });
  b.prism(p.dark, p.dark, core, foot, top - 0.5);
  for (let y = top; y > foot + 2; y -= 3.1) b.prism(p.concretePale, slab, ring, y - 0.4, y);
  b.blockRing(ring, foot, top + 1);
  for (const e of edges) {
    for (let y = top; y > foot + 1; y -= 3.1) b.on(slab, e, 0, e.length, y - 0.5, y + 1, -0.16, 0.3);
    if (e.length > 4) b.uprights(slab, e, foot, top, 8.8, 0.7, 0.5, -0.1);
  }
  const cx = ring.reduce((s, q) => s + q[0], 0) / ring.length, cz = ring.reduce((s, q) => s + q[1], 0) / ring.length, c = Math.cos(yaw), s = Math.sin(yaw);
  if (!plan.s) for (const side of [-1, 1]) for (const v of [-8.5, 8.5]) {
    const x = cx + side * 15 * c + v * s, z = cz - side * 15 * s + v * c;
    b.solar(x, z, top + 3.2, 25, 12, yaw);
    for (const o of [-9, 0, 9]) b.box(p.rail, x + o * c, z - o * s, top, top + 3.3, 0.25, 0.25, yaw);
  }
  const far = edges.reduce((best, e) => e.length > best.length ? e : best), [x, z] = b.at(far, 4, -3);
  b.mass(slab, x, z, foot, top + 3.2, 5.4, 5, far.yaw);
}

export function canopy(b: Build, plan: Plan, ring: Ring) {
  const p = b.p, top = plan.t;
  b.prism(p.white, p.white, ring, top - 0.75, top);
  b.prism(p.solar, p.solar, ring, top, top + 0.05);
  for (const e of b.edges(ring)) if (e.length > 5) for (const t of [0.2, 0.8]) {
    const [x, z] = b.at(e, e.length * t, -1.6), g = b.ground(x, z);
    b.mass(p.steel, x, z, g - 0.3, top - 0.7, 0.35, 0.35, e.yaw);
  }
}

/** Metal service buildings with roller doors. */
export function shed(b: Build, plan: Plan, ring: Ring) {
  const p = b.p, top = plan.t, foot = b.body(p.greySiding, ring, top, { roof: roofPaint(b, plan.c) }), front = frontOf(b.edges(ring), plan.f, 5);
  for (const e of b.edges(ring)) {
    b.clad(p.slate, e, top - 0.35, top + 0.25, 0, e.length, 0.16);
    b.uprights(p.rib, e, foot, top - 0.35, 1.8, 0.06, 0.05);
    if (e !== front) continue;
    const [x, z] = b.at(e, e.length / 2, 1), g = b.ground(x, z), n = Math.max(1, Math.floor(e.length / 6)), h = Math.min(3.4, top - g - 0.7);
    for (let i = 0; i < n; i++) { const u = e.length * (i + 0.5) / n; b.on(p.aluminium, e, u - 1.7, u + 1.7, g - 0.2, g + h, 0, 0.09); b.courses(p.rail, e, g + 0.3, g + h, 0.45, 0.03, 0.11, 0, u - 1.7, u + 1.7); }
  }
  uppers(b, plan, p.greySiding, false);
}

export function typical(b: Build, plan: Plan, ring: Ring | null) {
  if (plan.k === 'house') house(b, plan, ring);
  else if (plan.k === 'condo' || plan.k === 'flats') flats(b, plan, ring);
  else if (plan.k === 'shop') shop(b, plan, ring);
  else if (ring) ({ office, garage: decks, canopy, shed } as Record<string, (b: Build, plan: Plan, ring: Ring) => void>)[plan.k](b, plan, ring);
}
