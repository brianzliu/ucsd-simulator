import type * as THREE from 'three';
import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { orientRing } from '../facadeKit';
import { palette, surface, type Palette } from './palette';
import { bays, insetRing, Site } from './site';

/** Open concrete decks: slab, upstand and columns with a dark interior. */
function decks(s: Site, p: Palette, ring: PlanPoint[], levels: readonly number[], pitch: number, upstand = 1.05,
  dress?: (e: ReturnType<Site['edge']>, bays: Array<[number, number]>) => void) {
  const top = levels[levels.length - 1];
  s.prism(p.dark, insetRing(ring, 7), levels[0] - 2, top - 0.4);
  for (const y of levels) s.prism([p.roof, p.concrete], insetRing(ring, 0.2), y - 0.35, y);
  for (const e of s.edges(ring)) {
    const run = bays(e.length, pitch);
    for (const y of levels) s.on(p.concrete, e, 0, e.length, y - 0.5, y + upstand, -0.25, 0.25);
    for (const [u] of run) s.on(p.concrete, e, u - 0.05, u + 0.55, levels[0] - 2, top + upstand, -0.5, 0.45);
    if (e.length > 12) dress?.(e, run);
  }
  s.solidRing(ring, levels[0] - 3, top + upstand);
}

/** Photovoltaic parking canopies, positions traced from the aerial. */
function canopies(s: Site, p: Palette, points: ReadonlyArray<readonly [number, number]>, w: number, d: number, y: number, yaw: number) {
  for (const [x, z] of points) {
    s.turned(p.solar, x, z, w, d, y + 3.1, y + 3.25, yaw);
    s.turned(p.aluminium, x, z, w * 0.96, 0.25, y + 2.85, y + 3.1, yaw);
    for (const k of [-0.3, 0.3]) s.turned(p.aluminium, x + Math.cos(yaw) * w * k, z - Math.sin(yaw) * w * k, 0.3, 0.3, y, y + 2.9, yaw);
  }
}

/** Slatted steel portal frame around a stair and lift core. */
function portal(s: Site, steel: THREE.Material, [x0, x1, z0, z1]: readonly [number, number, number, number], y0: number, y1: number) {
  for (const x of [x0, x1]) for (const z of [z0, z1]) s.box(steel, [x - 0.15, x + 0.15, z - 0.15, z + 0.15], y0, y1);
  for (const y of [y1 - 0.3, y0 + (y1 - y0) * 0.55]) {
    for (const z of [z0, z1]) s.box(steel, [x0, x1, z - 0.12, z + 0.12], y, y + 0.3);
    for (const x of [x0, x1]) s.box(steel, [x - 0.12, x + 0.12, z0, z1], y, y + 0.3);
  }
  for (let x = x0 + 0.3; x < x1; x += 0.45) if (Math.round(x * 2) % 7) s.box(steel, [x, x + 0.16, z0, z1], y1 - 0.05, y1 + 0.02);
  for (const e of Object.values(s.faces([x0, x1, z0, z1]))) {
    for (const [i, [u0, u1]] of bays(e.length, 1.5).entries()) {
      if (i % 4 === 3) continue;
      for (let u = u0; u < u1 - 0.2; u += 0.3) s.on(steel, e, u, u + 0.14, y0 + (y1 - y0) * (i % 3 === 1 ? 0.2 : 0.55), y1, 0, 0.05);
    }
  }
}

/** South (Osler) Parking Structure: Watry Design and Gensler, 2018. */
export const southParking: FacadeBuilder = (context) => {
  const s = Site.of(context), p = palette(context.materials);
  const slat = surface(0x7d6a57), steel = context.materials.plain(0x3f4142, 0.5, 0.5);
  const ring = orientRing([[12.6, 759.7], [29.2, 743.1], [42.6, 735.9], [57.7, 734.4], [87.8, 734.4], [86.1, 832.9], [83.5, 838], [70.2, 837.3], [51.9, 840.3], [52.3, 844.7], [16.4, 850.7], [6.5, 768.3]]);
  decks(s, p, ring, [-13, -9.8, -6.6, -3.4, -0.2, 3], 9, 1.05, (e, run) => {
    if (e.normal[0] > 0.7) return; // the photographs show plain concrete along the east side
    // Leaning perforated-metal planks scattered across the concrete frame.
    for (const [i, [u0, u1]] of run.entries()) {
      for (let k = 0; k < 2; k++) {
        const lean = (((i * 7 + k * 5) % 5) - 2) * 0.8, u = u0 + (u1 - u0) * (0.3 + 0.45 * k);
        const at = (v: number, y: number): [number, number, number] => [e.a[0] + e.dir[0] * v + e.normal[0] * 0.25, y, e.a[1] + e.dir[1] * v + e.normal[1] * 0.25];
        const [y0, y1] = k ? [-5.5, 4.3] : [-12, 3.6 + (i % 3)];
        s.beam(slat, at(u, y0), at(u + lean, y1), 0.55, 0.06);
      }
    }
  });
  canopies(s, p, [[40.5, 759.5], [24, 778.5], [42.5, 776.5], [26, 795.5], [44.5, 793], [28.5, 812.5], [47, 810], [30.5, 829], [49, 826.5]], 11.6, 13, 3, 0.1);
  canopies(s, p, [[70, 768], [70, 784.5], [70, 801.5]], 6.5, 12, 3, 0);
  // Stair and lift cores: south-west entrance, north-east and south-east corners.
  portal(s, steel, [8.5, 29.5, 846.5, 855], -13, 9.6);
  s.box(p.white, [18, 25, 847.5, 851.5], -13, 7.8);
  s.box(p.darkGlass, [15.2, 18, 849, 852], -13, 7.4);
  s.sign('Osler Parking Structure', s.face('s', 851.5, 18, 25), 3.5, 6, 0.55, '#4a4a48');
  s.box(p.concrete, [12, 28.5, 850.5, 862], -8, -6.6); // entry bridge from the southern plaza
  s.solid([12, 28.5, 850.5, 862], -13, -6.6, true);
  s.solid([18, 25, 847.5, 851.5], -6.6, 7.8);
  portal(s, steel, [59, 88.5, 733, 740.5], -13, 8.4);
  s.box(p.white, [73, 77, 734.5, 739], -13, 7.4);
  portal(s, steel, [73.5, 88, 831, 840.5], -13, 8);
  s.box(p.white, [80, 84.5, 832.5, 837], -13, 7);
  return { colliders: s.finish() };
};

/** The rooftop solar arrays are separate buildings in OSM. southParking already draws them on its top deck. */
const drawnByParking: FacadeBuilder = () => ({ colliders: [] });
export const oslerCanopies = Object.fromEntries([87, 88, 89, 90, 91, 92, 94, 95].map((n) => [`osm_bldg_11588714${n}`, drawnByParking]));
