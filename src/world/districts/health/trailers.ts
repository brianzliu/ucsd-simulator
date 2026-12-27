import type { FacadeBuilder } from '../facadeKit';
import { box, Build, type Ring } from './kit';

interface Part { ring: Ring; top: number; roof: 'rib' | 'roofWhite'; /** Open deck under a lean-to roof. */ open?: boolean }
interface Trailer { parts: readonly Part[]; wall: 'trailer' | 'trailerGrey';
  /** Door on the wall nearest this point, with a ramp along the wall: `run` metres long, towards +u or -u. */
  doors: ReadonlyArray<{ at: readonly [number, number]; run: number }>;
  /** Walls with wall-hung air conditioners, by a point near each. */
  units: ReadonlyArray<readonly [number, number]>;
}

/** Modular buildings south of Skaggs. Plans, roofs, ramps and units come from the aerial and the LiDAR; siding, windows and doors are typical ones. */
const TRAILERS: Record<string, Trailer> = {
  osm_guava_964484490: {
    parts: [{ ring: box(292, 310.4, 751.3, 785), top: -1.4, roof: 'rib' }, { ring: box(292.3, 310.6, 786, 797), top: -2.1, roof: 'rib' }, { ring: box(311.4, 315.9, 752.4, 771), top: -2.1, roof: 'rib', open: true }],
    wall: 'trailerGrey', doors: [{ at: [292, 768], run: 7 }, { at: [292.3, 791], run: -5 }], units: [[310.4, 768], [310.6, 791]],
  },
  osm_holly_964484491: {
    parts: [{ ring: box(273.4, 288.1, 802, 821), top: -1.9, roof: 'roofWhite' }, { ring: box(288.1, 303.5, 799.5, 804.5), top: -1.8, roof: 'roofWhite' }, { ring: box(291.7, 299.5, 804.5, 811.6), top: -2, roof: 'roofWhite' }, { ring: box(290, 299.6, 812.4, 819.2), top: -2.6, roof: 'rib', open: true }],
    wall: 'trailer', doors: [{ at: [273.4, 811], run: 8 }], units: [[280, 821], [288.1, 813]],
  },
  osm_jacaranda_964484492: {
    parts: [{ ring: [[266.1, 826.6], [280.4, 826.6], [280.4, 837.9], [277.2, 837.9], [277.2, 848.6], [266.1, 848.6]], top: -2.6, roof: 'roofWhite' }],
    wall: 'trailer', doors: [{ at: [266.1, 838], run: 6 }], units: [[272, 848.6], [280.4, 832]],
  },
  osm_laurel_964484494: { parts: [{ ring: box(239.9, 259, 847.1, 865.8), top: -2.7, roof: 'rib' }], wall: 'trailerGrey', doors: [{ at: [239.9, 856], run: 6 }], units: [[250, 865.8]] },
  osm_magnolia_964484493: { parts: [{ ring: box(265.1, 278.2, 854.7, 865.4), top: -2.7, roof: 'rib' }], wall: 'trailerGrey', doors: [{ at: [271, 854.7], run: 5 }], units: [[278.2, 860]] },
  osm_kalmia_964484495: { parts: [{ ring: box(239.2, 256.2, 834.7, 840.6), top: -2, roof: 'rib' }], wall: 'trailerGrey', doors: [{ at: [248, 840.6], run: 5 }], units: [[256.2, 837.6]] },
};

const trailer: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p, { parts, wall, doors, units } = TRAILERS[context.spec.id];
  const siding = p[wall];
  for (const { ring, top, roof, open } of parts) {
    if (open) {
      b.sheet(p.rib, ring, 0.12, () => top);
      for (const e of b.edges(ring)) for (const u of [0.15, e.length / 2]) { const [x, z] = b.at(e, u, -0.15); b.mass(p.rail, x, z, b.ground(x, z) - 0.3, top - 0.1, 0.12, 0.12); }
      continue;
    }
    // Low-pitched roof draining both ways, over a thin fascia.
    const xs = ring.map(([x]) => x), zs = ring.map(([, z]) => z), foot = b.body(siding, ring, top - 0.3, { roof: p[roof] });
    const [x0, x1, z0, z1] = [Math.min(...xs) - 0.3, Math.max(...xs) + 0.3, Math.min(...zs) - 0.3, Math.max(...zs) + 0.3];
    if (ring.length === 4) {
      const mid = (x0 + x1) / 2, rise = (x: number) => top - 0.12 + 0.3 * (1 - Math.abs(x - mid) / (x1 - mid));
      for (const [a, c] of [[x0, mid], [mid, x1]] as const) b.sheet(p[roof], box(a, c, z0, z1), 0.14, rise);
      if (roof === 'rib') for (let z = z0 + 0.6; z < z1; z += 1.2) for (const [a, c] of [[x0, mid], [mid, x1]] as const) b.bar(p.rib, [a, rise(a) + 0.02, z], [c, rise(c) + 0.02, z], 0.07, 0.06);
    }
    for (const e of b.edges(ring)) {
      b.clad(p.aluminium, e, top - 0.42, top - 0.14, 0, e.length, 0.24);
      const g = Math.max(...[0.1, 0.5, 0.9].map((t) => b.ground(...b.at(e, e.length * t, 0.6))));
      b.clad(p.concreteDark, e, foot, Math.min(top - 2.7, g + 0.35), 0, e.length, 0.04);
      const n = Math.max(1, Math.round(e.length / 3.66)), step = e.length / n;
      for (let i = 0; i < n; i++) {
        if (i) b.on(p.aluminium, e, i * step - 0.05, i * step + 0.05, foot, top - 0.4, 0, 0.04);
        const u = (i + 0.5) * step, [x, z] = b.at(e, u);
        const busy = [...doors.map(({ at }) => at), ...units].some(([dx, dz]) => Math.hypot(dx - x, dz - z) < 1.7);
        const inside = parts.some((other) => other.ring !== ring && !other.open && near(other.ring, b.at(e, u, 0.4)));
        if (busy || inside || i % 4 === 3) continue;
        b.on(p.white, e, u - 0.72, u + 0.72, top - 1.9, top - 0.72, 0, 0.05);
        b.on(p.glassDark, e, u - 0.64, u + 0.64, top - 1.82, top - 0.8, 0.03, 0.05);
        b.on(p.white, e, u - 0.025, u + 0.025, top - 1.82, top - 0.8, 0.05, 0.05);
      }
      for (const point of units) if (b.edges(ring).every((o) => gap(e, point) <= gap(o, point)) && gap(e, point) < 1) for (let i = 0; i < n; i += n > 5 ? 2 : 1) {
        const u = i * step + 0.75;
        b.on(p.unit, e, u - 0.45, u + 0.45, top - 2.5, top - 0.55, 0, 0.45);
        b.courses(p.rail, e, top - 2.35, top - 1.5, 0.12, 0.05, 0.03, 0.45, u - 0.38, u + 0.38);
      }
    }
  }
  for (const { at, run } of doors) {
    const edges = parts.filter(({ open }) => !open).flatMap(({ ring }) => b.edges(ring)), e = edges.reduce((best, o) => gap(o, at) < gap(best, at) ? o : best);
    const u = (at[0] - e.a[0]) * e.dir[0] + (at[1] - e.a[1]) * e.dir[1], s = Math.sign(run);
    const [fx, fz] = b.at(e, u + run + s * 1.6, 0.9), low = b.ground(fx, fz), floor = Math.max(low + 0.15, b.ground(...b.at(e, u, 0.9)) + 0.45);
    b.on(p.steel, e, u - 0.6, u + 0.6, floor, floor + 2.2, 0, 0.08);
    b.on(p.slate, e, u - 0.5, u + 0.5, floor, floor + 2.1, 0.05, 0.06);
    b.on(p.rib, e, u - 1.1, u + 1.1, floor + 2.35, floor + 2.42, 0, 1.3);
    const [lx, lz] = b.at(e, u, 0.85);
    b.mass(p.concretePale, lx, lz, floor - 0.12, floor, 2, 1.5, e.yaw, true);
    b.mass(p.charcoal, lx, lz, b.ground(lx, lz) - 0.3, floor - 0.12, 1.9, 1.4, e.yaw);
    const [top, end] = [b.at(e, u + s, 0.85), b.at(e, u + s * 1 + run, 0.85)], n = Math.max(2, Math.ceil((floor - low) / 0.06)), length = Math.abs(run);
    b.bar(p.concretePale, [top[0], floor - 0.06, top[1]], [end[0], low, end[1]], 1.5, 0.12);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, y = floor + (low + 0.06 - floor) * t; b.collide(top[0] + (end[0] - top[0]) * t, top[1] + (end[1] - top[1]) * t, y - 0.3, y, length / n + 0.02, 1.5, e.yaw, true); }
    const [r0, r1, c0, c1] = [b.at(e, u + s, 1.56), b.at(e, u + s + run, 1.56), b.at(e, u - s, 1.56), b.at(e, u - s, 0.15)];
    b.guard(p.rail, [r0[0], floor, r0[1]], [r1[0], low + 0.06, r1[1]], { step: 1.2, height: 0.95 });
    b.guard(p.rail, [c0[0], floor, c0[1]], [r0[0], floor, r0[1]], { step: 1, height: 0.95 });
    b.guard(p.rail, [c0[0], floor, c0[1]], [c1[0], floor, c1[1]], { step: 1, height: 0.95 });
  }
  return b.done();
};

/** Distance from a point to a wall run. */
function gap(e: ReturnType<Build['edges']>[number], [x, z]: readonly [number, number]) {
  const u = Math.min(e.length, Math.max(0, (x - e.a[0]) * e.dir[0] + (z - e.a[1]) * e.dir[1]));
  return Math.hypot(x - e.a[0] - e.dir[0] * u, z - e.a[1] - e.dir[1] * u);
}

/** Whether a rectangle holds a point. */
const near = (ring: Ring, [x, z]: readonly [number, number]) => x > ring[0][0] && x < ring[2][0] && z > ring[0][1] && z < ring[2][1];

export const trailers = Object.fromEntries(Object.keys(TRAILERS).map((id) => [id, trailer]));
