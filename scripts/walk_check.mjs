#!/usr/bin/env node
/*
 * Walks the campus with the physics of the player and lists what cannot be reached on foot:
 *   path      a footpath with something across it
 *   detour    a footpath that people can only follow by walking round something
 *   door      a building entrance (door portal), marked "(open)" when a room lies behind it
 *   climb     a stair, ramp or sloping bridge that cannot be got onto or left at the top
 *   dead-end  a climb with hardly any room and no known door at its top. Look at these: a drawn door is fine, a blank wall is not.
 *
 * node scripts/walk_check.mjs [--bounds=minX,minZ,maxX,maxZ] [--only=path,door,climb] [--out=report.json] [--walk="x,z x,y,z ..."]
 *
 * Needs no browser. `--walk` tries only that route and says where it stops.
 */
import { writeFileSync } from 'node:fs';
import { buildSolidWorld } from './world_solids.mjs';

const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const bounds = option('bounds')?.split(',').map(Number) ?? [-1900, -1300, 1400, 2000], only = option('only')?.split(',');
if (bounds.length !== 4 || !bounds.every(Number.isFinite)) throw new Error('--bounds needs minX,minZ,maxX,maxZ.');

const routes = process.argv.filter((arg) => arg.startsWith('--walk=')).map((arg) => arg.slice(7).trim().split(/\s+/).map((point) => { const at = point.split(',').map(Number); return { x: at[0], z: at.at(-1), y: at.length > 2 ? at[1] : undefined }; }));
const { game, world } = await buildSolidWorld(`export { checkWalks } from './src/dev/walkCheck'; export { walkRoute } from './src/world/worldAudit'; export { ColliderSpatialHash } from './src/game/physics';`);
if (routes.length) {
  for (const route of routes) process.stdout.write(`${JSON.stringify(game.walkRoute(world.colliders, route))}\n`);
  process.exit();
}

let stage = '';
const report = {
  checked: {}, faults: [],
  stage(name) { const [kind] = name.split(' '); if (kind !== stage) process.stderr.write(`${stage = kind} ...\n`); },
  say({ kind, id, at, detail }) { process.stdout.write(`${kind.padEnd(9)} ${id}  at ${at.join(', ')}  ${detail}\n`); },
};
game.checkWalks(world, new game.ColliderSpatialHash(world.colliders), report, bounds, only);
process.stdout.write(`${JSON.stringify(report.checked)}\n${report.faults.length} faults\n`);
if (option('out')) writeFileSync(option('out'), JSON.stringify({ bounds, checked: report.checked, faults: report.faults }, null, 1));
process.exit(report.faults.some(({ kind }) => kind === 'door') ? 1 : 0);
