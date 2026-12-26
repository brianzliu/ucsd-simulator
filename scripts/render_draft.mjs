#!/usr/bin/env node
/**
 * Render the builder's working draft so it can see the result of its own edits mid-pass,
 * instead of waiting a full iteration for feedback.
 *
 * The pipeline writes `<run>/work/base.json` (site + current recipe + review views) before each
 * builder call. The agent writes its pending edits to a small `changes.json`, calls this tool,
 * then reads the produced PNG.
 *
 * Usage:
 *   node scripts/render_draft.mjs --work <dir> --changes <file> --view south-plaza --out <png>
 *   node scripts/render_draft.mjs --work <dir> --view north --out <png>      (render current recipe)
 *
 * changes.json accepts the same shapes as the builder reply: {"changes":[...]} or a bare array.
 * Ops: {"op":"upsert","part":{...}}, {"op":"remove","id":"..."}, {"op":"remove-group","prefix":"..."}
 */
import fs from 'node:fs';
import path from 'node:path';
import { createDraftCapture } from './capture_building_draft.mjs';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, token, index, all) => {
    if (token.startsWith('--')) pairs.push([token.slice(2), all[index + 1]]);
    return pairs;
  }, []),
);
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

if (!args.work || !args.out) {
  console.error('Pass --work <dir> --out <png> [--view <id>] [--changes <file>]');
  process.exit(2);
}

const base = readJson(path.join(args.work, 'base.json'));
if (!base?.site || !Array.isArray(base?.views) || !base.views.length) {
  console.error('base.json must contain site, recipe and views. Re-run the pipeline to regenerate it.');
  process.exit(2);
}

const recipe = JSON.parse(JSON.stringify(base.recipe ?? { version: 1, shell: 'existing', yOrigin: 'ground', parts: [] }));
const parts = new Map((recipe.parts ?? []).map((part) => [part.id, part]));

if (args.changes) {
  const raw = readJson(args.changes);
  const changes = Array.isArray(raw) ? raw : Array.isArray(raw?.changes) ? raw.changes : null;
  if (!changes) {
    console.error('changes file must be an array or an object with a changes array.');
    process.exit(2);
  }
  for (const field of ['pads', 'roofHeights']) {
    if (raw[field] !== undefined) recipe[field] = raw[field];
  }
  for (const change of changes) {
    if (!change || typeof change !== 'object') continue;
    if (change.op === 'remove') parts.delete(change.id);
    else if (change.op === 'remove-group') {
      const prefix = String(change.prefix ?? '');
      for (const id of [...parts.keys()]) if (id.startsWith(prefix)) parts.delete(id);
    } else if (change.part && change.part.id) parts.set(change.part.id, change.part);
    else if (change.id && change.asset) parts.set(change.id, change);
  }
}
recipe.parts = [...parts.values()];

const viewId = args.view ?? base.views[0].id;
const view = base.views.find((candidate) => candidate.id === viewId);
if (!view) {
  console.error(`Unknown view "${viewId}". Available: ${base.views.map((v) => v.id).join(', ')}`);
  process.exit(2);
}

fs.mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true });
const capture = await createDraftCapture(path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'));
try {
  await capture.capture({ site: base.site, recipe, view }, path.resolve(args.out));
} finally {
  await capture.close();
}
console.log(`rendered ${viewId} -> ${args.out} (${recipe.parts.length} parts)`);
