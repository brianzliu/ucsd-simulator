#!/usr/bin/env node
/**
 * Writes the outlines the game models itself (roads, walks, buildings, pools and courts) to
 * data/raw/land_cover/modelled.json for build_land_cover.py, in world metres.
 *
 *   node scripts/dump_modelled_ground.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.resolve('.');
const outfile = path.join(root, `.tmp_modelled_${process.pid}.mjs`);
await esbuild.build({
  stdin: {
    contents: `export { PATHS, BUILDINGS } from './src/world/campusData';
      export { geoToWorld } from './src/world/projection';
      export { roadFills } from './src/world/roadIslands';
      export { default as scripps } from './src/world/districts/sio/grounds.json';`,
    resolveDir: root, loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', external: ['three'], outfile, logLevel: 'error',
});
let world;
try { world = await import(pathToFileURL(outfile).href); } finally { fs.unlinkSync(outfile); }

const round = (v) => Math.round(v * 100) / 100;
const flat = (points) => points.map((p) => { const w = world.geoToWorld(p, 0); return [round(w.x), round(w.z)]; });
const strips = world.PATHS.filter((p) => !p.isElevatedTrack)
  .map((p) => ({ id: p.id, road: p.surface === 'asphalt', width: p.widthMeters, points: flat(p.points) }));
for (const [road, lines] of [[true, world.scripps.roads], [false, world.scripps.walks]]) {
  for (const { points, width } of lines) strips.push({ id: 'scripps', road, width, points });
}
const buildings = world.BUILDINGS.filter((b) => b.height > 0.45).flatMap((b) => {
  if (b.footprint?.length >= 3) return [b.footprint, ...b.additionalFootprints ?? []].map(flat);
  const c = world.geoToWorld(b.coord, 0), a = b.rotationDeg * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
  return [[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [i * b.width / 2, j * b.depth / 2])
    .map(([x, z]) => [round(c.x + x * cos + z * sin), round(c.z - x * sin + z * cos)])];
});
const fills = world.roadFills(world.PATHS).map(({ points }) => points.map((p) => Array.isArray(p) ? p : [p.x, p.z]));
fs.writeFileSync('data/raw/land_cover/modelled.json', JSON.stringify({ strips, buildings, fills }));
console.log(strips.length, 'strips', buildings.length, 'building rings', fills.length, 'fills');
