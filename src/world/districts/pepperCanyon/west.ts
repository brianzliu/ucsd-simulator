import type * as THREE from 'three';
import { edgesOf, orientRing, type FacadeBuilder, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { lowest, offsetRing, Site } from '../sio/kit';
import { coolGlass, hash, UP } from './shared';

/** Pepper Canyon West (Perkins&Will, 2024): Rya to the north, Vela to the south. */
interface Complex {
  /** Outline of the five-storey wings, then the parts of it cut away above level four for terraces. */
  wings: PlanPoint[];
  main: PlanPoint[];
  terraces: { ring: PlanPoint[]; beams: 'x' | 'z' }[];
  tower: PlanPoint[];
  towerFloors: number;
  /** Perforated fins that identify each complex. */
  fins: number[];
  /** Midpoints of the walls glazed from edge to edge. */
  glazed: PlanPoint[];
}

const FLOOR = UP - 5.9, GROUND = 4.4, STOREY = 3.05, WING_FLOORS = 4;

function complex({ wings, main, terraces, tower, towerFloors, fins, glazed }: Complex): FacadeBuilder {
  return (context) => {
    const s = Site.facade(context), { m } = s;
    const white = m.plain(0xe9ecec, 0.45, 0.1), glass = coolGlass(m, 0x2b6480), band = m.plain(0x1c3440, 0.3, 0.4);
    const dark = coolGlass(m, 0x1f2d33), frame = m.plain(0x2c3236, 0.5, 0.4), roof = m.plain(0xd9d7cf, 0.95);
    const concrete = s.tone(0xb9b4aa), steel = m.plain(0xf0f1ee, 0.5, 0.1), plant = m.plain(0xa9adae, 0.6, 0.3);
    const accents = fins.map((color) => m.plain(color, 0.6));
    const isGlazed = (e: FacadeEdge) => glazed.some(([x, z]) => Math.hypot((e.a[0] + e.b[0]) / 2 - x, (e.a[1] + e.b[1]) / 2 - z) < 3);

    /** Two-storey metal panels, shifted from band to band, over continuous glass. */
    const skin = (ring: PlanPoint[], y0: number, floors: number, colour: boolean) => {
      const top = y0 + floors * STOREY;
      for (const e of edgesOf(ring)) {
        if (e.length < 1.5) { s.onEdge(white, e, 0, e.length, y0, top + 0.5, 0, 0.2); continue; }
        for (let f = 0; f <= floors; f++) s.onEdge(band, e, 0, e.length, y0 + f * STOREY - (f ? 0.22 : 0), y0 + f * STOREY + 0.2, 0, 0.05);
        if (isGlazed(e)) { glassEnd(e, y0, top); continue; }
        const n = Math.max(1, Math.round(e.length / 2.75)), pitch = e.length / n;
        for (let i = 0; i < n; i++) {
          const seed = i * 17 + e.index * 131, width = [1.05, 1.35, 1.7][Math.floor(hash(seed) * 3)];
          for (let b = 0; b * 2 < floors; b++) {
            const lo = y0 + b * 2 * STOREY, hi = Math.min(top, lo + 2 * STOREY);
            const step = (hash(seed + b * 7.3) - 0.5) * 0.9, u = i * pitch + (pitch - width) / 2 + step;
            s.onEdge(white, e, Math.max(0, u), Math.min(e.length, u + width), lo + 0.04, hi - 0.04 + (hi === top ? 0.75 : 0), 0, 0.24);
            const far = u + width + (pitch - width) / 2 - step * 0.5;
            if (far < e.length - 0.1) s.onEdge(frame, e, far - 0.04, far + 0.04, lo, hi, 0, 0.09);
            if (colour && hash(seed + b * 3.1 + 9) < 0.24) {
              s.onEdge(accents[(i + b) % accents.length], e, u - 0.16, u, lo + 0.04, hi - 0.04, 0, 0.5);
            }
          }
        }
      }
    };

    /** Lounge ends look over the canyon through a curtain wall inside a projecting white frame. */
    const glassEnd = (e: FacadeEdge, y0: number, top: number) => {
      for (const [a, b] of [[-0.2, 0.7], [e.length - 0.7, e.length + 0.2]]) s.onEdge(white, e, a, b, y0, top + 1.6, 0, 1.4);
      s.onEdge(white, e, -0.2, e.length + 0.2, top + 0.9, top + 1.6, 0, 1.4);
      const n = Math.max(2, Math.round(e.length / 2.2));
      for (let i = 1; i < n; i++) s.onEdge(frame, e, e.length * i / n - 0.05, e.length * i / n + 0.05, y0, top, 0, 0.12);
    };

    /** Set-back glazed lobby level that follows the slope down, with round columns under the overhang. */
    const base = (ring: PlanPoint[], top: number, inset: number) => {
      const inner = offsetRing(ring, -inset), foot = lowest(ring) - 0.9;
      s.prism(dark, inner, foot, top);
      s.prism(steel, offsetRing(ring, -0.02), top - 0.35, top);
      s.collideRing(inner, foot, top);
      for (const e of edgesOf(inner)) {
        const n = Math.max(1, Math.round(e.length / 2.4)), pitch = e.length / n;
        for (let i = 0; i < n; i++) {
          s.onEdge(frame, e, i * pitch - 0.05, i * pitch + 0.05, foot, top, 0, 0.12);
          if (hash(i * 5 + e.index * 41) < 0.3) s.onEdge(concrete, e, i * pitch + 0.06, (i + 1) * pitch - 0.06, foot, top, 0, 0.1);
        }
        s.onEdge(frame, e, 0, e.length, FLOOR + 2.7, FLOOR + 2.82, 0, 0.12);
      }
      for (const e of edgesOf(offsetRing(ring, -0.55))) {
        const n = Math.max(1, Math.round(e.length / 7));
        for (let i = 0; i < n; i++) s.column(concrete, e.a[0] + e.dir[0] * e.length * i / n, e.a[1] + e.dir[1] * e.length * i / n, foot, top, 0.6, true);
      }
    };

    const lo = FLOOR + GROUND, wingTop = lo + WING_FLOORS * STOREY;
    const outer = orientRing(wings), body = orientRing(main), high = orientRing(tower);
    base(outer, lo, 1.9);
    s.prism(glass, body, lo, wingTop - 0.05);
    s.prism(roof, offsetRing(body, -0.1), wingTop - 0.05, wingTop + 0.12);
    skin(outer, lo, WING_FLOORS, true);
    for (const t of terraces) {
      const ring = orientRing(t.ring);
      s.prism(glass, ring, lo, wingTop - STOREY - 0.1);
      s.prism(roof, offsetRing(ring, -0.1), wingTop - STOREY - 0.1, wingTop - STOREY + 0.1);
      pergola(s, steel, ring, wingTop + 0.5, t.beams);
    }

    const towerTop = lo + towerFloors * STOREY;
    base(high, lo, 1.6);
    s.prism(glass, high, lo, towerTop - 0.05);
    s.prism(roof, offsetRing(high, -0.1), towerTop - 0.05, towerTop + 0.1);
    skin(high, lo, towerFloors, false);
    // Screened plant on both roofs, positions read from the orthophoto.
    s.prism(plant, offsetRing(high, -4.5), towerTop, towerTop + 2.6);
    for (const e of edgesOf(body)) if (e.length > 26) for (let u = 7; u < e.length - 6; u += 8) {
      s.onEdge(plant, e, u, u + 4.6, wingTop + 0.1, wingTop + 1.5, -8, 1.6);
    }
    return s.finish();
  };
}

/** White steel beams over a corner terrace. */
function pergola(s: Site, steel: THREE.Material, ring: PlanPoint[], y: number, along: 'x' | 'z') {
  const e = [...edgesOf(ring)].sort((a, b) => b.length - a.length);
  const run = e.find((edge) => (Math.abs(edge.dir[0]) > 0.7) === (along === 'x'))!;
  const depth = Math.max(...ring.map(([x, z]) => -((x - run.a[0]) * run.normal[0] + (z - run.a[1]) * run.normal[1])));
  const n = Math.max(3, Math.round(depth / 2.1));
  for (let i = 0; i <= n; i++) s.onEdge(steel, run, 0, run.length, y, y + 0.45, -(depth - 0.5) * i / n - 0.5, 0.55);
  for (const u of [0.5, run.length / 2, run.length - 0.5]) s.onEdge(steel, run, u - 0.13, u + 0.13, y - 0.35, y, -depth, depth);
}

export const west: Record<string, FacadeBuilder> = {
  osm_rya_1263054988: complex({
    wings: [[404.1, 277], [461.6, 269.2], [465.1, 288.2], [426.5, 292.1], [430.2, 346.5], [441.2, 344.8], [451.4, 362.2], [413.2, 369.3], [408.2, 350.1]],
    main: [[422, 274.6], [455, 270.1], [457.5, 289], [426.5, 292.1], [430.2, 346.5], [441.2, 344.8], [451.4, 362.2], [421.5, 367.8], [419, 349.3], [408.1, 349], [404.6, 285.5], [422.6, 283.2]],
    terraces: [
      { ring: [[404.1, 277], [422, 274.6], [422.6, 283.2], [404.6, 285.5]], beams: 'x' },
      { ring: [[455, 270.1], [461.6, 269.2], [465.1, 288.2], [457.5, 289]], beams: 'z' },
      { ring: [[408.1, 349], [419, 349.3], [421.5, 367.8], [413.2, 369.3]], beams: 'z' },
    ],
    tower: [[441.2, 344.8], [484.4, 323.4], [493.3, 342], [451.4, 362.2]], towerFloors: 21,
    fins: [0xc4256d, 0xd8402e, 0xe8842c], glazed: [[488.8, 332.7], [463.3, 278.7]],
  }),
  osm_vela_1263054989: complex({
    wings: [[415.4, 379.1], [443.7, 375.7], [491.7, 376.9], [494.5, 394], [442.9, 395], [432.7, 397], [440.7, 436.3], [453.7, 439.9], [453.7, 457.4], [425.6, 448.7]],
    main: [[432, 377.1], [443.7, 375.7], [484, 376.7], [485.5, 394.2], [442.9, 395], [432.7, 397], [440.7, 436.3], [453.7, 439.9], [453.7, 457.4], [436.5, 452.1], [433, 430], [422.9, 430], [416.4, 386.4], [433, 385]],
    terraces: [
      { ring: [[415.4, 379.1], [432, 377.1], [433, 385], [416.4, 386.4]], beams: 'x' },
      { ring: [[484, 376.7], [491.7, 376.9], [494.5, 394], [485.5, 394.2]], beams: 'z' },
      { ring: [[422.9, 430], [433, 430], [436.5, 452.1], [425.6, 448.7]], beams: 'z' },
    ],
    tower: [[453.7, 439.9], [498, 432.6], [500.9, 450.6], [453.7, 457.4]], towerFloors: 22,
    fins: [0xd9c423, 0x5fae3b, 0xe8842c], glazed: [[499.4, 441.6], [493.1, 385.4]],
  }),
};
