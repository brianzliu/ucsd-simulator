// Writes the mapped paths (before the site replaces them), buildings and artworks of the area for build_site.py.
// Usage, from the checkout: node map-agents/areas/muir/trace/sun_god/dump_game.mjs <game.json>
import fs from 'node:fs';import path from 'node:path';import { pathToFileURL } from 'node:url';import * as esbuild from 'esbuild';
const root=process.cwd(),outfile=path.join(root,`.tmp_d_${process.pid}.mjs`);
await esbuild.build({stdin:{contents:`export { WALK_SOURCE, BUILDINGS, STUART_ARTWORKS } from './src/world/campusData'; export { alignWalks, cutAtBridge } from './src/world/walkAlignment'; export { geoToWorld } from './src/world/projection';`,resolveDir:root,loader:'ts'},bundle:true,format:'esm',platform:'node',external:['three'],outfile,logLevel:'error'});
let w;try{w=await import(pathToFileURL(outfile).href)}finally{fs.unlinkSync(outfile)}
const r=v=>Math.round(v*100)/100,f=ps=>ps.map(p=>{const q=w.geoToWorld(p,0);return[r(q.x),r(q.z)]});
const B=[-300,130,20,470],hit=ps=>ps.some(([x,z])=>x>B[0]&&x<B[2]&&z>B[1]&&z<B[3]);
const paths=w.cutAtBridge(w.alignWalks(w.WALK_SOURCE)).map(p=>({...p,points:f(p.points)})).filter(p=>hit(p.points));
const blds=w.BUILDINGS.map(b=>{const c=w.geoToWorld(b.coord,0);return{id:b.id,name:b.name,c:[r(c.x),r(c.z)],h:b.height,rot:b.rotationDeg,w:b.width,d:b.depth,ring:b.footprint?.length>2?f(b.footprint):null,doors:(b.doorPortals??[]).map(d=>[d.id,...d.localOffset,d.facingYawRad])}}).filter(b=>hit([b.c,...(b.ring??[])]));
fs.writeFileSync(process.argv[2],JSON.stringify({paths,blds,art:w.STUART_ARTWORKS.map(a=>({id:a.id,c:f([a.coord])[0]}))}));
for(const p of paths)console.log(p.id,p.surface,p.widthMeters,p.points.length,JSON.stringify(p.points[0]),JSON.stringify(p.points.at(-1)),Object.keys(p).filter(k=>!['id','name','surface','widthMeters','points','district'].includes(k)).join());
for(const b of blds)console.log('B',b.id,b.name,b.c,b.h,b.doors.length);
