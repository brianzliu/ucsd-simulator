import type * as THREE from 'three';
import { edgesOf, orientRing, type FacadeEdge, type PlanPoint } from '../facadeKit';
import { coolGlass, UP } from '../pepperCanyon/shared';
import { groundAsl, lowest, offsetRing, type Opening, type Site, type Vec3 } from '../sio/kit';

/**
 * North campus helpers over the Scripps `Site`. Plans are world metres. Levels in this folder are
 * metres above the Geisel datum, as read from the 2014 USGS lidar; `up` converts them for `Site`.
 */
export const up = (y: number) => y + UP;
export type Ring = readonly PlanPoint[];

/** Mid-tone window glass that keeps its own colour by day. */
export const pane = (s: Site, color: number, night = 0xd8b988) => coolGlass(s.m, color, night);

export const box4 = (x0: number, z0: number, x1: number, z1: number): PlanPoint[] => orientRing([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);

/** Point on an edge, `u` along it and `out` metres outdoors. */
export const on = (e: FacadeEdge, u: number, out = 0): PlanPoint => [e.a[0] + e.dir[0] * u + e.normal[0] * out, e.a[1] + e.dir[1] * u + e.normal[1] * out];

/** Which way an edge faces. */
export const faces = (e: FacadeEdge) => Math.abs(e.normal[0]) > Math.abs(e.normal[1]) ? (e.normal[0] > 0 ? 'e' : 'w') : (e.normal[1] > 0 ? 's' : 'n');

/** The edge whose middle is nearest a world point. */
export function edgeNear(ring: Ring, x: number, z: number): FacadeEdge {
  const away = (e: FacadeEdge) => Math.hypot((e.a[0] + e.b[0]) / 2 - x, (e.a[1] + e.b[1]) / 2 - z);
  return edgesOf(orientRing(ring)).reduce((best, e) => away(e) < away(best) ? e : best);
}

/** One kind of opening: size, position over the floor and what fills it. */
export interface Cell {
  width: number;
  /** Clear wall wanted after it, metres. */
  gap?: number;
  sill?: number;
  /** Below the next floor. */
  head?: number;
  cols?: number;
  rows?: number;
  kind?: 'window' | 'balcony' | 'door' | 'open' | 'louvre' | 'office';
  /** Coloured panel under the sill, down to this height over the floor. */
  apron?: number;
  /** Ribbon glazing: stretches or shrinks so the wall is filled end to end. */
  flex?: boolean;
  /** Slatted aluminium sunshade over the head. */
  shade?: boolean;
}

export interface WallLook {
  wall: THREE.Material;
  frame: THREE.Material;
  glass: THREE.Material;
  dark: THREE.Material;
  metal: THREE.Material;
  louvre?: THREE.Material;
  roof: THREE.Material;
  cells: Record<string, Cell>;
  /** Drawn on each storey line: offsets from the floor, height, proud distance. */
  bands?: { material: THREE.Material; lines: readonly (readonly [from: number, to: number])[]; top: readonly (readonly [from: number, to: number])[] };
  parapet?: number;
}

export interface BlockOptions {
  /** Bottom of the wall. Defaults to below the lowest ground; bridges pass their soffit. */
  foot?: number;
  depth?: number;
  /** Leaves edges out where another block covers them. */
  skip?: (e: FacadeEdge) => boolean;
  solid?: boolean;
  bands?: boolean;
  roof?: boolean;
}

/** Lays a token string over a run, sharing the leftover length between the gaps. '.' is plain wall. */
export function layCells(cells: Record<string, Cell>, tokens: string, length: number): { cell: Cell; u0: number; u1: number }[] {
  if (!tokens) return [];
  if ([...tokens].every((t) => cells[t]?.flex)) {
    const count = Math.max(1, Math.round((length - 0.5) / [...tokens].reduce((sum, t) => sum + cells[t].width, 0) * tokens.length)), gap = cells[tokens[0]].gap ?? 0.2, w = (length - 0.7 - gap * (count - 1)) / count;
    if (w < 0.9) return [];
    return Array.from({ length: count }, (_, i) => { const cell = cells[tokens[i % tokens.length]], u0 = 0.35 + i * (w + gap); return { cell: { ...cell, cols: Math.max(1, Math.round((cell.cols ?? 1) * w / cell.width)) }, u0, u1: u0 + w }; });
  }
  const widthOf = (t: string) => cells[t]?.width ?? 1.2, gapOf = (t: string) => cells[t]?.gap ?? 0.7;
  const unit = [...tokens].reduce((sum, t) => sum + widthOf(t) + gapOf(t), 0);
  // Repeats the pattern as often as it fits; drops trailing cells on short walls.
  const repeats = Math.max(1, Math.round((length - 0.6) / unit));
  const run = [...tokens.repeat(repeats)];
  while (run.length && run.reduce((sum, t) => sum + widthOf(t) + 0.35, 0.35) > length) run.pop();
  if (!run.length) return [];
  const gaps = run.reduce((sum, t) => sum + gapOf(t), 0), spare = length - run.reduce((sum, t) => sum + widthOf(t), 0), k = spare / gaps;
  let u = gapOf(run[run.length - 1]) * k / 2;
  return run.flatMap((t) => {
    const from = u;
    u += widthOf(t) + gapOf(t) * k;
    return cells[t] ? [{ cell: cells[t], u0: from, u1: from + widthOf(t) }] : [];
  });
}

/** Aluminium slats held off a wall on brackets. */
export function sunshade(s: Site, metal: THREE.Material, e: FacadeEdge, u0: number, u1: number, y: number, reach = 0.95, slats = 5) {
  for (let i = 0; i < slats; i++) s.onEdge(metal, e, u0, u1, y - 0.03, y + 0.03, 0.12 + (reach - 0.12) * i / (slats - 1), 0.07);
  const n = Math.max(1, Math.round((u1 - u0) / 2.2));
  for (let i = 0; i <= n; i++) { const u = u0 + 0.05 + (u1 - u0 - 0.1) * i / n; s.onEdge(metal, e, u - 0.025, u + 0.025, y + 0.03, y + 0.11, 0, reach + 0.05); }
}

/** Fills one opening. `depth` is the wall thickness. Levels are above sea level. */
export function fitCell(s: Site, look: WallLook, e: FacadeEdge, cell: Cell, u0: number, u1: number, y0: number, y1: number, depth: number) {
  const kind = cell.kind ?? 'window';
  if (kind === 'open') return;
  if (kind === 'balcony') {
    s.onEdge(look.wall, e, u0, u1, y0, y1, -depth, 0.08);
    s.onEdge(look.dark, e, u0 + 0.25, u0 + (u1 - u0) * 0.72, y0, y1 - 0.22, -depth + 0.08, 0.04);
    const top = y0 + 1.02, n = Math.round((u1 - u0) / 0.17);
    s.onEdge(look.metal, e, u0, u1, top, top + 0.05, -0.1, 0.06);
    s.onEdge(look.metal, e, u0, u1, y0 + 0.06, y0 + 0.1, -0.09, 0.04);
    for (let i = 1; i < n; i++) { const u = u0 + (u1 - u0) * i / n; s.onEdge(look.metal, e, u - 0.012, u + 0.012, y0 + 0.1, top, -0.085, 0.025); }
    return;
  }
  if (kind === 'louvre') {
    s.onEdge(look.dark, e, u0, u1, y0, y1, -0.25, 0.05);
    for (let y = y0 + 0.08; y < y1; y += 0.17) s.onEdge(look.metal, e, u0, u1, y, y + 0.09, -0.2, 0.12);
    return;
  }
  if (kind === 'office') {
    // Ribbon of square lights, each between two louvred panels.
    const n = Math.max(1, Math.round((u1 - u0) / 3.1)), w = (u1 - u0) / n;
    s.onEdge(look.frame, e, u0, u1, y0, y1, -0.3, 0.06);
    for (let i = 0; i < n; i++) {
      const c = u0 + w * (i + 0.5), half = w * 0.27;
      s.onEdge(look.glass, e, c - half, c + half, y0 + 0.05, y1 - 0.38, -0.24, 0.04);
      s.onEdge(look.dark, e, c - half, c + half, y1 - 0.29, y1 - 0.09, -0.24, 0.02);
      for (const side of [-1, 1]) s.onEdge(look.louvre ?? look.dark, e, c + side * (half + 0.3) - 0.23, c + side * (half + 0.3) + 0.23, y0 + 0.02, y1 - 0.34, -0.24, 0.07);
    }
    return;
  }
  const back = -0.24, cols = cell.cols ?? 1, rows = cell.rows ?? 1, bar = 0.06;
  s.onEdge(look.frame, e, u0, u1, y0, y1, back, 0.06);
  const w = (u1 - u0 - bar) / cols;
  // The transom light is the shorter one.
  const levels = rows === 1 ? [y0, y1] : rows === 2 ? [y0, y0 + (y1 - y0) * 0.68, y1] : Array.from({ length: rows + 1 }, (_, i) => y0 + (y1 - y0) * i / rows);
  for (let i = 0; i < cols; i++) for (let j = 0; j + 1 < levels.length; j++) {
    s.onEdge(look.glass, e, u0 + bar + w * i, u0 + w * (i + 1), levels[j] + bar / 2 + (j ? 0 : bar / 2), levels[j + 1] - bar / 2 - (j + 2 === levels.length ? bar / 2 : 0), back + 0.06, 0.02);
  }
  if (kind === 'door') s.onEdge(look.metal, e, (u0 + u1) / 2 - 0.12, (u0 + u1) / 2 + 0.12, y0 + 0.95, y0 + 1.05, back + 0.08, 0.05);
  if (cell.shade) sunshade(s, look.metal, e, u0 - 0.15, u1 + 0.15, y1 + 0.12);
}

/**
 * Storeyed block with real openings. `pattern` returns the cell tokens of one storey (0 = lowest)
 * for a wall, or '' to leave it plain. Openings whose foot is under the ground outside are dropped.
 */
export function block(s: Site, look: WallLook, ring: Ring, floors: readonly number[], roof: number,
  pattern: (e: FacadeEdge, storey: number) => string, options: BlockOptions = {}) {
  const o = orientRing(ring), depth = options.depth ?? 1, parapet = look.parapet ?? 0.45;
  const foot = options.foot === undefined ? lowest(o) - 0.7 : up(options.foot), top = up(roof);
  for (const e of edgesOf(o)) {
    if (options.skip?.(e)) continue;
    const holes: (Opening & { cell: Cell })[] = [];
    floors.forEach((floor, i) => {
      const next = floors[i + 1] ?? roof;
      for (const { cell, u0, u1 } of layCells(look.cells, pattern(e, i), e.length)) {
        const y0 = up(floor + (cell.sill ?? 0.4)), y1 = up(next - (cell.head ?? 0.5));
        const [ax, az] = on(e, u0, 0.4), [bx, bz] = on(e, u1, 0.4), ground = Math.max(groundAsl(ax, az), groundAsl(bx, bz));
        if (y0 < foot || (cell.kind === 'door' ? y0 < ground - 0.6 : y0 < ground - 0.05)) continue;
        holes.push({ u0, u1, y0, y1, cell });
      }
    });
    const thick = e.length < 1.8 ? 0.3 : depth;
    s.panel(look.wall, e, 0, e.length, foot, top - 0.26, holes, thick);
    for (const h of holes) fitCell(s, look, e, h.cell, h.u0, h.u1, h.y0, h.y1, thick);
    if (look.bands && options.bands !== false) {
      const { material, lines, top: upper } = look.bands, stripe = (y0: number, y1: number) => {
        if (y0 < foot) return;
        // Bands stop at openings they would cross.
        let from = -0.03;
        for (const h of holes.filter((hole) => hole.y0 < y1 - 0.01 && hole.y1 > y0 + 0.01).sort((a, b) => a.u0 - b.u0)) {
          if (h.u0 > from) s.onEdge(material, e, from, h.u0, y0, y1, 0, 0.035);
          from = Math.max(from, h.u1);
        }
        if (e.length + 0.03 > from) s.onEdge(material, e, from, e.length + 0.03, y0, y1, 0, 0.035);
      };
      floors.forEach((floor, i) => { if (i || options.foot !== undefined) for (const [a, b] of lines) stripe(up(floor + a), up(floor + b)); });
      for (const [a, b] of upper) stripe(top + parapet + a, top + parapet + b);
    }
  }
  if (options.roof !== false) s.flatRoof(o, top, look.roof, look.wall, parapet);
  // Bridges show their underside.
  if (options.foot !== undefined) s.prism(look.wall, offsetRing(o, -0.05), foot + 0.02, foot + 0.25);
  if (options.solid !== false) s.collideRing(o, foot, top + parapet);
}

/** Door in a wall, with a small canopy and the hall's name beside it. */
export function entrance(s: Site, look: WallLook, ring: Ring, x: number, z: number, name = '', floor?: number) {
  const e = edgeNear(ring, x, z), u = Math.min(e.length - 1.2, Math.max(1.2, (x - e.a[0]) * e.dir[0] + (z - e.a[1]) * e.dir[1]));
  const [gx, gz] = on(e, u, 0.6), y0 = floor === undefined ? groundAsl(gx, gz) : up(floor);
  // The doorway is framed proud of the plaster, so any storey pattern can stay behind it.
  s.onEdge(look.metal, e, u - 1.15, u + 1.15, y0 - 0.2, y0 + 2.42, 0, 0.1);
  for (const side of [-0.52, 0.52]) s.onEdge(look.glass, e, u + side - 0.45, u + side + 0.45, y0 + 0.08, y0 + 2.28, 0.09, 0.04);
  s.onEdge(look.dark, e, u - 0.02, u + 0.02, y0, y0 + 2.3, 0.1, 0.05);
  sunshade(s, look.metal, e, u - 1.5, u + 1.5, y0 + 2.6, 1.3, 7);
  const [tx, tz] = on(e, Math.min(e.length - 1.4, u + 2.6), 0.05);
  if (name) s.text(name, tx, y0 + 2.1, tz, e.yaw, 0.26, '#5d5f6b', '500 90px Helvetica, Arial, sans-serif');
}

/** Round columns, a curved glass wall and a dished roof on timber fins: the two ERC halls. */
export interface LensHall {
  /** Curved front, from one end wall to the other, and the matching points on the straight back. */
  front: Ring;
  back: Ring;
  floor: number;
  /** Roof level at a share along the front (0..1) and from back to front (0..1). */
  roof: (t: number, across: number) => number;
  overhang: number;
  columns: number;
  mullions: number;
  timber: THREE.Material; metal: THREE.Material; column: THREE.Material; glass: THREE.Material; frame: THREE.Material; edge: THREE.Material;
}

export function sampleLine(line: Ring, t: number): PlanPoint {
  const lengths = line.slice(1).map(([x, z], i) => Math.hypot(x - line[i][0], z - line[i][1]));
  let left = t * lengths.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i] || i === lengths.length - 1) {
      const k = Math.min(1, left / lengths[i]);
      return [line[i][0] + (line[i + 1][0] - line[i][0]) * k, line[i][1] + (line[i + 1][1] - line[i][1]) * k];
    }
    left -= lengths[i];
  }
  return line[line.length - 1];
}

/** Outward normal of the front at a share of its length, away from the back wall. */
function frontNormal(hall: LensHall, t: number): PlanPoint {
  const a = sampleLine(hall.front, Math.max(0, t - 0.03)), b = sampleLine(hall.front, Math.min(1, t + 0.03)), back = sampleLine(hall.back, t);
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n: PlanPoint = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  return n[0] * (a[0] - back[0]) + n[1] * (a[1] - back[1]) < 0 ? [-n[0], -n[1]] : n;
}

export function lensHall(s: Site, hall: LensHall) {
  const T = 24, A = 5, reach = (t: number, a: number): PlanPoint => {
    const f = sampleLine(hall.front, t), b = sampleLine(hall.back, t), n = frontNormal(hall, t);
    if (a <= 1) return [b[0] + (f[0] - b[0]) * a, b[1] + (f[1] - b[1]) * a];
    return [f[0] + n[0] * hall.overhang * (a - 1), f[1] + n[1] * hall.overhang * (a - 1)];
  };
  const steps = [...Array.from({ length: A + 1 }, (_, i) => i / A), 2];
  const at = (t: number, a: number, lift: number): Vec3 => { const [x, z] = reach(t, a); return [x, up(hall.roof(t, Math.min(1, a) + (a > 1 ? 0.12 : 0))) + lift, z]; };
  const top: Vec3[][] = [], soffit: Vec3[][] = [], rim: Vec3[][] = [];
  for (let i = 0; i < T; i++) {
    const p = i / T, q = (i + 1) / T;
    for (let j = 0; j + 1 < steps.length; j++) {
      const [a, b] = [steps[j], steps[j + 1]];
      top.push([at(p, a, 0), at(q, a, 0), at(q, b, 0)], [at(p, a, 0), at(q, b, 0), at(p, b, 0)]);
      soffit.push([at(p, a, -0.22), at(q, b, -0.22), at(q, a, -0.22)], [at(p, a, -0.22), at(p, b, -0.22), at(q, b, -0.22)]);
    }
    rim.push([at(p, 2, 0.03), at(q, 2, 0.03), at(q, 2, -0.34), at(p, 2, -0.34)]);
  }
  s.faces(hall.metal, top); s.faces(hall.timber, soffit); s.faces(hall.edge, rim);
  // Glass wall on the front line.
  const G = hall.mullions, floor = up(hall.floor);
  for (let i = 0; i < G; i++) {
    const p = i / G, q = (i + 1) / G, a = sampleLine(hall.front, p), b = sampleLine(hall.front, q);
    const ya = up(hall.roof(p, 1)) - 0.24, yb = up(hall.roof(q, 1)) - 0.24;
    s.faces(hall.glass, [[[a[0], floor, a[1]], [b[0], floor, b[1]], [b[0], yb, b[1]], [a[0], ya, a[1]]]]);
    s.beam(hall.frame, [a[0], floor, a[1]], [a[0], ya, a[1]], 0.07, 0.16);
    for (let y = floor + 1.15; y < Math.min(ya, yb); y += 1.15) s.beam(hall.frame, [a[0], y, a[1]], [b[0], y, b[1]], 0.1, 0.06);
  }
  // Columns stand outside the glass, each carrying a deep timber fin.
  for (let i = 0; i < hall.columns; i++) {
    const t = (i + 0.5) / hall.columns, f = sampleLine(hall.front, t), n = frontNormal(hall, t), y = up(hall.roof(t, 1));
    s.column(hall.column, f[0] + n[0] * 1.15, f[1] + n[1] * 1.15, floor - 0.3, y - 1.05, 0.78, true);
    s.beam(hall.timber, [f[0] - n[0] * 2, y - 0.72, f[1] - n[1] * 2], [f[0] + n[0] * (hall.overhang - 0.1), y - 0.66, f[1] + n[1] * (hall.overhang - 0.1)], 0.3, 0.88);
  }
}

/** Low planted box: a cast kerb round a bed. */
export function planter(s: Site, wall: THREE.Material, bed: THREE.Material, ring: Ring, height: number) {
  const o = orientRing(ring), base = lowest(o), top = Math.max(base, ...o.map(([x, z]) => groundAsl(x, z))) + height;
  s.band(wall, o, base - 0.4, top, -0.35, 0.35);
  s.prism(bed, offsetRing(o, -0.3), base - 0.3, top - 0.1);
  s.collideRing(o, base - 0.4, top);
}

export const random = (seed: number) => { let a = seed; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; };

/** Loose mound of leaf blades, foot at `y` above sea level. */
export function shrub(s: Site, leaf: THREE.Material, x: number, y: number, z: number, radius: number, height: number, seed: number, count = 46) {
  const r = random(Math.abs(Math.round(seed)) + 3), blades: Vec3[][] = [];
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2, tilt = r() ** 0.7, out = radius * tilt, h = height * (1 - tilt * tilt * 0.55) * (0.6 + r() * 0.4), w = 0.05 + radius * 0.09, c = Math.cos(a), k = Math.sin(a);
    const foot: Vec3 = [x + c * out * 0.35, y - 0.05, z + k * out * 0.35], tip: Vec3 = [x + c * out, y + h, z + k * out];
    const mid = (side: number): Vec3 => [x + c * out * 0.75 - k * w * side, y + h * 0.62, z + k * out * 0.75 + c * w * side];
    blades.push([foot, mid(1), tip], [foot, tip, mid(-1)], [foot, tip, mid(1)], [foot, mid(-1), tip]);
  }
  s.faces(leaf, blades);
}
