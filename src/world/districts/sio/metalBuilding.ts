import * as THREE from 'three';
import type { FacadeEdge, PlanPoint } from '../facadeKit';
import { edgesOf } from '../facadeKit';
import type { Frame, Site, Vec3 } from './kit';
import { groundAsl, lowest } from './kit';

/*
 * Pre-engineered metal buildings, generated from the numbers one can read off a photograph and an aerial: the roof
 * section, the panel width, the bay of the frames and a list of what hangs on each wall. `s` runs along the
 * building and `t` across it, both in the building's `Frame`. Heights are metres above sea level.
 */

/** Something on a wall. `at` is the position of its middle along the wall: s on a long side, t on an end. */
export interface Fitting {
  kind: 'roller' | 'door' | 'louvre' | 'window';
  at: number;
  w?: number; h?: number;
  /** Height of its foot over the floor. */
  y?: number;
}
/** Section of a roof: points across the building, from the lowest t to the highest. */
export type Section = readonly (readonly [t: number, y: number])[];

export interface Skin {
  /** One wall colour in slightly different batches, as panels fade. */
  wall: readonly THREE.Material[];
  trim: THREE.Material; roof: THREE.Material; rooflight: THREE.Material;
  steel: THREE.Material; leaf: THREE.Material; door: THREE.Material; dark: THREE.Material; /** Seen in the joints between the panels. */ core: THREE.Material; lamp: THREE.Material;
}

export interface MetalBuilding {
  frame: Frame;
  /** Outer faces of the walls. */
  s0: number; s1: number; t0: number; t1: number;
  floor: number;
  /** Top of the roof sheet, eaves included. */
  roof: Section;
  /** How far the roof runs past the end walls. */
  over: number;
  /** Width of the panels on the walls and of the sheets on the roof. */
  panel: number; rib: number;
  /** Distance between frames, which carry the overhangs. */
  bay: number;
  fittings: Partial<Record<Side, readonly Fitting[]>>;
  /** Translucent sheets and ridge vents, as s, t and length along the slope or ridge. */
  rooflights?: readonly (readonly [s: number, t: number, length: number])[];
  vents?: readonly (readonly [s: number, t: number, length: number])[];
  gutters?: readonly number[];
}
/** The walls at t0, t1, s0 and s1. */
export type Side = 'low' | 'high' | 'start' | 'end';

/** Same number for the same place, so a building looks alike on every visit. */
export const seeded = (x: number, z: number, k = 0) => { const n = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return n - Math.floor(n); };

export function heightAt(section: Section, t: number): number {
  for (let i = 0; i + 1 < section.length; i++) {
    const [a, ya] = section[i], [b, yb] = section[i + 1];
    if (t <= b || i === section.length - 2) return ya + (yb - ya) * (t - a) / (b - a);
  }
  return section[0][1];
}

const DEPTH = 0.22, SHEET = 0.14;

/** Upright solid with a section across the frame, from s0 to s1. */
export function extrude(site: Site, material: THREE.Material, frame: Frame, s0: number, s1: number, outline: readonly PlanPoint[]) {
  const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([t, y]) => new THREE.Vector2(-t, y))), { depth: s1 - s0, bevelEnabled: false });
  const origin = frame.p(s0, 0, 0), along = frame.p(s0 + 1, 0, 0), across = frame.p(s0, 0, 1);
  const axis = (p: Vec3, sign: number) => new THREE.Vector3((p[0] - origin[0]) * sign, 0, (p[2] - origin[2]) * sign);
  geometry.applyMatrix4(new THREE.Matrix4().makeBasis(axis(across, -1), new THREE.Vector3(0, 1, 0), axis(along, 1)).setPosition(...origin));
  site.solid(material, geometry);
}

/** Wall panels standing proud of a dark core, cut round each opening, with open joints between them. */
function cladding(site: Site, skin: Skin, edge: FacadeEdge, foot: number, head: (u: number) => number, panel: number,
  holes: readonly { u0: number; u1: number; y0: number; y1: number }[]) {
  const count = Math.max(1, Math.round(edge.length / panel)), width = edge.length / count;
  for (let i = 0; i < count; i++) {
    const a = width * i, b = a + width, cuts = [a, b, ...holes.flatMap((h) => [h.u0, h.u1]).filter((u) => u > a + 0.02 && u < b - 0.02)].sort((p, q) => p - q);
    const tone = skin.wall[Math.floor(seeded(edge.a[0] + i, edge.a[1]) * skin.wall.length)];
    for (let k = 0; k + 1 < cuts.length; k++) {
      const u0 = cuts[k] + (k ? 0 : 0.012), u1 = cuts[k + 1] - (k + 2 < cuts.length ? 0 : 0.012), middle = (u0 + u1) / 2;
      let y = foot;
      for (const hole of holes.filter((h) => h.u0 < middle && h.u1 > middle).sort((p, q) => p.y0 - q.y0)) {
        site.onEdge(tone, edge, u0, u1, y, hole.y0, -DEPTH, DEPTH);
        y = hole.y1;
      }
      site.onEdge(tone, edge, u0, u1, y, Math.min(head(u0), head(u1)), -DEPTH, DEPTH);
    }
  }
}

function fitOut(site: Site, skin: Skin, edge: FacadeEdge, kind: Fitting['kind'], u0: number, u1: number, y0: number, y1: number) {
  const on = (m: THREE.Material, a: number, b: number, c: number, d: number, out: number, deep: number) => site.onEdge(m, edge, a, b, c, d, out, deep);
  const back = -DEPTH;
  const surround = (size: number, sill = true) => {
    for (const [a, b] of [[u0, u0 + size], [u1 - size, u1]]) on(skin.trim, a, b, y0, y1, back, DEPTH + 0.05);
    on(skin.trim, u0, u1, y1 - size, y1, back, DEPTH + 0.05);
    if (sill) on(skin.trim, u0, u1, y0, y0 + size, back, DEPTH + 0.05);
  };
  if (kind === 'roller') {
    surround(0.1, false);
    const slats = Math.round((y1 - y0 - 0.1) / 0.17);
    for (let i = 0; i < slats; i++) on(skin.leaf, u0 + 0.1, u1 - 0.1, y0 + 0.17 * i + 0.006, y0 + 0.17 * i + 0.155, back, 0.05 + 0.015 * (i % 2));
    on(skin.steel, u0 + 0.1, u1 - 0.1, y0, y0 + 0.1, back, 0.09);
    // Box of the rolled door, and the chain beside it.
    on(skin.leaf, u0 - 0.06, u1 + 0.06, y1, y1 + 0.42, 0, 0.3);
    on(skin.steel, u1 + 0.1, u1 + 0.13, y0 + 0.9, y1, 0.02, 0.03);
  } else if (kind === 'door') {
    surround(0.06, false);
    on(skin.door, u0 + 0.06, u1 - 0.06, y0, y1 - 0.06, back, 0.07);
    on(skin.steel, u0 + 0.12, u1 - 0.12, y0 + 0.04, y0 + 0.28, back + 0.07, 0.012);
    on(skin.steel, u1 - 0.22, u1 - 0.12, y0 + 0.98, y0 + 1.03, back + 0.07, 0.07);
    on(skin.trim, u0 - 0.1, u1 + 0.1, y1, y1 + 0.05, 0, 0.4);
  } else if (kind === 'louvre') {
    surround(0.05);
    for (let y = y0 + 0.08; y < y1 - 0.08; y += 0.11) on(skin.dark, u0 + 0.05, u1 - 0.05, y, y + 0.035, back + 0.04, 0.14);
  } else {
    surround(0.055);
    on(site.glazing(), u0 + 0.05, u1 - 0.05, y0 + 0.05, y1 - 0.05, back, 0.03);
    on(skin.trim, (u0 + u1) / 2 - 0.025, (u0 + u1) / 2 + 0.025, y0, y1, back, 0.08);
  }
  if (kind === 'roller' || kind === 'door') wallLamp(site, skin, edge, (u0 + u1) / 2, y1 + (kind === 'roller' ? 0.75 : 0.35));
}

/** Shoebox lamp that throws its light down the wall. */
export function wallLamp(site: Site, skin: Pick<Skin, 'steel' | 'lamp'>, edge: FacadeEdge, u: number, y: number) {
  site.onEdge(skin.steel, edge, u - 0.16, u + 0.16, y, y + 0.16, 0.02, 0.26);
  site.onEdge(skin.lamp, edge, u - 0.12, u + 0.12, y - 0.02, y, 0.05, 0.18);
}

type Edge2 = readonly [t: number, y: number];
/** Plane of roof sheet between two eaves or ridges, from s0 to s1. Its seams are in the material, because modelled ones shimmer from the air. */
export function roofSheet(site: Site, skin: Skin, frame: Frame, s0: number, s1: number, [ta, ya]: Edge2, [tb, yb]: Edge2) {
  site.slab(skin.roof, [frame.p(s0, ya, ta), frame.p(s1, ya, ta), frame.p(s1, yb, tb), frame.p(s0, yb, tb)], SHEET, skin.trim);
  for (const s of [s0, s1]) site.beam(skin.trim, frame.p(s, ya - 0.09, ta), frame.p(s, yb - 0.09, tb), 0.07, 0.3);
}

/** Tapered rafters at every frame and purlins across them, seen from below an overhang. */
export function rafters(site: Site, skin: Skin, frame: Frame, s0: number, s1: number, [wall, high]: Edge2, [eave, low]: Edge2, bay: number) {
  const bays = Math.round((s1 - s0) / bay), at = (t: number) => high + (low - high) * (t - wall) / (eave - wall) - SHEET;
  for (let i = 0; i <= bays; i++) {
    const s = s0 + 0.12 + (s1 - s0 - 0.24) * i / bays;
    site.beam(skin.trim, frame.p(s, at(wall) - 0.32, wall), frame.p(s, at(eave) - 0.17, eave), 0.13, 0.26);
  }
  const rows = Math.max(1, Math.round(Math.abs(eave - wall) / 1.45));
  for (let i = 1; i <= rows; i++) { const t = wall + (eave - wall) * (i - 0.4) / rows; site.beam(skin.steel, frame.p(s0 + 0.1, at(t) - 0.08, t), frame.p(s1 - 0.1, at(t) - 0.08, t), 0.06, 0.15); }
}

const SIDES: Record<Side, [s: number, t: number]> = { low: [0, -1], high: [0, 1], start: [-1, 0], end: [1, 0] };

/** Wall of a building by name, with a converter from its own coordinate to metres along the edge. */
export function sideOf(b: Pick<MetalBuilding, 'frame' | 's0' | 's1' | 't0' | 't1'>, side: Side) {
  const [s, t] = SIDES[side], o = b.frame.at(0, 0), p = b.frame.at(s, t), n = [p[0] - o[0], p[1] - o[1]];
  const edge = edgesOf(b.frame.rect(b.s0, b.t0, b.s1, b.t1)).reduce((best, e) => e.normal[0] * n[0] + e.normal[1] * n[1] > best.normal[0] * n[0] + best.normal[1] * n[1] ? e : best);
  const long = s === 0, fixed = side === 'low' ? b.t0 : side === 'high' ? b.t1 : side === 'start' ? b.s0 : b.s1;
  const along = (at: number) => { const [x, z] = long ? b.frame.at(at, fixed) : b.frame.at(fixed, at); return (x - edge.a[0]) * edge.dir[0] + (z - edge.a[1]) * edge.dir[1]; };
  const flip = along(1) < along(0), zero = along(0);
  return { edge, along, back: (u: number) => flip ? zero - u : u - zero };
}

export function metalBuilding(site: Site, skin: Skin, b: MetalBuilding) {
  const { frame, s0, s1, t0, t1, roof } = b, ring = frame.rect(s0, t0, s1, t1), foot = lowest(ring) - 0.7;
  const under = (t: number) => heightAt(roof, t) - SHEET, inside = roof.filter(([t]) => t > t0 + DEPTH && t < t1 - DEPTH);
  const core: PlanPoint[] = [[t0 + DEPTH, foot], [t1 - DEPTH, foot], [t1 - DEPTH, under(t1 - DEPTH)], ...[...inside].reverse().map(([t, y]): PlanPoint => [t, y - SHEET]), [t0 + DEPTH, under(t0 + DEPTH)]];
  extrude(site, skin.core, frame, s0 + DEPTH, s1 - DEPTH, core);
  site.collideRing(ring, foot, Math.min(under(t0), under(t1)));

  for (const side of ['low', 'high', 'start', 'end'] as const) {
    const { edge, along, back } = sideOf(b, side), long = side === 'low' || side === 'high';
    const head = (u: number) => long ? under(side === 'low' ? t0 : t1) : under(back(u));
    const holes = (b.fittings[side] ?? []).map(({ kind, at, ...f }) => {
      const usual = { roller: [3.6, 3.7, 0], door: [1.05, 2.15, 0], louvre: [1.9, 1.3, 3.6], window: [1.5, 1.1, 1.1] }[kind];
      const w = f.w ?? usual[0], h = f.h ?? usual[1], u = along(at), y = b.floor + (f.y ?? usual[2]);
      return { kind, u0: u - w / 2, u1: u + w / 2, y0: y, y1: Math.min(y + h, head(u - w / 2) - 0.12, head(u + w / 2) - 0.12) };
    });
    cladding(site, skin, edge, foot, head, b.panel, holes);
    for (const h of holes) fitOut(site, skin, edge, h.kind, h.u0, h.u1, h.y0, h.y1);
    for (const u of [0.05, edge.length - 0.05]) site.onEdge(skin.trim, edge, u - 0.05, u + 0.05, foot, head(u) - 0.02, 0, 0.03);
  }

  // Roof: one sheet per slope with raised seams, folded edges and a fascia all round.
  const [a0, a1] = [s0 - b.over, s1 + b.over];
  for (let i = 0; i + 1 < roof.length; i++) roofSheet(site, skin, frame, a0, a1, roof[i], roof[i + 1]);
  for (const [t, y] of [roof[0], roof[roof.length - 1]]) site.beam(skin.trim, frame.p(a0, y - 0.1, t), frame.p(a1, y - 0.1, t), 0.09, 0.28);
  const bays = Math.round((s1 - s0) / b.bay);
  for (const [wall, eave] of [[t0, roof[0][0]], [t1, roof[roof.length - 1][0]]]) if (Math.abs(eave - wall) > 1.2) rafters(site, skin, frame, s0, s1, [wall, heightAt(roof, wall)], [eave, heightAt(roof, eave)], b.bay);

  const slope = (s: number, t: number, length: number, material: THREE.Material, w: number, h: number, lift: number) => {
    const [p, q] = [t - length / 2, t + length / 2];
    site.beam(material, frame.p(s, heightAt(roof, p) + lift, p), frame.p(s, heightAt(roof, q) + lift, q), w, h);
  };
  for (const [s, t, length] of b.rooflights ?? []) slope(s, t, length, skin.rooflight, b.rib * 0.86, 0.03, 0.02);
  for (const [s, t, length] of b.vents ?? []) {
    const y = heightAt(roof, t);
    frame.box(site, skin.steel, s - length / 2, s + length / 2, t - 0.24, t + 0.24, y - 0.05, y + 0.34);
    for (const o of [-0.34, 0.34]) frame.box(site, skin.roof, s - length / 2 - 0.05, s + length / 2 + 0.05, t + o - 0.09, t + o + 0.09, y + 0.05, y + 0.3);
    frame.box(site, skin.rooflight, s - length / 2 - 0.08, s + length / 2 + 0.08, t - 0.46, t + 0.46, y + 0.34, y + 0.4);
  }
  // Gutter with a downpipe at every second frame along an eave that has no overhang.
  for (const t of b.gutters ?? []) {
    const y = heightAt(roof, t) - 0.2, out = Math.sign(t - (t0 + t1) / 2), wall = out < 0 ? t0 : t1;
    site.beam(skin.trim, frame.p(a0, y, t + out * 0.1), frame.p(a1, y, t + out * 0.1), 0.17, 0.15);
    for (let i = 0; i <= bays; i += 2) {
      const s = s0 + 0.5 + (s1 - s0 - 1) * i / bays, [x, z] = frame.at(s, wall + out * 0.09), g = groundAsl(x, z);
      site.beam(skin.trim, frame.p(s, y, t + out * 0.06), frame.p(s, y - 0.45, wall + out * 0.09), 0.1);
      frame.box(site, skin.trim, s - 0.05, s + 0.05, wall + out * 0.09 - 0.045, wall + out * 0.09 + 0.045, g, y - 0.42);
    }
  }
}
