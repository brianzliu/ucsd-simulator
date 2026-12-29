#!/usr/bin/env node
/**
 * Walks through campus doors in the real game: stands outside, goes in with [F], looks round, and comes out again.
 *
 *   node scripts/interior_visit.mjs <out-dir> [%hour] <door-id> ...
 *
 * Loads the whole campus, so only one copy runs at a time; others wait their turn. Fails if a door does not lead in and back out.
 */
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { openWorldSession } from './world_live.mjs';

const [out, ...rest] = process.argv.slice(2), hour = Number(rest.find((a) => a.startsWith('%'))?.slice(1) ?? 13), doors = rest.filter((a) => !a.startsWith('%'));
if (!out || !doors.length) { console.error('See the top of scripts/interior_visit.mjs.'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
let session, failed = 0;
try {
  session = await openWorldSession({ page: '/?storyTest=1&release=1', ready: 'ucsdStory' });
  const { send, evaluate } = session;
  const until = async (test, ms = 30_000) => { for (const end = Date.now() + ms; Date.now() < end; await delay(150)) if (await evaluate(test)) return true; return false; };
  const shoot = async (name) => { const { data } = await send('Page.captureScreenshot', { format: 'png' }, 120_000); fs.writeFileSync(path.join(out, `${name}.png`), Buffer.from(data, 'base64')); console.log(path.join(out, `${name}.png`)); };
  const press = async (code, key) => { for (const type of ['keyDown', 'keyUp']) { await send('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0) }); await delay(120); } };
  await until(`!document.querySelector('[data-start="roam"]')?.closest('[inert]') && document.querySelector('[data-start="roam"]')`, 120_000);
  await evaluate(`document.querySelector('[data-start="roam"]').click()`);
  for (const id of doors) {
    const found = await evaluate(`(() => { const { world, player, cameraController: c } = ucsdStory, p = world.portals.find(({ spec }) => spec.id === ${JSON.stringify(id)});
      if (!p) return false;
      player.setTimeOfDay(${hour});
      const { x, y, z } = p.worldPos, yaw = p.worldYawRad;
      player.teleportTo({ x: x + Math.sin(yaw) * 1.6, y, z: z + Math.cos(yaw) * 1.6 }, true, world.colliders); player.setYaw(yaw + Math.PI); c.setOrbitView(yaw, 0.12); c.snapToTarget(player.getState().position); return true; })()`);
    if (!found) { console.log(`FAIL ${id}: no such door`); failed++; continue; }
    await delay(3500); await shoot(`${id}-1-outside`);
    const inside = `ucsdStory.player.getState().position.y > ucsdStory.world.portals.find(({ spec }) => spec.id === ${JSON.stringify(id)}).worldPos.y + 60`;
    await press('KeyF', 'f');
    if (!await until(inside)) { console.log(`FAIL ${id}: did not get in`); failed++; continue; }
    await delay(1800); await shoot(`${id}-2-inside`);
    await evaluate(`ucsdStory.cameraController.setOrbitView(ucsdStory.cameraController.getYaw() + Math.PI, 0.1)`);
    await delay(500); await shoot(`${id}-3-looking-back`);
    await press('KeyF', 'f');
    const back = await until(`!(${inside})`, 8000);
    if (!back) { console.log(`FAIL ${id}: did not get out`); failed++; }
    await delay(900);
    const drop = back ? await evaluate(`(() => { const p = ucsdStory.world.portals.find(({ spec }) => spec.id === ${JSON.stringify(id)}); return p.worldPos.y - ucsdStory.player.getState().position.y; })()`) : 0;
    if (Math.abs(drop) > 1.5) { console.log(`FAIL ${id}: came out ${drop.toFixed(1)} m below the door`); failed++; }
    else if (back) console.log(`ok   ${id}`);
  }
} finally { await session?.close(); }
process.exit(failed ? 1 : 0);
