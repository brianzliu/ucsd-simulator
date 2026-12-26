import type * as THREE from 'three';
import type { FacadeBuilder, FacadeEdge, PlanPoint } from '../facadeKit';
import { boardMarked } from '../muir/kit';
import { bays, insetRing } from '../revelle/site';
import { CentralSite, lined, ringOf, surface, type Vec3 } from './kit';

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

const edgeNear = (s: CentralSite, ring: readonly PlanPoint[], x: number, z: number): FacadeEdge =>
  s.edges(ring).reduce((best, e) => {
    const away = (q: FacadeEdge) => Math.hypot((q.a[0] + q.b[0]) / 2 - x, (q.a[1] + q.b[1]) / 2 - z);
    return away(e) < away(best) ? e : best;
  });

/** Solis Hall: single-storey rough-plaster lecture hall under a tall blank parapet, doors to the west walk. */
export const solisHall: FacadeBuilder = (context) => {
  const s = CentralSite.on(context), c = s.c;
  const plaster = surface(0xc9b896), siding = boardMarked(context.materials, 0xb5a88c, { board: 0.3, line: 0.3, tone: 0.05, stain: 0.05 }), grey = context.materials.plain(0x5c5f5e, 0.6, 0.2);
  const floor = 15.42, top = floor + 4.8;
  const hall: PlanPoint[] = [[-207.5, 13.2], [-199.3, 13.2], [-195.3, 9.4], [-187, 17.2], [-187, 37.6], [-191.2, 38], [-194.3, 41.1], [-197.3, 41.1], [-198.2, 40.3], [-207.5, 40.6]];
  const lobby: PlanPoint[] = [[-195.3, 9.4], [-191.9, 6], [-188.5, 6], [-187.4, 7.2], [-172.5, 7.9], [-171.2, 9.2], [-171.2, 12.2], [-164.9, 12.1], [-164.9, 24.3], [-166.3, 27.2], [-173.5, 27.3], [-173.5, 33.7], [-175, 35.2], [-187, 37.6], [-187, 17.2]];
  const lobbyFoot = s.footOf(lobby), ring = ringOf(hall);
  s.mass(plaster, ring, s.footOf(hall), top);
  s.mass(c.roof, insetRing(ring, 0.4), top, top + 0.03);
  for (const e of s.edges(ring)) s.on(c.precast, e, 0, e.length, top - 0.06, top + 0.05, -0.4, 0.45);
  s.solidRing(ring, s.footOf(hall), top);
  const low = ringOf(lobby), lowTop = floor + 3.9;
  s.mass(plaster, low, lobbyFoot, lowTop);
  s.mass(c.roof, insetRing(low, 0.35), lowTop, lowTop + 0.03);
  s.solidRing(low, lobbyFoot, lowTop);

  // West front: four flush doors under a clerestory strip, then the deep plaster fascia with the name.
  const west = s.face('w', -207.5, 13.2, 40.6);
  s.on(c.darkGlass, west, 1, 26.6, floor + 2.18, floor + 2.72, 0, 0.03);
  for (const [u] of [...bays(25.6, 2.13), [25.6]]) s.on(plaster, west, u + 0.94, u + 1.06, floor + 2.15, floor + 2.75, 0, 0.08);
  s.on(plaster, west, 0, west.length, floor + 2.75, top, 0, 0.16);
  for (const u of [1.9, 14, 15.6, 24.4]) {
    s.on(grey, west, u - 0.55, u + 0.55, floor, floor + 2.15, 0, 0.06);
    s.on(c.steel, west, u + 0.35, u + 0.42, floor + 0.95, floor + 1.15, 0.06, 0.06);
  }
  s.sign('Solis Hall', west, 15.7, floor + 3.5, 0.42, '#5d584c', 0.19);
  s.drape(c.concrete, [-210.5, -207.5, 13, 40.6]);

  // Main lobby in the angled north-west corner: boarded fascia over dark glazing.
  for (const e of [s.edge([-191.9, 6], [-195.3, 9.4]), s.edge([-187.4, 7.2], [-191.9, 6])]) {
    s.on(siding, e, 0, e.length, floor + 2.5, lowTop + 0.1, 0, 0.3);
    s.glazing(e, 0.1, e.length - 0.1, floor + 0.05, floor + 2.5, { frame: c.dark, glass: c.darkGlass, bay: 1.2, rows: 2 });
  }
  // Downhill sides expose the raked floor of the halls; openings there are inferred.
  for (const [x, z, y] of [[-164.9, 18, 11.8], [-180, 36.5, 12.6]] as const) {
    const e = edgeNear(s, low, x, z);
    s.on(grey, e, e.length / 2 - 1, e.length / 2 + 1, y, y + 2.3, 0, 0.06);
    s.on(c.precast, e, 0, e.length, floor - 0.1, floor + 0.05, 0, 0.05);
  }
  s.unit([-203, -198, 20, 24], top, 1.4);
  s.unit([-183, -178, 15, 18.5], lowTop, 1.6);
  s.box(plaster, [-184, -178, 24, 29.5], lowTop, lowTop + 2.2);
  return { colliders: s.finish() };
};

/** Former Student Health Services: tan two-storey clinic. Roof features from the orthophoto; windows inferred. */
export const studentHealth: FacadeBuilder = (context) => {
  const s = CentralSite.on(context), c = s.c, wall = surface(0xc2b295), band = surface(0xa5977d);
  const y = 6.5, top = 14.6;
  const main: PlanPoint[] = [[-37.2, 169], [-41.3, 169], [-41.2, 174.1], [-56.4, 174.2], [-56.2, 186.4], [-44.3, 186.5], [-44.1, 191.1], [-56.1, 191.2], [-56.1, 203.3], [-42.2, 203.3], [-42.2, 206.7], [-44.4, 206.7], [-44.3, 221.6], [-22.9, 221.5], [-23, 206.4], [-25.6, 206.5], [-25.6, 203.2], [-11.6, 203], [-11.5, 190.7], [-26.9, 190.9], [-26.9, 181.4], [-25.7, 181.4], [-25.9, 172.4], [-37.2, 172.4]];
  const style = { wall, fascia: band, frame: c.frame, fasciaHeight: 1.1, overhang: 0.35, windows: [[y + 1, y + 2.7], [y + 4.9, y + 6.5]] as const, bay: 3.4, fill: 0.72 };
  const ring = flat(s, main, { ...style, top });
  flat(s, [[-37.1, 158], [-52, 158], [-52, 169.1], [-37.1, 168.9]], { ...style, top: 13.6 });
  flat(s, [[-52, 157], [-65.6, 157], [-65.6, 169.3], [-52, 169.1]], { ...style, top: 15.4, fasciaHeight: 1.6 });
  // Framed plant screens and the row of pyramid skylights.
  for (const [x0, x1, z0, z1] of [[-44, -34, 175.5, 181.7], [-53, -41, 191.8, 199.5], [-27, -17, 191.8, 199.5], [-42.4, -31.6, 210, 217.8]]) {
    s.unit([x0 + 1.4, x1 - 1.4, z0 + 1.6, z1 - 1.6], top, 1.5);
    for (const x of [x0, (x0 + x1) / 2, x1]) for (const z of [z0, z1]) s.box(c.frame, [x - 0.06, x + 0.06, z - 0.06, z + 0.06], top, top + 2.1);
    for (const h of [1, 1.55, 2.1]) {
      for (const z of [z0, z1]) s.box(c.frame, [x0, x1, z - 0.05, z + 0.05], top + h - 0.12, top + h);
      for (const x of [x0, x1]) s.box(c.frame, [x - 0.05, x + 0.05, z0, z1], top + h - 0.12, top + h);
    }
  }
  for (let i = 0; i < 4; i++) {
    const x = -39.4 + i * 2.4, apex: Vec3 = [x + 1.2, top + 1.3, 203.8];
    const corners: Vec3[] = [[x, top + 0.2, 201.2], [x + 2.4, top + 0.2, 201.2], [x + 2.4, top + 0.2, 206.4], [x, top + 0.2, 206.4]];
    corners.forEach((p, k) => s.plate(c.brick, [p, corners[(k + 1) % 4], apex], 0.05));
  }
  for (const [x, z, label] of [[-34, 221.6, 'Student Health Services'], [-11.5, 196.9, 'Student Health Services'], [-56.2, 180, '']] as const) {
    const e = edgeNear(s, ring, x, z), u = e.length / 2;
    s.on(c.stucco, e, u - 2.6, u + 2.6, y - 0.5, y + 3.3, 0, 0.12);
    s.door(e, u, y + 0.05, c.frame, 2, 0.14);
    s.on(band, e, u - 2.8, u + 2.8, y + 3, y + 3.45, 0, 2.2);
    for (const k of [-2.5, 2.5]) s.on(band, e, u + k - 0.15, u + k + 0.15, y - 0.8, y + 3, 1.85, 0.3);
    if (label) s.sign(label, { ...e }, u, y + 3.22, 0.3, '#2f3436', 2.23);
  }
  return { colliders: s.finish() };
};

/** Career Center: pale block walls, gridded two-storey entrance window and two plain drums. */
export const careerCenter: FacadeBuilder = (context) => {
  const s = CentralSite.on(context), c = s.c;
  const block = lined(context.materials, 0xd2cec2, { pitch: 0.3, grid: true, line: 0.17 }), black = context.materials.plain(0x25282a, 0.5, 0.4);
  const y = 5.5, style = { wall: block, fascia: block, frame: black, fasciaHeight: 0.4 };
  const wide = { ...style, windows: [[y + 1, y + 2.6]] as const, bay: 3.6, fill: 0.66 };
  flat(s, [[-34.2, 305.3], [-51.8, 305.3], [-57.6, 309.2], [-63, 314.7], [-57.5, 320.1], [-52.2, 314.8], [-28.8, 314.4], [-28.8, 305.3]], { ...wide, top: 11.4, windows: [[y + 0.6, y + 2.9]] });
  flat(s, [[-28.8, 307.5], [-15, 307.5], [-15.1, 320.7], [-24.6, 320.7], [-24.6, 319.5], [-28.6, 319.5]], { ...wide, top: 11, windows: [[y + 0.6, y + 2.9]] });
  flat(s, [[-18.9, 307.6], [-18.9, 293.4], [-16.7, 291], [-10.2, 288.5], [-6.9, 288.5], [-6.8, 293.8], [-5, 293.8], [-5, 298.8], [-5.9, 308.6]], { ...wide, top: 10.6 });
  for (const [x, z, r, top] of [[-32.2, 297.9, 3.9, 13.6], [-53.9, 308, 3.8, 14.6]] as const) {
    const foot = s.ground(x, z) - 1.2;
    const drum = ringOf(Array.from({ length: 28 }, (_, i): PlanPoint => [x + r * Math.cos(i * Math.PI / 14), z + r * Math.sin(i * Math.PI / 14)]));
    s.mass(block, drum, foot, top);
    s.mass(c.roof, insetRing(drum, 0.3), top - 0.02, top + 0.02);
    s.solidTurned(x, z, r * 1.75, r * 1.75, foot, top, 0);
    s.solidTurned(x, z, r * 1.75, r * 1.75, foot, top, Math.PI / 4);
  }
  // Entrance hall, a storey taller, opening north to the patio.
  const hall: PlanPoint[] = [[-30.6, 298.4], [-18.9, 298.4], [-18.9, 308], [-30.6, 308]];
  flat(s, hall, { ...style, top: 14.7 });
  const front = s.face('n', 298.4, -30.6, -18.9), mid = front.length / 2;
  s.on(black, front, mid - 3.9, mid + 3.9, y, y + 6.6, 0, 0.04);
  s.glazing(front, mid - 3.8, mid + 3.8, y + 0.1, y + 6.5, { frame: black, glass: c.glass, bay: 1.27, rows: 6, out: 0.05 });
  s.on(black, front, mid - 1.3, mid + 1.3, y - 0.3, y + 2.6, 0, 0.6);
  s.door(front, mid, y + 0.02, black, 1.9, 0.6);
  s.sign('Career Services Center', front, mid, y + 7.7, 0.62, '#3b3d3e', 0.05, '400');
  s.unit([-27, -22.5, 301, 305], 14.7, 1.2);
  for (const x of [-49, -43, -37]) s.box(c.dark, [x - 0.7, x + 0.7, 308.5, 310], 11.4, 11.75);
  return { colliders: s.finish() };
};

const campMatthews = (context: Parameters<FacadeBuilder>[0]) => {
  const s = CentralSite.on(context);
  return { s, siding: boardMarked(context.materials, 0xaaa79c, { board: 0.28, line: 0.34, tone: 0.05, stain: 0.05 }), edge: context.materials.plain(0x4a4848, 0.7), white: context.materials.plain(0xdedfd9, 0.6) };
};

/** Single-storey ribbed-siding offices under thin dark roofs, from the 2025 courtyard photograph. */
const offices = (rings: ReadonlyArray<{ ring: PlanPoint[]; floor: number; height?: number }>, skylights: ReadonlyArray<readonly [number, number, number, number, number]> = []): FacadeBuilder => (context) => {
  const { s, siding, edge, white } = campMatthews(context), c = s.c;
  for (const { ring: points, floor, height = 3.3 } of rings) {
    const ring = flat(s, points, { wall: siding, fascia: edge, frame: white, top: floor + height, fasciaHeight: 0.28, overhang: 0.95, windows: [[floor + 0.75, floor + 2.55]], bay: 4.4, fill: 0.5 });
    for (const e of s.edges(ring)) {
      if (e.length < 9) continue;
      const u = e.length * 0.5 + 0.2, sill = Math.max(floor, s.ground(e.a[0] + e.dir[0] * u + e.normal[0], e.a[1] + e.dir[1] * u + e.normal[1]));
      s.on(c.cream, e, u - 0.5, u + 0.5, sill, sill + 2.1, 0.02, 0.09);
      for (const [a] of bays(e.length, 4.4)) s.on(edge, e, a + 0.1, a + 0.2, floor - 1, floor + height - 0.25, 0.75, 0.1);
    }
    const xs = ring.map(([x]) => x), zs = ring.map(([, z]) => z), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    if (area(ring) > 260) s.unit([cx - 2, cx + 1.5, cz - 1.4, cz + 1.4], floor + height, 1);
  }
  for (const [x0, x1, z0, z1, y] of skylights) s.box(c.dark, [x0, x1, z0, z1], y, y + 0.08);
  return { colliders: s.finish() };
};
const area = (ring: readonly PlanPoint[]) => Math.abs(ring.reduce((sum, [x, z], i) => {
  const [nx, nz] = ring[(i + 1) % ring.length];
  return sum + x * nz - nx * z;
}, 0)) / 2;

/** Chancellor's Complex, vacated in 2025: four linked wings with roof slots over its light courts. */
export const chancellorsComplex = offices([
  { ring: [[80.2, 230.1], [95.9, 228.9], [96.5, 236.4], [95.1, 236.5], [95.9, 247], [84.6, 247.6], [84.4, 238.4], [80.9, 238.7]], floor: 3 },
  { ring: [[69.4, 244.1], [84.7, 243.2], [84.9, 247.6], [99, 247.4], [99.8, 257], [89.6, 257.8], [89.8, 262.6], [70.9, 264]], floor: 3 },
  { ring: [[70.9, 264.3], [92.5, 265.2], [92.7, 268.3], [95.1, 268], [95.5, 274.7], [90.3, 276.6], [71.1, 278.1]], floor: 2.9 },
  { ring: [[54.4, 265.6], [70.6, 264.6], [70.7, 272.3], [67.8, 275.4], [55.3, 278.1]], floor: 3 },
], [[76.4, 77.4, 245.6, 255.4, 6.31], [76.8, 77.8, 257.4, 261.6, 6.31], [80, 84, 247.6, 248.8, 6.31], [80.2, 83, 256.6, 261, 6.31], [87.4, 89.8, 246.8, 248.4, 6.31]]);

export const eastOffices = offices([{ ring: [[55.4, 281.4], [63.8, 280.7], [64.1, 284.2], [67.7, 283.9], [67.4, 280.2], [78.1, 279.5], [78, 284.2], [81, 286.5], [79.7, 290.4], [56.1, 292.6]], floor: 2.5, height: 3.4 }]);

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
  s.solid([0, w, 0, d], foot, y);
}

const cottage = (pivot: PlanPoint, yaw: number, w: number, d: number, label?: string): FacadeBuilder => (context) => {
  const { s, white } = campMatthews(context);
  s.frame(pivot, yaw);
  const floor = Math.max(s.ground(-1, -1), s.ground(w / 2, d / 2)) + 0.15;
  hut(s, w, d, floor, 2.9, 2.3, surface(0xcdbb95), context.materials.plain(0x7d7c76, 0.95), white);
  const south = s.face('s', d, 0, w), sill = s.ground(w / 2, d + 1);
  s.on(s.c.dark, south, w / 2 - 0.65, w / 2 + 0.65, sill, floor + 2.25, 0.1, 0.07);
  if (label) s.sign(label, south, w / 2, floor + 2.62, 0.34, '#f3f0e6', 0.86);
  return { colliders: s.finish() };
};
export const northCottage = cottage([33.1, 287.1], 0.163, 14.8, 11.9);
export const thriftShop = cottage([33.3, 303.5], 0.154, 13.2, 11.5, "Friend's Thrift Shop");
