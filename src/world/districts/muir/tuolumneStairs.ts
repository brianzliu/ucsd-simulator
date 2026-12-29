import type * as THREE from 'three';
import { sampleElevation } from '../../terrain';
import type { MuirPalette, MuirSite, Range } from './kit';

/*
 * The open-air ways up Tuolumne: a concrete tower with a stair, galleries from it to the houses, and two outside
 * flights from the street to the court, which lies one storey higher. The flights, the galleries and the openings of the
 * tower are in photographs of the 2017 renovation; the lidar gives the tower and the court. The course of the
 * stair inside the tower, the lift and the doors on the galleries are estimated.
 */
const FLOORS = [14, 16.9, 19.8, 22.7] as const, STOREY = 2.9, TOP = 28.2;
/** Outer walls of the tower. */
const X: Range = [-534.1, -529], Z: Range = [311.8, 322.5], WALL = 0.3;
const IN_X: Range = [X[0] + WALL, X[1] - WALL], IN_Z: Range = [Z[0] + WALL, Z[1] - WALL];
/** The lift stands north of the lobby, the flights south of it. */
const LIFT_Z = 314.6, FOOT = 319.1, HEAD = 321.2, SPINE = (IN_X[0] + IN_X[1]) / 2;

type Hole = readonly [u0: number, u1: number, y0: number, y1: number];

export function tuolumneStairs(site: MuirSite, p: MuirPalette & { mesh: THREE.Material; smooth: THREE.Material }): void {
  const slab = p.smooth, tread = site.materials.plain(0xaaa69c, 0.85, 0.1), door = site.materials.plain(0x4b5150, 0.6, 0.25);

  const base = site.foot([X[0], -525.4], [Z[0], 324]);

  /** Wall that stops people, with openings through it. `axis` is the way it runs. */
  const wall = (axis: 'x' | 'z', u: Range, y: Range, across: Range, holes: readonly Hole[]) => {
    const part = (u0: number, u1: number, y0: number, y1: number) => {
      if (u1 - u0 < 0.02 || y1 - y0 < 0.02) return;
      if (axis === 'x') site.mass(p.board, [u0, u1], [y0, y1], across); else site.mass(p.board, across, [y0, y1], [u0, u1]);
    };
    const cuts = [...new Set([u[0], u[1], ...holes.flatMap(([a, b]) => [a, b])])].sort((a, b) => a - b);
    for (let i = 0; i + 1 < cuts.length; i++) {
      let y0 = y[0];
      for (const [, , low, high] of holes.filter(([a, b]) => a <= cuts[i] && b >= cuts[i + 1]).sort((a, b) => a[2] - b[2])) { part(cuts[i], cuts[i + 1], y0, low); y0 = high; }
      part(cuts[i], cuts[i + 1], y0, y[1]);
    }
  };
  /** Guard of dark steel pickets, as on the balconies. */
  const guard = (axis: 'x' | 'z', u: Range, at: number, deck: number) => {
    const lay = (from: Range, y: Range, half: number) => { const off: Range = [at - half, at + half]; if (axis === 'x') site.box(p.mesh, from, y, off); else site.box(p.mesh, off, y, from); };
    for (const h of [0.1, 1.05]) lay(u, [deck + h, deck + h + 0.05], 0.025);
    const count = Math.max(1, Math.round((u[1] - u[0]) / 0.14));
    for (let i = 0; i <= count; i++) { const c = u[0] + (u[1] - u[0]) * i / count; lay([c - 0.01, c + 0.01], [deck + 0.1, deck + 1.05], 0.01); }
    if (axis === 'x') site.block(u, [deck, deck + 1.1], [at - 0.04, at + 0.04]); else site.block([at - 0.04, at + 0.04], [deck, deck + 1.1], u);
  };
  const deck = (x: Range, y: number, z: Range) => { site.box(slab, x, [y - 0.2, y], z); site.block(x, [y - 0.2, y], z, true); };
  /** Paving on solid ground. */
  const plinth = (x: Range, y: number, z: Range) => { site.box(slab, x, [base, y], z); site.block(x, [base, y], z, true); };
  /** Metal treads with open risers, or solid down to `solid`. */
  const flight = (x: Range, from: readonly [z: number, y: number], to: readonly [z: number, y: number], solid?: number) => {
    const count = Math.round((to[1] - from[1]) / 0.182), run = (to[0] - from[0]) / count, rise = (to[1] - from[1]) / count;
    for (let i = 0; i < count; i++) {
      const y = from[1] + rise * (i + 1), a = from[0] + run * i, z: Range = [Math.min(a, a + run), Math.max(a, a + run)];
      site.box(tread, x, [solid ?? y - 0.05, y], [z[0] - 0.01, z[1] + 0.01]);
      site.block(x, [solid ?? y - 0.12, y], z, true);
    }
  };

  // --- Tower. Square openings light the lobby and every half landing. ------------------------------------------------
  const sky = TOP - 0.2, passage: Range = [-531.3, -529.45];
  const lobbies = FLOORS.slice(1), halves = FLOORS.slice(0, 3).map((y) => y + STOREY / 2);
  wall('x', X, [base, TOP], [Z[0], Z[0] + WALL], [[...passage, FLOORS[0], FLOORS[0] + 2.4], ...lobbies.map((y): Hole => [...passage, y + 1.05, y + 2.4])]);
  wall('x', X, [base, TOP], [Z[1] - WALL, Z[1]], [...halves, FLOORS[3] + STOREY / 2].map((y): Hole => [SPINE - 1.3, SPINE + 1.3, y + 1.05, y + 2.35]));
  wall('z', [Z[0] + WALL, Z[1] - WALL], [base, TOP], [X[0], X[0] + WALL], []);
  wall('z', [Z[0] + WALL, Z[1] - WALL], [base, TOP], [X[1] - WALL, X[1]], FLOORS.map((y): Hole => [317.75, 319.05, y, y + 2.3]));
  site.mass(slab, [X[0] - 0.04, X[1] + 0.04], [sky, TOP], [Z[0] - 0.04, Z[1] + 0.04]);
  site.box(site.materials.masonry(0xefebe2), IN_X, [TOP, TOP + 0.04], IN_Z);
  for (const y of FLOORS) for (const [axis, at] of [['s', Z[1]], ['n', Z[0]]] as const) site.face(axis, at).box(p.joint, X, [y - 0.03, y + 0.03], [0, 0.012]);

  const west: Range = [IN_X[0], SPINE - 0.06], east: Range = [SPINE + 0.06, IN_X[1]], lift: Range = [IN_X[0], -531.6];
  site.mass(p.board, lift, [base, sky], [IN_Z[0], LIFT_Z]);
  FLOORS.forEach((y, i) => {
    if (i) { deck(IN_X, y, [LIFT_Z, FOOT]); deck([lift[1], IN_X[1]], y, [IN_Z[0], LIFT_Z]); }
    else { plinth(IN_X, y, [LIFT_Z, FOOT]); plinth([lift[1], IN_X[1]], y, [Z[0], LIFT_Z]); }
    const lamp = site.face('s', LIFT_Z);
    lamp.box(door, [lift[0] + 0.5, lift[1] - 0.45], [y, y + 2.15], [0, 0.03]); lamp.box(p.dark, [(lift[0] + lift[1]) / 2, (lift[0] + lift[1]) / 2 + 0.02], [y, y + 2.15], [0.03, 0.035]);
    // Door to the house that leans on the tower.
    site.face('e', IN_X[0]).box(p.dark, [315.35, 316.45], [y, y + 2.2], [0, 0.03]); site.face('e', IN_X[0]).box(door, [315.42, 316.38], [y, y + 2.12], [0.03, 0.06]);
    site.box(site.materials.glass(0xefe6d2, 0xffd08a), [SPINE - 0.3, SPINE + 0.3], [y + STOREY - 0.28, y + STOREY - 0.22], [316.6, 317.2]);
    const next = FLOORS[i + 1];
    if (!next) { guard('x', west, FOOT + 0.05, y); return; }
    const half = y + STOREY / 2;
    flight(west, [FOOT, y], [HEAD, half], i ? undefined : base); flight(east, [HEAD, half], [FOOT, next], i ? undefined : base);
    deck(IN_X, half, [HEAD, IN_Z[1]]);
  });
  // Spine between the flights, which carries them.
  site.mass(p.board, [SPINE - 0.06, SPINE + 0.06], [base, FLOORS[3] + 1.05], [FOOT, HEAD]);

  /** Steel door in a concrete reveal on a wall that faces a gallery. */
  const entry = (side: 'e' | 'w', at: number, z: number, y: number) => { const face = site.face(side, at); face.box(p.dark, [z - 0.55, z + 0.55], [y, y + 2.2], [0, 0.04]); face.box(door, [z - 0.48, z + 0.48], [y, y + 2.12], [0.04, 0.07]); face.box(p.frame, [z + 0.3, z + 0.36], [y + 0.9, y + 1.15], [0.07, 0.12]); };

  // --- Galleries from the tower to the next house, over the flight up from the car park. ------------------------------
  const recess: Range = [X[1], -525.4], back = 317.6, front = 319.4, stairX: Range = [-528, -526.4];
  for (const y of lobbies) {
    deck(recess, y, [back, front]); site.box(p.board, recess, [y - 0.42, y - 0.2], [front - 0.25, front]);
    guard('x', recess, front - 0.05, y); entry('w', recess[1], 318.5, y);
  }
  entry('w', recess[1], 318.5, FLOORS[0]);
  guard('x', recess, back + 0.05, lobbies[1]); guard('x', recess, back + 0.05, lobbies[2]);
  const edge = 322, low = 327.4, y0 = sampleElevation(-527.2, low + 0.3) + 0.02;
  plinth(recess, FLOORS[0], [back, edge]);
  street(stairX, edge, low, y0, FLOORS[0], base);
  for (const x of [[recess[0], stairX[0] - 0.2], [stairX[1] + 0.2, recess[1]]] as const) site.mass(p.board, x, [FLOORS[0], FLOORS[0] + 1], [edge - 0.2, edge]);

  // --- Between the two houses on the street: a gallery on every floor and the long flight down to the walk. -----------
  const slot: Range = [-510.1, -500.8], mouth: Range = [-508.1, -502.8], inner = 317.2, outer = 318.9, run: Range = [-506.3, -504.7];
  const foot = sampleElevation(-505.5, 324.4) + 0.02;
  plinth(slot, FLOORS[0], [inner, outer]);
  street(run, outer, 324.1, foot, FLOORS[0], base);
  for (const x of [[mouth[0], run[0] - 0.2], [run[1] + 0.2, mouth[1]]] as const) site.mass(p.board, x, [FLOORS[0], FLOORS[0] + 0.95], [outer - 0.2, outer]);
  for (const y of FLOORS) {
    if (y > FLOORS[0]) { deck(slot, y, [inner, outer]); site.box(p.board, mouth, [y - 0.42, y - 0.2], [outer - 0.25, outer]); guard('x', mouth, outer - 0.05, y); }
    entry('e', slot[0], 318.2, y); entry('w', slot[1], 318, y);
  }

  /** Concrete flight running south between low walls, with a steel handrail on each. */
  function street(x: Range, z0: number, z1: number, bottom: number, top: number, sunk: number) {
    site.steps(slab, 'z', x, [z1, bottom], [z0, top], bottom - sunk);
    const slope = (top - bottom) / (z1 - z0);
    for (const at of [x[0] - 0.1, x[1] + 0.1]) {
      site.profile(p.board, 'e', at + 0.1, [[z0, sunk], [z1, sunk], [z1, bottom + 0.3], [z0, top + 0.3]], -0.2, 0);
      const parts = 6;
      for (let i = 0; i < parts; i++) { const a = z0 + (z1 - z0) * i / parts, b = a + (z1 - z0) / parts; site.block([at - 0.1, at + 0.1], [sunk, top - slope * (a - z0) + 1], [a, b]); }
      for (let i = 0; i <= 4; i++) { const z = z0 + 0.15 + (z1 - z0 - 0.3) * i / 4, y = top - slope * (z - z0) + 0.3; site.box(p.mesh, [at - 0.025, at + 0.025], [y, y + 0.68], [z - 0.025, z + 0.025]); }
      site.profile(p.mesh, 'e', at, [[z0, top + 0.95], [z1, bottom + 0.95], [z1, bottom + 1], [z0, top + 1]], -0.03, 0.03);
    }
  }
}
