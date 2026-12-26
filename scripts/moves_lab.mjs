#!/usr/bin/env node
/** Picture strips of the sport and exercise movements in src/game/people/moves.ts: node scripts/moves_lab.mjs <out-dir> [name ...]. The name `uniforms` shows every team kit and `trident` the Triton hand sign. */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { openWorldSession } from './world_live.mjs';

const [out, ...wanted] = process.argv.slice(2);
if (!out) throw new Error('Usage: node scripts/moves_lab.mjs <out-dir> [name ...]');
await mkdir(out, { recursive: true });
const session = await openWorldSession({ width: 400, height: 400, page: '/src/dev/moves-lab.html', ready: 'movesLab' });
try {
  const names = wanted.length ? wanted : await session.evaluate('window.movesLab.names');
  for (const sheet of ['uniforms', 'trident']) if (names.includes(sheet)) {
    const url = await session.evaluate(`window.movesLab.${sheet}()`, 120_000);
    await writeFile(path.join(out, `${sheet}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
    names.splice(names.indexOf(sheet), 1);
  }
  for (let i = 0; i < names.length; i += 6) {
    const url = await session.evaluate(`window.movesLab.strip(${JSON.stringify(names.slice(i, i + 6))})`, 120_000);
    const file = path.join(out, `moves_${i / 6}.jpg`);
    await writeFile(file, Buffer.from(url.split(',')[1], 'base64'));
    console.log(file, names.slice(i, i + 6).join(' '));
  }
} finally {
  await session.close();
}
