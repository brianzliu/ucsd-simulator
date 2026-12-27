import * as THREE from 'three';
import { OCEAN_Y, sampleElevation } from '../../../terrain';
import type { PlanPoint } from '../../facadeKit';
import type { Site, Vec3 } from '../../sio/kit';

/*
 * Buildings made of rectangles on a turned grid. A block is a rectangle in grid metres with the height of its
 * roof, both read from the lidar. Everything else follows from where blocks touch: which walls show, which
 * corners stick out, where a parapet runs, and which part of a wall has a gallery or a balcony in front.
 */
export type Rect = readonly [u0: number, u1: number, v0: number, v1: number];
export type Span = readonly [from: number, to: number];
/** Side a wall faces: along the grid's u or v axis, forwards or backwards. */
export type Side = '+u' | '+v' | '-u' | '-v';

export interface Block { at: Rect; top: number }
/** Stack of outdoor floors, one at each height, open below. */
export interface Deck { at: Rect; floors: readonly number[]; kind: 'gallery' | 'balcony' | 'bridge' }
export interface Hole {
  a: Span; y: Span;
  cols?: number; rows?: number;
  /** Crossbar at this share of the height. */
  bar?: number;
  frame?: THREE.Material; glass?: THREE.Material;
  /** Flat panel in place of glass, such as a door leaf. */
  fill?: THREE.Material;
  /** Keep it where the ground covers its foot. */
  door?: boolean;
  deep?: number;
}
interface Column { a: Span; y: Span }
export interface Run {
  wall: Wall; a: Span;
  /** The end is an outside corner of the building. */
  corner: readonly [boolean, boolean];
}

export const asl = (y: number) => y - OCEAN_Y;
const NORMAL: Record<Side, readonly [number, number]> = { '+u': [1, 0], '-u': [-1, 0], '+v': [0, 1], '-v': [0, -1] };
const LINE = 0.4;

/** Joins coordinates closer together than `LINE`, so rectangles read from the lidar share their edges. */
function snapper(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b), groups: number[][] = [];
  for (const value of sorted) {
    const last = groups[groups.length - 1];
    if (last && value - last[0] < LINE) last.push(value); else groups.push([value]);
  }
  const lines = groups.map((group) => group.reduce((sum, value) => sum + value, 0) / group.length);
  return { lines, index: (value: number) => groups.findIndex((group) => value >= group[0] - 1e-6 && value <= group[group.length - 1] + 1e-6) };
}

export class Wall {
  readonly holes: Hole[] = [];
  constructor(readonly plan: Massing, readonly side: Side, readonly at: number, readonly columns: Column[]) {}

  /** Grid point at `a` along the wall, `out` metres in front of it. */
  grid(a: number, out: number): [number, number] {
    const [nu, nv] = NORMAL[this.side];
    return nu ? [this.at + nu * out, a] : [a, this.at + nv * out];
  }

  point(a: number, y: number, out = 0): Vec3 {
    const [x, z] = this.plan.at(...this.grid(a, out));
    return [x, asl(y), z];
  }

  covers(a: Span, y: Span) {
    let reached = a[0];
    for (const column of this.columns) {
      if (column.a[1] <= reached + 1e-3 || column.a[0] > reached + 1e-3) continue;
      if (column.y[0] > y[0] + 1e-3 || column.y[1] < y[1] - 1e-3) return false;
      reached = column.a[1];
    }
    return reached >= a[1] - 1e-3;
  }

  /** Cuts an opening. Skips it where there is no wall, where another opening is, or below the ground. */
  open(hole: Hole): boolean {
    const { a, y } = hole;
    if (!this.covers(a, y)) return false;
    if (this.holes.some((o) => o.a[0] < a[1] + 0.05 && o.a[1] > a[0] - 0.05 && o.y[0] < y[1] && o.y[1] > y[0])) return false;
    const ground = Math.max(...[a[0], a[1]].map((v) => this.plan.ground(...this.grid(v, 0.4))));
    if (ground > y[0] + (hole.door ? 0.9 : 0.05)) return false;
    this.holes.push(hole);
    return true;
  }

  /** Box on the wall: `a` along, `y` up, `out` from the wall face. */
  box(material: THREE.Material, a: Span, y: Span, out: Span, solid = false, walkable = false) {
    const [u0, v0] = this.grid(a[0], out[0]), [u1, v1] = this.grid(a[1], out[1]);
    this.plan.box(material, [Math.min(u0, u1), Math.max(u0, u1), Math.min(v0, v1), Math.max(v0, v1)], y, solid, walkable);
  }

  beam(material: THREE.Material, from: readonly [a: number, y: number, out: number], to: readonly [a: number, y: number, out: number], w: number, h = w) {
    this.plan.site.beam(material, this.point(...from), this.point(...to), w, h);
  }

  /** Rotation of an object whose front faces out of the wall. */
  get yaw() {
    const [x0, z0] = this.plan.at(0, 0), [x1, z1] = this.plan.at(...NORMAL[this.side]);
    return Math.atan2(x1 - x0, z1 - z0);
  }

  /** True when `a` grows to the right for someone looking at the wall. */
  get rightward() { return this.side === '+v' || this.side === '-u'; }
}

export class Massing {
  readonly walls: Wall[] = [];
  readonly us: number[];
  readonly vs: number[];
  private readonly tops: number[][];
  private readonly decks: { floors: readonly number[]; kind: Deck['kind'] }[][][];
  private readonly quads = new Map<THREE.Material, { position: number[]; normal: number[] }>();
  private readonly cos: number;
  private readonly sin: number;
  private readonly blocks: Block[];

  constructor(readonly site: Site, private readonly origin: { x: number; z: number }, private readonly angle: number,
    blocks: readonly Block[], decks: readonly Deck[], readonly bottom: number, readonly parapet = 0.32) {
    const radians = angle * Math.PI / 180;
    this.cos = Math.cos(radians);
    this.sin = Math.sin(radians);
    const rects = [...blocks, ...decks].map(({ at }) => at);
    const u = snapper(rects.flatMap((r) => [r[0], r[1]])), v = snapper(rects.flatMap((r) => [r[2], r[3]]));
    this.us = u.lines;
    this.vs = v.lines;
    this.tops = Array.from({ length: this.us.length + 1 }, () => new Array<number>(this.vs.length + 1).fill(-Infinity));
    this.decks = Array.from({ length: this.us.length + 1 }, () => Array.from({ length: this.vs.length + 1 }, () => []));
    const cells = (r: Rect, visit: (i: number, j: number) => void) => {
      for (let i = u.index(r[0]) + 1; i <= u.index(r[1]); i++) for (let j = v.index(r[2]) + 1; j <= v.index(r[3]); j++) visit(i, j);
    };
    const snapped = (r: Rect): Rect => [this.us[u.index(r[0])], this.us[u.index(r[1])], this.vs[v.index(r[2])], this.vs[v.index(r[3])]];
    this.blocks = blocks.map(({ at, top }) => ({ at: snapped(at), top }));
    for (const { at, top } of blocks) cells(at, (i, j) => { this.tops[i][j] = Math.max(this.tops[i][j], top); });
    for (const deck of decks) cells(deck.at, (i, j) => { this.decks[i][j].push(deck); });
    this.findWalls();
  }

  at(u: number, v: number): PlanPoint {
    return [this.origin.x + u * this.cos - v * this.sin, this.origin.z + u * this.sin + v * this.cos];
  }
  /** Grid position of a world point. */
  toGrid(x: number, z: number): [number, number] {
    const dx = x - this.origin.x, dz = z - this.origin.z;
    return [dx * this.cos + dz * this.sin, -dx * this.sin + dz * this.cos];
  }
  /** rotation.y that turns local +X along u. */
  get yaw() { return -this.angle * Math.PI / 180; }
  ground(u: number, v: number) { return sampleElevation(...this.at(u, v)); }
  ring(r: Rect): PlanPoint[] { return [this.at(r[0], r[2]), this.at(r[1], r[2]), this.at(r[1], r[3]), this.at(r[0], r[3])]; }

  private cell(u: number, v: number): [number, number] {
    const find = (lines: number[], value: number) => { let i = 0; while (i < lines.length && lines[i] <= value) i++; return i; };
    return [find(this.us, u), find(this.vs, v)];
  }
  /** Roof height over a grid point, or -Infinity outdoors. */
  top(u: number, v: number) { const [i, j] = this.cell(u, v); return this.tops[i][j]; }
  /** Deck in front of a point whose floor is at `y`, or which has a floor above it. */
  deckAt(u: number, v: number, y: number): Deck['kind'] | undefined {
    const [i, j] = this.cell(u, v);
    const decks = this.decks[i][j].filter(({ floors }) => floors.some((f) => Math.abs(f - y) < 0.4) || Math.min(...floors) - y < 3.6 && Math.min(...floors) > y);
    return decks.find(({ kind }) => kind === 'gallery')?.kind ?? decks[0]?.kind;
  }

  /** True when a deck has a floor at `y` over a grid point. */
  floorAt(u: number, v: number, y: number) {
    const [i, j] = this.cell(u, v);
    return this.decks[i][j].some(({ floors }) => floors.some((f) => Math.abs(f - y) < 0.1));
  }

  private findWalls() {
    const { us, vs, tops } = this;
    const collect = (side: Side, at: number, along: number[], count: number, pair: (k: number) => [number, number]) => {
      let open: Column[] = [];
      const flush = () => { if (open.length) this.walls.push(new Wall(this, side, at, open)); open = []; };
      for (let k = 1; k < count; k++) {
        const [mine, other] = pair(k);
        if (mine > other + 0.02) open.push({ a: [along[k - 1], along[k]], y: [Math.max(other, this.bottom), mine + this.parapet] });
        else flush();
      }
      flush();
    };
    us.forEach((at, i) => {
      collect('+u', at, vs, vs.length, (j) => [tops[i][j], tops[i + 1][j]]);
      collect('-u', at, vs, vs.length, (j) => [tops[i + 1][j], tops[i][j]]);
    });
    vs.forEach((at, j) => {
      collect('+v', at, us, us.length, (i) => [tops[i][j], tops[i][j + 1]]);
      collect('-v', at, us, us.length, (i) => [tops[i][j + 1], tops[i][j]]);
    });
  }

  /** Unbroken stretches of wall over the whole height `y`. */
  runs(y: Span): Run[] {
    return this.walls.flatMap((wall) => {
      const runs: [number, number][] = [];
      for (const { a, y: tall } of wall.columns) {
        if (tall[0] > y[0] + 0.02 || tall[1] < y[1] - 0.02) continue;
        const last = runs[runs.length - 1];
        if (last && Math.abs(last[1] - a[0]) < 1e-3) last[1] = a[1]; else runs.push([a[0], a[1]]);
      }
      const middle = (y[0] + y[1]) / 2;
      const outside = (a: number) => this.top(...wall.grid(a, -0.2)) < middle && this.top(...wall.grid(a, 0.2)) < middle;
      return runs.map((a): Run => ({ wall, a, corner: [outside(a[0] - 0.2), outside(a[1] + 0.2)] }));
    });
  }

  /** Cuts a run where the thing in front of it changes. */
  fronts(run: Run, floor: number): { a: Span; front?: Deck['kind'] }[] {
    const lines = (run.wall.side.endsWith('u') ? this.vs : this.us).filter((line) => line > run.a[0] + 0.01 && line < run.a[1] - 0.01);
    const cuts = [run.a[0], ...lines, run.a[1]], parts: { a: [number, number]; front?: Deck['kind'] }[] = [];
    for (let i = 0; i + 1 < cuts.length; i++) {
      const front = this.deckAt(...run.wall.grid((cuts[i] + cuts[i + 1]) / 2, 0.3), floor);
      const last = parts[parts.length - 1];
      if (last && last.front === front) last.a[1] = cuts[i + 1]; else parts.push({ a: [cuts[i], cuts[i + 1]], front });
    }
    return parts;
  }

  /** Nearest wall facing `side` that passes a grid point at height `y`. */
  find(side: Side, u: number, v: number, y: number): Wall | undefined {
    const [line, along] = side.endsWith('u') ? [u, v] : [v, u];
    return this.walls.filter((w) => w.side === side && w.covers([along - 0.05, along + 0.05], [y, y + 0.1]))
      .sort((a, b) => Math.abs(a.at - line) - Math.abs(b.at - line))[0];
  }

  // --- Drawing ---------------------------------------------------------------------------------------------------
  quad(material: THREE.Material, corners: readonly [Vec3, Vec3, Vec3, Vec3], normal: Vec3) {
    let list = this.quads.get(material);
    if (!list) this.quads.set(material, list = { position: [], normal: [] });
    const [a, b, c, d] = corners, e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const facing = (e[1] * f[2] - e[2] * f[1]) * normal[0] + (e[2] * f[0] - e[0] * f[2]) * normal[1] + (e[0] * f[1] - e[1] * f[0]) * normal[2];
    for (const p of facing > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) { list.position.push(...p); list.normal.push(...normal); }
  }

  private onWall(material: THREE.Material, wall: Wall, a: Span, y: Span, out: number) {
    const [x0, z0] = this.at(0, 0), [x1, z1] = this.at(...NORMAL[wall.side]);
    this.quad(material, [wall.point(a[0], y[0], out), wall.point(a[1], y[0], out), wall.point(a[1], y[1], out), wall.point(a[0], y[1], out)], [x1 - x0, 0, z1 - z0]);
  }

  box(material: THREE.Material, r: Rect, y: Span, solid = false, walkable = false) {
    const [x, z] = this.at((r[0] + r[1]) / 2, (r[2] + r[3]) / 2);
    this.site.box(material, x, z, asl(y[0]), asl(y[1]), r[1] - r[0], r[3] - r[2], this.yaw, solid, walkable);
  }

  collide(r: Rect, y: Span, walkable = false) {
    const [x, z] = this.at((r[0] + r[1]) / 2, (r[2] + r[3]) / 2);
    this.site.collide(x, z, asl(y[0]), asl(y[1]), r[1] - r[0], r[3] - r[2], this.yaw, walkable);
  }

  /** Walls with their openings, joints at the given heights, roofs, parapets and colliders. */
  build(mat: { wall: THREE.Material | ((wall: Wall) => THREE.Material); roof: THREE.Material | ((top: number) => THREE.Material); coping: THREE.Material; glass: THREE.Material; joint?: THREE.Material; plinth?: { material: THREE.Material; top: number } },
    joints: readonly number[] = []) {
    for (const wall of this.walls) {
      const skin = typeof mat.wall === 'function' ? mat.wall(wall) : mat.wall;
      this.skin(wall, skin);
      for (const hole of wall.holes) this.fit(wall, hole, skin, mat.glass);
      if (mat.joint) for (const y of joints) this.band(wall, [y - 0.018, y + 0.018], mat.joint, 0.006);
      if (mat.plinth) this.band(wall, [this.bottom, mat.plinth.top], mat.plinth.material, 0.025);
      for (const { a, y } of wall.columns) {
        // The parapet closes the corner where the next wall turns away.
        const beyond = (at: number) => this.top(...wall.grid(at, -0.2)) < y[1] - this.parapet - 0.02 ? 0.03 : 0;
        const [from, to] = a;
        if (this.parapet > 0) this.onWall(skin, wall, [from, to], [y[1] - this.parapet, y[1]], 0);
        wall.box(mat.coping, [from - beyond(a[0] - 0.2), to + beyond(a[1] + 0.2)], [y[1] - (this.parapet > 0 ? 0.05 : 0.18), y[1] + 0.03], [-0.26, 0.03]);
        if (this.parapet > 0.1) wall.box(skin, [from, to], [y[1] - this.parapet - 0.02, y[1] - 0.05], [-0.24, -0.01]);
      }
    }
    this.roofs(mat.roof);
    for (const { at, top } of this.blocks) this.collide(at, [this.bottom, top], true);
  }

  private skin(wall: Wall, material: THREE.Material) {
    const cuts = [...new Set([...wall.columns.flatMap(({ a }) => [a[0], a[1]]), ...wall.holes.flatMap(({ a }) => [a[0], a[1]])].map((v) => Math.round(v * 1000) / 1000))].sort((a, b) => a - b);
    const strips: { a: [number, number]; key: string; gaps: Span[] }[] = [];
    for (let i = 0; i + 1 < cuts.length; i++) {
      const middle = (cuts[i] + cuts[i + 1]) / 2, column = wall.columns.find(({ a }) => middle > a[0] && middle < a[1]);
      if (!column || cuts[i + 1] - cuts[i] < 0.002) continue;
      const gaps: Span[] = [];
      let y = column.y[0];
      for (const hole of wall.holes.filter(({ a }) => middle > a[0] && middle < a[1]).sort((p, q) => p.y[0] - q.y[0])) {
        if (hole.y[0] > y + 0.002) gaps.push([y, hole.y[0]]);
        y = Math.max(y, hole.y[1]);
      }
      const top = column.y[1] - Math.max(0, this.parapet);
      if (top > y + 0.002) gaps.push([y, top]);
      const key = gaps.flat().map((v) => v.toFixed(3)).join(), last = strips[strips.length - 1];
      if (last && last.key === key && Math.abs(last.a[1] - cuts[i]) < 1e-3) last.a[1] = cuts[i + 1];
      else strips.push({ a: [cuts[i], cuts[i + 1]], key, gaps });
    }
    for (const { a, gaps } of strips) for (const y of gaps) this.onWall(material, wall, a, y, 0);
  }

  private fit(wall: Wall, hole: Hole, skin: THREE.Material, glass: THREE.Material) {
    const { a, y } = hole, deep = -(hole.deep ?? 0.16), t = 0.07;
    const p = (at: number, height: number, out: number) => wall.point(at, height, out);
    const [o, e] = [this.at(0, 0), wall.side.endsWith('u') ? this.at(0, 1) : this.at(1, 0)];
    const along: Vec3 = [e[0] - o[0], 0, e[1] - o[1]], back: Vec3 = [-along[0], 0, -along[2]];
    this.quad(skin, [p(a[0], y[0], 0), p(a[0], y[1], 0), p(a[0], y[1], deep), p(a[0], y[0], deep)], along);
    this.quad(skin, [p(a[1], y[0], 0), p(a[1], y[1], 0), p(a[1], y[1], deep), p(a[1], y[0], deep)], back);
    this.quad(skin, [p(a[0], y[0], 0), p(a[1], y[0], 0), p(a[1], y[0], deep), p(a[0], y[0], deep)], [0, 1, 0]);
    this.quad(skin, [p(a[0], y[1], 0), p(a[1], y[1], 0), p(a[1], y[1], deep), p(a[0], y[1], deep)], [0, -1, 0]);
    this.onWall(hole.fill ?? hole.glass ?? glass, wall, a, y, deep);
    if (!hole.frame) return;
    const f = deep + 0.045;
    this.onWall(hole.frame, wall, a, [y[0], y[0] + t], f);
    this.onWall(hole.frame, wall, a, [y[1] - t, y[1]], f);
    const cols = hole.cols ?? 1, rows = hole.rows ?? 1;
    for (let i = 0; i <= cols; i++) {
      const at = a[0] + (a[1] - a[0] - t) * i / cols;
      this.onWall(hole.frame, wall, [at, at + t], [y[0] + t, y[1] - t], f);
    }
    const bars = Array.from({ length: rows - 1 }, (_, i) => (i + 1) / rows);
    if (hole.bar) bars.push(hole.bar);
    for (const share of bars) {
      const at = y[0] + (y[1] - y[0]) * share;
      this.onWall(hole.frame, wall, [a[0] + t, a[1] - t], [at - t / 2, at + t / 2], f + 0.004);
    }
  }

  /** Flat strip along a wall, broken at its openings. */
  private band(wall: Wall, [low, high]: Span, material: THREE.Material, out: number) {
    for (const column of wall.columns) {
      if (column.y[0] > low + 0.01 || column.y[1] - this.parapet < high + 0.05) continue;
      let at = column.a[0];
      const crossing = wall.holes.filter((h) => h.y[0] < high + 0.005 && h.y[1] > low - 0.005 && h.a[1] > column.a[0] && h.a[0] < column.a[1]).sort((p, q) => p.a[0] - q.a[0]);
      for (const hole of [...crossing, { a: [column.a[1], column.a[1]] as Span }]) {
        if (hole.a[0] > at + 0.05) this.onWall(material, wall, [at, hole.a[0]], [low, high], out);
        at = Math.max(at, hole.a[1]);
      }
    }
  }

  /** Roof surfaces, joined where neighbours have the same height. */
  private roofs(material: THREE.Material | ((top: number) => THREE.Material)) {
    const { us, vs, tops } = this, done = new Set<number>(), key = (i: number, j: number) => i * 1000 + j;
    for (let i = 1; i < us.length; i++) for (let j = 1; j < vs.length; j++) {
      const top = tops[i][j];
      if (top === -Infinity || done.has(key(i, j))) continue;
      const free = (a: number, b: number) => a < us.length && b < vs.length && tops[a][b] === top && !done.has(key(a, b));
      let j1 = j, i1 = i;
      while (free(i, j1 + 1)) j1++;
      const row = (a: number) => { for (let b = j; b <= j1; b++) if (!free(a, b)) return false; return true; };
      while (row(i1 + 1)) i1++;
      for (let a = i; a <= i1; a++) for (let b = j; b <= j1; b++) done.add(key(a, b));
      const corner = (u: number, v: number): Vec3 => { const [x, z] = this.at(u, v); return [x, asl(top), z]; };
      this.quad(typeof material === 'function' ? material(top) : material,
        [corner(us[i - 1], vs[j - 1]), corner(us[i1], vs[j - 1]), corner(us[i1], vs[j1]), corner(us[i - 1], vs[j1])], [0, 1, 0]);
    }
  }

  /** Outer edges of the decks with a floor at `y`, as walls that face away from the deck. */
  deckEdges(kind: Deck['kind'], y: number): { side: Side; at: number; a: Span }[] {
    const { us, vs, decks, tops } = this, found: { side: Side; at: number; a: [number, number] }[] = [];
    const has = (i: number, j: number, any = false) => decks[i][j].some((d) => (any || d.kind === kind) && d.floors.some((f) => Math.abs(f - y) < 0.05));
    const free = (i: number, j: number) => !has(i, j, true) && !(tops[i][j] > y - 0.4);
    const add = (side: Side, at: number, a: Span) => {
      const last = found[found.length - 1];
      if (last && last.side === side && last.at === at && Math.abs(last.a[1] - a[0]) < 1e-3) last.a[1] = a[1];
      else found.push({ side, at, a: [a[0], a[1]] });
    };
    const inside = (i: number, j: number) => has(i, j) && !(tops[i][j] > y + 0.4);
    us.forEach((at, i) => { for (let j = 1; j < vs.length; j++) if (inside(i, j) && free(i + 1, j)) add('+u', at, [vs[j - 1], vs[j]]); });
    us.forEach((at, i) => { for (let j = 1; j < vs.length; j++) if (inside(i + 1, j) && free(i, j)) add('-u', at, [vs[j - 1], vs[j]]); });
    vs.forEach((at, j) => { for (let i = 1; i < us.length; i++) if (inside(i, j) && free(i, j + 1)) add('+v', at, [us[i - 1], us[i]]); });
    vs.forEach((at, j) => { for (let i = 1; i < us.length; i++) if (inside(i, j + 1) && free(i, j)) add('-v', at, [us[i - 1], us[i]]); });
    return found;
  }

  /** Emits the collected quads into the site. Call once, last. */
  flush() {
    for (const [material, { position, normal }] of this.quads) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
      this.site.solid(material, geometry);
    }
    this.quads.clear();
  }
}
