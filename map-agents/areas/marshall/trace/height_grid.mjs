// Prints sampleElevation (incl. sculpt) on a grid. Usage: height_grid.mjs x0 z0 x1 z1 step
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { build } from 'esbuild';
const { outputFiles: [bundle] } = await build({ stdin: { resolveDir: process.cwd(), contents: `
  export { setHighResDem1m, decodeDem1mBuffer, sampleElevation } from './src/world/terrain';
` }, bundle: true, format: 'esm', write: false, platform: 'node' });
const p = new URL('./.hg.mjs', import.meta.url).pathname;
fs.writeFileSync(p, bundle.text);
try {
  const m = await import(p);
  const raw = gunzipSync(fs.readFileSync('public/data/ucsd_dem_1m.bin.gz'));
  m.setHighResDem1m(m.decodeDem1mBuffer(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)));
  const [x0, z0, x1, z1, st] = process.argv.slice(2).map(Number);
  let h = '      ';
  for (let x = x0; x <= x1; x += st) h += String(x).padStart(6);
  console.log(h);
  for (let z = z0; z <= z1; z += st) {
    let r = String(z).padStart(5) + ' ';
    for (let x = x0; x <= x1; x += st) r += m.sampleElevation(x, z).toFixed(1).padStart(6);
    console.log(r);
  }
} finally { fs.unlinkSync(p); }
