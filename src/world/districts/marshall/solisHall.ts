import type { FacadeContext, FacadeEdge, FacadeResult, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { Site, type Opening } from '../sio/kit';
import { asl, laceStucco } from './plan';

/*
 * One floor of lecture rooms behind a deep blank fascia, with a computer laboratory below it where the ground
 * falls 4 m to the east. The outline and the roof levels are surveyed, and the west front is measured from a
 * photograph. The doors and windows of the lower floor on the south and east sides are estimated.
 */
export const SOLIS_FLOOR = 15.42;
const FLOOR = SOLIS_FLOOR, ROOF = 19.4, PARAPET = 19.95, HALL_ROOF = 20.65, HALL_PARAPET = 21.3, LOW = 11.72;
/** Head and foot of the high window strip, and the top of the smooth plaster under it. */
const SILL = FLOOR + 2.15, HEAD = FLOOR + 2.7;

const OUTLINE: PlanPoint[] = [[-208, 13.2], [-199.6, 13.2], [-192.1, 6.1], [-173.1, 7.9], [-171.9, 9], [-172, 15.9], [-167.4, 15.7], [-167.2, 26.7],
  [-173.8, 26.9], [-173.9, 33.4], [-175.3, 34.9], [-192.1, 37.9], [-194.8, 40.6], [-197.8, 40.6], [-198.7, 39.9], [-208, 39.9]];
/** Lecture hall that stands above the rest of the roof. */
const HALL: PlanPoint[] = [[-194.4, 21], [-191.6, 18.3], [-175.8, 20.7], [-174, 22.2], [-173.95, 33.4], [-175.3, 34.85], [-192.05, 37.85], [-194.4, 35.4]];

export function solisHall(context: FacadeContext): FacadeResult {
  const site = Site.facade(context), { m } = site;
  const mat = {
    rough: laceStucco(m, 0xd3c2a2), smooth: site.tone(0xcdbd9f, 0.95), boards: site.pattern('boardsH', 0xb9ab90, 0.95),
    coping: m.plain(0xddd9cc, 0.5, 0.2), gravel: site.tone(0x93826c, 0.97), joint: m.plain(0xa3967a, 0.95),
    door: m.plain(0x777a76, 0.55, 0.15), frame: m.plain(0x2b2a27, 0.5, 0.4), steel: m.plain(0x9a9f9f, 0.45, 0.4),
    unit: m.plain(0xd9d9d2, 0.6, 0.1), red: m.plain(0xb3372f, 0.5), concrete: site.tone(0xb9b3a5), lamp: m.plain(0x3a3835, 0.6, 0.3),
  };
  const ring = orientRing(OUTLINE), edges = edgesOf(ring);
  const nearest = (x: number, z: number) => edges.reduce((best, e) => {
    const off = (q: FacadeEdge) => Math.hypot((q.a[0] + q.b[0]) / 2 - x, (q.a[1] + q.b[1]) / 2 - z);
    return off(e) < off(best) ? e : best;
  });
  const west = nearest(-208, 26.5), lobby = nearest(-195.85, 9.65), north = nearest(-182.6, 7), east = nearest(-167.3, 21.2),
    hallEast = nearest(-173.85, 30.2);
  /** Distance along the west front from its north corner, as a pair of edge positions. */
  const run = (from: number, to: number): [number, number] => {
    const at = (s: number) => (west.b[1] > west.a[1] ? 13.2 + s - west.a[1] : west.a[1] - 13.2 - s);
    return [Math.min(at(from), at(to)), Math.max(at(from), at(to))];
  };
  const front = (material: typeof mat.rough, from: number, to: number, y0: number, y1: number, out: number, depth: number) =>
    site.onEdge(material, west, ...run(from, to), asl(y0), asl(y1), out, depth);

  const strip = { from: 7.35, to: 24.95, count: 8 }, pane = (strip.to - strip.from) / strip.count;
  site.walls(ring, asl(ROOF - 0.2), mat.rough, (edge): Opening[] => {
    if (edge.a === west.a) return Array.from({ length: strip.count }, (_, i) => {
      const [u0, u1] = run(strip.from + pane * i + 0.07, strip.from + pane * (i + 1) - 0.07);
      return { u0, u1, y0: asl(SILL), y1: asl(HEAD), frame: mat.frame };
    });
    // The lobby is glass from floor to fascia between its two ends.
    if (edge.a === lobby.a) return [{ u0: 0.5, u1: edge.length - 0.4, y0: asl(FLOOR + 0.03), y1: asl(FLOOR + 2.6), cols: 7, rows: 2, frame: mat.frame, door: true }];
    if (edge.a === north.a) {
      const near = Math.hypot(edge.a[0] + 192.1, edge.a[1] - 6.1) < 0.1;
      return [{ u0: near ? 0.4 : edge.length - 4.6, u1: near ? 4.6 : edge.length - 0.4, y0: asl(FLOOR + 0.03), y1: asl(FLOOR + 2.6), cols: 3, rows: 2, frame: mat.frame, door: true }];
    }
    const lower = (at: number, doors: boolean): Opening[] => [
      ...(doors ? [{ u0: at - 0.95, u1: at + 0.95, y0: asl(LOW), y1: asl(LOW + 2.2), cols: 2, frame: mat.frame, door: true }] : []),
      ...[-4.1, 1.5].map((from) => ({ u0: at + from, u1: at + from + 2.6, y0: asl(LOW + 0.95), y1: asl(LOW + 2.2), cols: 2, frame: mat.frame })),
    ];
    if (edge.a === east.a) return lower(edge.length / 2, true);
    if (edge.a === hallEast.a) return [{ u0: 2.2, u1: 4.1, y0: asl(LOW), y1: asl(LOW + 2.2), cols: 2, fill: mat.door, frame: mat.frame, door: true }];
    return [];
  }, { y0: asl(10.6), depth: 0.25 });
  site.flatRoof(ring, asl(ROOF), mat.gravel, mat.rough, PARAPET - ROOF, mat.coping);

  // --- West front: flush doors in smooth plaster, the strip of high glass, and the fascia with the name ---------------
  const doors = [[7.35, 8.25], [15.62, 16.55], [16.65, 17.58], [24.2, 25.1]] as const;
  let from = 7.25;
  for (const [d0, d1] of [...doors, [25.2, 25.2] as const]) {
    if (d0 - from > 0.12) front(mat.smooth, from, d0 - 0.05, 14.9, SILL, 0, 0.02);
    from = d1 + 0.05;
  }
  for (const [d0, d1] of doors) {
    front(mat.frame, d0 - 0.05, d1 + 0.05, FLOOR - 0.1, FLOOR + 2.13, 0, 0.012);
    front(mat.door, d0, d1, FLOOR - 0.08, FLOOR + 2.08, 0.012, 0.025);
    front(mat.steel, d1 - 0.16, d1 - 0.1, FLOOR + 0.92, FLOOR + 1.2, 0.037, 0.05);
  }
  front(mat.rough, 0, 26.7, HEAD, PARAPET, 0, 0.13);
  for (const s of [7.3, 12.9, 18.5, 24.9]) front(mat.joint, s - 0.012, s + 0.012, HEAD, PARAPET, 0.13, 0.006);
  front(mat.coping, -0.05, 26.75, PARAPET, PARAPET + 0.09, 0.05, 0.13);
  front(mat.red, 25.75, 25.95, FLOOR + 1.9, FLOOR + 2.1, 0, 0.08);
  for (const s of [7.8, 16.6, 24.65]) front(mat.lamp, s - 0.14, s + 0.14, HEAD + 0.08, HEAD + 0.24, 0.13, 0.12);
  site.text('Solis Hall', -208.15, asl(19.05), 13.2 + 17.4, -Math.PI / 2, 0.44, '#77766f');

  // --- Lobby corner: boarded concrete fascia over the glass -----------------------------------------------------------
  site.onEdge(mat.boards, lobby, 0.05, lobby.length + 0.12, asl(FLOOR + 2.6), asl(PARAPET), 0, 0.12);
  {
    const near = Math.hypot(north.a[0] + 192.1, north.a[1] - 6.1) < 0.1;
    site.onEdge(mat.boards, north, near ? -0.05 : north.length - 5, near ? 5 : north.length + 0.05, asl(FLOOR + 2.6), asl(PARAPET), 0, 0.12);
  }

  // --- Roof -----------------------------------------------------------------------------------------------------------
  const hall = orientRing(HALL);
  site.prism(mat.rough, hall, asl(ROOF - 0.1), asl(HALL_ROOF - 0.05));
  site.flatRoof(hall, asl(HALL_ROOF), mat.gravel, mat.rough, HALL_PARAPET - HALL_ROOF, mat.coping);
  site.collideRing(hall, asl(ROOF), asl(HALL_PARAPET));
  // Expansion joint between the west rooms and the lobby, capped like the parapet.
  const seam: PlanPoint[] = [[-199.6, 13.2], [-197.6, 15.2], [-197.6, 20.2], [-198.6, 20.9], [-198.6, 39.9]];
  for (let i = 0; i + 1 < seam.length; i++) {
    const [a, b] = [seam[i], seam[i + 1]];
    site.beam(mat.coping, [a[0], asl(PARAPET + 0.04), a[1]], [b[0], asl(PARAPET + 0.04), b[1]], 0.42, 0.09);
    site.beam(mat.rough, [a[0], asl((ROOF + PARAPET) / 2 - 0.1), a[1]], [b[0], asl((ROOF + PARAPET) / 2 - 0.1), b[1]], 0.3, PARAPET - ROOF + 0.2);
  }
  // The north-east rooms stand a step higher.
  const step = orientRing([[-185, 7.1], [-173.2, 8.15], [-172.15, 9.1], [-172.2, 16.1], [-167.7, 16], [-167.5, 26.45], [-173.7, 26.6], [-173.9, 22.1], [-175.8, 20.45], [-185, 19.1]]);
  site.prism(mat.gravel, step, asl(ROOF - 0.05), asl(ROOF + 0.35));
  for (const [x, z, w, d, base, h] of [[-192.4, 24.5, 1.1, 1.3, HALL_ROOF, 0.9], [-192.4, 28, 1.1, 1.3, HALL_ROOF, 0.9], [-192.4, 31.5, 1.1, 1.3, HALL_ROOF, 0.9],
    [-204.7, 18.5, 1.2, 1.2, ROOF, 0.8], [-168.9, 17.8, 1.2, 1.4, ROOF + 0.35, 0.8], [-179, 18.9, 2.6, 1.3, ROOF + 0.35, 1]] as const) {
    site.box(mat.unit, x, z, asl(base), asl(base + h), w, d);
    site.box(mat.steel, x, z, asl(base + h), asl(base + h + 0.06), w + 0.12, d + 0.12);
  }

  // --- South side: walled recess at the canted corner, stairs behind a coped wall, and the lower court ----------------
  const wall = (points: readonly (readonly [x: number, z: number, top: number])[], foot: number) => {
    for (let i = 0; i + 1 < points.length; i++) {
      const [ax, az, at] = points[i], [bx, bz, bt] = points[i + 1], length = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(-(bz - az), bx - ax), top = Math.min(at, bt);
      site.box(mat.rough, (ax + bx) / 2, (az + bz) / 2, asl(foot), asl(top), length + 0.24, 0.24, yaw, true);
      site.box(mat.coping, (ax + bx) / 2, (az + bz) / 2, asl(top), asl(top + 0.06), length + 0.28, 0.3, yaw);
    }
  };
  wall([[-199, 41.6, 16.15], [-198.2, 42.5, 16.15], [-192.4, 42.5, 16.15], [-192.4, 40, 16.15], [-187, 38.72, 16.15], [-181.4, 37.3, 16.15]], 11);
  wall([[-181.4, 37.3, 14.6], [-181, 39.5, 14.6], [-178, 42.3, 14.1], [-175, 45, 14.1]], 11);
  const along = (x: number): PlanPoint => [x, 37.75 - (x + 187) * 0.21];
  const at = (x: number, y: number) => { const [px, pz] = along(x); return [px, asl(y), pz] as const; };
  site.stairs(mat.concrete, at(-185.7, 13.55), at(-189.2, 15.28), 1.35);
  site.stairs(mat.concrete, at(-180.4, 11.74), at(-184, 13.55), 1.35);
  {
    const [x, z] = along(-184.85), yaw = Math.atan2(0.21, 1);
    site.box(mat.concrete, x, z, asl(12.9), asl(13.55), 1.8, 1.35, yaw, true, true);
    const rail = (px: number, y: number) => { const [qx, qz] = along(px); return [qx - 0.1, asl(y), qz - 0.55] as const; };
    site.rail([rail(-189.2, 15.28), rail(-185.7, 13.55), rail(-184, 13.55), rail(-180.4, 11.74)], mat.steel, { height: 0.92, infill: 'none', spacing: 1.75, size: 0.045, collide: false });
  }
  return site.finish();
}
