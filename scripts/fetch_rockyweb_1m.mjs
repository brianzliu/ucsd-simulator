#!/usr/bin/env node
/**
 * Downloads the exact USGS 1m DEM GeoTIFF tile(s) covering UCSD (32.8645..32.8915, -117.2585..-117.2245)
 * from USGS rockyweb StagedProducts (CA_SanDiegoCo_D24 1m).
 */
import fs from 'node:fs';
import path from 'node:path';

const DIR_URL = 'https://rockyweb.usgs.gov/vdelivery/Datasets/Staged/Elevation/1m/Projects/CA_SanDiegoCo_D24/TIFF/';
const OUT_DIR = path.resolve('data/raw/usgs_1m_d24');
fs.mkdirSync(OUT_DIR, { recursive: true });

async function main() {
  const html = await (await fetch(DIR_URL)).text();
  const files = [...html.matchAll(/href="(USGS_1M_11_[^"]+\.tif)"/g)].map((m) => m[1]);
  // UCSD UTM Zone 11N: Easting ~475,800..479,000 (x47), Northing ~3,636,000..3,639,500 (y364)
  const target = files.filter((f) => /_x4[78]y36[345]_/.test(f));
  console.log('Matching 1m UCSD tiles:', target);
  for (const name of target) {
    const outFile = path.join(OUT_DIR, name);
    if (fs.existsSync(outFile) && fs.statSync(outFile).size > 5_000_000) {
      console.log('Reusing', name);
      continue;
    }
    const res = await fetch(DIR_URL + name);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${name}`);
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(outFile, buf);
    console.log(`Downloaded ${name} (${(buf.length / 1e6).toFixed(1)} MB)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
