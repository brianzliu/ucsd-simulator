/** The long lobbies behind the arcades of both wings, which share one cross-section, and what stands in them. */
import * as THREE from 'three';
import type { Room } from '../room';
import type { Frame, Hole } from './frame';
import type { Kit } from './parts';

/** Inner faces of the outer wall and of the wall to the lecture halls, and the ceiling. */
export const OUT = 1.5, IN = 5.5, HIGH = 3.75;

/**
 * `length` and the number of `bays` are those of the facade: windows and doors take turns, and `first` is the first bay with a door.
 * `ways` are openings in the inner wall.
 */
export function lobby(room: Room, kit: Kit, frame: Frame, length: number, bays: number, first: 0 | 1, ways: readonly Hole[], seen: THREE.Material): void {
  const bay = length / bays, u0 = 0.3, u1 = length - 0.3, holes: Hole[] = [];
  frame.floor(kit.floor, u0, u1, 1.28, IN);
  for (let i = 0; i < bays; i++) {
    const mid = (i + 0.5) * bay;
    if (i % 2 === first) {
      holes.push({ a: mid - 1.1, b: mid + 1.1, y0: 0, y1: 2.35 });
      for (const k of [-1, 1]) {
        const u = mid + k * 0.55;
        frame.board(seen, u, 1.22, 1.3, 0, 0.96, 2.13);
        for (const e of [-1, 1]) frame.box(kit.maroon, u + e * 0.51 - 0.04, u + e * 0.51 + 0.04, 0, 2.35, 1.27, 1.34);
        frame.box(kit.maroon, u - 0.5, u + 0.5, 0, 0.16, 1.27, 1.34); frame.box(kit.maroon, u - 0.5, u + 0.5, 2.27, 2.35, 1.27, 1.34);
        frame.box(kit.steel, u - 0.4, u + 0.4, 0.98, 1.04, 1.38, 1.42);
      }
      frame.box(kit.dark, mid - 1.05, mid + 1.05, 0, 0.012, 1.6, 2.9);
      frame.board(kit.exit, mid, 2.62, OUT + 0.02, 0, 0.42, 0.16);
      frame.box(kit.clear, mid - 1.1, mid + 1.1, 0, 0.002, 1.28, 1.3); const [x, z] = frame.at(mid, 1.3); room.solidAt(x, 0, z, frame.yaw, 2.2, 2.4, 0.1);
    } else {
      holes.push({ a: mid - 1.4, b: mid + 1.4, y0: 0.9, y1: 3.35 });
      frame.board(seen, mid, 2.125, 1.27, 0, 2.8, 2.45);
      for (const k of [-1, 0, 1]) frame.box(kit.sage, mid + k * 1.37 - 0.035, mid + k * 1.37 + 0.035, 0.9, 3.35, 1.25, 1.33);
      for (const y of [0.9, 1.7, 2.51, 3.28]) frame.box(kit.sage, mid - 1.4, mid + 1.4, y, y + 0.07, 1.25, 1.33);
      frame.box(kit.oak, mid - 1.46, mid + 1.46, 0.86, 0.9, 1.3, OUT + 0.06);
    }
    // A portal of two posts and a beam marks every bay, as the braces do outside.
    if (i) {
      const u = i * bay;
      frame.box(kit.block, u - 0.24, u + 0.24, 0, HIGH, OUT, OUT + 0.16, true); frame.box(kit.block, u - 0.24, u + 0.24, 2.9, HIGH, OUT, IN);
      for (const v of [OUT + 0.17, IN - 0.02]) frame.box(kit.lamp, u - 0.05, u + 0.05, 1.9, 2.35, v, v + 0.05);
    }
    // Lay-in ceiling with a long light in the middle of each bay.
    frame.box(kit.steel, mid - 1.5, mid + 1.5, 3.62, 3.68, 3.32, 3.68); frame.box(kit.lamp, mid - 1.46, mid + 1.46, 3.6, 3.62, 3.36, 3.64);
    for (const k of [-1, 1]) frame.room.bar(kit.steel, [...lift(frame, mid + k * 1.2, 3.5, 3.68)], [...lift(frame, mid + k * 1.2, 3.5, HIGH)], 0.02, false, false);
  }
  frame.sheet(kit.grid, u0, u1, OUT, IN, HIGH, true);
  frame.wall(kit.sand, u0, u1, 0, HIGH, 1.3, OUT, holes);
  frame.wall(kit.sand, u0, u1, 0, HIGH, IN, IN + 0.2, ways);
  frame.cross(kit.sand, u0 - 0.1, 0, HIGH, 1.28, IN + 0.2); frame.cross(kit.sand, u1 + 0.1, 0, HIGH, 1.28, IN + 0.2);
  // Block wainscot with a rail, broken by the openings.
  let at = u0;
  for (const h of [...[...ways].sort((p, q) => p.a - q.a), { a: u1, b: u1 }]) {
    frame.box(kit.block, at, h.a, 0.12, 1.15, IN - 0.04, IN); frame.box(kit.maroon, at, h.a, 1.15, 1.2, IN - 0.06, IN); frame.box(kit.skirting, at, h.a, 0, 0.12, IN - 0.05, IN);
    at = h.b;
  }
}
const lift = (frame: Frame, u: number, v: number, y: number): [number, number, number] => { const [x, z] = frame.at(u, v); return [x, y, z]; };

/** Boxed fountain with a bottle filler. */
export function fountain(kit: Kit, frame: Frame, u: number, v: number, yaw: number): void {
  const [x, z] = frame.at(u, v);
  kit.f.make('fountain', (k) => k.box(0.46, 0.3, 0.42, 0, 0.8, 0.2, 0xb9bfc2).box(0.38, 0.02, 0.32, 0, 0.955, 0.22, 0x5a6067).box(0.46, 0.75, 0.1, 0, 1.33, 0.05, 0xb9bfc2).box(0.3, 0.4, 0.02, 0, 1.3, 0.101, 0x3a4046).box(0.1, 0.04, 0.03, 0.1, 1.6, 0.105, 0x57c8e6).box(1.4, 1.95, 0.01, 0, 0.98, 0.002, 0x6d8f82), x, 0, z, frame.yaw + yaw);
  kit.room.solidAt(x, 0.5, z, frame.yaw + yaw, 0.5, 1.2, 0.8);
}
