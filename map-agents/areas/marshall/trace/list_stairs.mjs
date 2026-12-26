// Lists every mapped stair (PATHS stairs:true) in the Marshall study area with DEM endpoint heights.
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { build } from 'esbuild';
const { outputFiles: [bundle] } = await build({ stdin: { resolveDir: process.cwd(), contents: `
  export { PATHS } from './src/world/campusData';
  export { geoToWorld } from './src/world/projection';
  export { setHighResDem1m, decodeDem1mBuffer, sampleElevation } from './src/world/terrain';
` }, bundle: true, format: 'esm', write: false, platform: 'node' });
const p = new URL('./.ls.mjs', import.meta.url).pathname;
fs.writeFileSync(p, bundle.text);
try {
  const m = await import(p);
  const raw = gunzipSync(fs.readFileSync('public/data/ucsd_dem_1m.bin.gz'));
  m.setHighResDem1m(m.decodeDem1mBuffer(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)));
  const [x0, z0, x1, z1] = process.argv.slice(2).map(Number);
  for (const path of m.PATHS.filter((q) => q.stairs)) {
    const pts = path.points.map((q) => m.geoToWorld(q));
    if (!pts.some((q) => q.x > x0 && q.x < x1 && q.z > z0 && q.z < z1)) continue;
    const ys = pts.map((q) => m.sampleElevation(q.x, q.z));
    const len = pts.slice(1).reduce((s, q, i) => s + Math.hypot(q.x - pts[i].x, q.z - pts[i].z), 0);
    console.log(path.id, 'w=' + path.widthMeters, 'len=' + len.toFixed(1), 'steps=' + (path.stepCount ?? '-'),
      pts.map((q, i) => `(${q.x.toFixed(1)},${q.z.toFixed(1)},y${ys[i].toFixed(2)})`).join(' '));
  }
} finally { fs.unlinkSync(p); }
