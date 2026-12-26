#!/usr/bin/env node
/**
 * Fast, logged downloader for USGS 1m/0.5m bare-earth DEM across UCSD:
 * 1) Checks USGS rockyweb OPR directory listing for CA_SanDiegoCo_D24 0.5m GeoTIFFs
 * 2) Downloads any missing 1m tiles from USGS 3DEPElevation ImageServer with fast 20s timeout
 */
import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve('data/raw');
const ORIGIN_LAT = 32.88116;
const ORIGIN_LON = -117.23765;
const METERS_PER_DEG_LAT = 110900;
const METERS_PER_DEG_LON = 93480;

function worldToGeo(x, z) {
  return {
    lat: ORIGIN_LAT - z / METERS_PER_DEG_LAT,
    lon: ORIGIN_LON + x / METERS_PER_DEG_LON,
  };
}

async function checkRockyweb() {
  const dirs = [
    'https://rockyweb.usgs.gov/vdelivery/Datasets/Staged/Elevation/OPR/Projects/CA_SanDiegoCo_D24/CA_SanDiegoCo_1_D24/TIFF/',
    'https://rockyweb.usgs.gov/vdelivery/Datasets/Staged/Elevation/OPR/Projects/CA_SanDiegoCo_D24/CA_SanDiegoCo_2_D24/TIFF/',
    'https://rockyweb.usgs.gov/vdelivery/Datasets/Staged/Elevation/1m/Projects/CA_SanDiegoCo_D24/TIFF/',
  ];
  for (const d of dirs) {
    try {
      const res = await fetch(d, { signal: AbortSignal.timeout(10000) });
      console.log('rockyweb', d, res.status);
      if (res.ok) {
        const html = await res.text();
        const matches = [...html.matchAll(/href="(USGS_[^"]+\.tif)"/g)].map((m) => m[1]);
        console.log(' -> TIFF count:', matches.length, matches.slice(0, 5));
      }
    } catch (err) {
      console.log('rockyweb err:', d, err.message);
    }
  }
}

async function downloadTile(t) {
  const outFile = path.join(OUT_DIR, `usgs_3dep_1m_${t.name}.tif`);
  if (fs.existsSync(outFile) && fs.statSync(outFile).size > 500_000) {
    console.log(`Reusing ${t.name}`);
    return;
  }
  const nw = worldToGeo(t.minX, t.minZ);
  const se = worldToGeo(t.maxX, t.maxZ);
  const width = Math.round(t.maxX - t.minX);
  const height = Math.round(t.maxZ - t.minZ);
  const params = new URLSearchParams({
    bbox: `${nw.lon.toFixed(7)},${se.lat.toFixed(7)},${se.lon.toFixed(7)},${nw.lat.toFixed(7)}`,
    bboxSR: '4326',
    size: `${width},${height}`,
    imageSR: '4326',
    format: 'tiff',
    pixelType: 'F32',
    noData: '-9999',
    interpolation: 'RSP_BilinearInterpolation',
    f: 'image',
  });
  const url = `https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?${params.toString()}`;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'ucsd-simulator/1.0' },
        signal: AbortSignal.timeout(22000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      fs.writeFileSync(outFile, buf);
      console.log(`OK ${t.name}: ${(buf.length / 1e6).toFixed(2)} MB`);
      return;
    } catch (err) {
      console.log(`Retry ${attempt}/4 for ${t.name}: ${err.message}`);
      await new Promise((r) => setTimeout(r, 1200 * attempt));
    }
  }
  throw new Error(`Failed tile ${t.name}`);
}

async function main() {
  await checkRockyweb();

  const xSplits = [-1850, -1050, -250, 550, 1350];
  const zSplits = [-1050, -325, 400, 1125, 1850];
  const nwFile = path.join(OUT_DIR, 'usgs_3dep_1m_nw.tif');
  const hasBigNw = fs.existsSync(nwFile) && fs.statSync(nwFile).size > 9_000_000;

  const tiles = [];
  for (let zi = 0; zi < zSplits.length - 1; zi++) {
    for (let xi = 0; xi < xSplits.length - 1; xi++) {
      const t = {
        name: `r${zi}_c${xi}`,
        minX: xSplits[xi],
        maxX: xSplits[xi + 1],
        minZ: zSplits[zi],
        maxZ: zSplits[zi + 1],
      };
      if (hasBigNw && t.minX >= -1850 && t.maxX <= -250 && t.minZ >= -1050 && t.maxZ <= 400) {
        continue;
      }
      tiles.push(t);
    }
  }

  for (const t of tiles) {
    await downloadTile(t);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
