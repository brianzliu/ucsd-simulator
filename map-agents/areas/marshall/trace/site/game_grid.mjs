// game_grid.mjs <out.bin> <x0> <z0> <x1> <z1> <step>: survey ground and final ground of the game as two float32 grids, and
// the buildings and paths around Marshall in <out.bin>.json. Run it from the repository root.
import fs from 'node:fs'; import path from 'node:path'; import {gunzipSync} from 'node:zlib'; import {build} from 'esbuild';
const [,,out,x0,z0,x1,z1,res]=process.argv; 
const r=await build({stdin:{resolveDir:process.cwd(),contents:`export * from './src/world/terrain'; export {prepareCampusGround} from './src/world/campusGround'; export {BUILDINGS,PATHS} from './src/world/campusData';export {geoToWorld} from './src/world/projection';`},bundle:true,format:'esm',platform:'node',write:false,external:['three','three/*']});
const f=path.resolve('.game-grid.'+process.pid+'.mjs');fs.writeFileSync(f,r.outputFiles[0].text);const m=await import('file://'+f);fs.rmSync(f);
const raw=gunzipSync(fs.readFileSync('public/data/ucsd_dem_1m.bin.gz'));m.setHighResDem1m(m.decodeDem1mBuffer(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)));
m.prepareCampusGround(m.BUILDINGS,m.PATHS);
const W=Math.round((x1-x0)/res),H=Math.round((z1-z0)/res),a=new Float32Array(W*H*2);
for(let j=0;j<H;j++)for(let i=0;i<W;i++){const x=+x0+(i+.5)*res,z=+z0+(j+.5)*res;a[j*W+i]=m.sampleSurveyElevation(x,z);a[W*H+j*W+i]=m.sampleElevation(x,z);}
fs.writeFileSync(out,Buffer.from(a.buffer));
const B=m.BUILDINGS.filter(b=>b.footprint).map(b=>({id:b.id,o:m.geoToWorld(b.coord,0),h:b.height,rings:[b.footprint,...(b.additionalFootprints??[])].map(r=>r.map(p=>{const q=m.geoToWorld(p,0);return[q.x,q.z]})),doors:b.doorPortals})).filter(b=>b.o.x>-620&&b.o.x<-60&&b.o.z>-340&&b.o.z<160);
const P=m.PATHS.map(p=>({...p,points:p.points.map(q=>{const w=m.geoToWorld(q,0);return[w.x,w.z]})})).filter(p=>p.points.some(([x,z])=>x>-620&&x<-60&&z>-340&&z<160));
fs.writeFileSync(out+'.json',JSON.stringify({B,P}));
