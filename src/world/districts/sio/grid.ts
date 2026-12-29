import type * as THREE from 'three';
import { edgesOf, orientRing } from '../facadeKit';
import type { FacadeEdge, PlanPoint } from '../facadeKit';
import { Frame, groundAsl } from './kit';
import type { Opening, Site, Vec3 } from './kit';

/*
 * One building drawn on its own axes: `s` metres along its long direction and `t` metres to the right of it.
 * With `s` pointing east, `t` points south, and the walls are named for the way they face on those axes.
 * Heights are metres above sea level, as everywhere in this folder.
 */
export type Span = readonly [from: number, to: number];
export type Side = 'n' | 's' | 'e' | 'w';
export interface Hole extends Omit<Opening, 'u0' | 'u1' | 'y0' | 'y1'> { side: Side; at: number; along: Span; y: Span }

export class Grid {
  readonly frame: Frame;
  private readonly dx: number;
  private readonly dz: number;

  constructor(readonly site: Site, private readonly origin: PlanPoint, east: PlanPoint = [1, 0]) {
    const l = Math.hypot(...east);
    this.dx = east[0] / l; this.dz = east[1] / l;
    this.frame = new Frame(origin[0], origin[1], this.dx, this.dz);
  }

  at(s: number, t: number): PlanPoint { return this.frame.at(s, t); }
  p(s: number, y: number, t: number): Vec3 { return this.frame.p(s, y, t); }
  ground(s: number, t: number) { return groundAsl(...this.at(s, t)); }
  ring(points: readonly PlanPoint[]): PlanPoint[] { return orientRing(points.map(([s, t]) => this.at(s, t))); }
  rect(s: Span, t: Span): PlanPoint[] { return this.frame.rect(s[0], t[0], s[1], t[1]); }

  /** rotation.y of something on a wall that faces `side`. */
  facing(side: Side) { return this.frame.yaw + { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 }[side]; }

  box(material: THREE.Material, s: Span, t: Span, y: Span, solid = false, walkable = false) {
    this.frame.box(this.site, material, s[0], s[1], t[0], t[1], y[0], y[1], solid, walkable);
  }

  /** Obstruction without a drawing. */
  block(s: Span, t: Span, y: Span, walkable = false) {
    const [x, z] = this.at((s[0] + s[1]) / 2, (t[0] + t[1]) / 2);
    this.site.collide(x, z, y[0], y[1], s[1] - s[0], t[1] - t[0], this.frame.yaw, walkable);
  }

  column(material: THREE.Material, s: number, t: number, y: Span, diameter: number, solid = false) {
    const [x, z] = this.at(s, t);
    this.site.column(material, x, z, y[0], y[1], diameter, solid);
  }

  /** Box on a wall plane, from `out[0]` to `out[1]` metres in front of it. */
  onWall(material: THREE.Material, side: Side, at: number, along: Span, y: Span, out: Span, solid = false, walkable = false) {
    const deep: Span = side === 's' || side === 'e' ? [at + out[0], at + out[1]] : [at - out[1], at - out[0]];
    if (side === 's' || side === 'n') this.box(material, along, deep, y, solid, walkable); else this.box(material, deep, along, y, solid, walkable);
  }

  /** Point in front of a wall plane. */
  before(side: Side, at: number, along: number, y: number, out: number): Vec3 {
    const n = at + (side === 's' || side === 'e' ? out : -out);
    return side === 's' || side === 'n' ? this.p(along, y, n) : this.p(n, y, along);
  }

  private describe(edge: FacadeEdge) {
    const st = ([x, z]: PlanPoint): PlanPoint => {
      const dx = x - this.origin[0], dz = z - this.origin[1];
      return [dx * this.dx + dz * this.dz, dz * this.dx - dx * this.dz];
    };
    const a = st(edge.a), b = st(edge.b);
    const ns = edge.normal[0] * this.dx + edge.normal[1] * this.dz, nt = edge.normal[1] * this.dx - edge.normal[0] * this.dz;
    if (Math.abs(ns) > 0.985) return { side: (ns > 0 ? 'e' : 'w') as Side, at: a[0], from: a[1], to: b[1] };
    if (Math.abs(nt) > 0.985) return { side: (nt > 0 ? 's' : 'n') as Side, at: a[1], from: a[0], to: b[0] };
    return undefined;
  }

  private cut(edge: FacadeEdge, holes: readonly Hole[]): Opening[] {
    const wall = this.describe(edge);
    if (!wall) return [];
    const low = Math.min(wall.from, wall.to), high = Math.max(wall.from, wall.to), sign = Math.sign(wall.to - wall.from);
    return holes.filter((h) => h.side === wall.side && Math.abs(h.at - wall.at) < 0.25).flatMap(({ along, y, ...rest }) => {
      const c0 = Math.max(low + 0.05, along[0]), c1 = Math.min(high - 0.05, along[1]);
      if (c1 - c0 < 0.2) return [];
      const u = (c0 - wall.from) * sign, v = (c1 - wall.from) * sign;
      return [{ ...rest, u0: Math.min(u, v), u1: Math.max(u, v), y0: y[0], y1: y[1] }];
    });
  }

  /** Walls with real openings over a recessed glass core. */
  walls(ring: readonly PlanPoint[], y: Span, material: THREE.Material, holes: readonly Hole[],
    options: { depth?: number; glass?: THREE.Material; core?: boolean; solid?: boolean } = {}) {
    this.site.walls(ring, y[1], material, (edge) => this.cut(edge, holes), { ...options, y0: y[0] });
  }

  /** Thin cladding over part of a wall, cut round the same openings. */
  clad(material: THREE.Material, side: Side, at: number, along: Span, y: Span, holes: readonly Hole[], thick = 0.05) {
    const flat = side === 's' || side === 'n', far = at + (side === 's' || side === 'e' ? 1 : -1) * (thick + 0.004), back = far - (far - at) * 9;
    const ring = flat ? this.rect(along, [Math.min(far, back), Math.max(far, back)]) : this.rect([Math.min(far, back), Math.max(far, back)], along);
    for (const edge of edgesOf(ring)) {
      const wall = this.describe(edge);
      if (wall?.side === side && Math.abs(wall.at - far) < 0.01)
        this.site.panel(material, edge, 0, edge.length, y[0], y[1], this.cut(edge, holes.map((h) => ({ ...h, frame: undefined }))).filter((h) => h.y1 > y[0] && h.y0 < y[1]), thick);
    }
  }

  text(value: string, side: Side, at: number, along: number, y: number, height: number, color: string, font?: string, out = 0.03) {
    const [x, h, z] = this.before(side, at, along, y, out);
    this.site.text(value, x, h, z, this.facing(side), height, color, font);
  }

  rail(points: readonly Vec3[], material: THREE.Material, options: Parameters<Site['rail']>[2] = {}) {
    this.site.rail(points.map(([s, y, t]) => this.p(s, y, t)), material, options);
  }

  /** Points are [s, y, t]. */
  stairs(material: THREE.Material, foot: Vec3, top: Vec3, width: number, riser = 0.16, bury = 0.6) {
    this.site.stairs(material, this.p(...foot), this.p(...top), width, riser, bury);
  }

  /** Open steel stair: treads between two stringers, with a walkable ramp under foot. */
  openStairs(tread: THREE.Material, steel: THREE.Material, foot: Vec3, top: Vec3, width: number, rail?: THREE.Material, both = true) {
    const a = this.p(...foot), b = this.p(...top), rise = b[1] - a[1], dx = b[0] - a[0], dz = b[2] - a[2], run = Math.hypot(dx, dz);
    const steps = Math.max(2, Math.round(rise / 0.175)), yaw = Math.atan2(-dz, dx), nx = -dz / run, nz = dx / run;
    for (let i = 0; i < steps; i++) {
      const k = (i + 0.5) / steps, y = a[1] + rise * (i + 1) / steps;
      this.site.box(tread, a[0] + dx * k, a[2] + dz * k, y - 0.05, y, run / steps + 0.02, width, yaw);
    }
    for (const w of [-width / 2, width / 2]) {
      this.site.beam(steel, [a[0] + nx * w, a[1] - 0.05, a[2] + nz * w], [b[0] + nx * w, b[1] - 0.12, b[2] + nz * w], 0.06, 0.26);
      if (rail && (both || w > 0)) this.site.rail([[a[0] + nx * w, a[1] + 0.1, a[2] + nz * w], [b[0] + nx * w, b[1], b[2] + nz * w]], rail, { rails: 4, spacing: 1.3, height: 1 });
    }
    this.site.ramp(a, b, width);
  }
}

/** Evenly spread openings of one storey. */
export function row(side: Side, at: number, along: Span, y: Span, count: number, width: number, rest: Partial<Hole> = {}): Hole[] {
  const pitch = (along[1] - along[0]) / count;
  return Array.from({ length: count }, (_, i) => {
    const middle = along[0] + pitch * (i + 0.5);
    return { side, at, along: [middle - width / 2, middle + width / 2], y, ...rest };
  });
}

/** Small things that every building carries. Colours are shared, so they add no materials per building. */
export class Fittings {
  readonly metal: THREE.Material;
  readonly dark: THREE.Material;
  readonly pale: THREE.Material;
  readonly lit: THREE.Material;
  readonly concrete: THREE.Material;
  constructor(private readonly g: Grid) {
    const { site } = g;
    this.metal = site.m.plain(0xb4b8b8, 0.5, 0.35); this.dark = site.m.plain(0x2b2c2d, 0.6, 0.2); this.pale = site.m.plain(0xe6e4dc, 0.6);
    this.lit = site.m.plain(0xfff0cf, 0.4); this.concrete = site.tone(0xb9b2a4);
  }

  /** Projecting sill and a thin drip above each opening. */
  trims(holes: readonly Hole[], sill: THREE.Material, head?: THREE.Material, out = 0.09) {
    for (const h of holes) {
      if (!h.door) this.g.onWall(sill, h.side, h.at, [h.along[0] - 0.08, h.along[1] + 0.08], [h.y[0] - 0.09, h.y[0]], [0, out]);
      if (head) this.g.onWall(head, h.side, h.at, [h.along[0] - 0.08, h.along[1] + 0.08], [h.y[1], h.y[1] + 0.07], [0, out]);
    }
  }

  /** Lintel, threshold and pull bars of a door already cut in the wall. */
  door(side: Side, at: number, along: Span, floor: number, depth = 0.28) {
    const m = (along[0] + along[1]) / 2, wide = along[1] - along[0];
    for (const c of wide > 1.5 ? [m - 0.13, m + 0.13] : [along[1] - 0.2]) this.g.onWall(this.metal, side, at, [c - 0.02, c + 0.02], [floor + 0.75, floor + 1.35], [-depth + 0.13, -depth + 0.18]);
    this.g.onWall(this.concrete, side, at, [along[0] - 0.05, along[1] + 0.05], [floor - 0.12, floor + 0.01], [-depth, 0.12]);
  }

  lamp(side: Side, at: number, along: number, y: number) {
    this.g.onWall(this.dark, side, at, [along - 0.09, along + 0.09], [y, y + 0.28], [0, 0.16]);
    this.g.onWall(this.lit, side, at, [along - 0.07, along + 0.07], [y - 0.03, y], [0.02, 0.14]);
  }

  downpipe(material: THREE.Material, side: Side, at: number, along: number, y: Span) {
    this.g.onWall(material, side, at, [along - 0.05, along + 0.05], y, [0.01, 0.11]);
    this.g.onWall(material, side, at, [along - 0.13, along + 0.13], [y[1] - 0.24, y[1]], [0, 0.2]);
    for (let h = y[0] + 1; h < y[1] - 0.5; h += 1.9) this.g.onWall(material, side, at, [along - 0.08, along + 0.08], [h, h + 0.04], [0, 0.125]);
  }

  /** Packaged air handler: curb, casing with louvred ends, and fan rings on top. */
  handler(s: Span, t: Span, y: number, height = 1.4, fans = 1) {
    this.g.box(this.dark, [s[0] + 0.08, s[1] - 0.08], [t[0] + 0.08, t[1] - 0.08], [y, y + 0.2]);
    this.g.box(this.metal, s, t, [y + 0.2, y + height]);
    const long = s[1] - s[0] > t[1] - t[0];
    for (let h = y + 0.4; h < y + height - 0.15; h += 0.16) {
      if (long) this.g.box(this.dark, [s[0] + 0.2, s[1] - 0.2], [t[0] - 0.015, t[1] + 0.015], [h, h + 0.05]);
      else this.g.box(this.dark, [s[0] - 0.015, s[1] + 0.015], [t[0] + 0.2, t[1] - 0.2], [h, h + 0.05]);
    }
    for (let i = 0; i < fans; i++) {
      const k = (i + 0.5) / fans, cs = long ? s[0] + (s[1] - s[0]) * k : (s[0] + s[1]) / 2, ct = long ? (t[0] + t[1]) / 2 : t[0] + (t[1] - t[0]) * k;
      const d = Math.min(long ? t[1] - t[0] : s[1] - s[0], 1.2) * 0.72;
      this.g.column(this.dark, cs, ct, [y + height, y + height + 0.12], d);
      this.g.column(this.metal, cs, ct, [y + height + 0.12, y + height + 0.14], d * 0.28);
    }
  }

  /** Mushroom vents and plain pipes: [s, t, height, diameter]. */
  vents(y: number, list: readonly (readonly [s: number, t: number, h: number, d: number])[]) {
    for (const [s, t, h, d] of list) {
      this.g.column(this.metal, s, t, [y, y + h], d);
      if (d > 0.15) this.g.column(this.metal, s, t, [y + h, y + h + 0.1], d * 1.6);
    }
  }

  skylight(s: Span, t: Span, y: number, high = 0.35) {
    this.g.box(this.pale, s, t, [y, y + high]);
    this.g.box(this.g.site.glazing(0x6d8590), [s[0] + 0.08, s[1] - 0.08], [t[0] + 0.08, t[1] - 0.08], [y + high, y + high + 0.05]);
  }

  /** Vertical slats, corrugation or roller shutter in a frame. */
  shutter(material: THREE.Material, side: Side, at: number, along: Span, y: Span) {
    this.g.onWall(material, side, at, along, y, [0, 0.05]);
    for (let h = y[0] + 0.15; h < y[1]; h += 0.24) this.g.onWall(this.dark, side, at, along, [h, h + 0.018], [0.05, 0.058]);
    for (const a of along) this.g.onWall(this.metal, side, at, [a - 0.06, a + 0.06], [y[0], y[1] + 0.1], [0, 0.1]);
    this.g.onWall(this.metal, side, at, [along[0] - 0.06, along[1] + 0.06], [y[1], y[1] + 0.32], [0, 0.26]);
  }

  louvre(material: THREE.Material, side: Side, at: number, along: Span, y: Span) {
    this.g.onWall(this.dark, side, at, along, y, [0, 0.01]);
    for (let h = y[0]; h <= y[1]; h += 0.12) this.g.onWall(material, side, at, along, [h - 0.02, h + 0.02], [0.01, 0.06]);
  }

  /** Inverted-U bike racks along s or t, with clear ground checked by the caller. */
  bikes(s: number, t: number, count: number, along: 's' | 't') {
    for (let i = 0; i < count; i++) {
      const c = i * 0.85, [a, b] = along === 's' ? [s + c, t] : [s, t + c], y = this.g.ground(a, b), d = 0.36;
      const ends = along === 's' ? [[a, b - d], [a, b + d]] : [[a - d, b], [a + d, b]];
      for (const [u, v] of ends) this.g.column(this.metal, u, v, [y - 0.1, y + 0.8], 0.05);
      this.g.site.beam(this.metal, this.g.p(ends[0][0], y + 0.8, ends[0][1]), this.g.p(ends[1][0], y + 0.8, ends[1][1]), 0.05, 0.05, 'cylinder');
      this.g.block([a - 0.1 - (along === 't' ? d : 0), a + 0.1 + (along === 't' ? d : 0)], [b - 0.1 - (along === 's' ? d : 0), b + 0.1 + (along === 's' ? d : 0)], [y, y + 0.8]);
    }
  }

  /** Slatted bench without a back. */
  bench(s: Span, t: Span, y: number, timber: THREE.Material) {
    const long = s[1] - s[0] > t[1] - t[0], n = 4;
    for (let i = 0; i < n; i++) {
      const wide = long ? t[1] - t[0] : s[1] - s[0], a = (long ? t[0] : s[0]) + wide * i / n, b = a + wide / n - 0.02;
      if (long) this.g.box(timber, s, [a, b], [y + 0.4, y + 0.45]); else this.g.box(timber, [a, b], t, [y + 0.4, y + 0.45]);
    }
    for (const k of [0.12, 0.88]) {
      if (long) { const c = s[0] + (s[1] - s[0]) * k; this.g.box(this.concrete, [c - 0.12, c + 0.12], t, [y - 0.1, y + 0.4]); }
      else { const c = t[0] + (t[1] - t[0]) * k; this.g.box(this.concrete, s, [c - 0.12, c + 0.12], [y - 0.1, y + 0.4]); }
    }
    this.g.block(s, t, [y - 0.1, y + 0.45], true);
  }

  /** Round table with stools and a peaked umbrella. */
  umbrella(s: number, t: number, canvas: THREE.Material, y = this.g.ground(s, t)) {
    this.g.column(this.metal, s, t, [y, y + 2.5], 0.05);
    this.g.column(this.pale, s, t, [y + 0.7, y + 0.74], 1.1);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.7; this.g.column(this.metal, s + Math.cos(a) * 0.95, t + Math.sin(a) * 0.95, [y, y + 0.45], 0.36); }
    const rim = Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4, r = i % 2 ? 1.12 : 1.5; return this.g.p(s + Math.cos(a) * r, y + (i % 2 ? 2.2 : 2.1), t + Math.sin(a) * r); });
    this.g.site.faces(canvas, rim.map((p, i) => [p, rim[(i + 1) % 8], this.g.p(s, y + 2.6, t)]));
    this.g.block([s - 0.5, s + 0.5], [t - 0.5, t + 0.5], [y, y + 0.75]);
  }
}
