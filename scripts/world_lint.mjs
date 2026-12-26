#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { openWorldSession } from './world_live.mjs';

const areas = {
  geisel: [-59, -44, 89, 94],
  sixth: [-565, 16, -274, 179],
  marshall: [-370, -208, -151, -60],
};
const { values } = parseArgs({
  options: {
    area: { type: 'string' },
    bounds: { type: 'string' },
    out: { type: 'string' },
    limit: { type: 'string', default: '30' },
    screenshots: { type: 'string', default: '0' },
    strict: { type: 'boolean' },
    help: { type: 'boolean' },
  },
});
if (values.help) {
  console.log('node scripts/world_lint.mjs --area geisel|sixth|marshall [--bounds=minX,minZ,maxX,maxZ] [--limit 30] [--out dir] [--screenshots 5] [--strict]');
  process.exit(0);
}
const bounds = values.bounds ? values.bounds.split(',').map(Number) : areas[values.area];
const limit = Number(values.limit);
const screenshots = Number(values.screenshots);
if (!bounds || bounds.length !== 4 || !bounds.every(Number.isFinite) ||
    bounds[0] >= bounds[2] || bounds[1] >= bounds[3]) {
  throw new Error('Choose --area geisel|sixth|marshall or provide --bounds=minX,minZ,maxX,maxZ.');
}
if (![limit, screenshots].every((n) => Number.isInteger(n) && n >= 0)) {
  throw new Error('--limit and --screenshots must be nonnegative integers.');
}
if (screenshots && !values.out) throw new Error('--screenshots requires --out.');

const width = 1280;
const height = 800;
const live = await openWorldSession({ width, height });
let report;
try {
  report = await live.request({ op: 'lint', bounds, limit });
  if (values.out) {
    const directory = path.resolve(values.out);
    await fs.mkdir(directory, { recursive: true });
    for (const [index, issue] of report.issues.slice(0, screenshots).entries()) {
      const { x, y, z } = issue.position;
      const stem = `${String(index + 1).padStart(2, '0')}-${issue.kind}.png`;
      try {
        const cameraGround = await live.request({ op: 'probe', x: x + 7, z: z + 8, ceiling: y + 5 });
        await live.request({
          op: 'shot', position: [x + 7, Math.max(y + 5, cameraGround.walkableY + 1.7), z + 8],
          target: [x, y, z], fov: 55,
          out: path.join(directory, stem),
          clip: { x: 260, y: 150, width: 760, height: 500 },
        });
        issue.screenshot = stem;
      } catch (error) {
        issue.screenshotError = error.message;
      }
    }
    await fs.writeFile(path.join(directory, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  }
} finally {
  await live.close();
}
console.log(JSON.stringify(report, null, 2));
if (values.strict && Object.values(report.counts).some((count) => count > 0)) process.exitCode = 1;
