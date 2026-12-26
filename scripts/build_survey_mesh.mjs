#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { gunzipSync } from 'node:zlib';
import { build } from 'esbuild';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { createDraftCapture } from './capture_building_draft.mjs';
import { compileBuildingSpec } from './compile_building_spec.mjs';
import { buildingGrade, checkSurveyData, loadSurveyReferences } from './survey_data_checks.mjs';

const DATA_CHECK_KINDS = new Set(['footprint-mismatch', 'height-mismatch']);

function printDataChecks(site, checks, findings) {
  const { footprint, heights, heightBase } = checks;
  if (footprint.facility) {
    console.log(`Footprint vs ${footprint.facility}: IoU ${footprint.iou} (min ${footprint.thresholds.minIou}), ` +
      `largest offset ${footprint.largestOffsetMeters} m (max ${footprint.thresholds.maxOffsetMeters} m)` +
      (footprint.waived ? ` [waived: ${footprint.waived}]` : ''));
  }
  if (heightBase) console.log(`Height base: ${heightBase.mode}, building grade ${heightBase.gradeAboveDatumMeters} m from the site datum.`);
  for (const h of heights) {
    console.log(h.lidarMeters === undefined ? `  ${h.volume}: no LiDAR extrusion match` :
      `  ${h.volume}: roof ${h.measuredMeters} m above grade, LiDAR ${h.lidarMeters} m (${h.lidarSource}), ` +
      `diff ${h.differenceMeters} m` + (h.waived ? ` [waived: ${h.waived}]` : ''));
  }
  for (const finding of findings) console.log(`  finding ${finding.kind}: ${JSON.stringify(finding)}`);
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const assetDir = path.join(root, 'public/building-meshes');
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');

function writeAtomic(file, contents) {
  const temporary = file + '.' + process.pid + '.tmp';
  try {
    fs.writeFileSync(temporary, contents, { flag: 'wx' });
    fs.renameSync(temporary, file);
  } finally {
    fs.rmSync(temporary, { force: true });
  }
}

async function contracts() {
  const bundle = await build({
    stdin: { resolveDir: root, contents: `
      export { BUILDINGS } from './src/world/campusData';
      export { geoToWorld } from './src/world/projection';
      export { decodeDem1mBuffer, setHighResDem1m, sampleElevation } from './src/world/terrain';
      export { surveyedVolumes } from './src/world/buildingMeshes/survey';
      export { parseSurveyMeshIndex } from './src/world/buildingMeshes/contract';
    ` },
    bundle: true, format: 'esm', write: false,
  });
  const api = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
  const dem = gunzipSync(fs.readFileSync(path.join(root, 'public/data/ucsd_dem_1m.bin.gz')));
  api.setHighResDem1m(api.decodeDem1mBuffer(dem.buffer.slice(dem.byteOffset, dem.byteOffset + dem.byteLength)));
  return api;
}

function footprintColliders(id, volumes) {
  const inRing = (px, pz, poly) => poly.reduce((hit, [ax, az], k) => {
    const [bx, bz] = poly[(k + 1) % poly.length];
    return (az > pz) !== (bz > pz) && px < ax + (bx - ax) * (pz - az) / (bz - az) ? !hit : hit;
  }, false);
  const nearRing = (px, pz, poly) => poly.some(([ax, az], k) => {
    const [bx, bz] = poly[(k + 1) % poly.length];
    const vx = bx - ax, vz = bz - az;
    const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz || 1)));
    return Math.hypot(px - ax - t * vx, pz - az - t * vz) < 0.7;
  });
  return volumes.flatMap(({ id: volume, ring, top, bottom: groundBottom, floorBase, supports = [], porches = [], edgeRecesses = [] }) => ring.flatMap(([x, z], index) => {
    // Tower faces beyond the low-rise bases run to the ground; faces above a base start at its roof.
    const bottom = supports.length ? floorBase : groundBottom;
    const extra = [];
    if (supports.length) {
      const len = Math.hypot(ring[(index + 1) % ring.length][0] - x, ring[(index + 1) % ring.length][1] - z);
      const steps = Math.max(1, Math.round(len / 0.5));
      let start = -1;
      for (let k = 0; k <= steps; k++) {
        const t = (k + 0.5) / steps;
        const px = x + (ring[(index + 1) % ring.length][0] - x) * t, pz = z + (ring[(index + 1) % ring.length][1] - z) * t;
        const free = k < steps && !porches.some(([ox, oz]) => Math.hypot(px - ox, pz - oz) < 7) && !supports.some((poly) => inRing(px, pz, poly) || nearRing(px, pz, poly));
        if (free && start < 0) start = k;
        if (!free && start >= 0) {
          const nx = ring[(index + 1) % ring.length][0] - x, nz = ring[(index + 1) % ring.length][1] - z;
          const a = start / steps, b = k / steps;
          extra.push({
            id: `${id}_mesh_${volume}_${index}_ground_${start}`, cx: x + nx * (a + b) / 2,
            cy: (groundBottom + floorBase) / 2, cz: z + nz * (a + b) / 2,
            halfW: len * (b - a) / 2 + 0.02, halfH: (floorBase - groundBottom) / 2, halfD: 0.15,
            rotY: Math.atan2(-nz, nx), walkableTop: false,
          });
          start = -1;
        }
      }
    }
    const [nextX, nextZ] = ring[(index + 1) % ring.length];
    const dx = nextX - x;
    const dz = nextZ - z;
    const wallId = `${id}_mesh_${volume}_${index}`;
    const wall = (tag, ax, az, bx, bz, low, high) => ({
      id: tag ? wallId + '_' + tag : wallId, cx: (ax + bx) / 2, cy: (low + high) / 2,
      cz: (az + bz) / 2, halfW: Math.hypot(bx - ax, bz - az) / 2 + 0.02, halfH: (high - low) / 2,
      halfD: 0.15, rotY: Math.atan2(az - bz, bx - ax), walkableTop: false,
    });
    const opening = edgeRecesses.find((candidate) => candidate.index === index);
    if (!opening) return [wall('', x, z, nextX, nextZ, bottom, top), ...extra];
    const length = Math.hypot(dx, dz);
    const ax = x + dx * opening.first, az = z + dz * opening.first;
    const bx = x + dx * opening.last, bz = z + dz * opening.last;
    const insetX = -dz * opening.depth / length, insetZ = dx * opening.depth / length;
    const panels = [
      wall('left', x, z, ax, az, bottom, top),
      wall('header', ax, az, bx, bz, opening.top, top),
      wall('right', bx, bz, nextX, nextZ, bottom, top),
      wall('left_return', ax, az, ax + insetX, az + insetZ, bottom, opening.top),
      wall('recess', ax + insetX, az + insetZ, bx + insetX, bz + insetZ, bottom, opening.top),
      wall('right_return', bx + insetX, bz + insetZ, bx, bz, bottom, opening.top),
    ];
    const columns = Math.max(3, Math.round(Math.hypot(bx - ax, bz - az) / 4.6));
    for (let i = 0; i <= columns; i++) {
      const position = (i + 0.5) / (columns + 1);
      const px = ax + (bx - ax) * position + insetX * 0.12;
      const pz = az + (bz - az) * position + insetZ * 0.12;
      panels.push({ ...wall(`pier_${i + 1}`, px, pz, px, pz, bottom, opening.top), halfW: 0.31, halfD: 0.31 });
    }
    return [...panels, ...extra];
  }));
}

function validateControls(controls) {
  const vector = (point) => Array.isArray(point) && point.length === 3 && point.every(Number.isFinite);
  if (!Array.isArray(controls?.source) || !Array.isArray(controls.target) ||
      controls.source.length < 4 || controls.source.length !== controls.target.length ||
      !controls.source.every(vector) || !controls.target.every(vector)) {
    throw new Error('Alignment requires at least four paired source and site-local XYZ control points.');
  }
}

function readGlb(bytes) {
  if (bytes.length < 28 || bytes.readUInt32LE(0) !== 0x46546c67 || bytes.readUInt32LE(4) !== 2 ||
      bytes.readUInt32LE(8) !== bytes.length || bytes.toString('ascii', 16, 20) !== 'JSON') {
    throw new Error('Expected a self-contained glTF 2.0 binary asset.');
  }
  const jsonEnd = 20 + bytes.readUInt32LE(12);
  if (jsonEnd + 8 > bytes.length || bytes.toString('ascii', jsonEnd + 4, jsonEnd + 8) !== 'BIN\0' ||
      jsonEnd + 8 + bytes.readUInt32LE(jsonEnd) !== bytes.length) throw new Error('Invalid GLB data chunk.');
  const json = JSON.parse(bytes.toString('utf8', 20, jsonEnd));
  if (json.buffers?.length !== 1 || json.buffers[0].uri || json.images?.some((image) => image.uri)) {
    throw new Error('Building GLB must embed all geometry and textures.');
  }
  return { json, binary: bytes.subarray(jsonEnd + 8) };
}

function withinSurvey(x, z, ring, tolerance) {
  let inside = false;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i];
    const [bx, bz] = ring[(i + 1) % ring.length];
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    if ((x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2 <= tolerance ** 2) return true;
    if ((az > z) !== (bz > z) && x < ax + dx * ((z - az) / dz)) inside = !inside;
  }
  return inside;
}

function checkMesh(bytes, volumes) {
  const { json, binary } = readGlb(bytes);
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  const point = new Vector3();
  const read = new Vector3();
  const unit = new Vector3(1, 1, 1);
  const identity = new Matrix4();
  const roof = Math.max(...volumes.map((volume) => volume.top));
  const lowest = Math.min(...volumes.map((volume) => volume.bottom));
  let vertices = 0;

  function visit(index, parent, ancestors = []) {
    if (ancestors.includes(index)) throw new Error('Cyclic GLB node graph.');
    const node = json.nodes[index];
    const matrix = node.matrix ? new Matrix4().fromArray(node.matrix) : new Matrix4().compose(
      new Vector3().fromArray(node.translation ?? [0, 0, 0]),
      new Quaternion().fromArray(node.rotation ?? [0, 0, 0, 1]),
      node.scale ? new Vector3().fromArray(node.scale) : unit,
    );
    matrix.premultiply(parent);
    for (const primitive of json.meshes?.[node.mesh]?.primitives ?? []) {
      const access = json.accessors[primitive.attributes.POSITION];
      if (access.componentType !== 5126 || access.type !== 'VEC3' || access.sparse) {
        throw new Error('Building positions must use packed float vertices.');
      }
      const view = json.bufferViews[access.bufferView];
      const offset = (view.byteOffset ?? 0) + (access.byteOffset ?? 0);
      const stride = view.byteStride ?? 12;
      for (let i = 0; i < access.count; i++) {
        const at = offset + i * stride;
        read.set(binary.readFloatLE(at), binary.readFloatLE(at + 4), binary.readFloatLE(at + 8));
        point.copy(read).applyMatrix4(matrix);
        const { x, y, z } = point;
        if (![x, y, z].every(Number.isFinite) || y < lowest - 1 || y > roof + 1.5 ||
            !volumes.some((volume) => y >= volume.bottom - 1 && y <= volume.top + 1.5 &&
              withinSurvey(x, z, volume.ring, 1.5))) {
          throw new Error(`Mesh vertex falls outside the surveyed envelope at ${point.toArray().map(n => n.toFixed(2)).join(', ')}.`);
        }
        min.min(point);
        max.max(point);
        vertices++;
      }
    }
    for (const child of node.children ?? []) visit(child, matrix, [...ancestors, index]);
  }
  for (const node of json.scenes?.[json.scene ?? 0]?.nodes ?? []) visit(node, identity);
  const xz = volumes.flatMap((volume) => volume.ring);
  const bounds = [0, 1].map((axis) => [Math.min(...xz.map((p) => p[axis])), Math.max(...xz.map((p) => p[axis]))]);
  if (vertices < 12 || max.y < roof - 1 || min.y > 1 ||
      min.x > bounds[0][0] + 2 || max.x < bounds[0][1] - 2 ||
      min.z > bounds[1][0] + 2 || max.z < bounds[1][1] - 2) {
    throw new Error('Mesh does not cover the surveyed building extents.');
  }
  return { vertices, bounds: { min: min.toArray(), max: max.toArray() }, bytes: bytes.length };
}

async function main() {
  const { positionals: [command], values } = parseArgs({
    allowPositionals: true,
    options: { building: { type: 'string' }, out: { type: 'string' }, blender: { type: 'string' },
      model: { type: 'string' }, controls: { type: 'string' }, strict: { type: 'boolean' } },
  });
  if (!command || command === 'help') {
    console.log('npm run building-mesh -- build --building ID [--out DIR] [--blender PATH] [--model FILE.glb [--controls FILE.json]]\n' +
      'npm run building-mesh -- validate|review|publish --building ID [--out DIR] [--strict]');
    return;
  }
  if (!['build', 'validate', 'review', 'publish'].includes(command) || !/^[a-z0-9_-]+$/.test(values.building ?? '') ||
      (values.controls && !values.model) || (command !== 'build' && (values.model || values.controls || values.blender))) {
    throw new Error('Invalid command or arguments. See npm run building-mesh -- help.');
  }
  const api = await contracts();
  const site = api.BUILDINGS.find(({ id }) => id === values.building);
  if (!site) throw new Error(`Unknown campus building ${values.building}.`);
  const out = path.resolve(values.out ?? path.join(root, 'map-agents/building-runs/survey-mesh', site.id));
  const meshPath = path.join(out, 'building.glb');
  const manifestPath = path.join(out, 'report.json');
  const previousReport = command === 'build' ? undefined : readJson(manifestPath);
  const specFile = path.join(root, 'src/world/buildingSpecs', site.id + '.json');
  const usesSpec = command === 'build' ? !values.model && fs.existsSync(specFile) : previousReport.source === 'building-spec';
  const origin = api.geoToWorld(site.coord);
  const yaw = site.rotationDeg * Math.PI / 180;
  const ground = api.sampleElevation(origin.x, origin.z);
  const toWorld = (x, z) => [origin.x + x * Math.cos(yaw) + z * Math.sin(yaw), origin.z - x * Math.sin(yaw) + z * Math.cos(yaw)];
  const localGround = (x, z) => api.sampleElevation(...toWorld(x, z)) - ground;
  const spec = usesSpec ? readJson(specFile) : undefined;
  const references = usesSpec ? loadSurveyReferences(root) : undefined;
  let survey = api.surveyedVolumes(site);
  let heightBase;
  if (spec?.heightBase === 'facility-grade') {
    // Measure every roof from the median bare-earth grade around the survey facility footprint
    // instead of the DEM sample at the site origin (which lies under the roof).
    const groundRings = survey.filter(({ supports = [], floorBase }) => !supports.length && !(floorBase > 0))
      .map(({ ring }) => ring.map(([x, z]) => toWorld(x, z)));
    const grade = buildingGrade(groundRings, references, api.sampleElevation);
    if (grade === undefined) throw new Error(`${site.id}: heightBase facility-grade needs a matching facility footprint.`);
    const shift = grade - ground;
    heightBase = { mode: 'facility-grade', gradeAboveDatumMeters: Number(shift.toFixed(2)) };
    survey = survey.map((volume) => ({ ...volume, top: volume.top + shift,
      floorBase: volume.floorBase > 0 ? volume.floorBase + shift : volume.floorBase }));
  }
  const compiled = usesSpec ? compileBuildingSpec(spec, site, survey, localGround) : undefined;
  const dataChecks = compiled ? {
    ...checkSurveyData({ id: site.id, volumes: compiled.volumes, toWorld, sampleElevation: api.sampleElevation,
      datum: ground, spec, references }), ...(heightBase ? { heightBase } : {}),
  } : undefined;
  const volumes = compiled?.volumes ?? survey;
  const datum = { id: site.id, lat: site.coord.lat, lon: site.coord.lon, height: site.height, rotationDeg: site.rotationDeg };
  const colliders = compiled?.colliders ?? footprintColliders(site.id, volumes);
  const surveyHash = hash(JSON.stringify({ datum, volumes, colliders }));

  if (command === 'build') {
    const model = values.model ? path.resolve(values.model) : undefined;
    if (model) readGlb(fs.readFileSync(model));
    const controls = values.controls ? readJson(values.controls) : undefined;
    if (controls) validateControls(controls);
    fs.mkdirSync(out, { recursive: true });
    const workspace = fs.mkdtempSync(path.join(out, '.export-'));
    try {
      const input = path.join(workspace, 'survey.json');
      const output = path.join(workspace, 'building.glb');
      fs.writeFileSync(input, JSON.stringify({ datum, volumes, model, controls }));
      const configured = values.blender ?? process.env.BLENDER_BIN;
      const mac = '/Applications/Blender.app/Contents/MacOS/Blender';
      const blender = configured ?? (fs.existsSync(mac) ? mac : 'blender');
      const result = spawnSync(blender, ['--background', '--factory-startup', '--python-exit-code', '1',
        '--python', path.join(root, 'scripts/export_survey_mesh.py'), '--', input, output], { stdio: 'inherit' });
      if (result.error) throw result.error;
      if (result.status !== 0) throw new Error(`Blender export failed (${result.status ?? result.signal}).`);
      const bytes = fs.readFileSync(output);
      const digest = hash(bytes);
      const report = {
        surveyHash, digest, ...checkMesh(bytes, volumes),
        asset: { ...datum, file: `${site.id}-${digest.slice(0, 16)}.glb`, colliders },
        source: compiled ? 'building-spec' : model ? (controls ? 'registered-model' : 'site-local-model') : 'survey-generated',
        ...(compiled ? { facadeReview: compiled.facadeReview, findings: [...compiled.findings, ...dataChecks.findings],
          dataChecks: { footprint: dataChecks.footprint, heights: dataChecks.heights, heightBase: dataChecks.heightBase } } : {}),
        ...(controls ? { alignment: readJson(path.join(workspace, 'alignment.json')) } : {}),
      };
      writeAtomic(meshPath, bytes);
      writeAtomic(manifestPath, JSON.stringify(report, null, 2) + '\n');
      console.log(`Built ${site.id}: ${report.vertices} vertices, ${report.bytes} bytes. ${manifestPath}`);
      if (dataChecks) printDataChecks(site, dataChecks, dataChecks.findings);
    } finally {
      fs.rmSync(workspace, { recursive: true, force: true });
    }
    return;
  }

  const bytes = fs.readFileSync(meshPath);
  const report = previousReport;
  const digest = hash(bytes);
  if (digest !== report.digest || surveyHash !== report.surveyHash) {
    throw new Error('Draft mesh or surveyed site changed. Rebuild before publishing.');
  }
  const asset = { ...datum, file: `${site.id}-${digest.slice(0, 16)}.glb`, colliders };
  const result = checkMesh(bytes, volumes);
  api.parseSurveyMeshIndex({ version: 1, buildings: [asset] });
  if (command === 'review') {
    const origin = api.geoToWorld(site.coord);
    const yaw = site.rotationDeg * Math.PI / 180;
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const point = (x, z, y) => [origin.x + x * cos + z * sin, y, origin.z - x * sin + z * cos];
    const { bounds } = result;
    const x = (bounds.min[0] + bounds.max[0]) / 2;
    const z = (bounds.min[2] + bounds.max[2]) / 2;
    const ground = api.sampleElevation(origin.x, origin.z);
    const span = Math.max(bounds.max[0] - bounds.min[0], bounds.max[2] - bounds.min[2]);
    const target = point(x, z, ground + site.height * 0.4);
    const street = site.id === 'jacobs_hall'
      ? { id: 'street', position: point(-31, 88, ground + 24.8), target: point(-26, -17, ground + 13), fov: 51 }
      : { id: 'street', position: point(x + span * 0.55, bounds.max[2] + span * 0.68, ground + 2.2), target, fov: 54 };
    const entrances = site.doorPortals.map((portal) => {
      const [px, , pz] = portal.localOffset;
      const [wx, , wz] = point(px, pz, 0);
      const grade = api.sampleElevation(wx, wz);
      const facing = portal.facingYawRad;
      const localX = px + 9 * Math.sin(facing) + 0.8 * Math.cos(facing);
      const localZ = pz + 9 * Math.cos(facing) - 0.8 * Math.sin(facing);
      return { id: portal.id, position: point(localX, localZ, grade + 2.1), target: point(px, pz, grade + 1.8), fov: 54 };
    });
    const views = [
      street,
      { id: 'aerial', position: point(x, z, ground + span * 2), target, fov: 45, aerialSpan: span * 1.32 },
      ...(site.id === 'jacobs_hall' ? [{
        id: 'mall-walk', position: point(-48, 37, api.sampleElevation(origin.x - 48, origin.z + 37) + 2.2),
        target: point(-35, 2, ground + 7.5), fov: 65,
      }, {
        id: 'mall-oblique', position: point(-55, 80, ground + 61),
        target: point(-26, -11, ground + 14), fov: 53,
      }] : []),
      ...(site.id === 'price_center_west' ? [
        { id: 'plaza', position: [37, 4.7, 155], target: [84, 4.7, 157], fov: 57 },
        { id: 'oblique', position: [0, ground + 53, 117], target: [71, ground + 6, 165], fov: 57 },
        // Pedestrian approaches to the tenant storefronts (Target, The Trove, Starbucks).
        { id: 'target-walk', position: [8, 5.4, 210], target: [25, 5.2, 216], fov: 62 },
        { id: 'trove-walk', position: [6, 5.2, 130], target: [20.6, 5.2, 119], fov: 58 },
        { id: 'starbucks-terrace', position: [116, 2.0, 102], target: [114, 2.6, 117], fov: 66 },
        { id: 'bookstore-plaza', position: [66, 1.8, 160], target: [67.5, 4.6, 175.5], fov: 62 },
        { id: 'stores-aerial', position: [60, 48, 125], target: [60, 3, 150], fov: 70 },
      ] : []),
      ...entrances,
    ];
    const capture = await createDraftCapture(root);
    try {
      for (const view of views) {
        await capture.capture({ site, view, buildingEngine: 'legacy', neutralReview: true },
          path.join(out, view.id + '-legacy.png'));
        await capture.capture({ site, view, surveyMesh: asset, neutralReview: true },
          path.join(out, view.id + '-mesh.png'), bytes);
      }
    } finally {
      await capture.close();
    }
    console.log(`Wrote matched neutral-daylight renders to ${out}.`);
    return;
  }

  if (command === 'validate') {
    console.log(`Validated ${site.id}: dimensions, local placement, geometry and collision.`);
    if (dataChecks) {
      // Re-run the data checks so the result reflects the current survey and LiDAR files.
      const otherFindings = (report.findings ?? []).filter(({ kind }) => !DATA_CHECK_KINDS.has(kind));
      printDataChecks(site, dataChecks, [...otherFindings, ...dataChecks.findings]);
      if (values.strict && dataChecks.findings.length) {
        console.error(`${site.id}: ${dataChecks.findings.length} footprint or height finding(s) (--strict).`);
        process.exitCode = 1;
      }
    }
    return;
  }

  fs.mkdirSync(assetDir, { recursive: true });
  const index = path.join(assetDir, 'index.json');
  const lock = fs.openSync(index + '.lock', 'wx');
  try {
    const previous = fs.existsSync(index) ? api.parseSurveyMeshIndex(readJson(index)) : [];
    const buildings = [...previous.filter(({ id }) => id !== site.id), asset].sort((a, b) => a.id.localeCompare(b.id));
    // The immutable GLB must exist before the index points at it.
    writeAtomic(path.join(assetDir, asset.file), bytes);
    writeAtomic(index, JSON.stringify({ version: 1, buildings }, null, 2) + '\n');
  } finally {
    fs.closeSync(lock);
    fs.unlinkSync(index + '.lock');
  }
  console.log(`Published ${site.id}: ${asset.file}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
