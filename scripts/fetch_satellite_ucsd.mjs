#!/usr/bin/env node
/**
 * Downloads 1:1 aligned USGS NAIP 4-band aerial orthoimagery (NaturalColor RGB + FalseColor NIR)
 * covering the exact 4200m x 4200m terrain mesh bounds of ucsd-simulator:
 *   TERRAIN_CENTER = (-450, 250), size = 4200m => x in [-2550, 1650], z in [-1850, 2350]
 * Saves:
 *   - data/raw/naip_ucsd_natural.png (2048 px wide RGB; open it with scripts/naip.py)
 *   - data/raw/naip_ucsd_falsecolor.png (2048 px wide NIR/R/G)
 *   - data/raw/naip_ucsd_meta.json
 */

import fs from 'node:fs';
import path from 'node:path';

const ORIGIN_LAT = 32.88116;
const ORIGIN_LON = -117.23765;
const METERS_PER_DEG_LAT = 110900;
const METERS_PER_DEG_LON = 93480;

const TERRAIN_CENTER_X = -450;
const TERRAIN_CENTER_Z = 250;
const TERRAIN_SIZE = 4200;

const MIN_X = TERRAIN_CENTER_X - TERRAIN_SIZE / 2; // -2550
const MAX_X = TERRAIN_CENTER_X + TERRAIN_SIZE / 2; // +1650
const MIN_Z = TERRAIN_CENTER_Z - TERRAIN_SIZE / 2; // -1850 (North)
const MAX_Z = TERRAIN_CENTER_Z + TERRAIN_SIZE / 2; // +2350 (South)

const MIN_LON = ORIGIN_LON + MIN_X / METERS_PER_DEG_LON;
const MAX_LON = ORIGIN_LON + MAX_X / METERS_PER_DEG_LON;
const MIN_LAT = ORIGIN_LAT - MAX_Z / METERS_PER_DEG_LAT;
const MAX_LAT = ORIGIN_LAT - MIN_Z / METERS_PER_DEG_LAT;

const SIZE = 2048;
// The server keeps pixels square in degrees and widens the box to fit, so ask for the box's own shape.
const ROWS = Math.round(SIZE * (MAX_LAT - MIN_LAT) / (MAX_LON - MIN_LON));
const OUT_DIR = path.resolve('data/raw');

async function downloadNaip(rasterFunction, outFile) {
  const renderingRule = encodeURIComponent(JSON.stringify({ rasterFunction }));
  const bbox = `${MIN_LON.toFixed(6)},${MIN_LAT.toFixed(6)},${MAX_LON.toFixed(6)},${MAX_LAT.toFixed(6)}`;
  const url =
    `https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage` +
    `?bbox=${bbox}&bboxSR=4326&imageSR=4326&size=${SIZE},${ROWS}&format=png&pixelType=U8` +
    `&renderingRule=${renderingRule}&f=image`;

  const res = await fetch(url, {
    headers: { 'User-Agent': 'ucsd-simulator/1.0 (educational 3D campus map)' },
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} downloading ${rasterFunction}: ${await res.text()}`);
  }
  const ctype = res.headers.get('content-type') || '';
  if (!ctype.includes('image')) {
    throw new Error(`Unexpected content-type ${ctype}: ${await res.text()}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(outFile, buf);
  console.log(`Saved ${rasterFunction} (${(buf.length / 1024 / 1024).toFixed(2)} MB) -> ${outFile}`);
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  await downloadNaip('NaturalColor', path.join(OUT_DIR, 'naip_ucsd_natural.png'));
  await downloadNaip('FalseColorComposite', path.join(OUT_DIR, 'naip_ucsd_falsecolor.png'));

  const meta = {
    source: 'USGS NAIP Imagery (imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer)',
    fetchedAt: new Date().toISOString(),
    sizePx: SIZE,
    metersPerPixel: +(TERRAIN_SIZE / SIZE).toFixed(4),
    worldBounds: { minX: MIN_X, maxX: MAX_X, minZ: MIN_Z, maxZ: MAX_Z, centerX: TERRAIN_CENTER_X, centerZ: TERRAIN_CENTER_Z, sizeMeters: TERRAIN_SIZE },
    geoBounds: { minLat: +MIN_LAT.toFixed(6), maxLat: +MAX_LAT.toFixed(6), minLon: +MIN_LON.toFixed(6), maxLon: +MAX_LON.toFixed(6) },
  };
  fs.writeFileSync(path.join(OUT_DIR, 'naip_ucsd_meta.json'), JSON.stringify(meta, null, 2));
  console.log('Saved metadata -> data/raw/naip_ucsd_meta.json');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
