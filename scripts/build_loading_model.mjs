#!/usr/bin/env node
/**
 * Writes the small campus model of the loading screen to public/data/loading_model.json.gz, from the
 * same ground, buildings, paths and trees as the game. Rerun it after moving a building or a road.
 *
 *   node scripts/build_loading_model.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { ShapeUtils, Vector2 } from 'three';
import { createServer } from 'vite';

const MIN_X = -2100, MIN_Z = -1500, SPAN = 3600, STEP = 12, CELL = 6;
const read = (name) => {
  const raw = gunzipSync(fs.readFileSync(path.join('public/data', name)));
  return raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
};

const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
const load = (file) => server.ssrLoadModule(`/src/world/${file}.ts`);
const { BUILDINGS, PATHS } = await load('campusData');
const { geoToWorld } = await load('projection');
const terrain = await load('terrain');
const { setCoastDem } = await load('coast/coastGround');
const { prepareCampusGround } = await load('campusGround');
const cover = await load('landCover');
terrain.setHighResDem1m(terrain.decodeDem1mBuffer(read('ucsd_dem_1m.bin.gz')));
setCoastDem(terrain.decodeDem1mBuffer(read('ucsd_dem_coast_north.bin.gz')));
cover.setLandCover(cover.decodeLandCover(read('ucsd_land_cover.bin.gz')));
prepareCampusGround(BUILDINGS, PATHS);
const ground = (x, z) => Math.max(terrain.OCEAN_Y, terrain.sampleElevation(x, z));

// Heights in decimetres, as row-wise differences.
const count = SPAN / STEP + 1, heights = [];
for (let j = 0; j < count; j++) {
  for (let i = 0, last = 0; i < count; i++) {
    const y = Math.round(ground(MIN_X + i * STEP, MIN_Z + j * STEP) * 10);
    heights.push(y - last);
    last = y;
  }
}

// One digit per cell: sea, sand, natural ground, lawn, paving, bed, bare soil.
const digits = { natural: 2, lawn: 3, paved: 4, bed: 5, bare: 6 };
let cells = '';
for (let z = MIN_Z + CELL / 2; z < MIN_Z + SPAN; z += CELL) {
  for (let x = MIN_X + CELL / 2; x < MIN_X + SPAN; x += CELL) {
    const above = ground(x, z) - terrain.OCEAN_Y;
    cells += above < 0.4 ? 0 : above < 5 && x < -900 ? 1 : digits[cover.groundAt(x, z)?.kind ?? 'natural'];
  }
}

const world = (points) => points.map((p) => { const { x, z } = geoToWorld(p, 0); return [x, z]; });
const inside = ([x, z]) => x > MIN_X && z > MIN_Z && x < MIN_X + SPAN && z < MIN_Z + SPAN;

/** Douglas-Peucker. */
function simplify(points, tolerance) {
  if (points.length < 3) return points;
  const [ax, az] = points[0], [bx, bz] = points.at(-1), length = Math.hypot(bx - ax, bz - az);
  let far = 0, at = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, z] = points[i];
    const d = length < 0.01 ? Math.hypot(x - ax, z - az) : Math.abs((bx - ax) * (z - az) - (bz - az) * (x - ax)) / length;
    if (d > far) { far = d; at = i; }
  }
  if (far <= tolerance) return [points[0], points.at(-1)];
  return [...simplify(points.slice(0, at + 1), tolerance).slice(0, -1), ...simplify(points.slice(at), tolerance)];
}
const metres = (v) => Math.round(v * 10) / 10;
const flat = (points) => points.flatMap(([x, z]) => [metres(x), metres(z)]);

// Each block: base, height, roof colour, outline, roof triangles.
const blocks = [];
function block(outline, base, height, colour) {
  let ring = outline;
  const [first, last] = [ring[0], ring.at(-1)];
  if (Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.05) ring = ring.slice(0, -1);
  if (ring.length < 3 || !ring.every(inside)) return;
  const half = Math.floor(ring.length / 2);
  ring = [...simplify(ring.slice(0, half + 1), 0.5).slice(0, -1), ...simplify([...ring.slice(half), ring[0]], 0.5).slice(0, -1)];
  let shape = ring.map(([x, z]) => new Vector2(x, z));
  if (ShapeUtils.isClockWise(shape)) { ring.reverse(); shape = shape.reverse(); }
  blocks.push([metres(base), metres(height), colour, flat(ring), ShapeUtils.triangulateShape(shape, []).flat()]);
}
const box = (x, z, width, depth, turn) => {
  const cos = Math.cos(turn), sin = Math.sin(turn);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => {
    const u = i * width / 2, v = j * depth / 2;
    return [x + u * cos + v * sin, z - u * sin + v * cos];
  });
};

for (const b of BUILDINGS) {
  if (b.height < 2 || ['geisel', 'scripps_pier', 'sun_god_lawn_grounds'].includes(b.id)) continue;
  const { x, z } = geoToWorld(b.coord, 0);
  const rings = b.footprint?.length >= 3 ? [b.footprint, ...b.additionalFootprints ?? []].map(world)
    : [box(x, z, b.width, b.depth, b.rotationDeg * Math.PI / 180)];
  const colour = b.roofColor ?? b.primaryColor;
  for (const ring of rings) {
    const levels = ring.map(([px, pz]) => ground(px, pz));
    const base = Math.min(...levels) - 0.5, top = levels.reduce((a, y) => a + y, 0) / levels.length + b.height;
    block(ring, base, top - base, colour);
    if (ring === rings[0] && b.upperVolume) block(world(b.upperVolume.footprint), top, b.upperVolume.height, colour);
  }
}
// Geisel, from the floor plans and heights of src/world/geiselTower.ts. Its sloping piers are left upright.
{
  const { GEISEL_CENTER, GEISEL_FORUM_Y: deck } = await load('geiselSite');
  const { x, z } = geoToWorld(GEISEL_CENTER, 0);
  const floor = (eighth, inset = 0) => {
    const half = eighth.map(([u, v]) => [u - inset, v - inset]);
    const quarter = [...half, ...half.filter(([u, v]) => u !== v).map(([u, v]) => [v, u]).reverse()];
    return [[1, 0], [0, 1], [-1, 0], [0, -1]].flatMap(([c, s]) => quarter.map(([u, v]) => [x + u * c - v * s, z + u * s + v * c]));
  };
  const wide = [[32.4, 13.25], [25.8, 13.25], [25.8, 19], [21.6, 19], [21.6, 21.6]];
  const middle = [[25.33, 13.25], [19, 13.25], [19, 19]], narrow = [[18.44, 13.25], [16, 13.25], [16, 16]];
  const GLASS = 0x6fa4cf, CONCRETE = 0xc9c4b8;
  block(box(x, z, 16.3, 16.3, 0), deck - 1, 10, CONCRETE);
  for (const along of [-10.3, -3.43, 3.43, 10.3]) {
    for (const side of [-1, 1]) for (const [px, pz] of [[along, side * 14.5], [side * 14.5, along]]) block(box(x + px, z + pz, 1.4, 1.4, 0), deck - 1, 9.5, CONCRETE);
  }
  // Floor slab, then the glass that stands on it.
  const levels = [[9, narrow], [13.1, middle], [17.24, wide], [21.25, wide], [25.2, middle], [29.4, narrow]];
  levels.forEach(([y, plan], i) => {
    block(floor(plan), deck + y - 0.9, 0.9, CONCRETE);
    const above = levels[i + 1];
    if (above) block(floor(above[0] > 21 ? above[1] : plan, 1), deck + y, above[0] - y - 0.9, GLASS);
  });
}

// Each strip: width, is it a road, metres above the ground, centreline.
const strips = PATHS.filter((p) => !p.onPaving && (p.road || p.widthMeters >= 2.5 || p.isElevatedTrack)).flatMap((p) => {
  const line = simplify(world(p.points).filter(inside), p.road ? 0.6 : 0.9);
  return line.length < 2 ? [] : [[metres(p.widthMeters), p.road ? 1 : 0, p.isElevatedTrack ? 9 : 0, flat(line)]];
});
const pier = BUILDINGS.find(({ id }) => id === 'scripps_pier'), at = geoToWorld(pier.coord, 0);
const turn = pier.rotationDeg * Math.PI / 180, alongX = pier.width > pier.depth, reach = Math.max(pier.width, pier.depth) / 2;
const way = alongX ? [Math.cos(turn), -Math.sin(turn)] : [Math.sin(turn), Math.cos(turn)];
strips.push([Math.min(pier.width, pier.depth), 0, 9, flat([[at.x - way[0] * reach, at.z - way[1] * reach], [at.x + way[0] * reach, at.z + way[1] * reach]])]);

const trees = JSON.parse(fs.readFileSync('public/data/ucsd_trees.json', 'utf8')).trees
  .filter(([x, z, height]) => height > 4 && inside([x, z]))
  .flatMap(([x, z, height, crown]) => [Math.round(x), Math.round(z), Math.round(height), Math.round(crown)]);

const model = { minX: MIN_X, minZ: MIN_Z, span: SPAN, step: STEP, cell: CELL, sea: terrain.OCEAN_Y, heights, cells, blocks, strips, trees };
const packed = gzipSync(JSON.stringify(model), { level: 9 });
fs.writeFileSync('public/data/loading_model.json.gz', packed);
console.log(`${blocks.length} blocks, ${strips.length} paths, ${trees.length / 4} trees, ${(packed.length / 1024).toFixed(0)} kB`);
await server.close();
process.exit();
