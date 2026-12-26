import { edgesOf, orientRing, type FacadeContext, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { Site } from '../sio/kit';
import { block, on, pane, type Ring, type WallLook } from './kit';

/** Eleanor Roosevelt College (Safdie Rabines, 2003): cream plaster ruled with paired lavender bands. */
export function ercLook(s: Site): WallLook & { timber: ReturnType<Site['tone']> } {
  const { m } = s, steel = m.plain(0xa9b0b4, 0.45, 0.45);
  return {
    wall: s.tone(0xd9cbb0), frame: m.plain(0xc9cfd1, 0.5, 0.2), glass: pane(s, 0x63808c), dark: m.plain(0x2b2f33, 0.7), metal: steel,
    roof: s.tone(0xb9b6ad), timber: m.plain(0xb06f38, 0.75),
    cells: {
      W: { width: 2.5, gap: 1, cols: 3, rows: 2 },
      w: { width: 1.7, gap: 0.9, cols: 2, rows: 2 },
      n: { width: 0.8, gap: 0.9, rows: 2 },
      S: { width: 2.5, gap: 1, cols: 3, rows: 2, shade: true },
      b: { width: 2.7, gap: 0.8, sill: 0.22, head: 0.4, kind: 'balcony' },
      D: { width: 1.9, gap: 1, sill: 0.02, cols: 2, rows: 2, kind: 'door' },
      G: { width: 3.1, gap: 0.45, sill: 0.05, head: 0.55, cols: 3, rows: 2 },
      l: { width: 1.6, gap: 0.8, sill: 0.3, kind: 'louvre' },
    },
    bands: { material: m.plain(0x8f90a0, 0.85), lines: [[-0.12, 0.2], [-0.46, -0.36]], top: [[-0.95, -0.62], [-1.42, -1.3]] },
  };
}
export type ErcLook = ReturnType<typeof ercLook>;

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
