import type * as THREE from 'three';
import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { orientRing, edgesOf } from '../facadeKit';
import { Frame, groundAsl, rect, Site } from '../sio/kit';
import { tubSeats, type Seat } from './seating';

/*
 * Triton Soccer Stadium: the stand cut into the bank between Ridge Walk and RIMAC Field. Sections, aisles and the
 * press box are measured on the aerial; rows, rails, banners and colours follow the athletics department's photographs.
 * World plan metres, heights above sea level.
 */
const FIELD = 124.72, FRONT = 126.05, ROWS = 13, TREAD = 0.93, RISE = 0.43, CONCOURSE = FRONT + ROWS * RISE;
/** Front of the first row, and back of the last. */
const X0 = -272.6, X1 = X0 - ROWS * TREAD;
const NORTH = -749.5, SOUTH = -718.1, AISLES: readonly (readonly [number, number])[] = [[-742.2, -740.85], [-727.05, -725.65]];
const SECTIONS: readonly (readonly [number, number])[] = [[NORTH, AISLES[0][0]], [AISLES[0][1], AISLES[1][0]], [AISLES[1][1], SOUTH]];
const BOX = { x0: -287.6, x1: -284.55, z0: -740.5, z1: -727.9 };

export const soccerStand: FacadeBuilder = (context) => {
  const site = Site.facade(context), { m } = site;
  const concrete = site.tone(0xb7ad9d), tread = site.tone(0xa89f90), joint = m.plain(0x8f8779, 0.95), steel = m.plain(0xaeb4b5, 0.45, 0.45), gold = m.plain(0xe0a21a, 0.6), goldDeep = m.plain(0xd29414, 0.6), white = m.plain(0xe9ebe8, 0.55), black = m.plain(0x1d1e20, 0.7), navy = m.plain(0x1c2b4a, 0.75);
  const span = (z0: number, z1: number) => [(z0 + z1) / 2, z1 - z0] as const;
  const slab = (material: THREE.Material, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, solid = false, walkable = false) =>
    site.box(material, (x0 + x1) / 2, (z0 + z1) / 2, y0, y1, Math.abs(x1 - x0), Math.abs(z1 - z0), 0, solid, walkable);

  // Terraces: one tread per row, and a half step in the aisles.
  const seats: Seat[] = [], [middle, length] = span(NORTH, SOUTH);
  for (let r = 0; r < ROWS; r++) {
    const front = X0 - r * TREAD, y = FRONT + (r + 1) * RISE;
    site.box(tread, front - TREAD / 2, middle, y - 0.95, y, TREAD + 0.01, length);
    for (const [z0, z1] of SECTIONS) {
      const [z, w] = span(z0, z1), count = Math.floor((w - 0.1) / 0.51), pitch = w / count;
      site.collide(front - TREAD / 2, z, y - 0.95, y, TREAD, w, 0, true, 'stand_row');
      site.box(steel, front - 0.36, z, y + 0.34, y + 0.39, 0.05, w - 0.15);
      for (let i = 0; i < count; i++) {
        const at = z0 + pitch * (i + 0.5);
        seats.push({ x: front - 0.42, y, z: at, facing: [1, 0] });
        if (i % 3 === 0) site.box(steel, front - 0.36, at, y, y + 0.36, 0.05, 0.05);
      }
    }
    for (const [z0, z1] of AISLES) slab(concrete, front, front + TREAD / 2, z0, z1, y - RISE, y - RISE / 2);
  }
  tubSeats(site, context, seats, [0x27415f, 0x2f4a69]);
  for (const [z0, z1] of AISLES) {
    const z = (z0 + z1) / 2;
    site.ramp([X0 + 0.2, FRONT, z], [X1, CONCOURSE, z], z1 - z0);
    // Centre handrail in three lengths, so that people can cross.
    for (const [a, b] of [[0.6, 4.2], [5, 8.6], [9.4, 12.6]]) {
      const p = (r: number, up: number) => [X0 - r * TREAD, FRONT + r * RISE + 0.25 + up, z] as const;
      site.beam(steel, p(a, 0.9), p(b, 0.9), 0.045, 0.045, 'cylinder');
      for (const r of [a, (a + b) / 2, b]) site.beam(steel, p(r, -0.2), p(r, 0.9), 0.045, 0.045, 'cylinder');
    }
  }

  // Front walk behind a concrete wall, with cast joints and the two stairs that drop along it to the field.
  slab(concrete, X0, -271.1, NORTH, SOUTH, FIELD - 1, FRONT, false); site.collide((X0 - 271.1) / 2, middle, FIELD - 1, FRONT, 1.5, length, 0, true, 'stand_row');
  for (let z = NORTH + 2.6; z < SOUTH - 1; z += 2.62) slab(joint, -271.12, -271.085, z - 0.015, z + 0.015, FIELD - 0.2, FRONT);
  slab(concrete, -271.35, -271.02, NORTH, SOUTH, FRONT, FRONT + 0.1);
  const flights = [{ top: -741.4, foot: -737.3 }, { top: -725.2, foot: -729.3 }];
  for (const { top, foot } of flights) {
    const side = Math.sign(foot - top), low = groundAsl(-270.35, foot) + 0.02;
    slab(concrete, -271.1, -269.6, top, top - side * 1.5, FIELD - 0.8, FRONT, true, true);
    site.stairs(concrete, [-270.35, low, foot], [-270.35, FRONT, top], 1.5, 0.17);
    slab(concrete, -269.72, -269.5, top - side * 1.5, top + side * 0.2, FIELD - 0.6, FRONT + 0.12);
    site.rail([[-269.6, FRONT, top - side * 1.45], [-269.6, FRONT, top], [-269.6, low + 0.05, foot]], steel, { rails: 3, spacing: 1.5, size: 0.045 });
    site.rail([[-271, FRONT, top - side * 1.45], [-269.6, FRONT, top - side * 1.45]], steel, { rails: 3, size: 0.045 });
  }
  const guard = { rails: 3, spacing: 1.75, size: 0.045, height: 1.02 };
  for (const [z0, z1] of [[NORTH + 0.1, -743], [-741.3, -725.3], [-723.6, SOUTH - 0.1]]) site.rail([[-271.2, FRONT + 0.06, z0], [-271.2, FRONT + 0.06, z1]], steel, guard);

  // Raking walls at both ends with a rail that follows them.
  for (const z of [NORTH - 0.18, SOUTH + 0.18]) {
    site.slabWall(concrete, [[X1 - 0.4, FIELD - 1.2], [-271, FIELD - 1.2], [-271, FRONT + 0.32], [X0 + 0.2, FRONT + 0.4], [X1, CONCOURSE + 0.34], [X1 - 0.4, CONCOURSE + 0.34]], z - 0.15, z + 0.15);
    site.rail([[-271.2, FRONT + 0.3, z], [X0 + 0.2, FRONT + 0.4, z], [X1, CONCOURSE + 0.34, z]], steel, { rails: 1, spacing: 1.9, size: 0.045, height: 0.85 });
  }

  // Concourse, its upstand behind the last row, and chain-link guards.
  const back = -289.2;
  slab(concrete, X1, back, NORTH, SOUTH, CONCOURSE - 1.4, CONCOURSE, true, true);
  for (const [z0, z1] of SECTIONS) { slab(concrete, X1 + 0.02, X1 - 0.2, z0, z1, CONCOURSE - 0.4, CONCOURSE + 0.42); }
  const mesh = (points: readonly PlanPoint[], y: number, height = 1.1) => {
    site.rail(points.map(([x, z]) => [x, y, z] as const), steel, { rails: 1, spacing: 2, size: 0.045, height });
    // Wire mesh, as thin uprights between the rails.
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 0.4);
      for (let k = 1; k < n; k++) site.box(steel, a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, y + 0.08, y + height, 0.008, 0.008);
    }
  };
  for (const [z0, z1] of [SECTIONS[0], SECTIONS[2]]) mesh([[X1 - 0.1, z0 + 0.05], [X1 - 0.1, z1 - 0.05]], CONCOURSE + 0.42, 0.75);
  mesh([[X1 - 0.3, NORTH + 0.05], [back + 0.05, NORTH + 0.05], [back + 0.05, -742]], CONCOURSE); mesh([[back + 0.05, -738.6], [back + 0.05, -726.4]], CONCOURSE); mesh([[back + 0.05, -723], [back + 0.05, SOUTH - 0.05], [X1 - 0.3, SOUTH - 0.05]], CONCOURSE);
  // Ramps from Ridge Walk through the two gaps.
  for (const z of [-740.3, -724.7]) {
    const foot = [back - 1.6, groundAsl(back - 1.6, z) + 0.02, z] as const, head = [back + 0.05, CONCOURSE, z] as const;
    if (head[1] - foot[1] > 0.04) { site.slab(concrete, [[foot[0], foot[1], z - 1.7], [head[0], head[1], z - 1.7], [head[0], head[1], z + 1.7], [foot[0], foot[1], z + 1.7]], 0.5); site.ramp(foot, head, 3.4); }
  }

  pressBox(site, { gold, goldDeep, white, black, navy, steel, concrete });

  // Banners on the field wall.
  const banner = (z0: number, z1: number, x: number, text: string, color: string, height: number) => {
    const [z, w] = span(z0, z1);
    site.box(navy, x + 0.03, z, FIELD + 0.12, FRONT - 0.08, 0.05, w);
    site.text(text, x + 0.07, (FIELD + FRONT) / 2 + 0.02, z, Math.PI / 2, height, color, 'italic 900 100px "Arial Black", Arial, sans-serif');
  };
  banner(-737.1, -729.5, -271.05, 'TRITONS', '#f0b81f', 1.05);
  banner(NORTH + 0.2, -743.2, -271.05, 'UC San Diego', '#f3f1e8', 0.72); banner(-723.4, SOUTH - 0.2, -271.05, 'UC San Diego', '#f3f1e8', 0.72);
  return site.finish();
};

interface BoxPaints { gold: THREE.Material; goldDeep: THREE.Material; white: THREE.Material; black: THREE.Material; navy: THREE.Material; steel: THREE.Material; concrete: THREE.Material }
/** Yellow steel cabin with a filming deck on its roof. */
function pressBox(site: Site, p: BoxPaints) {
  const { x0, x1, z0, z1 } = BOX, ring = rect(x0, z0, x1, z1), floor = CONCOURSE + 0.12, top = floor + 2.95, zc = (z0 + z1) / 2;
  site.box(p.concrete, (x0 + x1) / 2, zc, CONCOURSE - 0.2, floor, x1 - x0 + 0.1, z1 - z0 + 0.1);
  // Window groups as photographed: two, three, three and two panes.
  const groups = [[0.72, 3.02, 2], [3.16, 6.26, 3], [6.4, 9.44, 3], [9.6, 11.76, 2]] as const, sill = floor + 0.98, head = floor + 2.42;
  site.walls(ring, top, p.gold, (edge) => {
    if (edge.normal[0] > 0.9) return groups.map(([a, b, cols]) => {
      const u = edge.dir[1] > 0 ? [a, b] : [edge.length - b, edge.length - a];
      return { u0: u[0], u1: u[1], y0: sill, y1: head, cols, rows: 2, frame: p.white };
    });
    if (edge.normal[1] < -0.9) return [{ u0: 0.9, u1: 1.9, y0: floor, y1: floor + 2.1, fill: p.goldDeep, door: true }];
    if (edge.normal[1] > 0.9) return [{ u0: 1.9, u1: 2.7, y0: floor + 1.5, y1: floor + 2.2, fill: p.black }];
    return [];
  }, { y0: CONCOURSE, depth: 0.14, glass: site.glazing(0x2a3338, 0xe2c48a) });
  // Pressed ribs of the siding, stopped at the windows.
  for (const edge of edgesOf(orientRing(ring))) {
    const front = edge.normal[0] > 0.9;
    for (let u = 0.12; u < edge.length - 0.05; u += 0.23) {
      const plain = !front || !groups.some(([a, b]) => { const v = edge.dir[1] > 0 ? u : edge.length - u; return v > a - 0.12 && v < b + 0.12; });
      const doorway = edge.normal[1] < -0.9 && u > 0.75 && u < 2.05, vent = edge.normal[1] > 0.9 && u > 1.75 && u < 2.85;
      if (plain && !doorway && !vent) site.onEdge(p.goldDeep, edge, u, u + 0.09, floor, top - 0.18, 0, 0.035);
      else if (front) { site.onEdge(p.goldDeep, edge, u, u + 0.09, floor, sill - 0.1, 0, 0.035); site.onEdge(p.goldDeep, edge, u, u + 0.09, head + 0.1, top - 0.18, 0, 0.035); }
      else site.onEdge(p.goldDeep, edge, u, u + 0.09, floor + 2.3, top - 0.18, 0, 0.035);
    }
  }
  site.band(p.gold, ring, top - 0.18, top + 0.04, 0, 0.16);
  site.box(p.concrete, (x0 + x1) / 2, zc, top - 0.06, top + 0.05, x1 - x0, z1 - z0, 0, true, true);
  // Track lights under the eave, in two groups of four.
  for (const z of [-739.35, -738.8, -738.2, -737.6, -730.9, -730.3, -729.7, -729.1]) {
    site.beam(p.black, [x1 + 0.05, top - 0.3, z], [x1 + 0.3, top - 0.3, z], 0.04);
    site.beam(p.black, [x1 + 0.24, top - 0.34, z + 0.02], [x1 + 0.5, top - 0.58, z + 0.1], 0.22, 0.22, 'cylinder');
    site.beam(site.m.glass(0xf0e8d2, 0xffe9c4), [x1 + 0.5, top - 0.58, z + 0.1], [x1 + 0.515, top - 0.594, z + 0.105], 0.19, 0.19, 'cylinder');
  }
  // Deck guard, dressed towards the field with the stadium's name.
  const deck = top + 0.05, corners = [[x0 + 0.1, z0 + 0.4], [x0 + 0.1, z1 - 0.3], [x1 - 0.05, z1 - 0.3], [x1 - 0.05, z0 + 0.4], [x0 + 0.1, z0 + 0.4]] as const;
  site.rail(corners.map(([x, z]) => [x, deck, z] as const), p.steel, { rails: 2, spacing: 1.75, size: 0.05, height: 1.12 });
  const w = z1 - z0 - 0.75;
  site.box(p.navy, x1 + 0.02, zc + 0.05, deck + 0.08, deck + 1.12, 0.03, w);
  site.text('TRITON SOCCER STADIUM', x1 + 0.05, deck + 0.6, zc + 0.05, Math.PI / 2, 0.86, '#f0b81f', '700 100px Rockwell, "Roboto Slab", Georgia, serif');
  // Ladder up the back.
  const f = new Frame(x0 - 0.22, z1 - 1.2, 0, 1);
  for (const s of [-0.25, 0.25]) f.box(site, p.steel, s - 0.025, s + 0.025, -0.025, 0.025, CONCOURSE, deck + 1.1);
  for (let y = CONCOURSE + 0.3; y < deck + 0.9; y += 0.3) f.box(site, p.steel, -0.25, 0.25, -0.015, 0.015, y, y + 0.03);
}
