import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { parseArgs } from 'node:util';
import { build } from 'esbuild';
import { createDraftCapture } from './capture_building_draft.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { values, positionals: [region, ...viewIds] } = parseArgs({
  allowPositionals: true,
  options: { 'draft-root': { type: 'string' } },
});
const draftRoot = path.resolve(values['draft-root'] ?? path.join(root, 'map-agents/building-runs/survey-mesh'));
const regions = {
  sixth: {
    ids: ['sixth_catalyst', 'sixth_mosaic', 'sixth_tapestry', 'sixth_kaleidoscope',
      'osm_the_jeannie_911401512', 'osm_arts_and_humanities_893580777'],
    views: [
      { id: 'oblique', position: [-680, 161, 285], target: [-443, 14, 95], fov: 48 },
      { id: 'aerial', position: [-425, 330, 96], target: [-425, 0, 73], fov: 62 },
      { id: 'oblique-sw', position: [-610, 125, 255], target: [-415, 10, 70], fov: 55 },
      { id: 'oblique-nw', position: [-590, 120, -85], target: [-415, 10, 70], fov: 55 },
      { id: 'oblique-ne', position: [-230, 115, -70], target: [-430, 10, 75], fov: 55 },
      { id: 'south-elev', position: [-430, 22, 290], target: [-430, 8, 120], fov: 62 },
      { id: 'south-eye', start: [-420, 235], look: [-420, 130], rise: 6, fov: 66 },
      { id: 'se-eye', start: [-300, 230], look: [-380, 130], rise: 6, fov: 66 },
      { id: 'east-eye', start: [-280, 120], look: [-380, 100], rise: 6, fov: 66 },
      { id: 'sw-eye', start: [-560, 230], look: [-480, 130], rise: 6, fov: 66 },
      { id: 'mosaic-s', start: [-393, 200], look: [-393, 150], rise: 5, fov: 70 },
      { id: 'mosaic-se', start: [-345, 195], look: [-385, 150], rise: 5, fov: 70 },
      { id: 'mosaic-hi', position: [-350, 40, 220], target: [-393, 0, 150], fov: 60 },
      { id: 'tower-sw', position: [-575, 40, 105], target: [-515, 8, 60], fov: 62 },
      { id: 'tower-se', position: [-420, 30, 20], target: [-380, 8, 55], fov: 62 },
      { id: 'tapestry-eye', start: [-560, 200], look: [-520, 140], rise: 4, fov: 70 },
      { id: 'quad', start: [-492, 99], look: [-374, 91], rise: 8, fov: 63 },
      { id: 'ridge-walk', start: [-279, 143], look: [-321, 57], rise: 11, fov: 59 },
    ],
  },
  rimac: {
    ids: ['rimac_arena', 'osm_rimac_annex_280216854'],
    views: [
      { id: 'oblique', position: [-495, 203, -990], target: [-173, 1, -589], fov: 52 },
      { id: 'aerial', position: [-186, 190, -415], target: [-186, 0, -455], fov: 45 },
      { id: 'arena-north', position: [-184, 45, -515], target: [-184, 18, -470], fov: 60 },
      { id: 'arena-west', position: [-310, 42, -441], target: [-262, 22, -441], fov: 60 },
      { id: 'field-view', start: [-175, -570], look: [-170, -478], rise: 6, fov: 56 },
      { id: 'field-view-west', start: [-230, -560], look: [-215, -478], rise: 6, fov: 56 },
      { id: 'arena-south', position: [-225, 38, -385], target: [-215, 17, -430], fov: 62 },
      { id: 'arena-overlook', position: [-319, 81, -349], target: [-186, 3, -455], fov: 54 },
    ],
  },
};
const standoff = {
  osm_arts_and_humanities_893580777_main: { back: 12, side: 3, eye: 2.1, fov: 62 },
  sixth_catalyst_east: { back: 13, side: -5, eye: 2.1, fov: 62 },
  rimac_arena_entry_3: { back: 11, side: 6, eye: 2.1, fov: 62 },
  rimac_arena_south_concourse: { back: 12, side: 7, eye: 2.1, fov: 62 },
};
const selected = regions[region];
if (!selected) throw new Error('Choose a survey neighborhood: sixth or rimac.');
if (region === 'sixth') {
  const trace = JSON.parse(fs.readFileSync(path.join(root, 'src/world/buildingMeshes/northCampusTrace.json')));
  const { points: [[x, z]] } = trace.sixth.photoFeatures.quad.find(({ kind }) => kind === 'sign');
  selected.views.push({ id: 'quad-entry-wayfinding', start: [x - 2.2, z + 8], look: [x, z], rise: 1.85, fov: 58 });
}
const bundle = await build({ stdin: { resolveDir: root, contents: `
  export { BUILDINGS } from './src/world/campusData';
  export { geoToWorld } from './src/world/projection';
  export { sampleElevation, decodeDem1mBuffer, setHighResDem1m } from './src/world/terrain';
` }, bundle: true, write: false, format: 'esm' });
const api = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const dem = gunzipSync(fs.readFileSync(path.join(root, 'public/data/ucsd_dem_1m.bin.gz')));
api.setHighResDem1m(api.decodeDem1mBuffer(dem.buffer.slice(dem.byteOffset, dem.byteOffset + dem.byteLength)));

const drafts = new Map();
for (const id of selected.ids) {
  const folder = path.join(draftRoot, id);
  if (values['draft-root'] && !fs.existsSync(path.join(folder, 'report.json'))) continue;
  const { asset } = JSON.parse(fs.readFileSync(path.join(folder, 'report.json'), 'utf8'));
  drafts.set(id, { asset, bytes: fs.readFileSync(path.join(folder, 'building.glb')) });
}
if (!drafts.size) throw new Error(`No ${region} survey drafts found in ${draftRoot}.`);
const site = api.BUILDINGS.find(({ id }) => id === selected.ids[0]);
const views = selected.views.map(({ id, position, target, start, look, rise, fov }) => ({
  id, position: position ?? [start[0], api.sampleElevation(...start) + 2.15, start[1]],
  target: target ?? [look[0], api.sampleElevation(...look) + rise, look[1]], fov,
}));
for (const id of selected.ids) {
  const building = api.BUILDINGS.find((candidate) => candidate.id === id);
  const origin = api.geoToWorld(building.coord);
  for (const [index, portal] of building.doorPortals.entries()) {
    if (index && region !== 'rimac') continue;
    const [dx, , dz] = portal.localOffset;
    const x = origin.x + dx, z = origin.z + dz;
    const yaw = portal.facingYawRad;
    // Per-portal standoff keeps the camera outside neighbours and clear of trees.
    const { back = 9, side = 1.5, eye = 2.05, fov = 59 } = standoff[portal.id] ?? {};
    const sx = x + back * Math.sin(yaw) + side * Math.cos(yaw);
    const sz = z + back * Math.cos(yaw) - side * Math.sin(yaw);
    views.push({ id: portal.id, position: [sx, api.sampleElevation(sx, sz) + eye, sz],
      target: [x, api.sampleElevation(x,z) + 2.35, z], fov });
  }
}

// The Sixth scene is heavy enough that a headless capture occasionally misses
// its render budget, so retry before giving up.
async function withRetry(label, run) {
  for (let attempt = 1; ; attempt++) {
    try { return await run(); } catch (error) {
      if (attempt >= 4) throw error;
      console.warn(`${label}: attempt ${attempt} failed (${error.message.split('\n')[0]}); retrying`);
    }
  }
}
const only = new Set(viewIds);
for (const id of only) {
  if (!views.some((view) => view.id === id)) throw new Error(`Unknown ${region} review camera ${id}.`);
}
const out = path.join(draftRoot, `${region}-reference`);
fs.mkdirSync(out, { recursive: true });
const stage = new Map();
const capture = await createDraftCapture(root, undefined, stage);
try {
  for (const view of views) {
    if (only.size && !only.has(view.id)) continue;
    stage.clear();
    const baseline = path.join(out, view.id + '-baseline.png');
    if (!fs.existsSync(baseline)) await withRetry(view.id, () => capture.capture({ site, view, neutralReview: true }, baseline));
    for (const [id, draft] of drafts) stage.set(id, draft);
    await withRetry(view.id, () => capture.capture({ site, view, neutralReview: true }, path.join(out, view.id + '-draft.png')));
    console.log(`Reviewed ${region}/${view.id}`);
  }
} finally {
  await capture.close();
}
