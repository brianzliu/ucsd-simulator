#!/usr/bin/env node
/**
 * Looks at one room without loading the campus. Node 22 or newer.
 *
 *   node scripts/interior_lab.mjs shots <site> <out-dir> <id>=<x,y,z,tx,ty,tz>[@fov] ...   pictures, in the axes of the room
 *   node scripts/interior_lab.mjs plan  <site> <out.png> <y> [span]                        cut open at height y, from above
 *   node scripts/interior_lab.mjs check <site>                                            holes, doors and seats out of reach, draw count
 *   node scripts/interior_lab.mjs bake  <site> [view ...]                                 pictures for the windows, into public/interiors/<site>
 *   node scripts/interior_lab.mjs peep  <site> <out-dir> <view>=<x,y,z,tx,ty,tz>[@fov][%hour] ...
 *         The window panes as a passer-by sees them, from campus coordinates, next to the real room from the same place (…-real.png).
 */
import fs from 'node:fs';
import path from 'node:path';
import { openWorldSession } from './world_live.mjs';

const [mode, site, ...rest] = process.argv.slice(2);
if (!mode || !site) { console.error('See the top of scripts/interior_lab.mjs.'); process.exit(2); }
const parse = (spec) => {
  const [id, where] = spec.split('='), [, numbers, fov, hour] = where.match(/^([^@%]+)(?:@([\d.]+))?(?:%([\d.]+))?$/), n = numbers.split(',').map(Number);
  return { id, eye: n.slice(0, 3), target: n.slice(3), ...(fov ? { fov: +fov } : {}), ...(hour ? { hour: +hour } : {}) };
};
const session = await openWorldSession({ page: '/src/dev/interior-lab.html', ready: 'interiorLab' });
const ask = (command, wait = 180_000) => session.evaluate(`window.interiorLab(${JSON.stringify(command)})`, wait);
const save = async (file) => {
  await session.evaluate('new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))');
  const { data } = await session.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(file, Buffer.from(data, 'base64'));
  console.log(file);
};
try {
  const { views, ...opened } = await ask({ op: 'open', site });
  if (mode === 'shots') for (const { id, ...view } of rest.slice(1).map(parse)) { await ask({ op: 'shot', ...view }); await save(path.join(rest[0], `${id}.png`)); }
  else if (mode === 'plan') { console.log(JSON.stringify(await ask({ op: 'plan', y: +(rest[1] ?? 2), ...(rest[2] ? { span: +rest[2] } : {}) }))); await save(rest[0]); }
  else if (mode === 'check') console.log(JSON.stringify({ ...opened, ...await ask({ op: 'check' }) }, null, 1));
  else if (mode === 'bake') {
    const ids = rest.length ? rest : views, folder = path.join('public/interiors', site);
    if (!ids.length) throw new Error('This site has no views.');
    fs.mkdirSync(folder, { recursive: true });
    for (const view of ids) {
      const pictures = await ask({ op: 'bake', view });
      for (const [kind, end] of [['light', ''], ['far', '-far']]) {
        if (!pictures[kind]) continue;
        const file = path.join(folder, `${view}${end}.webp`), bytes = Buffer.from(pictures[kind].split(',')[1], 'base64');
        fs.writeFileSync(file, bytes); console.log(`${file} ${Math.round(bytes.length / 1024)} KB`);
      }
    }
  } else if (mode === 'peep') for (const { id, ...view } of rest.slice(1).map(parse)) {
    const name = path.join(rest[0], `${id}-${view.eye.map(Math.round).join('_')}`);
    await ask({ op: 'peep', view: id, ...view }); await save(`${name}.png`);
    await ask({ op: 'peep', view: id, ...view, real: true }); await save(`${name}-real.png`);
  } else throw new Error(`Unknown mode ${mode}.`);
} finally { await session.close(); }
