// Dumps Marshall-area paths, building rings and tree positions (world metres) for the trace plot.
import fs from 'node:fs';
import { build } from 'esbuild';
const { outputFiles: [bundle] } = await build({ stdin: { resolveDir: process.cwd(), contents: `
  export { BUILDINGS, PATHS } from './src/world/campusData';
  export { geoToWorld } from './src/world/projection';
  export { marshallSurveyVolumes } from './src/world/buildingMeshes/marshallSurvey';
  export { corridorBuildingRings } from './src/world/northCampusClearance';
` }, bundle: true, write: false, format: 'esm' });
const api = await import('data:text/javascript;base64,' + Buffer.from(bundle.text).toString('base64'));
const box = { x0: -340, x1: -110, z0: -270, z1: -40 };
const inBox = (p) => p.x > box.x0 && p.x < box.x1 && p.z > box.z0 && p.z < box.z1;
const paths = api.PATHS.filter((p) => !p.isElevatedTrack).map((p) => ({ id: p.id, surface: p.surface, width: p.widthMeters, stairs: !!p.stairs, crossing: !!p.crossing,
  pts: p.points.map((q) => { const w = api.geoToWorld(q); return [+w.x.toFixed(2), +w.z.toFixed(2)]; }) })).filter((p) => p.pts.some(([x, z]) => inBox({ x, z })));
const rings = api.corridorBuildingRings(api.BUILDINGS).filter((r) => r.some(([x, z]) => inBox({ x, z }))).map((r) => r.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]));
const portals = api.BUILDINGS.flatMap((b) => { const o = api.geoToWorld(b.coord); return b.doorPortals.map((d) => ({ id: d.id, label: d.label, x: +(o.x + d.localOffset[0]).toFixed(2), z: +(o.z + d.localOffset[2]).toFixed(2), yaw: +d.facingYawRad.toFixed(3) })); }).filter((p) => inBox(p));
fs.writeFileSync(process.argv[2], JSON.stringify({ paths, rings, portals }));
console.log(paths.length, rings.length, portals.length);
