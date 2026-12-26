// Pushes traced Marshall ground features (plazas, beds, walks, stair edges) out of the surveyed
// building volumes so no stair, bed or walk is buried under a facade. Idempotent.
import fs from 'node:fs';
const file = 'src/world/northCampusGroundSurvey.json';
const survey = JSON.parse(fs.readFileSync(file, 'utf8'));
const geom = JSON.parse(fs.readFileSync('src/world/buildingMeshes/marshallGeometry.json', 'utf8'));
const w = ([lon, lat]) => [(lon + 117.23765) * 93480, (32.88116 - lat) * 110900];
const rings = Object.values(geom).flatMap((s) => s.volumes.map((v) => v.ring.map(w)));
const inside = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, az] = r[i], [bx, bz] = r[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; };
const nearest = (x, z, r) => { let best = { d: 1e9, px: x, pz: z }; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, az] = r[j], [bx, bz] = r[i]; const dx = bx - ax, dz = bz - az; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); const px = ax + dx * t, pz = az + dz * t; const d = Math.hypot(x - px, z - pz); if (d < best.d) best = { d, px, pz }; } return best; };
const push = (x, z, clear) => { for (const r of rings) { if (!inside(x, z, r)) continue; const n = nearest(x, z, r); const len = Math.hypot(n.px - x, n.pz - z) || 1; const k = (n.d + clear) / len; return [x + (n.px - x) * k, z + (n.pz - z) * k]; } return [x, z]; };
const near = (x, z, clear) => rings.some((r) => nearest(x, z, r).d < clear && !inside(x, z, r));
let moved = 0;
for (const f of survey) {
  if (!/gavel|malk|umoja|coalition|alianza|central_courtyard|east_walk|east_garden/.test(f.id) || f.id.startsWith('west_ridge')) continue;
  if (f.kind === 'steps') {
    // Move the whole flight rigidly by the largest displacement any vertex needs.
    let best = [0, 0];
    for (const [x, z] of f.points) { const [nx, nz] = push(x, z, 4.2); if (Math.hypot(nx - x, nz - z) > Math.hypot(...best)) best = [nx - x, nz - z]; }
    if (Math.hypot(...best) > 0.01) { f.points = f.points.map(([x, z]) => [+(x + best[0]).toFixed(2), +(z + best[1]).toFixed(2)]); moved++; }
    continue;
  }
  const clear = f.kind === 'walk' ? 1.6 : 0.6;
  f.points = f.points.map(([x, z]) => { const [nx, nz] = push(x, z, clear); if (nx !== x) moved++; return [+nx.toFixed(2), +nz.toFixed(2)]; });
  void near;
}
fs.writeFileSync(file, JSON.stringify(survey));
console.log('moved features/vertices', moved);
