#!/usr/bin/env node
/** Flies the gliderport traffic for an hour and reports the closest approaches: between aircraft, and to the ground. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createServer } from 'vite';

const read = (name) => new Uint8Array(gunzipSync(readFileSync(new URL(`../public/data/${name}`, import.meta.url)))).buffer;
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
try {
  const terrain = await server.ssrLoadModule('/src/world/terrain.ts');
  const { setCoastDem } = await server.ssrLoadModule('/src/world/coast/coastGround.ts');
  const { createFlights } = await server.ssrLoadModule('/src/world/coast/flights.ts');
  const { moment } = await server.ssrLoadModule('/src/world/coast/flight.ts');
  const { decodeDem1mBuffer } = terrain;
  setCoastDem(decodeDem1mBuffer(read('ucsd_dem_coast_north.bin.gz')));
  terrain.setHighResDem1m(decodeDem1mBuffer(read('ucsd_dem_1m.bin.gz')));
  const flights = createFlights(terrain.sampleElevation, terrain.OCEAN_Y), now = flights.map(moment);
  const near = new Map(), low = flights.map(() => Infinity), tilt = flights.map(() => 0), speed = flights.map(() => 0), last = flights.map(moment);
  for (let t = 0; t < 3600; t += 0.2) {
    flights.forEach((flight, i) => {
      flight.track.at(t + flight.phase, now[i]);
      const s = now[i];
      if (!s.afoot) low[i] = Math.min(low[i], s.y - 1.1 - terrain.sampleElevation(s.x, s.z));
      if (s.fill > 0.99) tilt[i] = Math.max(tilt[i], Math.acos(Math.min(1, s.uy)) * 57.3);
      if (t) speed[i] = Math.max(speed[i], Math.hypot(s.x - last[i].x, s.y - last[i].y, s.z - last[i].z) / 0.2);
      Object.assign(last[i], s);
    });
    // Wings are up to 14 m across and 8 m above the pilot, so compare the middles of pilot and canopy.
    for (let i = 0; i < flights.length; i++) for (let j = 0; j < i; j++) {
      const a = now[i], b = now[j];
      const gap = Math.hypot(a.x + a.ux * 4 - b.x - b.ux * 4, a.y + a.uy * 4 - b.y - b.uy * 4, a.z + a.uz * 4 - b.z - b.uz * 4), key = `${flights[j].id} / ${flights[i].id}`;
      if (gap < (near.get(key)?.gap ?? Infinity)) near.set(key, { gap, t });
    }
  }
  flights.forEach(({ id, track }, i) => console.log(id.padEnd(11), `lap ${track.period.toFixed(0)} s`, `lowest airborne feet ${low[i].toFixed(1)} m`, `steepest bank ${tilt[i].toFixed(0)}°`, `fastest ${speed[i].toFixed(1)} m/s`));
  const closest = [...near].sort((a, b) => a[1].gap - b[1].gap).slice(0, 6);
  for (const [pair, { gap, t }] of closest) console.log(`${pair}: ${gap.toFixed(1)} m at ${t.toFixed(0)} s`);
  if (closest[0][1].gap < 12) { console.error('Two aircraft come within 12 m.'); process.exitCode = 1; }
} finally { await server.close(); }
