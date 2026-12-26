import type * as THREE from 'three';
import type { FacadeBuilder } from '../facadeKit';
import { Build, footprint, offsetRing, rect } from '../health/kit';
import { circle, Frame } from './place';

/* Michael Graves' Aventine: the Hyatt Regency, the round restaurant pavilion and the office tower. */

const colours = (b: Build) => ({
  sandstone: b.m.masonry(0xcf9478), brown: b.m.masonry(0xb8806a), buff: b.m.masonry(0xf6deb0), terracotta: b.m.masonry(0xe0a888),
  tile: b.m.masonry(0xa87c6c), white: b.m.masonry(0xf4f1ea), grey: b.m.masonry(0xb9bec4),
});

/** The hotel slab as repainted in white and grey: two glass strips a side below a segmental arch. */
export const hyatt: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p, c = colours(b), ring = footprint(context), f = new Frame(b, 1141.6, 1151.6, -0.338);
  const base = -9.5, top = 27.4, L = 45, W = 10.6, foot = b.body(c.sandstone, ring, base, { roof: p.gravel });
  for (const e of b.edges(ring)) {
    b.clad(c.brown, e, base - 0.6, base + 0.7, 0, e.length, 0.35);
    b.openings(c.sandstone, e, foot, base - 0.6, { rows: [[base - 3.9, base - 1.5]], bay: 4.2, pier: 1.9, depth: 0.25 });
    if (e.length > 4) b.on(p.glassDark, e, 1.5, e.length - 1.5, base - 3.9, base - 1.5, 0, 0.05);
  }
  b.prism(p.roofWhite, c.white, f.ring(-W, W, -L + 5, L), base, top);
  f.box(c.grey, -W - 0.6, W + 0.6, -L - 1, -L + 5.2, base, 31);
  for (const s of [1, -1]) {
    const face = s > 0 ? b.run(f.at(W, L), f.at(W, -L + 5)) : b.run(f.at(-W, -L + 5), f.at(-W, L)), mid = face.length / 2, step = 3.05, pitch = face.length / 25;
    const strips = [[5, 7], [16, 18]];
    for (const [a, z] of strips) {
      const u0 = (a + 0.5) * pitch, u1 = (z + 0.5) * pitch + pitch * 0.4;
      b.on(p.charcoal, face, u0, u1, base + 0.7, top - 1.2, 0, 0.12);
      for (let k = 0; k < 6; k++) b.on(p.glassDark, face, u0 + (u1 - u0) * k / 6 + 0.18, u0 + (u1 - u0) * (k + 1) / 6 - 0.18, base + 0.7, top - 1.3, 0, 0.17);
      for (let r = 0; r < 12; r++) b.on(p.charcoal, face, u0, u1, base + 0.7 + r * step, base + 1.55 + r * step, 0, 0.2);
    }
    for (let i = 1; i < 25; i++) {
      if (strips.some(([a, z]) => i > a - 1 && i < z + 2)) continue;
      for (let r = 0; r < 12; r++) b.on(p.glassDark, face, i * pitch - 0.85, i * pitch + 0.85, base + 1.5 + r * step, base + 3.1 + r * step, 0, 0.05);
    }
    // Loggia of small slots and the half-round window in the arch.
    for (let u = mid - 27; u <= mid + 27; u += 1.7) if (Math.abs(u - mid) > 5) b.on(p.dark, face, u - 0.4, u + 0.4, top + 0.2, Math.min(top + 2.4, top + 9.4 * (1 - ((u - mid) / 36) ** 2) - 0.4), -1, 0.08);
    b.wall(p.glassGreen, face, () => top + 0.1, (u) => top + 0.1 + Math.sqrt(Math.max(0, 25 - (u - mid) ** 2)), -1, 0.1, 16, mid - 5, mid + 5);
    for (const o of [-2.5, 0, 2.5]) b.on(c.grey, face, mid + o - 0.12, mid + o + 0.12, top, top + 4.4, -1, 0.2);
    b.sign('HYATT', face, mid, top + 7, 1.6, '#f4f4f0', -0.7, '700 96px Arial, sans-serif');
  }
  const long = b.run(f.at(W - 1, L), f.at(W - 1, -L + 5)), half = long.length / 2;
  b.wall(c.grey, long, () => top - 0.2, (u) => top + 10 * (1 - ((u - half) / 37) ** 2), -2 * W + 2, 2 * W - 2, 28, half - 36.6, half + 36.6);
  for (const e of f.walls(-W, W, -L + 5, L)) b.clad(c.white, e, top - 0.3, top + 0.9, 0, e.length, 0.15);
  // Entrance portico on the west side of the podium.
  const door = b.face(ring, 1081, 1164), u = door.length / 2, g = b.ground(...b.at(door, u, 3) as [number, number]);
  b.on(c.brown, door, u - 9, u + 9, g + 5, g + 6.2, 0, 7);
  for (const o of [-8, -3, 3, 8]) { const [x, z] = b.at(door, u + o, 6); b.cylinder(c.sandstone, x, z, g - 0.4, g + 5, 0.6); b.collide(x, z, g, g + 3, 1.1, 1.1); }
  b.doors(door, u, g, 5, 2.8, 0.3);
  return b.done();
};

/** Round restaurant pavilion: a drum, an open colonnade and a flat disc of a roof. */
export const rotunda: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p, c = colours(b), x = 1076, z = 1127, foot = -21;
  const drum = circle(x, z, 15.4, 32);
  b.prism(p.gravel, c.sandstone, drum, foot, -4.6);
  b.blockRing(drum, foot, -2);
  b.prism(c.terracotta, c.terracotta, circle(x, z, 17.6, 32), -1.2, 0.2, [circle(x, z, 11, 32).reverse()]);
  b.prism(c.brown, c.brown, circle(x, z, 16, 32), -5.4, -4.6, [circle(x, z, 13.4, 32).reverse()]);
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2, px = x + Math.cos(a) * 14.4, pz = z + Math.sin(a) * 14.4;
    b.box(c.terracotta, px, pz, -4.6, -1.2, 1.6, 1.1, Math.PI / 2 - a);
    if (i % 2) continue;
    const wx = x + Math.cos(a) * 15.3, wz = z + Math.sin(a) * 15.3, g = b.ground(x + Math.cos(a) * 17, z + Math.sin(a) * 17);
    b.box(p.glassDark, wx, wz, Math.max(g + 0.6, -17.6), -7.4, 2.6, 0.4, Math.PI / 2 - a);
    b.box(p.frame, wx, wz, -12.6, -12.4, 2.6, 0.5, Math.PI / 2 - a);
  }
  // Square portals towards the pool and the hotel court.
  for (const [px, pz, yaw] of [[1077, 1110.4, 0], [1096.4, 1135, 1.2], [1070.6, 1144, -0.38]] as const) {
    const g = b.ground(px, pz);
    b.mass(c.brown, px, pz, g - 1, -7.6, 8.4, 4, yaw);
    b.box(p.glassDark, px, pz, g, g + 4.4, 4.4, 4.2, yaw);
    b.box(c.terracotta, px, pz, -7.6, -6.8, 9.2, 4.8, yaw);
  }
  return b.done();
};

/** Bays of glass between square piers, floor bands behind them. */
function grid(b: Build, wall: THREE.Material, e: Parameters<Build['openings']>[1], y0: number, y1: number, rows: Array<[number, number]>, bay: number, pier: number) {
  b.openings(wall, e, y0, y1, { rows, bay, pier, depth: 0.55, frame: b.p.charcoal, lites: 3 });
  for (const [sill, head] of rows) for (let y = sill + 4.1; y < head - 1; y += 4.1) b.on(b.p.charcoal, e, 0, e.length, y - 0.5, y + 0.1, 0, 0.12);
}

export const aventineOffice: FacadeBuilder = (context) => {
  const b = new Build(context), p = b.p, c = colours(b), ring = footprint(context), foot = b.body(c.sandstone, ring, -9, { roof: p.gravel });
  for (const e of b.edges(ring)) if (e.length > 6) {
    b.clad(c.brown, e, -9.5, -8.4, 0, e.length, 0.4);
    for (let u = 4; u < e.length - 3; u += 8) b.on(p.glassDark, e, u - 1.4, u + 1.4, -13.4, -11, 0, 0.06);
  }
  // Eight-storey block: tall buff bays, a top storey of shorter ones and a deep red cornice.
  const block = rect(1013, 1126.9, 67, 31.6, -0.01);
  b.prism(p.gravel, p.glassNavy, block, -9, 16.4);
  for (const e of b.edges(block)) {
    grid(b, c.buff, e, -8.4, 16.4, [[-6.6, 8.2], [10.4, 14.4]], 7.8, 2.1);
    b.clad(c.brown, e, 16.4, 17.4, 0, e.length, 1.5);
    b.clad(c.terracotta, e, 8.7, 9.2, 0, e.length, 0.75);
    b.uprights(c.terracotta, e, -6.6, 8.2, 7.8, 0.5, 0.2, 0.55, 1, e.length - 1);
  }
  b.plant(c.buff, rect(1015, 1128, 30, 8, -0.01), 16.4, 4.6);
  // Tower with punched windows, glazed centre bays and a two-step hipped roof.
  const tower: [number, number][] = [[971, 1131], [1000, 1136], [993, 1167], [965, 1161]];
  b.prism(c.terracotta, c.terracotta, tower, foot, 42);
  for (const e of b.edges(tower)) {
    const mid = e.length / 2;
    for (let r = 0; r < 14; r++) {
      const y = -10 + r * 3.72;
      for (let k = 0; k < 11; k++) {
        const u = e.length * (k + 0.5) / 11;
        if (Math.abs(u - mid) < 4.6 && r < 13) continue;
        b.on(p.glassNavy, e, u - 0.7, u + 0.7, y, y + 1.6, 0, 0.05);
      }
    }
    b.on(p.glassNavy, e, mid - 4.4, mid + 4.4, -12, 37, 0, 0.06);
    for (let r = 0; r < 13; r++) b.on(c.buff, e, mid - 4.4, mid + 4.4, -8 + r * 3.72 - 0.9, -8 + r * 3.72, 0, 0.16);
    b.uprights(c.terracotta, e, -12, 37, 2.2, 0.35, 0.22, 0, mid - 4.4, mid + 4.4);
    b.on(c.buff, e, mid - 5.6, mid + 5.6, 37, 38, 0, 0.5);
  }
  const eave = offsetRing(tower, 2.4), step = offsetRing(tower, -5.4), upper = offsetRing(tower, -4.2), crown = offsetRing(tower, -12);
  b.prism(c.brown, c.brown, eave, 41.6, 42.1);
  b.skirt(c.tile, eave, step, 42.1, 45);
  b.prism(c.terracotta, c.terracotta, step, 44, 46.4);
  b.skirt(c.tile, upper, crown, 46.4, 49);
  b.prism(c.tile, c.tile, crown, 48.6, 49);
  // Drum on the corner.
  const [x, z] = [959, 1145];
  b.cylinder(c.terracotta, x, z, foot, 37.4, 8.4, 8.4, 32);
  b.cylinder(c.brown, x, z, 37.4, 38.5, 9.8, 9.8, 32);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2, px = x + Math.cos(a) * 8.36, pz = z + Math.sin(a) * 8.36;
    if (Math.hypot(px - 981, pz - 1149) < 15) continue;
    for (let r = 0; r < 12; r++) b.box(p.glassNavy, px, pz, -6 + r * 3.72, -3.7 + r * 3.72, 1.7, 0.16, Math.PI / 2 - a);
    b.box(p.glassNavy, px, pz, -14, -8, 2.1, 0.16, Math.PI / 2 - a);
  }
  const door = b.face(ring, 1022, 1144), u = door.length * 0.55, g = b.ground(...b.at(door, u, 2) as [number, number]);
  b.on(c.brown, door, u - 6, u + 6, g + 4.2, g + 5.2, 0, 3.4);
  b.doors(door, u, g, 4.2, 2.8, 0.3);
  b.sign('AVENTINE', door, u, g + 6.2, 0.9, '#f0e2c8', 0.42, '600 96px Georgia, serif');
  return b.done();
};

/** Pool terrace, tennis court and the long garden wall between the pavilion and La Jolla Village Drive. */
export function aventineGarden(b: Build) {
  const p = b.p, c = colours(b), wall = b.run([1012, 1072], [1106, 1072]);
  for (let i = 0; i < 16; i++) {
    const u0 = wall.length * i / 16, u1 = wall.length * (i + 1) / 16, y = Math.max(b.ground(...b.at(wall, u0, -2) as [number, number]), b.ground(...b.at(wall, u1, 2) as [number, number]));
    const low = Math.min(b.ground(...b.at(wall, u0, 2) as [number, number]), b.ground(...b.at(wall, u1, -2) as [number, number]));
    b.on(c.sandstone, wall, u0, u1, low - 0.8, y + 1.1, -0.3, 0.6);
    b.on(c.brown, wall, u0, u1, y + 1.1, y + 1.3, -0.4, 0.8);
    b.block(wall, low - 0.8, y + 1.3, u0, u1);
  }
  const g = b.ground(1077, 1091);
  b.prism(p.paving, p.concretePale, [[1062, 1080], [1093, 1080], [1093, 1103], [1062, 1103]], g - 1.4, g + 0.12);
  b.prism(b.m.plain(0x3f9fc0, 0.2, 0.1), p.white, circle(1077.5, 1091.5, 8.2, 24), g, g + 0.18);
  for (let i = 0; i < 10; i++) { const x = 1064.5 + i * 2.9, z = i % 2 ? 1081.8 : 1101.4; b.box(p.white, x, z, g + 0.3, g + 0.45, 0.7, 1.9); }
  for (const x of [1064, 1070, 1084, 1090]) for (const z of [1080.6, 1102.4]) { b.box(p.white, x, z, g, g + 2.5, 0.12, 0.12); if (z < 1090) { b.cylinder(p.white, x, z + 1.4, g + 2.4, g + 3.4, 2, 0.05, 4); } }
}
