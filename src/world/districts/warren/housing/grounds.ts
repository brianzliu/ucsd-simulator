import type { DistrictMaterials, PlanPoint } from '../../facadeKit';
import { groundAsl, Site, type Vec3 } from '../../sio/kit';

/*
 * The open ground between Warren's halls, traced on the aerial: the amphitheatre and its three stairs down to the
 * Canyon Vista plaza, two sand courts on the green, tables, umbrellas, bike racks and the Douglas courtyard.
 * Heights come from the terrain. World metres; heights above sea level.
 */
const PLAZA = 98.21, UPPER = 102.0;
const CENTRE: PlanPoint = [433, -320];

const NETS: [PlanPoint, PlanPoint][] = [[[468.2, -314.3], [460.5, -306.3]], [[480.7, -286.3], [488.5, -294]]];
const PICNIC: PlanPoint[] = [[457, -304], [448.2, -297.5], [449.3, -290.9], [446.9, -289.5], [447, -286.9], [472.8, -292.5], [476.7, -267.4], [452, -264.4]];
const UMBRELLAS: [x: number, z: number, color: number][] = [
  [432.5, -326.9, 0x2f4fb5], [434.8, -328, 0x2f4fb5], [429.2, -323.4, 0x2f4fb5], [434.9, -331, 0x54575a], [469.2, -293.3, 0xc6352f], [431.5, -292.5, 0xc6352f], [425.8, -286.8, 0xc6352f],
];

export function buildHousingGrounds(m: DistrictMaterials) {
  const s = Site.ground('warren_housing', m);
  const concrete = s.tone(0xd9d4c8), tread = s.tone(0xc4bfb2), tier = s.tone(0xaaa598), slate = s.tone(0x5b605c);
  const steel = m.plain(0x9ca2a4, 0.45, 0.5), dark = m.plain(0x2b2d2f, 0.6, 0.2), timber = m.plain(0xa9713d, 0.8), white = m.plain(0xf0efe9, 0.7), stone = s.tone(0xa99c86), orange = m.plain(0xd8683a, 0.6);

  /** Steps along a line, a slate cheek wall in blocks on each side. */
  const flight = (line: readonly PlanPoint[], width: number | ((t: number) => number), low: number, high: number, cheeks = true) => {
    const lengths = line.slice(1).map(([x, z], i) => Math.hypot(x - line[i][0], z - line[i][1])), total = lengths.reduce((a, b) => a + b, 0);
    const place = (d: number) => {
      let i = 0;
      while (i < lengths.length - 1 && d > lengths[i]) d -= lengths[i++];
      const [ax, az] = line[i], [bx, bz] = line[i + 1], t = d / lengths[i];
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, yaw: Math.atan2(-(bz - az), bx - ax) };
    };
    const steps = Math.round((high - low) / 0.165), run = total / steps, wide = typeof width === 'function' ? width : () => width;
    for (let i = 0; i < steps; i++) {
      const { x, z, yaw } = place((i + 0.5) * run), y = low + (high - low) * (i + 1) / steps;
      s.box(tread, x, z, y - 0.9, y, run + 0.12, wide((i + 0.5) / steps), yaw, true, true);
    }
    if (!cheeks) return;
    const blocks = Math.round(total / 1.15);
    for (let i = 0; i < blocks; i++) {
      const { x, z, yaw } = place((i + 0.5) * total / blocks), y = low + (high - low) * (i + 1) / blocks + 0.62, half = wide((i + 0.5) / blocks) / 2 + 0.22;
      for (const side of [-1, 1]) s.box(slate, x + Math.sin(yaw) * half * side, z + Math.cos(yaw) * half * side, y - 1.9, y, total / blocks + 0.06, 0.44, yaw, true, true);
    }
  };

  // From the upper walk straight to the marketplace doors, with rails.
  const turn = 45.39 * Math.PI / 180;
  const grid = (u: number, v: number): PlanPoint => [408.32 + u * Math.cos(turn) - v * Math.sin(turn), -308.63 + u * Math.sin(turn) + v * Math.cos(turn)];
  const rest = PLAZA + 2.55;
  flight([grid(11, -15), grid(15.2, -15)], 4.4, PLAZA, rest);
  { const [x, z] = grid(16.4, -15); s.box(tread, x, z, rest - 0.9, rest, 2.5, 4.4, -turn, true, true); }
  flight([grid(17.6, -15), grid(20.2, -15)], 4.4, rest, UPPER);
  for (const v of [-17, -13]) for (const [a, b, y0, y1] of [[11, 15.2, PLAZA, rest], [17.6, 20.2, rest, UPPER]] as const) {
    const p = (u: number, y: number): Vec3 => { const [x, z] = grid(u, v); return [x, y, z]; };
    s.beam(steel, p(a, y0 + 0.95), p(b, y1 + 0.95), 0.05);
    for (const t of [0.05, 0.5, 0.95]) s.beam(steel, p(a + (b - a) * t, y0 + (y1 - y0) * t), p(a + (b - a) * t, y0 + (y1 - y0) * t + 0.95), 0.05);
  }
  // Fan-shaped stair to the east walk, and the curved one to the north-east.
  flight([[437, -321], [446.4, -322.2]], (t) => 1.6 + 3 * t, PLAZA, UPPER);
  flight([[439.4, -337.2], [443.6, -335.8], [447.6, -332.6]], 3.4, PLAZA, UPPER);

  // Seating: two banks of seven tiers around the corner of the plaza, a walk between them.
  for (let r = 0; r < 14; r++) {
    const radius = 4.6 + r * 0.6 + (r > 6 ? 0.9 : 0), depth = r === 6 ? 1.55 : 0.64, y = Math.min(UPPER + 0.05, PLAZA + 0.2 + (UPPER - PLAZA) * (r + 1) / 14), mid = radius + depth / 2;
    const parts = 7 + Math.floor(r / 2), from = 0.16, to = 1.62;
    for (let i = 0; i < parts; i++) {
      const a = from + (to - from) * (i + 0.5) / parts;
      const [px, pz] = [CENTRE[0] + Math.cos(a) * mid, CENTRE[1] + Math.sin(a) * mid];
      if (-(px - 408.32) * Math.sin(turn) + (pz + 308.63) * Math.cos(turn) > -18.1) continue;
      s.box(r % 2 ? tier : concrete, CENTRE[0] + Math.cos(a) * mid, CENTRE[1] + Math.sin(a) * mid, y - 0.7, y, depth, (to - from) / parts * (radius + depth) + 0.02, -a, true, true);
    }
    // The tiers run on straight to the marketplace stair.
    const [x0, z0] = [CENTRE[0] + Math.cos(to) * mid, CENTRE[1] + Math.sin(to) * mid], v = -(x0 - 408.32) * Math.sin(turn) + (z0 + 308.63) * Math.cos(turn), length = -17.6 - v;
    if (length > 0.3) { const [cx, cz] = [x0 - Math.sin(turn) * length / 2, z0 + Math.cos(turn) * length / 2]; s.box(r % 2 ? tier : concrete, cx, cz, y - 0.7, y, depth * 1.1, length + 0.3, -turn, true, true); }
  }

  // The sand itself is part of the land cover.
  for (const net of NETS) {
    const [[ax, az], [bx, bz]] = net, g = groundAsl((ax + bx) / 2, (az + bz) / 2), n = 14;
    for (const [x, z] of net) { s.column(steel, x, z, g - 0.4, g + 2.5, 0.11, true); }
    for (const y of [1.45, 2.42]) s.beam(white, [ax, g + y, az], [bx, g + y, bz], 0.03, 0.06);
    for (const y of [1.7, 1.95, 2.18]) s.beam(dark, [ax, g + y, az], [bx, g + y, bz], 0.012);
    for (let i = 1; i < n * 2; i++) { const t = i / n / 2, x = ax + (bx - ax) * t, z = az + (bz - az) * t; s.beam(dark, [x, g + 1.45, z], [x, g + 2.4, z], 0.012); }
  }

  // Square timber tables with four benches.
  PICNIC.forEach(([x, z], i) => {
    const g = groundAsl(x, z), yaw = i * 0.7;
    s.box(timber, x, z, g + 0.7, g + 0.77, 1.15, 1.15, yaw);
    s.box(dark, x, z, g - 0.05, g + 0.7, 0.14, 0.14, yaw);
    for (let k = 0; k < 4; k++) { const a = yaw + k * Math.PI / 2; s.box(timber, x + Math.sin(a) * 0.95, z + Math.cos(a) * 0.95, g + 0.38, g + 0.44, 1.2, 0.3, a); s.box(dark, x + Math.sin(a) * 0.95, z + Math.cos(a) * 0.95, g - 0.05, g + 0.38, 0.1, 0.1, a); }
    s.collide(x, z, g, g + 0.77, 1.3, 1.3, yaw);
  });
  for (const [x, z, color] of UMBRELLAS) {
    const g = groundAsl(x, z), cloth = m.plain(color, 0.8), rim = (i: number): Vec3 => [x + Math.cos(i * Math.PI / 4) * 1.35, g + 2.2, z + Math.sin(i * Math.PI / 4) * 1.35];
    s.column(steel, x, z, g, g + 2.72, 0.06);
    s.faces(cloth, Array.from({ length: 8 }, (_, i) => [rim(i), rim(i + 1), [x, g + 2.75, z] as Vec3]));
    s.column(white, x, z, g + 0.7, g + 0.75, 1.0);
    for (let k = 0; k < 3; k++) { const a = k * 2.1 + x; s.box(orange, x + Math.cos(a) * 0.95, z + Math.sin(a) * 0.95, g + 0.42, g + 0.47, 0.42, 0.42, -a); s.box(orange, x + Math.cos(a) * 1.15, z + Math.sin(a) * 1.15, g + 0.47, g + 0.86, 0.04, 0.42, -a); }
    s.collide(x, z, g, g + 0.75, 0.9, 0.9);
  }

  const wall = (a: PlanPoint, b: PlanPoint, height = 0.45) => {
    const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, g = Math.min(groundAsl(...a), groundAsl(...b));
    s.box(concrete, x, z, g - 0.4, g + height, Math.hypot(b[0] - a[0], b[1] - a[1]), 0.5, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), true, true);
  };
  wall([478.4, -309.4], [480.6, -311.6]);
  wall([484.6, -307.3], [488.7, -311.7]);
  wall([492.2, -293.2], [494.4, -290.8]);
  const racks = (from: PlanPoint, to: PlanPoint, count: number) => {
    const yaw = Math.atan2(-(to[1] - from[1]), to[0] - from[0]);
    for (let i = 0; i < count; i++) {
      const t = count > 1 ? i / (count - 1) : 0, x = from[0] + (to[0] - from[0]) * t, z = from[1] + (to[1] - from[1]) * t, g = groundAsl(x, z), dx = Math.sin(yaw) * 0.32, dz = Math.cos(yaw) * 0.32;
      s.beam(steel, [x - dx, g - 0.05, z - dz], [x - dx, g + 0.8, z - dz], 0.05); s.beam(steel, [x + dx, g - 0.05, z + dz], [x + dx, g + 0.8, z + dz], 0.05);
      s.beam(steel, [x - dx, g + 0.8, z - dz], [x + dx, g + 0.8, z + dz], 0.05);
    }
  };
  racks([445.6, -331.2], [446.6, -326.4], 7);
  racks([454.2, -320], [458.6, -324.6], 7);

  // Douglas courtyard: racks under the gallery, a pebble swale with boulders and a slatted bench.
  const court = 44.18 * Math.PI / 180, at = (u: number, v: number): PlanPoint => [395.14 + u * Math.cos(court) - v * Math.sin(court), -245.64 + u * Math.sin(court) + v * Math.cos(court)];
  racks(at(9.4, -12.4), at(14.6, -12.4), 7);
  s.drape(s.ground('earth', 0xa39782), [at(10, -16.2), at(15, -15), at(19.6, -16.6), at(20, -19.6), at(16, -20.4), at(11, -19.2)], 0.05, 1.5);
  for (const [u, v, r] of [[11.4, -17.4, 0.42], [13.2, -18.6, 0.55], [15.4, -16.4, 0.36], [17, -19.2, 0.5], [18.7, -17.6, 0.4], [14.4, -17.3, 0.3]]) {
    const [x, z] = at(u, v), g = groundAsl(x, z);
    s.loft(stone, [{ at: [x - r * 1.3, g + 0.1, z], r: r * 0.35 }, { at: [x - r * 0.6, g + 0.15, z], r: r * 0.85, flat: 0.8 }, { at: [x + r * 0.4, g + 0.17, z], r, flat: 0.75 }, { at: [x + r * 1.25, g + 0.08, z], r: r * 0.4 }], 7);
  }
  { const [x, z] = at(18.4, -21.6), g = groundAsl(x, z); s.box(white, x, z, g - 0.1, g + 0.38, 2.6, 0.4, -court); s.box(timber, x, z, g + 0.38, g + 0.46, 3.4, 0.62, -court); s.collide(x, z, g, g + 0.46, 3.4, 0.62, -court, true); }

  const { colliders = [] } = s.finish();
  const group = s.batch.finish();
  group.name = 'warren_housing_grounds';
  return { group, colliders };

}
