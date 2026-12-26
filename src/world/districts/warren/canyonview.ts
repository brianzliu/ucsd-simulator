import { edgesOf, type FacadeBuilder, type PlanPoint } from '../facadeKit';
import { Site } from './kit';

const NORTH: PlanPoint[] = [[526.2, 33.6], [541, 31.6], [545.6, 64], [531, 66.8]];
const SOUTH: PlanPoint[] = [[525.4, 69.4], [556.6, 64.7], [558.2, 79.4], [527.6, 83.2]];

/** Two cream boxes under pool-heating collectors, joined by a slatted entrance canopy. */
export const canyonview: FacadeBuilder = (c) => {
  const s = new Site(c);
  const { b, m } = s;
  const cream = m.masonry(0xf3e7cb);
  const roof = m.masonry(0xdedacf);
  const collector = m.plain(0x23262b, 0.5, 0.2);
  const steel = m.plain(0x8d9293, 0.5, 0.4);
  const frame = m.plain(0x3c4447, 0.5, 0.3);
  const glass = m.glass(0x49626a);
  const block = (world: PlanPoint[], top: number) => {
    const ring = s.ring(world);
    const foot = s.foot(ring);
    b.prism([roof, cream], ring, foot, top);
    s.walls(ring, foot, top);
    for (const e of edgesOf(ring)) s.solid(cream, e, top - 0.1, top + 0.5, 0, e.length, 0.08);
    return ring;
  };
  const north = block(NORTH, 5.2);
  const south = block(SOUTH, 7.4);
  // Tilted black collectors, seven rows on the locker wing and a two-by-two field on the hall.
  for (let i = 0; i < 6; i++) {
    const t = 0.1 + i * 0.135;
    const [x, z] = [533.7 + 4.7 * t, 33 + 32 * t];
    s.bar(collector, [x - 6.4, 5.9, z + 0.9], [x + 6.4, 5.9, z - 0.9], 3.6, 0.12);
  }
  for (const [x, z] of [[533.3, 72.6], [549, 70.3], [534, 77.8], [549.8, 75.4]]) s.bar(collector, [x - 6.6, 8, z + 1], [x + 6.6, 8, z - 1], 4.4, 0.12);
  // Pool-side doors and high windows.
  const deck = s.face(north, 528.6, 50);
  for (let u = 3; u < deck.length - 3; u += 5.4) {
    b.onEdge(frame, deck, u, u + 1.9, 0, 2.3, 0, 0.06);
    b.onEdge(glass, deck, u + 2.6, u + 4.4, 1.6, 2.5, 0, 0.06);
  }
  const hall = s.face(south, 557.4, 72);
  b.onEdge(frame, hall, 4, 8, 0, 2.6, 0, 0.07);
  b.onEdge(glass, hall, 4.15, 7.85, 0.1, 2.45, 0.06, 0.03);
  // Slatted canopy over the front desk.
  for (const [x, z] of [[548, 57], [557, 56.4], [559, 66]]) s.bar(steel, [x, -0.5, z], [x, 3.9, z], 0.22);
  for (let i = 0; i < 15; i++) s.bar(steel, [546.8 + i * 0.85, 4 + i * 0.05, 60.4 - i * 0.05], [547.6 + i * 0.85, 4 + i * 0.05, 65.4 - i * 0.05], 0.4, 0.08);
  s.bar(steel, [546.6, 3.85, 60.6], [559, 4.5, 59.6], 0.2, 0.3);
  s.bar(steel, [547.6, 3.85, 65], [559.8, 4.5, 64.3], 0.2, 0.3);
  s.box(cream, 551.5, 56.8, -1, 3.2, 7.4, 5, 0.12);
  return s.done();
};
