// Terrain inspection and sculpt-layer tooling for humans and agents.
//
//   node scripts/terrain_sculpt.mjs probe <x> <z>
//   node scripts/terrain_sculpt.mjs profile <x1> <z1> <x2> <z2> [--step 1]
//   node scripts/terrain_sculpt.mjs validate
//   node scripts/terrain_sculpt.mjs stats
//   node scripts/terrain_sculpt.mjs map <minX> <minZ> <maxX> <maxZ> --out file.png [--res 1] [--base]
//
// World coordinates are the 1:1 ENU metres from AGENTS.md (+X east, +Z south, y up from Geisel plaza).
// `--base` renders the survey ground WITHOUT the sculpt layer, so you can diff your edit.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { build } from 'esbuild';

const [command, ...rest] = process.argv.slice(2);
const flags = new Map();
const positional = [];
for (let i = 0; i < rest.length; i++) {
  if (rest[i].startsWith('--')) {
    const next = rest[i + 1];
    if (next === undefined || next.startsWith('--')) flags.set(rest[i].slice(2), true);
    else { flags.set(rest[i].slice(2), next); i++; }
  } else positional.push(rest[i]);
}

async function loadModule(entry) {
  const result = await build({
    entryPoints: [entry], bundle: true, write: false, format: 'esm', platform: 'node',
    external: ['three', 'three/*', 'postprocessing'], logLevel: 'silent',
    loader: { '.json': 'json' },
  });
  // The bundle must live inside the project so bare `three` imports resolve via node_modules.
  const file = path.resolve(`scripts/.terrain_bundle.${process.pid}.tmp.mjs`);
  fs.writeFileSync(file, result.outputFiles[0].text);
  try {
    return await import(`file://${file}`);
  } finally {
    fs.rmSync(file, { force: true });
  }
}

async function loadTerrain() {
  // Bundle with the repo's own node_modules resolution by writing next to the project.
  const entry = path.resolve('scripts/.terrain_entry.tmp.ts');
  fs.writeFileSync(entry, `
    export * from '../src/world/terrain';
    export { setCoastDem } from '../src/world/coast/coastGround';
    export * as sculpt from '../src/world/terrainSculpt';
  `);
  try {
    const mod = await loadModule(entry);
    for (const [file, set] of [['ucsd_dem_coast_north', mod.setCoastDem], ['ucsd_dem_1m', mod.setHighResDem1m]]) {
      const dem = path.resolve(`public/data/${file}.bin.gz`);
      if (!fs.existsSync(dem)) continue;
      const raw = zlib.gunzipSync(fs.readFileSync(dem));
      set(mod.decodeDem1mBuffer(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)));
    }
    return mod;
  } finally {
    fs.rmSync(entry, { force: true });
  }
}

function num(value, label) {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`${label} must be a number, got "${value}".`);
  return n;
}

function crc32(buffer) {
  let c, crc = ~0;
  for (let n = 0; n < buffer.length; n++) {
    c = (crc ^ buffer[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return ~crc >>> 0;
}

function writePng(file, width, height, rgb) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 3 + 1)] = 0;
    rgb.copy(raw, y * (width * 3 + 1) + 1, y * width * 3, (y + 1) * width * 3);
  }
  const chunk = (type, data) => {
    const length = Buffer.alloc(4); length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4);
  header[8] = 8; header[9] = 2;
  fs.writeFileSync(file, Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0)),
  ]));
}

async function main() {
  if (!command || command === 'help') {
    console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).join('\n'));
    return;
  }
  const mod = await loadTerrain();
  const { sampleElevation, sampleTerrainNormal, sculpt } = mod;

  if (command === 'probe') {
    const x = num(positional[0], 'x'), z = num(positional[1], 'z');
    const y = sampleElevation(x, z);
    const normal = sampleTerrainNormal(x, z);
    console.log(JSON.stringify({
      x, z, y: +y.toFixed(3), aslMeters: +(y + 112.608).toFixed(3),
      slopeDegrees: +(Math.acos(normal.y) * 180 / Math.PI).toFixed(2),
      surveyY: +mod.sampleSurveyElevation(x, z).toFixed(3),
      sculptFeatures: sculpt.featuresAt(x, z),
    }, null, 2));
  } else if (command === 'profile') {
    const [x1, z1, x2, z2] = positional.map((v, i) => num(v, ['x1', 'z1', 'x2', 'z2'][i]));
    const step = num(flags.get('step') ?? 1, 'step');
    const length = Math.hypot(x2 - x1, z2 - z1);
    const samples = Math.max(1, Math.round(length / step));
    const rows = [];
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
      rows.push({ d: +(length * t).toFixed(2), x: +x.toFixed(2), z: +z.toFixed(2), y: +sampleElevation(x, z).toFixed(3) });
    }
    const ys = rows.map((r) => r.y);
    const lo = Math.min(...ys), hi = Math.max(...ys);
    for (const r of rows) {
      const bar = '#'.repeat(1 + Math.round(((r.y - lo) / Math.max(1e-6, hi - lo)) * 40));
      console.log(`${String(r.d).padStart(7)} m  (${r.x}, ${r.z})  y=${String(r.y).padStart(8)}  ${bar}`);
    }
  } else if (command === 'validate') {
    const problems = sculpt.validateSculpt();
    if (problems.length) {
      for (const problem of problems) console.error(`✗ ${problem}`);
      process.exitCode = 1;
    } else console.log(`✓ ${sculpt.SCULPT_FEATURES.length} sculpt features valid`);
  } else if (command === 'stats') {
    const THREE = await import('three');
    const t0 = performance.now();
    const group = mod.createTerrainMesh(4200, 360);
    const ms = performance.now() - t0;
    let vertices = 0, triangles = 0, patches = 0;
    group.traverse((object) => {
      if (object instanceof THREE.Mesh && object.name !== 'pacific_ocean' && object.geometry.index) {
        patches++;
        vertices += object.geometry.attributes.position.count;
        triangles += object.geometry.index.count / 3;
      }
    });
    console.log(JSON.stringify({ patches, vertices, triangles, buildMs: Math.round(ms) }, null, 2));
  } else if (command === 'map') {
    const [minX, minZ, maxX, maxZ] = positional.map((v, i) => num(v, ['minX', 'minZ', 'maxX', 'maxZ'][i]));
    const res = num(flags.get('res') ?? 1, 'res');
    const out = flags.get('out');
    if (typeof out !== 'string') throw new Error('map needs --out file.png');
    const width = Math.ceil((maxX - minX) / res), height = Math.ceil((maxZ - minZ) / res);
    if (width * height > 16_000_000) throw new Error('Map too large; increase --res.');
    const sample = flags.get('base') ? (x, z) => mod.sampleSurveyElevation(x, z) : sampleElevation;
    const grid = new Float32Array(width * height);
    for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) grid[j * width + i] = sample(minX + (i + .5) * res, minZ + (j + .5) * res);
    const rgb = Buffer.alloc(width * height * 3);
    const at = (i, j) => grid[Math.min(height - 1, Math.max(0, j)) * width + Math.min(width - 1, Math.max(0, i))];
    const sun = [-0.55, 0.62, -0.56]; // from the north-west, like the in-game sun
    for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
      const dx = (at(i + 1, j) - at(i - 1, j)) / (2 * res), dz = (at(i, j + 1) - at(i, j - 1)) / (2 * res);
      const len = Math.hypot(dx, 1, dz);
      const shade = Math.max(0, (-dx * sun[0] + sun[1] - dz * sun[2]) / len);
      const y = at(i, j);
      const level = Math.floor(y * 2);
      const isContour = Math.floor(at(i + 1, j) * 2) !== level || Math.floor(at(i, j + 1) * 2) !== level ? 1 : 0;
      const base = 70 + 150 * shade;
      const o = (j * width + i) * 3;
      const tint = y < -112 ? [0.45, 0.62, 0.9] : [1, 1, 0.96];
      rgb[o] = Math.max(0, Math.min(255, base * tint[0] - isContour * 55));
      rgb[o + 1] = Math.max(0, Math.min(255, base * tint[1] - isContour * 55));
      rgb[o + 2] = Math.max(0, Math.min(255, base * tint[2] - isContour * 55));
    }
    for (const feature of sculpt.SCULPT_FEATURES) {
      for (const [x, z] of sculpt.featureOutline(feature)) {
        const i = Math.round((x - minX) / res), j = Math.round((z - minZ) / res);
        if (i < 0 || j < 0 || i >= width || j >= height) continue;
        const o = (j * width + i) * 3;
        rgb[o] = 255; rgb[o + 1] = 60; rgb[o + 2] = 40;
      }
    }
    writePng(out, width, height, rgb);
    console.log(`${out} (${width}x${height}, ${res} m/px; red = sculpt feature outlines, dark lines = 0.5 m contours)`);
  } else {
    throw new Error(`Unknown command "${command}". Run with "help".`);
  }
}

main().catch((error) => { console.error(error.message); process.exit(1); });
