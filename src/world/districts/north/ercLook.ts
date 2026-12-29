import { edgesOf, orientRing, type FacadeContext, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { Site } from '../sio/kit';
import { block, on, pane, random, up, type Ring, type WallLook } from './kit';

/** Eleanor Roosevelt College (Safdie Rabines, 2003): cream plaster ruled with paired lavender-grey bands, and tall windows in pale aluminium. */
export function ercLook(s: Site): WallLook & { timber: ReturnType<Site['tone']> } {
  const { m } = s, steel = m.plain(0xa9b0b4, 0.45, 0.45);
  return {
    wall: s.tone(0xe0d1b5), frame: m.plain(0xe3e7e8, 0.5, 0.1), glass: pane(s, 0x3f6272, 0x8a826c), dark: m.plain(0x2b2f33, 0.7), metal: steel,
    roof: s.tone(0xb9b6ad), timber: m.plain(0xb06f38, 0.75),
    cells: {
      W: { width: 2.5, gap: 1, sill: 0.28, head: 0.42, cols: 3, rows: 3 },
      w: { width: 1.7, gap: 0.9, cols: 2, rows: 2 },
      n: { width: 0.8, gap: 0.9, sill: 0.28, rows: 2 },
      S: { width: 2.5, gap: 1, sill: 0.28, cols: 3, rows: 3, shade: true },
      b: { width: 2.7, gap: 0.8, sill: 0.22, head: 0.4, kind: 'balcony' },
      D: { width: 1.9, gap: 1, sill: 0.02, cols: 2, rows: 2, kind: 'door' },
      G: { width: 3.1, gap: 0.45, sill: 0.05, head: 0.55, cols: 3, rows: 2 },
      l: { width: 1.6, gap: 0.8, sill: 0.3, kind: 'louvre' },
    },
    bands: { material: m.plain(0xa0a1ad, 0.8), lines: [[-0.12, 0.2], [-0.46, -0.36]], top: [[-0.95, -0.62], [-1.42, -1.3]] },
  };
}
export type ErcLook = ReturnType<typeof ercLook>;

/** Vent caps and one air handler, scattered over a flat roof as in the aerial. */
export function roofVents(s: Site, look: ErcLook, ring: Ring, y: number, count: number, seed: number) {
  const o = orientRing(ring), xs = o.map((p) => p[0]), zs = o.map((p) => p[1]), r = random(seed), clear = (x: number, z: number) => edgesOf(o).every((e) => {
    // Inside by more than a metre from every wall of a roughly convex roof.
    const u = (x - e.a[0]) * e.dir[0] + (z - e.a[1]) * e.dir[1], out = (x - e.a[0]) * e.normal[0] + (z - e.a[1]) * e.normal[1];
    return u < -1 || u > e.length + 1 || out < -1.1 || out > 14;
  }) && o.reduce((odd, a, i) => { const b = o[(i + 1) % o.length]; return (a[1] > z) !== (b[1] > z) && x < a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) ? !odd : odd; }, false);
  for (let i = 0, tries = 0; i < count && tries < 200; tries++) {
    const x = Math.min(...xs) + r() * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + r() * (Math.max(...zs) - Math.min(...zs));
    if (!clear(x, z)) continue;
    if (i % 5) { s.column(look.metal, x, z, up(y), up(y + 0.55), 0.22); s.column(look.metal, x, z, up(y + 0.55), up(y + 0.68), 0.4); }
    else { s.box(look.metal, x, z, up(y + 0.15), up(y + 0.95), 1.5, 1.1); s.box(look.dark, x, z, up(y), up(y + 0.15), 1.3, 0.9); }
    i++;
  }
}

/** Wall lights at a steady pace along one face. They glow with the windows. */
export function wallLamps(s: Site, look: ErcLook, e: FacadeEdge, y: number, pitch = 7) {
  const lamp = s.m.glass(0xcfd0c8, 0xffe2b0), n = Math.max(1, Math.round(e.length / pitch));
  for (let i = 0; i < n; i++) { const u = e.length * (i + 0.5) / n; s.onEdge(look.metal, e, u - 0.1, u + 0.1, up(y), up(y + 0.34), 0, 0.09); s.onEdge(lamp, e, u - 0.08, u + 0.08, up(y - 0.04), up(y), 0.01, 0.1); }
}

/** Decks that carry the walk at 7.5 m across the sunken bamboo court to the doors of Earth Hall: z from, z to. */
export const LANDINGS: readonly (readonly [number, number])[] = [[-511.2, -505.4], [-499.8, -494.2], [-478.2, -472.4], [-443, -437], [-431.6, -426.2], [-409.8, -404.2]];

/** Surveyed footprint in world metres. */
export const worldRing = ({ rings, origin }: FacadeContext, part = 0): PlanPoint[] => rings[part].map(([x, z]) => [x + origin.x, z + origin.z]);

/**
 * Terraced apartments stepping up a recess in the outer wall. `e` is the wall line at the mouth;
 * each storey sits `step` further in, up to `levels.at(-1)`.
 */
export function steppedCourt(s: Site, look: ErcLook, e: FacadeEdge, levels: readonly number[], step: number, total: number, front = 'bWb') {
  for (let k = 0; k + 1 < levels.length; k++) {
    const ring: Ring = [on(e, 0, -k * step), on(e, e.length, -k * step), on(e, e.length, -total), on(e, 0, -total)];
    const facing = (o: FacadeEdge) => o.normal[0] * e.normal[0] + o.normal[1] * e.normal[1] > 0.9;
    block(s, { ...look, parapet: 0.95 }, ring, [levels[k]], levels[k + 1], (o) => facing(o) ? front : '', { skip: (o) => !facing(o), bands: false, foot: levels[k] - 1.5, solid: k === 0, roof: true });
  }
}

/** Replaces walls of a ring by pockets `depth` metres deep. Returns the new ring and the mouth lines. */
export function withPockets(ring: Ring, at: readonly PlanPoint[], depth: number) {
  const o = orientRing(ring), mouths: FacadeEdge[] = [], out: PlanPoint[] = [];
  for (const e of edgesOf(o)) {
    out.push(e.a);
    const [mx, mz] = on(e, e.length / 2);
    if (!at.some(([x, z]) => Math.hypot(x - mx, z - mz) < 2)) continue;
    mouths.push(e);
    out.push(on(e, 0, -depth), on(e, e.length, -depth));
  }
  return { ring: out, mouths };
}
