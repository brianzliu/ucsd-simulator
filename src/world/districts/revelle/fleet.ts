import * as THREE from 'three';
import type { FacadeBuilder, FacadeEdge } from '../facadeKit';
import { BASE, CORE, CORRIDOR, FLOORS, HALLS, STAIR, STOREY } from './fleetPlan';
import { blockwork, palette, surface } from './palette';
import { bays, Site, type Rect } from './site';

const fleetHall = (id: string): FacadeBuilder => (context) => {
  const { north, south, eaves, accent } = HALLS[id];
  const s = Site.of(context), p = palette(context.materials), m = context.materials;
  const block = blockwork(0xa88f6c), fin = blockwork(0x9d8462), slab = surface(0xaaa396), eave = surface(0x8f8b83), panel = m.plain(accent, 0.65);
  const curtain = m.glass(0xb4bab6, 0xffd9a0), steel = m.plain(0x9fb3bd, 0.45, 0.35), lamp = m.glass(0xf0d9a2, 0xffc060), door = m.plain(0x4c4a47, 0.6, 0.1);
  curtain.envMapIntensity = 0.2; curtain.metalness = 0; lamp.envMapIntensity = 0;
  /** The stair is on the side where the southern block stands out. */
  const west = north[0] > south[0];

  /** Rooms behind one long wall. `first` puts the windows at the start of each bay. */
  const rooms = (e: FacadeEdge, base: number, high: number, first: boolean, foot: number, seed: number) => {
    const run = bays(e.length, 4), top = base + STOREY * FLOORS;
    for (const u of [0, ...run.map(([, u1]) => u1)]) {
      const at = Math.min(Math.max(u, 0.22), e.length - 0.22);
      s.on(fin, e, at - 0.22, at + 0.22, foot, high - 0.2, -0.6, 0.95);
    }
    for (let f = 0; f <= FLOORS; f++) s.on(slab, e, 0.2, e.length - 0.2, base + f * STOREY - 0.15, base + f * STOREY + 0.02, -0.35, 0.6);
    s.on(p.darkGlass, e, 0.2, e.length - 0.2, top, high - 0.2, -0.5, 0.06);
    for (const [i, [u0, u1]] of run.entries()) {
      s.on(steel, e, (u0 + u1) / 2 - 0.03, (u0 + u1) / 2 + 0.03, top, high - 0.25, -0.46, 0.08);
      const w0 = first ? u0 + 0.24 : u1 - 2.04, w1 = w0 + 1.8, stile = first ? w0 + 1.18 : w0 + 0.62;
      for (let f = 0; f < FLOORS; f++) {
        const y = base + f * STOREY, drawn = (i * 5 + f * 3 + seed) % 4;
        s.on(panel, e, w0, w1, y + 0.02, y + 0.78, -0.35, 0.1);
        s.on(drawn ? curtain : p.glass, e, w0, stile, y + 0.84, y + STOREY - 0.15, -0.35, 0.05);
        s.on(drawn === 2 ? curtain : p.glass, e, stile, w1, y + 0.84, y + STOREY - 0.15, -0.35, 0.05);
        s.on(steel, e, w0, w1, y + 0.78, y + 0.86, -0.35, 0.13);
        for (const u of [w0 + 0.03, stile, w1 - 0.03]) s.on(steel, e, u - 0.03, u + 0.03, y + 0.02, y + STOREY - 0.15, -0.35, 0.12);
      }
    }
  };

  /** One row of rooms: a wedge with its high eave on `side`, closed by block end walls. */
  const row = (x0: number, x1: number, high: number, low: number, out: number, top: number, foot: number) => {
    // `high` and `low` are the z of the outer wall and of the corridor. The profile is extruded along x.
    const shape = new THREE.Shape([[high - out * 0.35, foot], [high - out * 0.35, top - 0.85], [high - out * 0.55, top - 0.85], [high - out * 0.55, top - 0.25], [low, top - 1.3], [low, foot]]
      .map(([z, y]) => new THREE.Vector2(-(z - context.origin.z), y - context.baseY)));
    const wedge = new THREE.ExtrudeGeometry(shape, { depth: x1 - x0, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x0 - context.origin.x, 0, 0);
    s.batch.add(new THREE.Mesh(wedge, block));
    s.beam(eave, [(x0 + x1) / 2, top - 1.22, low + out * 0.05], [(x0 + x1) / 2, top + 0.02, high + out * 1.1], x1 - x0 + 0.7, 0.2);
  };

  for (const [k, rect] of [north, south].entries()) {
    const [x0, x1, z0, z1] = rect, top = eaves[k], base = top - BASE, foot = Math.min(base, context.baseY + context.lowestGround(context.rings[0])) - 1.2;
    const middle = (z0 + z1) / 2, inner = (k === 0) === west ? 'w' : 'e', outer = inner === 'w' ? 'e' : 'w';
    // The stair takes the inner corner of the northern block, and a low service core that of the southern one.
    const near = (by: number): [number, number] => inner === 'w' ? [x0 + by, x1] : [x0, x1 - by];
    const [n0, n1] = near(k ? 0 : CORE), [s0, s1] = near(k ? CORE - 0.4 : 0);
    row(n0, n1, z0, middle - CORRIDOR, -1, top, foot);
    row(s0, s1, z1, middle + CORRIDOR, 1, top, foot);
    // Windows only where the other block, the stair and the core leave the wall free.
    const other = k ? north : south, [f0, f1] = inner === 'w' ? [other[1], x1] : [x0, other[0]];
    rooms(k ? s.face('n', z0, f0, f1) : s.face('n', z0, n0, n1), base, top, outer === 'e', foot, k);
    rooms(k ? s.face('s', z1, s0, s1) : s.face('s', z1, f0, f1), base, top, outer === 'w', foot, k + 2);
    // Corridor between the rows, ending in a tall window between two fins.
    s.box(block, [x0 + 0.5, x1 - 0.5, middle - CORRIDOR - 0.1, middle + CORRIDOR + 0.1], foot, top - 1.5);
    s.box(eave, [x0 - 0.3, x1 + 0.3, middle - CORRIDOR - 0.2, middle + CORRIDOR + 0.2], top - 1.4, top - 1.18);
    const end = s.face(outer, outer === 'e' ? x1 : x0, middle - 1.1, middle + 1.1);
    for (const u of [0, 1.9]) s.on(fin, end, u, u + 0.3, foot, top - 1.35, -0.3, 0.85);
    s.on(block, end, 0.3, 1.9, foot, base - 0.1, -0.4, 0.45);
    for (let f = 0; f < FLOORS; f++) {
      const y = base + f * STOREY, t = Math.min(y + STOREY, top - 1.4);
      s.on(p.blueSpandrel, end, 0.3, 1.9, y, y + 0.9, 0.18, 0.05);
      s.on(p.glass, end, 0.3, 1.9, y + 0.9, t, 0.18, 0.04);
      for (const h of [y, y + 0.9]) s.on(steel, end, 0.3, 1.9, h - 0.05, h + 0.05, 0.16, 0.12);
      for (const u of [0.33, 1.1, 1.87]) s.on(steel, end, u - 0.03, u + 0.03, y, t, 0.16, 0.12);
    }
    if (k) s.solid(rect, foot, top - 1);
    else {
      s.solid([n0, n1, z0, z1], foot, top - 1);
      s.solid([x0, x1, z0 + STAIR, z1], foot, top - 1);
    }
  }

  // --- Open stair ----------------------------------------------------------------------------------------------
  const base = eaves[0] - BASE, x0 = west ? north[0] : north[1] - CORE, x1 = x0 + CORE, z0 = north[2], back = z0 + STAIR, foot = base - 2.2;
  const crown = eaves[0] + 1.05;
  for (const x of [x0, x1 - 0.3]) {
    s.box(fin, [x, x + 0.3, z0 - 0.9, back + 0.1], foot, crown - 0.35);
    s.solid([x, x + 0.3, z0 - 0.9, back], foot, crown);
  }
  s.box(block, [x0, x1, back, back + 0.4], foot, crown - 0.2);
  s.solid([x0, x1, back, back + 0.4], foot, crown);
  s.beam(eave, [(x0 + x1) / 2, crown - 0.32, z0 - 1.7], [(x0 + x1) / 2, crown + 0.05, back + 0.9], CORE + 0.9, 0.2);
  const inside: [number, number] = [x0 + 0.3, x1 - 0.3], lane = (inside[1] - inside[0]) / 2, front = z0 + 1.35, turn = back - 1.25;
  const inward = west ? s.face('w', x1 - 0.3, z0 - 0.6, front) : s.face('e', x0 + 0.3, z0 - 0.6, front);
  const deck = (r: Rect, y: number, solidTo = 0.24) => { s.box(slab, r, y - solidTo, y); s.solid(r, y - 0.24, y, true); };
  const flight = (x: number, from: number, y0: number, to: number, y1: number) => {
    const steps = 8, run = (to - from) / steps, rise = (y1 - y0) / steps;
    for (let i = 0; i < steps; i++) {
      const a = from + run * i, b = a + run, y = y0 + rise * (i + 1);
      s.box(slab, [x - lane / 2 + 0.03, x + lane / 2 - 0.03, Math.min(a, b) - 0.01, Math.max(a, b) + 0.01], y - 0.26, y);
    }
    // Short pieces, so that nobody bumps a head on the flight above.
    for (let i = 0; i < 4; i++) {
      const at = (t: number): [number, number, number] => [x, y0 + (y1 - y0) * t, from + (to - from) * t];
      s.ramp(at(i / 4), at((i + 1) / 4), lane, 0.5);
    }
  };
  const [up, down] = [inside[0] + lane / 2, inside[1] - lane / 2];
  for (let f = 0; f < FLOORS; f++) {
    const y = base + f * STOREY;
    deck([...inside, z0 - 0.75, front], y, f ? 0.24 : 1.6);
    s.on(door, inward, 0.55, 1.5, y, y + 2.1, 0, 0.05);
    s.on(steel, inward, 0.47, 1.58, y + 2.1, y + 2.17, 0, 0.07);
    s.box(lamp, [(x0 + x1) / 2 - 0.35, (x0 + x1) / 2 + 0.35, back - 0.08, back], y + 2.2, y + 2.4);
    if (f) {
      s.box(p.cream, [...inside, z0 - 0.85, z0 - 0.72], y - 0.3, y + 1.05);
      s.solid([...inside, z0 - 0.85, z0 - 0.72], y - 0.24, y + 1.05);
    }
    if (f === FLOORS - 1) {
      s.rail(steel, [[(x0 + x1) / 2, y, front], [inside[0], y, front]], 1.05, 5);
      s.solid([inside[0], (x0 + x1) / 2, front - 0.05, front + 0.05], y, y + 1.05);
      break;
    }
    deck([...inside, turn, back], y + STOREY / 2);
    flight(up, front, y, turn, y + STOREY / 2);
    flight(down, turn, y + STOREY / 2, front, y + STOREY);
    s.rail(steel, [[(x0 + x1) / 2, y, front], [(x0 + x1) / 2, y + STOREY / 2, turn], [(x0 + x1) / 2, y + STOREY, front]], 0.95, 3);
  }
  // Steps from the court.
  const ground = context.baseY + context.groundAt((x0 + x1) / 2 - context.origin.x, z0 - 2.4 - context.origin.z), rise = base - ground;
  if (rise > 0.1) {
    const steps = Math.max(1, Math.round(rise / 0.16)), run = 0.32;
    for (let i = 0; i < steps; i++) s.box(slab, [inside[0], inside[1], z0 - 0.75 - run * (i + 1), z0 - 0.7], foot, base - rise * (i + 1) / (steps + 1));
    s.ramp([(x0 + x1) / 2, ground, z0 - 0.75 - run * (steps + 1)], [(x0 + x1) / 2, base, z0 - 0.75], inside[1] - inside[0], 0.6);
  }
  // The name stands in steel letters on a channel across the first landing.
  const name = s.face('n', z0 - 0.86, x0, x1), channel = base + STOREY + 0.08;
  s.on(p.frame, name, 0.2, CORE - 0.2, channel - 0.1, channel, 0.02, 0.14);
  s.sign(context.spec.name.replace(' Hall', ''), name, CORE / 2, channel + 0.24, 0.42, '#5d7385', 0.12);
  // Downpipes in the inner corner beside the stair.
  for (const d of [0.3, 0.62]) s.column(p.precast, west ? x0 - d : x1 + d, south[2] - 0.16, 0.09, foot, eaves[1] - 0.6);

  // --- Low service core, in block, with one slot window a storey ---------------------------------------------
  const cx0 = west ? south[1] - CORE + 0.4 : south[0], core: Rect = [cx0, cx0 + CORE - 0.4, north[3] - 0.2, south[3] - 0.2], low = eaves[1] - 2;
  const b1 = eaves[1] - BASE;
  s.box(block, core, foot - 0.6, low);
  s.beam(eave, [(core[0] + core[1]) / 2, low + 0.32, core[2]], [(core[0] + core[1]) / 2, low - 0.1, core[3] + 0.8], CORE + 0.3, 0.2);
  const face = s.face('s', core[3], core[0], core[1]), centre = face.length / 2;
  for (let f = 0; f < FLOORS - 1; f++) {
    s.on(p.darkGlass, face, centre - 0.3, centre + 0.3, b1 + (f + 1) * STOREY + 0.9, b1 + (f + 1) * STOREY + 2.1, 0, 0.03);
    s.on(steel, face, centre - 0.36, centre + 0.36, b1 + (f + 1) * STOREY + 0.82, b1 + (f + 1) * STOREY + 0.9, 0, 0.1);
  }
  const step = context.baseY + context.groundAt((core[0] + core[1]) / 2 - context.origin.x, core[3] + 0.8 - context.origin.z);
  s.on(door, face, centre - 0.55, centre + 0.55, step, step + 2.15, 0, 0.05);
  s.on(slab, face, centre - 0.9, centre + 0.9, step + 2.3, step + 2.42, 0, 1);
  s.solid([core[0], core[1], core[2], core[3]], foot, low);
  return { colliders: s.finish() };
};

export const fleet: Record<string, FacadeBuilder> = Object.fromEntries(Object.keys(HALLS).map((id) => [id, fleetHall(id)]));
