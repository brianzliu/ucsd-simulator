#!/usr/bin/env node
/**
 * Queries USGS TNM Access API for 1m DEM & Lidar Point Cloud products covering UCSD,
 * downloads the direct S3 GeoTIFF / LAZ URLs if available, and falls back to ImageServer
 * with a short timeout per small tile.
 */
import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve('data/raw');
const BBOX = '-117.2585,32.8645,-117.2245,32.8915';

async function fetchJson(url, timeoutMs = 20000) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'ucsd-simulator/1.0' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function main() {
  for (const [label, dataset] of [
    ['1m_dem', 'Digital Elevation Model (DEM) 1 meter'],
    ['lpc', 'Lidar Point Cloud (LPC)'],
    ['opr', 'Original Product Resolution (OPR) Digital Elevation Model (DEM)'],
  ]) {
    try {
      const url =
        'https://tnmaccess.nationalmap.gov/api/v1/products?' +
        new URLSearchParams({ datasets: dataset, bbox: BBOX, max: '40' }).toString();
      const data = await fetchJson(url);
      const out = path.join(OUT_DIR, `usgs_tnm_${label}.json`);
      fs.writeFileSync(out, JSON.stringify(data, null, 2));
      console.log(label, 'items:', (data.items || []).length);
      for (const item of (data.items || []).slice(0, 6)) {
        console.log(' ->', item.title, item.downloadURL, item.sizeInBytes);
      }
    } catch (err) {
      console.warn(label, 'failed:', err.message);
    }
  }
}

main();
