/** Walls, floors, ceilings and glass of the lobby. */
import * as THREE from 'three';
import { concrete, glass, lamp, metal, plain, terrazzo, veneer } from '../finishes';
import type { Room } from '../room';
import { ATRIUM, FOURTH, LANDING, LOUNGE, MAKER, MALL, PASSAGE, ROOF, SECOND, THIRD, WEST } from './plan';

export function finishes() {
  return {
    concrete: concrete(0xb0a99c, 0.3), white: plain(0xe2ded4, 0.92), red: plain(0x74352f, 0.6), floor: terrazzo(0xa19d94), shop: plain(0x8b8a86, 0.45),
    maple: veneer(0xb8946a, 0.9), dark: plain(0x3a3e44, 0.8), black: plain(0x191b1f, 0.6), steel: metal(0xa9aeb2, 0.4), glass: glass(0xc4dbe4, 0.07), net: glass(0x20242a, 0.2), lamp: lamp(0xfff0d9, 2.4), cool: lamp(0xeef4ff, 2.2), sky: lamp(0xdfeaf6, 1.15), duct: metal(0x8f9498, 0.5),
  };
}
export type Finishes = ReturnType<typeof finishes>;

/** A wall along x or z with openings from its foot, each [from, to, height]. */
function pierced(room: Room, m: THREE.Material, along: 'x' | 'z', at: readonly [number, number], from: number, to: number, y0: number, y1: number, gaps: readonly (readonly [number, number, number])[] = []): void {
  const part = (a: number, b: number, low: number, high: number): void => { if (b - a > 0.01 && high - low > 0.01) { if (along === 'x') room.box(m, a, b, low, high, at[0], at[1], true); else room.box(m, at[0], at[1], low, high, a, b, true); } };
  let a = from;
  for (const [g0, g1, top] of gaps) { part(a, g0, y0, y1); part(g0, g1, top, y1); a = g1; }
  part(a, to, y0, y1);
}
/** A floor that climbs from y0 at x0 to y1 at x1. */
function slope(room: Room, m: THREE.Material, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number): void {
  const run = x1 - x0, rise = y1 - y0, tilt = new THREE.Matrix4().makeTranslation((x0 + x1) / 2, (y0 + y1) / 2 - 0.1, (z0 + z1) / 2).multiply(new THREE.Matrix4().makeRotationZ(Math.atan2(rise, run))).multiply(new THREE.Matrix4().makeScale(Math.hypot(run, rise) + 0.02, 0.2, z1 - z0));
  room.put(new THREE.BoxGeometry(1, 1, 1), m, tilt, false);
  room.solidAt((x0 + x1) / 2, (y0 + y1) / 2 - 0.4, (z0 + z1) / 2, Math.PI / 2, z1 - z0, 0.4, run, { walkableTop: true, rampSlopeZ: rise / run });
}
/** Window bars in front of a pane from a to b. */
function bars(room: Room, m: THREE.Material, a: readonly [number, number], b: readonly [number, number], y0: number, y1: number, columns: number, rows: readonly number[], thick = 0.06): void {
  for (let i = 0; i <= columns; i++) { const x = a[0] + (b[0] - a[0]) * i / columns, z = a[1] + (b[1] - a[1]) * i / columns; room.box(m, x - thick / 2, x + thick / 2, y0, y1, z - thick / 2, z + thick / 2); }
  for (const y of [y0, ...rows, y1]) room.wall(m, a, b, y - thick / 2, y + thick / 2, thick, false);
}

export function buildShell(room: Room, m: Finishes): void {
  const { x0, x1, z0, edge } = ATRIUM, outlook = { south: room.outlook(201.4, 3.2, -32.6), west: room.outlook(170.9, -1.4, -54.4), mall: room.outlook(251.1, 0.4, -37.9) };
  const line = (material: THREE.Material, ax: number, az: number, bx: number, bz: number, y0: number, y1: number, inward: number): void => { room.board(material, (ax + bx) / 2, (y0 + y1) / 2, (az + bz) / 2, inward, Math.hypot(bx - ax, bz - az), y1 - y0); };

  // ---- Floors ----
  room.box(m.floor, x0 - 0.2, x1 + 0.2, -0.3, 0, z0 - 0.1, 3.2, 'walk');
  room.box(m.floor, x1 + 0.2, -12.6, -0.3, 0, PASSAGE.z0, PASSAGE.z1, 'walk');
  room.box(m.floor, LOUNGE.x0 - 0.2, LOUNGE.x1 + 0.2, -0.3, 0, PASSAGE.z1, -1.5, 'walk');
  room.box(m.shop, MAKER.x0 - 0.1, MAKER.x1 + 0.1, -0.3, 0, MAKER.z0 - 0.1, MAKER.z1 + 0.2, 'walk');
  slope(room, m.floor, -12.6, MALL.x0, PASSAGE.z0, PASSAGE.z1, 0, MALL.y);
  room.box(m.floor, MALL.x0, MALL.x1 + 0.1, MALL.y - 0.3, MALL.y, MALL.z0 - 0.1, -1.7, 'walk');
  room.box(m.floor, LANDING.x0, LANDING.x1 - 0.2, -1.6, 0, LANDING.z0 - 0.1, LANDING.z1 + 0.1, 'walk');
  room.box(m.floor, -75.7, LANDING.x0, WEST.y - 0.3, WEST.y, WEST.z0 - 0.1, WEST.z1 + 0.1, 'walk');
  slope(room, m.floor, -69.5, LANDING.x0, -19.2, -17.7, WEST.y, 0);
  room.box(m.concrete, -69.5, LANDING.x0, WEST.y, WEST.y + 0.02, -17.72, -17.62);
  room.stairs(m.floor, WEST.x1, WEST.y, -14.85, Math.PI / 2, 5.1, -WEST.y);

  // ---- Atrium ----
  const door = [-48.62, -43.98] as const, high = ROOF + 0.3;
  pierced(room, m.concrete, 'z', [x0 - 0.2, x0], z0 - 0.2, 3.3, 0, high, [[-12.4, -9, PASSAGE.high]]);
  pierced(room, m.concrete, 'z', [x1, x1 + 0.2], z0 - 0.2, 3.3, 0, high, [[PASSAGE.z0, PASSAGE.z1, PASSAGE.high]]);
  pierced(room, m.concrete, 'x', [z0 - 0.2, z0], x0, x1, 0, high);
  // The south wall: solid at the foot beside the doors, glass above.
  for (const [a, b] of [[x0, door[0]], [door[1], x1]]) room.box(m.concrete, a, b, 0, 3.62, 2.62, 3.3, true);
  room.box(m.concrete, door[0], door[1], 3.34, 3.62, 2.62, 3.3);
  room.box(m.concrete, -42.47, x1, 3.62, high, 2.9, 3.3);
  room.solid(x0, x1, -0.2, high, 2.62, 3.5);
  line(outlook.south, door[0], 2.9, door[1], 2.72, 0, 3.34, Math.PI + 0.0388);
  bars(room, m.dark, [door[0], 2.88], [door[1], 2.7], 0, 3.34, 4, [2.3, 3.04]);
  line(outlook.south, -50.04, 3.41, -42.47, 3.12, 3.63, 16, Math.PI + 0.0388);
  bars(room, m.red, [-50.04, 3.37], [-42.47, 3.08], 3.63, 16, 5, Array.from({ length: 6 }, (_, i) => 3.63 + (i + 1) * 12.37 / 7), 0.055);
  for (const top of [SECOND, THIRD, FOURTH]) {
    room.box(m.floor, x0, x1, top - 0.04, top, z0, edge, 'walk');
    room.box(m.maple, x0, x1, top - 0.36, top - 0.04, z0, edge);
    room.box(m.red, x0, x1, top - 0.42, top + 0.02, edge, edge + 0.1);
    for (let x = x0 + 1.1; x < x1; x += 1.65) room.box(m.lamp, x - 0.03, x + 0.03, top - 0.375, top - 0.355, z0 + 0.5, edge - 0.5);
  }
  // Roof: maple slats with a skylight between red beams.
  room.box(m.white, x0, x1, ROOF + 0.3, ROOF + 0.4, z0, 3.3);
  for (let z = z0 + 0.15; z < 3; z += 0.3) if (z < -5.4 || z > 0.6) room.box(m.maple, x0, x1, ROOF, ROOF + 0.12, z - 0.07, z + 0.07);
  room.box(m.sky, x0 + 0.5, x1 - 0.5, ROOF + 0.24, ROOF + 0.3, -5.2, 0.4);
  for (let i = 0; i <= 5; i++) { const x = x0 + 0.3 + i * 1.64; room.box(m.red, x - 0.06, x + 0.06, ROOF - 0.18, ROOF + 0.24, -5.4, 0.6); }

  // ---- Passage, lounge and the way down to the mall ----
  const { z0: pz0, z1: pz1, high: ph } = PASSAGE;
  pierced(room, m.white, 'x', [pz1, pz1 + 0.2], x1 + 0.2, LOUNGE.x0, 0, ph + 0.4);
  pierced(room, m.white, 'x', [pz1, pz1 + 0.2], LOUNGE.x1, MALL.x0, MALL.y, ph + 0.4);
  pierced(room, m.concrete, 'x', [pz0 - 0.2, pz0], x1 + 0.2, MAKER.x0, 0, ph + 0.4);
  pierced(room, m.concrete, 'x', [pz0 - 0.2, pz0], MAKER.x1, MALL.x0, MALL.y, ph + 0.4);
  room.box(m.white, x1 + 0.2, MALL.x0, ph + 0.3, ph + 0.4, pz0, pz1);
  for (let z = pz0 + 0.12; z < pz1; z += 0.24) if (Math.abs(z + 10) > 0.35) room.box(m.maple, x1 + 0.2, MALL.x0, ph, ph + 0.11, z - 0.05, z + 0.05);
  for (let x = x1 + 1.6; x < MALL.x0 - 1; x += 3) room.box(m.lamp, x - 1.05, x + 1.05, ph + 0.02, ph + 0.1, -10.06, -9.94);
  for (const [a, b] of [[x1 + 0.2, LOUNGE.x0], [LOUNGE.x1, -12.6]]) room.box(m.dark, a, b, 0, 0.1, pz1 - 0.015, pz1);
  room.box(m.dark, WEST.x0, WEST.x1, WEST.y, WEST.y + 0.1, WEST.z1 - 0.015, WEST.z1);
  room.box(m.dark, MALL.x0, MALL.x1, MALL.y, MALL.y + 0.1, MALL.z0, MALL.z0 + 0.015);
  // Lounge, two storeys high, its glass over head height.
  const { x0: lx0, x1: lx1, z1: lz1, high: lh } = LOUNGE;
  pierced(room, m.concrete, 'z', [lx0 - 0.2, lx0], pz1 + 0.2, -1.4, 0, lh + 0.2);
  pierced(room, m.white, 'z', [lx1, lx1 + 0.2], pz1 + 0.2, -1.4, 0, lh + 0.2);
  room.box(m.concrete, lx0, lx1, 0, 2.76, lz1, -1.4, true);
  room.box(m.maple, lx0, lx1, 2.76, 2.8, lz1 - 0.12, -1.6);
  room.box(m.maple, lx0, lx1, ph + 0.11, lh + 0.2, pz1 - 0.1, pz1 + 0.05);
  room.solid(lx0, lx1, 2.7, lh, -1.75, -1.4);
  line(outlook.mall, lx0, -1.57, lx1, -1.61, 2.76, lh, Math.PI);
  bars(room, m.red, [lx0, -1.62], [lx1, -1.66], 2.8, lh, 6, [4.41, 6.07], 0.055);
  room.box(m.white, lx0, lx1, lh, lh + 0.1, pz1, -1.4);
  for (let z = pz1 + 0.7; z < lz1; z += 1.4) { room.box(m.dark, lx0, lx1, lh - 0.32, lh, z - 0.06, z + 0.06); if (z < lz1 - 1) room.box(m.lamp, lx0 + 0.8, lx1 - 0.8, lh - 0.34, lh - 0.3, z + 0.67, z + 0.73); }
  // Hall on the mall.
  const { x0: mx0, x1: mx1, z0: mz0, z1: mz1, y: my } = MALL;
  pierced(room, m.concrete, 'z', [mx0 - 0.2, mx0], pz1 + 0.2, -1.8, my, ph + 0.4);
  pierced(room, m.concrete, 'z', [mx1, mx1 + 0.2], mz0 - 0.2, -1.8, my, ph + 0.4);
  pierced(room, m.white, 'x', [mz0 - 0.2, mz0], mx0, mx1, my, ph + 0.4);
  for (const [a, b] of [[mx0, 1.08], [5.72, mx1]]) room.box(m.concrete, a, b, my, ph + 0.4, mz1, -1.8, true);
  room.box(m.concrete, 1.08, 5.72, 2.47, ph + 0.4, mz1, -1.8);
  room.solid(1.08, 5.72, my, ph, -2.25, -1.6);
  line(outlook.mall, 1.08, -2.2, 5.72, -2.24, my, 2.47, Math.PI);
  bars(room, m.dark, [1.08, -2.23], [5.72, -2.27], my, 2.47, 4, [my + 2.3, my + 3.04]);
  room.box(m.white, mx0, mx1, ph, ph + 0.1, mz0, -1.8);
  for (let x = mx0 + 0.9; x < mx1; x += 1.55) { room.box(m.maple, x - 0.42, x + 0.42, ph - 0.24, ph - 0.12, mz0 + 0.4, mz1 - 0.4); room.box(m.lamp, x + 0.72, x + 0.8, ph - 0.1, ph - 0.06, mz0 + 0.6, mz1 - 0.6); }

  // ---- West hall ----
  const { x0: wx0, z0: wz0, z1: wz1, y: wy } = WEST, wh = 2.6;
  pierced(room, m.concrete, 'x', [wz0 - 0.2, wz0], -75.7, LANDING.x1, wy, 3.4);
  pierced(room, m.white, 'x', [wz1, wz1 + 0.2], -75.7, LANDING.x0, wy, 3.4);
  pierced(room, m.concrete, 'z', [LANDING.x0 - 0.2, LANDING.x0], wz1 + 0.2, LANDING.z1, 0, 3.4);
  pierced(room, m.concrete, 'x', [LANDING.z1, LANDING.z1 + 0.2], LANDING.x0 - 0.2, LANDING.x1 - 0.2, 0, 3.4);
  pierced(room, m.white, 'z', [LANDING.x1 - 0.2, LANDING.x1], wz0, z0 - 0.2, 0, 3.4);
  room.box(m.concrete, -75.7, wx0, 2.03, 3.4, wz0, wz1);
  room.box(m.concrete, -75.7, wx0, wy, 2.03, wz0, -19.02, true); room.box(m.concrete, -75.7, wx0, wy, 2.03, -14.38, wz1, true);
  room.solid(-75.7, -75.12, wy, 3, -19.1, -14.3);
  line(outlook.west, -75.21, -19.02, -75.16, -14.38, wy, 2.03, Math.PI / 2);
  bars(room, m.dark, [-75.18, -19.02], [-75.13, -14.38], wy, 2.03, 4, [wy + 2.3, wy + 3.04]);
  room.box(m.white, -75.7, LANDING.x1, wh + 0.4, wh + 0.5, wz0, LANDING.z1);
  for (let x = wx0 + 1.2; x < LANDING.x1; x += 2.4) { room.box(m.maple, x - 0.6, x + 0.6, wh, wh + 0.1, wz0 + 0.3, x > LANDING.x0 ? LANDING.z1 - 0.3 : wz1 - 0.3); room.box(m.lamp, x + 1.16, x + 1.24, wh + 0.32, wh + 0.4, wz0 + 0.5, wz1 - 0.5); }

  // ---- Maker space: glass to the passage, services left bare overhead ----
  const { x0: kx0, x1: kx1, z0: kz0, z1: kz1 } = MAKER, gap = [-25.4, -22.9] as const;
  pierced(room, m.white, 'x', [kz0 - 0.2, kz0], kx0 - 0.2, kx1 + 0.2, 0, 3.4);
  pierced(room, m.white, 'z', [kx0 - 0.2, kx0], kz0, kz1, 0, 3.4);
  pierced(room, m.white, 'z', [kx1, kx1 + 0.2], kz0, kz1, 0, 3.4);
  room.box(m.dark, kx0, kx1, 3.36, 3.5, kz0, kz1);
  for (const [a, b] of [[kx0, gap[0]], [gap[1], kx1]] as const) {
    room.box(m.concrete, a, b, 0, 0.32, kz1, kz1 + 0.2);
    room.solid(a, b, 0, 3.4, kz1, kz1 + 0.2);
    room.box(m.glass, a, b, 0.32, 3, kz1 + 0.09, kz1 + 0.11);
    const n = Math.round((b - a) / 2.2);
    for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; room.box(m.red, x - 0.04, x + 0.04, 0, 3, kz1 + 0.04, kz1 + 0.16); }
    room.box(m.red, a, b, 2.36, 2.44, kz1 + 0.05, kz1 + 0.15);
  }
  room.box(m.red, kx0, kx1, 2.98, 3.4, kz1, kz1 + 0.2);
  for (const x of [-31.6, -24.1, -16.6]) room.box(m.concrete, x - 0.25, x + 0.25, 0, 3.4, -17.45, -16.95, true);
  for (const z of [-20.2, -14.6]) for (let x = kx0 + 2; x < kx1 - 1; x += 3.6) room.box(m.cool, x - 0.9, x + 1.1, 2.93, 2.99, z - 0.06, z + 0.06);
  for (let x = kx0 + 1; x < kx1; x += 3.6) room.box(m.cool, x, x + 2, 2.93, 2.99, -17.5, -17.38);
  room.bar(m.duct, [kx0, 3.05, -19.1], [kx1, 3.05, -19.1], 0.42, false, false); room.bar(m.duct, [kx0, 3.1, -13.3], [kx1, 3.1, -13.3], 0.3, false, false);
  for (const z of [-15.9, -18.3]) { room.box(m.steel, kx0, kx1, 3.02, 3.04, z - 0.16, z + 0.16); for (const s of [-0.16, 0.16]) room.box(m.steel, kx0, kx1, 3.02, 3.1, z + s - 0.01, z + s + 0.01); }
  for (let x = kx0 + 1.9; x < kx1; x += 3.75) room.box(m.dark, x - 0.09, x + 0.09, 3.12, 3.37, kz0, kz1);
  // Zones marked on the floor.
  for (const z of [-20.55, -15.62]) room.box(m.red, kx0 + 0.3, z < -20 ? kx1 - 0.3 : -30, 0, 0.004, z - 0.035, z + 0.035);
  room.box(m.black, -31, -25, 0, 0.012, -20.1, -19.75); room.box(m.black, -21.8, -19.6, 0, 0.012, -19.9, -19.4);
}
