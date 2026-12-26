#!/usr/bin/env node
/**
 * Rebuilds src/world/roadIslands.json: the bits of asphalt that tidy the islands between carriageways.
 *
 * Road ribbons meet in chamfers, slivers and stray holes. This script draws the finished carriageways into a
 * fine raster, rounds every island with a disc (a morphological opening) and keeps what the disc cannot reach
 * as fill polygons: slivers and specks close up and squared-off median ends turn into round noses.
 * Run it after build_road_alignments.mjs or any change to road widths. A stale file is ignored.
 *
 *   node scripts/build_road_islands.mjs
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import zlib from 'node:zlib';
import * as esbuild from 'esbuild';

const OUT = 'src/world/roadIslands.json';
const outfile = path.resolve(`.tmp_islands_${process.pid}.mjs`);
await esbuild.build({
  stdin: { contents: `export { setHighResDem1m, decodeDem1mBuffer } from './src/world/terrain';
    export { buildRoadSurfaces } from './src/world/roadSurface';
    export { roadIslandsHash } from './src/world/roadIslands';
    export { PATHS, BUILDINGS } from './src/world/campusData';
    export { prepareCampusGround } from './src/world/campusGround';`, resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', external: ['three'], outfile, logLevel: 'error',
});
fs.writeFileSync(OUT, '{ "hash": 0, "fills": [] }\n');
let world;
try { world = await import(pathToFileURL(outfile).href); } finally { fs.unlinkSync(outfile); }
const dem = zlib.gunzipSync(fs.readFileSync('public/data/ucsd_dem_1m.bin.gz'));
world.setHighResDem1m(world.decodeDem1mBuffer(dem.buffer.slice(dem.byteOffset, dem.byteOffset + dem.byteLength)));
world.prepareCampusGround(world.BUILDINGS, world.PATHS);

const triangles = [];
for (const mesh of world.buildRoadSurfaces(world.PATHS, false).meshes.values()) {
  const { position, aKind } = mesh.geometry.attributes, index = mesh.geometry.getIndex();
  for (let i = 0; i < index.count; i += 3) {
    const v = [0, 1, 2].map((k) => index.getX(i + k));
    if (v.some((n) => aKind.getW(n) > 1.5)) continue; // kerbs, walls and bridge sides
    triangles.push(...v.flatMap((n) => [position.getX(n), position.getZ(n)]));
  }
}
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'road-islands-'));
try {
  fs.writeFileSync(path.join(scratch, 'triangles.bin'), Buffer.from(Float32Array.from(triangles).buffer));
  execFileSync('python3', ['scripts/round_road_islands.py', path.join(scratch, 'triangles.bin'), OUT, String(world.roadIslandsHash(world.PATHS))], { stdio: 'inherit' });
} finally { fs.rmSync(scratch, { recursive: true }); }
