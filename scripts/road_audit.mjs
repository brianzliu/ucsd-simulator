#!/usr/bin/env node
/**
 * Measures every drawn road against the drawn terrain, the physics ground and the building footprints.
 *
 *   node scripts/road_audit.mjs [--json out.json] [--limit 20] [--walks] [--root <checkout>]
 *
 * For each road, sampled every 2 m along and about every metre across:
 *   buried    share of the carriageway where the drawn ground is above the road, and the worst depth
 *   floating  share of the edge where the road hangs more than 0.3 m over the drawn ground beside it
 *   physics   worst gap between the road and the height the player and cars stand on
 *   bumps     places where the lengthwise grade changes by more than 6 % within 8 m
 *   cross     95th percentile cross-slope
 *   kinks     single-vertex heading changes over 8 degrees
 *   folded    road triangles that face down because an edge doubled back
 *   building  metres of centreline inside a building footprint
 * Bridge spans are skipped by the ground checks. `--root` audits another checkout, for before and after.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';
import * as THREE from 'three';

const args = process.argv.slice(2);
const option = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback;
const root = path.resolve(option('--root', '.'));
const limit = Number(option('--limit', 20));

const outfile = path.join(root, `.tmp_road_audit_${process.pid}.mjs`);
await esbuild.build({
  stdin: {
    contents: `export { createTerrainMesh, sampleElevation, setHighResDem1m, decodeDem1mBuffer } from './src/world/terrain';
      export { buildCampusPaths } from './src/world/buildings';
      export { PATHS, BUILDINGS } from './src/world/campusData';
      export { geoToWorld } from './src/world/projection';
      export { prepareCampusGround } from './src/world/campusGround';
      import * as scripps from './src/world/districts/sio/landscape';
      import * as upper from './src/world/districts/sio/upperCampus';
      export const drives = scripps['SCRIPPS_DRIVES'];
      export const spiessPassage = upper['SPIESS_PASSAGE'];`,
    resolveDir: root, loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', external: ['three'], outfile, logLevel: 'error',
});
let world;
try { world = await import(pathToFileURL(outfile).href); } finally { fs.unlinkSync(outfile); }

const dem = zlib.gunzipSync(fs.readFileSync(path.join(root, 'public/data/ucsd_dem_1m.bin.gz')));
world.setHighResDem1m(world.decodeDem1mBuffer(dem.buffer.slice(dem.byteOffset, dem.byteOffset + dem.byteLength)));
const clock = {};
const timed = (name, fn) => { const t = performance.now(); const result = fn(); clock[name] = Math.round(performance.now() - t); return result; };
// Checkouts from before road grading take only the buildings here.
timed('groundMs', () => world.prepareCampusGround.length > 2
  ? world.prepareCampusGround(world.BUILDINGS, world.PATHS, undefined, world.drives) : world.prepareCampusGround(world.BUILDINGS));
const terrain = timed('terrainMs', () => world.createTerrainMesh());
const texture = new THREE.Texture();
const drawn = timed('pathsMs', () => world.buildCampusPaths(world.PATHS, new Proxy({}, { get: () => texture })));
drawn.group.updateMatrixWorld(true);

/** Height lookup over a triangle soup: 4 m bins of the triangles' plan-view boxes. */
class Surface {
  constructor() { this.bins = new Map(); this.tris = []; }
  add(geometry, matrix) {
    const position = geometry.getAttribute('position');
    const index = geometry.getIndex();
    const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const down = [];
    for (let i = 0; i < (index?.count ?? position.count); i += 3) {
      v.forEach((p, k) => { p.fromBufferAttribute(position, index ? index.getX(i + k) : i + k); if (matrix) p.applyMatrix4(matrix); });
      const [a, b, c] = v;
      const area = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z);
      if (Math.abs(area) < 1e-5) continue;
      if (area < -0.01) down.push([(a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3]);
      const id = this.tris.length;
      this.tris.push([a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z]);
      for (let gx = Math.floor(Math.min(a.x, b.x, c.x) / 4); gx <= Math.floor(Math.max(a.x, b.x, c.x) / 4); gx++) {
        for (let gz = Math.floor(Math.min(a.z, b.z, c.z) / 4); gz <= Math.floor(Math.max(a.z, b.z, c.z) / 4); gz++) {
          const k = gx * 100003 + gz;
          const bin = this.bins.get(k);
          if (bin) bin.push(id); else this.bins.set(k, [id]);
        }
      }
    }
    // The underside of a bridge deck faces down by design; only count faces on the travelled surface.
    return down.filter(([x, y, z]) => this.at(x, z) < y + 0.5).length;
  }
  at(x, z) {
    let best = -Infinity;
    for (const id of this.bins.get(Math.floor(x / 4) * 100003 + Math.floor(z / 4)) ?? []) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = this.tris[id];
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d;
      const w = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
      if (u < -1e-6 || w < -1e-6 || u + w > 1 + 1e-6) continue;
      best = Math.max(best, u * ay + w * by + (1 - u - w) * cy);
    }
    return best;
  }
}

const ground = new Surface();
let terrainTriangles = 0;
terrain.getObjectByName('ucsd_terrain_mesh').children.forEach((mesh) => {
  ground.add(mesh.geometry);
  terrainTriangles += mesh.geometry.getIndex().count / 3;
});
let pathTriangles = 0, pathMeshes = 0;
drawn.group.traverse((o) => {
  if (!o.isMesh) return;
  pathMeshes++;
  pathTriangles += (o.geometry.getIndex()?.count ?? o.geometry.getAttribute('position').count) / 3 * (o.isInstancedMesh ? o.count : 1);
});

const footprints = world.BUILDINGS.filter((b) => b.height > 0.45 && b.footprint?.length >= 3)
  .flatMap((b) => [b.footprint, ...(b.additionalFootprints ?? [])].map((ring) => {
    const points = ring.map((p) => world.geoToWorld(p, 0));
    const xs = points.map((p) => p.x), zs = points.map((p) => p.z);
    return { id: b.id, points, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
  }));
const inside = (x, z) => footprints.find((f) => {
  if (x < f.minX || x > f.maxX || z < f.minZ || z > f.maxZ) return false;
  let odd = false;
  for (let i = 0, j = f.points.length - 1; i < f.points.length; j = i++) {
    const a = f.points[i], b = f.points[j];
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) odd = !odd;
  }
  return odd;
});

const walks = args.includes('--walks');
const chosen = world.PATHS.filter((p) => !p.crossing && !p.stairs && !p.isElevatedTrack &&
  (walks ? p.surface !== 'asphalt' : p.surface === 'asphalt' || p.road));
const roadLines = world.PATHS.filter((p) => p.surface === 'asphalt' && !p.crossing).map((p) => ({ id: p.id, half: p.widthMeters / 2,
  line: p.points.map((q) => world.geoToWorld(q, 0)) }));
const onOtherRoad = (id, x, z) => roadLines.some((r) => r.id !== id && r.line.some((a, i) => {
  if (!i) return false;
  const b = r.line[i - 1], dx = b.x - a.x, dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < r.half + 1;
}));

const dem1m = { minX: -1650, maxX: 1300, minZ: -1000, maxZ: 1850 };
const quantile = (values, q) => values.length ? [...values].sort((a, b) => a - b)[Math.min(values.length - 1, Math.floor(values.length * q))] : 0;
const report = [];
for (const spec of chosen) {
  const object = drawn.group.getObjectByName(`path_${spec.id}`);
  if (!object) continue;
  const surface = new Surface();
  let folded = 0;
  object.traverse((o) => { if (o.isMesh) folded += surface.add(o.geometry, o.matrixWorld); });
  const line = spec.points.map((p) => world.geoToWorld(p, 0));
  const half = spec.widthMeters / 2;
  const row = { id: spec.id, name: spec.name, length: 0, samples: 0, buried: 0, depth: 0, edges: 0, floating: 0, gap: 0,
    physics: 0, physicsAt: null, floatAt: null, bumpAt: null, bumps: 0, cross: 0, kinks: 0, sharpest: 0, folded, building: 0, buildings: [], worst: null };
  const heights = [], cross = [];
  let heading = null, station = 0, next = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], L = Math.hypot(b.x - a.x, b.z - a.z);
    if (L < 1e-3) continue;
    const tx = (b.x - a.x) / L, tz = (b.z - a.z) / L;
    const angle = Math.atan2(tz, tx);
    if (heading !== null) {
      const turn = Math.abs(Math.atan2(Math.sin(angle - heading), Math.cos(angle - heading))) * 180 / Math.PI;
      if (turn > 8) row.kinks++;
      row.sharpest = Math.max(row.sharpest, turn);
    }
    heading = angle;
    for (; next <= station + L; next += 2) {
      const t = next - station, x = a.x + tx * t, z = a.z + tz * t;
      if (x < dem1m.minX || x > dem1m.maxX || z < dem1m.minZ || z > dem1m.maxZ) { heights.push(null); continue; }
      const found = inside(x, z);
      // Shellback Way passes below the upper floors of Spiess Hall.
      const host = found?.id.startsWith('osm_spiess') && world.spiessPassage && x > world.spiessPassage[0] && x < world.spiessPassage[1] ? undefined : found;
      if (host) { row.building += 2; if (!row.buildings.includes(host.id)) row.buildings.push(host.id); }
      heights.push(surface.at(x, z));
      const onBridge = spec.road?.bridges?.some(([s0, s1]) => next > s0 - 6 && next < s1 + 6);
      if (onBridge) continue;
      const lanes = Math.max(2, Math.round(spec.widthMeters));
      const across = [];
      for (let k = 0; k <= lanes; k++) {
        const side = (k / lanes * 2 - 1) * (half - 0.25);
        const px = x - tz * side, pz = z + tx * side;
        const top = surface.at(px, pz), soil = ground.at(px, pz);
        if (!Number.isFinite(top) || !Number.isFinite(soil)) continue;
        across.push(top);
        row.samples++;
        if (soil > top) {
          row.buried++;
          if (soil - top > row.depth) { row.depth = soil - top; row.worst = [Math.round(px), Math.round(pz)]; }
        }
        const step = Math.abs(top - world.sampleElevation(px, pz));
        if (step > row.physics) { row.physics = step; row.physicsAt = [Math.round(px), Math.round(pz)]; }
      }
      if (across.length > 2) cross.push(Math.abs(across.at(-1) - across[0]) / (spec.widthMeters - 0.5));
      for (const side of [-1, 1]) {
        const top = surface.at(x - tz * side * (half - 0.25), z + tx * side * (half - 0.25));
        const px = x - tz * side * (half + 1), pz = z + tx * side * (half + 1);
        const soil = ground.at(px, pz);
        if (!Number.isFinite(top) || !Number.isFinite(soil) || onOtherRoad(spec.id, px, pz)) continue;
        row.edges++;
        if (top - soil > 0.3) { row.floating++; if (top - soil > row.gap) { row.gap = top - soil; row.floatAt = [Math.round(px), Math.round(pz)]; } }
      }
    }
    station += L;
  }
  for (let i = 4; i + 4 < heights.length; i++) {
    if (![heights[i - 2], heights[i], heights[i + 2]].every(Number.isFinite)) continue;
    if (Math.abs(heights[i - 2] - 2 * heights[i] + heights[i + 2]) / 4 > 0.06) { row.bumps++; row.bumpAt ??= 2 * i; }
  }
  row.length = station;
  row.cross = quantile(cross, 0.95);
  report.push(row);
}

const total = (key) => report.reduce((sum, r) => sum + r[key], 0);
const pct = (a, b) => b ? +(100 * a / b).toFixed(2) : 0;
const summary = {
  roads: report.length, kilometres: +(total('length') / 1000).toFixed(1),
  buriedPct: pct(total('buried'), total('samples')), buriedWorst: +Math.max(...report.map((r) => r.depth)).toFixed(2),
  roadsBuriedOver1Pct: report.filter((r) => r.buried > 0.01 * r.samples).length,
  floatingEdgePct: pct(total('floating'), total('edges')), floatingWorst: +Math.max(...report.map((r) => r.gap)).toFixed(2),
  physicsGapWorst: +Math.max(...report.map((r) => r.physics)).toFixed(2), physicsGapMedianRoad: +quantile(report.map((r) => r.physics), 0.5).toFixed(3),
  gradeBumps: total('bumps'), crossSlopeP95: +quantile(report.map((r) => r.cross), 0.95).toFixed(3),
  kinksOver8Deg: total('kinks'), sharpestDeg: Math.round(Math.max(...report.map((r) => r.sharpest))),
  foldedTriangles: total('folded'), metresInsideBuildings: total('building'),
  terrainTriangles, pathTriangles: Math.round(pathTriangles), pathMeshes, ...clock,
};
console.log(JSON.stringify(summary, null, 1));
const score = (r) => r.buried / (r.samples || 1) * 10 + r.depth + r.gap + r.bumps * 0.1 + r.kinks * 0.1 + r.folded * 0.1 + r.building * 0.05;
for (const r of [...report].sort((a, b) => score(b) - score(a)).slice(0, limit)) {
  console.log(`${r.id}: buried ${pct(r.buried, r.samples)}% max ${r.depth.toFixed(2)} at ${r.worst} | floating ${pct(r.floating, r.edges)}% max ${r.gap.toFixed(2)} | physics ${r.physics.toFixed(2)} | bumps ${r.bumps} | cross ${(100 * r.cross).toFixed(1)}% | kinks ${r.kinks} (${r.sharpest.toFixed(0)} deg) | folded ${r.folded}${r.building ? ` | ${r.building} m in ${r.buildings}` : ''}`);
}
const out = option('--json');
if (out) fs.writeFileSync(out, JSON.stringify({ summary, roads: report }, null, 1));
