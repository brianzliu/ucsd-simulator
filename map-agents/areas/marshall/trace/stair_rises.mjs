import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { build } from 'esbuild';
const { outputFiles: [bundle] } = await build({ stdin: { resolveDir: process.cwd(), contents: `
  export { setHighResDem1m, decodeDem1mBuffer, sampleElevation } from './src/world/terrain';
` }, bundle: true, format: 'esm', write: false, platform: 'node' });
const p = new URL('./.sr.mjs', import.meta.url).pathname;
fs.writeFileSync(p, bundle.text);
try {
  const m = await import(p);
  const raw = gunzipSync(fs.readFileSync('public/data/ucsd_dem_1m.bin.gz'));
  m.setHighResDem1m(m.decodeDem1mBuffer(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)));
  const s = JSON.parse(fs.readFileSync('src/world/northCampusGroundSurvey.json','utf8'));
  for (const f of s.filter(f => f.kind==='steps')) {
    const out=[];
    for (let i=1;i<f.points.length;i++){
      const [ax,az]=f.points[i-1],[bx,bz]=f.points[i]; const w=Math.hypot(bx-ax,bz-az);
      const px=(ax+bx)/2,pz=(az+bz)/2; const nx=-(bz-az)/w,nz=(bx-ax)/w;
      const a=m.sampleElevation(px-nx*1.05,pz-nz*1.05), b=m.sampleElevation(px+nx*1.05,pz+nz*1.05);
      out.push(`w${w.toFixed(1)} across${Math.abs(b-a).toFixed(2)} along${(m.sampleElevation(bx,bz)-m.sampleElevation(ax,az)).toFixed(2)}`);
    }
    console.log(f.id, f.points[0].map(v=>v.toFixed(0)).join(','), out.join(' | '));
  }
} finally { fs.unlinkSync(p); }
