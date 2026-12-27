import type * as THREE from 'three';
import type { FacadeBuilder, FacadeEdge, PlanPoint } from '../facadeKit';
import { boardMarked } from '../muir/kit';
import { coolGlass } from '../pepperCanyon/shared';
import { bays, insetRing } from '../revelle/site';
import { groundAsl, Site } from '../sio/kit';
import { CentralSite, ringOf, type Vec3 } from './kit';
import { officeWings } from './services';
import { bench, clumps, coveredWalk, picnic, planter, UP } from './shell';

type Mat = THREE.Material;

export interface FlatStyle {
  wall: Mat;
  fascia: Mat;
  frame: Mat;
  /** Roof level, fascia height and how far the roof slab projects. */
  top: number;
  fasciaHeight?: number;
  overhang?: number;
  /** Window strips as [sill, head], bay width and share of the bay that is glass. */
  windows?: ReadonlyArray<readonly [number, number]>;
  bay?: number;
  fill?: number;
  foot?: number;
  /** Walls that stay blank. */
  blank?: (e: FacadeEdge) => boolean;
}

/** Flat-roofed volume: wall prism, projecting roof slab and framed windows on every wall over 3 m. */
export function flat(s: CentralSite, points: readonly PlanPoint[], o: FlatStyle) {
  const ring = ringOf(points), foot = o.foot ?? s.footOf(ring), h = o.fasciaHeight ?? 0.45;
  const edge = insetRing(ring, -(o.overhang ?? 0.06));
  s.mass(o.wall, ring, foot, o.top - h);
  s.mass(o.fascia, edge, o.top - h, o.top);
  s.mass(s.c.roof, insetRing(edge, 0.25), o.top, o.top + 0.03);
  for (const e of s.edges(ring)) {
    if (e.length < 3 || o.blank?.(e)) continue;
    for (const [sill, head] of o.windows ?? []) {
      for (const [u0, u1] of bays(e.length - 0.8, o.bay ?? 3.2)) {
        const mid = 0.4 + (u0 + u1) / 2, half = (u1 - u0) / 2 * (o.fill ?? 0.7), x = e.a[0] + e.dir[0] * mid + e.normal[0], z = e.a[1] + e.dir[1] * mid + e.normal[1];
        if (s.ground(x, z) > sill - 0.2) continue;
        s.glazing(e, mid - half, mid + half, sill, head, { frame: o.frame, glass: s.c.darkGlass, bay: 1.3, rows: head - sill > 1.6 ? 2 : 1 });
        s.on(o.frame, e, mid - half - 0.08, mid + half + 0.08, sill - 0.1, sill, 0, 0.2);
      }
    }
  }
  s.solidRing(ring, foot, o.top);
  return ring;
}

const campMatthews = (context: Parameters<FacadeBuilder>[0]) => {
  const s = CentralSite.on(context);
  return { s, siding: boardMarked(context.materials, 0xaaa79c, { board: 0.28, line: 0.34, tone: 0.05, stain: 0.05 }), edge: context.materials.plain(0x4a4848, 0.7), white: context.materials.plain(0xdedfd9, 0.6) };
};

/**
 * Chancellor's Complex as it stood in spring 2025: four linked wings round light courts, joined by covered walks.
 * Recent aerials show the site cleared for later phases of Triton Center.
 */
export const chancellorsComplex: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s;
  officeWings(s, [
    { ring: [[80.2, 230.1], [95.9, 228.9], [96.5, 236.4], [95.1, 236.5], [95.9, 247], [84.6, 247.6], [84.4, 238.4], [80.9, 238.7]], floor: 3 },
    { ring: [[69.4, 244.1], [84.7, 243.2], [84.9, 247.6], [99, 247.4], [99.8, 257], [89.6, 257.8], [89.8, 262.6], [70.9, 264]], floor: 3 },
    { ring: [[70.9, 264.3], [92.5, 265.2], [92.7, 268.3], [95.1, 268], [95.5, 274.7], [90.3, 276.6], [71.1, 278.1]], floor: 2.9 },
    { ring: [[54.4, 265.6], [70.6, 264.6], [70.7, 272.3], [67.8, 275.4], [55.3, 278.1]], floor: 3 },
  ]);
  const fascia = m.plain(0x4b4641, 0.75), post = m.plain(0x5f5a54, 0.6, 0.2), rim = m.plain(0xd9d8d0, 0.6), sky = coolGlass(m, 0x34454e, 0x8c8470), paving = s.tone(0xbab3a5), wood = m.plain(0x94714e, 0.8);
  const leaves = [m.plain(0x55732f, 1), m.plain(0x7da03f, 1), m.plain(0x44602c, 1)] as const, soil = m.plain(0x4c3d30, 1);
  for (const [x0, x1, z0, z1] of [[76.4, 77.6, 245.6, 255.4], [76.6, 77.8, 257.4, 261.6], [80, 84, 247.8, 249], [80.2, 83, 256.6, 261], [87.4, 89.8, 249, 250.6]]) {
    s.box(rim, (x0 + x1) / 2, (z0 + z1) / 2, UP + 6.2, UP + 6.5, x1 - x0 + 0.3, z1 - z0 + 0.3);
    s.box(sky, (x0 + x1) / 2, (z0 + z1) / 2, UP + 6.45, UP + 6.54, x1 - x0, z1 - z0);
  }
  // Court under the old fig: paved walks, a covered link, beds and benches.
  s.drape(paving, [[66.4, 244.4], [69.2, 244.2], [69.8, 263.4], [54.6, 264.4], [54.6, 261.6], [67, 260.8]], 0.05);
  coveredWalk(s, fascia, post, [69.6, 241], [80, 240.2], 2.2, UP + 5.75);
  planter(s, paving, soil, leaves, 64.6, 247.6, 1.4, 5.6); planter(s, paving, soil, leaves, 58.6, 260, 6, 1.2);
  bench(s, wood, paving, 65, 254.6, Math.PI / 2); bench(s, wood, paving, 60.4, 257.4, 0.1);
  // East terrace with blue umbrellas towards the garden path.
  s.drape(paving, [[92.8, 257.8], [99.8, 257.2], [101.4, 266], [95.6, 267.8], [92.9, 265]], 0.05);
  const cloth = m.plain(0x4b8fc0, 0.85);
  for (const [x, z] of [[96.2, 260.6], [98.2, 264.2]] as const) picnic(s, { top: rim, leg: post }, x, z, { cloth });
  return s.finish();
};

export const eastOffices: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s;
  officeWings(s, [{ ring: [[55.4, 281.4], [63.8, 280.7], [64.1, 284.2], [67.7, 283.9], [67.4, 280.2], [78.1, 279.5], [78, 284.2], [81, 286.5], [79.7, 290.4], [56.1, 292.6]], floor: 2.5, height: 3.4 }]);
  const paving = s.tone(0xbab3a5), leaves = [m.plain(0x55732f, 1), m.plain(0x44602c, 1)] as const;
  s.drape(paving, [[79, 279.4], [88, 279], [89, 286], [81.6, 286.4], [79, 284]], 0.05);
  picnic(s, { top: m.plain(0xe6e5df, 0.6), leg: m.plain(0x4b4641, 0.75) }, 85, 283, { cloth: m.plain(0x4b8fc0, 0.85) });
  clumps(s, leaves, 20, 0.9, (u, v) => { const x = 67.5 + u, z = 293.4 - u * 0.11 + v; return [x, groundAsl(x, z), z]; }, 0.6);
  return s.finish();
};

/** Gabled wartime hall and the flat offices around it. */
export const campHall: FacadeBuilder = (context) => {
  const { s, siding, edge, white } = campMatthews(context);
  const wide = { wall: siding, fascia: edge, frame: white, fasciaHeight: 0.28, overhang: 0.9, bay: 4.4, fill: 0.5 };
  flat(s, [[41.6, 251.5], [49.7, 251], [51, 266], [51.7, 265.9], [53.2, 282.9], [40.9, 283.9], [40.8, 281.2], [33.9, 279.2], [33.5, 273.9], [34.1, 267.3], [28.2, 266.6], [27.8, 261.6], [29.3, 253.7], [33.9, 252.2]], { ...wide, top: 6.35, windows: [[3.8, 5.5]] });
  s.frame([40.5, 238.5], 0.083);
  hut(s, 26.4, 12.6, 3, 3.6, 2.4, siding, context.materials.plain(0x8a7a68, 0.95), white);
  return { colliders: s.finish() };
};

/** Small framed hut with a low hipped shingle roof, local origin at its north-west corner. */
function hut(s: CentralSite, w: number, d: number, floor: number, eave: number, rise: number, wall: Mat, shingle: Mat, trim: Mat) {
  const foot = s.foot([0, w, 0, d]), y = floor + eave, o = 0.8, half = d / 2;
  s.box(wall, [0, w, 0, d], foot, y);
  const along = w >= d, a: Vec3 = along ? [half, y + rise, half] : [w / 2, y + rise, w / 2], b: Vec3 = along ? [w - half, y + rise, half] : [w / 2, y + rise, d - w / 2];
  const [nw, ne, se, sw]: Vec3[] = [[-o, y - 0.1, -o], [w + o, y - 0.1, -o], [w + o, y - 0.1, d + o], [-o, y - 0.1, d + o]];
  for (const face of along ? [[nw, ne, b, a], [ne, se, b], [se, sw, a, b], [sw, nw, a]] : [[nw, ne, a], [ne, se, b, a], [se, sw, b], [sw, nw, a, b]]) s.plate(shingle, face, 0.18);
  for (const e of Object.values(s.faces([0, w, 0, d]))) {
    s.on(trim, e, -o, e.length + o, y - 0.34, y - 0.12, o - 0.04, 0.05);
    for (const [u0, u1] of bays(e.length - 0.8, 3.4)) {
      const mid = 0.4 + (u0 + u1) / 2;
      s.glazing(e, mid - 0.85, mid + 0.85, floor + 1, floor + 2.3, { frame: trim, glass: s.c.darkGlass, bay: 0.85, rows: 2 });
    }
  }
  for (const x of [0.06, w - 0.06]) for (const z of [0.06, d - 0.06]) s.box(trim, [x - 0.11, x + 0.11, z - 0.11, z + 0.11], floor - 0.1, y - 0.3);
  s.box(s.c.dark, [-0.05, w + 0.05, -0.05, d + 0.05], foot, floor - 0.1);
  s.solid([0, w, 0, d], foot, y);
}

const cottage = (pivot: PlanPoint, yaw: number, w: number, d: number, label?: string): FacadeBuilder => (context) => {
  const { s, white } = campMatthews(context);
  s.frame(pivot, yaw);
  const floor = Math.max(s.ground(-1, -1), s.ground(w / 2, d / 2)) + 0.15;
  hut(s, w, d, floor, 2.9, 2.3, boardMarked(context.materials, 0xcdbb95, { board: 0.2, line: 0.3, tone: 0.04, stain: 0.04 }), context.materials.plain(0x7d7c76, 0.95), white);
  const south = s.face('s', d, 0, w), sill = s.ground(w / 2, d + 1);
  s.on(s.c.dark, south, w / 2 - 0.65, w / 2 + 0.65, sill, floor + 2.25, 0.1, 0.07);
  // Porch: posts, a lean-to roof and pale boards round the door.
  for (const side of [-1.6, 1.6]) s.box(white, [w / 2 + side - 0.07, w / 2 + side + 0.07, d + 1.55, d + 1.69], s.ground(w / 2 + side, d + 1.6) - 0.2, floor + 2.42);
  s.plate(context.materials.plain(0x7d7c76, 0.95), [[w / 2 - 2, floor + 2.75, d + 0.6], [w / 2 + 2, floor + 2.75, d + 0.6], [w / 2 + 2, floor + 2.42, d + 2], [w / 2 - 2, floor + 2.42, d + 2]], 0.12);
  for (const side of [-0.72, 0.72]) s.on(white, south, w / 2 + side - 0.06, w / 2 + side + 0.06, sill, floor + 2.3, 0.1, 0.09);
  if (label) s.sign(label, south, w / 2, floor + 2.5, 0.3, '#3a352e', 0.86);
  return { colliders: s.finish() };
};
export const northCottage = cottage([33.1, 287.1], 0.163, 14.8, 11.9);
export const thriftShop = cottage([33.3, 303.5], 0.154, 13.2, 11.5, "Friend's Thrift Shop");
