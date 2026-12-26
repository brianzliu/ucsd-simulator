import fs from 'node:fs';
const D=process.argv[2];const o=JSON.parse(fs.readFileSync('data/raw/osm_ucsd.json')).buildings,all=JSON.parse(fs.readFileSync(D+'/list.json.all'));
const have=new Set(all.map(b=>b.id.match(/_(\d+)$/)?.[1]));
const inside=(p,r)=>{let o=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])o=!o}return o};
const r1=v=>Math.round(v*10)/10,out=[],why={};
for(const b of o){const id=b.osmId.split('/')[1];if(have.has(id))continue;
 let ring=b.polygon.map(p=>[r1((p.lon+117.23765)*93480),r1((32.88116-p.lat)*110900)]);
 if(ring.length>3&&Math.hypot(ring[0][0]-ring.at(-1)[0],ring[0][1]-ring.at(-1)[1])<.2)ring.pop();
 const x=ring.reduce((s,p)=>s+p[0],0)/ring.length,z=ring.reduce((s,p)=>s+p[1],0)/ring.length;
 if(!((z>850&&x>-1400)||(x>800)||(z<-930))||x>1330||z<-1240||z>1990)continue;
 const hit=all.find(a=>a.ring.length&&Math.hypot(a.x-x,a.z-z)<150&&(inside([x,z],a.ring)||ring.some(p=>inside(p,a.ring))||inside([a.x,a.z],ring)));
 if(hit){why[hit.id]=(why[hit.id]||0)+1;continue}
 let a=0;ring.forEach(([X,Z],i)=>{const [X2,Z2]=ring[(i+1)%ring.length];a+=X*Z2-X2*Z});a=Math.abs(a/2);if(a<30)continue;
 out.push({id,name:b.name,type:b.buildingType,x:r1(x),z:r1(z),area:Math.round(a),ring,levels:b.levels});}
fs.writeFileSync(D+'/extra.json',JSON.stringify(out));console.log(out.length,Object.keys(why).length,out.filter(b=>b.name).map(b=>b.name+'@'+b.x+','+b.z).join('; '));
const t={};out.forEach(b=>t[b.type]=(t[b.type]||0)+1);console.log(t);
