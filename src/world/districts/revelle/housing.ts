import * as THREE from 'three';
import type { DistrictMaterials, FacadeBuilder, FacadeEdge } from '../facadeKit';
import { orientRing } from '../facadeKit';
import { palette, panelling, surface, type Palette } from './palette';
import { bays, Site, type Rect } from './site';

interface CourtHall {
  outer: Rect;
  court: Rect;
  ground: number;
  floors: readonly number[];
  roof: number;
  parapet: number;
  /** Way through the ground floor into the court: which bar, its centre along that wall and its floor above `ground`. */
  gate: { side: 'e' | 's'; at: number; lift: number };
  /** Blake stands on columns; Argo has a closed panel wall under its first floor. */
  columns: boolean;
  accent: THREE.Material;
}

/** Plan of a splayed fin: wide at the glass and thin in front. */
const finShape = () => new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [0.44, 0], [0.2, 0.92], [0, 0.92]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 1, bevelEnabled: false })
  .rotateX(Math.PI / 2).translate(0, 1, 0);

/** Precast window modules: splayed fins, a drawn blind behind the glass and a small awning light at the sill. */
function fins(s: Site, p: Palette, blind: THREE.Material, fin: THREE.BufferGeometry, e: FacadeEdge, floors: readonly number[], pitch = 1.76) {
  const run = bays(e.length, pitch);
  for (let i = 0; i < floors.length - 1; i++) {
    const [y0, y1] = [floors[i], floors[i + 1]], sill = y0 + 0.45, head = y1 - 0.12;
    s.on(p.cream, e, 0, e.length, y0 - 0.12, sill, -0.55, 0.72);
    s.on(p.tan, e, 0, e.length, sill, sill + 0.06, -0.5, 0.42);
    s.on(p.frame, e, 0, e.length, sill + 0.44, sill + 0.5, -0.5, 0.1);
    for (const [k, [u0, u1]] of run.entries()) {
      s.shape(fin, p.tan, e.a[0] + e.dir[0] * u0 - e.normal[0] * 0.5, sill, e.a[1] + e.dir[1] * u0 - e.normal[1] * 0.5, [1, head - sill, 1], [0, e.yaw, 0]);
      const drawn = (k * 7 + i * 5 + Math.floor(e.length)) % 9;
      if (drawn < 7) s.on(blind, e, u0 + 0.3, u1, drawn === 6 ? sill + 1.3 : sill + 0.5, head, -0.5, 0.03);
      s.on(p.frame, e, u1 - 0.05, u1, sill, head, -0.5, 0.08);
    }
  }
}

/** Four bars around a courtyard with access galleries on the inside. */
function courtyardHall(s: Site, p: Palette, blind: THREE.Material, hall: CourtHall) {
  const { outer, court, ground, floors, roof, parapet, gate, columns, accent } = hall;
  const ring = s.faces(outer), [x0, x1, z0, z1] = outer, [c0, c1, d0, d1] = court, fin = finShape(), PASSAGE = 1.7;
  const base = panelling(0xd6c5a6, 2.4, 9), soffit = surface(0x8f8a80), green = surface(0x2f5a4c);
  const bars: Rect[] = [[x0, x1, z0, d0], [x0, x1, d1, z1], [x0, c0, d0, d1], [c1, x1, d0, d1]];
  for (const [n, [b0, b1, e0, e1]] of bars.entries()) {
    const inset = (v: number, edge: number, by: number) => v === edge ? by : 0;
    const shrink = (by: number): Rect => [b0 + inset(b0, x0, by), b1 - inset(b1, x1, by), e0 + inset(e0, z0, by), e1 - inset(e1, z1, by)];
    const low = shrink(2.2), open = gate.side === 'e' ? n === 3 : n === 1;
    const pieces: Rect[] = !open ? [low] : gate.side === 'e'
      ? [[low[0], low[1], low[2], gate.at - PASSAGE], [low[0], low[1], gate.at + PASSAGE, low[3]]]
      : [[low[0], gate.at - PASSAGE, low[2], low[3]], [gate.at + PASSAGE, low[1], low[2], low[3]]];
    for (const r of pieces) {
      s.box(base, r, ground - 2, floors[0]);
      s.solid(r, ground - 3, floors[0]);
    }
    s.solid(low, floors[0], roof);
    s.solid(shrink(0), floors[0], roof);
    s.box(p.glass, shrink(0.5), floors[0], roof - 0.1);
    s.box(p.white, shrink(0.1), roof - 0.1, roof);
    s.box(soffit, shrink(0.1), floors[0] - 0.25, floors[0] - 0.1);
  }
  // Paved court and passage.
  const paving = surface(0xb9ad9a), [f0, f1, g0, g1]: Rect = gate.side === 'e' ? [c1, x1 - 2, gate.at - PASSAGE, gate.at + PASSAGE] : [gate.at - PASSAGE, gate.at + PASSAGE, d1, z1 - 2];
  for (const [r, y] of [[court, ground + 0.07], [[f0, f1, g0, g1], ground + gate.lift]] as Array<[Rect, number]>) {
    s.box(paving, r, ground - 1.2, y);
    s.solid(r, ground - 1.2, y, true);
  }
  for (const side of ['n', 's', 'e', 'w'] as const) {
    const wall = ring[side];
    fins(s, p, blind, fin, wall, floors);
    // Blank top band in panels, hiding a white roof.
    s.on(p.cream, wall, 0, wall.length, floors[floors.length - 1] - 0.12, parapet, -0.4, 0.62);
    for (const [u] of bays(wall.length, 3.52)) s.on(p.tan, wall, u, u + 0.025, floors[floors.length - 1], parapet, 0.215, 0.01);
    s.on(p.white, wall, -0.22, wall.length + 0.22, parapet, parapet + 0.05, -0.45, 0.7);

    const inner = side === 'n' || side === 's' ? s.face(side === 'n' ? 's' : 'n', side === 'n' ? d0 : d1, c0, c1)
      : s.face(side === 'e' ? 'w' : 'e', side === 'e' ? c1 : c0, d0, d1);
    s.on(p.cream, inner, 0, inner.length, floors[0], roof + 0.3, -0.02, 0.03);
    s.on(p.white, inner, 0, inner.length, roof, roof + 0.3, 0.01, 0.12);
    for (const [f, y] of floors.slice(0, -1).entries()) {
      s.on(p.cream, inner, 0, inner.length, y - 0.24, y, 0, 1.4);
      s.on(p.frame, inner, 0, inner.length, y + 1.02, y + 1.1, 1.31, 0.09);
      s.on(p.frame, inner, 0, inner.length, y + 0.1, y + 0.14, 1.34, 0.04);
      for (const [u] of bays(inner.length, 0.3)) s.on(p.frame, inner, u, u + 0.03, y + 0.1, y + 1.05, 1.345, 0.03);
      for (const [k, [u0]] of bays(inner.length, 3.8).entries()) {
        s.on(p.frame, inner, u0 + 0.85, u0 + 1.95, y, y + 2.15, 0, 0.05);
        s.on((k + f) % 3 ? p.tan : accent, inner, u0 + 0.93, u0 + 1.87, y, y + 2.08, 0, 0.07);
        s.on(p.darkGlass, inner, u0 + 2.3, u0 + 3.3, y + 1.1, y + 2.1, 0, 0.04);
        s.on(p.cream, inner, u0 - 0.12, u0 + 0.12, y, floors[f + 1] - 0.2, 1.05, 0.25);
      }
    }
    // Shared rooms on the court: glass, doors and one painted panel between columns.
    for (const [k, [u0, u1]] of bays(inner.length, 3.8).entries()) {
      const mid = side === gate.side ? Math.abs(inner.a[side === 'e' ? 1 : 0] + inner.dir[side === 'e' ? 1 : 0] * (u0 + u1) / 2 - gate.at) : 9;
      s.column(p.cream, inner.a[0] + inner.dir[0] * u0 + inner.normal[0] * 1.2, inner.a[1] + inner.dir[1] * u0 + inner.normal[1] * 1.2, 0.16, ground - 1, floors[0] - 0.2);
      if (mid < PASSAGE + 1.9) continue;
      s.on(k % 3 === 1 ? accent : p.darkGlass, inner, u0 + 0.5, u1 - 0.4, ground + (k % 3 === 1 ? 0.7 : 0.1), floors[0] - 0.7, 0, 0.05);
      for (const u of [u0 + 0.45, (u0 + u1) / 2, u1 - 0.45]) s.on(p.frame, inner, u, u + 0.06, ground, floors[0] - 0.65, 0, 0.09);
    }

    // Under the overhang.
    const under = s.faces([x0 + 2.2, x1 - 2.2, z0 + 2.2, z1 - 2.2])[side];
    const axis = side === 'e' || side === 's' ? Math.abs(gate.at - under.a[side === 'e' ? 1 : 0]) : 0;
    const gap = (u: number) => side === gate.side && Math.abs(u - axis) < PASSAGE + 1.4;
    for (const [a, b] of side === gate.side ? [[0, axis - PASSAGE], [axis + PASSAGE, under.length]] : [[0, under.length]]) s.on(green, under, a, b, floors[0] - 0.62, floors[0] - 0.3, 0, 0.05);
    for (const [k, [u0, u1]] of bays(under.length, 5.8).entries()) {
      const u = (u0 + u1) / 2;
      if (!gap(u) && (columns || k % 3 === 1)) {
        s.on(p.darkGlass, under, u - 1.7, u + 1.7, ground + (columns ? 0.7 : 1.1), floors[0] - 0.75, 0, 0.05);
        for (const d of [-1.7, -0.6, 0.55, 1.65]) s.on(p.frame, under, u + d, u + d + 0.06, ground + (columns ? 0.7 : 1.1), floors[0] - 0.75, 0, 0.1);
      }
      if (columns) s.on(p.cream, wall, u0 + 2.2, u0 + 2.75, ground - 2, floors[0] - 0.2, -1.1, 0.55);
    }
  }
}

/** Low cream planter wall with clipped shrubs, standing off a wall. */
function planter(s: Site, p: Palette, [x0, x1, z0, z1]: Rect, ground: number, seed: number) {
  const leaf = new THREE.IcosahedronGeometry(1, 0), greens = [surface(0x4f6d38, 'lawn'), surface(0x68803f, 'lawn')];
  s.box(p.cream, [x0, x1, z0, z1], ground - 1, ground + 0.62);
  s.box(surface(0x6b5a42, 'mulch'), [x0 + 0.15, x1 - 0.15, z0 + 0.15, z1 - 0.15], ground, ground + 0.66);
  s.solid([x0, x1, z0, z1], ground - 1, ground + 0.62);
  const n = Math.round(Math.max(x1 - x0, z1 - z0) * 1.5);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, r = 0.4 + 0.15 * ((i * 0.618 + seed) % 1), across = 0.35 + 0.3 * ((i * 0.7548) % 1);
    const [x, z] = x1 - x0 > z1 - z0 ? [x0 + (x1 - x0) * t, z0 + (z1 - z0) * across] : [x0 + (x1 - x0) * across, z0 + (z1 - z0) * t];
    s.shape(leaf, greens[i % 2], x, ground + 0.85, z, [r, r * 0.9, r]);
  }
}

/** Argo Hall: five residential floors, roof 31.2 m and parapet 32.1 m (lidar). */
export const argoHall: FacadeBuilder = (context) => {
  const s = Site.of(context), p = { ...palette(context.materials), cream: surface(0xddcfb4), tan: surface(0xb99c74) }, m = context.materials;
  const blind = blinds(m), ground = 13.8;
  courtyardHall(s, p, blind, { outer: [-389.6, -351.4, 718, 755.8], court: [-378, -362.8, 728.7, 744.5], ground, floors: [16.4, 19.35, 22.3, 25.25, 28.2, 31], roof: 31.15, parapet: 32.1,
    gate: { side: 'e', at: 735.9, lift: 0.52 }, columns: false, accent: surface(0x2f7f8a) });
  // Stair tower in the court and the lift head on the roof behind it.
  s.box(p.cream, [-377.9, -371.5, 733.2, 740.4], 12, 32.4);
  s.solid([-377.9, -371.5, 733.2, 740.4], 12, 32.4);
  for (const e of [s.face('n', 733.2, -377.9, -371.5), s.face('s', 740.4, -377.9, -371.5)]) for (let y = 15; y < 30; y += 2.95) s.on(p.darkGlass, e, 2.8, 3.6, y, y + 2, 0, 0.04);
  s.box(p.white, [-383.2, -379.6, 734.6, 739.4], 31.1, 33.9);
  for (const [x, z] of [[-370.5, 721], [-357, 731], [-357, 748], [-371, 751], [-384, 726], [-384, 748], [-364.5, 722.5]] as const) {
    s.box(p.aluminium, [x - 0.5, x + 0.5, z - 0.5, z + 0.5], 31.1, 31.75);
    s.column(p.aluminium, x + 1.6, z + 0.6, 0.12, 31.1, 32);
  }
  const front = s.face('e', -351.4, 718, 755.8);
  s.sign('Argo Hall', front, 755.8 - 735.9, 16.55, 0.62, '#2c2c2a', 0.18);
  for (const [a, b] of [[720.6, 732.4], [739.4, 753.2]]) planter(s, p, [-353.1, -351.6, a, b], 14.05, a % 1);
  return { colliders: s.finish() };
};

/** Drawn window blinds, warm at night. */
function blinds(m: DistrictMaterials) {
  const blind = m.glass(0xd3dadb, 0xffdca6);
  blind.envMapIntensity = 0.12;
  blind.metalness = 0;
  return blind;
}

/** Blake Hall: two floors on columns over a glazed ground floor, plus a set-back top storey on the east and west wings. */
export const blakeHall: FacadeBuilder = (context) => {
  const s = Site.of(context), m = context.materials, p = { ...palette(m), cream: surface(0xe0d3ba), tan: surface(0xbfa176) }, lime = surface(0x9dbb2f);
  const court: Rect = [-378.5, -363, 677.8, 694.1], ground = 13.7;
  courtyardHall(s, p, blinds(m), { outer: [-389.8, -352, 667.4, 705], court, ground, floors: [16.8, 19.8, 22.8], roof: 22.95, parapet: 23.8,
    gate: { side: 's', at: -370.7, lift: 0.16 }, columns: true, accent: lime });
  for (const [x0, x1] of [[-389, -379.4], [-363, -353.6]] as const) {
    s.box(p.glass, [x0 + 0.5, x1 - 0.5, 676.6, 695.4], 22.9, 25.7);
    s.box(p.cream, [x0, x1, 676, 696], 25.55, 26);
    s.box(p.white, [x0 + 0.3, x1 - 0.3, 676.3, 695.7], 26, 26.03);
    for (const e of [s.face('w', x0 + 0.5, 676.6, 695.4), s.face('e', x1 - 0.5, 676.6, 695.4)]) {
      s.on(p.cream, e, 0, e.length, 22.9, 23.95, -0.1, 0.25);
      for (const [u] of [...bays(e.length, 2.5), [e.length - 0.4, 0]]) s.on(p.cream, e, u, u + 0.4, 22.9, 25.6, -0.1, 0.3);
    }
    for (const e of [s.face('n', 676.6, x0 + 0.5, x1 - 0.5), s.face('s', 695.4, x0 + 0.5, x1 - 0.5)]) s.on(p.cream, e, 0, e.length, 22.9, 25.6, -0.1, 0.2);
  }
  s.solid([-389, -379.4, 676, 696], 22.9, 26);
  s.solid([-363, -353.6, 676, 696], 22.9, 26);
  // Stair tower with a sloped white head, as on the aerial.
  s.box(p.cream, [-378.5, -375, 683.4, 688.4], 12, 27.2);
  s.solid([-378.5, -375, 683.4, 688.4], 12, 27.2);
  s.beam(p.white, [-379.4, 27.9, 685.9], [-374.8, 27.1, 685.9], 5.4, 0.22);
  // Sunlit terrace on the north wing, plant and vents.
  s.box(p.aggregate, [-377, -364.6, 669.4, 675], 22.95, 23.2);
  s.rail(p.frame, [[-377, 23.2, 669.4], [-364.6, 23.2, 669.4], [-364.6, 23.2, 675], [-377, 23.2, 675], [-377, 23.2, 669.4]], 1.05, 4);
  for (const [x, z] of [[-359.4, 700.8], [-357.6, 702.4], [-362, 702], [-384, 672], [-356.4, 671.5]] as const) s.box(p.aluminium, [x - 0.7, x + 0.7, z - 0.6, z + 0.6], 22.9, 24);
  // Court: raised seats round tables, boulders and agaves in gravel beds (from the college's photograph).
  const rock = new THREE.IcosahedronGeometry(1, 0), stone = surface(0x9a8a74), leaf = new THREE.ConeGeometry(0.5, 0.7, 7, 1), agave = surface(0x7f9a86);
  for (const [x, z] of [[-374, 680.6], [-366, 681], [-366.4, 690.6], [-374.6, 691]] as const) {
    s.box(p.cream, [x - 1.5, x + 1.5, z - 1.2, z + 1.2], ground - 1, ground + 0.45);
    s.box(surface(0x8c7a5c, 'mulch'), [x - 1.3, x + 1.3, z - 1, z + 1], ground, ground + 0.48);
    s.solid([x - 1.5, x + 1.5, z - 1.2, z + 1.2], ground - 1, ground + 0.45);
    for (const [dx, dz, r] of [[-0.8, 0.4, 0.4], [0.7, -0.5, 0.32], [0.9, 0.5, 0.24]]) s.shape(rock, stone, x + dx, ground + 0.6, z + dz, [r, r * 0.7, r], [0, dx * 3, 0]);
    for (const [dx, dz] of [[-0.2, -0.4], [0.2, 0.5]]) s.shape(leaf, agave, x + dx, ground + 0.7, z + dz);
  }
  for (const [x, z] of [[-370.4, 682.4], [-370.6, 688.6]] as const) {
    s.column(p.aluminium, x, z, 0.05, ground - 0.4, ground + 0.72);
    s.column(p.precast, x, z, 0.6, ground + 0.7, ground + 0.76);
    s.solid([x - 0.5, x + 0.5, z - 0.5, z + 0.5], ground - 0.4, ground + 0.76);
    for (const [dx, dz] of [[0.95, 0], [-0.95, 0], [0, 0.95], [0, -0.95]]) s.box(lime, [x + dx - 0.2, x + dx + 0.2, z + dz - 0.2, z + dz + 0.2], ground + 0.38, ground + 0.46);
  }
  s.sign('Blake Hall', s.face('s', 705, -389.8, -352), 389.8 - 370.7, 16.95, 0.62, '#2c2c2a', 0.18);
  return { colliders: s.finish() };
};

/** Keeling long walls: `screen` is the corridor side with vertical slats, `panel` the precast room side. */
function screenWall(s: Site, p: Palette, slat: THREE.Material, e: FacadeEdge, floors: readonly number[]) {
  for (let i = 1; i < floors.length - 1; i++) {
    const [y0, y1] = [floors[i], floors[i + 1]];
    s.on(p.white, e, 0, e.length, y0 - 0.3, y0, -2, 2);
    s.on(slat, e, 0, e.length, y0 + 0.1, y0 + 1.02, -0.14, 0.03);
    s.on(slat, e, 0, e.length, y0 + 1.02, y0 + 1.1, -0.2, 0.12);
    for (const [k, [u0]] of bays(e.length, 1.25).entries()) {
      s.on(slat, e, u0, u0 + 0.06, y0, y1 - 0.3, -0.2, (k + i) % 5 < 3 ? 0.42 : 0.2);
    }
    for (const [u0] of bays(e.length, 5.2)) {
      s.on(p.dark, e, u0 + 1.4, u0 + 2.4, y0, y0 + 2.1, -2, 0.05);
      s.on(p.darkGlass, e, u0 + 3, u0 + 4.2, y0 + 0.9, y0 + 2.2, -2, 0.05);
    }
  }
}

function panelWall(s: Site, p: Palette, red: THREE.Material, e: FacadeEdge, floors: readonly number[], reds: readonly number[]) {
  const depth = 0.3;
  for (let i = 1; i < floors.length - 1; i++) {
    const [y0, y1] = [floors[i], floors[i + 1]];
    s.on(p.white, e, 0, e.length, y0 - 0.16, y0 + 0.14, -depth, depth + 0.03);
    for (const [k, [u0, u1]] of bays(e.length, 1.95).entries()) {
      if (reds.some((u) => Math.abs((u0 + u1) / 2 - u) < 2)) { // recessed red balcony stack
        s.on(red, e, u0, u1, y0, y1, -depth, 0.05);
        s.on(p.frame, e, u0, u1, y0 + 1, y0 + 1.07, -0.02, 0.06);
        for (let u = u0; u < u1; u += 0.32) s.on(p.frame, e, u, u + 0.03, y0, y0 + 1, 0, 0.03);
        continue;
      }
      // Storey-high windows step sideways from floor to floor.
      const window = (k * 2 + i * (k % 3 ? 1 : 2)) % 5 < 2;
      if (window) {
        s.on(p.precast, e, u0, u0 + 0.35, y0, y1, -depth, depth);
        s.on(p.frame, e, u0 + 0.35, u0 + 0.42, y0, y1, -depth, 0.16);
        s.on(p.frame, e, u0 + 0.35, u1, y0 + 0.9, y0 + 0.97, -depth, 0.16);
      } else s.on(k % 2 ? p.precast : p.white, e, u0 + 0.025, u1 - 0.025, y0 + 0.1, y1 - 0.1, -depth, depth);
    }
  }
}

/** Shared Keeling tower: corridor side south, room side north (KieranTimberlake, 2011). */
function keelingTower(s: Site, p: Palette, rect: Rect, floors: number[], reds: number[], name?: string) {
  const slat = surface(0x93837a), red = surface(0xa84a34), [x0, x1, z0, z1] = rect, top = floors[floors.length - 1];
  s.box(p.glass, [x0 + 0.3, x1 - 2.5, z0 + 0.3, z1 - 2.4], floors[0] - 3, top);
  s.box(p.precast, [x0 + 0.3, x1 - 2.2, z1 - 2.32, z1 - 2], floors[1], top);
  s.box(p.white, [x0, x1, z0, z1], top - 0.3, top + 0.15);
  s.box(p.roof, [x0 + 0.5, x1 - 0.5, z0 + 0.5, z1 - 0.5], top + 0.15, top + 0.2);
  screenWall(s, p, slat, s.face('s', z1, x0, x1), floors);
  panelWall(s, p, red, s.face('n', z0, x0, x1 - 2), floors, reds);
  // Open balconies wrap the east end; the west end is blank precast.
  const east = s.face('e', x1, z0, z1), west = s.face('w', x0, z0, z1 - 2);
  for (let i = 1; i < floors.length - 1; i++) {
    s.on(p.white, east, 0, east.length, floors[i] - 0.3, floors[i], -2.3, 2.3);
    s.on(slat, east, 0, east.length, floors[i] + 1.02, floors[i] + 1.1, -0.2, 0.1);
    for (const [u] of bays(east.length, 0.8)) s.on(slat, east, u, u + 0.04, floors[i], floors[i] + 1.02, -0.17, 0.04);
    s.on(p.precast, east, 0, 0.4, floors[i], floors[i + 1], -0.4, 0.4);
    s.on(p.precast, east, east.length - 0.4, east.length, floors[i], floors[i + 1], -0.4, 0.4);
  }
  s.box(p.precast, [x1 - 2.4, x1 - 2.2, z0 + 0.3, z1 - 2], floors[1], top);
  panelWall(s, p, red, west, floors, []);
  // Cast concrete base with tall slot windows.
  s.box(p.white, [x0 + 0.1, x1 - 0.6, z0 + 0.1, z1 - 0.7], floors[0] - 3, floors[0] + 0.4);
  for (const e of [s.face('s', z1 - 0.6, x0, x1 - 0.6), s.face('n', z0, x0, x1 - 0.6)]) {
    for (const [i, [u0, u1]] of bays(e.length, 6).entries()) {
      s.on(p.white, e, u0, i % 3 === 1 ? u0 + 1 : u1 - 2.4, floors[0], floors[1] - 0.2, -0.3, 0.3);
      for (let u = i % 3 === 1 ? u0 + 1.5 : u1 - 2; u < u1 - 0.3; u += 0.75) s.on(p.aluminium, e, u, u + 0.12, floors[0], floors[1] - 0.2, -0.3, 0.25);
    }
  }
  s.box(p.precast, [x0 + 14, x0 + 18, z0 + 4, z0 + 9], top, top + 2.4);
  s.box(p.solar, [x0 + 20, x1 - 5, z0 + 2.5, z0 + 6], top + 0.6, top + 0.72);
  s.box(p.solar, [x0 + 20, x1 - 5, z0 + 8.5, z0 + 12], top + 0.6, top + 0.72);
  if (name) s.sign(name, east, 1.2, floors[0] + 2.4, 1.1, '#3b3634', 0.05);
  s.solid([x0, x1 - 0.5, z0, z1 - 0.5], floors[0] - 4, top);
}

const stack = (ground: number, first: number, height: number, n: number) => [ground, ...Array.from({ length: n }, (_, i) => first + height * i)];

export const keelingNorth: FacadeBuilder = (context) => {
  const s = Site.of(context), p = palette(context.materials);
  keelingTower(s, p, [-530, -481.4, 757, 773], stack(12.6, 16.4, 3.23, 10), [12, 30]);
  return { colliders: s.finish() };
};
export const keelingSouth: FacadeBuilder = (context) => {
  const s = Site.of(context), p = palette(context.materials);
  keelingTower(s, p, [-510.6, -461.6, 825, 841], stack(12.6, 16.2, 3.4, 8), [14, 31], '3');
  return { colliders: s.finish() };
};

/** Five-storey west bar with its planted roof. */
export const keelingWest: FacadeBuilder = (context) => {
  const s = Site.of(context), p = palette(context.materials);
  const red = surface(0xa84a34), green = surface(0x6f7f45, 'lawn');
  const ring = orientRing([[-520.7, 777.6], [-508.7, 777.6], [-515.4, 815.4], [-517, 820.3], [-516.2, 849.8], [-528.8, 850], [-530, 823]]);
  const floors = [12.4, 16, 19.6, 23.2, 26.8, 30.4];
  s.prism(p.glass, ring.map(([x, z]) => [x + (x < -520 ? 0.3 : -0.3), z] as const), 9, 30.2);
  s.prism([p.roof, p.white], ring, 30.1, 30.7);
  s.prism(p.white, ring, 8, 12.9);
  for (const e of s.edges(ring)) {
    if (e.length > 8) panelWall(s, p, red, e, floors, []);
    else s.on(p.precast, e, 0, e.length, 9, 30.2, -0.3, 0.3);
    for (const [u0, u1] of bays(e.length, 5)) s.on(p.white, e, u0, u0 + (u1 - u0) * 0.35, 12.4, 16, -0.3, 0.3);
  }
  for (const [x, z, w, d] of [[-515.7, 784, 7, 8], [-517.4, 793, 7, 7], [-519.3, 802, 7, 8], [-521, 811, 7, 7], [-522.6, 829, 8, 9], [-522.6, 841, 8, 9]] as const) {
    s.turned(green, x, z, w, d, 30.7, 30.95, z < 820 ? -0.17 : 0);
  }
  s.solidRing(ring, 7, 30.5);
  return { colliders: s.finish() };
};

/** Housing, Dining and Hospitality: aqua glass screens floating over board-marked concrete. */
export const housingOffices: FacadeBuilder = (context) => {
  const s = Site.of(context), p = palette(context.materials), m = context.materials;
  const tints = [m.plain(0x5fb7b8, 0.2, 0.2), m.plain(0x3f959d, 0.2, 0.2), m.plain(0xa3cfcf, 0.2, 0.15), m.plain(0x8d8a86, 0.3, 0.2)];
  const [x0, x1, z0, z1] = [-525, -485, 721.5, 745];
  s.box(p.concrete, [x0 + 1, x1 - 2, z0 + 1, z1 - 1], 9, 17.4);
  s.box(p.darkGlass, [x0 + 3, x1 - 4, z0 + 3, z1 - 3], 17.4, 19.6);
  s.box(p.dark, [x0 + 0.8, x1 - 0.8, z0 + 0.8, z1 - 0.8], 19.5, 20);
  s.box(p.glass, [x0 + 1, x1 - 1, z0 + 1, z1 - 1], 20, 27.6);
  s.box(p.roof, [x0 + 0.6, x1 - 0.6, z0 + 0.6, z1 - 0.6], 27.6, 28.3);
  s.beam(p.white, [-501, 30, 730], [-501, 32.4, 746.5], 34, 0.5);
  s.box(p.aluminium, [-516, -487, 732, 743], 28.3, 31);
  for (const side of ['n', 's', 'e', 'w'] as const) {
    const e = s.faces([x0, x1, z0, z1])[side];
    for (const [i, [u0, u1]] of bays(e.length, 2.05).entries()) {
      for (let f = 0; f < 3; f++) s.on(tints[(i * 5 + f * 3 + (i >> 2)) % 4], e, u0 + 0.05, u1 - 0.05, 19.9 + f * 2.65, 22.5 + f * 2.65, 0, 0.05);
      s.on(p.frame, e, u0, u0 + 0.06, 19.7, 28, -0.7, 0.7);
    }
    const base = s.faces([x0 + 1, x1 - 2, z0 + 1, z1 - 1])[side];
    for (const [i, [u0, u1]] of bays(base.length, 1.6).entries()) s.on(p.concrete, base, u0, u1 - 0.12, 9, 16.6 + (i % 3) * 0.35, 0, 0.14);
  }
  s.solid([x0 + 1, x1 - 2, z0 + 1, z1 - 1], 8, 28);
  return { colliders: s.finish() };
};
