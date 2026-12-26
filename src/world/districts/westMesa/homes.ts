import type * as THREE from 'three';
import type { ColliderBox } from '../../../types/world';
import { sampleElevation } from '../../terrain';
import type { DistrictMaterials } from '../facadeKit';
import data from './homes.json';
import { covers, openRuns, raise, random, sidesOf, Skin, type Doorway, type Mass, type Style, type WindowKind } from './mass';

/**
 * Houses west of North Torrey Pines Road. Plans, eaves, ridges and roof colours were fitted to mapped outlines,
 * the 2014 lidar and the aerial; walls, windows, doors and chimneys are typical ones, not records of a home.
 * Lengths are decimetres. `p`: x, z, width, depth, angle in degrees, eaves over the ground, rise, 0 flat 1 gable 2 hip.
 */
export interface Fitted { id: string | 0; k: string; g: number; r: string; p: number[][]; a?: number[]; d?: number[]; n?: number }
const HOMES = data as Fitted[];

const OPENINGS: Record<string, readonly WindowKind[]> = {
  classic: [{ w: 1.2, h: 1.35, sill: 0.95, panes: 2, rows: 2 }, { w: 1.8, h: 1.35, sill: 0.95, panes: 3 }, { w: 1.9, h: 2.1, sill: 0.08, panes: 2 }],
  modern: [{ w: 3.2, h: 2.25, sill: 0.08, panes: 3 }, { w: 2.4, h: 1.5, sill: 0.8, panes: 2 }, { w: 3, h: 0.7, sill: 1.6, panes: 3 }],
  town: [{ w: 1.5, h: 1.3, sill: 0.95, panes: 2 }, { w: 1.1, h: 1.3, sill: 0.95, panes: 1, rows: 2 }, { w: 1.8, h: 2.1, sill: 0.08, panes: 2 }],
};
const pick = <T>(list: readonly T[], t: number) => list[Math.floor(t * list.length) % list.length];

/** The aerial is bright and hazy, so roof colours are taken down and get a little of their strength back. */
function roofColor(hex: string, flat: boolean) {
  const rgb = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)), mean = (rgb[0] + rgb[1] + rgb[2]) / 3, clay = !flat && rgb[0] - rgb[2] > 27;
  const level = flat ? Math.min(205, mean) : Math.min(135, mean * 0.72), spread = Math.max(...rgb) - Math.min(...rgb), gain = flat ? 0.9 : clay ? Math.min(1.35, 62 / spread) : 0.8, warm = flat ? [0, 0, 0] : clay ? [6, 2, -12] : [4, 1, -7];
  return rgb.reduce((sum, v, i) => sum * 256 + Math.max(20, Math.min(235, Math.round(level + (v - mean) * gain + warm[i]))), 0);
}

function styleOf(home: Fitted, next: () => number): Style {
  const red = parseInt(home.r.slice(0, 2), 16), green = parseInt(home.r.slice(2, 4), 16), blue = parseInt(home.r.slice(4), 16);
  const flat = home.p[0][7] === 0, clay = red - blue > 27, copper = green > red + 8, roof = roofColor(home.r, flat);
  const base = { roof, storey: 2.95, pitch: 3.6, trim: 0xf1ece1, frame: 0xece9e2 };
  if (home.k === 't') return { ...base, wall: pick([0xe9d9bd, 0xe6d3b3, 0xeedfc8], next()), roofing: 'tile', windows: OPENINGS.town, pitch: 3.1, trim: 0xe9ddc8, overhang: 0.4 };
  if (home.k === 'o') return { ...base, wall: 0xcfc4b0, roofing: 'paint', windows: [{ w: 1.6, h: 1.5, sill: 0.9, panes: 1 }], ribbon: true, storey: 3.4, frame: 0x55595a };
  if (flat) {
    const dark = next() > 0.45;
    return { ...base, wall: pick([0xf3f0e9, 0xe9e5db, 0xd9d2c4, 0xc4b8a4, 0xefebe3], next()), roofing: 'paint', windows: OPENINGS.modern, pitch: 4.4, trim: dark ? 0x57534d : 0xe9e5dc, frame: dark ? 0x33332f : 0xdcdad4 };
  }
  if (copper) return { ...base, wall: 0xe6dfd0, roofing: 'seam', windows: OPENINGS.modern, pitch: 4 };
  if (clay) return { ...base, wall: pick([0xf2e9d9, 0xe9dabd, 0xf4efe6, 0xdfcaa6, 0xe8d3bb], next()), roofing: 'tile', windows: OPENINGS.classic, trim: pick([0xe6d8c0, 0x6d5238, 0x8a6b4c], next()), frame: pick([0x5f4631, 0xece6da, 0x4b4f48], next()) };
  return { ...base, wall: pick([0xf1efe9, 0xdcd6c9, 0xb9b4a8, 0xa9b0ae, 0xcdbd9f, 0xe7e1d2], next()), siding: next() > 0.5 ? 'boards' : 'stucco', roofing: 'shingle', windows: OPENINGS.classic, trim: 0xf0ede6 };
}

function chimney(skin: Skin, m: Mass, style: Style, next: () => number) {
  const u = (next() > 0.5 ? 1 : -1) * (m.w / 2 - Math.min(m.w * 0.3, m.d * 0.55)), v = m.d * 0.12, c = Math.cos(m.turn), s = Math.sin(m.turn);
  const x = m.x + u * c - v * s, z = m.z + u * s + v * c, top = m.top + m.rise + 0.95;
  skin.box(style.siding ?? 'stucco', style.wall, x, z, m.top - 0.3, top, 1.15, 0.7, m.turn);
  skin.box('paint', style.trim, x, z, top, top + 0.12, 1.3, 0.85, m.turn);
}

/** Dark panels laid in the southern slope. */
function solar(skin: Skin, m: Mass, share: number) {
  const c = Math.cos(m.turn), s = Math.sin(m.turn), side = c > 0 ? 1 : -1, half = m.d / 2, w = (m.w - (m.roof === 'hip' ? m.d : 1.4)) * share;
  if (w < 2.4 || half < 2.6) return;
  const at = (u: number, t: number): readonly [number, number, number] => { const v = side * half * t; return [m.x + u * c - v * s, m.top + 0.17 + m.rise * (1 - t), m.z + u * s + v * c]; };
  const n = Math.max(1, Math.round(w / 1.7));
  for (let i = 0; i < n; i++) { const a = side * (w * i / n - w / 2 + 0.03), b = side * (w * (i + 1) / n - w / 2 - 0.03); skin.face('paint', 0x26303f, at(a, 0.84), at(b, 0.84), at(b, 0.2), at(a, 0.2)); }
}

export const massesOf = (home: Fitted): Mass[] => home.p.map(([x, z, w, d, turn, top, rise, kind]) => ({
  x: x / 10, z: z / 10, w: w / 10, d: d / 10, turn: turn * Math.PI / 180, top: (home.g + top) / 10, rise: rise / 10, roof: kind === 0 ? 'flat' : kind === 1 ? 'gable' : 'hip',
}));

function greenhouse(skin: Skin, masses: readonly Mass[], ground: number) {
  for (const m of masses) { raise(skin, [m], { wall: 0xcfd8d4, trim: 0xe8ebe8, frame: 0xe8ebe8, roof: 0xd9e2dd, roofing: 'seam', storey: 4, windows: [{ w: 1.4, h: 1.2, sill: 0.7, panes: 1 }], pitch: 1.8, ribbon: true, overhang: 0.1 }, ground); }
}

function house(skin: Skin, home: Fitted) {
  const masses = massesOf(home), ground = home.g / 10, seed = masses[0].x * 131 + masses[0].z * 17, next = random(seed), style = styleOf(home, next);
  if (home.k === 'g') { greenhouse(skin, masses, ground); return; }
  if (home.k === 's') { 
    const m = masses[0], [side] = sidesOf(m).sort((a, b) => b.length - a.length), u = side.length * 0.35;
    raise(skin, masses, { ...style, windows: m.w * m.d > 14 ? OPENINGS.classic.slice(0, 1) : [] }, ground, [{ x: side.ax + side.tx * u, z: side.az + side.tz * u, w: 1.05, h: 2, color: 0x6b5a48 }], seed);
    return;
  }
  const doors: Doorway[] = [];
  if (home.a) doors.push({ x: home.a[0] / 10, z: home.a[1] / 10, w: home.a[3] / 10, h: 2.2, garage: true, color: home.k === 't' ? 0xf0e8da : pick([0xf1ede4, 0x8a6a4a, style.trim, 0xd8d0c0], next()) });
  if (home.d) doors.push({ x: home.d[0] / 10, z: home.d[1] / 10, w: 1.7, h: 2.3, color: pick([0x6b4429, 0x39464c, 0x7a2f25, 0x4d3a2b, 0x2f4a3f], next()) });
  raise(skin, masses, style, ground, doors, seed);
  const largest = masses.reduce((a, b) => (b.top + b.rise) * 4 + b.w * b.d * 0.02 > (a.top + a.rise) * 4 + a.w * a.d * 0.02 ? b : a);
  if (largest.roof !== 'flat') {
    if (next() < 0.7) chimney(skin, largest, style, next);
    if (next() < 0.4) solar(skin, largest, 0.4 + next() * 0.5);
  } else if (largest.w > 7) {
    // Rooftop plant or a skylight.
    skin.box('paint', next() > 0.5 ? 0xb9bab6 : 0xdfe3e2, largest.x + (next() - 0.5) * largest.w * 0.5, largest.z, largest.top, largest.top + 0.85, 1.7, 1.2, largest.turn);
    if (next() < 0.5) for (let i = 0; i < 5; i++) skin.box('paint', 0x26303f, largest.x + (i - 2) * 1.75 * Math.cos(largest.turn), largest.z + (i - 2) * 1.75 * Math.sin(largest.turn), largest.top + 0.25, largest.top + 0.32, 1.65, Math.min(3.2, largest.d * 0.5), largest.turn);
  }
  if (home.d && home.k === 'h') porch(skin, home.d, masses, style);
}

/** Flat hood on two posts over a front door. */
function porch(skin: Skin, [dx, dz, facing]: number[], masses: readonly Mass[], style: Style) {
  const x = dx / 10, z = dz / 10, yaw = facing * Math.PI / 180, nx = Math.sin(yaw), nz = Math.cos(yaw), turn = Math.atan2(-nx, nz);
  const wall = masses.find((m) => sidesOf(m).some((side) => Math.hypot(side.nx - nx, side.nz - nz) < 0.2 && Math.abs((x - side.ax) * side.nx + (z - side.az) * side.nz) < 0.5 && openRuns(masses, m, side, m.top - 0.4).length));
  if (!wall || wall.top - (style.first ?? 0) < 0) return;
  const y = Math.min(...[-1, 1].map((k) => sampleElevation(x + nx * 1.4 - nz * k, z + nz * 1.4 + nx * k))), hood = sampleElevation(x + nx * 0.5, z + nz * 0.5) + 2.45;
  if (hood > wall.top - 0.25) return;
  skin.box('paint', style.trim, x + nx * 0.8, z + nz * 0.8, hood, hood + 0.18, 2.7, 1.7, turn);
  for (const k of [-1, 1]) skin.box('paint', style.trim, x + nx * 1.45 - nz * k * 1.15, z + nz * 1.45 + nx * k * 1.15, y - 0.4, hood, 0.16, 0.16, turn);
}

/** Beds along the open walls: shrubs as green balls, which the plant field swaps for real ones. */
export function gardenOf(home: Fitted): { bed: readonly (readonly [x: number, z: number])[][]; shrubs: [x: number, z: number, size: number][] } {
  if (home.k !== 'h' && home.k !== 't') return { bed: [], shrubs: [] };
  const masses = massesOf(home), next = random(masses[0].x * 57 + masses[0].z * 13), shrubs: [number, number, number][] = [], reach = home.k === 't' ? 2.6 : 2.2;
  const large = [...masses].sort((a, b) => b.w * b.d - a.w * a.d).slice(0, 2);
  const bed = large.map((m) => { const c = Math.cos(m.turn), s = Math.sin(m.turn), a = m.w / 2 + reach, b = m.d / 2 + reach; return [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => [m.x + u * c - v * s, m.z + u * s + v * c] as const); });
  const clear = (x: number, z: number) => [home.a, home.d].every((door) => !door || Math.hypot(x - door[0] / 10 - Math.sin(door[2] * Math.PI / 180) * 2, z - door[1] / 10 - Math.cos(door[2] * Math.PI / 180) * 2) > (door === home.a ? 4.2 : 2.2));
  for (const m of large) for (const side of sidesOf(m)) for (const [a, b] of openRuns(masses, m, side, m.top - 0.4)) for (let u = a + 0.8; u < b - 0.5; u += 1.6 + next() * 2.6) {
    const x = side.ax + side.tx * u + side.nx * 1.1, z = side.az + side.tz * u + side.nz * 1.1;
    if (next() < 0.42 && clear(x, z) && !masses.some((o) => covers(o, x, z, 0.7))) shrubs.push([x, z, 0.5 + next() * 0.45]);
  }
  return { bed, shrubs };
}
export const GARDENS = () => HOMES.map(gardenOf);

export function homes(materials: DistrictMaterials): { group: THREE.Group; colliders: ColliderBox[] } {
  const skin = new Skin(materials, 'west_homes');
  for (const home of HOMES) house(skin, home);
  return { group: skin.finish(), colliders: skin.colliders };
}

/** Mapped houses, drawn by `homes` together rather than one by one. */
export const HOME_IDS = HOMES.flatMap(({ id }) => id ? [id] : []);
