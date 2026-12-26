// Marshall surroundings clearance report: mapped paths / ground features vs surveyed building volumes.
import fs from 'node:fs';
import { build } from 'esbuild';
const { outputFiles: [bundle] } = await build({ stdin: { resolveDir: process.cwd(), contents: `
  export { BUILDINGS, PATHS } from './src/world/campusData';
  export { geoToWorld } from './src/world/projection';
  export { marshallSurveyVolumes } from './src/world/buildingMeshes/marshallSurvey';
` }, bundle: true, write: false, format: 'esm' });
const api = await import('data:text/javascript;base64,' + Buffer.from(bundle.text).toString('base64'));
const ids = ['osm_alianza_1274990079', 'osm_umoja_1274990081', 'osm_coalition_1274990080', 'osm_brian_c_malk_hall_1274990078'];
const rings = [];
for (const id of ids) {
  const site = api.BUILDINGS.find((b) => b.id === id); const o = api.geoToWorld(site.coord);
  for (const v of api.marshallSurveyVolumes(site)) rings.push({ id: v.id, ring: v.ring.map(([x, z]) => [x + o.x, z + o.z]) });
}
const inside = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, az] = r[i], [bx, bz] = r[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; };
const edgeDist = (x, z, r) => { let best = 1e9; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, az] = r[j], [bx, bz] = r[i]; const dx = bx - ax, dz = bz - az; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return best; };
const hits = [];
for (const p of api.PATHS) {
  if (p.isElevatedTrack) continue;
  const pts = p.points.map((q) => api.geoToWorld(q));
  let bad = 0, near = 0, first = null;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z)));
    for (let k = 0; k <= n; k++) {
      const x = a.x + (b.x - a.x) * k / n, z = a.z + (b.z - a.z) * k / n;
      for (const { id, ring } of rings) {
        if (inside(x, z, ring) && edgeDist(x, z, ring) > 0.45) { bad++; first ??= { x: +x.toFixed(1), z: +z.toFixed(1), id }; }
        else if (edgeDist(x, z, ring) < p.widthMeters / 2) near++;
      }
    }
  }
  if (bad || near > 3) hits.push({ path: p.id, surface: p.surface, stairs: !!p.stairs, width: p.widthMeters, samplesInside: bad, samplesTouching: near, first });
}
console.log(JSON.stringify(hits, null, 1));
