import type { FacadeBuilder, PlanPoint } from '../facadeKit';
import { orientRing } from '../facadeKit';
import { palette, surface } from './palette';
import { bays, insetRing, Site, type Rect } from './site';

/** Deterministic 0..1 value so irregular facade patterns never change between loads. */
const noise = (i: number, j = 0) => { const v = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453; return v - Math.floor(v); };

/** Pacific Hall: round-ended pink stucco bar with blue awnings, tall service spine and white east loggia. */
export const pacificHall: FacadeBuilder = (context) => {
  const s = Site.of(context), p = palette(context.materials);
  const stucco = surface(0xd2c0b2), awning = context.materials.plain(0x6fa3cc, 0.45, 0.1), aqua = context.materials.plain(0x7fc4c4, 0.3, 0.1);
  const arc = (cx: number, from: number, to: number): PlanPoint[] => Array.from({ length: 7 }, (_, i) => {
    const a = from + (to - from) * i / 6;
    return [cx + 11.8 * Math.cos(a), 583.2 + 11.8 * Math.sin(a)];
  });
  const bar = orientRing([...arc(-392.3, 0, Math.PI / 2), ...arc(-461.4, Math.PI / 2, Math.PI), [-473.2, 577], [-380.5, 577]]);
  const floors = [11.5, 16.3, 21.1, 25.8, 30.6, 35.4, 40.2];
  s.prism(p.darkGlass, insetRing(bar, 0.4), 9.5, 40);
  s.prism([p.roof, stucco], bar, 39.9, 40.3);
  s.prism(stucco, bar, 8, 12);
  for (const e of s.edges(bar)) {
    const mid = (e.a[1] + e.b[1]) / 2;
    if (mid < 582) { if (e.length > 20) continue; s.on(stucco, e, 0, e.length, 8, 40.2, -0.4, 0.4); continue; }
    const curved = e.length < 5;
    s.punched(e, floors, { wall: stucco, pitch: curved ? e.length : 4.9, width: curved ? e.length - 0.5 : 3.3, sill: 1.15, head: 1.35, depth: 0.4, mullion: p.frame, lights: curved ? 2 : 3 });
    for (const [u0, u1] of bays(e.length, curved ? e.length : 4.9)) {
      for (const y of floors.slice(0, 6)) {
        const u = (u0 + u1) / 2, half = curved ? (u1 - u0) / 2 : 1.75;
        const point = (out: number, h: number): [number, number, number] => [e.a[0] + e.dir[0] * u + e.normal[0] * out, h, e.a[1] + e.dir[1] * u + e.normal[1] * out];
        s.beam(awning, point(0, y + 3.65), point(1.15, y + 3), half * 2, 0.05);
      }
    }
  }
  // North laboratory bar.
  const lab: Rect = [-450.8, -388.3, 561.5, 577];
  s.box(p.darkGlass, [lab[0] + 0.4, lab[1] - 0.4, lab[2] + 0.4, lab[3]], 8, 39.8);
  s.box(p.roof, lab, 39.7, 40.1);
  for (const side of ['n', 'w'] as const) s.punched(s.faces(lab)[side], [7, ...floors], { wall: stucco, pitch: 5.2, width: 3.4, sill: 1.2, head: 1.3, depth: 0.4, mullion: p.frame, lights: 3 });
  s.box(stucco, [lab[1] - 0.4, lab[1], lab[2], lab[3]], 8, 40.1);
  s.on(p.darkGlass, s.faces(lab).e, lab[3] - lab[2] - 4.2, lab[3] - lab[2] - 1, 33, 36.2, 0, 0.06);
  // Service spine: solid slab end with the full-height stair window on the east.
  s.box(stucco, [-467, -381.5, 575.4, 582.4], 8, 43);
  s.box(p.aluminium, [-452, -396, 576.4, 581.4], 43, 44);
  s.box(stucco, [-396, -379.6, 575, 582.8], 8, 45.4);
  const stair = s.face('e', -379.6, 575, 582.8);
  s.on(p.darkGlass, stair, 5.3, 7.1, 14, 41.5, 0, 0.08);
  for (let y = 14; y < 41.5; y += 1.7) s.on(p.frame, stair, 5.3, 7.1, y, y + 0.08, 0.05, 0.08);
  // White frame wing over a two-level open loggia.
  const wing: Rect = [-394.4, -381, 544, 572.2];
  s.box(p.white, wing, 21, 31.5);
  s.box(p.roof, [wing[0] + 0.4, wing[1] - 0.4, wing[2] + 0.4, wing[3] - 0.4], 31.5, 31.55);
  s.box(p.concrete, [wing[0], wing[1] + 0.3, wing[2], wing[3]], 9, 12.95);
  s.box(p.white, [wing[0], wing[1], wing[2], wing[3]], 16.9, 17.4);
  s.box(stucco, [wing[0] + 0.5, wing[0] + 6, wing[2] + 7, wing[3]], 12.9, 21);
  for (const e of [s.faces(wing).e, s.faces(wing).n, s.faces(wing).w]) {
    for (const [u0, u1] of bays(e.length, 5.6)) {
      s.on(p.white, e, u0, u0 + 1, 10, 21.2, -1, 1);
      if (u1 > e.length - 0.1) s.on(p.white, e, u1 - 1, u1, 10, 21.2, -1, 1);
      s.on(p.white, e, u0, u1, 16.9, 18.6, -0.35, 0.35);
      for (const y of [22.3, 27]) {
        const [w0, w1] = [u0 + 1.2, u1 - 0.75];
        s.on(p.frame, e, w0, w1, y, y + 2.9, 0, 0.03);
        s.on(p.blueSpandrel, e, w0 + 0.05, w1 - 1.75, y + 0.05, y + 2.85, 0.03, 0.04);
        for (let k = 1; k < 5; k++) s.on(p.white, e, w0, w1 - 1.75, y + k * 0.58, y + k * 0.58 + 0.04, 0.05, 0.03);
        s.on(p.white, e, w1 - 1.7, w1 - 0.05, y, y + 0.7, 0.03, 0.05);
        s.on(aqua, e, w1 - 1.7, w1 - 0.05, y + 0.75, y + 2.85, 0.03, 0.05);
      }
    }
  }
  for (let i = 0; i < 6; i++) { // steps up to the loggia
    s.box(p.concrete, [-380.7, -378.9 + i * 0.34, 545, 571.5], 11, 12.8 - i * 0.15);
    s.solid([-380.7, -378.9 + i * 0.34, 545, 571.5], 11, 12.8 - i * 0.15, true);
  }
  s.box(p.white, [-403, -394.4, 545, 549], 26, 30.6);
  for (const x of [-402.4, -395.4]) s.box(p.white, [x, x + 0.8, 546, 548], 11, 26);

  s.solidRing(bar, 7, 40);
  s.solid(lab, 6, 40);
  s.solid([-396, -379.6, 575, 582.8], 8, 45);
  s.solid([wing[0], wing[1] + 0.3, wing[2], wing[3]], 9, 12.95, true);
  s.solid([wing[0] + 0.5, wing[0] + 6, wing[2] + 7, wing[3]], 12.9, 21);
  s.solid(wing, 21, 31.5);
  for (const [u] of [...bays(28.2, 5.6), [27.2, 0]]) s.solid([wing[1] - 1, wing[1], wing[2] + u, wing[2] + u + 1], 12.9, 17);
  return { colliders: s.finish() };
};

/** Natural Sciences Building. Massing from lidar and aerial; no usable photograph, so the skin is a plain concrete frame. */
export const naturalSciences: FacadeBuilder = (context) => {
  const s = Site.of(context), p = palette(context.materials);
  const north: Rect = [-500, -433.6, 635.8, 662.6], south: Rect = [-498, -471.6, 662.6, 698];
  const floors = [11.9, 16.5, 21.1, 25.7, 30.3, 34.9];
  for (const r of [north, south]) {
    s.box(p.glass, [r[0] + 0.45, r[1] - 0.45, r[2] + 0.45, r[3] - 0.45], 9, 34.8);
    s.box(p.concrete, r, 9, 12.2);
    s.box(p.concrete, r, 34.6, 35.1);
    s.box(p.roof, [r[0] + 3, r[1] - 3, r[2] + 3, r[3] - 3], 35.1, 38.2);
    for (const side of ['n', 's', 'e', 'w'] as const) {
      const e = s.faces(r)[side];
      if ((r === south && side === 'n')) continue;
      s.punched(e, floors, { wall: p.concrete, pitch: 6.6, width: 5.5, sill: 1.05, head: 0.75, depth: 0.45, mullion: p.frame, lights: 4 });
      s.on(p.concrete, e, 0, e.length, 35, 39.3, -0.35, 0.35); // plant screen parapet
      for (const [u] of bays(e.length, 6.6)) s.on(p.precast, e, u, u + 0.5, 11, 39.3, 0, 0.14);
    }
  }
  s.box(p.aluminium, [-489.5, -481, 640, 697], 38, 42);
  s.box(p.aluminium, [-466, -441, 646, 656], 38, 42);
  s.box(p.concrete, [-489.8, -485, 630.8, 640.2], 9, 43.4);
  s.on(p.darkGlass, s.face('n', 630.8, -489.8, -485), 1.4, 3.4, 13, 41, 0, 0.06);
  // Entrance in the inner corner, matching the existing door.
  s.box(p.white, [-471.6, -464, 662.6, 667], 15.3, 15.7);
  s.on(p.darkGlass, s.face('s', 662.6, -471.6, -464), 1, 6.6, 12.2, 15.2, 0, 0.08);
  s.solid(north, 8, 39);
  s.solid(south, 8, 39);
  s.solid([-489.8, -485, 630.8, 636], 8, 43);
  return { colliders: s.finish() };
};

/** Tata Hall (CO Architects, 2018): fin-and-glass long walls, glass box ends and the lime lecture hall. */
export const tataHall: FacadeBuilder = (context) => {
  const s = Site.of(context), p = palette(context.materials), m = context.materials;
  const lime = m.plain(0xa9c526, 0.6), fin = m.plain(0xb7b4b1, 0.45, 0.35), finDark = m.plain(0x8d8886, 0.5, 0.35);
  const [x0, x1, z0, z1] = [-408, -323.4, 514, 535.4];
  const floors = [11.3, 22, 27.4, 32.7, 38.3];
  const lobby = -333.5, west = -397.5;

  s.box(p.glass, [x0 + 0.3, x1 - 0.3, z0 + 0.5, z1 - 0.5], 27.4, 38.2);
  s.box(p.glass, [west, x1 - 0.3, z0 + 0.5, z1 - 0.5], 21.8, 27.4);
  s.box(p.glass, [west, lobby, z0 + 0.5, z1 - 0.5], 8, 22);
  s.box(p.darkGlass, [lobby, -326.4, z0 + 2, z1 - 3], 9, 21.6);
  s.box(p.white, [lobby, x1, z0, z1], 21.5, 22.2);
  s.box(p.white, [x0, x1, z0, z1], 38.2, 38.7);
  s.box(p.white, [x0, west + 0.5, z0, z1], 26.9, 27.5);
  s.box(p.aluminium, [-404, -335, 517.5, 531.5], 38.7, 42.2);
  for (let x = -403.5; x < -335; x += 1.2) s.on(p.roof, s.face('s', 531.5, x, x + 0.3), 0, 0.3, 38.7, 42.2, 0, 0.05);

  for (const e of [s.face('s', z1, x0, x1), s.face('n', z0, x0, x1)]) {
    const xAt = (u: number) => e.a[0] + e.dir[0] * u;
    for (const [i, [u0, u1]] of bays(e.length, 1.15).entries()) {
      const x = xAt((u0 + u1) / 2);
      for (let f = 0; f < 4; f++) {
        if (x > lobby && f === 0 || x < west && f < 2) continue;
        // Clusters of solid fins alternate with clear glass, shifting slightly by floor.
        const solid = 0.5 + 0.5 * Math.sin(i * 0.42 + f * 0.5) + (noise(i, f) - 0.5) * 0.7 > 0.52;
        if (solid) {
          s.on(fin, e, u0, u1 - 0.06, floors[f], floors[f + 1], -0.45, 0.12);
          s.on(finDark, e, u0 + 0.42, u0 + 0.62, floors[f], floors[f + 1], -0.33, 0.3);
        }
        s.on(fin, e, u0 - 0.06, u0 + 0.06, floors[f], floors[f + 1], -0.45, 0.42);
      }
    }
    for (const y of floors.slice(1, 4)) s.on(p.white, e, y < 27 ? (e.normal[1] > 0 ? 10.5 : 0) : 0, y < 27 && e.normal[1] < 0 ? e.length - 10.5 : e.length, y - 0.22, y + 0.22, -0.3, 0.5);
  }
  for (const [e, first] of [[s.face('e', x1, z0, z1), 1], [s.face('w', x0, z0, z1), 2]] as const) {
    for (let f = first; f < 4; f++) {
      s.ribbon(e, floors[f] + 0.2, floors[f + 1] - 0.1, p.blueSpandrel, 0.95, p.aluminium, 1.6, -0.3);
      s.on(p.white, e, 0, e.length, floors[f] - 0.2, floors[f] + 0.2, -0.3, 0.42);
      s.on(p.blueSpandrel, e, 0, e.length, floors[f + 1] - 1.1, floors[f + 1] - 0.1, -0.3, 0.05);
    }
  }
  const eastLobby = s.face('e', -326.4, z0 + 2, z1 - 3);
  for (const [u] of bays(eastLobby.length, 1.9)) s.on(p.frame, eastLobby, u, u + 0.08, 11, 21.5, 0, 0.12);
  s.on(p.frame, eastLobby, 0, eastLobby.length, 15, 15.12, 0, 0.12);
  const lettered = s.face('e', x1 - 1.5, z0, z1);
  s.sign('TATA HALL', lettered, 11, 21, 0.9, '#e8e8e6');
  s.sign('TATA HALL', s.face('s', z1 - 1.6, west, -385), 6, 21.1, 0.8, '#e8e8e6', 0.1);

  // Upper-level entrance porch at the head of the campus ramp, cut into the south-west corner.
  s.box(p.concrete, [-397.5, -384, z1 - 0.4, z1 + 0.2], 16.2, 16.6);
  s.on(p.dark, s.face('s', z1, -397.4, -385), 0, 12.4, 16.6, 21.7, -0.4, 0.2);
  s.on(p.darkGlass, s.face('s', z1, -397.4, -385), 3, 9.4, 16.6, 19.6, -0.2, 0.06);

  // West end: glazed podium, terrace and round columns under the overhanging laboratories.
  s.box(p.darkGlass, [x0 + 0.5, west, z0 + 1, z1 - 1], 8, 16.4);
  s.box(p.white, [x0, west, z0 + 0.4, z1 - 0.4], 16.4, 16.8);
  s.box(p.white, [x0 + 1.5, west, z0 + 2.4, z1 - 2.4], 21.6, 21.95);
  const podium = s.face('w', x0 + 0.5, z0 + 1, z1 - 1);
  for (const [u] of bays(podium.length, 1.8)) s.on(p.aluminium, podium, u, u + 0.08, 9.6, 16.4, 0, 0.1);
  for (const z of [517, 522.2, 527.4, 532.6]) for (const x of [-406.4, -399.6]) s.column(p.concrete, x, z, 0.42, 8, 27);
  s.rail(p.aluminium, [[west, 16.8, z1 - 0.6], [x0 + 0.2, 16.8, z1 - 0.6], [x0 + 0.2, 16.8, z0 + 0.6], [west, 16.8, z0 + 0.6]], 1.1, 3);

  // Lecture hall box: lime ribbed metal over cast concrete.
  s.box(p.concrete, [-401, -387.4, 498, z0 + 0.5], 7.5, 15.4);
  s.box(lime, [-401.6, -387, 496.6, z0 + 0.4], 15.4, 21.6);
  const hall = s.face('w', -401.6, 496.6, z0 + 0.4);
  for (let u = 0.3; u < hall.length; u += 0.6) s.on(lime, hall, u, u + 0.12, 15.4, 21.6, 0, 0.07);
  for (const u of [4.2, 6.6, 9]) s.on(p.aluminium, hall, u, u + 0.7, 15.6, 21.4, 0.05, 0.05);
  s.sign('TATA HALL', hall, 14.4, 20.8, 0.55, '#f3f5ea', 0.1);

  // Glazed bridge from the fifth floor to Pacific Hall.
  s.box(p.glass, [-391.6, -388.8, z1, 544.2], 28.2, 30.6);
  s.box(p.aluminium, [-391.8, -388.6, z1, 544.2], 27.8, 28.2);
  s.box(p.aluminium, [-391.8, -388.6, z1, 544.2], 30.6, 30.9);

  s.solid([west, lobby, z0 + 0.4, z1 - 0.4], 8, 38);
  s.solid([lobby, -326.4, z0 + 2, z1 - 3], 8, 21.5);
  s.solid([x0, x1, z0, z1], 22, 38.5);
  s.solid([x0 + 0.5, west, z0 + 1, z1 - 1], 8, 16.6);
  s.solid([-401.6, -387, 496.6, z0 + 0.4], 7, 21.6);
  return { colliders: s.finish() };
};

