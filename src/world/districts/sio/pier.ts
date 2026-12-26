import * as THREE from 'three';
import type { FacadeBuilder } from '../facadeKit';
import { Frame, groundAsl, Site } from './kit';
import { PIER_DECK_ASL as DECK, PIER_LINE } from './pierLine';

const HALF = 3.4;
/** Deck widens on the south side for the laboratory and the instrument end. */
const END = { s0: 284, s1: PIER_LINE.length, south: -8.8, north: 4.2 };
const LAB = { s0: 294, s1: 305, t0: -8.6, t1: -0.6 };

/** Ellen Browning Scripps Memorial Pier: paired square piles, haunched caps, plank rails, end laboratory. */
export const buildPier: FacadeBuilder = (context) => {
  const site = Site.facade(context);
  const { m } = site;
  const line = new Frame(PIER_LINE.x, PIER_LINE.z, PIER_LINE.dx, PIER_LINE.dz);
  const concrete = site.tone(0xc2bcae), wet = site.tone(0x6a675b), deck = site.pattern('boardForm', 0xb9b4a8);
  const timber = m.plain(0x6d6258, 0.85), white = m.plain(0xe6e6e0, 0.6), steel = m.plain(0xc9cdcd, 0.55, 0.15);
  const galvanised = m.plain(0x8d9596, 0.6, 0.2), roof = m.plain(0xf0efea, 0.8), blue = m.plain(0x2f62a8, 0.8);
  const box = line.box.bind(line, site);

  // Deck slab with an upstand on each side.
  const spans: [number, number, number, number][] = [[-1, END.s0, -HALF, HALF], [END.s0, END.s1, END.south, END.north]];
  for (const [s0, s1, t0, t1] of spans) {
    box(concrete, s0, s1, t0, t1, DECK - 0.55, DECK - 0.04);
    box(deck, s0, s1, t0 + 0.3, t1 - 0.3, DECK - 0.04, DECK);
    for (let s = s0; s < s1 - 1; s += 40) {
      const e = Math.min(s1, s + 40), [x, z] = line.at((s + e) / 2, (t0 + t1) / 2);
      site.collide(x, z, DECK - 0.6, DECK, e - s + 0.1, t1 - t0, line.yaw, true, 'scripps_pier');
    }
  }
  const curbs: [number, number, number, number][] = [
    [-1, END.s1, END.north, END.north], [-1, END.s0, -HALF, -HALF], [END.s0, END.s1, END.south, END.south],
  ];
  for (const [s0, s1, t] of curbs) {
    const north = t > 0;
    const runs = north ? [[s0, END.s0, HALF], [END.s0, s1, t]] : [[s0, s1, t]];
    for (const [a, b, at] of runs) {
      const side = Math.sign(at), edge = at - side * 0.15;
      box(concrete, a, b, at - side * 0.3, at, DECK, DECK + 0.22);
      // Three weathered planks on posts that lean outwards.
      for (const [y, h] of [[0.42, 0.14], [0.74, 0.14], [1.08, 0.16]] as const) {
        site.beam(timber, line.p(a, DECK + y, edge + side * y * 0.08), line.p(b, DECK + y, edge + side * y * 0.08), 0.06, h);
      }
      const posts = Math.round((b - a) / 2.35);
      for (let i = 0; i <= posts; i++) {
        const s = a + (b - a) * i / posts;
        site.beam(timber, line.p(s, DECK - 0.3, edge + side * 0.16), line.p(s, DECK + 1.16, edge + side * 0.2), 0.14, 0.14);
      }
      const [x, z] = line.at((a + b) / 2, edge);
      site.collide(x, z, DECK, DECK + 1.15, b - a, 0.3, line.yaw, false, 'scripps_pier_rail');
    }
  }
  for (const [s, t0, t1] of [[END.s1, END.south, END.north], [END.s0, END.south, -HALF]]) {
    for (const y of [0.42, 0.74, 1.08]) site.beam(timber, line.p(s, DECK + y, t0), line.p(s, DECK + y, t1), 0.06, 0.14);
    for (let t = t0; t <= t1 + 0.1; t += (t1 - t0) / Math.max(2, Math.round((t1 - t0) / 2.3))) site.beam(timber, line.p(s, DECK - 0.3, t), line.p(s, DECK + 1.16, t), 0.14, 0.14);
    const [x, z] = line.at(s, (t0 + t1) / 2);
    site.collide(x, z, DECK, DECK + 1.15, 0.3, t1 - t0, line.yaw, false, 'scripps_pier_rail');
  }

  // Bents: a cap wider than its two chamfered piles, haunched at the ends.
  const pile = (s: number, t: number, top = DECK - 1.3) => {
    const [x, z] = line.at(s, t), bed = groundAsl(x, z) - 1.2;
    if (top - bed < 1.6) return;
    const split = Math.max(bed + 0.1, 1.1);
    site.box(concrete, x, z, split, top, 0.62, 0.62, line.yaw);
    site.box(wet, x, z, bed, split, 0.63, 0.63, line.yaw);
    site.collide(x, z, bed, top, 0.6, 0.6, line.yaw, false, 'scripps_pier_pile');
  };
  const cap = (s: number, t0: number, t1: number) => {
    box(concrete, s - 0.45, s + 0.45, t0 + 0.9, t1 - 0.9, DECK - 1.35, DECK - 0.5);
    for (const [t, side] of [[t0, 1], [t1, -1]] as const) site.solid(concrete, haunch(line, s, t, side, DECK));
  };
  for (let s = 7; s < END.s0 - 3; s += 9.25) {
    cap(s, -HALF, HALF);
    pile(s, -2.1); pile(s, 2.1);
  }
  for (const s of [286, 292, 295.5, 299.5, 303.5, 309, 315.5, 322, 328.5]) {
    cap(s, END.south, END.north);
    for (const t of s > 290 && s < 305 ? [-7.9, -5.6, -2.6, 0.4, 3] : [-7.6, -2.4, 2.9]) pile(s, t);
  }
  // Concrete chamber hung beneath the laboratory.
  box(concrete, 296, 301.5, -8.2, -4.4, DECK - 5.4, DECK - 0.5);
  box(concrete, 292, 306, -8.7, 1.4, DECK - 1.7, DECK - 0.5);

  // Laboratory: pale panelled block with a railed instrument roof.
  const lab = line.rect(LAB.s0, LAB.t0, LAB.s1, LAB.t1), labTop = DECK + 3.9;
  site.walls(lab, labTop, m.plain(0xdfdcd0, 0.75), (edge) => {
    const mullion = galvanised, wide = edge.length > 9;
    const holes = Array.from({ length: wide ? 4 : 3 }, (_, i) => {
      const u = (i + 0.5) * edge.length / (wide ? 4 : 3);
      return { u0: u - 0.75, u1: u + 0.75, y0: DECK + 1.25, y1: DECK + 2.6, cols: 2, frame: mullion };
    });
    if (wide && edge.index === northEdge(lab, line)) holes[1] = { ...holes[1], y0: DECK + 0.05, y1: DECK + 2.3, cols: 1 };
    return holes;
  }, { y0: DECK - 0.3, depth: 0.14 });
  site.prism(roof, line.rect(LAB.s0 - 0.4, LAB.t0 - 0.4, LAB.s1 + 0.4, LAB.t1 + 0.4), labTop, labTop + 0.28);
  const deckRail = [[LAB.s0, LAB.t0], [LAB.s1, LAB.t0], [LAB.s1, LAB.t1], [LAB.s0, LAB.t1], [LAB.s0, LAB.t0]]
    .map(([s, t]) => line.p(s, labTop + 0.28, t));
  site.rail(deckRail, steel, { collide: false, spacing: 1.8 });
  box(white, 295, 298.6, -7.6, -4.8, labTop + 0.28, labTop + 2.3);
  box(galvanised, 300.5, 302.6, -6.4, -3.8, labTop + 0.28, labTop + 1.4);
  // Masts and sensor booms on the laboratory roof.
  for (const [s, t, h, arm] of [[295.4, -7.9, 8.6, 1.1], [297.2, -2, 6.2, 0.8], [300, -7.7, 5.4, 0.7], [302.4, -2.2, 7.4, 1], [304.2, -7.4, 4.6, 0.6]]) {
    const foot = labTop + 0.28;
    site.beam(steel, line.p(s, foot, t), line.p(s, foot + h, t), 0.09, 0.09, 'cylinder');
    site.beam(steel, line.p(s - arm, foot + h * 0.82, t), line.p(s + arm, foot + h * 0.82, t), 0.05);
    site.box(white, ...line.at(s + arm, t), foot + h * 0.82, foot + h * 0.82 + 0.3, 0.22, 0.22, line.yaw);
  }
  // Two sheds at the tip under white canopies.
  for (const [s0, s1, t0, t1] of [[320.5, 327.5, -8, -3.6], [321.5, 327, 0.6, 3.6]]) {
    box(m.plain(0xd5d6d0, 0.7), s0 + 0.4, s1 - 0.4, t0 + 0.3, t1 - 0.3, DECK, DECK + 2.3, true);
    box(roof, s0, s1, t0, t1, DECK + 2.3, DECK + 2.48);
    box(site.glazing(0x232d31), s0 + 1.4, s0 + 3.2, t1 - 0.32, t1 - 0.27, DECK + 1.1, DECK + 2);
  }
  // Gantry hoists that reach over both sides of the deck.
  for (const [s, y] of [[311.5, 5.2], [317.5, 5]]) {
    for (const t of [-7.4, 2.9]) for (const lean of [-0.9, 0.9]) site.beam(steel, line.p(s + lean, DECK, t), line.p(s, DECK + y, t), 0.16);
    site.beam(white, line.p(s, DECK + y + 0.18, END.south - 4.2), line.p(s, DECK + y + 0.18, END.north + 4.2), 0.28, 0.4);
    box(galvanised, s - 0.35, s + 0.35, -1.4, -0.4, DECK + y - 0.55, DECK + y);
  }
  // Instrument booms off the outer corners, braced back to the deck.
  for (const [t, out] of [[END.south, -1], [END.north, 1]]) {
    const tip = line.p(END.s1 + 7.5, DECK + 1.6, t + out * 2.2);
    site.beam(white, line.p(END.s1 - 0.4, DECK + 1.3, t), tip, 0.13);
    site.beam(white, line.p(END.s1 - 0.4, DECK - 0.2, t), tip, 0.09);
    site.beam(white, line.p(END.s1 - 0.4, DECK + 3.4, t), tip, 0.05);
    site.beam(white, line.p(END.s1 - 0.4, DECK, t), line.p(END.s1 - 0.4, DECK + 3.6, t), 0.12);
    site.beam(steel, tip, line.p(END.s1 + 7.5, DECK - 2.6, t + out * 2.2), 0.05);
  }
  // Swing-down access stair on the north side.
  site.beam(galvanised, line.p(308, DECK - 0.3, END.north + 0.7), line.p(319, 2.4, END.north + 0.7), 0.9, 0.12);
  for (const t of [0.25, 1.15]) site.beam(galvanised, line.p(308, DECK + 0.6, END.north + t), line.p(319, 3.3, END.north + t), 0.05);
  // Davit at the shore end of the laboratory.
  site.beam(white, line.p(288, DECK, -7.8), line.p(288, DECK + 3.2, -7.8), 0.2, 0.2, 'cylinder');
  site.beam(white, line.p(288, DECK + 3.2, -7.8), line.p(286.4, DECK + 4, -9.6), 0.18, 0.18, 'cylinder');

  // Small research boats on trailers along the north rail, some under blue tarpaulins.
  const hull = m.plain(0xeceae2, 0.4), tyre = m.plain(0x24272a, 0.9), grey = m.plain(0x8f979b, 0.6);
  [62, 78, 118, 141, 166, 204, 226, 251, 273].forEach((s, i) => {
    const long = i % 3 === 1 ? 6.4 : 5.2, y = DECK + 0.62, t = 2;
    site.solid(i % 4 === 2 ? grey : hull, boat(line, s, t, y, long, 1.9));
    if (i % 2 === 0) site.solid(i % 4 === 0 ? blue : grey, tarp(line, s, t, y + 0.72, long * 0.9, 1.8));
    else {
      box(site.glazing(0x232d31), s - 0.4, s + 0.3, t - 0.45, t + 0.45, y + 0.72, y + 1.35);
      box(tyre, s - long / 2 - 0.15, s - long / 2 + 0.25, t - 0.2, t + 0.2, y + 0.2, y + 1.15);
    }
    site.beam(galvanised, line.p(s - long / 2, DECK + 0.5, t), line.p(s + long / 2 + 1.1, DECK + 0.42, t), 0.12);
    for (const side of [-0.95, 0.95]) site.beam(tyre, line.p(s - 0.8, DECK + 0.32, t + side - 0.1), line.p(s - 0.8, DECK + 0.32, t + side + 0.1), 0.62, 0.62, 'cylinder');
    const [x, z] = line.at(s, t);
    site.collide(x, z, DECK, DECK + 1.7, long, 1.9, line.yaw);
  });

  // Shore gate: chain-link leaves between posts, standing open on the south side.
  for (const t of [-HALF, -0.4, HALF]) site.beam(galvanised, line.p(20, DECK, t), line.p(20, DECK + 2.5, t), 0.12);
  site.beam(galvanised, line.p(20, DECK + 2.5, -HALF), line.p(20, DECK + 2.5, HALF), 0.1);
  for (let t = 0; t <= HALF; t += 0.17) site.beam(galvanised, line.p(20, DECK + 0.1, t), line.p(20, DECK + 2.45, t), 0.02);
  for (let s = 0; s <= 2.9; s += 0.17) site.beam(galvanised, line.p(20 + s, DECK + 0.1, -HALF + 0.3), line.p(20 + s, DECK + 2.3, -HALF + 0.3), 0.02);
  const [gx, gz] = line.at(20, HALF / 2);
  site.collide(gx, gz, DECK, DECK + 2.5, 0.15, HALF, line.yaw);
  const [px, pz] = line.at(19.9, 1.7);
  site.text('SCRIPPS PIER\nAUTHORIZED PERSONNEL ONLY', px, DECK + 1.6, pz, line.yaw - Math.PI / 2, 0.17, '#f6f6f2', undefined, '#1d4f7a');

  // Abutment into the bluff.
  box(concrete, -4, 2.5, -HALF - 0.4, HALF + 0.4, DECK - 4.5, DECK - 0.02);
  site.ramp(line.p(-4, groundAsl(...line.at(-4, 0)), 0), line.p(-0.5, DECK, 0), HALF * 2);
  return site.finish();
};

/** Index of the laboratory wall that faces the driveway (north). */
function northEdge(ring: readonly (readonly [number, number])[], line: Frame): number {
  const centre = line.at((LAB.s0 + LAB.s1) / 2, LAB.t1);
  let best = 0, nearest = Infinity;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], d = Math.hypot((a[0] + b[0]) / 2 - centre[0], (a[1] + b[1]) / 2 - centre[1]);
    if (d < nearest) { nearest = d; best = i; }
  });
  return best;
}

/** Tapered end of a pile cap. */
function haunch(line: Frame, s: number, t: number, side: 1 | -1, deck: number): THREE.BufferGeometry {
  const profile: [number, number][] = [[0, -0.5], [0, -0.75], [0.9, -1.35], [0.9, -0.5]];
  const points: number[] = [];
  const at = (a: number, [out, y]: [number, number]) => line.p(s + a, deck + y, t + side * out);
  const tri = (...v: (readonly number[])[]) => v.forEach((p) => points.push(...p));
  profile.forEach((p, i) => {
    const q = profile[(i + 1) % 4], a = at(-0.45, p), b = at(0.45, p), c = at(0.45, q), d = at(-0.45, q);
    tri(a, b, c, a, c, d, a, c, b, a, d, c);
  });
  for (const a of [-0.45, 0.45]) {
    const [p, q, r, w] = profile.map((v) => at(a, v));
    tri(p, q, r, p, r, w, p, r, q, p, w, r);
  }
  return raw(points);
}

/** Open runabout hull: pointed bow, flared sides, flat transom. */
export function boat(line: Frame, s: number, t: number, y: number, length: number, beam: number): THREE.BufferGeometry {
  const stations = [-0.5, -0.2, 0.15, 0.35, 0.5].map((f) => {
    const w = f > 0.1 ? Math.sqrt(Math.max(0, 1 - ((f - 0.1) / 0.4) ** 2)) : 1;
    return { s: s + f * length, half: beam / 2 * w, keel: 0.02 + Math.max(0, f - 0.1) * 0.9, sheer: 0.72 + Math.max(0, f) * 0.35 };
  });
  const points: number[] = [];
  const quad = (a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[]) => {
    for (const p of [a, b, c, a, c, d, a, c, b, a, d, c]) points.push(...p);
  };
  for (let i = 0; i + 1 < stations.length; i++) {
    const a = stations[i], b = stations[i + 1];
    for (const side of [-1, 1]) {
      const keelA = line.p(a.s, y + a.keel, t), keelB = line.p(b.s, y + b.keel, t);
      const chineA = line.p(a.s, y + a.keel + 0.2, t + side * a.half * 0.8), chineB = line.p(b.s, y + b.keel + 0.2, t + side * b.half * 0.8);
      const topA = line.p(a.s, y + a.sheer, t + side * a.half), topB = line.p(b.s, y + b.sheer, t + side * b.half);
      quad(keelA, keelB, chineB, chineA);
      quad(chineA, chineB, topB, topA);
      quad(line.p(a.s, y + a.sheer - 0.18, t), line.p(b.s, y + b.sheer - 0.18, t), topB, topA);
    }
  }
  const stern = stations[0];
  quad(line.p(stern.s, y + 0.02, t), line.p(stern.s, y + 0.72, t - stern.half), line.p(stern.s, y + 0.72, t), line.p(stern.s, y + 0.72, t + stern.half));
  return raw(points);
}

function tarp(line: Frame, s: number, t: number, y: number, length: number, beam: number): THREE.BufferGeometry {
  const points: number[] = [];
  const a = line.p(s - length / 2, y, t - beam / 2), b = line.p(s + length * 0.4, y, t - beam / 2), c = line.p(s + length * 0.4, y, t + beam / 2), d = line.p(s - length / 2, y, t + beam / 2);
  const e = line.p(s - length * 0.4, y + 0.55, t), f = line.p(s + length * 0.45, y + 0.4, t);
  for (const p of [a, b, f, a, f, e, a, f, b, a, e, f, c, d, e, c, e, f, c, e, d, c, f, e, a, e, d, a, d, e, b, c, f, b, f, c]) points.push(...p);
  return raw(points);
}

function raw(points: number[]): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}
