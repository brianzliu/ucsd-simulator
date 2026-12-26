import { letGo } from '../engine/letGo';
import type { PathSpec } from '../types/world';
import { geoToWorld } from './projection';

/**
 * Road grading. Every road gets one smooth lengthwise profile and cross-slope fitted to the survey ground
 * under it. The ground is then graded to that surface across the carriageway and a shoulder, and blends back
 * into the survey beyond. Physics, traffic, props and the drawn ribbon all read the same graded ground, and
 * the terrain mesh is cut below it (`bedAt`), so nothing can show through the pavement.
 */

/** Distance between profile stations. */
const STEP = 1.5;
/** Level strip beside the kerb, then the width over which the ground returns to the survey. */
const SHOULDER = 1;
const BLEND = 4;
/** Length over which a road eases onto the height of the road it meets. */
const JUNCTION_EASE = 28;
const MAX_CROSSFALL = 0.06;
/** Heights farther apart than this are separate levels, not a junction. */
const LEVEL_GAP = 2.2;
/** Drawn terrain is cut this far below roads and walks. */
const ROAD_BED = 0.26;
const WALK_BED = 0.1;

/** Edge distance reported away from every road. */
const FAR = 9;

const TILE = 32;
const NODES = TILE + 1;
const ORIGIN = -4096;
const GRID = 256;

type Sampler = (x: number, z: number) => number;
export type Ring = ReadonlyArray<readonly [number, number]>;

export interface Station {
  x: number;
  z: number;
  s: number;
  /** Unit tangent; the right-hand side is (-tz, tx). */
  tx: number;
  tz: number;
  y: number;
  /** Rise per metre towards the right-hand side. */
  fall: number;
  left: number;
  right: number;
  bridge: boolean;
}

export interface Road {
  id: string;
  spec: PathSpec;
  half: number;
  rank: number;
  /** Position in the priority order; lower wins at junctions. */
  order: number;
  closed: boolean;
  stations: Station[];
  /** Reach of its bridge decks to each side, wide enough for the walks that cross with the road. */
  deckLeft: number;
  deckRight: number;
  minX: number; maxX: number; minZ: number; maxZ: number;
}

export interface RoadHit { road: Road; station: Station; distance: number; along: number }

const RANK: Record<string, number> = {
  primary: 6, secondary: 5, primary_link: 4, secondary_link: 4, tertiary: 3, unclassified: 2, residential: 2, living_street: 1,
};

/**
 * Roads that set the grade where they meet an otherwise equal one. Northbound Villa La Jolla keeps its survey
 * height at the split; the southbound side starts 2 m lower and has to climb to it.
 */
const SETS_GRADE = new Set(['osm_villa_la_jolla_drive_103096490']);

const clamp = (v: number, lo: number, hi: number) => v < lo ? lo : v > hi ? hi : v;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Radius of the kerb return where a side street meets another road. */
const cornerRadius = (road: Road, host: Road) => Math.min(road.half + 2.5, host.rank >= 3 && road.rank >= 2 ? 7 : 4.5);

function layOut(spec: PathSpec): Road | null {
  const line = spec.points.map((p) => geoToWorld(p, 0));
  const lengths = [0];
  for (let i = 1; i < line.length; i++) lengths.push(lengths[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z));
  const total = lengths[lengths.length - 1];
  if (total < 2) return null;
  const count = Math.max(2, Math.round(total / STEP));
  const half = spec.widthMeters / 2;
  const stations: Station[] = [];
  for (let k = 0, i = 1; k <= count; k++) {
    const s = total * k / count;
    while (i < line.length - 1 && lengths[i] < s) i++;
    const t = (s - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    stations.push({ x: lerp(line[i - 1].x, line[i].x, t), z: lerp(line[i - 1].z, line[i].z, t), s, tx: 0, tz: 0, y: 0, fall: 0,
      left: half, right: half, bridge: Boolean(spec.road?.bridges?.some(([a, b]) => s >= a - 0.4 && s <= b + 0.4)) });
  }
  const closed = Math.hypot(line[0].x - line[line.length - 1].x, line[0].z - line[line.length - 1].z) < 0.6;
  for (let k = 0; k <= count; k++) {
    const a = stations[k > 0 ? k - 1 : closed ? count - 1 : 0];
    const b = stations[k < count ? k + 1 : closed ? 1 : count];
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    stations[k].tx = (b.x - a.x) / length;
    stations[k].tz = (b.z - a.z) / length;
  }
  const xs = stations.map((p) => p.x), zs = stations.map((p) => p.z);
  return { id: spec.id, spec, half, rank: RANK[spec.road?.class ?? ''] ?? 2, order: 0, closed, stations, deckLeft: half + 0.45, deckRight: half + 0.45,
    minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
}

/** Median of a sliding window; removes spikes a few stations wide (parked trucks, culverts) but keeps grades. */
function despike(values: number[], valid: boolean[]): number[] {
  return values.map((v, i) => {
    if (!valid[i]) return v;
    const near: number[] = [];
    for (let k = Math.max(0, i - 3); k <= Math.min(values.length - 1, i + 3); k++) if (valid[k]) near.push(values[k]);
    if (near.length < 5) return v;
    return near.sort((a, b) => a - b)[near.length >> 1];
  });
}

/** Gaussian-weighted local straight-line fit: smooths noise without flattening hills or path ends. */
function smoothAlong(values: number[], valid: boolean[], sigma: number, closed: boolean): number[] {
  const reach = Math.ceil(2.5 * sigma / STEP);
  const n = values.length;
  return values.map((v, i) => {
    let w0 = 0, w1 = 0, w2 = 0, m0 = 0, m1 = 0;
    // Widen the window until it holds enough valid ground to extrapolate from (next to bridges).
    for (let span = reach; ; span *= 2) {
      w0 = w1 = w2 = m0 = m1 = 0;
      for (let k = i - span; k <= i + span; k++) {
        const j = closed ? ((k % (n - 1)) + (n - 1)) % (n - 1) : k;
        if (j < 0 || j >= n || !valid[j]) continue;
        const d = (k - i) * STEP, w = Math.exp(-0.5 * (d / (sigma * span / reach)) ** 2);
        w0 += w; w1 += w * d; w2 += w * d * d; m0 += w * values[j]; m1 += w * d * values[j];
      }
      if (w0 > 1.5 || span > n) break;
    }
    const det = w0 * w2 - w1 * w1;
    return w0 === 0 ? v : det > 1e-6 * w0 * w0 + 1e-9 ? (w2 * m0 - w1 * m1) / det : m0 / w0;
  });
}

function fitProfile(road: Road, ground: Sampler, skip: (s: Station) => boolean): void {
  const { stations, half, closed } = road;
  const valid = stations.map((p) => !p.bridge && !skip(p));
  if (!valid.some(Boolean)) return;
  const lanes = Math.max(3, Math.ceil(half * 2 / 1.8));
  const mid: number[] = [], fall: number[] = [];
  for (const p of stations) {
    const offsets = Array.from({ length: lanes }, (_, k) => ((k + 0.5) / lanes * 2 - 1) * (half - 0.3));
    const heights = offsets.map((u) => ground(p.x - p.tz * u, p.z + p.tx * u));
    // Ground well off the middle height is a wall, ditch or ravine beside the road, not the road.
    const middle = [...heights].sort((a, b) => a - b)[lanes >> 1];
    let n = 0, su = 0, sy = 0, suu = 0, suy = 0;
    offsets.forEach((u, k) => {
      const y = heights[k];
      if (Math.abs(y - middle) > 0.35 + 0.08 * Math.abs(u)) return;
      n++; su += u; sy += y; suu += u * u; suy += u * y;
    });
    const slope = n > 2 ? (n * suy - su * sy) / (n * suu - su * su || 1) : 0;
    mid.push((sy - slope * su) / n);
    fall.push(slope);
  }
  const y = smoothAlong(despike(mid, valid), valid, 7, closed);
  const tilt = smoothAlong(despike(fall, valid), valid, 11, closed);
  stations.forEach((p, i) => { p.y = y[i]; p.fall = clamp(tilt[i], -MAX_CROSSFALL, MAX_CROSSFALL); });
}

/** Uniform-grid lookup of road stations by position. */
class StationIndex {
  /** The order of a road and the number of a station, in turn. */
  private readonly cells = new Map<number, number[]>();
  private static readonly CELL = 16;
  /** Scratch for `near`, which is asked too often to make its own: the closest station of each road, and the roads found. */
  private readonly closest: Float64Array;
  private readonly station: Int32Array;
  private readonly found: number[] = [];

  /** `roads` are in the order of `Road.order`. */
  constructor(private readonly roads: readonly Road[]) {
    this.closest = new Float64Array(roads.length).fill(Infinity);
    this.station = new Int32Array(roads.length);
    roads.forEach((road, order) => {
      road.stations.forEach((p, i) => {
        const key = this.key(Math.floor(p.x / 16), Math.floor(p.z / 16));
        const cell = this.cells.get(key);
        if (cell) cell.push(order, i); else this.cells.set(key, [order, i]);
      });
    });
  }

  private key(cx: number, cz: number) { return (cx + 4096) * 8192 + cz + 4096; }

  /** Nearest point of every road whose centreline passes within `reach`, exact to the segment. */
  near(x: number, z: number, reach: number): RoadHit[] {
    const { closest, station, found } = this;
    const r = reach + STEP;
    for (let cx = Math.floor((x - r) / StationIndex.CELL); cx <= Math.floor((x + r) / StationIndex.CELL); cx++) {
      for (let cz = Math.floor((z - r) / StationIndex.CELL); cz <= Math.floor((z + r) / StationIndex.CELL); cz++) {
        const cell = this.cells.get(this.key(cx, cz));
        if (!cell) continue;
        for (let k = 0; k < cell.length; k += 2) {
          const order = cell[k], p = this.roads[order].stations[cell[k + 1]];
          const d = (p.x - x) ** 2 + (p.z - z) ** 2;
          if (d >= closest[order]) continue;
          if (closest[order] === Infinity) found.push(order);
          closest[order] = d;
          station[order] = cell[k + 1];
        }
      }
    }
    const hits: RoadHit[] = [];
    for (const order of found) {
      const road = this.roads[order], i = station[order];
      closest[order] = Infinity;
      const p = road.stations[i];
      const t = (x - p.x) * p.tx + (z - p.z) * p.tz;
      const beyond = !road.closed && (i === 0 && t < 0 || i === road.stations.length - 1 && t > 0);
      const aside = (z - p.z) * p.tx - (x - p.x) * p.tz;
      const distance = beyond ? Math.hypot(t, aside) : Math.abs(aside);
      if (distance <= reach) hits.push({ road, station: p, distance, along: t });
    }
    found.length = 0;
    return hits;
  }
}

const heightOn = (p: Station, x: number, z: number, half: number): number => {
  const aside = (z - p.z) * p.tx - (x - p.x) * p.tz;
  return p.y + p.fall * clamp(aside, -half, half);
};

interface Tile {
  /** Graded height, share of the grade in the final ground, and depth the mesh is cut by, per node. */
  y: Float32Array;
  mask: Float32Array;
  bed: Float32Array;
  /** 0 where a road covers the node, 1 where a walk does, -1 where no pavement does. */
  cover: Int8Array;
  /** Metres to the nearest carriageway edge, negative on the carriageway. */
  edge: Float32Array;
}

export interface GroundStrip { points: ReadonlyArray<{ x: number; z: number }>; half: number }

export class RoadNetwork {
  readonly roads: Road[];
  private readonly index: StationIndex;
  private readonly tiles: Array<Tile | undefined> = new Array(GRID * GRID);

  /**
   * @param ground survey ground with building pads, before any road grading
   * @param walks other pavements that need the drawn terrain kept below them
   * @param footprints building outlines whose foundations must keep their ground
   */
  constructor(paths: readonly PathSpec[], ground: Sampler, walks: readonly GroundStrip[], footprints: readonly Ring[]) {
    this.roads = paths.filter((p) => p.road).map(layOut).filter((r): r is Road => r !== null)
      .sort((a, b) => b.rank - a.rank || Number(SETS_GRADE.has(b.id)) - Number(SETS_GRADE.has(a.id)) ||
        Number(b.spec.road?.concrete ?? false) - Number(a.spec.road?.concrete ?? false) || b.half - a.half || b.stations.length - a.stations.length);
    this.roads.forEach((road, i) => { road.order = i; });
    this.index = new StationIndex(this.roads);
    this.profile(ground);
    this.widenDecks(walks);
    this.flareCorners();
    this.rasterise(footprints);
    this.cutWalkBeds(walks);
    this.shareFlat();
  }

  /** Tiles beside a single walk or road hold one number throughout most of their channels, so they share those arrays. */
  private shareFlat(): void {
    const flat = new Map<string, Float32Array | Int8Array>();
    for (const tile of this.tiles) {
      if (!tile) continue;
      for (const channel of ['y', 'mask', 'bed', 'cover', 'edge'] as const) {
        const values = tile[channel], [first] = values;
        if (!values.every((value) => value === first)) continue;
        const key = `${values.constructor.name} ${first}`;
        if (!flat.has(key)) flat.set(key, values);
        else (tile as Record<typeof channel, Float32Array | Int8Array>)[channel] = flat.get(key)!;
      }
    }
  }

  /** Drops what only the terrain mesh needs, once it is drawn: `bedAt` and `coverAt` answer nothing useful after this. */
  dropBeds(): void {
    const bed = new Float32Array(NODES * NODES), cover = new Int8Array(NODES * NODES).fill(-1);
    for (const tile of this.tiles) if (tile) { tile.bed = bed; tile.cover = cover; }
  }

  near(x: number, z: number, reach: number): RoadHit[] { return this.index.near(x, z, reach); }

  private profile(ground: Sampler): void {
    const onBridge = this.roads.filter((r) => r.stations.every((p) => p.bridge));
    // The bare-earth raster falls away early at abutments, so roads leading onto a bridge ignore their last metres.
    const abutments = this.roads.flatMap((r) => r.stations.filter((p, i) =>
      p.bridge && (!r.stations[i - 1]?.bridge || !r.stations[i + 1]?.bridge)));
    const nearAbutment = (road: Road) => {
      const own = abutments.filter((a) => a.x > road.minX - 12 && a.x < road.maxX + 12 && a.z > road.minZ - 12 && a.z < road.maxZ + 12 &&
        (road.stations.includes(a) || Math.min(...[road.stations[0], road.stations[road.stations.length - 1]].map((e) => Math.hypot(e.x - a.x, e.z - a.z))) < 12));
      return (p: Station) => own.some((a) => Math.hypot(p.x - a.x, p.z - a.z) < 11);
    };
    for (const road of this.roads) {
      if (onBridge.includes(road)) continue;
      fitProfile(road, ground, nearAbutment(road));
      this.spanBridges(road);
      this.easeOntoJunctions(road);
    }
    for (const road of onBridge) {
      const last = road.stations.length - 1;
      const ends = [0, last].map((i) => {
        const p = road.stations[i];
        const meet = this.near(p.x, p.z, 14).filter((h) => !onBridge.includes(h.road))
          .sort((a, b) => a.distance - b.distance)[0];
        const out = i ? 14 : -14;
        return meet ? { y: heightOn(meet.station, p.x, p.z, meet.road.half), fall: meet.station.fall * Math.sign(meet.station.tx * p.tx + meet.station.tz * p.tz) }
          : { y: ground(p.x + p.tx * out, p.z + p.tz * out), fall: 0 };
      });
      road.stations.forEach((p, i) => { p.y = lerp(ends[0].y, ends[1].y, i / last); p.fall = lerp(ends[0].fall, ends[1].fall, i / last); });
    }
  }

  /** Carries the grade straight across bridge spans inside a longer road. */
  private spanBridges({ stations }: Road): void {
    for (let i = 1; i < stations.length; i++) {
      if (!stations[i].bridge || stations[i - 1].bridge) continue;
      let j = i;
      while (j < stations.length - 1 && stations[j].bridge) j++;
      const a = stations[i - 1], b = stations[j];
      for (let k = i; k < j; k++) {
        const t = (stations[k].s - a.s) / (b.s - a.s);
        stations[k].y = lerp(a.y, b.y, t);
        stations[k].fall = lerp(a.fall, b.fall, t);
      }
      i = j;
    }
  }

  private widenDecks(walks: readonly GroundStrip[]): void {
    for (const { points, half } of walks) {
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i], length = Math.hypot(b.x - a.x, b.z - a.z);
        if (length < 0.5) continue;
        const tx = (b.x - a.x) / length, tz = (b.z - a.z) / length;
        for (let s = 0; s <= length; s += Math.min(length, 6)) {
          const x = a.x + tx * s, z = a.z + tz * s;
          const hit = this.bridgeBeside(x, z, tx, tz);
          if (!hit) continue;
          const aside = (z - hit.station.z) * hit.station.tx - (x - hit.station.x) * hit.station.tz;
          const reach = Math.abs(aside) + half + 0.45;
          if (aside < 0) hit.road.deckLeft = Math.max(hit.road.deckLeft, reach); else hit.road.deckRight = Math.max(hit.road.deckRight, reach);
        }
      }
    }
  }

  private bridgeBeside(x: number, z: number, tx: number, tz: number): RoadHit | undefined {
    return this.near(x, z, 14).find(({ road, station, distance, along }) => station.bridge && Math.abs(along) < STEP &&
      distance < road.half + 3 && Math.abs(station.tx * tx + station.tz * tz) > 0.94);
  }

  /** Deck height for a walk heading (tx, tz) that crosses on a road bridge, or null for one that stays on the ground. */
  deckAt(x: number, z: number, tx: number, tz: number): number | null {
    const hit = this.bridgeBeside(x, z, tx, tz);
    if (!hit) return null;
    const { station: p, road } = hit;
    const aside = (z - p.z) * p.tx - (x - p.x) * p.tz;
    const next = road.stations[Math.min(road.stations.length - 1, Math.round(p.s / STEP) + 1)] ?? p;
    return p.y + p.fall * clamp(aside, -road.half, road.half) + (next.s > p.s ? (next.y - p.y) / (next.s - p.s) : 0) * hit.along;
  }

  /** Lifts or lowers a road near every more important road it meets so both surfaces agree there. */
  private easeOntoJunctions(road: Road): void {
    const { stations } = road;
    const fix = stations.map((p) => {
      if (p.bridge) return null;
      const host = this.near(p.x, p.z, 14).filter((h) => h.road.order < road.order && !h.station.bridge && Math.abs(h.along) < STEP && (h.distance < h.road.half ||
          // Carriageways that split or merge share one surface until their kerbs part.
          h.distance < h.road.half + road.half + 0.6 && Math.abs(h.station.tx * p.tx + h.station.tz * p.tz) > 0.9))
        .sort((a, b) => a.road.order - b.road.order)[0];
      if (!host) return null;
      const target = heightOn(host.station, p.x, p.z, host.road.half);
      const across = heightOn(host.station, p.x - p.tz, p.z + p.tx, host.road.half) - target;
      return Math.abs(target - p.y) > LEVEL_GAP ? null : { dy: target - p.y, dfall: across - p.fall };
    });
    const before: Array<number | null> = [], after: Array<number | null> = [];
    for (let i = 0, last: number | null = null; i < fix.length; i++) before[i] = last = fix[i] ? i : last;
    for (let i = fix.length - 1, next: number | null = null; i >= 0; i--) after[i] = next = fix[i] ? i : next;
    stations.forEach((p, i) => {
      let weight = 0, dy = 0, dfall = 0;
      for (const j of new Set([before[i], after[i]])) {
        const f = j === null ? null : fix[j];
        if (!f || j === null) continue;
        const w = 1 - smoothstep(0, JUNCTION_EASE, Math.abs(stations[j].s - p.s));
        weight += w; dy += w * f.dy; dfall += w * f.dfall;
      }
      const k = Math.max(1, weight);
      p.y += dy / k;
      p.fall = clamp(p.fall + dfall / k, -0.12, 0.12);
    });
  }

  /** Widens a side street towards the road it joins with a circular kerb return on each side. */
  private flareCorners(): void {
    for (const road of this.roads) {
      for (const p of road.stations) {
        if (p.bridge) continue;
        const hosts = this.near(p.x, p.z, 30).filter((h) => h.road.order < road.order && !h.station.bridge &&
          Math.abs(h.station.tx * p.tx + h.station.tz * p.tz) < 0.78 && Math.abs(h.station.y - p.y) < LEVEL_GAP);
        for (const side of [-1, 1] as const) {
          for (const { road: host } of hosts) {
            const r = cornerRadius(road, host);
            // Walk outwards while the point still lies inside the fillet between both kerbs. A host that ends
            // here, or curves away like a roundabout, stops the flare instead of leaving a stub behind it.
            let extra = 0;
            for (let u = 0.25; u <= r; u += 0.25) {
              const reach = side * (road.half + u);
              const hit = this.near(p.x - p.tz * reach, p.z + p.tx * reach, host.half + r).find((h) => h.road === host);
              if (!hit || Math.abs(hit.along) > STEP * 1.2) break;
              const gap = Math.max(0, hit.distance - host.half);
              if (gap > 0 && u > r - Math.sqrt(r * r - (r - gap) ** 2)) break;
              extra = u;
            }
            const key = side < 0 ? 'left' : 'right';
            p[key] = Math.max(p[key], road.half + extra);
          }
        }
      }
    }
  }

  private tileAt(tx: number, tz: number): Tile | undefined {
    return tx < 0 || tz < 0 || tx >= GRID || tz >= GRID ? undefined : this.tiles[tz * GRID + tx];
  }

  private ensureTile(key: number): Tile {
    return this.tiles[key] ??= { y: new Float32Array(NODES * NODES), mask: new Float32Array(NODES * NODES),
      bed: new Float32Array(NODES * NODES), cover: new Int8Array(NODES * NODES).fill(-1), edge: new Float32Array(NODES * NODES).fill(FAR) };
  }

  private rasterise(footprints: readonly Ring[]): void {
    const walls = new FootprintIndex(footprints);
    // Per-node running composites, kept only while building: pavement-level and bank-level sums.
    const banks = new Map<number, Float32Array>();
    const solid = new Map<number, Float32Array>();
    /** Scratch tiles go from road to road, because new ones for every road came to hundreds of megabytes. */
    const spare: { d: Float32Array; y: Float32Array }[] = [];
    for (let r = this.roads.length - 1; r >= 0; r--) {
      const road = this.roads[r];
      const terraced = new Set<number>();
      for (const p of road.stations) {
        if (p.bridge) continue;
        for (const { road: other, station, distance } of this.near(p.x, p.z, 16)) {
          const step = Math.abs(station.y - p.y);
          if (other !== road && !station.bridge && step > 0.6 && step < 3 && distance < road.half + other.half + 1 &&
            Math.abs(station.tx * p.tx + station.tz * p.tz) > 0.9) terraced.add(other.order);
        }
      }
      const nearest = new Map<number, { d: Float32Array; y: Float32Array }>();
      road.stations.forEach((p, i) => {
        if (p.bridge) return;
        const reach = Math.max(p.left, p.right) + SHOULDER + BLEND;
        for (let tx = Math.floor((p.x - reach - ORIGIN) / TILE); tx <= Math.floor((p.x + reach - ORIGIN) / TILE); tx++) {
          for (let tz = Math.floor((p.z - reach - ORIGIN) / TILE); tz <= Math.floor((p.z + reach - ORIGIN) / TILE); tz++) {
            if (tx < 0 || tz < 0 || tx >= GRID || tz >= GRID) continue;
            const key = tz * GRID + tx;
            let scratch = nearest.get(key);
            if (!scratch) {
              nearest.set(key, scratch = spare.pop() ?? { d: new Float32Array(NODES * NODES), y: new Float32Array(NODES * NODES) });
              scratch.d.fill(1e9);
            }
            const ox = ORIGIN + tx * TILE, oz = ORIGIN + tz * TILE;
            const i0 = Math.max(0, Math.ceil(p.x - reach - ox)), i1 = Math.min(TILE, Math.floor(p.x + reach - ox));
            const j0 = Math.max(0, Math.ceil(p.z - reach - oz)), j1 = Math.min(TILE, Math.floor(p.z + reach - oz));
            const open = !road.closed && (i === 0 || i === road.stations.length - 1);
            for (let j = j0; j <= j1; j++) {
              for (let k = i0; k <= i1; k++) {
                const dx = ox + k - p.x, dz = oz + j - p.z;
                const t = dx * p.tx + dz * p.tz;
                // Each station owns the slab halfway to its neighbours; ends own everything beyond them.
                const aside = dz * p.tx - dx * p.tz;
                const beyondEnd = open && (i === 0 ? t < 0 : t > 0);
                if (Math.abs(t) > STEP * 0.75 + Math.abs(aside) * 0.12 && !beyondEnd) continue;
                const half = aside < 0 ? p.left : p.right;
                const e = beyondEnd ? Math.hypot(t, Math.max(0, Math.abs(aside) - half)) : Math.abs(aside) - half;
                const n = j * NODES + k;
                const slope = i < road.stations.length - 1 ? (road.stations[i + 1].y - p.y) / STEP : (p.y - road.stations[i - 1].y) / STEP;
                // Prefer the station that sees the node most squarely when several claim it.
                const rankKey = e + Math.abs(t) * 0.01;
                if (rankKey >= scratch.d[n]) continue;
                scratch.d[n] = rankKey;
                scratch.y[n] = p.y + slope * clamp(t, -STEP, STEP) + p.fall * clamp(aside, -half - SHOULDER, half + SHOULDER);
              }
            }
          }
        }
      });
      for (const [key, { d, y }] of nearest) {
        const tile = this.ensureTile(key);
        let bank = banks.get(key), core = solid.get(key);
        if (!bank) banks.set(key, bank = new Float32Array(NODES * NODES * 2));
        if (!core) solid.set(key, core = new Float32Array(NODES * NODES * 4));
        for (let n = 0; n < d.length; n++) {
          const e = d[n];
          if (e > SHOULDER + BLEND) continue;
          tile.edge[n] = Math.min(tile.edge[n], e);
          const reach = 1 - smoothstep(SHOULDER, SHOULDER + BLEND, e);
          const cover = 1 - smoothstep(0, 1.2, e);
          bank[2 * n] += reach * reach * y[n];
          bank[2 * n + 1] += reach * reach;
          // Higher-priority roads come later and are laid over what is there.
          // Two carriageways at different levels keep their own side instead.
          const split = core[4 * n + 1] > 0 && terraced.has(core[4 * n + 3]) && Math.abs(core[4 * n] - y[n]) > 0.6;
          if (cover > 0 && !(split && core[4 * n + 2] < e)) {
            const under = split ? 0 : core[4 * n + 1] * (1 - cover);
            core[4 * n] = (core[4 * n] * under + y[n] * cover) / (under + cover);
            core[4 * n + 1] = Math.min(1, under + cover);
            core[4 * n + 2] = e;
            core[4 * n + 3] = road.order;
          }
          tile.mask[n] = Math.max(tile.mask[n], reach);
          tile.bed[n] = Math.max(tile.bed[n], ROAD_BED * clamp((0.5 - e) / 1.3, 0, 1));
          if (e < 0.05) tile.cover[n] = 0;
        }
        spare.push(nearest.get(key)!);
      }
    }
    for (const [key, bank] of banks) {
      const tile = this.tiles[key]!;
      const core = solid.get(key)!;
      const ox = ORIGIN + (key % GRID) * TILE, oz = ORIGIN + Math.floor(key / GRID) * TILE;
      for (let n = 0; n < tile.mask.length; n++) {
        if (tile.mask[n] <= 0) continue;
        const pavement = core[4 * n + 1];
        const bankY = bank[2 * n] / bank[2 * n + 1];
        tile.y[n] = pavement > 0 ? lerp(bankY, core[4 * n], pavement) : bankY;
        if (pavement < 1) {
          const wall = walls.distance(ox + n % NODES, oz + Math.floor(n / NODES), 2.5);
          tile.mask[n] *= Math.max(pavement, smoothstep(0.4, 2.5, wall));
        }
      }
      letGo(bank, core);
    }
  }

  private cutWalkBeds(walks: readonly GroundStrip[]): void {
    for (const { points, half } of walks) {
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i];
        const dx = b.x - a.x, dz = b.z - a.z, square = dx * dx + dz * dz;
        if (square < 1e-6) continue;
        const reach = half + 1;
        const x0 = Math.ceil(Math.min(a.x, b.x) - reach), x1 = Math.floor(Math.max(a.x, b.x) + reach);
        const z0 = Math.ceil(Math.min(a.z, b.z) - reach), z1 = Math.floor(Math.max(a.z, b.z) + reach);
        for (let z = z0; z <= z1; z++) {
          for (let x = x0; x <= x1; x++) {
            const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / square, 0, 1);
            const e = Math.hypot(x - a.x - t * dx, z - a.z - t * dz) - half;
            if (e > reach - half) continue;
            this.markWalk(x, z, WALK_BED * clamp((0.25 - e) / 0.6, 0, 1), e < 0.05);
          }
        }
      }
    }
  }

  private markWalk(x: number, z: number, bed: number, covered: boolean): void {
    const gx = x - ORIGIN, gz = z - ORIGIN;
    // Nodes on a tile edge are stored in every tile that shares them.
    for (let tx = Math.ceil(gx / TILE) - 1; tx <= Math.floor(gx / TILE); tx++) {
      for (let tz = Math.ceil(gz / TILE) - 1; tz <= Math.floor(gz / TILE); tz++) {
        if (tx < 0 || tz < 0 || tx >= GRID || tz >= GRID) continue;
        const tile = this.ensureTile(tz * GRID + tx);
        const n = (gz - tz * TILE) * NODES + gx - tx * TILE;
        tile.bed[n] = Math.max(tile.bed[n], bed);
        if (covered && tile.cover[n] < 0) tile.cover[n] = 1;
      }
    }
  }

  private read(channel: 'bed' | 'edge', tile: Tile, fx: number, fz: number): number {
    const i = Math.min(TILE - 1, Math.floor(fx)), j = Math.min(TILE - 1, Math.floor(fz));
    const u = fx - i, v = fz - j, n = j * NODES + i, a = tile[channel];
    return (a[n] * (1 - u) + a[n + 1] * u) * (1 - v) + (a[n + NODES] * (1 - u) + a[n + NODES + 1] * u) * v;
  }

  /** Ground after grading, given the ungraded height there. */
  grade(x: number, z: number, ground: number): number {
    const gx = x - ORIGIN, gz = z - ORIGIN;
    const tx = Math.floor(gx / TILE), tz = Math.floor(gz / TILE);
    const tile = this.tileAt(tx, tz);
    if (!tile) return ground;
    const fx = gx - tx * TILE, fz = gz - tz * TILE;
    const i = Math.min(TILE - 1, Math.floor(fx)), j = Math.min(TILE - 1, Math.floor(fz));
    const u = fx - i, v = fz - j, n = j * NODES + i;
    const { mask, y } = tile;
    const a = mask[n] * (1 - u) * (1 - v), b = mask[n + 1] * u * (1 - v), c = mask[n + NODES] * (1 - u) * v, d = mask[n + NODES + 1] * u * v;
    const share = a + b + c + d;
    return share <= 0 ? ground : ground * (1 - share) + a * y[n] + b * y[n + 1] + c * y[n + NODES] + d * y[n + NODES + 1];
  }

  /** How far the drawn terrain is cut below the ground here. */
  bedAt(x: number, z: number): number {
    const gx = x - ORIGIN, gz = z - ORIGIN;
    const tx = Math.floor(gx / TILE), tz = Math.floor(gz / TILE);
    const tile = this.tileAt(tx, tz);
    return tile ? this.read('bed', tile, gx - tx * TILE, gz - tz * TILE) : 0;
  }

  /** Metres to the nearest carriageway edge, negative on the carriageway, up to 5 m away. */
  edgeAt(x: number, z: number): number {
    const gx = x - ORIGIN, gz = z - ORIGIN;
    const tx = Math.floor(gx / TILE), tz = Math.floor(gz / TILE);
    const tile = this.tileAt(tx, tz);
    return tile ? this.read('edge', tile, gx - tx * TILE, gz - tz * TILE) : FAR;
  }

  /** 1 where pavement covers this whole-metre point, 0 where only graded ground or a bed edge is near, -1 elsewhere. */
  coverAt(x: number, z: number): number {
    const gx = Math.round(x) - ORIGIN, gz = Math.round(z) - ORIGIN;
    const tx = Math.floor(gx / TILE), tz = Math.floor(gz / TILE);
    const tile = this.tileAt(tx, tz);
    if (!tile) return -1;
    const n = (gz - tz * TILE) * NODES + gx - tx * TILE;
    return tile.cover[n] >= 0 ? 1 : tile.mask[n] > 0.02 || tile.bed[n] > 0 ? 0 : -1;
  }

  /** Whether any grading or pavement touches this rectangle (tile resolution). */
  touches(minX: number, minZ: number, maxX: number, maxZ: number): boolean {
    for (let tz = Math.floor((minZ - ORIGIN) / TILE); tz <= Math.floor((maxZ - ORIGIN) / TILE); tz++) {
      for (let tx = Math.floor((minX - ORIGIN) / TILE); tx <= Math.floor((maxX - ORIGIN) / TILE); tx++) if (this.tileAt(tx, tz)) return true;
    }
    return false;
  }
}

class FootprintIndex {
  /** Outlines as x and z in turn. */
  private readonly cells = new Map<number, Float64Array[]>();

  constructor(rings: readonly Ring[]) {
    for (const ring of rings) {
      const xs = ring.map(([x]) => x), zs = ring.map(([, z]) => z), flat = Float64Array.from(ring.flat());
      for (let cx = Math.floor((Math.min(...xs) - 4) / 32); cx <= Math.floor((Math.max(...xs) + 4) / 32); cx++) {
        for (let cz = Math.floor((Math.min(...zs) - 4) / 32); cz <= Math.floor((Math.max(...zs) + 4) / 32); cz++) {
          const key = (cx + 512) * 1024 + cz + 512;
          const cell = this.cells.get(key);
          if (cell) cell.push(flat); else this.cells.set(key, [flat]);
        }
      }
    }
  }

  /** Distance to the nearest outline, 0 inside one, capped at `reach`. */
  distance(x: number, z: number, reach: number): number {
    let best = reach;
    const rings = this.cells.get((Math.floor(x / 32) + 512) * 1024 + Math.floor(z / 32) + 512);
    if (!rings) return best;
    for (const ring of rings) {
      let odd = false;
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const ax = ring[i], az = ring[i + 1], bx = ring[j], bz = ring[j + 1];
        const dx = bx - ax, dz = bz - az;
        const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
        if ((az > z) !== (bz > z) && x < dx * (z - az) / dz + ax) odd = !odd;
      }
      if (odd) return 0;
    }
    return best;
  }
}

let active: RoadNetwork | null = null;

/** Registry read by terrain.ts, so the heightfield does not depend on the path catalogue. */
export function setRoadNetwork(network: RoadNetwork | null): void { active = network; }
export function roadNetwork(): RoadNetwork | null { return active; }
