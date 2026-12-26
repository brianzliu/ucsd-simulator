import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { build } from 'esbuild';
import * as THREE from 'three';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { published: { type: 'boolean' }, 'north-routes': { type: 'boolean' }, 'draft-root': { type: 'string' } },
});
if (values.published && values['draft-root']) throw new Error('Choose either --published or --draft-root.');
const ids = new Set(positionals);
if (!ids.size) throw new Error('Pass surveyed building IDs to check their portal approaches.');
const bundle = await build({ stdin: { resolveDir: process.cwd(), contents: `
  export { BUILDINGS, GROVES, PATHS } from './src/world/campusData';
  export { geoToWorld } from './src/world/projection';
  export { parseSurveyMeshIndex, matchesSurveyMeshSite } from './src/world/buildingMeshes/contract';
  export { buildSeventhLandscape } from './src/world/seventhLandscape';
  export { buildMarshallLandscape } from './src/world/marshallLandscape';
  export { buildTritonCenterLandscape } from './src/world/tritonCenterLandscape';
  export { buildCampusFoliage, setTreeInventoryData } from './src/world/foliage';
  export { buildCampusProps } from './src/world/props';
  export { buildCampusBuildings, buildCampusPaths } from './src/world/buildings';
  export { sampleElevation, decodeDem1mBuffer, setHighResDem1m } from './src/world/terrain';
  export { sampleWalkableElevation, resolvePlayerPhysics, ColliderSpatialHash } from './src/game/physics';
` }, bundle: true, format: 'esm', platform: 'node', write: false, external: ['three'],
  outfile: '.ucsd-survey-evaluate.mjs' });
const file = path.resolve(`.ucsd-survey-evaluate-${process.pid}.mjs`);
let api;
try {
  fs.writeFileSync(file, bundle.outputFiles[0].contents, { flag: 'wx' });
  api = await import(pathToFileURL(file).href);
} finally {
  fs.rmSync(file, { force: true });
}
const toArrayBuffer = (buf) => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
api.setHighResDem1m(api.decodeDem1mBuffer(toArrayBuffer(gunzipSync(fs.readFileSync('public/data/ucsd_dem_1m.bin.gz')))));
const texture = new THREE.CanvasTexture({ width: 16, height: 16 });
const textures = new Proxy({}, { get: () => texture });
const loaded = new Map();
const publishedDir = 'public/building-meshes';
const draftDir = values['draft-root'] ?? 'map-agents/building-runs/survey-mesh';
const published = values.published ? api.parseSurveyMeshIndex(JSON.parse(
  fs.readFileSync(path.join(publishedDir, 'index.json'), 'utf8'))) : [];
for (const id of ids) {
  let asset, modelPath;
  if (values.published) {
    asset = published.find((item) => item.id === id);
    if (!asset) throw new Error(`No published asset for ${id}.`);
    modelPath = path.join(publishedDir, asset.file);
  } else {
    const directFolder = path.join(draftDir, id);
    const folder = fs.existsSync(directFolder) ? directFolder : path.join(draftDir, 'seventh', id);
    ({ asset } = JSON.parse(fs.readFileSync(path.join(folder, 'report.json'), 'utf8')));
    modelPath = path.join(folder, 'building.glb');
  }
  const site = api.BUILDINGS.find((candidate) => candidate.id === id);
  if (!site || !api.matchesSurveyMeshSite(asset, site)) throw new Error(`The ${id} mesh no longer matches its runtime placement.`);
  const model = fs.readFileSync(modelPath);
  if (model.length < 20 || model.toString('ascii', 0, 4) !== 'glTF' ||
      model.readUInt32LE(4) !== 2 || model.readUInt32LE(8) !== model.length) {
    throw new Error(`Invalid GLB for ${id}.`);
  }
  // The simulator takes collision from the asset manifest. Use the same placement
  // path without decoding render-only geometry, which may require browser workers.
  loaded.set(id, { asset, group: new THREE.Group() });
}
const buildings = api.buildCampusBuildings(api.BUILDINGS, textures, undefined, loaded);
const colliders = [...buildings.colliders, ...api.buildCampusPaths(api.PATHS, textures).colliders,
  ...api.buildSeventhLandscape(textures).colliders, ...api.buildMarshallLandscape(textures).colliders,
  ...api.buildTritonCenterLandscape(textures).colliders];
if (values['north-routes']) {
  // The Node audit needs placement and collision, but never renders the prop textures.
  const gradient = { addColorStop() {} };
  const context = new Proxy({}, { get: (target, key) => target[key] ??
    (key === 'createLinearGradient' || key === 'createRadialGradient' ? () => gradient
      : key === 'getImageData' ? (_x, _y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => undefined) });
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  try {
    api.setTreeInventoryData(JSON.parse(fs.readFileSync('public/data/ucsd_trees.json', 'utf8')));
    colliders.push(...api.buildCampusFoliage(api.GROVES, api.PATHS, buildings.portals, [], colliders).colliders);
    colliders.push(...api.buildCampusProps(api.PATHS, buildings.portals, colliders).colliders);
  } finally {
    delete globalThis.document;
  }
}
const report = [];
for (const portal of buildings.portals.filter(({ spec }) => ids.has(spec.buildingId))) {
  const goal = portal.worldPos;
  const x = goal.x + 4 * Math.sin(portal.worldYawRad);
  const z = goal.z + 4 * Math.cos(portal.worldYawRad);
  const local = colliders.filter(({ cx, cz, halfW, halfD }) =>
    Math.hypot(goal.x-cx,goal.z-cz) <= 8 + Math.hypot(halfW, halfD));
  const current = { x, z, y: api.sampleWalkableElevation(x, z, local, api.sampleElevation(x,z)+.5) };
  let grounded = true;
  let vertical = 0;
  for (let i=0; i<240; i++) {
    const dx = goal.x-current.x, dz = goal.z-current.z;
    const remaining = Math.hypot(dx,dz);
    if (remaining < .22) break;
    const v = { x: dx/remaining*3, y: vertical, z: dz/remaining*3 };
    grounded = api.resolvePlayerPhysics(current,v,1/60,grounded,local).grounded;
    vertical=v.y;
  }
  const remaining = Math.hypot(goal.x-current.x,goal.z-current.z);
  const yError = Math.abs(goal.y-current.y);
  report.push({ id: portal.spec.id, reached: remaining < .26 && yError < .6,
    metersShort: Number(remaining.toFixed(3)), gradeDifference: Number(yError.toFixed(3)),
    ...(remaining > .26 ? { goal, start: { x, z }, current, nearby: local.filter((box) => {
      const dx = current.x - box.cx, dz = current.z - box.cz;
      const lx = dx * Math.cos(box.rotY) - dz * Math.sin(box.rotY);
      const lz = dx * Math.sin(box.rotY) + dz * Math.cos(box.rotY);
      return Math.abs(lx) < box.halfW + 1 && Math.abs(lz) < box.halfD + 1;
    }).slice(0,12).map(({ id }) => id) } : {}),
  });
}
if (values['north-routes']) {
  const grid = new api.ColliderSpatialHash(colliders);
  for (const route of api.PATHS.filter(({ id }) => id === 'ridge_walk')) {
    for (const reverse of [false, true]) {
      const points = route.points.map((point) => api.geoToWorld(point));
      if (reverse) points.reverse();
      const current = { ...points[0], y: api.sampleWalkableElevation(points[0].x,points[0].z,grid) };
      let grounded = true;
      let vertical = 0;
      let stalledAt = null;
      let meters = 0;
      for (const [i, goal] of points.entries()) {
        if (i === 0) continue;
        const initial = Math.hypot(goal.x - current.x, goal.z - current.z);
        const frames = Math.ceil(initial * 30) + 120;
        for (let frame = 0; frame < frames; frame++) {
          const dx = goal.x - current.x, dz = goal.z - current.z;
          const remaining = Math.hypot(dx,dz);
          if (remaining < .28) break;
          const v = { x: dx/remaining*3, y: vertical, z: dz/remaining*3 };
          grounded = api.resolvePlayerPhysics(current,v,1/60,grounded,grid).grounded;
          vertical = v.y;
        }
        if (Math.hypot(goal.x-current.x,goal.z-current.z) >= .28) {
          stalledAt = { waypoint: i, goal, current: { ...current } };
          break;
        }
        meters += initial;
      }
      report.push({ id: reverse ? 'ridge_walk_southbound' : 'ridge_walk_northbound',
        reached: !stalledAt, meters: Math.round(meters), ...(stalledAt ? { stalledAt } : {}) });
    }
  }
}
console.log(JSON.stringify(report,null,2));
if (!report.length || report.some(({ reached }) => !reached)) process.exitCode = 1;
