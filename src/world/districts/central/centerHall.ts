import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { bays } from '../revelle/site';
import { arc, CentralSite, type Rect, type Vec3 } from './kit';

/*
 * Center Hall: two three-storey lecture wings with the same cross-section, joined by a drum lifted on
 * round columns over an open breezeway, and hollow block towers at the outer corners. Levels are fitted
 * to the 17.1 m survey height and the photographs; plan lines come from the campus survey outline.
 */
const FLOOR = 3.25, SECOND = 8.3, THIRD = 12, EAVE = 15.2, RIDGE = 18.1, DECK = 15.3, TOWER = 17.2;
/** Wing depth from the outer wall to the courtyard gallery. */
const DEPTH = 25.4;

/**
 * One wing in its own frame: outer wall on z = 0, courtyard on z = DEPTH, running x 0..length. The
 * courtyard half covers only x q0..q1, which leaves the breezeway open where the wings meet.
 */
function wing(s: CentralSite, length: number, outer: 'block' | 'balcony', q0: number, q1: number) {
  const c = s.c, foot = s.foot([0, length, 0, DEPTH]), half = 12.8;
  const inner = DEPTH - 3.2, upper = DEPTH - 5.4;
  s.box(c.stucco, [0, length, 1.3, half], foot, SECOND);
  s.box(c.stucco, [0, length, 0, half], SECOND, THIRD);
  s.box(c.stucco, [0, length, 0.4, half], THIRD, DECK);
  s.box(c.stucco, [q0, q1, half, inner], foot, THIRD);
  s.box(c.stucco, [q0, q1, half, upper], THIRD, DECK);
  s.box(c.roof, [0.2, length - 0.2, 7, 12.6], DECK, DECK + 0.06);

  // Outer elevation: open ground arcade, punched second floor, ribbon under the eave.
  const front = s.face('n', 0, 0, length), run = bays(length, 5.3);
  const base = outer === 'block' ? c.block : c.stucco;
  s.on(c.block, front, 0, length, foot, FLOOR + 0.02, -1.3, 1.3);
  s.on(base, front, 0, length, 7.1, outer === 'block' ? 9 : SECOND + 0.05, -1.3, 1.36);
  const back = s.face('n', 1.3, 0, length);
  run.forEach(([u0, u1], i) => {
    const mid = (u0 + u1) / 2;
    s.on(base, front, u0 - (i ? 0.95 : 0), u0 + 0.95, FLOOR, 7.1, -1.3, 1.36);
    s.on(c.blockBase, front, u0 - (i ? 0.97 : 0), u0 + 0.97, FLOOR - 0.1, FLOOR + 0.95, -1.3, 1.39);
    if (i % 2 === 1) s.door(back, mid, FLOOR, c.maroon, 2.2);
    else s.glazing(back, mid - 1.4, mid + 1.4, FLOOR + 0.9, 6.6, { frame: c.greenFrame, rows: 3 });
    for (const k of [-1, 1]) {
      const u = mid + k * 0.95;
      s.glazing(front, u - 0.62, u + 0.62, SECOND + 0.55, SECOND + 2.35, { frame: c.greenFrame, glass: c.darkGlass, rows: 1 });
      s.glazing(front, u - 0.62, u + 0.62, SECOND + 2.6, SECOND + 3.3, { frame: c.greenFrame, glass: c.darkGlass, rows: 1 });
    }
  });
  const last = length - 0.95;
  s.on(base, front, last, length, FLOOR, 7.1, -1.3, 1.36);
  const ribbon = s.face('n', 0.4, 0, length);
  s.on(c.stucco, front, 0, length, THIRD - 0.2, THIRD + 0.95, -0.4, 0.46);
  s.glazing(ribbon, 0.6, length - 0.6, THIRD + 0.95, EAVE - 0.35, { frame: c.greenFrame, bay: 1.33, rows: 2 });
  if (outer === 'balcony') {
    s.box(c.block, [1, length - 0.6, -1.25, 0], SECOND - 0.3, SECOND);
    s.rail(c.maroon, [[1, SECOND, 0], [1, SECOND, -1.2], [length - 0.6, SECOND, -1.2], [length - 0.6, SECOND, 0]], 1.05, 5);
  } else {
    for (const x of [length * 0.29, length * 0.71]) {
      s.box(c.block, [x - 1.2, x + 1.2, -1.1, 0], SECOND - 0.25, SECOND);
      s.rail(c.maroon, [[x - 1.2, SECOND, 0], [x - 1.2, SECOND, -1.05], [x + 1.2, SECOND, -1.05], [x + 1.2, SECOND, 0]], 1.05, 5);
    }
  }
  /** Twin splayed struts from the wall to the eave, with the rainwater pipe below. */
  const brace = (x: number, wall: number, out: number, yWall: number, yEave: number, pipeFoot: number) => {
    for (const k of [-0.42, 0.42]) {
      s.beam(c.maroon, [x + k * 0.35, yWall, wall], [x + k, yEave, wall + out], 0.16, 0.3);
      s.beam(c.maroon, [x + k * 0.35, yWall + 1, wall], [x + k, yEave, wall + out * 0.55], 0.12, 0.2);
    }
    s.box(c.maroon, [x - 0.25, x + 0.25, wall - 0.12, wall + 0.12], yWall - 0.35, yWall + 1.5);
    s.box(c.maroon, [x - 0.07, x + 0.07, wall - 0.1 + Math.sign(out) * 0.1, wall + 0.1 + Math.sign(out) * 0.1], pipeFoot, yWall);
  };
  for (const [u0] of [...run, [length, 0]]) brace(Math.min(length - 0.7, Math.max(0.7, u0)), 0, -2, THIRD - 0.3, EAVE - 0.15, 7.2);

  // Two opposed metal roofs over a plant trough.
  const slope = (a: Vec3, b: Vec3, b2: Vec3, a2: Vec3) => {
    s.seamRoof(c.seam, c.seamRib, a, b, b2, a2);
    s.plate(c.seamUnder, [a, b, b2, a2].map(([x, y, z]): Vec3 => [x, y - 0.17, z]), 0.1);
  };
  slope([-0.5, EAVE, -2.3], [length + 0.5, EAVE, -2.3], [length + 0.5, RIDGE, 6.2], [-0.5, RIDGE, 6.2]);
  slope([q0 - 0.5, EAVE + 0.3, upper + 2], [q1 + 0.5, EAVE + 0.3, upper + 2], [q1 + 0.5, RIDGE, 12.8], [q0 - 0.5, RIDGE, 12.8]);
  s.box(c.stucco, [0, length, 5.9, 6.2], DECK, RIDGE - 0.25);
  s.box(c.stucco, [q0, q1, 12.8, 13.1], DECK, RIDGE - 0.25);
  // Gable ends of both roofs.
  for (const [z0, z1, y0, ...ends] of [[0.4, 6.2, EAVE + 0.75, 0, length - 0.3], [upper, 12.8, EAVE + 0.95, q0, q1 - 0.3]]) {
    for (const x of ends) {
      s.plate(c.seam, [[x, y0, z0], [x + 0.3, y0, z0], [x + 0.3, RIDGE - 0.15, z1], [x, RIDGE - 0.15, z1]], 0.05);
      for (let k = 0; k < 7; k++) {
        const z = z0 + (z1 - z0) * (k + 0.5) / 7, half = Math.abs(z1 - z0) / 14 + 0.01;
        s.box(c.seam, [x, x + 0.3, z - half, z + half], DECK - 0.1, y0 + (RIDGE - 0.3 - y0) * (k + 0.5) / 7);
      }
    }
  }
  for (const [t, w] of [[0.18, 6], [0.45, 7.5], [0.78, 6.5]]) s.unit([length * t - w / 2, length * t + w / 2, 7.4, 10.6], DECK, 2.1);

  // Courtyard elevation: tall block base with recessed panels, open gallery, lower roof, set-back top floor.
  const court = s.face('s', DEPTH, q0, q1), long = q1 - q0, parapet = SECOND + 1;
  s.box(c.block, [q0, q1, inner, DEPTH - 0.35], foot, SECOND);
  s.on(c.block, court, 0, long, SECOND - 1.1, parapet, -0.35, 0.35);
  s.on(c.block, court, 0, long, foot, 2.1, -0.35, 0.35);
  s.on(c.blockBase, court, 0, long, foot, 2.05, 0, 0.04);
  const panels = bays(long, 7.4);
  panels.forEach(([u0, u1], i) => {
    s.on(c.block, court, u0, u0 + 1.4, 2.1, SECOND - 1.1, -0.35, 0.35);
    s.on(c.block, court, u1 - 1.4, u1, 2.1, SECOND - 1.1, -0.35, 0.35);
    s.on(c.stucco, court, u0 + 1.4, u1 - 1.4, 2.1, SECOND - 1.1, -0.4, 0.1);
    for (const u of [u0, (u0 + u1) / 2]) {
      s.on(c.stucco, court, Math.max(0, u - 0.45), u + 0.45, parapet, THIRD + 0.6, -0.9, 0.86);
      brace(q0 + Math.max(0.5, u), DEPTH, 1.15, parapet + 0.3, THIRD - 0.25, i % 2 ? 2.1 : parapet);
    }
  });
  s.on(c.stucco, court, long - 0.9, long, parapet, THIRD + 0.6, -0.9, 0.86);
  s.on(c.maroon, court, 0, long, parapet + 0.12, parapet + 0.2, -0.1, 0.08);
  s.box(c.seamUnder, [q0, q1, inner, DEPTH - 0.5], THIRD - 0.05, THIRD + 0.05);
  const gallery = s.face('s', inner, q0, q1);
  for (const [u0, u1] of panels) s.door(gallery, (u0 + u1) / 2, SECOND + 0.02, c.maroon, 1.9);
  const top = s.face('s', upper, q0, q1);
  for (const [u0, u1] of panels) {
    s.glazing(top, u0 + 1.2, u0 + 3.4, THIRD + 1.75, THIRD + 2.8, { frame: c.greenFrame, glass: c.darkGlass, rows: 1 });
    s.on(c.frame, top, u1 - 1.4, u1 - 1.15, THIRD + 2.1, THIRD + 2.4, 0, 0.16);
  }
  slope([q0 - 0.3, THIRD - 0.1, DEPTH + 1.35], [q1 + 0.3, THIRD - 0.1, DEPTH + 1.35], [q1 + 0.3, THIRD + 1.6, upper], [q0 - 0.3, THIRD + 1.6, upper]);
  for (const t of [0.22, 0.7]) s.box(c.seamRib, [q0 + long * t - 4, q0 + long * t + 4, upper + 1.6, upper + 2.5], THIRD + 0.7, THIRD + 1.75);

  s.solid([0, length, 0, half], foot, EAVE);
  s.solid([q0, q1, half, DEPTH], foot, EAVE);
}

/** Hollow block tower: four walls with a stacked opening, a framed window and a slot. */
function tower(s: CentralSite, [x0, x1, z0, z1]: Rect, signSide?: 'n' | 'w') {
  const c = s.c, foot = s.foot([x0, x1, z0, z1]), faces = s.faces([x0, x1, z0, z1]);
  for (const side of ['n', 's', 'e', 'w'] as const) {
    const e = faces[side], w = e.length, hole = 1.35, mid = w / 2;
    const [a, b] = [mid - hole, mid + hole], t = 0.75;
    for (const [u0, u1] of [[0, a], [b, w]]) {
      s.on(c.block, e, u0, u1, foot, TOWER, -t, t);
      s.on(c.blockBase, e, u0, u1, foot, FLOOR + 0.95, 0, 0.03);
    }
    s.on(c.block, e, a, b, 7.6, 8, -t, t + 0.06);
    s.on(c.block, e, a, b, 8, 9.9, -t, t - 0.3);
    s.on(c.stucco, e, mid - 0.28, mid + 0.28, 8.7, 9.25, -0.3, 0.04);
    s.on(c.block, e, a, b, 9.9, 10.2, -t, t + 0.06);
    s.on(c.block, e, a, b, 13.6, 14.5, -t, t);
    s.on(c.block, e, a, mid - 0.25, 14.5, 16.6, -t, t);
    s.on(c.block, e, mid + 0.25, b, 14.5, 16.6, -t, t);
    s.on(c.block, e, a, b, 16.6, TOWER, -t, t);
    if (side !== signSide) continue;
    for (const k of [-0.22, 0.22]) s.on(c.maroon, e, mid + k - 0.06, mid + k + 0.06, 10.2, 13.6, -0.3, 0.12);
    s.sign('CENTER', e, mid, 12.35, 0.5, '#f1efe8', 0.04, '700');
    s.sign('HALL', e, mid, 11.6, 0.5, '#f1efe8', 0.04, '700');
  }
  for (const x of [x0 + 0.8, x1 - 0.8]) for (const z of [z0 + 0.8, z1 - 0.8]) s.solid([x - 0.8, x + 0.8, z - 0.8, z + 0.8], foot, 7.6);
  s.solid([x0, x1, z0, z1], 7.6, TOWER);
}

const DRUM: PlanPoint = [42.5, 357.5];

/** Open timber-coloured trellis around a drum, carried on maroon outriggers. */
function trellis(s: CentralSite, [cx, cz]: PlanPoint, r: number, from: number, to: number, y: number) {
  const n = 9;
  for (let k = 0; k < 6; k++) {
    const ring = arc(cx, cz, r + 0.35 + k * 0.38, from, to, n);
    for (let i = 1; i <= n; i++) s.beam(s.c.seamRib, [ring[i - 1][0], y - k * 0.1, ring[i - 1][1]], [ring[i][0], y - k * 0.1, ring[i][1]], 0.09, 0.2);
  }
  for (const [i, [x, z]] of arc(cx, cz, 1, from, to, 5).entries()) {
    if (i === 0 || i === 5) continue;
    const at = (d: number, h: number): Vec3 => [cx + (x - cx) * d, h, cz + (z - cz) * d];
    s.beam(s.c.maroon, at(r - 0.3, y - 0.9), at(r + 2.9, y + 0.35), 0.28, 0.36);
  }
}

/** Curved wall made of short straight runs. */
const curved = (s: CentralSite, points: PlanPoint[]) => points.slice(1).map((b, i) => s.edge(b, points[i]));

export const centerHall: FacadeBuilder = (context) => {
  const s = CentralSite.on(context), c = s.c;
  const NORTH = [[39.5, 335.3], 0.1605] as const;
  s.frame(...NORTH);
  wing(s, 31.9, 'balcony', 5.5, 31.9);
  // The arcade floor lies 0.9 m over the walk here. A landing and four steps lead up to the door of the lobby.
  const door = 2.66, sideways = 3.3;
  s.box(c.concrete, [door - sideways / 2, door + sideways / 2, -2.1, 0], FLOOR - 1.5, FLOOR + 0.02);
  s.solid([door - sideways / 2, door + sideways / 2, -2.1, 0], FLOOR - 1.5, FLOOR + 0.02, true);
  s.steps(c.concrete, [door, FLOOR + 0.02, -2.1], [door, s.ground(door, -3.7) + 0.12, -3.7], sideways);
  // East pavilion under its hipped roof, open to an upper stair court.
  const pav: Rect = [31.9, 47.6, 3.1, 18.5], foot = s.foot(pav);
  s.box(c.stucco, pav, foot, THIRD + 1.5);
  s.box(c.stucco, [31.9, 41.4, 18.5, 25], foot, THIRD - 0.2);
  for (const side of ['n', 'e', 's'] as const) {
    const e = s.faces(pav)[side], from = side === 'n' ? 0 : 0.4, to = side === 's' ? 6 : e.length - 0.4;
    s.on(c.block, e, 0, e.length, foot, SECOND - 1.2, 0, 0.06);
    for (const [u0, u1] of bays(to - from, 3.8)) {
      const mid = from + (u0 + u1) / 2;
      s.glazing(e, mid - 1.1, mid + 1.1, SECOND + 0.7, SECOND + 2.6, { frame: c.greenFrame, glass: c.darkGlass, rows: 2 });
      s.glazing(e, mid - 1.1, mid + 1.1, 3.4, 6, { frame: c.greenFrame, glass: c.darkGlass, rows: 2, out: 0.08 });
    }
  }
  const [hx0, hx1, hz0, hz1] = [31, 49, 1.7, 19.9], hy = THIRD + 1.4, hr = hy + 3;
  const hx = 40, ridge: [Vec3, Vec3] = [[hx, hr, 9.6], [hx, hr, 12]];
  const roof = (a: Vec3, b: Vec3, b2: Vec3, a2: Vec3) => {
    s.seamRoof(c.seam, c.seamRib, a, b, b2, a2);
    s.plate(c.seamUnder, [a, b, b2, a2].slice(0, 3).map(([x, y, z]): Vec3 => [x, y - 0.2, z]), 0.06);
  };
  roof([hx0, hy, hz0], [hx1, hy, hz0], ridge[0], ridge[0]);
  roof([hx1, hy, hz0], [hx1, hy, hz1], ridge[1], ridge[0]);
  roof([hx1, hy, hz1], [hx0, hy, hz1], ridge[1], ridge[1]);
  roof([hx0, hy, hz1], [hx0, hy, hz0], ridge[0], ridge[1]);
  for (const [x, z, dx, dz] of [[47.6, 6, 1, 0], [47.6, 11, 1, 0], [47.6, 16, 1, 0], [34, 3.1, 0, -1], [39.5, 3.1, 0, -1], [45, 3.1, 0, -1]]) {
    s.beam(c.maroon, [x, THIRD - 1.4, z], [x + dx * 1.2, hy - 0.25, z + dz * 1.2], 0.18, 0.3);
  }
  s.solid(pav, foot, THIRD + 1.5);
  s.solid([31.9, 41.4, 18.5, 25], foot, THIRD);
  tower(s, [-7.9, -1.7, 2.5, 8.1], 'n');

  s.frame([19.9, 404.3], Math.PI / 2);
  wing(s, 45.6, 'block', 0, 40.3);

  // Entrance drum over the breezeway.
  s.frame();
  tower(s, [22, 27.7, 350.8, 356.8], 'w');
  const [from, to] = [Math.PI * 1.37, Math.PI * 1.108], soffit = 11.1;
  const drum = arc(DRUM[0], DRUM[1], 14.8, to, from, 9);
  const block: PlanPoint[] = [...drum, [41.4, 343.4], [43.6, 356.6], [41.2, 359.6], [28.3, 359.6]];
  s.mass(c.stucco, block, soffit, THIRD + 1);
  s.mass(c.glass, [...arc(DRUM[0], DRUM[1], 14.6, to, from, 9), [41.4, 343.4], [43.6, 356.6], [41.2, 359.6], [28.3, 359.6]], THIRD + 0.9, 15.4);
  s.mass(c.stucco, block, 15.3, 16.3);
  s.mass(c.roof, [...arc(DRUM[0], DRUM[1], 14.4, to, from, 9), [41, 343.8], [43.2, 356.4], [41, 359.2], [28.6, 359.2]], 16.3, 16.35);
  for (const e of curved(s, drum)) {
    const [u, w] = [0, e.length];
    for (const k of [0, 0.5]) s.on(c.greenFrame, e, w * k - 0.04, w * k + 0.04, THIRD + 1, 15.3, -0.15, 0.2);
    for (const y of [THIRD + 1, THIRD + 1.75, THIRD + 2.5, 15.25]) s.on(c.greenFrame, e, u, w, y - 0.04, y + 0.04, -0.15, 0.2);
  }
  // Raised stair hall block seen above the courtyard.
  s.mass(c.stucco, [[38.4, 353.5], [43.2, 354.6], [44.4, 358], [42.6, 360.2], [38.4, 359.8]], 15, 18.3);
  trellis(s, DRUM, 14.9, to, from, 16.7);
  for (const [i, [x, z]] of arc(DRUM[0], DRUM[1], 13.3, to + 0.06, from - 0.06, 3).entries()) {
    s.column(c.concrete, x, z, 0.42, 2, soffit);
    s.solid([x - 0.4, x + 0.4, z - 0.4, z + 0.4], 2, soffit);
    if (i > 0 && i < 3) for (const [dx, dz] of [[0.9, 0.12], [0.12, 0.9]]) s.box(c.maroon, [x - dx, x + dx, z - dz, z + dz], 8.4, 8.75);
  }
  for (const [x, z] of [[36.5, 351.5], [41, 351]]) {
    s.column(c.concrete, x, z, 0.42, 2, soffit);
    s.solid([x - 0.4, x + 0.4, z - 0.4, z + 0.4], 2, soffit);
  }
  // Breezeway floor, courtyard steps, the paired columns and the steel stair between them.
  const floor: PlanPoint[] = [[27, 358.6], [28, 351], [33, 344.6], [40.4, 343], [44.6, 356], [41.4, 359.8], [40, 358.7]];
  s.mass(c.concrete, floor, 1.2, FLOOR + 0.03);
  s.solidTurned(34.6, 351.6, 11.5, 13.2, 1.4, FLOOR + 0.03, -0.8, true);
  s.solidTurned(40.2, 353.4, 6.6, 9.5, 1.4, FLOOR + 0.03, 0.16, true);
  const down: Vec3 = [47, s.ground(47.2, 361.8) + 0.02, 361.8];
  s.steps(c.concrete, [43.2, FLOOR + 0.03, 357.9], down, 4.4);
  for (const [x, z] of [[41.4, 362.2], [47.9, 357.3]]) {
    s.column(c.concrete, x, z, 0.55, s.ground(x, z) - 0.8, 17);
    s.solid([x - 0.5, x + 0.5, z - 0.5, z + 0.5], s.ground(x, z) - 0.8, 17);
  }
  for (const y of [SECOND, THIRD]) {
    s.turned(c.maroon, 45.2, 360.3, 6.4, 2.6, y - 0.3, y, 0.67);
    const [a, b]: [PlanPoint, PlanPoint] = [[43.5, 363.4], [48.7, 359.3]];
    s.rail(c.steel, [[a[0], y, a[1]], [b[0], y, b[1]]], 1.1, 7);
    s.beam(c.maroon, [40, y - 3.6, 353.6], [43.6, y - 0.15, 358.4], 1.5, 0.22);
    s.beam(c.maroon, [37.6, y - 3.6, 356.4], [41.6, y - 0.15, 360], 1.5, 0.22);
  }
  // Steel stair rising across the breezeway from the plaza side.
  s.beam(c.maroon, [32, FLOOR, 356.8], [38.5, SECOND - 2.4, 355.4], 1.7, 0.28);
  s.turned(c.maroon, 39.6, 355, 2.6, 2.2, SECOND - 2.7, SECOND - 2.4, 0.2);
  s.rail(c.maroon, [[32, FLOOR, 355.9], [38.4, SECOND - 2.4, 354.5]], 1.05, 5);
  s.solidTurned(35.4, 356.4, 6.6, 1.7, FLOOR, 5.4, 0.2);
  // Coffee cart under the drum.
  s.turned(c.dark, 38.8, 348.2, 3, 1.8, FLOOR, FLOOR + 1.05, 0.16);
  s.turned(c.dark, 38.8, 348.2, 3.6, 2.4, FLOOR + 2.3, FLOOR + 2.5, 0.16);
  for (const [dx, dz] of [[-1.4, -0.8], [1.4, -0.8], [-1.4, 0.8], [1.4, 0.8]]) s.turned(c.maroon, 38.8 + dx, 348.2 + dz, 0.09, 0.09, FLOOR, FLOOR + 2.3, 0);
  s.solidTurned(38.8, 348.2, 3, 1.8, FLOOR, FLOOR + 1.1, 0.16);

  southEnd(s);
  return { colliders: s.finish() };
};

/** Flat-roofed south block with its own drum, corner tower and trellis (plan and roof from the orthophoto). */
function southEnd(s: CentralSite) {
  const c = s.c, centre: PlanPoint = [43.4, 416.4], r = 14.9;
  const round = arc(centre[0], centre[1], r, Math.PI * 0.51, Math.PI * 0.98, 10);
  const ring: PlanPoint[] = [[28.6, 404.3], [43.3, 404.3], [43.3, 409.9], [50.4, 416.3], [52.9, 418.6], [53.8, 428], [50.4, 428.2], [50.4, 431.2], ...round];
  const foot = s.footOf(ring);
  s.mass(c.block, ring, foot, SECOND);
  s.mass(c.stucco, ring, SECOND, 15.3);
  s.mass(c.roof, ring.map(([x, z]): PlanPoint => [x + (42 - x) * 0.03, z + (418 - z) * 0.03]), 15.3, 15.34);
  const drum = curved(s, round);
  for (const e of drum) {
    s.glazing(e, 0.05, e.length - 0.05, THIRD + 0.7, 14.7, { frame: c.greenFrame, bay: 1.1, rows: 3 });
    s.on(c.stucco, e, 0, e.length, 15.2, 16, -0.3, 0.32);
  }
  trellis(s, centre, r, Math.PI * 0.53, Math.PI * 0.96, 16.2);
  const doorway = drum[1], sill = s.ground(doorway.a[0], doorway.a[1] + 0.6);
  s.door(doorway, doorway.length / 2, sill, c.maroon, 1.8);
  s.on(c.maroon, doorway, 0, doorway.length, sill + 2.7, sill + 2.85, 0, 1.3);
  for (const e of [s.edge([53.8, 428], [52.9, 418.6]), s.edge([50.4, 431.2], [50.4, 428.2]), s.edge([43.1, 431.3], [50.4, 431.2])]) {
    for (const [u0, u1] of bays(e.length, 2.6)) {
      const mid = (u0 + u1) / 2;
      for (const y of [4.3, SECOND + 0.9, THIRD + 0.8]) s.glazing(e, mid - 0.7, mid + 0.7, y, y + 1.4, { frame: c.greenFrame, glass: c.darkGlass, rows: 1 });
    }
    s.on(c.stucco, e, 0, e.length, 15.2, 16, -0.3, 0.32);
  }
  // Angled stair tower facing the service court.
  s.turned(c.stucco, 46.8, 413.2, 5.2, 6.4, foot, 16.6, 0.73);
  for (let k = 0; k < 7; k++) s.turned(c.seamRib, 48.6 - k * 0.55, 411.6 + k * 0.5, 0.14, 5.4, 16.6, 16.85, 0.73);
  s.unit([33, 39.5, 410, 413], 15.34, 1.8);
  s.unit([36, 42.5, 419, 422], 15.34, 1.8);
  tower(s, [22.5, 28.7, 404.5, 410.5], 'w');
  s.turned(c.block, 32, 427.6, 4.3, 3, foot, 13.6, -0.75);
  s.solidRing(ring, foot, 15.3);
  s.solidTurned(46.8, 413.2, 5.2, 6.4, foot, 16, 0.73);
  s.solidTurned(32, 427.6, 4.3, 3, foot, 13.6, -0.75);
}
