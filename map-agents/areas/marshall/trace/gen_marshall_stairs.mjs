// Generates src/world/marshallStairs.json: the OceanView and Cognitive Science flights, from OpenStreetMap ends and lidar heights.
// (The Ridge Walk North stairs are measured in site/site_data.py.)
// Design y values are sampled once from the survey ground and then frozen in marshallStairs.json
// (re-running keeps the frozen `y` so the output is idempotent).  Delete the JSON to resample.
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { build } from 'esbuild';
const { outputFiles: [bundle] } = await build({ stdin: { resolveDir: process.cwd(), contents: `
  export { setHighResDem1m, decodeDem1mBuffer, sampleElevation } from './src/world/terrain';
  export { OSM_PATHS } from './src/world/osmPaths';
  export { geoToWorld } from './src/world/projection';
` }, bundle: true, format: 'esm', write: false, platform: 'node' });
const p = new URL('./.gs.mjs', import.meta.url).pathname;
fs.writeFileSync(p, bundle.text);
const RISER = 0.165, TREAD = 0.30, LANDING = 1.6, MAX_RISERS = 9;
const OCEANVIEW = new Set(['1125905750', '1125905752', '1125907898', '1125907900', '1112668816', '1112668817'].map((n) => `osm_steps_${n}`));
const OSM_IDS = ['osm_steps_1125905750', 'osm_steps_1125905752', 'osm_steps_1125907898', 'osm_steps_1125907900',
  'osm_steps_1112668816', 'osm_steps_1112668817',
  // Marshall / Cognitive Science connections: OSM treads were 5-30 mm risers on 1.6-10 m runs.
  'osm_steps_1131300933', 'osm_steps_989744698', 'osm_steps_989744700', 'osm_steps_989744707'];
// These banks are too rough in the lidar for a flight to lie on, so the ground is graded under them.
const GRADED = [
  // Down to the residence halls from Thurgood Marshall Lane, and the west side by the field.
  'osm_steps_1125905716', 'osm_steps_1125905719', 'osm_steps_1125942492', 'osm_steps_1125907912', 'osm_steps_964532661',
  'osm_steps_1274956668', 'osm_steps_1274956672', 'osm_steps_1581730808'];
try {
  const m = await import(p);
  const raw = gunzipSync(fs.readFileSync('public/data/ucsd_dem_1m.bin.gz'));
  m.setHighResDem1m(m.decodeDem1mBuffer(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)));
  const outPath = 'src/world/marshallStairs.json';
  const frozen = fs.existsSync(outPath) ? Object.fromEntries(JSON.parse(fs.readFileSync(outPath, 'utf8')).flights.map((f) => [f.id, f])) : {};
  const flights = [];
  const osmSpecs = [];
  for (const id of [...OSM_IDS, ...GRADED]) {
    const path = m.OSM_PATHS.find((q) => q.id === id);
    if (!path) continue;
    const pts = path.points.map((q) => m.geoToWorld(q));
    for (let i = 1; i < pts.length; i++) {
      osmSpecs.push({ id: `${id.replace('osm_steps_', OCEANVIEW.has(id) ? 'oceanview_osm_' : 'marshall_osm_')}${pts.length > 2 ? '_' + i : ''}`, label: (OCEANVIEW.has(id) ? 'OceanView Terrace area' : pts[0].x > -240 ? 'Marshall / Cognitive Science link' : 'Marshall residences and west side') + ' stair (OSM way/' + id.replace('osm_steps_', '') + ')',
        confidence: 'surveyed (OSM highway=steps, DEM heights)', evidence: 'OSM way/' + id.replace('osm_steps_', '') + ' endpoints and 1 m DEM; flight rebuilt with measured risers',
        width: 2.2, rails: 'both', from: [pts[i - 1].x, pts[i - 1].z], to: [pts[i].x, pts[i].z], osm: id,
        // OSM puts this flight's top end 0.6 m past OceanView's NE corner wall (x -455.2): stop 1.5 m short so it ends on a landing.
        ...(id === 'osm_steps_1125905752' ? { trimEnd: [-455.77, -237.44], trimBy: 1.9 } : {}),
        // The upper leg of way/1131300933 ends inside the Social Sciences Research Building's entry notch (back wall at z 89.5): stop 2.2 m short.
        ...(id === 'osm_steps_1131300933' && i === 2 ? { trimEnd: [-226.17, 87.66], trimBy: 2.2 } : {}) });
    }
  }
  for (const spec of osmSpecs) {
    const f0 = spec.trimBy ? undefined : frozen[spec.id];
    let from = spec.from, to = spec.to;
    if (spec.trimBy) {
      // Shorten whichever end matches trimEnd by trimBy metres along the flight.
      const [ex, ez] = spec.trimEnd;
      const atFrom = Math.hypot(from[0] - ex, from[1] - ez) < 0.5;
      const [kx, kz] = atFrom ? from : to, [ox, oz] = atFrom ? to : from;
      const l = Math.hypot(ox - kx, oz - kz), tx = (ox - kx) / l, tz = (oz - kz) / l;
      const moved = [kx + tx * spec.trimBy, kz + tz * spec.trimBy];
      if (atFrom) from = moved; else to = moved;
    }
    let yF = f0 ? f0.nodes[0].y : m.sampleElevation(from[0], from[1]);
    let yT = f0 ? f0.nodes[f0.nodes.length - 1].y : m.sampleElevation(to[0], to[1]);
    if (f0) {
      // Frozen y values belong to the top (nodes[0]) and bottom (last node): orient the raw ends to match.
      const d = (q, n) => Math.hypot(q[0] - n.x, q[1] - n.z);
      if (d(from, f0.nodes[0]) > d(to, f0.nodes[0])) [from, to] = [to, from];
    } else if (yT > yF) { [from, to] = [to, from]; [yF, yT] = [yT, yF]; }
    yF = Math.round(yF * 100) / 100; yT = Math.round(yT * 100) / 100;
    const dx = to[0] - from[0], dz = to[1] - from[1];
    const L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
    const rise = yF - yT;
    const n = rise < 0.2 ? 0 : Math.max(2, Math.round(rise / RISER));
    const at = (s, y) => ({ x: +(from[0] + ux * s).toFixed(2), z: +(from[1] + uz * s).toFixed(2), y: +y.toFixed(3) });
    const nodes = [], legs = [];
    if (n === 0) {
      nodes.push(at(0, yF), at(L, yT));
      legs.push({ kind: 'walk' });
    } else {
      const k = Math.max(1, spec.flights ?? Math.ceil(n / MAX_RISERS));
      const per = Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0));
      const treadsTotal = per.reduce((s, v) => s + Math.max(1, v - 1), 0);
      let tread = TREAD;
      let used = treadsTotal * tread + (k - 1) * LANDING;
      if (used > L) { tread = (L - (k - 1) * LANDING) / treadsTotal; used = L; }
      const lead = (L - used) * 0.45, tail = L - used - lead;
      const r = rise / n;
      let s = 0, y = yF, done = 0;
      nodes.push(at(0, y));
      if (lead > 0.05) { s += lead; nodes.push(at(s, y)); legs.push({ kind: 'walk' }); }
      for (let i = 0; i < k; i++) {
        const treads = Math.max(1, per[i] - 1);
        s += treads * tread; y = yF - r * (done + per[i]); done += per[i];
        nodes.push(at(s, y)); legs.push({ kind: 'stairs', risers: per[i] });
        if (i < k - 1) { s += LANDING; nodes.push(at(s, y)); legs.push({ kind: 'landing' }); }
      }
      if (tail > 0.05) { nodes.push(at(L, yT)); legs.push({ kind: 'walk' }); }
      else nodes[nodes.length - 1] = at(s, y);
    }
    flights.push({ id: spec.id, label: spec.label, confidence: spec.confidence, evidence: spec.evidence, width: spec.width,
      rails: n >= 4 ? spec.rails : 'none', risers: n, riserHeight: n ? +(rise / n).toFixed(3) : 0, osmPath: spec.osm, nodes, legs });
  }
  fs.writeFileSync(outPath, JSON.stringify({ version: 1, source: 'map-agents/areas/marshall/trace/gen_marshall_stairs.mjs', flights }, null, 1) + '\n');
  // Ground under the graded flights, one line each before the closing "  ]", "}" of terrainSculpt.json.
  const sculptPath = 'src/world/terrainSculpt.json';
  const lines = fs.readFileSync(sculptPath, 'utf8').trimEnd().split('\n').slice(0, -2).filter((line) => !line.includes('"id": "marshall-stair-'));
  const graded = flights.filter((f) => GRADED.includes(f.osmPath)).map((f) => `    {"id": "marshall-stair-${f.osmPath.slice(10)}${/_\d$/.test(f.id) ? f.id.slice(-2).replace('_', '-') : ''}", "op": "corridor", "note": "Marshall: bank under ${f.id}.", `
    + `"points": ${JSON.stringify(f.nodes.map((q) => [q.x, q.z, +(q.y - 0.08).toFixed(3)]))}, "halfWidth": 1.5, "blend": 2, "detail": 1}`);
  lines[lines.length - 1] = lines[lines.length - 1].replace(/,$/, '') + ',';
  const text = [...lines, graded.join(',\n'), '  ]', '}', ''].join('\n');
  JSON.parse(text);
  fs.writeFileSync(sculptPath, text);
  for (const f of flights) console.log(f.id, 'risers', f.risers, 'h', f.riserHeight, f.nodes.map((q) => `(${q.x},${q.z},${q.y})`).join(' '), f.legs.map((l) => l.kind[0] + (l.risers ?? '')).join(''));
} finally { fs.unlinkSync(p); }
