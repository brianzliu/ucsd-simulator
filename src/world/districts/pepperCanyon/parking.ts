import { edgesOf, orientRing, type FacadeBuilder } from '../facadeKit';
import { lowest, offsetRing, Site } from '../sio/kit';
import { UP } from './shared';

/** Rooftop solar canopies [x, z, along, across] traced from the orthophoto. */
const CANOPIES: [number, number, number, number][] = [
  [351.1, 361, 11.2, 7.6], [363, 359, 11.2, 7.6],
  [357.5, 373.3, 11.3, 10.8], [376, 370, 11.3, 10.8], [360.3, 389.5, 11.3, 10.8], [378.7, 386.4, 11.3, 10.8],
  [363, 405.9, 11.3, 10.8], [381.5, 402.7, 11.3, 10.8], [365.8, 422.2, 11.3, 10.8], [384.4, 419.2, 11.3, 10.8],
  [392.6, 361.7, 7.5, 11], [394.9, 378.2, 7.5, 11], [397.3, 394.7, 7.5, 11], [400.6, 411.1, 7.5, 11], [404, 427.7, 7.5, 11],
];

/** Gilman Parking Structure (Rob Wellington Quigley): lidar deck levels behind basket-woven aluminium screens. */
export const gilmanParking: FacadeBuilder = (context) => {
  const s = Site.facade(context), { m } = s;
  const concrete = s.tone(0xada79b), deck = s.tone(0xb7b2a6), shade = m.plain(0x2b2c2c, 0.95), weave = m.plain(0xa39d90, 0.5, 0.35), post = m.plain(0x74777a, 0.5, 0.5);
  const solar = m.plain(0x2a3038, 0.35, 0.3), steel = m.plain(0x9a9ea0, 0.5, 0.5), opening = m.plain(0x141515, 1);
  const ring = orientRing([[336.3, 359.9], [379.7, 352.3], [380.5, 356.7], [393.5, 354.3], [407.1, 431.7], [401.3, 432.8], [402.1, 436.7], [383.5, 439.9], [350.4, 434.3], [349.6, 429.7], [346, 430.3], [340.3, 410.4], [334.6, 373.6]]);
  const foot = lowest(ring) - 0.9, floor = UP - 6.5, LEVELS = 7, RISE = 3.2, top = floor + (LEVELS - 1) * RISE;
  s.prism(shade, offsetRing(ring, -6), foot, top - 0.4);
  for (let i = 0; i < LEVELS; i++) s.prism(deck, offsetRing(ring, -0.1), floor + i * RISE - 0.32, floor + i * RISE);
  s.band(concrete, ring, foot, floor + 0.9, -0.25, 0.3);
  s.collideRing(ring, foot, top + 1.1);
  for (const e of edgesOf(ring)) {
    for (let i = 1; i < LEVELS; i++) s.onEdge(concrete, e, 0, e.length, floor + i * RISE - 0.45, floor + i * RISE + 0.1, -0.2, 0.25);
    const n = Math.max(1, Math.round(e.length / 3.1)), pitch = e.length / n;
    const entry = e.length > 30 && e.normal[1] > 0.5;
    for (let b = 0; b < n; b++) {
      if (b % 3 === 0) s.onEdge(concrete, e, b * pitch - 0.3, b * pitch + 0.3, foot, top + 1, -0.7, 0.6);
      s.onEdge(post, e, b * pitch - 0.05, b * pitch + 0.05, floor + 0.9, top + 1.15, 0.05, 0.28);
      if (entry && b > 1 && b < 5) { s.onEdge(opening, e, b * pitch, (b + 1) * pitch, floor - 1, floor + 2.6, 0.02, 0.06); }
      for (let i = 0; i < LEVELS; i++) for (let k = 0; k < 4; k++) {
        const y = floor + i * RISE + 0.2 + k * 0.62;
        if (y > top + 1 || (i === 0 && (k < 1 || entry)) || (k === 0 && (i === 2 || i === 3))) continue;
        s.onEdge(weave, e, b * pitch, (b + 1) * pitch, y, y + 0.54, (b + k + i) % 2 ? 0.06 : 0.24, 0.05);
      }
    }
    if (entry) s.text('PARKING', e.a[0] + e.dir[0] * pitch * 3.5 + e.normal[0] * 0.4, floor + 3.4, e.a[1] + e.dir[1] * pitch * 3.5 + e.normal[1] * 0.4, e.yaw, 1.25, '#f4f4f0', '600 100px Helvetica, Arial, sans-serif');
  }
  for (const [x, z, w, d] of CANOPIES) {
    const yaw = 0.165;
    s.box(solar, x, z, top + 3.3, top + 3.42, w, d, yaw);
    for (const k of [-0.36, 0, 0.36]) s.box(steel, x + Math.sin(yaw) * d * k, z + Math.cos(yaw) * d * k, top + 3.08, top + 3.3, w * 0.98, 0.16, yaw);
    for (const k of [-0.28, 0.28]) s.box(steel, x + Math.sin(yaw) * d * k, z + Math.cos(yaw) * d * k, top, top + 3.1, 0.35, 0.35, yaw);
  }
  // Planted tiers step down to Russell Lane on the west.
  const planting = s.ground('mulch', 0x5f7a3c);
  for (const [x, height] of [[343.3, 8.9], [339.9, 4.8]] as const) {
    s.box(concrete, x, 393, UP - 8.5, UP + height, 3.4, 66, 0.115, true);
    s.box(planting, x, 393, UP + height, UP + height + 0.5, 2.7, 65, 0.115);
  }
  // Stair and lift tower at the south-west corner.
  s.box(concrete, 349, 424.5, foot, top + 3.4, 4.4, 5.6, 0.165, true);
  return s.finish();
};
