#!/usr/bin/env node
/**
 * Rebuilds src/world/walkAlignments.json: smooth centrelines for the campus footpaths.
 *
 * PATHS carries OSM footways reduced with a 2 m tolerance, which facets every bend. This script
 *   1. puts back the OpenStreetMap nodes between the vertices a path kept,
 *   2. rounds bends, also across the point where one footway carries on as another, and leaves lone
 *      sharp corners (plazas, building approaches) sharp,
 *   3. moves the ends of side walks onto the rounded line of the walk they join,
 *   4. moves a sidewalk that overlaps the kerb of its street out against it,
 *   5. cuts out the parts that run through the inside of a building.
 * Every record keeps a hash of the source line, so a path edited later falls back to its own points until
 * the script is run again.
 *
 *   node scripts/build_walk_alignments.mjs [--report]
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';

const OUT = 'src/world/walkAlignments.json';
const MAX_CUT = 0.7;           // m, a gentle bend may leave the mapped vertex by this much
const MAX_CUT_STREET = 1.7;    // m, where a sidewalk turns a street corner
const MAX_TURN = 7 * Math.PI / 180; // heading change per output vertex
const MIN_STEP = 0.12;         // m, between output vertices
const JITTER = 1.4;            // m, mapped nodes closer than this are survey jitter
const LONE_CORNER = 52 * Math.PI / 180;
const SAME = 0.3;              // m, points this close are one junction
/** Surveyed stone walks and lines that authored walls, decks or paving were fitted to. */
const FIXED = /^(library_walk|ridge_walk|warren_mall|snake_path|scripps_boardwalk|geisel_)/;
/** Buildings whose footprint has a walk running through the open: courts, arcades and breezeways. */
const OPEN_BUILDINGS = new Set(['price_center_west', 'price_center_east', 'osm_engineering_ii_8818427', 'urey_hall',
  'osm_student_services_center_31842124', 'sio_hubbs_hall', 'osm_humanities_social_sciences_31816208', 'osm_spiess_hall_31817925']);

async function loadSource() {
  const out = path.resolve(`.tmp_walks_${process.pid}.mjs`);
  await esbuild.build({
    stdin: { contents: `export { WALK_SOURCE, BUILDINGS } from './src/world/campusData'; export { geoToWorld } from './src/world/projection';
      export { walkHash } from './src/world/walkAlignment';`, resolveDir: process.cwd(), loader: 'ts' },
    bundle: true, format: 'esm', platform: 'node', external: ['three'], outfile: out, logLevel: 'error',
  });
  try { return await import(pathToFileURL(out).href); } finally { fs.unlinkSync(out); }
}

const { WALK_SOURCE, BUILDINGS, geoToWorld, walkHash } = await loadSource();
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const world = (p) => { const w = geoToWorld(p); return [w.x, w.z]; };
const toSegment = (p, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return { t, q: [a[0] + dx * t, a[1] + dz * t], d: Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t) };
};
const toLine = (p, line) => {
  let best = { d: Infinity };
  for (let i = 1; i < line.length; i++) { const hit = toSegment(p, line[i - 1], line[i]); if (hit.d < best.d) best = { ...hit, i }; }
  return best;
};

// 1. Original nodes. A path's own way comes first; joined footways may need a neighbour.
const osm = JSON.parse(fs.readFileSync('data/raw/osm_ucsd.json', 'utf8'));
const ways = osm.paths.filter((w) => !['primary', 'secondary', 'tertiary', 'residential', 'unclassified'].includes(w.highway))
  .map((w) => ({ id: w.osmId.slice(4), points: w.points.map(world) }));
const cells = new Map();
for (const way of ways) way.points.forEach((p, i) => {
  const key = `${Math.round(p[0] / 4)},${Math.round(p[1] / 4)}`;
  if (!cells.has(key)) cells.set(key, []);
  cells.get(key).push([way, i]);
});
const nodesNear = (p) => {
  const out = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    for (const [way, k] of cells.get(`${Math.round(p[0] / 4) + i},${Math.round(p[1] / 4) + j}`) ?? []) if (dist(way.points[k], p) < 0.6) out.push([way, k]);
  }
  return out;
};
function densify(id, points) {
  const out = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]], L = dist(a, b);
    let inner = [];
    if (L > 3) {
      const ends = nodesNear(b);
      const options = nodesNear(a).flatMap(([way, k]) => ends.filter(([other]) => other === way).map(([, m]) => ({ way, k, m })))
        .filter(({ k, m }) => Math.abs(k - m) > 1).sort((x, y) => Number(id.includes(y.way.id)) - Number(id.includes(x.way.id)));
      for (const { way, k, m } of options) {
        const run = k < m ? way.points.slice(k + 1, m) : way.points.slice(m + 1, k).reverse();
        if (run.every((p) => toSegment(p, a, b).d < 3)) { inner = run; break; }
      }
    }
    out.push(...inner.filter((p, k) => dist(p, k ? inner[k - 1] : a) > 0.2), b);
  }
  return out;
}

const all = WALK_SOURCE.map((spec) => ({ spec, id: spec.id, half: spec.widthMeters / 2, raw: spec.points.map(world) }));
const isRoad = ({ spec }) => Boolean(spec.road);
const walks = all.filter(({ spec }) => !spec.road && !spec.isElevatedTrack && !spec.stairs && !spec.crossing && !FIXED.test(spec.id) && spec.surface !== 'boardwalk');
for (const walk of walks) {
  const line = densify(walk.id, walk.raw);
  // Survey jitter: a vertex right beside its neighbour adds a kink, not a bend.
  for (let i = 1; i < line.length - 1;) if (dist(line[i], line[i - 1]) < JITTER || dist(line[i], line[i + 1]) < JITTER && i < line.length - 2) line.splice(i, 1); else i++;
  // A spur that runs out and straight back is a mapping slip.
  for (let i = 1; i < line.length - 1;) {
    const u = [line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]], v = [line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]];
    const turn = Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]));
    if (turn > 2.7 && Math.min(Math.hypot(...u), Math.hypot(...v)) < 6) line.splice(i, 1); else i++;
  }
  walk.line = line;
}
for (const other of all) other.line ??= other.raw;

const roads = all.filter(isRoad);
const nearRoad = (p) => roads.some((r) => toLine(p, r.raw).d < r.half + 9);
const ends = [];
for (const item of all) if (!isRoad(item)) {
  ends.push({ item, at: 0 }, { item, at: 1 });
}
const pointOf = ({ item, at }) => at ? item.line.at(-1) : item.line[0];

// 2. Bends. `corner` returns the curve that replaces a vertex, or null where the corner stays sharp.
const turnAt = (a, b, c) => Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]));
function corner(before, a, b, c, after, roomA, roomB) {
  const turn = turnAt(a, b, c), size = Math.abs(turn);
  if (size < 0.02) return [b];
  const la = dist(a, b), lb = dist(b, c);
  const joins = (p, q, r, L) => p && r && L < 9 && turnAt(p, q, r) * turn > 0 && Math.abs(turnAt(p, q, r)) > 0.17;
  const street = size > 0.6 && nearRoad(b);
  if (size > LONE_CORNER && !street && !joins(before, a, b, la) && !joins(b, c, after, lb)) return null;
  if (size > 2.4) return null;
  const cut = street ? MAX_CUT_STREET : size > 0.7 ? 1.1 : MAX_CUT;
  const t = Math.min(la * roomA, lb * roomB, 2 * cut / Math.sin(size / 2));
  const p0 = [b[0] + (a[0] - b[0]) / la * t, b[1] + (a[1] - b[1]) / la * t], p2 = [b[0] + (c[0] - b[0]) / lb * t, b[1] + (c[1] - b[1]) / lb * t];
  // An even count, so the middle of the curve is always a vertex.
  const steps = 2 * Math.max(1, Math.ceil(size / MAX_TURN / 2));
  return Array.from({ length: steps + 1 }, (_, k) => {
    const s = k / steps, r = 1 - s;
    return [0, 1].map((i) => r * r * p0[i] + 2 * r * s * b[i] + s * s * p2[i]);
  });
}

/** The one walk that carries on past this end, or undefined at a real junction. */
function carriesOn({ item, at }) {
  const p = pointOf({ item, at });
  const others = ends.filter((e) => !(e.item === item && e.at === at) && dist(pointOf(e), p) < SAME);
  if (others.length !== 1 || !others[0].item.spec || !walks.includes(others[0].item)) return undefined;
  const next = others[0];
  if (Math.abs(next.item.half - item.half) > 0.05 || next.item.spec.surface !== item.spec.surface) return undefined;
  if (all.some((o) => o !== item && o !== next.item && toLine(p, o.raw).d < SAME)) return undefined;
  return next;
}

const sharp = [];
for (const walk of walks) {
  const { line } = walk, n = line.length;
  const closed = dist(line[0], line[n - 1]) < 0.05 && n > 3;
  const out = [];
  const add = (p) => { if (!out.length || dist(p, out.at(-1)) > MIN_STEP) out.push(p); };
  const joint = (at) => {
    const next = closed ? { item: walk, at: 1 - at } : carriesOn({ item: walk, at });
    if (!next) return null;
    const far = (l, end, k) => end ? l[l.length - 1 - k] : l[k];
    const own = line, theirs = next.item.line;
    // Curve from this walk (inwards) through the shared point into the next; keep our half.
    const curve = corner(far(own, at, 2), far(own, at, 1), far(own, at, 0), far(theirs, next.at, 1), far(theirs, next.at, 2), 0.45, 0.45);
    return curve && curve.length > 1 ? curve.slice(0, (curve.length >> 1) + 1) : null;
  };
  const head = joint(0), tail = joint(1);
  if (head) head.reverse().forEach(add); else add(line[0]);
  for (let i = 1; i < n - 1; i++) {
    const free = (k) => k === 0 || k === n - 1;
    const curve = corner(line[i - 2], line[i - 1], line[i], line[i + 1], line[i + 2], free(i - 1) && !head ? 0.85 : 0.45, free(i + 1) && !tail ? 0.85 : 0.45);
    if (curve) curve.forEach(add); else { add(line[i]); sharp.push([walk.id, ...line[i].map(Math.round), Math.round(turnAt(line[i - 1], line[i], line[i + 1]) * 180 / Math.PI)]); }
  }
  if (tail) tail.forEach(add);
  else { if (out.length > 1 && dist(line[n - 1], out.at(-1)) < MIN_STEP) out.pop(); out.push(line[n - 1]); }
  walk.smooth = out;
}

// 3. A sidewalk drawn over the kerb of the street beside it moves out until it lies against the kerb.
const KERB = 0.2, EASE = 9;
const streets = roads.filter(({ spec }) => !spec.road.bridges?.length);
const starts = new Map(ends.filter(({ item }) => item.smooth).map((e) => [e, e.at ? e.item.smooth.at(-1) : e.item.smooth[0]]));
let eased = 0;
for (const walk of walks) {
  const samples = [];
  walk.smooth.forEach((p, i) => {
    const a = walk.smooth[i - 1], count = i ? Math.ceil(dist(a, p) / 1.2) : 1;
    for (let k = 1; k <= count; k++) samples.push({ p: i ? [0, 1].map((c) => a[c] + (p[c] - a[c]) * k / count) : p, s: i ? samples.at(-1).s + dist(a, p) / count : 0, push: null });
  });
  samples.forEach((sample, i) => {
    const { p } = sample, a = samples[Math.max(0, i - 1)].p, b = samples[Math.min(samples.length - 1, i + 1)].p, L = dist(a, b) || 1;
    for (const { raw, half } of streets) {
      const { d, q, i: k } = toLine(p, raw), need = half + KERB + walk.half - d;
      if (need < 0.02 || need > 1.5 || d < 0.5) continue;
      const u = raw[k - 1], v = raw[k];
      if (Math.abs((b[0] - a[0]) * (v[0] - u[0]) + (b[1] - a[1]) * (v[1] - u[1])) / L / (dist(u, v) || 1) < 0.94) continue;
      if (!sample.push || need > sample.push[2]) sample.push = [(p[0] - q[0]) / d, (p[1] - q[1]) / d, need];
    }
  });
  if (!samples.some(({ push }) => push)) continue;
  eased++;
  // Ease each push in along the walk, then level it off so the line keeps an even curve.
  const pushes = samples.map(({ s }) => samples.reduce((best, { push, s: at }) => {
    const weight = push ? push[2] * (Math.abs(at - s) < EASE ? 0.5 + 0.5 * Math.cos((at - s) / EASE * Math.PI) : 0) : 0;
    return weight > best[2] ? [push[0], push[1], weight] : best;
  }, [0, 0, 0]));
  const moved = samples.map(({ p, s }, i) => {
    let x = 0, z = 0, sum = 0;
    pushes.forEach(([nx, nz, by], k) => {
      const weight = Math.max(0, 1 - Math.abs(samples[k].s - s) / 3);
      x += nx * by * weight; z += nz * by * weight; sum += weight;
    });
    return i && i < samples.length - 1 ? [p[0] + x / sum, p[1] + z / sum] : [p[0] + pushes[i][0] * pushes[i][2], p[1] + pushes[i][1] * pushes[i][2]];
  });
  // Drop the samples that the line does not need.
  const keep = [0], last = moved.length - 1;
  while (keep.at(-1) < last) {
    let to = keep.at(-1) + 1;
    while (to < last && moved.slice(keep.at(-1) + 1, to + 1).every((p) => toSegment(p, moved[keep.at(-1)], moved[to + 1]).d < 0.008)) to++;
    keep.push(to);
  }
  walk.smooth = keep.map((i) => moved[i]);
}
// Walks that shared an end still do.
for (const [end, before] of starts) {
  const set = [...starts].filter(([, p]) => dist(p, before) < 0.02).map(([e]) => e);
  if (set.length < 2) continue;
  const now = set.map(({ item, at }) => at ? item.smooth.at(-1) : item.smooth[0]);
  const mean = [0, 1].map((c) => now.reduce((sum, p) => sum + p[c], 0) / now.length);
  for (const { item, at } of set) item.smooth[at ? item.smooth.length - 1 : 0] = mean;
}

// 3a. Side walks follow the walk they meet.
for (const walk of walks) for (const at of [0, 1]) {
  const old = pointOf({ item: walk, at });
  for (const host of walks) {
    if (host === walk || toLine(old, host.line).d > SAME) continue;
    const hostEnd = Math.min(dist(old, host.line[0]), dist(old, host.line.at(-1))) < SAME;
    if (hostEnd) continue;
    const { q, d } = toLine(old, host.smooth);
    if (d > 0.01 && d < 2.5) walk.smooth[at ? walk.smooth.length - 1 : 0] = q;
    break;
  }
}

// 3b. A walk that stops a few steps short of the one ahead of it runs on to meet it.
let bridged = 0;
for (const walk of walks) for (const at of [0, 1]) {
  const p = at ? walk.smooth.at(-1) : walk.smooth[0], from = at ? walk.smooth.at(-2) : walk.smooth[1];
  const others = all.filter((o) => o !== walk && !isRoad(o) && !o.spec.isElevatedTrack && !o.spec.stairs);
  const lineOf = (o) => o.smooth ?? o.line;
  if (others.some((o) => toLine(p, lineOf(o)).d < o.half + 0.4) || nearRoad(p)) continue;
  const L = dist(from, p) || 1, ahead = (k) => [p[0] + (p[0] - from[0]) / L * k, p[1] + (p[1] - from[1]) / L * k];
  search: for (let k = 0.5; k <= 4; k += 0.5) for (const o of others) {
    const { q, d } = toLine(ahead(k), lineOf(o));
    if (d > o.half || dist(q, p) > 5) continue;
    if (at) walk.smooth.push(q); else walk.smooth.unshift(q);
    bridged++;
    break search;
  }
}

// 4. Buildings.
const rings = BUILDINGS.filter((b) => b.height > 0.45 && b.footprint?.length >= 3 && !OPEN_BUILDINGS.has(b.id))
  .flatMap((b) => [b.footprint, ...b.additionalFootprints ?? []].map((ring) => {
    const points = ring.map(world), xs = points.map((p) => p[0]), zs = points.map((p) => p[1]);
    return { id: b.id, points, box: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] };
  }));
const depthInside = (p) => {
  let worst = 0, id;
  for (const { id: building, points, box } of rings) {
    if (p[0] < box[0] || p[0] > box[1] || p[1] < box[2] || p[1] > box[3]) continue;
    let odd = false, near = Infinity;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const a = points[i], b = points[j];
      near = Math.min(near, toSegment(p, a, b).d);
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) odd = !odd;
    }
    if (odd && near > worst) { worst = near; id = building; }
  }
  return { depth: worst, id };
};
const cuts = [];
function outsideRuns(walk) {
  const samples = [];
  walk.smooth.forEach((p, i) => {
    if (i) {
      const a = walk.smooth[i - 1], count = Math.ceil(dist(a, p) / 0.5);
      for (let k = 1; k < count; k++) samples.push({ p: [0, 1].map((c) => a[c] + (p[c] - a[c]) * k / count), extra: true });
    }
    samples.push({ p, extra: false });
  });
  const hits = samples.map(({ p }) => depthInside(p));
  // Lines that only graze a wall, or reach a door just inside it, stay whole.
  const blocked = hits.map((h) => h.depth > 0.5);
  if (!blocked.some(Boolean)) return [walk.smooth];
  const runs = [[]];
  samples.forEach((s, i) => {
    if (blocked[i]) { if (runs.at(-1).length) { runs.at(-1).push(s.p); runs.push([]); } return; }
    if (!s.extra || blocked[i - 1] || blocked[i + 1]) runs.at(-1).push(s.p);
  });
  cuts.push([walk.id, blocked.filter(Boolean).length / 2, [...new Set(hits.filter((h) => h.depth > 0.5).map((h) => h.id))].join()]);
  return runs.filter((run) => run.length > 1 && run.reduce((sum, p, i) => sum + (i ? dist(p, run[i - 1]) : 0), 0) > 1.5);
}

const lines = [];
let vertices = 0;
for (const walk of walks) {
  const runs = outsideRuns(walk);
  const same = runs.length === 1 && runs[0].length === walk.raw.length && runs[0].every((p, i) => dist(p, walk.raw[i]) < 0.02);
  if (same) continue;
  vertices += runs.reduce((sum, run) => sum + run.length, 0);
  const record = [walkHash(walk.spec), ...runs.map((run) => run.flatMap((p) => p.map((v) => Math.round(v * 100) / 100)))];
  lines.push(`    ${JSON.stringify(walk.id)}: ${JSON.stringify(record)}`);
}
fs.writeFileSync(OUT, `{\n  "source": "OpenStreetMap (ODbL) via scripts/build_walk_alignments.mjs",\n  "walks": {\n${lines.join(',\n')}\n  }\n}\n`);
console.log(`${lines.length} of ${walks.length} walks, ${vertices} vertices -> ${OUT} (${(fs.statSync(OUT).size / 1024).toFixed(0)} kB); ${sharp.length} corners kept sharp; ${cuts.length} walks cut at buildings; ${bridged} short gaps closed; ${eased} sidewalks moved off a kerb`);
if (process.argv.includes('--report')) {
  for (const row of sharp) console.log('sharp', ...row);
  for (const row of cuts) console.log('cut', ...row);
}
