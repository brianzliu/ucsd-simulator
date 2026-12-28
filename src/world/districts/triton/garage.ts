import type { DistrictMaterials, FacadeBuilder, PlanPoint } from '../facadeKit';
import { edgesOf, orientRing } from '../facadeKit';
import { parkCars, type ParkingRow } from '../../parkedCars';
import { Frame, Site, offsetRing } from '../sio/kit';
import { doors, openStair } from '../central/shell';
import { letters, palette, run, UP } from './kit';

/** Tops of the parking decks, in world metres. The lowest level lies below the plaza. */
export const DECKS = [-0.3, 3, 6.3, 9.6] as const;
const y = (h: number) => UP + h;
/** The deck without the stair, which fills the notch at the north-west corner. */
const DECK_RING: PlanPoint[] = [[195.4, 376.4], [203, 425.6], [241, 420.4], [234, 375.4], [195.3, 375.4]];
/** Stair well: s runs north, t east. */
const WELL = new Frame(191.9, 381.7, 191 - 191.9, 375.4 - 381.7);

export const garage: FacadeBuilder = (context) => {
  const s = Site.facade(context), p = palette(s.m), ring = orientRing(DECK_RING), top = DECKS[3];
  // Solid base up to the first deck, with openings to the lower level on the alley side.
  s.walls(ring, y(DECKS[0] - 0.4), p.grey, (e) => e.normal[0] > 0.9 ? Array.from({ length: 6 }, (_, i) => ({ u0: 1.5 + i * 7.2, u1: 7.4 + i * 7.2, y0: y(-3.4), y1: y(-1.3), fill: p.black, door: true })) : [], { depth: 0.3, core: false });
  for (const h of DECKS) {
    s.prism(p.slab, ring, y(h - 0.35), y(h));
    s.deck(ring, y(h - 0.35), y(h), 1.5);
    s.band(p.grey, ring, y(h - 0.75), y(h + 0.12), -0.35, 0.37);
  }
  for (const e of edgesOf(ring)) {
    if (e.length < 3) continue;
    const n = Math.max(1, Math.round(e.length / 6.4)), stair = e.normal[0] < -0.9;
    for (let i = 0; i <= n; i++) { const u = Math.min(e.length - 0.35, Math.max(0.35, e.length * i / n)); if (stair && u > e.length - 5) continue; s.onEdge(p.grey, e, u - 0.32, u + 0.32, y(DECKS[0] - 0.5), y(top + 1.6), -0.55, 0.6); }
    // Cable rails between the columns; the west side stays open where the stair arrives.
    const [from, to] = stair ? (e.dir[1] > 0 ? [6.3, e.length] : [0, e.length - 6.3]) : [0, e.length];
    const at = (u: number, h: number): [number, number, number] => [e.a[0] + e.dir[0] * u - e.normal[0] * 0.15, y(h), e.a[1] + e.dir[1] * u - e.normal[1] * 0.15];
    for (const h of DECKS) s.rail([at(from, h), at(to, h)], p.rail, { rails: 6, spacing: 3.2, height: 1.1 });
  }
  const plaza = run([196.4, 383], [203, 425.6]);
  letters(s, 'TRITON PARKING', plaza, 5.5, y(2.68), 0.42, '#2f3437', 0.06);
  // Inner columns, the ramp walls and the lift tower.
  for (const x of [0.33, 0.66]) for (let j = 0; j < 6; j++) {
    const z = 382 + j * 7.4, w = 196 + (z - 381) * 0.155, e = 235 + (z - 382) * 0.155;
    s.box(p.grey, w + (e - w) * x, z, y(DECKS[0]), y(top - 0.3), 0.6, 0.6, 0.15, true);
  }
  s.box(p.grey, 218, 404, y(DECKS[0]), y(top + 0.95), 0.3, 22, 0.153, true);
  s.box(p.black, 219.6, 404, y(top + 0.005), y(top + 0.02), 2.6, 21, 0.153);
  s.box(p.grey, 221, 403.7, y(top - 0.3), y(top + 0.95), 0.25, 21, 0.153, true);
  for (const k of [-1, 1]) s.box(p.grey, 219.5 + k * 1.63, 403.8 + k * 10.6, y(top - 0.3), y(top + 0.95), 2.9, 0.25, 0.153, true);
  const tower = orientRing([[199.45, 400.6], [200.5, 407.4], [205.9, 406.5], [204.8, 399.8]]);
  s.walls(tower, y(12.8), p.wallTan, () => [], { depth: 0.3, core: false });
  s.prism(p.roofWhite, offsetRing(tower, -0.1), y(12.6), y(12.85));
  // Coloured lobbies by level.
  const colours = [p.grey, p.hazard, p.clay, p.sky], out = run([204.8, 399.8], [205.9, 406.5]);
  DECKS.forEach((h, i) => { s.onEdge(colours[i], run(out.b, out.a), 0.2, 6.4, y(h + 0.02), y(h + 2.7), 0.02, 0.04); doors(s, p.dark, p.glassDark, run(out.b, out.a), 3.3, y(h + 0.02), 1.8, 2.2, 0.08); });

  // Stair tower facing the plaza: a scored tan wall to the north and open flights with coloured landings.
  const wall = WELL.rect(6.3, 0, 7, 4.2);
  s.walls(wall, y(13.2), p.wallTan, () => [], { depth: 0.2, core: false });
  s.prism(p.wallTan, wall, y(13), y(13.2));
  for (let h = 0.4; h < 13; h += 1.05) s.band(p.joint, wall, y(h), y(h + 0.03), 0, 0.01);
  const rise = 1.65, steel = p.rail, base = DECKS[0];
  WELL.box(s, p.slab, -0.1, 1.35, 0, 4.3, y(base - 1.6), y(base), true, true);
  // Steps from the plaza up to the first landing.
  s.stairs(p.slab, WELL.p(-1.55, y(-0.95), 1.6), WELL.p(-0.1, y(base), 1.6), 2.6, 0.16, 0.5);
  for (const t of [0.25, 2.95]) s.rail([WELL.p(-1.55, y(-0.95), t), WELL.p(-0.1, y(base), t)], steel, { infill: 'none', collide: false, height: 0.95 });
  for (let k = 0; k < 6; k++) {
    const h = base + rise * k, up = k % 2 === 0, t = up ? 0.85 : 2.3;
    openStair(s, p.slab, steel, WELL.p(up ? 1.35 : 4.95, y(h), t), WELL.p(up ? 4.95 : 1.35, y(h + rise), t), 1.3);
    for (const side of [-0.7, 0.7]) s.rail([WELL.p(up ? 1.35 : 4.95, y(h), t + side), WELL.p(up ? 4.95 : 1.35, y(h + rise), t + side)], steel, { rails: 3, spacing: 1.4 });
    if (up) { WELL.box(s, p.slab, 4.95, 6.25, 0.1, 3.1, y(h + rise - 0.18), y(h + rise), true, true); s.rail([WELL.p(4.95, y(h + rise), 0.12), WELL.p(6.2, y(h + rise), 0.12)], steel, { rails: 3 }); }
    else { WELL.box(s, p.slab, -0.1, 1.35, 0.1, 4.6, y(h + rise - 0.18), y(h + rise), true, true); s.rail([WELL.p(1.35, y(h + rise), 0.12), WELL.p(0, y(h + rise), 0.12), WELL.p(0, y(h + rise), 4.3)], steel, { rails: 3 }); }
  }
  for (const [u, t] of [[0, 0.1], [6.2, 0.1], [0, 4.2]] as const) { const [x, z] = WELL.at(u, t); s.box(p.grey, x, z, y(-1.6), y(top + 1.1), 0.22, 0.22, WELL.yaw); }
  // Level names on panels beside the landings.
  const side = run(WELL.at(1.35, 3.25), WELL.at(6.3, 3.25)), face = run(side.a, side.b).normal[0] < 0 ? side : run(side.b, side.a);
  DECKS.forEach((h, i) => { s.onEdge(colours[i], face, 1.2, 3.8, y(h + 0.2), y(h + 2.6), 0, 0.06); letters(s, `P${i + 1}`, face, 2.5, y(h + 1.5), 0.8, '#ffffff', 0.09); });
  return s.finish();
};

/** Cars on the roof deck, in rows read from the aerial. */
const ROWS: readonly ParkingRow[] = [[235.4, 386, 239.9, 415, 1], [214.3, 411.5, 211.6, 393.5, 1], [225.6, 393, 228.6, 412.4, 1]];
export const roofCars = (materials: DistrictMaterials) => parkCars(ROWS, materials, { id: 'triton_roof_cars', area: () => '', deck: DECKS[3], full: 0.55, lamps: false, lift: () => 0.02, seed: 61 });
