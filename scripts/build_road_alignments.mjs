#!/usr/bin/env node
/**
 * Rebuilds src/world/roadAlignments.json: a smooth, full-resolution centreline for every campus road.
 *
 * PATHS carries simplified polylines (OSM ways reduced with a 2.5 m tolerance), which facets real bends.
 * This script walks the original OpenStreetMap nodes between the vertices each path kept, rounds every
 * corner with a tangent-continuous curve that stays within MAX_CUT of the surveyed line, and records the
 * bridge spans, traffic direction and lane count. Widths listed in WIDTHS were measured on NAIP imagery.
 *
 *   node scripts/build_road_alignments.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';

const OUT = 'src/world/roadAlignments.json';
const ROAD_CLASSES = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street',
  'primary_link', 'secondary_link']);
const MAX_CUT = 0.9;          // m, a gentle bend may leave the surveyed vertex by this much
const MAX_CUT_CORNER = 2.6;   // m, at street-corner angles
const MAX_TURN = 3.2 * Math.PI / 180; // heading change per output vertex
const MAX_STEP = 14;

/** Carriageway widths (m) read off 0.5 m NAIP cross-section strips, kerb to kerb. */
const WIDTHS = {
  north_torrey_pines_rd: 9.4, north_torrey_pines_rd_northbound: 9,
  gilman_drive: 9, gilman_drive_eastbound: 8.5, villa_la_jolla_dr: 9, voigt_drive: 12.5,
  scholars_drive_north: 11, scholars_drive_south: 10, matthews_lane: 8,
  osm_hopkins_drive_225072239: 11.5, osm_hopkins_lane_159385503: 10.4, osm_hopkins_drive_165682898: 10, osm_theatre_district_drive_37968237: 10,
  osm_la_jolla_farms_road_6016428: 9, osm_expedition_way_38065756: 9, osm_expedition_way_37967035: 9,
  osm_biomedical_sciences_way_1053509167: 9.5, osm_biological_grade_6041776: 7, osm_pepper_canyon_drive_558890431: 10,
  osm_villa_la_jolla_drive_103096491: 11, osm_villa_la_jolla_drive_103096490: 9,
  osm_la_jolla_village_drive_38063506: 11, osm_la_jolla_village_drive_38063634: 12,
  osm_la_jolla_village_drive_38063912: 11, osm_gilman_drive_38063594: 9, osm_gilman_drive_332995371: 9,
  osm_genesee_avenue_159225738: 11, osm_voigt_drive_172379784: 10, osm_voigt_drive_25897049: 9,
  osm_torrey_pines_scenic_drive_53787284: 12, osm_salk_institute_road_6001409: 11, osm_cliffridge_avenue_5986917: 10.5,
  osm_muir_lane_5980397: 7.5, osm_scholars_lane_5973516: 8, osm_black_gold_road_5995465: 9,
};
/** Lanes laid in concrete, read from NAIP. */
const PAVED = new Set(['osm_muir_lane_783441135']); // carries the Ridge Walk paving across
/** Metres the pavement's middle lies to the right of a mapped line that follows one lane; eased out at the ends. */
const SHIFTS = { north_torrey_pines_rd: 1.3, osm_hopkins_lane_159385503: 0.8 };
/** Roads whose PATHS line was wrong or missing: re-routed through these OSM nodes (world metres). */
const REROUTED = {
  // The hand-entered line ran 220 m west of the street, through the School of Medicine.
  villa_la_jolla_dr: { name: 'Villa La Jolla Drive', from: 'osm_villa_la_jolla_drive_131286086' },
  // PATHS only had Gilman's westbound side between Library Walk and Villa La Jolla Drive.
  // One ribbon stood for both carriageways, which run 9 to 18 m apart. The old id keeps the southbound side.
  north_torrey_pines_rd: { name: 'North Torrey Pines Road', via: [[-548, -795], [-562, -753], [-568, -727], [-586, -598], [-590, -384], [-592, -59], [-592, 19],
    [-594, 193], [-594, 385], [-590, 427], [-579, 506], [-575, 540], [-570, 622], [-571, 1007], [-564, 1055], [-543, 1114], [-538, 1124], [-503, 1177], [-439, 1221]] },
  north_torrey_pines_rd_northbound: { name: 'North Torrey Pines Road', via: [[-434, 1204], [-454, 1194], [-482, 1173], [-526, 1118], [-531, 1108], [-557, 1012],
    [-557, 674], [-556, 612], [-565, 499], [-577, 375], [-577, 341], [-575, 162], [-574, -60], [-573, -200], [-574, -306], [-573, -507], [-573, -549],
    [-568, -657], [-557, -724], [-541, -778]] },
  // The mapped line set off 8 m east of the northbound lanes it carries on from.
  osm_north_torrey_pines_road_38064178: { name: 'North Torrey Pines Road', via: [[-541, -778], [-533, -798], [-521, -829], [-499, -874], [-485, -897],
    [-472, -921], [-434, -988], [-405, -1037], [-388, -1060]] },
  gilman_drive_eastbound: { name: 'Gilman Drive', via: [[-134, 574], [-83, 486], [100, 462], [287, 461], [398, 477], [478, 499]] },
};

/** Roads that carry on past their mapped start along a service way, to meet the drive drawn there. */
const EXTENDED_START = { osm_expedition_way_37967035: [[-1122, 1622]] };

async function loadSource() {
  const out = path.resolve(`.tmp_roads_${process.pid}.mjs`);
  await esbuild.build({
    stdin: { contents: "export { SOURCE_PATHS } from './src/world/campusData'; export { geoToWorld } from './src/world/projection';", resolveDir: process.cwd(), loader: 'ts' },
    bundle: true, format: 'esm', platform: 'node', external: ['three'], outfile: out, logLevel: 'error',
  });
  try { return await import(pathToFileURL(out).href); } finally { fs.unlinkSync(out); }
}

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const { SOURCE_PATHS, geoToWorld } = await loadSource();
const world = (p) => { const w = geoToWorld(p); return [w.x, w.z]; };
const osm = JSON.parse(fs.readFileSync('data/raw/osm_ucsd.json', 'utf8'));

// Road graph over the original OSM nodes. Service ways only bridge gaps, so they cost extra.
const key = ([x, z]) => `${x.toFixed(1)},${z.toFixed(1)}`;
const nodes = new Map();
const node = (p) => {
  const k = key(p);
  let n = nodes.get(k);
  if (!n) nodes.set(k, n = { p, edges: [] });
  return n;
};
const wayById = new Map();
for (const way of osm.paths) {
  if (!ROAD_CLASSES.has(way.highway) && way.highway !== 'service') continue;
  wayById.set(way.osmId.slice(4), way);
  const run = way.points.map((p) => node(world(p)));
  for (let i = 1; i < run.length; i++) {
    const length = dist(run[i - 1].p, run[i].p);
    run[i - 1].edges.push({ to: run[i], length, way, forward: true });
    run[i].edges.push({ to: run[i - 1], length, way, forward: false });
  }
}
const nodeList = [...nodes.values()];
const nearestNode = (p) => nodeList.reduce((best, n) => dist(n.p, p) < dist(best.p, p) ? n : best);

/** Shortest node chain, restricted to stay close to the straight line the simplified path drew. */
function route(from, to, name) {
  const direct = dist(from.p, to.p);
  const limit = 1.35 * direct + 12;
  const seen = new Map([[from, { d: 0 }]]);
  const open = [from];
  while (open.length) {
    open.sort((a, b) => seen.get(b).d - seen.get(a).d);
    const at = open.pop();
    if (at === to) break;
    for (const e of at.edges) {
      const cost = e.length * (name && e.way.name === name ? 1 : e.way.highway === 'service' ? 1.25 : 1.05);
      const d = seen.get(at).d + cost;
      if (d > limit || d >= (seen.get(e.to)?.d ?? Infinity)) continue;
      seen.set(e.to, { d, prev: at, edge: e });
      if (!open.includes(e.to)) open.push(e.to);
    }
  }
  if (!seen.has(to)) return null;
  const chain = [];
  for (let at = to; at !== from; at = seen.get(at).prev) chain.unshift(seen.get(at).edge);
  return chain;
}

/** Full-resolution vertices of a simplified path, with the source way of every segment. */
function densify(points, name, maxAside = 4.5) {
  const out = [points[0]];
  const edges = [];
  const push = (p, edge) => {
    if (dist(p, out.at(-1)) < 0.05) return;
    out.push(p);
    edges.push(edge);
  };
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const [na, nb] = [nearestNode(a), nearestNode(b)];
    const chain = na === nb ? [] : route(na, nb, name);
    if (chain) {
      const inner = [na.p, ...chain.map((e) => e.to.p)];
      const along = (p) => ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (dist(a, b) || 1);
      const aside = (p) => Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / (dist(a, b) || 1);
      inner.forEach((p, k) => {
        if (aside(p) > maxAside) return; // The simplified line kept every vertex farther out than 2.5 m.
        // Path ends clipped between two nodes keep their own position.
        const near = dist(p, a) < 1 || dist(p, b) < 1;
        if (near || (along(p) > 0.5 && along(p) < dist(a, b) - 0.5)) push(p, chain[Math.max(0, k - 1)]);
      });
    }
    push(b, chain?.at(-1));
    if (!chain && dist(a, b) > 40) console.warn(`  ${name}: kept a ${dist(a, b).toFixed(0)} m straight segment at ${a.map(Math.round)}`);
  }
  return { points: out, edges };
}

/** Rounds each vertex with a quadratic curve tangent to both segments, so heading never jumps. */
function smooth(points, closed) {
  let pts = points.filter((p, i) => i === 0 || dist(p, points[i - 1]) > 0.4);
  if (closed) pts = pts.slice(0, -1);
  // Drop survey jitter: a vertex closer than 2.5 m to its neighbour adds a kink, not a bend.
  for (let i = 1; i < pts.length - 1 && pts.length > 6;) {
    if (dist(pts[i], pts[i - 1]) < 2.5 && i > 1 || dist(pts[i], pts[i + 1]) < 1.2) pts.splice(i, 1); else i++;
  }
  const n = pts.length;
  if (n < 3) return pts;
  const at = (i) => pts[(i + n) % n];
  const out = closed ? [] : [pts[0]];
  const add = (p) => { if (!out.length || dist(p, out.at(-1)) > 0.04) out.push(p); };
  for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) {
    const [a, b, c] = [at(i - 1), at(i), at(i + 1)];
    const la = dist(a, b), lb = dist(b, c);
    const u = [(b[0] - a[0]) / la, (b[1] - a[1]) / la], v = [(c[0] - b[0]) / lb, (c[1] - b[1]) / lb];
    const turn = Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]));
    if (turn < 0.002) { add(b); continue; }
    const cut = turn > 0.7 ? MAX_CUT_CORNER : MAX_CUT;
    // At a path end the free half of the segment belongs to this corner alone.
    const room = Math.min(la * (!closed && i === 1 ? 0.9 : 0.5), lb * (!closed && i === n - 2 ? 0.9 : 0.5));
    const t = Math.min(room, 2 * cut / Math.sin(turn / 2));
    const p0 = [b[0] - u[0] * t, b[1] - u[1] * t], p2 = [b[0] + v[0] * t, b[1] + v[1] * t];
    const steps = Math.max(2, Math.min(Math.ceil(turn / MAX_TURN), Math.floor(1.9 * t / 0.2)));
    for (let k = 0; k <= steps; k++) {
      // Even steps of heading, not of the curve parameter, which would bunch the turn at the apex.
      const gone = Math.sin(turn * k / steps), left = Math.sin(turn * (1 - k / steps)), s = gone / (gone + left), r = 1 - s;
      add([r * r * p0[0] + 2 * r * s * b[0] + s * s * p2[0], r * r * p0[1] + 2 * r * s * b[1] + s * s * p2[1]]);
    }
  }
  if (closed) out.push(out[0]); else add(pts[n - 1]);
  if (!closed && dist(out.at(-1), pts[n - 1]) > 0) out[out.length - 1] = pts[n - 1];
  const filled = [out[0]];
  for (let i = 1; i < out.length; i++) {
    const steps = Math.ceil(dist(out[i - 1], out[i]) / MAX_STEP);
    for (let k = 1; k <= steps; k++) {
      filled.push([out[i - 1][0] + (out[i][0] - out[i - 1][0]) * k / steps, out[i - 1][1] + (out[i][1] - out[i - 1][1]) * k / steps]);
    }
  }
  return filled;
}

const cumulative = (pts) => pts.reduce((s, p, i) => { s.push(i ? s[i - 1] + dist(p, pts[i - 1]) : 0); return s; }, []);
function project(pts, p) {
  const s = cumulative(pts);
  let best = { d: Infinity, s: 0 };
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const L = dist(a, b) || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (L * L)));
    const d = dist(p, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    if (d < best.d) best = { d, s: s[i - 1] + L * t, dir: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] };
  }
  return best;
}

const wayOf = (id) => id.split('_').map((part) => wayById.get(part)).find(Boolean);
const isRoad = (p) => !p.crossing && !p.stairs && !p.isElevatedTrack && (p.surface === 'asphalt' ||
  (p.surface === 'concrete' && ROAD_CLASSES.has(wayOf(p.id)?.highway)));

const source = new Map(SOURCE_PATHS.filter(isRoad).map((p) => [p.id, { name: p.name, width: p.widthMeters, concrete: p.surface === 'concrete' || PAVED.has(p.id), points: p.points.map(world) }]));
for (const [id, r] of Object.entries(REROUTED)) {
  const points = r.from ? source.get(r.from).points : r.via.map((p) => nearestNode(p).p);
  source.set(id, { name: r.name, width: 9, points });
}

for (const [id, extra] of Object.entries(EXTENDED_START)) {
  source.get(id).points.unshift(...extra.map((p) => nearestNode(p).p));
}

/** Carries an open road end along the mapped street to the next road within MAX_GAP. */
const MAX_GAP = 50;
function closeGap(points, others) {
  const reach = (p) => Math.min(...others.map((o) => project(o.points, p).d - o.width / 2));
  const end = points.at(-1);
  if (reach(end) < 0) return [];
  const start = nearestNode(end);
  if (dist(start.p, end) > 12) return [];
  const own = (p) => project(points, p).d < 0.6;
  const heading = [end[0] - points.at(-2)[0], end[1] - points.at(-2)[1]];
  const ahead = (p) => (p[0] - end[0]) * heading[0] + (p[1] - end[1]) * heading[1] > 0.6 * dist(p, end) * Math.hypot(...heading);
  const seen = new Map([[start, 0]]);
  const open = [[0, start, own(start.p) || !ahead(start.p) ? [] : [{ p: start.p }]]];
  while (open.length) {
    open.sort((a, b) => b[0] - a[0]);
    const [d, at, trail] = open.pop();
    if (trail.length && reach(at.p) < -1) return trail;
    for (const e of at.edges) {
      if (e.way.highway === 'service' || own(e.to.p) || !ahead(e.to.p) || d + e.length > MAX_GAP) continue;
      if (d + e.length >= (seen.get(e.to) ?? Infinity)) continue;
      seen.set(e.to, d + e.length);
      open.push([d + e.length, e.to, [...trail, { p: e.to.p, edge: e }]]);
    }
  }
  return [];
}

const denseRoads = new Map();
for (const [id, { name, width, points }] of source) {
  denseRoads.set(id, { width: WIDTHS[id] ?? width, ...densify(points, name, REROUTED[id]?.via ? Infinity : undefined) });
}
for (const [id, road] of denseRoads) {
  if (id in REROUTED || dist(road.points[0], road.points.at(-1)) < 0.5) continue;
  const others = [...denseRoads].filter(([o]) => o !== id).map(([, o]) => o);
  for (const atStart of [false, true]) {
    if (atStart) { road.points.reverse(); road.edges.reverse(); }
    const trail = closeGap(road.points, others);
    let last = road.points.at(-1);
    for (const { p, edge } of trail) {
      if (dist(p, last) < 0.05) continue;
      road.points.push(p);
      road.edges.push(edge && { ...edge, forward: atStart ? !edge.forward : edge.forward });
      last = p;
    }
    if (trail.length) console.log(`joined: ${id} ${atStart ? 'start' : 'end'} to the next road at ${last.map(Math.round)}`);
    if (atStart) { road.points.reverse(); road.edges.reverse(); }
  }
}

function shift(line, metres) {
  if (!metres) return line;
  const along = [0];
  for (let i = 1; i < line.length; i++) along.push(along[i - 1] + dist(line[i - 1], line[i]));
  return line.map(([x, z], i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], length = dist(a, b) || 1;
    const k = metres * Math.min(1, along[i] / 40, (along.at(-1) - along[i]) / 40);
    return [x - (b[1] - a[1]) / length * k, z + (b[0] - a[0]) / length * k];
  });
}

const roads = {};
for (const [id, { name, width, concrete }] of source) {
  const dense = denseRoads.get(id);
  const closed = dist(dense.points[0], dense.points.at(-1)) < 0.5 && dense.points.length > 4;
  const line = shift(smooth(dense.points, closed), SHIFTS[id] ?? 0);
  // Contiguous bridge ways become [start, end] stations along the smoothed line.
  const bridges = [];
  dense.edges.forEach((e, i) => {
    if (!e?.way.bridge) return;
    const [s0, s1] = [project(line, dense.points[i]).s, project(line, dense.points[i + 1]).s];
    if (bridges.length && s0 - bridges.at(-1)[1] < 1) bridges.at(-1)[1] = s1; else bridges.push([s0, s1]);
  });
  const tally = new Map();
  dense.edges.forEach((e, i) => { if (e) tally.set(e.way, (tally.get(e.way) ?? 0) + dist(dense.points[i], dense.points[i + 1])); });
  const forward = dense.edges.reduce((sum, e, i) => sum + (e ? (e.forward ? 1 : -1) * dist(dense.points[i], dense.points[i + 1]) : 0), 0);
  const main = [...tally].sort((a, b) => b[1] - a[1])[0]?.[0] ?? wayOf(id);
  roads[id] = { name, width: WIDTHS[id] ?? width, class: main?.highway ?? 'unclassified', lanes: main?.lanes ?? undefined, line, bridges, concrete, closed, reversed: forward < 0 };
}

// Two same-named roads running side by side are the two sides of a divided street.
const ids = Object.keys(roads);
for (const id of ids) {
  const road = roads[id];
  if (/_link$/.test(road.class)) { road.oneWay = true; continue; }
  let beside = 0, total = 0;
  for (let i = 1; i < road.line.length; i++) {
    const [a, b] = [road.line[i - 1], road.line[i]];
    const L = dist(a, b), dir = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    total += L;
    if (ids.some((o) => {
      if (o === id || roads[o].name !== road.name) return false;
      const near = project(roads[o].line, a);
      return near.d > 4 && near.d < 32 && Math.abs(near.dir[0] * dir[0] + near.dir[1] * dir[1]) > 0.8;
    })) beside += L;
  }
  road.oneWay = beside > total * 0.55;
  // OSM draws one-way streets in the direction of travel.
  if (road.oneWay && road.reversed) {
    road.line.reverse();
    const length = cumulative(road.line).at(-1);
    road.bridges = road.bridges.map(([a, b]) => [length - b, length - a]).reverse();
  }
}

// A road lying wholly inside another carriageway is a second copy of the same street.
const dropped = [];
for (const id of ids) {
  const road = roads[id];
  const host = ids.find((o) => o !== id && !dropped.includes(o) && roads[o].width >= road.width &&
    (roads[o].width > road.width || !(o in REROUTED ? false : id in REROUTED)) && roads[o].line !== road.line &&
    road.line.every((p) => project(roads[o].line, p).d < 2.5) && !(id in REROUTED) && (o in REROUTED || !o.startsWith('osm_')));
  if (host) { dropped.push(id); console.log(`duplicate: ${id} lies on ${host}`); }
}

const round = (v, k = 100) => Math.round(v * k) / k;
const lines = [];
let vertices = 0;
for (const id of ids) {
  if (dropped.includes(id)) continue;
  const r = roads[id];
  vertices += r.line.length;
  lines.push(`    ${JSON.stringify(id)}: ${JSON.stringify({
    name: r.name, width: r.width, class: r.class, lanes: r.lanes ?? undefined, oneWay: r.oneWay || undefined,
    concrete: r.concrete || undefined,
    bridges: r.bridges.length ? r.bridges.map((b) => b.map((v) => round(v, 10))) : undefined,
    points: r.line.flatMap((p) => p.map((v) => round(v))),
  })}`);
}
fs.writeFileSync(OUT, `{\n  "source": "OpenStreetMap (ODbL) via scripts/build_road_alignments.mjs; widths from USGS NAIP imagery",\n  "dropped": ${JSON.stringify(dropped)},\n  "roads": {\n${lines.join(',\n')}\n  }\n}\n`);
console.log(`${lines.length} roads, ${vertices} vertices -> ${OUT} (${(fs.statSync(OUT).size / 1024).toFixed(0)} kB)`);
for (const id of ids) if (roads[id].bridges.length) console.log('bridge', id, roads[id].bridges.map((b) => b.map(Math.round).join('-')).join(' '));
console.log('one-way:', ids.filter((id) => roads[id].oneWay && !dropped.includes(id)).join(' '));
