#!/usr/bin/env node
/**
 * Lists the buildings that still use the generic shell: no survey mesh, whole recipe, district facade or landmark
 * builder. `--template` lists those drawn by a shared rule instead (offices, shops, flats and blocks fitted to an
 * outline, with invented walls). Sorted by the distance to the nearest busy walk, trolley platform or college middle.
 *
 *   node scripts/plain_buildings.mjs [--template] [--json] [--within <metres>]
 */
import fs from 'node:fs';
import { createServer } from 'vite';

/** Paths most players take, matched by id. */
const BUSY = /^(library_walk|ridge_walk.*|warren_mall.*|snake_path|scripps_boardwalk|ridge_ride)$/;
const args = process.argv.slice(2), template = args.includes('--template');
const within = args.includes('--within') ? Number(args[args.indexOf('--within') + 1]) : Infinity;

const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
try {
  const load = (file) => server.ssrLoadModule(`/src/world/${file}.ts`);
  const { BUILDINGS, PATHS } = await load('campusData');
  const { geoToWorld } = await load('projection');
  const { districtFacade } = await load('districts/index');
  const { recipeForBuilding } = await load('buildingPipeline/runtime');
  const { matchesSurveyMeshSite, parseSurveyMeshIndex } = await load('buildingMeshes/contract');
  const index = new Map(parseSurveyMeshIndex(JSON.parse(fs.readFileSync(new URL('../public/building-meshes/index.json', import.meta.url), 'utf8'))).map((mesh) => [mesh.id, mesh]));
  const { PLANS } = await load('districts/eastSide/typical');
  const { CAMPUS_IDS } = await load('districts/westMesa/campus');
  const ruled = new Set([...Object.keys(PLANS), ...CAMPUS_IDS]);
  const plan = (points) => points.map((p) => { const { x, z } = geoToWorld(p, 0); return [x, z]; });

  const goals = PATHS.filter((p) => BUSY.test(p.id)).map((p) => ({ name: p.id, line: plan(p.points ?? p.coords) }));
  for (const b of BUILDINGS) if (b.landmarkKind === 'trolley_station') goals.push({ name: b.id, line: plan([b.coord]) });
  const toLine = ([x, z], line) => Math.min(...line.map(([ax, az], i) => {
    const [bx, bz] = line[i + 1] ?? [ax, az], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - ax - t * dx, z - az - t * dz);
  }));

  const rows = [];
  for (const b of BUILDINGS) {
    const recipe = recipeForBuilding(b);
    const authored = index.has(b.id) && matchesSurveyMeshSite(index.get(b.id), b) || recipe?.shell === 'recipe' || b.landmarkKind;
    if (authored || (template ? !ruled.has(b.id) : districtFacade(b.id))) continue;
    const at = geoToWorld(b.coord, 0);
    const ring = b.footprint?.length >= 3 ? plan(b.footprint)
      : [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [at.x + i * b.width / 2, at.z + j * b.depth / 2]);
    const area = Math.abs(ring.reduce((sum, [x, z], i) => { const [nx, nz] = ring[(i + 1) % ring.length]; return sum + x * nz - nx * z; }, 0) / 2);
    const [metres, goal] = goals.reduce((best, g) => {
      const d = Math.min(...ring.map((p) => toLine(p, g.line)));
      return d < best[0] ? [d, g.name] : best;
    }, [Infinity, '']);
    if (metres > within) continue;
    rows.push({ id: b.id, name: b.name, district: b.district, area: Math.round(area), height: b.height, metres: Math.round(metres), goal, x: Math.round(at.x), z: Math.round(at.z), recipe: Boolean(recipe), doors: b.doorPortals?.length ?? 0 });
  }
  rows.sort((a, b) => a.metres - b.metres);
  if (args.includes('--json')) console.log(JSON.stringify(rows, null, 1));
  else {
    for (const r of rows) console.log(`${String(r.metres).padStart(5)} m ${r.goal.padEnd(22)} ${String(r.area).padStart(6)} m2 ${String(r.height).padStart(5)} m  ${`${r.x},${r.z}`.padEnd(12)} ${r.id}  ${r.name}${r.recipe ? '  (part recipe)' : ''}`);
    console.log(`${rows.length} plain of ${BUILDINGS.length} buildings`);
  }
} finally {
  await server.close();
}
