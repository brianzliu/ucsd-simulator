import type * as THREE from 'three';
import { OCEAN_Y } from '../../../terrain';
import type { Site, Vec3 } from '../../sio/kit';
import { asl, type Massing, type Rect, type Side } from './massing';

export interface Switchback {
  at: Rect;
  /** End of the rectangle where every floor landing is. */
  arrive: Side;
  /** Long side that touches the gallery or the building. */
  inner: Side;
  /** Height of the ground, then of each floor. */
  levels: readonly number[];
  /** Length of the floor landing and of the half landing. */
  landing: number;
  half: number;
  tread: THREE.Material;
  slab: THREE.Material;
  steel: THREE.Material;
  /** Sides of the flights and the end posts. */
  stringer?: THREE.Material;
  /** Concrete parapet around the half landings in place of a rail. */
  guard?: THREE.Material;
  /** Height of the rails. */
  rail?: number;
}

/** Sloped collider shallow enough to walk under on the flight below. */
function thinRamp(site: Site, foot: Vec3, top: Vec3, width: number) {
  const dx = top[0] - foot[0], dz = top[2] - foot[2], run = Math.hypot(dx, dz), rise = top[1] - foot[1], parts = Math.max(1, Math.ceil(rise / 0.35)), halfH = rise / parts / 2 + 0.08;
  for (let i = 0; i < parts; i++) {
    const t = (i + 0.5) / parts;
    site.colliders.push({
      id: `${site.id}_flight_${site.colliders.length}`, cx: foot[0] + dx * t, cy: foot[1] + rise * t - halfH + OCEAN_Y, cz: foot[2] + dz * t,
      halfW: width / 2, halfH, halfD: run / parts / 2 + 0.05, rotY: Math.atan2(dx, dz), walkableTop: true, rampSlopeZ: rise / run, tag: 'sio_stair',
    });
  }
}

/** Two flights a storey with a half landing between, open underneath, all of it walkable. */
export function switchback(plan: Massing, stair: Switchback) {
  const { at, arrive, inner, levels, landing, half, tread, slab, steel, guard, stringer = steel } = stair, { site } = plan;
  const [u0, u1, v0, v1] = at, alongU = arrive.endsWith('u');
  const length = alongU ? u1 - u0 : v1 - v0, width = alongU ? v1 - v0 : u1 - u0, lane = width / 2;
  /** `s` metres from the arrival end, `t` metres from the inner side. */
  const grid = (s: number, t: number): [number, number] => {
    const along = arrive.startsWith('+') ? (alongU ? u1 : v1) - s : (alongU ? u0 : v0) + s;
    const across = inner.startsWith('+') ? (alongU ? v1 : u1) - t : (alongU ? v0 : u0) + t;
    return alongU ? [along, across] : [across, along];
  };
  const point = (s: number, t: number, y: number): Vec3 => { const [x, z] = plan.at(...grid(s, t)); return [x, asl(y), z]; };
  const rect = (s0: number, s1: number, t0: number, t1: number): Rect => {
    const a = grid(s0, t0), b = grid(s1, t1);
    return [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])];
  };
  const rail = (from: Vec3, to: Vec3) => site.rail([from, to], steel, { height: stair.rail ?? 1.05, rails: 1, size: 0.045, spacing: 2.2 });

  const flight = (s0: number, y0: number, s1: number, y1: number, t0: number) => {
    const steps = Math.max(2, Math.round((y1 - y0) / 0.17)), t1 = t0 + lane - 0.04;
    for (let i = 0; i < steps; i++) {
      const a = s0 + (s1 - s0) * i / steps, b = s0 + (s1 - s0) * (i + 1) / steps, y = y0 + (y1 - y0) * (i + 1) / steps;
      plan.box(tread, rect(a, b + (s1 > s0 ? 0.02 : -0.02), t0 + 0.05, t1 - 0.05), [y - (y1 - y0) / steps, y]);
    }
    for (const t of [t0 + 0.03, t1 - 0.03]) site.beam(stringer, point(s0, t, y0 - 0.02), point(s1, t, y1 - 0.02), 0.06, 0.3);
    thinRamp(site, point(s0, (t0 + t1) / 2, y0), point(s1, (t0 + t1) / 2, y1), lane - 0.02);
  };

  for (let i = 0; i + 1 < levels.length; i++) {
    const y0 = levels[i], y1 = levels[i + 1], middle = (y0 + y1) / 2, turn = length - half;
    flight(landing, y0, turn, middle, lane + 0.04);
    flight(turn, middle, landing, y1, 0);
    plan.box(slab, rect(turn, length, 0, width), [middle - 0.2, middle], true, true);
    plan.box(slab, rect(0, landing, 0, width), [y1 - 0.2, y1], true, true);
    rail(point(landing, width - 0.05, y0), point(turn, width - 0.05, middle));
    rail(point(turn, lane, middle), point(landing, lane, y1));
    rail(point(landing, 0.05, y1), point(turn, 0.05, middle));
    if (guard) {
      plan.box(guard, rect(turn, length, width - 0.12, width), [middle - 0.4, middle + 1], true);
      plan.box(guard, rect(length - 0.12, length, 0, width), [middle - 0.4, middle + 1], true);
      plan.box(guard, rect(turn, length, 0, 0.12), [middle - 0.4, middle + 1], true);
      plan.box(guard, rect(0, landing, width - 0.12, width), [y1 - 0.4, y1 + 1], true);
      plan.box(guard, rect(0, 0.12, 0, width), [y1 - 0.4, y1 + 1], true);
    } else {
      rail(point(turn, width - 0.05, middle), point(length - 0.05, width - 0.05, middle));
      rail(point(length - 0.05, width - 0.05, middle), point(length - 0.05, 0.05, middle));
      rail(point(0.05, width - 0.05, y1), point(landing, width - 0.05, y1));
      rail(point(0.05, 0.05, y1), point(0.05, width - 0.05, y1));
    }
    if (i + 2 === levels.length) rail(point(landing, lane, y1), point(landing, width - 0.05, y1));
  }
  // Posts at the free corners carry the landings.
  const top = levels[levels.length - 1];
  for (const s of [0.08, length - 0.08]) {
    const [x, z] = plan.at(...grid(s, width - 0.08));
    site.box(stringer, x, z, asl(levels[0] - 0.5), asl(s > 1 ? top - (top - levels[levels.length - 2]) / 2 : top), 0.14, 0.14, plan.yaw);
  }
}
