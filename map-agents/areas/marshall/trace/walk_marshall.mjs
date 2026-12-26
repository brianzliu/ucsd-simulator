// Walks every Marshall flight (both directions, centre and +-0.9 m offsets) and the main routes with the
// real player physics against the full collider set. Usage: node walk_marshall.mjs [--published]
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import * as THREE from 'three';

const published = process.argv.includes('--published');
const bundle = await build({ stdin: { resolveDir: process.cwd(), contents: `
  export { BUILDINGS, PATHS } from './src/world/campusData';
  export { geoToWorld } from './src/world/projection';
  export { parseSurveyMeshIndex } from './src/world/buildingMeshes/contract';
  export { buildMarshallLandscape } from './src/world/marshallLandscape';
  export { MARSHALL_FLIGHTS } from './src/world/marshallStairs';
  export { buildCampusBuildings, buildCampusPaths } from './src/world/buildings';
  export { sampleElevation, decodeDem1mBuffer, setHighResDem1m } from './src/world/terrain';
  export { sampleWalkableElevation, resolvePlayerPhysics, ColliderSpatialHash } from './src/game/physics';
` }, bundle: true, format: 'esm', platform: 'node', write: false, external: ['three'], outfile: '.walk-marshall.mjs' });
const file = path.resolve(`.walk-marshall-${process.pid}.mjs`);
let api;
try { fs.writeFileSync(file, bundle.outputFiles[0].contents, { flag: 'wx' }); api = await import(pathToFileURL(file).href); }
finally { fs.rmSync(file, { force: true }); }
const ab = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
api.setHighResDem1m(api.decodeDem1mBuffer(ab(gunzipSync(fs.readFileSync('public/data/ucsd_dem_1m.bin.gz')))));
const texture = new THREE.CanvasTexture({ width: 16, height: 16 });
const textures = new Proxy({}, { get: () => texture });
const ids = ['osm_alianza_1274990079', 'osm_umoja_1274990081', 'osm_coalition_1274990080', 'osm_brian_c_malk_hall_1274990078', 'osm_justice_31841304', 'osm_human_rights_1125942520', 'osm_liberation_1125914285', 'osm_knowledge_1125914284', 'osm_movement_31841267', 'osm_grassroots_31810077', 'osm_communications_31839391', 'osm_social_sciences_research_building_31841883', 'peterson_hall', 'cog_sci_building', 'oceanview_terrace'];
const loaded = new Map();
const index = published ? api.parseSurveyMeshIndex(JSON.parse(fs.readFileSync('public/building-meshes/index.json', 'utf8'))) : [];
for (const id of ids) {
  const asset = published ? index.find((i) => i.id === id)
    : JSON.parse(fs.readFileSync(`map-agents/building-runs/survey-mesh/${id}/report.json`, 'utf8')).asset;
  loaded.set(id, { asset, group: new THREE.Group() });
}
const buildings = api.buildCampusBuildings(api.BUILDINGS, textures, undefined, loaded);
const gradient = { addColorStop() {} };
const context = new Proxy({}, { get: (t, k) => t[k] ?? (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => gradient : () => undefined) });
globalThis.document = { createElement: () => ({ getContext: () => context }) };
const colliders = [...buildings.colliders, ...api.buildCampusPaths(api.PATHS, textures).colliders, ...api.buildMarshallLandscape(textures).colliders];
delete globalThis.document;
const grid = new api.ColliderSpatialHash(colliders);
if (process.env.DUMP) {
  const [dx, dz, r] = process.env.DUMP.split(',').map(Number);
  for (const c of colliders) if (Math.hypot(c.cx - dx, c.cz - dz) < r + Math.hypot(c.halfW, c.halfD))
    console.log(c.id, 'c', c.cx.toFixed(1), c.cy.toFixed(1), c.cz.toFixed(1), 'h', c.halfW.toFixed(1), c.halfH.toFixed(1), c.halfD.toFixed(1), 'rot', c.rotY.toFixed(2), c.walkableTop ? 'walk' : 'solid');
}

function walk(points, label) {
  const cur = { x: points[0][0], z: points[0][1], y: 0 };
  cur.y = api.sampleWalkableElevation(cur.x, cur.z, grid, api.sampleElevation(cur.x, cur.z) + 0.6);
  let grounded = true, vy = 0, maxY = cur.y, minY = cur.y;
  for (let i = 1; i < points.length; i++) {
    const [gx, gz] = points[i];
    const frames = Math.ceil(Math.hypot(gx - cur.x, gz - cur.z) * 30) + 150;
    for (let f = 0; f < frames; f++) {
      const dx = gx - cur.x, dz = gz - cur.z, rem = Math.hypot(dx, dz);
      if (rem < 0.28) break;
      const v = { x: dx / rem * 3, y: vy, z: dz / rem * 3 };
      grounded = api.resolvePlayerPhysics(cur, v, 1 / 60, grounded, grid).grounded;
      vy = v.y; maxY = Math.max(maxY, cur.y); minY = Math.min(minY, cur.y);
    }
    if (Math.hypot(gx - cur.x, gz - cur.z) >= 0.28) return { label, reached: false, stalledAt: { waypoint: i, goal: [gx, gz], at: [+cur.x.toFixed(2), +cur.z.toFixed(2), +cur.y.toFixed(2)] } };
  }
  return { label, reached: true, endY: +cur.y.toFixed(2), yRange: [+minY.toFixed(2), +maxY.toFixed(2)] };
}
const report = [];
for (const flight of api.MARSHALL_FLIGHTS) {
  const pts = flight.nodes.map((n) => [n.x, n.z]);
  for (const lateral of [0, 0.9, -0.9]) {
    const off = pts.map(([x, z], i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [x + (b[1] - a[1]) / l * lateral, z - (b[0] - a[0]) / l * lateral];
    });
    report.push(walk(off, `${flight.id} down lat${lateral}`));
    report.push(walk([...off].reverse(), `${flight.id} up lat${lateral}`));
  }
}
const routes = {
  'ridge walk to goody door': [[-285, -175], [-272, -175], [-266, -157], [-263, -149], [-251, -137.4], [-245.3, -131.5]],
  'goody door to gavel centre': [[-245.3, -131.5], [-244, -150], [-238, -158]],
  'gavel centre to umoja stair': [[-238, -158], [-232, -170], [-226.8, -168], [-219, -162], [-205, -160]],
  'goody plaza to promenade top': [[-238, -135], [-215, -130], [-192, -126]],
  'promenade to east walk': [[-192, -126], [-153.5, -103.9], [-148, -100]],
};
for (const [name, pts] of Object.entries(routes)) { report.push(walk(pts, name)); report.push(walk([...pts].reverse(), name + ' (reverse)')); }
console.log(JSON.stringify(report, null, 1));
const bad = report.filter((r) => !r.reached);
console.log(`\n${report.length - bad.length}/${report.length} walks reached`);
for (const r of bad) console.log('FAILED', r.label, JSON.stringify(r.stalledAt));
process.exitCode = bad.length ? 1 : 0;
