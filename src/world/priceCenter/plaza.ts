import * as THREE from 'three';
import { surface, type CentralSite, type Vec3 } from '../districts/central/kit';
import { table } from '../districts/central/tables';
import type { PlanPoint } from '../districts/facadeKit';
import { sampleElevation } from '../terrain';
import { Soup } from './soup';

/**
 * Price Center plaza as renovated by 2025: a paved promenade between rusted-steel planters, pergolas over an
 * ochre dining floor, and curved steps up to the lobby. World metres, laid out from the University Centers
 * photographs in map-agents/areas/price_center/refs/SOURCES.md.
 */
export const PLAZA_Y = -0.02;
export const LANDING_Y = 1.55;
export const TERRACE_Y = 3.16;
/** Broad flights from Library Walk: x at the head and foot, and the line of the middle. */
export const WEST_STEPS = { head: 36, foot: 50.3, z: 157.8, width: 5.2 } as const;
/** Straight flights from the half-way landing to the upper terraces. */
export const SOUTH_FLIGHT = { foot: [75.4, LANDING_Y, 171.3], head: [75.4, TERRACE_Y, 174.95], width: 3.6 } as const;
export const EAST_FLIGHT = { foot: [86, LANDING_Y, 157], head: [89.65, TERRACE_Y, 157], width: 3.2 } as const;

/** The broad steps, where the aerial tree survey has a crown but no trunk stands. */
export const onWestSteps = (x: number, z: number) => x > WEST_STEPS.head && x < WEST_STEPS.foot && Math.abs(z - WEST_STEPS.z) < WEST_STEPS.width / 2 + 0.6;

const CENTRE: PlanPoint = [93, 175]; // of the lobby curve
const LANDING_R = 19.6, STEPS = 10, GOING = 0.38;
const A: PlanPoint = [50, 157.8], B: PlanPoint = [86, 140.6]; // promenade
const RUN = Math.hypot(B[0] - A[0], B[1] - A[1]);
const DIR: PlanPoint = [(B[0] - A[0]) / RUN, (B[1] - A[1]) / RUN];
/** Point `t` metres along the promenade and `n` metres to its south side. */
const along = (t: number, n: number): PlanPoint => [A[0] + DIR[0] * t - DIR[1] * n, A[1] + DIR[1] * t + DIR[0] * n];

export const hash = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

export interface Beds { shrubs: Vec3[]; grasses: Vec3[]; trees: Vec3[] }

export function buildPlaza(s: CentralSite, soup: Soup, beds: Beds) {
  const m = s.materials, { steel } = s.c;
  const paving = surface(0xa8a59d), promenade = surface(0xc6c3ba), dash = m.plain(0x807f7d, 0.9), ochre = surface(0xc99a4e);
  const step = surface(0xc6c1b6), landing = surface(0x9ba9b4), stone = surface(0xd9cbb0), soil = surface(0x4d3d2e, 'mulch');
  const corten = m.plain(0x70412c, 0.9), bronze = m.plain(0x927c67, 0.75, 0.05);
  const flat = (material: THREE.Material, ring: readonly PlanPoint[], y: number) => soup.cap(material, ring, ring.map(() => y));

  flat(paving, [[50, 176.2], [50, 144.6], [53.7, 143.1], [56, 138.4], [60.7, 137.3], [84.7, 136.2], [88.2, 136.2], [88.2, 139], [89.8, 142], [89.8, 161], [79, 176]], PLAZA_Y);
  s.solid([50, 90, 139, 176.4], PLAZA_Y - 1.2, PLAZA_Y, true);
  s.solid([56, 88.2, 136.2, 139], PLAZA_Y - 1.2, PLAZA_Y, true);
  flat(promenade, [along(-0.3, -2.9), along(RUN, -2.9), along(RUN, 2.9), along(-0.3, 2.9)], PLAZA_Y + 0.008);
  // Dark pavers laid across the walk in broken lines, denser towards the middle of each group.
  const yaw = Math.atan2(-DIR[1], DIR[0]);
  for (let i = 0; i * 0.3 < RUN - 0.6; i++) {
    const density = 0.22 + 0.42 * Math.abs(Math.sin(i * 0.13));
    for (let n = -2.7, k = 0; n < 2.3; k++) {
      const length = 0.6 + 0.6 * Math.floor(hash(i * 13 + k) * 3);
      if (hash(i * 31 + k * 7) < density) {
        const w = Math.min(length, 2.75 - n), [x, z] = along(i * 0.3 + 0.2, n + w / 2);
        s.turned(dash, x, z, 0.14, w - 0.02, PLAZA_Y, PLAZA_Y + 0.014, yaw);
      }
      n += length;
    }
  }
  for (const t of [9, 19, 29]) s.column(s.c.dark, ...along(t, 0.6), 0.36, PLAZA_Y, PLAZA_Y + 0.018);

  /** Raised bed inside four corners given in promenade coordinates. */
  const bed = (corners: readonly PlanPoint[], height: number, wall: THREE.Material, mix: number) => {
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % corners.length], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const at = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
      s.turned(wall, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, length + 0.08, 0.09, PLAZA_Y - 0.4, PLAZA_Y + height, at);
    });
    flat(soil, corners, PLAZA_Y + height - 0.1);
    const [a, b, c, d] = corners, width = Math.hypot(d[0] - a[0], d[1] - a[1]), length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const rows = Math.max(1, Math.round(width / 0.75)), columns = Math.max(1, Math.round(length / 0.72));
    for (let i = 0; i < columns; i++) for (let k = 0; k < rows; k++) {
      const seed = i * 17 + k * 131 + a[0] * 3, u = (i + 0.5 + (hash(seed) - 0.5) * 0.5) / columns, v = (k + 0.5 + (hash(seed + 5) - 0.5) * 0.3) / rows;
      const p = (j: 0 | 1) => (a[j] * (1 - u) + b[j] * u) * (1 - v) + (d[j] * (1 - u) + c[j] * u) * v;
      (Math.sin(u * 7 + a[0]) + mix > 0 ? beds.grasses : beds.shrubs).push([p(0), PLAZA_Y + height - 0.1, p(1)]);
    }
    const cx = corners.reduce((t, p) => t + p[0], 0) / corners.length, cz = corners.reduce((t, p) => t + p[1], 0) / corners.length;
    const e = s.edge(a, b);
    s.solidTurned(cx, cz, (length + Math.hypot(c[0] - d[0], c[1] - d[1])) / 2, width, PLAZA_Y - 0.4, PLAZA_Y + height, e.yaw);
  };
  const strip = (t0: number, t1: number, n0: number, n1: number): PlanPoint[] => [along(t0, n0), along(t1, n0), along(t1, n1), along(t0, n1)];
  bed(strip(9.5, 25.5, -5.1, -3), 0.85, corten, 0.55);
  bed(strip(13.5, 31.5, 3, 4.6), 0.85, corten, 0.7);
  bed(strip(3.6, 9.6, 3, 4.9), 0.55, corten, -0.6);
  bed([[83.4, 151.6], [89.5, 151.6], [89.5, 154.85], [83.4, 154.85]], 1.45, stone, -0.9);
  beds.trees.push([...lift(along(12, -4.1), 0.75)], [...lift(along(22.5, -4.1), 0.75)], [...lift(along(5, 4), 0.45)], [85.5, 1.35, 153.2]);

  // Trees in wells between the pergolas and the bookstore.
  for (const [x, z] of [[57.5, 169.6], [63.4, 168.2], [70.9, 167.4], [53, 165.6]]) {
    s.column(soil, x, z, 0.75, PLAZA_Y, PLAZA_Y + 0.02);
    beds.trees.push([x, PLAZA_Y, z]);
  }

  pergolas(s, soup, ochre, bronze);
  dining(s);
  curvedSteps(s, soup, step, landing, bronze);
  westSteps(s, step, stone, steel);
}

const lift = ([x, z]: PlanPoint, y: number): Vec3 => [x, y, z];

function pergolas(s: CentralSite, soup: Soup, ochre: THREE.Material, bronze: THREE.Material) {
  const floor: PlanPoint[] = [[59.4, 160], [67.6, 156], [79.2, 150.6], [79.4, 156.4], [74.6, 163.9], [59.4, 163.9]];
  soup.cap(ochre, floor, floor.map(() => PLAZA_Y + 0.008));
  const pattern = s.materials.plain(0x9fb4c0, 0.35, 0.1), solid = s.materials.plain(0xa08a75, 0.75, 0.05);
  /** Canopy from x0 to x1 whose western part, up to `split`, is patterned glass and the rest solid boards. */
  const canopy = (x0: number, x1: number, z0: number, z1: number, split: number, y: number) => {
    const bays = Math.round((x1 - x0) / 4.6);
    for (let i = 0; i <= bays; i++) {
      const x = x0 + 0.35 + (x1 - x0 - 0.7) * i / bays;
      for (const z of [z0 + 0.4, z1 - 0.4]) {
        s.box(bronze, [x - 0.11, x + 0.11, z - 0.11, z + 0.11], PLAZA_Y, y - 0.24);
        s.solid([x - 0.13, x + 0.13, z - 0.13, z + 0.13], PLAZA_Y, y - 0.24);
      }
      s.box(bronze, [x - 0.06, x + 0.06, z0, z1], y - 0.24, y - 0.03);
    }
    for (const z of [z0 + 0.4, z1 - 0.4]) s.box(bronze, [x0, x1, z - 0.07, z + 0.07], y - 0.26, y);
    if (split > x0) {
      s.box(pattern, [x0, split, z0 + 0.1, z1 - 0.1], y, y + 0.03);
      for (let x = x0; x <= split; x += 0.62) s.box(bronze, [x - 0.03, x + 0.03, z0, z1], y + 0.02, y + 0.08);
      for (let z = z0 + 0.1; z < z1; z += 0.95) s.box(bronze, [x0, split, z - 0.02, z + 0.02], y + 0.02, y + 0.06);
    }
    if (split < x1) {
      s.box(solid, [split, x1, z0, z1], y, y + 0.06);
      for (let x = split; x <= x1; x += 0.36) s.box(bronze, [x - 0.03, x + 0.03, z0, z1], y + 0.05, y + 0.13);
    }
  };
  canopy(59.8, 73.6, 159.6, 163.4, 66.4, 3.3);
  canopy(67.8, 78.8, 155.4, 158.8, 72.6, 3.62);
  canopy(75.6, 82.8, 151.3, 154.6, 75.6, 3.3);
}

function dining(s: CentralSite) {
  const white = s.materials.plain(0xdfe1df, 0.55, 0.05), wood = s.materials.plain(0x9a7a55, 0.7), dark = s.c.dark;
  for (const [i, [x, z]] of [[61.8, 161.5], [65, 160.8], [68.2, 161.8], [71.6, 160.6], [70, 157], [73.2, 156.6], [76.6, 157.2], [77.6, 152.8], [81, 152.6],
    [56, 172], [60.4, 172.4], [60.6, 166.6], [53.6, 169.6], [71.4, 171.3]].entries()) table(s, x, PLAZA_Y, z, { dark: i % 3 === 1 });
  // Counter tables with stools.
  for (const [x, z] of [[64, 162.9], [71.2, 158.4], [57, 166.8], [66.2, 165.6]]) {
    s.box(white, [x - 1.05, x + 1.05, z - 0.32, z + 0.32], PLAZA_Y + 1, PLAZA_Y + 1.06);
    for (const dx of [-0.95, 0.95]) s.box(white, [x + dx - 0.04, x + dx + 0.04, z - 0.28, z + 0.28], PLAZA_Y, PLAZA_Y + 1);
    for (const dx of [-0.65, 0, 0.65]) for (const dz of [-0.62, 0.62]) {
      s.box(white, [x + dx - 0.19, x + dx + 0.19, z + dz - 0.19, z + dz + 0.19], PLAZA_Y + 0.7, PLAZA_Y + 0.74);
      s.box(white, [x + dx - 0.18, x + dx + 0.18, z + dz * 1.3 - 0.02, z + dz * 1.3 + 0.02], PLAZA_Y + 0.74, PLAZA_Y + 1.02);
      for (const [lx, lz] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) s.box(white, [x + dx + lx - 0.015, x + dx + lx + 0.015, z + dz + lz - 0.015, z + dz + lz + 0.015], PLAZA_Y, PLAZA_Y + 0.72);
    }
    s.solid([x - 1.05, x + 1.05, z - 0.35, z + 0.35], PLAZA_Y, PLAZA_Y + 1.06);
  }
  // Broad grey parasols between the north planter and the theater doors.
  for (const [x, z] of [[59.6, 145.4], [64.2, 143.6], [68.6, 141.4], [73.4, 140.3]]) {
    table(s, x, PLAZA_Y, z, { dark: true });
    parasol(s, x, PLAZA_Y, z, 0x5c5f61, 1.65);
  }
  for (const [x, z] of [[80.6, 141.1], [51.3, 154.3]]) {
    s.column(dark, x, z, 0.3, PLAZA_Y, PLAZA_Y + 1);
    s.column(wood, x, z, 0.32, PLAZA_Y + 1, PLAZA_Y + 1.06);
    s.solid([x - 0.3, x + 0.3, z - 0.3, z + 0.3], PLAZA_Y, PLAZA_Y + 1);
  }
}

/** Square market umbrella over a table. */
export function parasol(s: CentralSite, x: number, y: number, z: number, color: number, half: number) {
  const cloth = s.materials.plain(color, 0.85);
  s.column(s.c.dark, x, z, 0.035, y, y + 2.75);
  const rim: Vec3[] = [[x - half, y + 2.3, z - half], [x + half, y + 2.3, z - half], [x + half, y + 2.3, z + half], [x - half, y + 2.3, z + half]];
  rim.forEach((p, i) => s.plate(cloth, [p, rim[(i + 1) % 4], [x, y + 2.8, z]], 0.03));
}

/** Point at radius r on the lobby curve; `a` runs from due west (0) towards north. */
const curve = (r: number, a: number): PlanPoint => [CENTRE[0] - r * Math.cos(a), CENTRE[1] - r * Math.sin(a)];

function curvedSteps(s: CentralSite, soup: Soup, step: THREE.Material, landing: THREE.Material, bronze: THREE.Material) {
  const SEGMENTS = 28, END = 1.5, rise = (LANDING_Y - PLAZA_Y) / STEPS, foot = LANDING_R + STEPS * GOING;
  for (let i = 0; i < SEGMENTS; i++) {
    const [a, b] = [END * i / SEGMENTS, END * (i + 1) / SEGMENTS], mid = (a + b) / 2;
    const quad = (r0: number, r1: number, y: number): Vec3[] => [[r0, a], [r0, b], [r1, b], [r1, a]].map(([r, t]) => lift(curve(r, t), y));
    for (let k = 0; k < STEPS; k++) {
      const r = foot - k * GOING, y = PLAZA_Y + (k + 1) * rise;
      soup.face(step, quad(r, k === STEPS - 1 ? r - GOING : r - GOING - 0.01, y), [0, 1, 0]);
      const [p, q] = [curve(r, a), curve(r, b)];
      soup.face(step, [lift(p, y - rise - 0.02), lift(q, y - rise - 0.02), lift(q, y), lift(p, y)], [-Math.cos(mid), 0, -Math.sin(mid)]);
    }
    soup.face(landing, quad(LANDING_R, 13.2, LANDING_Y), [0, 1, 0]);
  }
  for (let i = 0; i < 12; i++) {
    const a = END * (i + 0.5) / 12, width = 2 * (foot + 0.2) * Math.tan(END / 24) + 0.1;
    const [low, high, back] = [curve(foot + 0.3, a), curve(LANDING_R, a), curve(13.2, a)];
    s.ramp(lift(low, PLAZA_Y), lift(high, LANDING_Y), width);
    s.solidTurned((high[0] + back[0]) / 2, (high[1] + back[1]) / 2, width, LANDING_R - 13.2, LANDING_Y - 1.6, LANDING_Y, Math.atan2(high[0] - back[0], high[1] - back[1]), true);
  }
  for (const a of [0.4, 0.95]) {
    const rail = [curve(foot, a), curve(LANDING_R - 0.4, a)];
    s.rail(bronze, [lift(rail[0], PLAZA_Y), lift(rail[1], LANDING_Y)], 0.95, 0);
  }
  for (const { foot: low, head, width } of [SOUTH_FLIGHT, EAST_FLIGHT]) {
    s.steps(step, head as Vec3, low as Vec3, width);
    const [dx, dz] = [Math.sign(head[0] - low[0]), Math.sign(head[2] - low[2])], side = width / 2 - 0.08;
    for (const k of [-side, side]) s.rail(bronze, [[low[0] + dz * k, low[1], low[2] + dx * k], [head[0] + dz * k, head[1], head[2] + dx * k]], 0.98, 2);
  }
}

function westSteps(s: CentralSite, step: THREE.Material, stone: THREE.Material, steel: THREE.Material) {
  const { head, foot, z, width } = WEST_STEPS, half = width / 2;
  const top = sampleElevation(head, z) + 0.06, FLIGHTS = 3, RISERS = 4, going = 0.36;
  const drop = (top - PLAZA_Y) / FLIGHTS, ends = [39.7, 44.8, foot];
  let from: number = head;
  ends.forEach((end, f) => {
    const y = top - drop * f, start = end - (RISERS - 1) * going;
    s.box(step, [from, start, z - half, z + half], y - 1.4, y);
    s.solid([from, start, z - half, z + half], y - 1.4, y, true);
    for (let k = 1; k < RISERS; k++) s.box(step, [start + (k - 1) * going, start + k * going + 0.01, z - half, z + half], y - 1.4, y - drop * k / RISERS);
    s.ramp([end + 0.3, y - drop, z], [start, y, z], width);
    for (const side of [-1, 1]) {
      const at = z + side * (half + 0.2);
      s.box(stone, [from, end, at - 0.2, at + 0.2], y - 1.8, y + 0.5);
      s.solid([from, end, at - 0.2, at + 0.2], y - 1.8, y + 0.5);
      const rail = z + side * (half - 0.25);
      s.rail(steel, [[start - 0.3, y, rail], [end + 0.2, y - drop, rail]], 0.92, 0);
    }
    from = end;
  });
}

