import * as THREE from 'three';
import type { FacadeBuilder, FacadeEdge } from '../facadeKit';
import { orientRing } from '../facadeKit';
import { palette, surface, type Palette } from './palette';
import { bays, Site, type Rect } from './site';

/** Argo and Blake: precast window modules with angled tan side panels, above a recessed ground floor. */
function fins(s: Site, p: Palette, e: FacadeEdge, floors: readonly number[], pitch = 1.76) {
  for (let i = 0; i < floors.length - 1; i++) {
    const [y0, y1] = [floors[i], floors[i + 1]];
    s.on(p.cream, e, 0, e.length, y0, y0 + 0.62, -0.5, 0.6);
    s.on(p.cream, e, 0, e.length, y1 - 0.28, y1, -0.5, 0.42);
    s.on(p.tan, e, 0, e.length, y0 + 0.62, y0 + 0.95, -0.5, 0.12);
    for (const [u0] of bays(e.length, pitch)) {
      s.on(p.cream, e, u0, u0 + 0.16, y0 + 0.62, y1 - 0.28, -0.5, 0.56);
      s.on(p.tan, e, u0 + 0.16, u0 + 0.56, y0 + 0.62, y1 - 0.28, -0.5, 0.25);
    }
    s.on(p.cream, e, e.length - 0.16, e.length, y0 + 0.62, y1 - 0.28, -0.5, 0.56);
  }
}

/** Four bars around a courtyard with access galleries on the inside. */
function courtyardHall(s: Site, p: Palette, outer: Rect, court: Rect, ground: number, floors: readonly number[], roof: number) {
  const ring = s.faces(outer), [x0, x1, z0, z1] = outer, [c0, c1, d0, d1] = court;
  const bars: Rect[] = [[x0, x1, z0, d0], [x0, x1, d1, z1], [x0, c0, d0, d1], [c1, x1, d0, d1]];
  for (const [b0, b1, e0, e1] of bars) {
    const inset = (v: number, edge: number, by: number) => v === edge ? by : 0;
    const shrink = (by: number): Rect => [b0 + inset(b0, x0, by), b1 - inset(b1, x1, by), e0 + inset(e0, z0, by), e1 - inset(e1, z1, by)];
    s.box(p.cream, shrink(2.2), ground - 2, floors[0]);
    s.box(p.glass, shrink(0.5), floors[0], roof - 0.1);
    s.box(p.roof, shrink(0.1), roof - 0.1, roof);
    s.box(p.cream, shrink(0.1), floors[0] - 0.25, floors[0] + 0.05);
    s.solid(shrink(2.2), ground - 3, roof);
  }
  for (const side of ['n', 's', 'e', 'w'] as const) {
    fins(s, p, ring[side], floors);
    s.on(p.cream, ring[side], 0, ring[side].length, roof - 0.35, roof + 0.25, -0.5, 0.66);
    const inner = side === 'n' || side === 's' ? s.face(side === 'n' ? 's' : 'n', side === 'n' ? d0 : d1, c0, c1)
      : s.face(side === 'e' ? 'w' : 'e', side === 'e' ? c1 : c0, d0, d1);
    for (const y of floors.slice(0, -1)) {
      s.on(p.cream, inner, 0, inner.length, y - 0.2, y, 0, 1.4);
      s.on(p.frame, inner, 0, inner.length, y + 1, y + 1.06, 1.34, 0.05);
      for (const [u] of bays(inner.length, 0.6)) s.on(p.frame, inner, u, u + 0.03, y, y + 1, 1.35, 0.03);
      for (const [u] of bays(inner.length, 4)) s.on(p.dark, inner, u + 1.2, u + 2.2, y, y + 2.1, 0, 0.04);
    }
    s.on(p.cream, inner, 0, inner.length, ground - 2, roof, -0.02, 0.03);
    const under = s.faces([x0 + 2.2, x1 - 2.2, z0 + 2.2, z1 - 2.2])[side];
    for (const [u0, u1] of bays(under.length, 5.8)) s.on(p.darkGlass, under, u0 + 0.7, u1 - 0.7, ground + 0.6, floors[0] - 0.5, 0, 0.06);
    for (const [u] of [...bays(ring[side].length, 5.5), [ring[side].length - 0.5, 0]]) s.on(p.cream, ring[side], u, u + 0.5, ground - 2, floors[0], -1.2, 0.5);
  }
}

/** Argo Hall: five residential floors, roof 31.3 m (lidar). */
export const argoHall: FacadeBuilder = (context) => {
  const s = Site.of(context), p = { ...palette(context.materials), cream: surface(0xd9c9ae), tan: surface(0x9c8468) };
  courtyardHall(s, p, [-389.8, -351.4, 718, 755.8], [-378, -362.8, 728.7, 744.5], 13.8, [16.4, 19.35, 22.3, 25.25, 28.2, 31.1], 31.2);
  s.box(p.cream, [-378, -371.5, 733, 740.5], 12, 32.4);
  s.sign('Argo Hall', s.face('e', -351.4, 718, 755.8), 8, 15.9, 0.6, '#3a3a38', -2);
  return { colliders: s.finish() };
};

/** Blake Hall: two floors over a recessed ground floor, plus a set-back top storey on the east and west wings. */
export const blakeHall: FacadeBuilder = (context) => {
  const s = Site.of(context), p = palette(context.materials);
  courtyardHall(s, p, [-389.8, -351.2, 667.2, 705.3], [-378.5, -362.8, 677.8, 694.3], 13.7, [17, 20.1, 23.2], 23.3);
  for (const [x0, x1] of [[-388, -379.2], [-361.8, -353]] as const) {
    s.box(p.glass, [x0, x1, 676, 696.2], 23.3, 25.8);
    s.box(p.white, [x0 - 1.5, x1 + 1.5, 674.6, 697.6], 25.8, 26.2);
    for (const e of [s.face('w', x0, 676, 696.2), s.face('e', x1, 676, 696.2)]) {
      for (const [u] of bays(e.length, 2.5)) s.on(p.cream, e, u, u + 0.4, 23.3, 25.8, 0, 0.1);
      s.on(p.cream, e, 0, e.length, 23.3, 24.2, 0, 0.08);
    }
  }
  return { colliders: s.finish() };
};

/** Keeling long walls: `screen` is the corridor side with vertical slats, `panel` the precast room side. */
function screenWall(s: Site, p: Palette, slat: THREE.Material, e: FacadeEdge, floors: readonly number[]) {
  for (let i = 1; i < floors.length - 1; i++) {
    const [y0, y1] = [floors[i], floors[i + 1]];
    s.on(p.white, e, 0, e.length, y0 - 0.3, y0, -2, 2);
    s.on(slat, e, 0, e.length, y0 + 0.1, y0 + 1.02, -0.14, 0.03);
    s.on(slat, e, 0, e.length, y0 + 1.02, y0 + 1.1, -0.2, 0.12);
    for (const [k, [u0]] of bays(e.length, 1.25).entries()) {
      s.on(slat, e, u0, u0 + 0.06, y0, y1 - 0.3, -0.2, (k + i) % 5 < 3 ? 0.42 : 0.2);
    }
    for (const [u0] of bays(e.length, 5.2)) {
      s.on(p.dark, e, u0 + 1.4, u0 + 2.4, y0, y0 + 2.1, -2, 0.05);
      s.on(p.darkGlass, e, u0 + 3, u0 + 4.2, y0 + 0.9, y0 + 2.2, -2, 0.05);
    }
  }
}

function panelWall(s: Site, p: Palette, red: THREE.Material, e: FacadeEdge, floors: readonly number[], reds: readonly number[]) {
  const depth = 0.3;
  for (let i = 1; i < floors.length - 1; i++) {
    const [y0, y1] = [floors[i], floors[i + 1]];
    s.on(p.white, e, 0, e.length, y0 - 0.16, y0 + 0.14, -depth, depth + 0.03);
    for (const [k, [u0, u1]] of bays(e.length, 1.95).entries()) {
      if (reds.some((u) => Math.abs((u0 + u1) / 2 - u) < 2)) { // recessed red balcony stack
        s.on(red, e, u0, u1, y0, y1, -depth, 0.05);
        s.on(p.frame, e, u0, u1, y0 + 1, y0 + 1.07, -0.02, 0.06);
        for (let u = u0; u < u1; u += 0.32) s.on(p.frame, e, u, u + 0.03, y0, y0 + 1, 0, 0.03);
        continue;
      }
      // Storey-high windows step sideways from floor to floor.
      const window = (k * 2 + i * (k % 3 ? 1 : 2)) % 5 < 2;
      if (window) {
        s.on(p.precast, e, u0, u0 + 0.35, y0, y1, -depth, depth);
        s.on(p.frame, e, u0 + 0.35, u0 + 0.42, y0, y1, -depth, 0.16);
        s.on(p.frame, e, u0 + 0.35, u1, y0 + 0.9, y0 + 0.97, -depth, 0.16);
      } else s.on(k % 2 ? p.precast : p.white, e, u0 + 0.025, u1 - 0.025, y0 + 0.1, y1 - 0.1, -depth, depth);
    }
  }
}

/** Shared Keeling tower: corridor side south, room side north (KieranTimberlake, 2011). */
function keelingTower(s: Site, p: Palette, rect: Rect, floors: number[], reds: number[], name?: string) {
  const slat = surface(0x93837a), red = surface(0xa84a34), [x0, x1, z0, z1] = rect, top = floors[floors.length - 1];
  s.box(p.glass, [x0 + 0.3, x1 - 2.5, z0 + 0.3, z1 - 2.4], floors[0] - 3, top);
  s.box(p.precast, [x0 + 0.3, x1 - 2.2, z1 - 2.32, z1 - 2], floors[1], top);
  s.box(p.white, [x0, x1, z0, z1], top - 0.3, top + 0.15);
  s.box(p.roof, [x0 + 0.5, x1 - 0.5, z0 + 0.5, z1 - 0.5], top + 0.15, top + 0.2);
  screenWall(s, p, slat, s.face('s', z1, x0, x1), floors);
  panelWall(s, p, red, s.face('n', z0, x0, x1 - 2), floors, reds);
  // Open balconies wrap the east end; the west end is blank precast.
  const east = s.face('e', x1, z0, z1), west = s.face('w', x0, z0, z1 - 2);
  for (let i = 1; i < floors.length - 1; i++) {
    s.on(p.white, east, 0, east.length, floors[i] - 0.3, floors[i], -2.3, 2.3);
    s.on(slat, east, 0, east.length, floors[i] + 1.02, floors[i] + 1.1, -0.2, 0.1);
    for (const [u] of bays(east.length, 0.8)) s.on(slat, east, u, u + 0.04, floors[i], floors[i] + 1.02, -0.17, 0.04);
    s.on(p.precast, east, 0, 0.4, floors[i], floors[i + 1], -0.4, 0.4);
    s.on(p.precast, east, east.length - 0.4, east.length, floors[i], floors[i + 1], -0.4, 0.4);
  }
  s.box(p.precast, [x1 - 2.4, x1 - 2.2, z0 + 0.3, z1 - 2], floors[1], top);
  panelWall(s, p, red, west, floors, []);
  // Cast concrete base with tall slot windows.
  s.box(p.white, [x0 + 0.1, x1 - 0.6, z0 + 0.1, z1 - 0.7], floors[0] - 3, floors[0] + 0.4);
  for (const e of [s.face('s', z1 - 0.6, x0, x1 - 0.6), s.face('n', z0, x0, x1 - 0.6)]) {
    for (const [i, [u0, u1]] of bays(e.length, 6).entries()) {
      s.on(p.white, e, u0, i % 3 === 1 ? u0 + 1 : u1 - 2.4, floors[0], floors[1] - 0.2, -0.3, 0.3);
      for (let u = i % 3 === 1 ? u0 + 1.5 : u1 - 2; u < u1 - 0.3; u += 0.75) s.on(p.aluminium, e, u, u + 0.12, floors[0], floors[1] - 0.2, -0.3, 0.25);
    }
  }
  s.box(p.precast, [x0 + 14, x0 + 18, z0 + 4, z0 + 9], top, top + 2.4);
  s.box(p.solar, [x0 + 20, x1 - 5, z0 + 2.5, z0 + 6], top + 0.6, top + 0.72);
  s.box(p.solar, [x0 + 20, x1 - 5, z0 + 8.5, z0 + 12], top + 0.6, top + 0.72);
  if (name) s.sign(name, east, 1.2, floors[0] + 2.4, 1.1, '#3b3634', 0.05);
  s.solid([x0, x1 - 0.5, z0, z1 - 0.5], floors[0] - 4, top);
}

const stack = (ground: number, first: number, height: number, n: number) => [ground, ...Array.from({ length: n }, (_, i) => first + height * i)];

export const keelingNorth: FacadeBuilder = (context) => {
  const s = Site.of(context), p = palette(context.materials);
  keelingTower(s, p, [-530, -481.4, 757, 773], stack(12.6, 16.4, 3.23, 10), [12, 30]);
  return { colliders: s.finish() };
};
export const keelingSouth: FacadeBuilder = (context) => {
  const s = Site.of(context), p = palette(context.materials);
  keelingTower(s, p, [-510.6, -461.6, 825, 841], stack(12.6, 16.2, 3.4, 8), [14, 31], '3');
  return { colliders: s.finish() };
};

/** Five-storey west bar with its planted roof. */
export const keelingWest: FacadeBuilder = (context) => {
  const s = Site.of(context), p = palette(context.materials);
  const red = surface(0xa84a34), green = surface(0x6f7f45, 'lawn');
  const ring = orientRing([[-520.7, 777.6], [-508.7, 777.6], [-515.4, 815.4], [-517, 820.3], [-516.2, 849.8], [-528.8, 850], [-530, 823]]);
  const floors = [12.4, 16, 19.6, 23.2, 26.8, 30.4];
  s.prism(p.glass, ring.map(([x, z]) => [x + (x < -520 ? 0.3 : -0.3), z] as const), 9, 30.2);
  s.prism([p.roof, p.white], ring, 30.1, 30.7);
  s.prism(p.white, ring, 8, 12.9);
  for (const e of s.edges(ring)) {
    if (e.length > 8) panelWall(s, p, red, e, floors, []);
    else s.on(p.precast, e, 0, e.length, 9, 30.2, -0.3, 0.3);
    for (const [u0, u1] of bays(e.length, 5)) s.on(p.white, e, u0, u0 + (u1 - u0) * 0.35, 12.4, 16, -0.3, 0.3);
  }
  for (const [x, z, w, d] of [[-515.7, 784, 7, 8], [-517.4, 793, 7, 7], [-519.3, 802, 7, 8], [-521, 811, 7, 7], [-522.6, 829, 8, 9], [-522.6, 841, 8, 9]] as const) {
    s.turned(green, x, z, w, d, 30.7, 30.95, z < 820 ? -0.17 : 0);
  }
  s.solidRing(ring, 7, 30.5);
  return { colliders: s.finish() };
};

/** The Fleet: pairs of offset split-block towers under shed roofs. Blocks are [x0, x1, z0, z1]. */
const FLEET: Record<string, { blocks: [Rect, Rect]; ground: number; roof: number }> = {
  osm_atlantis_hall_31841606: { blocks: [[-458.8, -442.4, 802.7, 817.6], [-449.6, -434.2, 796.2, 811.9]], ground: 12.9, roof: 24.4 },
  osm_beagle_hall_31842191: { blocks: [[-479.4, -463, 779.4, 794.2], [-470.3, -454.8, 773, 788.6]], ground: 13, roof: 23.8 },
  osm_challenger_hall_31842540: { blocks: [[-451.5, -436.6, 765.7, 781.8], [-439.1, -424.9, 772.2, 785.7]], ground: 13.3, roof: 24.4 },
  osm_discovery_hall_31838973: { blocks: [[-407.1, -392, 778.5, 793.5], [-396.8, -382.4, 772.3, 787.4]], ground: 13.6, roof: 25 },
  osm_meteor_hall_31844551: { blocks: [[-386.1, -370.5, 802.2, 817.2], [-376.3, -361, 795.7, 811.3]], ground: 14.6, roof: 26.2 },
  osm_galathea_hall_31843384: { blocks: [[-414.9, -399.9, 804.1, 819.1], [-401.1, -388.9, 810.2, 825.4]], ground: 14, roof: 25.4 },
};

const fleetHall = (id: string): FacadeBuilder => (context) => {
  const { blocks, ground, roof } = FLEET[id];
  const s = Site.of(context), p = palette(context.materials);
  const block = surface(0xa18a68), rough = surface(0x8f7a5c), accent = context.materials.plain(0xb8452f, 0.65);
  const height = (roof - ground) / 4;
  for (const [index, rect] of blocks.entries()) {
    const [x0, x1, z0, z1] = rect;
    s.box(block, [x0, x1, z0 + 0.4, z1 - 0.4], ground - 2.5, roof - 0.35);
    // Shed roof: rises to the outer window wall, over a dark clerestory.
    const high = index ? z0 : z1, low = index ? z1 : z0, out = index ? -1 : 1;
    s.box(p.darkGlass, [x0 + 0.5, x1 - 0.5, Math.min(high - out * 0.5, high - out * 1), Math.max(high - out * 0.5, high - out * 1)], roof - 0.4, roof + 0.5);
    s.beam(p.concrete, [(x0 + x1) / 2, roof - 0.15, low - out * 0.7], [(x0 + x1) / 2, roof + 0.85, high + out * 1.1], x1 - x0 + 1.4, 0.24);
    for (const x of [x0, x1 - 0.4]) s.beam(block, [x + 0.2, roof - 0.75, low + out * 0.6], [x + 0.2, roof + 0.25, high - out * 0.4], 0.4, 1);
    for (const side of ['n', 's'] as const) {
      const e = s.faces(rect)[side];
      for (const [u0, u1] of bays(e.length, 5)) {
        s.on(rough, e, u0 - (u0 ? 0.25 : 0), u0 + 0.35, ground - 2.5, roof - 0.2, -0.4, 0.55);
        for (let f = 0; f < 4; f++) {
          const y = ground + f * height;
          if (u0 === 0) s.on(p.concrete, e, 0.2, e.length - 0.2, y - 0.09, y + 0.09, -0.4, 0.68);
          const w1 = u1 - 0.35, w0 = w1 - 1.9;
          s.on(accent, e, w0, w1, y + 0.1, y + 0.72, -0.42, 0.1);
          s.on(p.glass, e, w0, w1, y + 0.72, y + height - 0.45, -0.42, 0.09);
          s.on(p.aluminium, e, w0 + 0.62, w0 + 0.69, y + 0.72, y + height - 0.45, -0.36, 0.08);
          s.on(p.aluminium, e, w0 - 0.05, w0, y + 0.1, y + height - 0.45, -0.42, 0.14);
        }
      }
      s.on(rough, e, e.length - 0.4, e.length, ground - 2.5, roof - 0.2, -0.4, 0.55);
    }
    // Corner stair slot on the otherwise blank end wall.
    const end = s.faces(rect)[index ? 'e' : 'w'];
    s.on(p.glass, end, end.length / 2 - 0.8, end.length / 2 + 0.8, ground + 0.4, roof - 0.8, 0, 0.06);
    for (let f = 1; f < 4; f++) s.on(p.frame, end, end.length / 2 - 0.8, end.length / 2 + 0.8, ground + f * height - 0.1, ground + f * height + 0.1, 0.04, 0.06);
    s.solid(rect, ground - 4, roof);
  }
  const name = context.spec.name.replace(' Hall', '');
  s.sign(name, s.faces(blocks[1]).e, 2.8, ground + 2.3, 0.6, '#d8d8d4');
  return { colliders: s.finish() };
};
export const fleet: Record<string, FacadeBuilder> = Object.fromEntries(Object.keys(FLEET).map((id) => [id, fleetHall(id)]));

/** Housing, Dining and Hospitality: aqua glass screens floating over board-marked concrete. */
export const housingOffices: FacadeBuilder = (context) => {
  const s = Site.of(context), p = palette(context.materials), m = context.materials;
  const tints = [m.plain(0x5fb7b8, 0.2, 0.2), m.plain(0x3f959d, 0.2, 0.2), m.plain(0xa3cfcf, 0.2, 0.15), m.plain(0x8d8a86, 0.3, 0.2)];
  const [x0, x1, z0, z1] = [-525, -485, 721.5, 745];
  s.box(p.concrete, [x0 + 1, x1 - 2, z0 + 1, z1 - 1], 9, 17.4);
  s.box(p.darkGlass, [x0 + 3, x1 - 4, z0 + 3, z1 - 3], 17.4, 19.6);
  s.box(p.dark, [x0 + 0.8, x1 - 0.8, z0 + 0.8, z1 - 0.8], 19.5, 20);
  s.box(p.glass, [x0 + 1, x1 - 1, z0 + 1, z1 - 1], 20, 27.6);
  s.box(p.roof, [x0 + 0.6, x1 - 0.6, z0 + 0.6, z1 - 0.6], 27.6, 28.3);
  s.beam(p.white, [-501, 30, 730], [-501, 32.4, 746.5], 34, 0.5);
  s.box(p.aluminium, [-516, -487, 732, 743], 28.3, 31);
  for (const side of ['n', 's', 'e', 'w'] as const) {
    const e = s.faces([x0, x1, z0, z1])[side];
    for (const [i, [u0, u1]] of bays(e.length, 2.05).entries()) {
      for (let f = 0; f < 3; f++) s.on(tints[(i * 5 + f * 3 + (i >> 2)) % 4], e, u0 + 0.05, u1 - 0.05, 19.9 + f * 2.65, 22.5 + f * 2.65, 0, 0.05);
      s.on(p.frame, e, u0, u0 + 0.06, 19.7, 28, -0.7, 0.7);
    }
    const base = s.faces([x0 + 1, x1 - 2, z0 + 1, z1 - 1])[side];
    for (const [i, [u0, u1]] of bays(base.length, 1.6).entries()) s.on(p.concrete, base, u0, u1 - 0.12, 9, 16.6 + (i % 3) * 0.35, 0, 0.14);
  }
  s.solid([x0 + 1, x1 - 2, z0 + 1, z1 - 1], 8, 28);
  return { colliders: s.finish() };
};
