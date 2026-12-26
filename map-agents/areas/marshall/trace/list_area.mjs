import { build } from 'esbuild';
const { outputFiles: [bundle] } = await build({ stdin: { resolveDir: process.cwd(), contents: `
  export { BUILDINGS } from './src/world/campusData';
  export { geoToWorld } from './src/world/projection';
` }, bundle: true, write: false, format: 'esm' });
const api = await import('data:text/javascript;base64,' + Buffer.from(bundle.text).toString('base64'));
for (const b of api.BUILDINGS) { const c = api.geoToWorld(b.coord); if (b.district==="marshall" || Math.hypot(c.x+294,c.z+26)<260) console.log(b.id.padEnd(48), b.name.padEnd(40), b.district, 'h='+b.height.toFixed(1), 'x='+Math.round(c.x), 'z='+Math.round(c.z), b.footprint?b.footprint.length+'pts':'box', b.landmarkKind||'', b.surveyMesh?'survey':'' ); }
