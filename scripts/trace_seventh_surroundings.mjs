#!/usr/bin/env node
// Traces the pedestrian surroundings of the 15 Seventh College buildings into
// src/world/seventhSurvey.json ("surroundings"), from the building rings, the
// mapped path network, the 1 m DEM, the tree inventory and the official 2026
// Seventh College map. The runtime (src/world/seventhLandscape.ts) only
// renders this trace. Re-run after changing building rings or the path network.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const bundle = await build({ stdin: { resolveDir: root, contents: `
  export { PATHS } from './src/world/campusData';
  export { geoToWorld } from './src/world/projection';
  export { setHighResDem1m, decodeDem1mBuffer, sampleElevation } from './src/world/terrain';
  export { SEVENTH_SURVEY, seventhDoor } from './src/world/seventhSurvey';
` }, bundle: true, format: 'esm', write: false, define: { 'import.meta.env.BASE_URL': '"/"' } });
const api = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const dem = gunzipSync(fs.readFileSync(path.join(root, 'public/data/ucsd_dem_1m.bin.gz')));
api.setHighResDem1m(api.decodeDem1mBuffer(dem.buffer.slice(dem.byteOffset, dem.byteOffset + dem.byteLength)));
const trace = JSON.parse(fs.readFileSync(path.join(root, 'src/world/seventhSurvey.json'), 'utf8'));
const trees = JSON.parse(fs.readFileSync(path.join(root, 'public/data/ucsd_trees.json'), 'utf8'));
const speciesIndex = new Map(trees.species.map((s, i) => [s.common, i]));

const BOX = [-585, -280, -925, -625];
const inBox = (x, z) => x >= BOX[0] && x <= BOX[1] && z >= BOX[2] && z <= BOX[3];
const round = (n) => Math.round(n * 100) / 100;
function rng(seed) { let t = seed >>> 0; return () => { t += 0x6d2b79f5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }
const rand = rng(7021);
const DEBUG = process.env.DEBUG_TRACE === '1';

const inRing = (x, z, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [ax, az] = ring[i], [bx, bz] = ring[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; };
function segDist(x, z, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1]; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); }
function ringDist(x, z, ring) { let d = Infinity; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) d = Math.min(d, segDist(x, z, ring[j], ring[i])); return d; }
const lineDist = (x, z, pts) => { let d = Infinity; for (let i = 1; i < pts.length; i++) d = Math.min(d, segDist(x, z, pts[i - 1], pts[i])); return d; };
function nearestOnLine(x, z, pts) { let best = { d: Infinity, p: pts[0] }; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; const dx = b[0] - a[0], dz = b[1] - a[1]; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); const p = [a[0] + dx * t, a[1] + dz * t]; const d = Math.hypot(x - p[0], z - p[1]); if (d < best.d) best = { d, p }; } return best; }
const elev = (x, z) => api.sampleElevation(x, z);

const buildings = api.SEVENTH_SURVEY.map((b) => ({ ...b, door: api.seventhDoor(b.id) }));
const rings = buildings.map((b) => b.ring);
const world = (p) => { const w = api.geoToWorld(p, 0); return [w.x, w.z]; };
const allPaths = api.PATHS.filter((p) => !p.id.startsWith('seventh_site_') && p.points.some((g) => { const [x, z] = world(g); return inBox(x, z); }))
  .map((p) => ({ id: p.id, surface: p.surface, w: p.widthMeters, stairs: !!p.stairs, crossing: !!p.crossing, pts: p.points.map(world) }));
const roads = allPaths.filter((p) => p.surface === 'asphalt');
const walks = allPaths.filter((p) => p.surface !== 'asphalt' && !p.crossing && !p.stairs && !p.isElevatedTrack);
const existingTrees = trees.trees.filter((t) => inBox(t[0], t[1]));

const nearBuilding = (x, z, m) => rings.some((r) => inRing(x, z, r) || ringDist(x, z, r) < m);
const nearWalk = (x, z, m) => walks.some((p) => lineDist(x, z, p.pts) < p.w / 2 + m);
const nearRoad = (x, z, m) => roads.some((p) => lineDist(x, z, p.pts) < p.w / 2 + m);
const nearTree = (x, z, m, placed) => existingTrees.some((t) => Math.hypot(t[0] - x, t[1] - z) < m) || placed.some((t) => Math.hypot(t.x - x, t.z - z) < m);

// --- Explicit traced elements (NAIP 0.6 m, official 2026 map, architect photographs) --------------
const SVA = 'SVA Architects photographs of the west courts, on NAIP';
const lawnsExtra = [
  { id: 'kelp_lawn', points: [[-506, -732.4], [-494.9, -732.4], [-502.6, -755.6], [-504.1, -749.5], [-506, -740.3]], source: SVA },
  { id: 'west_lawn_1', points: [[-487, -732.4], [-479.3, -732.4], [-465.2, -792], [-472, -792], [-474.3, -783.5], [-478.6, -764.5], [-481.5, -757]], source: SVA },
  { id: 'west_lawn_2', points: [[-488.2, -705.8], [-494.6, -707.4], [-495.4, -711], [-500.2, -712.6], [-499.4, -727.4], [-493.6, -727.4]], source: 'official 2026 Seventh map (West Lawn 2), on NAIP' },
  { id: 'west_lawn_2_wedge', points: [[-486.6, -708.5], [-491, -727.4], [-480.6, -727.4]], source: 'NAIP: the wedge between the court walk and the diagonal' },
  { id: 'north_court_lawn', points: [[-470.3, -829], [-453.7, -820.6], [-458, -811.6], [-466, -810.6], [-479.3, -811.6]], source: SVA },
  { id: 'north_court_lawn_upper', points: [[-468.3, -831.6], [-451.6, -823], [-442.6, -843.6], [-451.9, -843.6], [-459.9, -840], [-464, -841.5]], source: SVA },
  { id: 'east_lawn', points: [[-396, -815.4], [-386, -815.6], [-389.9, -807.4], [-396, -799.7], [-403.2, -799.6], [-400.9, -803.2]], source: 'official 2026 Seventh map (East Lawn), on NAIP' },
];
// `tone` picks the paving: the two cross walks and the court pads are tinted concrete, the terraces paler.
const plazasExtra = [
  { id: 'cafe_terrace', tone: 'brown', points: [[-455.2, -702], [-466.4, -659.6], [-463, -658.3], [-454.2, -653.9], [-453.2, -658], [-452.5, -666.5], [-451.6, -676], [-450.7, -683.2], [-449.4, -691], [-447.9, -701.2]], source: 'SVA Architects photograph of the Amanecer corner' },
  { id: 'east_terrace', tone: 'pale', points: [[-417.2, -762.8], [-403.3, -762], [-401.7, -771.6], [-400.4, -772.4], [-400.4, -780], [-406.3, -781], [-406.3, -790.2], [-410.9, -790.2], [-415.3, -781.6], [-416.5, -777.4], [-417.1, -768.2]], source: 'official 2026 Seventh map (East Terrace), on NAIP' },
  { id: 'court_cross_walk', tone: 'clay', points: [[-470.6, -728.1], [-525, -726.6], [-525, -730.2], [-499, -731.6], [-470.6, -731.7]], source: 'NAIP: tinted cross walk' },
  { id: 'court_cross_walk_street', tone: 'clay', points: [[-461.6, -728.2], [-461.6, -731.8], [-441.6, -732], [-441.9, -728.5]], source: 'NAIP: tinted cross walk' },
  { id: 'strand_cross_walk', tone: 'clay', points: [[-392.8, -729], [-423.6, -728.6], [-423.8, -732.2], [-392.8, -732.6]], source: 'NAIP: tinted cross walk' },
  { id: 'north_cross_walk', tone: 'clay', points: [[-453.2, -794.9], [-512.6, -797.6], [-512.6, -801.1], [-453.2, -798.5]], source: 'NAIP: tinted cross walk' },
  { id: 'north_cross_walk_street', tone: 'clay', points: [[-444, -795], [-444, -798.4], [-429.8, -798.2], [-429.4, -794.8]], source: 'NAIP: tinted cross walk' },
  { id: 'east_cross_walk', tone: 'clay', points: [[-349.4, -795.1], [-404.6, -794.4], [-406.8, -797.8], [-349.4, -798.6]], source: 'NAIP: tinted cross walk' },
  { id: 'barbecue_pad', tone: 'clay', points: [[-463, -848.3], [-456, -851.8], [-452.6, -845], [-459.6, -841.4]], source: 'official 2026 Seventh map (BBQ Area) and SVA photograph of a tinted pad with picnic table, on NAIP' },
  { id: 'market_passage', tone: 'pale', points: [[-400.6, -728.8], [-408.8, -728.7], [-408.8, -715.4], [-400.6, -715.4]], source: 'signage designer photographs of the passage' },
  { id: 'picnic_deck', tone: 'pale', points: [[-489.6, -733.6], [-489.2, -737.2], [-492.6, -737.6], [-492.4, -733.6]], source: SVA },
];
const gardenBeds = [
  { id: 'seventh_garden', kind: 'mulch', points: [[-477.6, -809], [-468.4, -807.6], [-467.8, -801.6], [-478.6, -802.2]], source: 'official 2026 Seventh map (Seventh Garden) at the south end of the north court' },
  { id: 'court_gravel', kind: 'gravel', points: [[-492.9, -738.2], [-488.4, -738], [-488.2, -732.6], [-487.6, -732.6], [-482.4, -757], [-485.4, -758.6], [-491, -751.4], [-498.7, -754.6], [-495.2, -743]], source: SVA },
  { id: 'coral_gravel_lower', kind: 'gravel', points: [[-481.4, -810.8], [-477.4, -819.1], [-472.6, -828.8], [-470.5, -829], [-479.5, -811.4]], source: SVA },
  { id: 'coral_gravel_upper', kind: 'gravel', points: [[-470, -833.5], [-468.5, -831.8], [-464.1, -841.5], [-463.2, -848.3], [-462.6, -849.2]], source: SVA },
];
/** Also in src/world/districts/seventh/grounds.ts. */
const GARDEN_BOXES = [[-475.6, -806.4], [-471.2, -805.8], [-475.6, -803.6], [-471.2, -803.2]];
const validateArea = (poly, label) => {
  let bad = 0, total = 0;
  const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += 1) for (let z = Math.min(...zs); z <= Math.max(...zs); z += 1) {
    if (!inRing(x, z, poly)) continue; total++;
    if (nearBuilding(x, z, 0.4) || nearRoad(x, z, 0.3)) bad++;
  }
  if (bad) console.warn(label, 'overlaps buildings/roads in', bad, 'of', total, 'samples');
  return bad === 0;
};
const lawns = lawnsExtra.filter((l) => validateArea(l.points, l.id));
// The terraces run up to the walls behind them.
const plazas = plazasExtra.filter((l) => /_(terrace|passage)$/.test(l.id) || validateArea(l.points, l.id));
const garden = gardenBeds.filter((l) => validateArea(l.points, l.id));
const inAreas = (x, z, list, margin = 0) => list.some((p) => inRing(x, z, p.points) || (margin > 0 && ringDist(x, z, p.points) < margin));

// --- Doors, aprons and connectors ---------------------------------------------------------
const aprons = [];
// Walks seen in the aerial and photographs that the mapped network lacks.
const connectors = [
  { id: 'seventh_site_coral_walk', points: [[-487.4, -800.6], [-478.4, -819.6], [-471.8, -833], [-456.4, -864.2]], width: 2.2 },
  { id: 'seventh_site_north_court_walk', points: [[-473, -831.6], [-452.6, -821.2], [-450.6, -822.4]], width: 1.8 },
  { id: 'seventh_site_north_court_end', points: [[-457.6, -861.8], [-434.4, -854.2]], width: 1.8 },
  { id: 'seventh_site_kelp_walk', points: [[-507.3, -730], [-507.3, -740], [-505, -749.5], [-502.6, -757.6], [-500.8, -758.2]], width: 1.8 },
  { id: 'seventh_site_east_lawn_walk', points: [[-384.4, -815.6], [-388.4, -807.2], [-396.4, -797.2]], width: 2 },
  { id: 'seventh_site_quino_garden', points: [[-400.8, -776], [-394, -774.4], [-388, -774.6]], width: 1.8 },
  { id: 'seventh_site_thornmint_court', points: [[-402.3, -765.6], [-401.9, -761.4], [-398, -757.6], [-389, -755], [-374, -754]], width: 1.4 },
];
const stairs = [];
const doorInfo = [];
for (const b of buildings) {
  const { door, normal } = b.door;
  const n = normal; const t = [-n[1], n[0]];
  doorInfo.push({ id: b.id, name: b.name, door: door.map(round), normal: n.map(round) });
  const apronDepth = b.kind === 'bistro' || b.kind === 'market' ? 4.2 : 3.4;
  const apronWidth = b.kind === 'bistro' || b.kind === 'market' ? 6.4 : 4.6;
  const cx = door[0] + n[0] * (0.35 + apronDepth / 2), cz = door[1] + n[1] * (0.35 + apronDepth / 2);
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sd]) => [cx + t[0] * sx * apronWidth / 2 + n[0] * sd * apronDepth / 2, cz + t[1] * sx * apronWidth / 2 + n[1] * sd * apronDepth / 2]);
  // Skip any apron corner that lands in another building.
  if (corners.some(([x, z]) => rings.some((r, i) => buildings[i].id !== b.id && inRing(x, z, r)))) continue;
  const paved = inAreas(cx, cz, plazas);
  if (!paved) aprons.push({ id: `${b.id}_apron`, buildingId: b.id, ring: corners.map(([x, z]) => [round(x), round(z)]), source: 'surveyed door position; photo-fitted apron (seventh-east-the-strand.jpg, names-*.jpg)' });
  // Connector to the nearest existing walk beyond the apron.
  const start = [door[0] + n[0] * (0.35 + apronDepth), door[1] + n[1] * (0.35 + apronDepth)];
  const near = walks.map((p) => nearestOnLine(start[0], start[1], p.pts)).sort((a, c) => a.d - c.d);
  if (paved || b.name === 'Kelp' || !near.length || near[0].d < 1.4) continue;
  let placed = false;
  const routeOk = (pts) => {
    for (let k = 1; k < pts.length; k++) {
      const steps = Math.ceil(Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
      for (let s = 0; s <= steps; s++) {
        const x = pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * s / steps, z = pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * s / steps;
        if (rings.some((r, i) => (inRing(x, z, r) || ringDist(x, z, r) < 2.0) && !(buildings[i].id === b.id && k === 1 && s < 2))) { if (b.id === 'seventh_tower' && DEBUG) console.log('ring fail', x.toFixed(1), z.toFixed(1)); return false; }
        if (nearRoad(x, z, 0.6) || nearTree(x, z, 1.6, [])) { if (b.id === 'seventh_tower' && DEBUG) console.log('fail', x.toFixed(1), z.toFixed(1), nearRoad(x, z, 0.6), nearTree(x, z, 1.6, [])); return false; }
      }
    }
    return true;
  };
  const vertexCands = walks.flatMap((p) => p.pts.map((q) => ({ d: Math.hypot(q[0] - start[0], q[1] - start[1]), p: q }))).sort((a, c) => a.d - c.d);
  const candidates = [...near.slice(0, 10), ...vertexCands.slice(0, 24)]
    .map((c) => ({ ...c, cost: c.d + 9 * Math.abs(elev(c.p[0], c.p[1]) - elev(start[0], start[1])) }))
    .sort((a, c) => a.cost - c.cost);
  const manual = { seventh_tower: [[-384.3, -814.5]] }[b.id];
  if (manual) candidates.unshift({ d: Math.hypot(manual[0][0] - start[0], manual[0][1] - start[1]), p: manual[0], via: [[-366, -817.2], [-379, -812.2]], cost: 0 });
  for (const cand of candidates) {
    if ((cand.d > 34 && cand.cost !== 0) || Math.abs(elev(cand.p[0], cand.p[1]) - elev(start[0], start[1])) > 1.6) continue;
    const routes = cand.via ? [[start, ...cand.via, cand.p]] : [[start, cand.p]];
    const mid = [(start[0] + cand.p[0]) / 2, (start[1] + cand.p[1]) / 2];
    const dir = [cand.p[0] - start[0], cand.p[1] - start[1]]; const dl = Math.hypot(...dir) || 1; const perp = [-dir[1] / dl, dir[0] / dl];
    for (const off of [3, -3, 6, -6, 9, -9, 13, -13]) routes.push([start, [mid[0] + perp[0] * off, mid[1] + perp[1] * off], cand.p]);
    const route = routes.find(routeOk);
    if (DEBUG && b.id === 'seventh_tower' && cand.cost === 0) console.log('manual', start, cand.p, !!route, routes.map(routeOk));
    if (!route) continue;
    const len = route.slice(1).reduce((sum, q, k) => sum + Math.hypot(q[0] - route[k][0], q[1] - route[k][1]), 0);
    const rise = elev(cand.p[0], cand.p[1]) - elev(start[0], start[1]);
    const id = `seventh_site_connector_${b.id.replace(/^osm_/, '')}`;
    if (Math.abs(rise) > 0.6 && route.length === 2 && len >= 3) {
      const low = rise > 0 ? start : cand.p, high = rise > 0 ? cand.p : start;
      stairs.push({ id: `${id}_stairs`, from: low.map(round), to: high.map(round), width: 2.2, source: 'DEM rise on door connector' });
    } else connectors.push({ id, points: route.map((q) => q.map(round)), rise: round(rise), width: 2.0 });
    placed = true;
    break;
  }
  if (!placed) console.warn('no clear connector for', b.name, 'nearest', near[0].d.toFixed(1));
}

// --- Foundation planting beds along facades ------------------------------------------------
const areaSign = (ring) => ring.reduce((s, [x, z], i) => { const [nx, nz] = ring[(i + 1) % ring.length]; return s + x * nz - nx * z; }, 0);
const beds = [];
const plants = [];
const plantKinds = ['shrub', 'grass', 'grass', 'shrub', 'succulent'];
const doorsXZ = buildings.map((b) => b.door.door);
for (const [bi, b] of buildings.entries()) {
  const ring = b.ring; const sign = Math.sign(areaSign(ring));
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], c = ring[(i + 1) % ring.length];
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (len < 5) continue;
    const dx = (c[0] - a[0]) / len, dz = (c[1] - a[1]) / len;
    const out = [sign * dz, -sign * dx];
    let runStart = null, last = null;
    const flush = () => { if (runStart && last && Math.hypot(last[0] - runStart[0], last[1] - runStart[1]) > 2.5) beds.push({ a: runStart.map(round), b: last.map(round), width: 1.7, buildingId: b.id }); runStart = null; last = null; };
    for (let u = 1.0; u < len - 0.8; u += 1.35) {
      const off = 1.45 + 0.35 * Math.sin(u * 0.9 + i);
      const x = a[0] + dx * u + out[0] * off, z = a[1] + dz * u + out[1] * off;
      const clear = !rings.some((r, k) => k !== bi && (inRing(x, z, r) || ringDist(x, z, r) < 1.2))
        && !inRing(x, z, ring) && !nearWalk(x, z, 0.55) && !nearRoad(x, z, 1.0)
        && !doorsXZ.some(([px, pz]) => Math.hypot(px - x, pz - z) < 4.4)
        && !aprons.some((ap) => inRing(x, z, ap.ring) || ringDist(x, z, ap.ring) < 0.5)
        && !stairs.some((s) => lineDist(x, z, [s.from, s.to]) < 2.2)
        && !connectors.some((cn) => lineDist(x, z, cn.points) < 1.9)
        && !inAreas(x, z, plazas, 0.9) && !inAreas(x, z, lawns, 0.5) && !inAreas(x, z, garden, 0.5);
      if (!clear) { flush(); continue; }
      if (!runStart) runStart = [x, z];
      last = [x, z];
      const kind = plantKinds[Math.floor(rand() * plantKinds.length)];
      plants.push([round(x + (rand() - 0.5) * 0.35), round(z + (rand() - 0.5) * 0.35), kind, round(0.55 + rand() * 0.5)]);
    }
    flush();
  }
}

// The raised boxes of Seventh Garden.
for (const [x, z] of GARDEN_BOXES) for (const du of [-0.75, 0, 0.75]) plants.push([round(x + du), z, du ? 'shrub' : 'grass', 0.8]);

// Lavender, grasses and low shrubs in the gravel of the courts (SVA photographs).
for (const bed of garden.filter((g) => g.kind === 'gravel')) {
  const xs = bed.points.map((p) => p[0]), zs = bed.points.map((p) => p[1]);
  for (let x = Math.min(...xs); x < Math.max(...xs); x += 1.5) for (let z = Math.min(...zs); z < Math.max(...zs); z += 1.5) {
    const px = x + (rand() - 0.5) * 1.1, pz = z + (rand() - 0.5) * 1.1, kind = plantKinds[Math.floor(rand() * plantKinds.length)], open = rand() < 0.22;
    if (open || !inRing(px, pz, bed.points) || ringDist(px, pz, bed.points) < 0.4 || nearWalk(px, pz, 0.4) || inAreas(px, pz, plazas, 0.5)) continue;
    plants.push([round(px), round(pz), kind, round(0.6 + rand() * 0.45)]);
  }
}

// --- Trees (real inventory species) --------------------------------------------------------
const west = (x) => x < -440;
const speciesFor = (x, z) => {
  const r = rand();
  if (west(x)) return r < 0.34 ? 'Sydney Golden Wattle' : r < 0.58 ? 'Jacaranda' : r < 0.8 ? 'Brisbane Box' : 'Chinese Elm';
  return r < 0.3 ? 'California Sycamore' : r < 0.58 ? 'Chinese Elm' : r < 0.8 ? 'Sydney Golden Wattle' : 'Brisbane Box';
};
const lawnPolys = lawns.filter((l) => l.id !== 'kelp_lawn').map((l) => l.points);
const newTrees = [];
const tryTree = (x, z, minGap = 5.5) => {
  if (!inBox(x, z)) return false;
  if (nearBuilding(x, z, 3.4) || nearWalk(x, z, 1.9) || nearRoad(x, z, 2.8)) return false;
  if (aprons.some((ap) => inRing(x, z, ap.ring) || ringDist(x, z, ap.ring) < 2.4)) return false;
  if (stairs.some((s) => lineDist(x, z, [s.from, s.to]) < 3)) return false;
  if (connectors.some((c) => lineDist(x, z, c.points) < 2.8)) return false;
  if (inAreas(x, z, plazas, 1.8) || inAreas(x, z, garden.filter((g) => g.kind === 'mulch'), 1.4)) return false;
  if (nearTree(x, z, minGap, newTrees)) return false;
  const common = speciesFor(x, z);
  newTrees.push({ x: round(x), z: round(z), species: common, speciesIndex: speciesIndex.get(common) ?? 0, heightM: round({ 'Sydney Golden Wattle': 6.4, Jacaranda: 8.2, 'Brisbane Box': 9.5, 'Chinese Elm': 9, 'California Sycamore': 11 }[common] * (0.85 + rand() * 0.3)), source: 'planned from photo massing; real inventory species' });
  return true;
};
// Young sycamores in wells along the cafe terrace (SVA photograph).
for (const [x, z] of [[-457.6, -665.5], [-455.2, -674.9], [-452.7, -684.1], [-450.4, -693.5]]) {
  newTrees.push({ x, z, species: 'California Sycamore', speciesIndex: speciesIndex.get('California Sycamore') ?? 0, heightM: 7, source: 'SVA photograph of the Amanecer corner' });
}
// Courtyard and lawn shade trees, offset from each facade.
for (const [bi, b] of buildings.entries()) {
  const ring = b.ring; const sign = Math.sign(areaSign(ring));
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], c = ring[(i + 1) % ring.length];
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (len < 12) continue;
    const dx = (c[0] - a[0]) / len, dz = (c[1] - a[1]) / len;
    const out = [sign * dz, -sign * dx];
    for (let u = 4; u < len - 3; u += 9.5) tryTree(a[0] + dx * u + out[0] * 6.2, a[1] + dz * u + out[1] * 6.2);
  }
}
for (const poly of lawnPolys) {
  const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
  for (let x = Math.min(...xs) + 2; x < Math.max(...xs); x += 7) for (let z = Math.min(...zs) + 2; z < Math.max(...zs); z += 7) {
    if (inRing(x, z, poly) && ringDist(x, z, poly) > 2.6) tryTree(x + (rand() - 0.5) * 2, z + (rand() - 0.5) * 2, 7);
  }
}
// Hedge rows from the trace become real rows: pines, wattles and shade belts.
const rows = trace.land.filter((l) => l.kind === 'hedge').map((l) => ({ name: l.name, points: l.points, spacing: l.name.includes('pine') || l.name.includes('grove') ? 6.5 : 7.5,
  species: l.name.includes('pine') || l.name.includes('grove') ? 'Torrey Pine' : l.name.includes('parking') ? 'Brisbane Box' : 'Sydney Golden Wattle' }));
for (const row of rows) {
  for (let i = 1; i < row.points.length; i++) {
    const a = row.points[i - 1], c = row.points[i]; const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    for (let u = 1; u < len; u += row.spacing) {
      const x = a[0] + (c[0] - a[0]) * u / len + (rand() - 0.5) * 1.2, z = a[1] + (c[1] - a[1]) * u / len + (rand() - 0.5) * 1.2;
      if (nearBuilding(x, z, 3.2) || nearWalk(x, z, 1.7) || nearRoad(x, z, 2.4) || nearTree(x, z, 4.2, newTrees)) continue;
      newTrees.push({ x: round(x), z: round(z), species: row.species, speciesIndex: speciesIndex.get(row.species) ?? 0, heightM: round((row.species === 'Torrey Pine' ? 11 : 7.5) * (0.85 + rand() * 0.3)), source: `trace row: ${row.name}` });
    }
  }
}

// --- Street furniture ---------------------------------------------------------------------
const furniture = [];
const clearForProp = (x, z, d = 0.9) => !nearBuilding(x, z, d) && !nearRoad(x, z, 0.6) && !nearWalk(x, z, 0.3) && !inAreas(x, z, plazas.filter((p) => p.tone === 'clay'), 0.3) && !connectors.some((c) => lineDist(x, z, c.points) < 1.5) && !newTrees.some((t) => Math.hypot(t.x - x, t.z - z) < 1.3) && !existingTrees.some((t) => Math.hypot(t[0] - x, t[1] - z) < 1.3)
  && !stairs.some((s) => lineDist(x, z, [s.from, s.to]) < 1.8);
for (const b of buildings) {
  const { door, normal: n } = b.door; const t = [-n[1], n[0]];
  const at = (a, o) => [door[0] + n[0] * a + t[0] * o, door[1] + n[1] * a + t[1] * o];
  const place = (type, a, o, yaw, extra = {}) => { const p = at(a, o); if (clearForProp(p[0], p[1])) furniture.push({ type, x: round(p[0]), z: round(p[1]), yaw: round(yaw), buildingId: b.id, ...extra }); };
  const facing = Math.atan2(n[0], n[1]);
  // Inverted-U bike racks flank the entrance (seventh-east-the-strand.jpg, seventh-west-bldgcorridor.jpg).
  for (const side of [-1, 1]) place('bike_rack', 1.6, side * 5.2, facing);
  place('bench', 2.5, -8, facing);
  place('lamp', 1.9, 3.3, facing);
  place('trash_station', 1.3, 8, facing); // red Trash & Recycle icons on the official map.
  if (b.kind === 'east_gallery' || b.kind === 'market') place('bench', 2.5, 5.6, facing);
}
// Lamps along the new connectors.
for (const c of connectors) { const a0 = c.points[0], a1 = c.points[c.points.length - 1]; const mx = (a0[0] + a1[0]) / 2, mz = (a0[1] + a1[1]) / 2; if (clearForProp(mx + 1.6, mz)) furniture.push({ type: 'lamp', x: round(mx + 1.6), z: round(mz), yaw: 0, buildingId: null }); }
trace.surroundings = {
  generatedBy: 'scripts/trace_seventh_surroundings.mjs',
  sources: [
    'Building rings, doors: UCSD Building Extrusions + seventhSurvey.ts',
    '1 m DEM (public/data/ucsd_dem_1m.bin.gz) for stair rise and slopes',
    'Mapped path network (OSM footways + traced walks) in PATHS',
    'Tree inventory public/data/ucsd_trees.json (real species)',
    'Official 2026 Seventh College map https://seventh.ucsd.edu/_images/residential-life-images/map-of-seventh-2026.png',
    'Seventh College site photos https://seventh.ucsd.edu/residence-life/living-at-seventh/index.html',
  ],
  doors: doorInfo,
  aprons,
  connectors,
  stairs,
  lawns,
  plazas,
  gardenBeds: garden,
  beds,
  plants,
  trees: newTrees,
  furniture,
};
fs.writeFileSync(path.join(root, 'src/world/seventhSurvey.json'), JSON.stringify(trace, null, 2) + '\n');
console.log({ aprons: aprons.length, connectors: connectors.length, stairs: stairs.length, lawns: lawns.length, plazas: plazas.length, beds: beds.length, plants: plants.length, trees: newTrees.length, furniture: furniture.length });
