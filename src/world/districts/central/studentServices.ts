import type * as THREE from 'three';
import type { FacadeBuilder, FacadeEdge } from '../facadeKit';
import { bays } from '../revelle/site';
import { CentralSite, surface, type Rect } from './kit';

/*
 * Student Services Center (Rob Wellington Quigley, 2007): offices behind horizontal louvre screens, carried
 * on a two-storey concrete colonnade. Local frame: +x runs along the south street, +z away from Price Center.
 */
const PIVOT = [149.7, 215.5] as const, YAW = 0.1622;
const FLOOR = -1.3, SOFFIT = 6.2, L3 = 6.9, L4 = 10.8, DECK = 14.7, SCREEN = 16.3, ROOF = 18.7;
/** Ribbon openings left in the louvre screens, bottom to top. */
const GAPS = [[7.7, 9.1], [11.5, 12.9], [15.1, 15.75]] as const;

export const studentServices: FacadeBuilder = (context) => {
  const s = CentralSite.on(context).frame(PIVOT, YAW), c = s.c;
  const concrete = surface(0xc6bda9), pale = surface(0xcfc3a6), louvre = context.materials.plain(0xa8a39a, 0.6, 0.25), backing = context.materials.plain(0x7f7b74, 0.8);
  const steel = context.materials.plain(0xd3d6d6, 0.45, 0.3);
  const NORTH: Rect = [0, 29, 0, 40.8], SOUTH: Rect = [0, 69, 71, 87];

  const column = (x: number, z: number, top = SOFFIT, w = 1.25, d = 1) => {
    const foot = s.ground(x, z) - 0.8;
    s.box(concrete, [x - w / 2, x + w / 2, z - d / 2, z + d / 2], foot, top);
    s.solid([x - w / 2, x + w / 2, z - d / 2, z + d / 2], foot, top);
  };
  /** Louvre screen hung 0.9 m off the wall, in panels with open ribbons. */
  const screen = (e: FacadeEdge, u0 = 0, u1 = e.length, y0 = SOFFIT - 0.1, y1 = SCREEN) => {
    const gapAt = (y: number) => GAPS.some(([a, b]) => y > a && y < b);
    let from = y0;
    for (const [a, b] of [...GAPS, [y1, y1]]) { if (a > from) s.on(backing, e, u0, u1, from, Math.min(a, y1), 0.92, 0.05); from = b; }
    for (let y = y0; y < y1; y += 0.21) s.on(louvre, e, u0, u1, y, y + (gapAt(y) ? 0.09 : 0.13), 0.95, 0.12);
    for (const [a] of [...bays(u1 - u0, 4.6), [u1 - u0]]) {
      const u = u0 + a;
      s.on(steel, e, Math.max(u0, u - 0.05), Math.min(u1, u + 0.05), y0, y1, 0.86, 0.1);
      for (const y of [L3 + 0.2, L4 + 0.2, DECK]) s.on(steel, e, Math.max(u0, u - 0.06), Math.min(u1, u + 0.06), y, y + 0.12, 0, 0.9);
    }
  };
  /** Dark aluminium curtain wall over two floors with slab lines. */
  const curtain = (e: FacadeEdge, u0 = 0, u1 = e.length) => {
    s.glazing(e, u0, u1, L3, DECK, { frame: c.frame, glass: c.glass, bay: 1.55, rows: 6 });
    for (const y of [L3, L4, DECK]) s.on(c.dark, e, u0, u1, y - 0.35, y + 0.15, 0.03, 0.09);
  };
  const balcony = (e: FacadeEdge, u: number, y: number) => {
    s.on(concrete, e, u - 1.3, u + 1.3, y - 0.75, y, 0, 1.55);
    const at = (d: number, n: number) => [e.a[0] + e.dir[0] * d + e.normal[0] * n, y, e.a[1] + e.dir[1] * d + e.normal[1] * n] as const;
    s.rail(steel, [at(u - 1.25, 0.1), at(u - 1.25, 1.5), at(u + 1.25, 1.5), at(u + 1.25, 0.1)], 1.1, 6);
  };
  const block = (r: Rect, top: number, wall: THREE.Material = c.darkGlass) => {
    s.box(concrete, r, SOFFIT, L3);
    s.box(wall, [r[0] + 0.35, r[1] - 0.35, r[2] + 0.35, r[3] - 0.35], L3 - 0.1, top - 0.1);
    s.box(c.roof, [r[0] + 0.1, r[1] - 0.1, r[2] + 0.1, r[3] - 0.1], top - 0.15, top + 0.05);
  };
  const waffle = ([x0, x1, z0, z1]: Rect) => {
    for (const [a] of bays(z1 - z0, 5.1)) s.box(concrete, [x0, x1, z0 + a, z0 + a + 0.5], SOFFIT - 0.7, SOFFIT);
  };
  /** Shops and lobbies set back behind the colonnade: glass below, concrete band and a mezzanine rail above. */
  const ground = (r: Rect) => {
    const foot = s.foot(r);
    s.box(concrete, r, foot, FLOOR + 0.05);
    s.box(c.darkGlass, [r[0] + 0.1, r[1] - 0.1, r[2] + 0.1, r[3] - 0.1], FLOOR, SOFFIT);
    for (const e of Object.values(s.faces(r))) {
      s.on(concrete, e, 0, e.length, 2.1, 2.75, 0, 0.6);
      for (const [i, [u0, u1]] of bays(e.length, 5.2).entries()) {
        s.on(concrete, e, u0, u0 + 0.5, FLOOR - 0.6, SOFFIT, 0, 0.2);
        if (i % 3 === 1) s.on(pale, e, u0 + 0.5, u1, 2.75, SOFFIT, 0, 0.12);
        else s.glazing(e, u0 + 0.6, u1 - 0.1, 2.8, SOFFIT - 0.1, { frame: c.aluminium, bay: 1.5, rows: 2 });
        if (i % 2) {
          const u = (u0 + u1) / 2, x = e.a[0] + e.dir[0] * u + e.normal[0] * 0.8, z = e.a[1] + e.dir[1] * u + e.normal[1] * 0.8;
          s.door(e, u, Math.min(FLOOR, s.ground(x, z) + 0.06), c.aluminium);
        }
        else s.glazing(e, u0 + 0.6, u1 - 0.1, FLOOR + 0.1, 2, { frame: c.aluminium, bay: 1.5, rows: 2 });
      }
    }
    s.solid(r, foot, SOFFIT);
  };
  const penthouse = (r: Rect, eave = 1.1) => {
    s.box(c.glass, r, DECK, ROOF - 0.35);
    for (const e of Object.values(s.faces(r))) s.glazing(e, 0, e.length, DECK + 0.1, ROOF - 0.35, { frame: c.aluminium, glass: c.darkGlass, bay: 1.8, rows: 2 });
    s.box(steel, [r[0] - eave, r[1] + eave, r[2] - eave, r[3] + eave], ROOF - 0.35, ROOF - 0.12);
    s.box(c.roof, [r[0] - eave + 0.4, r[1] + eave - 0.4, r[2] - eave + 0.4, r[3] + eave - 0.4], ROOF - 0.12, ROOF + 0.12);
  };

  // North block: glass end to Price Center, screens on both long sides, set-back top floor around a light well.
  block(NORTH, DECK);
  waffle(NORTH);
  const nf = s.faces(NORTH);
  curtain(nf.n);
  curtain(nf.s, 2, 17);
  screen(nf.w);
  screen(nf.e);
  s.on(pale, nf.s, 0, nf.s.length - 17, SOFFIT, DECK + 0.6, 0, 0.12);
  balcony(nf.n, 20.5, L3 + 0.05);
  penthouse([1.6, 24.4, 6.2, 36.8]);
  s.box(steel, [9.4, 15.4, 17.6, 30], ROOF + 0.1, ROOF + 0.7);
  s.box(c.darkGlass, [9.8, 15, 18, 29.6], ROOF + 0.6, ROOF + 0.76);
  s.rail(steel, [[0.4, DECK, 36], [0.4, DECK, 0.5], [28.6, DECK, 0.5], [28.6, DECK, 40.4]], 1.1, 5);
  for (const x of [7, 10, 13]) { // terrace umbrellas
    s.column(c.steel, x, 3, 0.04, DECK, DECK + 2.3);
    s.beam(c.brick, [x - 1.2, DECK + 2.25, 3], [x + 1.2, DECK + 2.25, 3], 2.4, 0.1);
  }
  ground([5.2, 25.4, 4.8, 38.4]);
  for (const [z] of [...bays(39.6, 5), [39.6]]) for (const x of [0.65, 28.3]) column(x, z + 0.6);
  for (const x of [7.6, 14.5, 21.4]) for (const z of [0.6, 40.2]) column(x, z);
  s.box(concrete, [2.4, 5.4, 24, 27.5], 2.1, 2.45);

  // Open link: concrete portal frames with vines on the street side, a glazed bridge behind.
  for (const z of [45.4, 50.4]) for (const x of [0.65, 6]) column(x, z);
  for (const x of [0.65, 6]) s.box(concrete, [x - 0.45, x + 0.45, 40.8, 56], SOFFIT - 1.1, SOFFIT);
  for (const z of [45.4, 50.4]) s.box(concrete, [0.65, 6, z - 0.45, z + 0.45], SOFFIT - 1.1, SOFFIT);
  s.box(concrete, [5.6, 12, 40.8, 71], SOFFIT, L3);
  s.box(c.darkGlass, [6.2, 11.6, 40.8, 71], L3, DECK - 0.2);
  s.box(c.roof, [5.8, 12, 40.8, 71], DECK - 0.2, DECK);
  for (const e of [s.face('w', 6.2, 40.8, 56), s.face('e', 11.6, 40.8, 71)]) {
    curtain(e);
    for (const y of [L3 + 2.2, L4 + 2.2]) s.on(steel, e, 0, e.length, y, y + 0.05, 0.15, 0.75);
  }
  s.solid([5.6, 12, 40.8, 71], SOFFIT, DECK);

  // Stair tower carrying the name, facing the walk.
  const TOWER: Rect = [-0.9, 5.2, 56, 71];
  s.box(pale, TOWER, s.foot(TOWER), ROOF);
  s.box(c.roof, [TOWER[0] + 0.3, TOWER[1] - 0.3, TOWER[2] + 0.3, TOWER[3] - 0.3], ROOF, ROOF + 0.05);
  s.solid(TOWER, s.foot(TOWER), ROOF);
  s.sign('Student Services Center', s.face('w', -0.9, 56, 71), 6.7, 17.1, 1.05, '#7a2230', 0.05);
  s.glazing(s.face('n', 56, -0.9, 5.2), 0.8, 5.3, FLOOR + 2, DECK, { frame: steel, bay: 1.5, rows: 12 });

  // South bar along the street.
  block(SOUTH, DECK);
  waffle([0, 12, 71, 87]);
  const sf = s.faces(SOUTH);
  screen(sf.w, 0.6);
  const notch = [36.5, 41.5] as const;
  screen(sf.s, 0.6, notch[0]);
  screen(sf.s, notch[1], 69);
  screen(sf.s, notch[0], notch[1], L4 + 1);
  s.on(c.glass, sf.s, notch[0], notch[1], L3, L4 + 1, 0.1, 0.05);
  s.on(steel, sf.s, notch[0], notch[1], L4 + 0.9, L4 + 1.05, 0.1, 0.95);
  for (const u of [36.6, 39, 41.4]) s.on(steel, sf.s, u - 0.07, u + 0.07, L3, L4 + 1, 0.15, 0.1);
  screen(sf.e);
  curtain(s.face('n', 71, 12, 69));
  for (const y of [L3 + 2.2, L4 + 2.2]) s.on(steel, s.face('n', 71, 12, 46), 0, 34, y, y + 0.05, 0.15, 0.75);
  balcony({ ...sf.s, a: [0, 88.05], b: [69, 88.05] }, 8.4, L4 - 0.3);
  s.on(c.darkGlass, sf.s, 7.8, 9, L4 - 0.3, L4 + 2, 1.05, 0.04);
  // Exposed corner frame between the two screens.
  for (const y of [L3 + 1.5, L4, L4 + 2.4, DECK, SCREEN - 0.3]) s.box(steel, [-0.9, 0.7, 86.4, 87.9], y, y + 0.16);
  s.box(steel, [-0.15, 0.2, 86.8, 87.15], SOFFIT, SCREEN + 0.2);
  penthouse([3.2, 45, 75.8, 85.4], 1.4);
  s.unit([12, 21, 76.6, 81], ROOF, 1.4);
  s.unit([25, 34, 78.5, 82], ROOF, 1.2);
  s.box(steel, [47, 58, 73, 78], DECK, DECK + 0.5);
  s.box(c.darkGlass, [47.3, 57.7, 73.3, 77.7], DECK + 0.45, DECK + 0.6);
  s.rail(steel, [[46, DECK, 71.4], [68.6, DECK, 71.4], [68.6, DECK, 86.4]], 1.1, 5);
  ground([5.4, 64, 74.6, 82.6]);
  for (const [x] of [...bays(67.6, 5.2), [67.6]]) for (const z of [71.6, 86.4]) column(x + 0.7, z);
  for (const z of [76.5, 81.5]) for (const x of [0.65, 68.3]) column(x, z);

  // Colonnade paving.
  for (const r of [[-0.4, 5.2, 0, 56], [5.2, 25.4, 0, 4.8], [25.4, 29.4, 0, 40.8], [5.2, 25.4, 38.4, 45], [0, 5.4, 71, 87.4], [5.4, 64, 82.6, 87.4], [5.4, 40, 71, 74.6], [64, 69.4, 81, 87.4]] as Rect[]) s.drape(concrete, r);

  // Lower east and courtyard volumes.
  const EAST: Rect = [63, 80.8, 63.2, 81], TERRACE: Rect = [40, 63, 63.2, 71];
  for (const [r, top] of [[EAST, L4], [TERRACE, L3]] as const) {
    const foot = s.foot(r);
    s.box(pale, r, foot, top);
    s.box(c.roof, [r[0] + 0.3, r[1] - 0.3, r[2] + 0.3, r[3] - 0.3], top, top + 0.05);
    s.solid(r, foot, top);
    for (const side of ['n', 'e'] as const) {
      const e = s.faces(r)[side];
      if (r === TERRACE && side === 'e') continue;
      for (const [u0, u1] of bays(e.length, 5.2)) {
        s.on(concrete, e, u0, u0 + 0.7, foot, top, 0, 0.35);
        s.glazing(e, u0 + 1.2, u1 - 0.5, FLOOR + 0.3, 2, { frame: c.aluminium, bay: 1.3, rows: 2 });
        if (top > L3) s.glazing(e, u0 + 1.2, u1 - 0.5, 4, 6.4, { frame: c.aluminium, bay: 1.3, rows: 2 });
      }
    }
  }
  s.rail(steel, [[40.2, L3, 70.5], [40.2, L3, 63.4], [63, L3, 63.4]], 1.1, 5);

  s.solid(NORTH, SOFFIT, SCREEN);
  s.solid(SOUTH, SOFFIT, SCREEN);
  return { colliders: s.finish() };
};
