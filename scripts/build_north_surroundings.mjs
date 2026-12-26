// Derives Sixth/RIMAC door landings, walks and planting beds from the surveyed
// footprints and registered portals, then writes them into the ground survey
// and the trace (rimac.surroundings / sixth.surroundings). Re-run after moving
// a portal. Entries are tagged `survey: "portal-derived"` or "photo-fitted".
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const bundle = await build({ stdin: { resolveDir: root, contents: `
  export { BUILDINGS } from './src/world/campusData';
  export { geoToWorld } from './src/world/projection';
  export { decodeDem1mBuffer, setHighResDem1m } from './src/world/terrain';
` }, bundle: true, write: false, format: 'esm' });
const api = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const dem = gunzipSync(fs.readFileSync(path.join(root, 'public/data/ucsd_dem_1m.bin.gz')));
api.setHighResDem1m(api.decodeDem1mBuffer(dem.buffer.slice(dem.byteOffset, dem.byteOffset + dem.byteLength)));

const tracePath = path.join(root, 'src/world/buildingMeshes/northCampusTrace.json');
const groundPath = path.join(root, 'src/world/northCampusGroundSurvey.json');
const trace = JSON.parse(fs.readFileSync(tracePath, 'utf8'));
const ground = JSON.parse(fs.readFileSync(groundPath, 'utf8')).filter(({ id }) => !id.startsWith('site_'));
const r = (n) => Math.round(n * 100) / 100;

const SITES = [
  ['rimac_arena', 'rimac'], ['osm_rimac_annex_280216854', 'rimac'],
  ['sixth_catalyst', 'sixth'], ['sixth_kaleidoscope', 'sixth'], ['sixth_mosaic', 'sixth'],
  ['sixth_tapestry', 'sixth'], ['osm_arts_and_humanities_893580777', 'sixth'], ['osm_the_jeannie_911401512', 'sixth'],
];
const portals = [];
for (const [id] of SITES) {
  const b = api.BUILDINGS.find((x) => x.id === id);
  const o = api.geoToWorld(b.coord);
  for (const p of b.doorPortals) {
    const [dx, , dz] = p.localOffset;
    portals.push({ id: p.id, building: id, label: p.label, x: o.x + dx, z: o.z + dz, yaw: p.facingYawRad });
  }
}
const out = { rimac: { surroundings: [] }, sixth: { surroundings: [] } };
const add = (site, entry, extra) => {
  ground.push({ id: `site_${entry.id}`, kind: entry.kind, points: entry.points.map(([x, z]) => [r(x), r(z)]),
    ...(entry.width ? { width: entry.width } : {}) });
  out[site].surroundings.push({ id: entry.id, kind: entry.kind, points: entry.points.map(([x, z]) => [r(x), r(z)]), ...extra });
};
const site = (portal) => SITES.find(([id]) => id === portal.building)[1];

// Door landings and approach walks (portal-derived; yaw is the outward facing).
for (const p of portals) {
  const s = site(p);
  const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), sx = Math.cos(p.yaw), sz = -Math.sin(p.yaw);
  const corner = (d, w) => [p.x + fx * d + sx * w, p.z + fz * d + sz * w];
  add(s, { id: `${p.id}_landing`, kind: 'plaza', points: [corner(-.96, -3), corner(-.96, 3), corner(4.4, 3), corner(4.4, -3)] },
    { survey: 'portal-derived', portal: p.id, note: `${p.label} concrete landing` });
  const far = p.id.includes('west_fitness') ? 24 : 10;
  add(s, { id: `${p.id}_walk`, kind: 'walk', width: 2.8, points: [corner(4.2, 0), corner(far, 0)] },
    { survey: 'portal-derived', portal: p.id, note: `${p.label} approach walk` });
}

// RIMAC arena concourse (aerial-fitted offsets from the surveyed ring).
const ring = trace.rimac.volumes.rimac_arena[0].ring;
const arena = api.BUILDINGS.find((x) => x.id === 'rimac_arena');
const o = api.geoToWorld(arena.coord);
const south = ring.filter(([, z]) => z > o.z + 30);
const southZ = Math.max(...ring.map(([, z]) => z));
const westX = Math.min(...ring.map(([x]) => x));
// South face runs at about origin+36 m with a bump to +44 m on the east half.
add('rimac', { id: 'rimac_south_concourse', kind: 'walk', width: 3.4, points: [
  [westX - 3.6, o.z + 39.4], [o.x - 6, o.z + 39.4], [o.x + 6, o.z + 39.4], [o.x + 12, o.z + 50.5], [o.x + 92, o.z + 50.5]] },
  { survey: 'photo-fitted', note: 'Paved arena concourse along the south facade and loading apron (aerial: tan concrete, no lawn).' });
add('rimac', { id: 'rimac_west_concourse', kind: 'walk', width: 3.4, points: [
  [westX - 3.6, o.z + 39.4], [westX - 3.6, o.z + 4], [westX - 3.6, o.z - 21], [o.x - 60, o.z - 25.5], [o.x - 9, o.z - 25.5]] },
  { survey: 'photo-fitted', note: 'West concourse beside the fitness lobby, linking Ridge Walk to the north field entrance.' });
// Photo-fitted: both arena banks are mown/ivy-green in the LionTree and
// softball-field photographs, but the splatmap classes them as dry scrub.
add('rimac', { id: 'rimac_north_bank', kind: 'lawn', points: [[-249, -521], [-182, -525], [-172, -526], [-108, -528],
  [-106, -503], [-172, -504], [-186, -504], [-190, -480], [-250, -474]] },
  { survey: 'photo-fitted', note: 'Green ivy bank between the softball field and the arena north wall.' });
add('rimac', { id: 'rimac_south_bank', kind: 'lawn', points: [[-262, -416], [-120, -416], [-120, -398], [-262, -398]] },
  { survey: 'photo-fitted', note: 'Grass bank with hedge terraces in front of the south facade.' });
// North field-side planted berm (photo: stepped lawn terraces below the railing).
const north = [];
for (let i = 0; i < ring.length; i++) {
  const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
  const len = Math.hypot(bx - ax, bz - az);
  if (len < 6) continue;
  const nz = (bx - ax) / len; // outward z for ccw/cw handled by sign test below
  const mx = (ax + bx) / 2, mz = (az + bz) / 2;
  if (mz > o.z - 15 || Math.abs(bz - az) > 1.2) continue; // north-facing, roughly east-west edges only
  north.push([ax, az, bx, bz]);
}
// The softball-field photograph shows the north face as a smooth ivy-green
// bank above a concrete retaining wall, not mulch strips, so no beds are
// emitted there (the DEM slope and campus lawn carry it).
let bedIndex = 0;
for (const [ax, az, bx, bz] of []) {
  const near = portals.find((p) => p.building === 'rimac_arena' && p.label === 'north access' &&
    Math.min(Math.hypot(p.x - ax, p.z - az), Math.hypot(p.x - bx, p.z - bz), Math.hypot(p.x - (ax + bx) / 2, p.z - (az + bz) / 2)) < 7);
  if (near) continue;
  add('rimac', { id: `rimac_north_berm_bed_${bedIndex++}`, kind: 'bed',
    points: [[ax, az - 1.6], [bx, bz - 1.6], [bx, bz - 3.8], [ax, az - 3.8]] },
    { survey: 'photo-fitted', note: 'Planted terrace strip at the base of the field-side facade.' });
}

fs.writeFileSync(groundPath, JSON.stringify(ground));
trace.rimac.surroundings = out.rimac.surroundings;
trace.sixth.surroundings = out.sixth.surroundings;
fs.writeFileSync(tracePath, JSON.stringify(trace));
console.log(`wrote ${out.rimac.surroundings.length} RIMAC and ${out.sixth.surroundings.length} Sixth surroundings; portals: ${portals.length}`);
