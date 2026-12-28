#!/usr/bin/env node
/*
 * Walks the campus with the physics of the player and lists what cannot be reached on foot:
 *   path      a footpath with something across it
 *   detour    a footpath that people can only follow by walking round something
 *   door      a building entrance (door portal), marked "(open)" when a room lies behind it
 *   climb     a stair, ramp or sloping bridge that cannot be got onto or left at the top
 *   dead-end  a climb with hardly any room and no known door at its top. Look at these: a drawn door is fine, a blank wall is not.
 *
 * node scripts/walk_check.mjs [--bounds=minX,minZ,maxX,maxZ] [--only=path,door,climb] [--out=report.json]
 */
import { writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { openWorldSession } from './world_live.mjs';

const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const bounds = option('bounds')?.split(',').map(Number) ?? [-1900, -1300, 1400, 2000], only = option('only')?.split(',');
if (bounds.length !== 4 || !bounds.every(Number.isFinite)) throw new Error('--bounds needs minX,minZ,maxX,maxZ.');

const session = await openWorldSession({ width: 640, height: 400 });
try {
  await session.request({ op: 'reach', bounds, only });
  let report, stage = '';
  do {
    await delay(3000);
    report = await session.request({ op: 'reach' });
    if (report.stage.split(' ')[0] !== stage) process.stderr.write(`${stage = report.stage.split(' ')[0]} ...\n`);
  } while (!report.done);
  const { checked, faults, error } = report;
  if (error) throw new Error(error);
  for (const { kind, id, at, detail } of faults) process.stdout.write(`${kind.padEnd(9)} ${id}  at ${at.join(', ')}  ${detail}\n`);
  process.stdout.write(`${JSON.stringify(checked)}\n${faults.length} faults\n`);
  if (option('out')) await writeFile(option('out'), JSON.stringify({ bounds, checked, faults }, null, 1));
  process.exitCode = faults.some(({ kind }) => kind === 'door') ? 1 : 0;
} finally { await session.close(); }
