import type { FacadeBuilder, FacadeEdge, PlanPoint } from '../facadeKit';
import { palette, panelling, surface } from './palette';
import { bays, Site, type Rect } from './site';

/*
 * Natural Sciences Building (Bohlin Cywinski Jackson with Bundy & Thompson, 2003): two laboratory wings in an L,
 * concrete frames with sunshades over a base of terracotta panels, blade towers of balconies at the ends, and a
 * terracotta pavilion with a glass bay where the wings meet. The north and west fronts follow the photograph by
 * Hewitt and Garrison, the roof and the courtyard the aerial and lidar. The south and east ends are estimates.
 */
const L = [11.9, 16.5, 21.1, 25.7, 30.3, 34.9, 39.5] as const;
const ROOF = 39.5, FOOT = 9;

export const naturalSciences: FacadeBuilder = (context) => {
  const s = Site.of(context), m = context.materials, p = { ...palette(m), glass: m.glass(0x7d9ca6, 0xe8d3a4) };
  p.glass.envMapIntensity = 0.75; p.glass.metalness = 0.25;
  const terracotta = panelling(0xb68d72, 1.65, 2.3), concrete = panelling(0xb4b0a6, 3.3, 4.6), frame = surface(0xb4b0a6), felt = surface(0x96938b);
  const metal = m.plain(0xaeb4b7, 0.4, 0.45), rod = m.plain(0x8f979b, 0.4, 0.5), screen = surface(0xd3d3ce), spandrel = m.plain(0x7f9298, 0.4, 0.15), duct = m.plain(0xc3c7c9, 0.45, 0.4);

  /** Laboratory wall: slab edges and columns in front of glass, with trays of sunshades hung outside. */
  const labs = (e: FacadeEdge, from: number, { rods = false, reach = 0.95, trays = 2 } = {}) => {
    const run = bays(e.length, 6.7);
    s.on(p.glass, e, 0.1, e.length - 0.1, L[from], ROOF - 0.5, -0.5, 0.06);
    for (let f = from; f < 6; f++) {
      const y = L[f], top = L[f + 1];
      s.on(frame, e, 0, e.length, y - 0.28, y + 0.22, -0.5, 0.5);
      s.on(spandrel, e, 0, e.length, y + 0.22, y + 1.05, -0.45, 0.08);
      for (const h of [y + 1.05, y + 3.05]) s.on(metal, e, 0, e.length, h, h + 0.07, -0.46, 0.12);
      for (const [u] of bays(e.length, 1.675)) s.on(metal, e, u - 0.03, u + 0.03, y + 0.22, top - 0.28, -0.46, 0.12);
      for (let t = 0; t < trays; t++) {
        const h = t ? y + 1.65 : y + 3.05, out = t ? reach * 0.6 : reach;
        for (let k = 0; k < 3; k++) s.on(metal, e, 0.15, e.length - 0.15, h, h + 0.05, 0.14 + (out - 0.1) * k / 3, out / 5);
        s.on(metal, e, 0.15, e.length - 0.15, h - 0.05, h + 0.09, out, 0.06);
      }
      for (const [u0, u1] of run) for (const u of [u0 + 0.3, (u0 + u1) / 2, u1 - 0.3]) s.on(rod, e, u - 0.03, u + 0.03, y + 2.95, y + 3.05, -0.05, reach);
    }
    for (const u of [...run.map(([u0]) => u0 + 0.25), e.length - 0.25]) s.on(frame, e, u - 0.25, u + 0.25, L[from] - 0.2, ROOF, -0.5, 0.62);
    if (rods) for (const [u] of bays(e.length, 1.675).slice(1)) s.on(rod, e, u - 0.035, u + 0.035, L[from] + 0.6, ROOF + 0.5, reach + 0.05, 0.07);
    s.on(frame, e, 0, e.length, ROOF - 0.5, ROOF + 0.15, -0.5, 0.56);
    s.on(rod, e, 0, e.length, ROOF + 1.05, ROOF + 1.1, -0.3, 0.05);
    for (const [u] of bays(e.length, 1.675)) s.on(rod, e, u, u + 0.04, ROOF + 0.1, ROOF + 1.08, -0.3, 0.04);
  };
  /** Terracotta base with the photographed scatter of small square windows and slots. */
  const base = (e: FacadeEdge, top: number) => {
    s.on(terracotta, e, 0, e.length, FOOT, top, -0.6, 0.6);
    s.on(frame, e, 0, e.length, top - 0.02, top + 0.16, -0.6, 0.66);
    for (const [i, [u0, u1]] of bays(e.length, 3.35).entries()) {
      const c = (u0 + u1) / 2;
      const hole = (u: number, y: number, w: number, h: number) => {
        s.on(p.dark, e, u - w / 2 - 0.06, u + w / 2 + 0.06, y - 0.06, y + h + 0.06, 0, 0.02);
        s.on(p.darkGlass, e, u - w / 2, u + w / 2, y, y + h, 0, 0.035);
      };
      if (i % 3 !== 1) hole(c - 0.6, L[1] + 1.35, 0.75, 0.75);
      if (i % 2) hole(c + 0.4, L[1] + 1.35, 0.3, 1.5);
      if (i % 3 === 1) hole(c, L[0] + 1.6, 0.75, 0.75);
    }
  };
  /** Stack of balconies between two concrete blades under a tilted roof plate. `side` is the open side. */
  const stack = ([x0, x1, z0, z1]: Rect, side: 'n' | 'w' | 's', top: number, solid = true) => {
    const e = side === 'n' ? s.face('n', z0, x0, x1) : side === 's' ? s.face('s', z1, x0, x1) : s.face('w', x0, z0, z1), deep = side === 'w' ? x1 - x0 : z1 - z0;
    for (const u of [0, e.length - 0.45]) s.on(concrete, e, u, u + 0.45, FOOT, top - 0.5, -deep, deep);
    s.on(concrete, e, 0.45, e.length - 0.45, FOOT, top - 0.6, -deep, deep - 1.7);
    for (const y of L.slice(1, 6)) {
      s.on(frame, e, 0.45, e.length - 0.45, y - 0.2, y, -1.8, 2.7);
      s.on(p.dark, e, e.length / 2 - 0.55, e.length / 2 + 0.55, y, y + 2.2, -1.72, 0.06);
      for (const h of [0.15, 0.36, 0.57, 0.78, 1.05]) s.on(rod, e, 0.45, e.length - 0.45, y + h, y + h + 0.04, 0.84, 0.04);
      for (const u of [0.47, e.length / 2, e.length - 0.51]) s.on(rod, e, u, u + 0.04, y, y + 1.08, 0.84, 0.04);
      for (const u of [0.45, e.length - 0.49]) for (const h of [0.57, 1.05]) s.on(rod, e, u, u + 0.04, y + h, y + h + 0.04, 0, 0.86);
    }
    s.on(p.dark, e, 0.45, e.length - 0.45, L[0], L[1] - 0.2, -1.72, 0.05);
    const at = (out: number): readonly [number, number] => [(e.a[0] + e.b[0]) / 2 + e.normal[0] * out, (e.a[1] + e.b[1]) / 2 + e.normal[1] * out];
    const [a, b] = [at(-Math.min(deep, 5)), at(2.2)];
    s.beam(frame, [a[0], top - 0.75, a[1]], [b[0], top + 0.05, b[1]], e.length + 1.4, 0.22);
    if (solid) s.solid([x0, x1, z0, z1], FOOT, top);
  };

  // --- North wing -----------------------------------------------------------------------------------------------
  const north: Rect = [-486.8, -434.2, 635.5, 663], south: Rect = [-499.2, -472.7, 663, 698];
  s.box(p.darkGlass, [north[0], north[1] - 0.55, north[2] + 0.55, north[3] - 0.55], FOOT, ROOF - 0.4);
  s.box(felt, [-493.6, north[1] - 0.1, north[2] + 0.1, north[3] - 0.1], ROOF - 0.4, ROOF);
  const front = s.face('n', north[2], north[0], -442.2);
  base(front, L[2] - 0.3);
  labs(front, 2, { rods: true });
  // Courtyard side: labs over a glazed ground floor held back behind the columns.
  const court = s.face('s', north[3], south[1], -443.4);
  labs(court, 1, { reach: 1.5 });
  const ground = (e: FacadeEdge) => {
    s.on(p.darkGlass, e, 0, e.length, FOOT, L[1] - 0.3, -2.4, 0.08);
    s.on(frame, e, 0, e.length, FOOT, L[0] + 0.55, -2.35, 0.16);
    for (const [u] of bays(e.length, 1.675)) s.on(metal, e, u, u + 0.06, L[0] + 0.5, L[1] - 0.3, -2.33, 0.1);
    for (const u of [...bays(e.length, 6.7).map(([u0]) => u0 + 0.25), e.length - 0.25]) s.on(frame, e, u - 0.25, u + 0.25, FOOT, L[1], -0.5, 0.62);
    s.on(p.white, e, 0, e.length, L[1] - 0.45, L[1] - 0.25, -2.4, 2.3);
  };
  ground(court);
  s.on(terracotta, s.face('s', north[3], -443.4, north[1]), 0, 9.2, FOOT, ROOF, -0.55, 0.55);
  // East end: a blank frame round one tall corridor window, with a canopy over the door.
  const east = s.face('e', north[1], north[2], north[3]);
  for (const [u0, u1] of [[0, 11.6], [15.2, east.length]]) s.on(concrete, east, u0, u1, FOOT, ROOF + 0.15, -0.55, 0.55);
  s.on(p.glass, east, 11.6, 15.2, L[0], ROOF - 0.4, -0.35, 0.06);
  for (const y of L) s.on(frame, east, 11.6, 15.2, y - 0.28, y + 0.12, -0.5, 0.44);
  for (const u of [12.45, 13.4, 14.3]) s.on(metal, east, u - 0.03, u + 0.03, L[0], ROOF - 0.4, -0.3, 0.1);
  s.on(p.white, east, 9.4, 17.2, 15.2, 15.45, 0, 2.6);
  for (const u of [9.8, 16.6]) s.on(metal, east, u, u + 0.14, FOOT, 15.2, 2.3, 0.14);
  stack([-442.2, north[1], 634.6, 638], 'n', 40.6);
  s.on(terracotta, s.face('w', -442.2, 634.6, 635.6), 0, 1, FOOT, ROOF, 0, 0.05);

  // --- Blade tower and pavilion at the corner ---------------------------------------------------------------------
  stack([-490.8, -486.8, 631.2, 641], 'n', 43.2);
  s.on(p.darkGlass, s.face('n', 641, -493.6, -490.8), 0, 2.8, FOOT, ROOF, -0.2, 0.2);
  s.box(p.darkGlass, [-493.6, north[0], 641.2, 663], FOOT, ROOF - 0.4);
  const pavilion: Rect = [-500.6, -493.6, 637, 652.5], f = s.faces(pavilion);
  s.box(p.darkGlass, [pavilion[0] + 0.4, pavilion[1], pavilion[2] + 0.4, pavilion[3] - 0.3], FOOT, ROOF - 0.2);
  s.box(felt, [pavilion[0] + 0.3, pavilion[1] + 0.2, pavilion[2] + 0.3, pavilion[3]], ROOF - 0.3, ROOF);
  base(f.n, L[2] - 0.3);
  s.on(terracotta, f.n, 3.9, 7, L[2] - 0.4, 41, -0.5, 0.5);
  s.on(terracotta, f.n, 0, 0.35, L[2] - 0.4, 41, -0.5, 0.5);
  s.on(terracotta, f.e, 0, f.e.length, FOOT, 41, -0.5, 0.5);
  s.on(terracotta, f.s, 0, 7, FOOT, 41, -0.5, 0.5);
  s.on(terracotta, f.w, 0, 6, FOOT, 41, -0.5, 0.5);
  s.on(terracotta, f.w, 6, f.w.length, FOOT, L[2] - 0.3, -0.5, 0.5);
  s.on(terracotta, f.w, f.w.length - 0.5, f.w.length, L[2] - 0.4, 41, -0.5, 0.5);
  // Glass bay over the crossing: it starts above the first floor and its frame runs on past the parapet.
  const bay = [0.35, 3.9] as const;
  s.on(p.glass, f.n, ...bay, 17.2, 40.4, 0, 0.75);
  for (let y = 17.2, k = 0; y < 42.4; y += 1.53, k++) s.on(k % 3 ? metal : p.aluminium, f.n, bay[0] - 0.04, bay[1] + 0.04, y - 0.05, y + (k % 3 ? 0.02 : 0.1), -0.04, 0.86);
  for (let k = 0; k <= 3; k++) { const u = bay[0] + (bay[1] - bay[0]) * k / 3; s.on(metal, f.n, u - 0.04, u + 0.04, 17.2, 42.4, 0.72, 0.12); }
  // West front: a lit stair hall behind glass, veiled by close vertical fins on the top floors.
  s.on(p.glass, f.w, 6, f.w.length - 0.5, L[2] - 0.2, 40, -0.25, 0.08);
  for (let y = L[2]; y < 40; y += 1.53) s.on(metal, f.w, 6, f.w.length - 0.5, y - 0.03, y + 0.04, -0.18, 0.12);
  for (const [i, [u]] of bays(f.w.length - 6.5, 0.61).entries()) s.on(i % 2 ? metal : p.aluminium, f.w, 6 + u, 6.08 + u, i % 2 ? L[2] : L[4] - 1, 41.4, -0.15, 0.34);

  // --- South-west balconies and the south wing --------------------------------------------------------------------
  s.box(p.glass, [-497.4, -493.6, 652.5, 656.7], FOOT, ROOF - 0.2);
  for (let y = L[0]; y < ROOF; y += 1.53) s.on(metal, s.face('w', -497.4, 652.5, 656.7), 0, 4.2, y - 0.04, y + 0.04, 0, 0.08);
  stack([-501.2, -494, 656.7, 662.9], 'w', 41.8);
  s.box(p.darkGlass, [south[0] + 0.55, south[1] - 0.55, south[2], south[3] - 0.55], L[1], ROOF - 0.4);
  s.box(p.darkGlass, [south[0] + 2.4, south[1] - 2.4, south[2], south[3] - 0.55], FOOT, L[1]);
  s.box(felt, [south[0] + 0.1, south[1] - 0.1, south[2] - 0.1, south[3] - 0.1], ROOF - 0.4, ROOF);
  for (const e of [s.face('w', south[0], south[2], south[3]), s.face('e', south[1], south[2], 692.8)]) { labs(e, 1, { reach: e.normal[0] > 0 ? 1.5 : 0.95 }); ground(e); }
  const end = s.face('s', south[3], south[0], south[1]);
  s.on(terracotta, end, 0, 8, FOOT, ROOF + 0.4, -0.55, 0.55);
  labs(s.face('s', south[3], south[0] + 8, -479.4), 1, { reach: 1.4 });
  s.on(terracotta, end, 8, 19.8, FOOT, L[1] - 0.2, -0.55, 0.55);
  s.on(p.dark, end, 10.4, 13.2, FOOT, L[0] + 3, 0, 0.04);
  stack([-479.4, -471.2, 692.8, 698.2], 's', 40.6);

  // --- Roof: parapet walls round the plant wells, plant houses and exhaust fans -------------------------------------
  for (const r of [[-483, -443, 641, 641.35], [-477.6, -443, 655.6, 655.95], [-443.2, -442.8, 641, 656], [-477.5, -477.1, 655.6, 691]] as Rect[]) s.box(screen, r, ROOF, 42.6);
  for (const r of [[-492.3, -491.9, 663.6, 693.4], [-492, -487, 693, 693.4], [-482, -477.2, 690.8, 691.2]] as Rect[]) s.box(screen, r, ROOF, 41);
  for (const [r, top] of [[[-488.4, -481.6, 645.6, 656.4], 42.3], [[-442.6, -438.8, 645, 651], 42.6], [[-487, -481.6, 690.4, 695.4], 42.5]] as [Rect, number][]) { s.box(surface(0xaaa79e), r, ROOF, top); s.box(felt, [r[0] - 0.15, r[1] + 0.15, r[2] - 0.15, r[3] + 0.15], top, top + 0.12); }
  for (const r of [[-465, -442.6, 646.4, 650.2], [-486.4, -483, 667.6, 690.4]] as Rect[]) {
    s.box(duct, r, ROOF, 41.7);
    const long = r[1] - r[0] > r[3] - r[2], length = long ? r[1] - r[0] : r[3] - r[2];
    for (const [u] of bays(length, 0.9)) s.box(metal, long ? [r[0] + u, r[0] + u + 0.08, r[2] - 0.05, r[3] + 0.05] : [r[0] - 0.05, r[1] + 0.05, r[2] + u, r[2] + u + 0.08], ROOF, 41.78);
  }
  const fan = (x: number, z: number) => {
    s.column(duct, x, z, 0.85, ROOF, 40.7); s.column(duct, x, z, 0.62, 40.7, 42.4); s.column(p.dark, x, z, 0.5, 42.4, 42.45);
  };
  for (const x of [-464, -461.4, -457.4, -454.8, -450.8]) fan(x, 653);
  for (const z of [669.6, 672.6, 677, 679.8, 684, 686.6]) fan(z < 682 ? -480.6 : -489, z);
  s.box(p.precast, [-480.4, -477, 645.6, 649.4], ROOF + 0.3, 41.4);
  for (const x of [-479.5, -477.9]) for (const z of [646.6, 648.4]) s.column(p.dark, x, z, 0.62, 41.4, 41.5);

  // --- Ground: glazed entrance in the corner of the L, the round wall and the garden terrace -------------------------
  const entry = s.face('s', north[3] - 2.3, -472.6, -462.4);
  s.on(p.white, entry, 0, 10.2, 15.1, 15.35, 0, 4.2);
  for (const u of [0.5, 9.4]) s.on(metal, entry, u, u + 0.16, FOOT, 15.1, 3.8, 0.16);
  s.on(p.glass, entry, 3, 7.2, L[0], 15, 0, 0.06);
  for (const u of [3, 4.05, 5.05, 6.1, 7.15]) s.on(metal, entry, u, u + 0.07, FOOT, 15, 0.02, 0.1);
  s.on(metal, entry, 3, 7.2, 14.35, 14.45, 0.02, 0.1);
  const drum = (r: number): PlanPoint[] => Array.from({ length: 25 }, (_, i) => { const a = -0.55 + (i / 24) * 5.2; return [-504.2 + r * Math.cos(a), 646 + r * Math.sin(a)]; });
  const wall = [...drum(3.3), ...drum(3).reverse()], low = context.baseY + context.groundAt(-507.4 - context.origin.x, 646 - context.origin.z);
  s.prism(concrete, wall, low - 1.2, low + 3.4);
  for (const e of s.edges(drum(3.15)).slice(0, -1)) s.solidTurned((e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2, e.length, 0.3, low - 1.2, low + 3.4, e.yaw);
  const garden: PlanPoint[] = [[-506.4, 650.8], [-507.8, 652.6], [-507.4, 655], [-506, 657.4], [-505.2, 660], [-503.6, 663.2]];
  for (let i = 1; i < garden.length; i++) {
    const [a, b] = [garden[i - 1], garden[i]], g = context.baseY + context.groundAt(b[0] - context.origin.x, b[1] - context.origin.z), length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    s.turned(terracotta, cx, cz, length + 0.12, 0.3, g - 1, g + 1.5, yaw);
    s.solidTurned(cx, cz, length, 0.3, g - 1, g + 1.5, yaw);
  }

  s.solid([-493.6, north[1], 635.5, 660.6], FOOT, ROOF);
  s.solid([-443.4, north[1], 660.6, north[3]], FOOT, ROOF);
  s.solid([-493.6, -443.4, 660.6, north[3]], L[1] - 0.45, ROOF);
  s.solid(pavilion, FOOT, ROOF);
  s.solid([-497.4, -493.6, 652.5, 663], FOOT, ROOF);
  s.solid([south[0] + 2.4, south[1] - 2.4, south[2] - 2.4, south[3]], FOOT, ROOF);
  s.solid(south, L[1] - 0.45, ROOF);
  for (const [e, skip] of [[court, 1], [s.face('e', south[1], south[2], 692.8), 0], [s.face('w', south[0], south[2], south[3]), 0]] as [FacadeEdge, number][]) {
    for (const u of [...bays(e.length, 6.7).map(([u0]) => u0 + 0.25).slice(skip), e.length - 0.25]) {
      const x = e.a[0] + e.dir[0] * u - e.normal[0] * 0.2, z = e.a[1] + e.dir[1] * u - e.normal[1] * 0.2;
      s.solid([x - 0.3, x + 0.3, z - 0.3, z + 0.3], FOOT, L[1]);
    }
  }
  return { colliders: s.finish() };
};
