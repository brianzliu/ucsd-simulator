import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { build } from 'esbuild';
import * as THREE from 'three';
const { outputFiles: [bundle] } = await build({ stdin: { resolveDir: process.cwd(), contents: `
  export { buildMarshallLandscape } from './src/world/marshallLandscape';
  export { setHighResDem1m, decodeDem1mBuffer } from './src/world/terrain';
` }, external: ['three'], bundle: true, format: 'esm', write: false, platform: 'node' });
const p = new URL('./.count.mjs', import.meta.url).pathname;
fs.writeFileSync(p, bundle.text);
try {
  const m = await import(p);
  const raw = gunzipSync(fs.readFileSync('public/data/ucsd_dem_1m.bin.gz'));
  m.setHighResDem1m(m.decodeDem1mBuffer(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)));
  const tex = new THREE.CanvasTexture({ width: 4, height: 4 });
  const r = m.buildMarshallLandscape(new Proxy({}, { get: () => tex }));
  const rows = [];
  r.group.traverse((o) => { if (o.isInstancedMesh) rows.push(`${o.name}: ${o.count}`); });
  console.log(rows.join('\n')); console.log('colliders', r.colliders.length); console.log(r.colliders.filter(c=>/pergola_post_0|table|statue/.test(c.id)).map(c=>c.id+' '+c.cx.toFixed(1)+','+c.cz.toFixed(1)).join('\n'));
} finally { fs.unlinkSync(p); }
