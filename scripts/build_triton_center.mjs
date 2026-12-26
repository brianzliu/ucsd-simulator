#!/usr/bin/env node
// Triton Center survey-mesh pipeline: Blender (scripts/model_triton_blender.py) -> authored.glb -> build_survey_mesh
// (envelope check + footprint colliders) -> draft folder map-agents/building-runs/survey-mesh/triton_center/<id>.
//   BLENDER_BIN=/path/to/Blender node scripts/build_triton_center.mjs build [id ...]
//   node scripts/build_triton_center.mjs review [view ids...]   (drafts staged into the running scene, neutral daylight)
//   node scripts/build_triton_center.mjs publish                (publishes every draft to public/building-meshes)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { build } from 'esbuild';
import { createDraftCapture } from './capture_building_draft.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = path.join(root, 'map-agents/building-runs/survey-mesh/triton_center');
const blender = process.env.BLENDER_BIN || '/Applications/Blender.app/Contents/MacOS/Blender';
const action = process.argv[2];

const bundle = await build({ stdin: { resolveDir: root, contents: `
  export { BUILDINGS } from './src/world/campusData';
  export { geoToWorld } from './src/world/projection';
  export { setHighResDem1m, decodeDem1mBuffer, sampleElevation } from './src/world/terrain';
  export { surveyedVolumes } from './src/world/buildingMeshes/survey';
  export { TRITON_CENTER_IDS } from './src/world/buildingMeshes/tritonCenterSurvey';
` }, bundle: true, format: 'esm', write: false, define: { 'import.meta.env.BASE_URL': '"/"' } });
const api = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const dem = gunzipSync(fs.readFileSync(path.join(root, 'public/data/ucsd_dem_1m.bin.gz')));
api.setHighResDem1m(api.decodeDem1mBuffer(dem.buffer.slice(dem.byteOffset, dem.byteOffset + dem.byteLength)));

const sites = [...api.TRITON_CENTER_IDS].map((id) => {
  const site = api.BUILDINGS.find((candidate) => candidate.id === id);
  if (!site) throw new Error('Missing campus registration for ' + id);
  return { site, volumes: api.surveyedVolumes(site) };
});
fs.mkdirSync(out, { recursive: true });

function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} failed (${result.status ?? result.signal})`);
}

if (action === 'build') {
  const only = new Set(process.argv.slice(3));
  const selected = sites.filter(({ site }) => !only.size || only.has(site.id));
  if (!selected.length || (only.size && selected.length !== only.size)) throw new Error('Unknown Triton Center building ID');
  const input = path.join(out, 'triton-survey.json');
  fs.writeFileSync(input, JSON.stringify(selected));
  run(blender, ['--background', '--factory-startup', '--python-exit-code', '1',
    '--python', path.join(root, 'scripts/model_triton_blender.py'), '--', input, out]);
  for (const { site } of selected) {
    const dir = path.join(out, site.id);
    run(process.execPath, ['scripts/build_survey_mesh.mjs', 'build', '--building', site.id, '--out', dir,
      '--blender', blender, '--model', path.join(dir, 'authored.glb')]);
    run(process.execPath, ['scripts/build_survey_mesh.mjs', 'validate', '--building', site.id, '--out', dir]);
  }
} else if (action === 'publish') {
  for (const { site } of sites) {
    run(process.execPath, ['scripts/build_survey_mesh.mjs', 'publish', '--building', site.id, '--out', path.join(out, site.id)]);
  }
} else if (action === 'review' || action === 'before') {
  const ground = (x, z, up) => [x, api.sampleElevation(x, z) + up, z];
  const views = [
    { id: 'aerial-nw', position: [60, 105, 270], target: [160, 4, 372], fov: 55 },
    { id: 'aerial-se', position: [265, 96, 480], target: [160, 4, 372], fov: 55 },
    { id: 'aerial-top', position: [160, 190, 372], target: [160, 0, 371], fov: 62 },
    { id: 'plaza-from-a', position: ground(152, 392, 1.7), target: [155, 7, 330], fov: 68 },
    { id: 'plaza-from-c', position: ground(150, 352, 1.7), target: [152, 6, 400], fov: 68 },
    { id: 'plaza-east-terraces', position: ground(135, 352, 1.7), target: [186, 5, 352], fov: 66 },
    { id: 'plaza-west-b', position: ground(160, 366, 1.7), target: [122, 6, 372], fov: 66 },
    { id: 'gilman-a', position: ground(150, 462, 1.7), target: [150, 8, 410], fov: 62 },
    { id: 'passage', position: ground(152, 436, 1.7), target: [152, 3.5, 392], fov: 70 },
    { id: 'c-south', position: ground(141, 366, 1.7), target: [141, 7, 340], fov: 58 },
    { id: 'strauss-north', position: ground(205, 272, 1.7), target: [205, 9, 322], fov: 60 },
    { id: 'strauss-corner-ne', position: ground(250, 295, 2.5), target: [215, 10, 330], fov: 58 },
    { id: 'parking-west', position: ground(172, 389, 1.7), target: [205, 8, 396], fov: 62 },
    { id: 'hall-door', position: ground(168, 356, 1.7), target: [181, 3, 356], fov: 66 },
  ];
  const staged = new Map();
  if (action === 'review') {
    for (const { site } of sites) {
      const dir = path.join(out, site.id);
      const { asset } = JSON.parse(fs.readFileSync(path.join(dir, 'report.json'), 'utf8'));
      staged.set(site.id, { asset, bytes: fs.readFileSync(path.join(dir, 'building.glb')) });
    }
  }
  const capture = await createDraftCapture(root, undefined, staged);
  try {
    const only = new Set(process.argv.slice(3));
    for (const view of views.filter(({ id }) => !only.size || only.has(id))) {
      const finalPath = path.join(out, `${view.id}-${action}.png`);
      const pendingPath = finalPath.replace(/\.png$/, `.${process.pid}.pending.png`);
      for (let attempt = 1; ; attempt++) {
        try {
          await capture.capture({ site: sites[0].site, view, neutralReview: true }, pendingPath);
          fs.renameSync(pendingPath, finalPath);
          break;
        } catch (error) {
          if (attempt >= 4) throw error;
        } finally {
          fs.rmSync(pendingPath, { force: true });
        }
      }
    }
  } finally {
    await capture.close();
  }
} else {
  throw new Error('Usage: BLENDER_BIN=/path/to/Blender node scripts/build_triton_center.mjs before|build|review|publish');
}
