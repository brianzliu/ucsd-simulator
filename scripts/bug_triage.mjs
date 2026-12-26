#!/usr/bin/env node
/**
 * Live Map Bug Queue Triage & Ship CLI.
 * Manages bug reports stored in `data/bug_reports.json` (submitted via the live map [G] or [B]).
 *
 * Commands:
 *   node scripts/bug_triage.mjs list [--status open|in_progress|fixed|shipped]
 *   node scripts/bug_triage.mjs claim <BUG-ID> --agent <name>
 *   node scripts/bug_triage.mjs resolve <BUG-ID> --notes "..." [--ship] [--commit <sha>]
 *   node scripts/bug_triage.mjs ship-all
 *   node scripts/bug_triage.mjs seed-audit   # Scans evaluate_map.mjs anomalies into open bug reports
 */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { build as esbuild } from 'esbuild';

const BUGS_PATH = path.resolve('data/bug_reports.json');

function readReports() {
  if (!fs.existsSync(BUGS_PATH)) return [];
  const parsed = JSON.parse(fs.readFileSync(BUGS_PATH, 'utf8'));
  return Array.isArray(parsed) ? parsed : [];
}

function writeReports(reports) {
  fs.mkdirSync(path.dirname(BUGS_PATH), { recursive: true });
  const tmp = `${BUGS_PATH}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(reports, null, 2) + '\n');
  fs.renameSync(tmp, BUGS_PATH);
}

const [command, targetId, ...rest] = process.argv.slice(2);
const { values: args } = parseArgs({
  args: rest,
  options: {
    status: { type: 'string' },
    agent: { type: 'string' },
    notes: { type: 'string' },
    ship: { type: 'boolean' },
    commit: { type: 'string' },
  },
  allowPositionals: true,
});

if (command === 'list') {
  const reports = readReports();
  const filtered = args.status ? reports.filter((r) => r.status === args.status) : reports;
  console.log(JSON.stringify({ total: reports.length, filtered: filtered.length, reports: filtered }, null, 2));
} else if (command === 'claim') {
  if (!targetId) throw new Error('Usage: claim <BUG-ID> --agent <name>');
  const reports = readReports();
  const item = reports.find((r) => r.id === targetId);
  if (!item) throw new Error(`Bug ${targetId} not found`);
  item.status = 'in_progress';
  item.assignedAgent = args.agent || 'bug-fix-agent';
  item.updatedAt = new Date().toISOString();
  writeReports(reports);
  console.log(JSON.stringify(item, null, 2));
} else if (command === 'resolve') {
  if (!targetId) throw new Error('Usage: resolve <BUG-ID> --notes "..." [--ship]');
  const reports = readReports();
  const item = reports.find((r) => r.id === targetId);
  if (!item) throw new Error(`Bug ${targetId} not found`);
  item.status = args.ship ? 'shipped' : 'fixed';
  if (args.notes) item.fixNotes = args.notes;
  if (args.commit) item.shippedCommit = args.commit;
  item.updatedAt = new Date().toISOString();
  writeReports(reports);
  console.log(JSON.stringify(item, null, 2));
} else if (command === 'ship-all') {
  const reports = readReports();
  let sha = 'local';
  try {
    sha = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  } catch {
    // ignore
  }
  let shipped = 0;
  for (const r of reports) {
    if (r.status === 'fixed') {
      r.status = 'shipped';
      r.shippedCommit = r.shippedCommit || sha;
      r.updatedAt = new Date().toISOString();
      shipped++;
    }
  }
  writeReports(reports);
  console.log(`Shipped ${shipped} fixed bug reports (commit ${sha}).`);
} else if (command === 'seed-audit') {
  const evalOut = JSON.parse(execSync('node scripts/evaluate_map.mjs', { encoding: 'utf8' }));
  const bundle = await esbuild({
    stdin: {
      contents: "export { BUILDINGS } from './src/world/campusData'; export { geoToWorld } from './src/world/projection';",
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: 'esm',
    write: false,
    logLevel: 'silent',
  });
  const mod = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
  const bldgMap = new Map(mod.BUILDINGS.map((b) => [b.id, b]));

  const reports = readReports();
  const existingTitles = new Set(reports.map((r) => r.title));
  let nextNum = reports.reduce((m, r) => {
    const match = /^BUG-(\d+)$/.exec(String(r.id || ''));
    return match ? Math.max(m, Number(match[1])) : m;
  }, 0);

  const pushAuditBug = (category, severity, title, description, bldId) => {
    if (existingTitles.has(title)) return;
    const b = bldId ? bldgMap.get(bldId) : undefined;
    const worldCoord = b ? mod.geoToWorld(b.coord, 0) : { x: 0, y: 0, z: 0 };
    const geoCoord = b ? b.coord : { lat: 32.88116, lon: -117.23765 };
    nextNum++;
    const now = new Date().toISOString();
    reports.unshift({
      id: `BUG-${String(nextNum).padStart(4, '0')}`,
      createdAt: now,
      updatedAt: now,
      status: 'open',
      category,
      severity,
      title,
      description,
      worldCoord: {
        x: +worldCoord.x.toFixed(2),
        y: +worldCoord.y.toFixed(2),
        z: +worldCoord.z.toFixed(2),
      },
      geoCoord,
      districtId: b?.district ?? null,
      nearestBuildingId: b?.id ?? bldId,
      nearestBuildingName: b?.name,
    });
  };

  for (const p of evalOut.buildingMetrics?.portalsInsideColliderSample || []) {
    const bldId = p.portal.replace(/_main$/, '');
    pushAuditBug(
      'portal_blocked',
      'high',
      `Portal inside collider: ${p.portal}`,
      `Evaluator detected door portal ${p.portal} trapped inside solid collider ${p.collider}.`,
      bldId
    );
  }
  for (const s of (evalOut.buildingMetrics?.steepSlopeSample || []).slice(0, 4)) {
    pushAuditBug(
      'terrain_seam',
      'medium',
      `Steep corner drop (${s.cornerDropMeters}m): ${s.name}`,
      `Building ${s.id} spans ${s.cornerDropMeters}m corner elevation drop on 1m DEM; verify downhill plinth seating.`,
      s.id
    );
  }
  writeReports(reports);
  console.log(`Seeded audit bugs -> ${BUGS_PATH} (total ${reports.length} reports).`);
} else {
  console.error('Usage: node scripts/bug_triage.mjs <list|claim|resolve|ship-all|seed-audit>');
  process.exit(1);
}
