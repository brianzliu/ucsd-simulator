// ASCII slope map from the sampled heightfield (survey DEM + sculpt). Usage: grade_map.mjs x0 z0 x1 z1 step
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { build } from 'esbuild';
const { outputFiles: [bundle] } = await build({ stdin: { resolveDir: process.cwd(), contents: `
  export { setHighResDem1m, decodeDem1mBuffer, sampleElevation } from './src/world/terrain';
` }, bundle: true, format: 'esm', write: false, platform: 'node' });
const p = new URL('./.gm.mjs', import.meta.url).pathname;
fs.writeFileSync(p, bundle.text);
try {
  const m = await import(p);
  const raw = gunzipSync(fs.readFileSync('public/data/ucsd_dem_1m.bin.gz'));
  m.setHighResDem1m(m.decodeDem1mBuffer(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)));
  const [x0, z0, x1, z1, st] = process.argv.slice(2).map(Number);
  console.log('legend: . <5deg  - <10  o <18  O <27  # <40  @ >=40 ; columns start x=' + x0 + ' step ' + st);
  for (let z = z0; z <= z1; z += st) {
    let r = String(z).padStart(5) + ' ';
    for (let x = x0; x <= x1; x += st) {
      const gx = (m.sampleElevation(x + 1, z) - m.sampleElevation(x - 1, z)) / 2;
      const gz = (m.sampleElevation(x, z + 1) - m.sampleElevation(x, z - 1)) / 2;
      const a = Math.atan(Math.hypot(gx, gz)) * 180 / Math.PI;
      r += a < 5 ? '.' : a < 10 ? '-' : a < 18 ? 'o' : a < 27 ? 'O' : a < 40 ? '#' : '@';
    }
    console.log(r);
  }
} finally { fs.unlinkSync(p); }
