#!/usr/bin/env node
/**
 * Downloads real USGS NED 10m bare-earth elevation data (via OpenTopoData ned10m)
 * across a dense metric grid covering UC San Diego, Torrey Pines bluffs, and Scripps Institution of Oceanography.
 * Saves to data/raw/usgs_ned10m_dem.json.
 */

import fs from 'node:fs';
import path from 'node:path';

const ORIGIN_LAT = 32.88116;
const ORIGIN_LON = -117.23765;
const METERS_PER_DEG_LAT = 110900;
const METERS_PER_DEG_LON = 93480;

const GRID = {
  minX: -1900,
  maxX: 1300,
  cols: 55, // ~59.26m step
  minZ: -1050,
  maxZ: 1850,
  rows: 50, // ~59.18m step
};

const OUT_PATH = path.resolve('data/raw/usgs_ned10m_dem.json');

function worldToGeo(x, z) {
  return {
    lat: ORIGIN_LAT - z / METERS_PER_DEG_LAT,
    lon: ORIGIN_LON + x / METERS_PER_DEG_LON,
  };
}

async function fetchBatch(locations, attempt = 1) {
  const locStr = locations.map((p) => `${p.lat.toFixed(6)},${p.lon.toFixed(6)}`).join('|');
  const url = `https://api.opentopodata.org/v1/ned10m?locations=${locStr}`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'ucsd-simulator/1.0 (educational 3D campus map)' },
      signal: AbortSignal.timeout(20000),
    });
    if (res.status === 429 && attempt <= 5) {
      await new Promise((r) => setTimeout(r, 1500 * attempt));
      return fetchBatch(locations, attempt + 1);
    }
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${res.statusText}`);
    }
    const json = await res.json();
    if (json.status !== 'OK' || !Array.isArray(json.results)) {
      throw new Error(`Unexpected response: ${JSON.stringify(json).slice(0, 200)}`);
    }
    return json.results.map((r) => (typeof r.elevation === 'number' ? r.elevation : null));
  } catch (err) {
    if (attempt <= 4) {
      await new Promise((r) => setTimeout(r, 1400 * attempt));
      return fetchBatch(locations, attempt + 1);
    }
    throw err;
  }
}

async function main() {
  // First fetch exact Geisel Library reference point
  const [geiselElev] = await fetchBatch([{ lat: ORIGIN_LAT, lon: ORIGIN_LON }]);
  console.log('Geisel origin USGS NED10m ASL (m):', geiselElev);
  await new Promise((r) => setTimeout(r, 1100));

  const points = [];
  const dx = (GRID.maxX - GRID.minX) / (GRID.cols - 1);
  const dz = (GRID.maxZ - GRID.minZ) / (GRID.rows - 1);

  for (let row = 0; row < GRID.rows; row++) {
    const z = GRID.minZ + row * dz;
    for (let col = 0; col < GRID.cols; col++) {
      const x = GRID.minX + col * dx;
      points.push({ row, col, x, z, ...worldToGeo(x, z) });
    }
  }

  const elevations = new Array(points.length).fill(null);
  const batchSize = 100;
  const totalBatches = Math.ceil(points.length / batchSize);

  for (let i = 0; i < points.length; i += batchSize) {
    const batchIdx = Math.floor(i / batchSize) + 1;
    const chunk = points.slice(i, i + batchSize);
    process.stdout.write(`Fetching USGS NED10m batch ${batchIdx}/${totalBatches}...\r`);
    const vals = await fetchBatch(chunk);
    for (let j = 0; j < vals.length; j++) {
      elevations[i + j] = vals[j];
    }
    if (i + batchSize < points.length) {
      await new Promise((r) => setTimeout(r, 1100));
    }
  }
  console.log('\nFetched all elevation batches.');

  // Fill any ocean/null values: ocean west of shore becomes 0m ASL (or smooth seabed), interior nulls use nearest valid
  let nullCount = 0;
  for (let r = 0; r < GRID.rows; r++) {
    for (let c = 0; c < GRID.cols; c++) {
      const idx = r * GRID.cols + c;
      if (elevations[idx] === null || Number.isNaN(elevations[idx])) {
        nullCount++;
        const x = points[idx].x;
        if (x < -1400) {
          elevations[idx] = 0;
        } else {
          // Search expanding radius
          let found = 0;
          for (let rad = 1; rad <= 5; rad++) {
            let sum = 0;
            let cnt = 0;
            for (let dr = -rad; dr <= rad; dr++) {
              for (let dc = -rad; dc <= rad; dc++) {
                const rr = r + dr;
                const cc = c + dc;
                if (rr >= 0 && rr < GRID.rows && cc >= 0 && cc < GRID.cols) {
                  const v = elevations[rr * GRID.cols + cc];
                  if (v !== null && Number.isFinite(v)) {
                    sum += v;
                    cnt++;
                  }
                }
              }
            }
            if (cnt > 0) {
              found = sum / cnt;
              break;
            }
          }
          elevations[idx] = found;
        }
      }
    }
  }

  const valid = elevations.filter((v) => v !== null && Number.isFinite(v));
  const minAsl = Math.min(...valid);
  const maxAsl = Math.max(...valid);

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  const payload = {
    source: 'USGS 3DEP / NED 10m via OpenTopoData (https://api.opentopodata.org/v1/ned10m)',
    fetchedAt: new Date().toISOString(),
    originGeo: { lat: ORIGIN_LAT, lon: ORIGIN_LON },
    geiselAslMeters: Number((geiselElev ?? 112.61).toFixed(3)),
    grid: {
      minX: GRID.minX,
      maxX: GRID.maxX,
      cols: GRID.cols,
      minZ: GRID.minZ,
      maxZ: GRID.maxZ,
      rows: GRID.rows,
      stepX: Number(dx.toFixed(3)),
      stepZ: Number(dz.toFixed(3)),
    },
    stats: {
      totalSamples: elevations.length,
      nullFilled: nullCount,
      minAslMeters: Number(minAsl.toFixed(2)),
      maxAslMeters: Number(maxAsl.toFixed(2)),
    },
    // Row-major array of elevations in meters above sea level (ASL), rounded to 2 decimal places
    elevationsAsl: elevations.map((v) => Number(v.toFixed(2))),
  };

  fs.writeFileSync(OUT_PATH, JSON.stringify(payload, null, 2));
  console.log('Saved DEM dataset:', payload.stats, '->', OUT_PATH);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
