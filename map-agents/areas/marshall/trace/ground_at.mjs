// Usage: ground_at.mjs x,z x,z ...   prints sampleElevation at each point.
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { build } from 'esbuild';
const { outputFiles: [bundle] } = await build({ stdin: { resolveDir: process.cwd(), contents: `
  export { setHighResDem1m, decodeDem1mBuffer, sampleElevation } from './src/world/terrain';
` }, bundle: true, format: 'esm', write: false, platform: 'node' });
const p = new URL('./.ga.mjs', import.meta.url).pathname;
fs.writeFileSync(p, bundle.text);
try {
  const m = await import(p);
  const raw = gunzipSync(fs.readFileSync('public/data/ucsd_dem_1m.bin.gz'));
  m.setHighResDem1m(m.decodeDem1mBuffer(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)));
  for (const a of process.argv.slice(2)) { const [x, z] = a.split(',').map(Number); console.log(a, m.sampleElevation(x, z).toFixed(2)); }
} finally { fs.unlinkSync(p); }
