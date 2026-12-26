#!/usr/bin/env node
// Gets on and off at every stop of every train and bus line, with the real keys, and measures where the player lands.
import { openWorldSession } from './world_live.mjs';

const session = await openWorldSession({ width: 960, height: 600, page: '/?storyTest=1', ready: 'ucsdStory' });
const problems = [];
try {
  await session.evaluate(`document.querySelector('[data-start="roam"]').click()`);
  await session.evaluate(`ucsdStory.freeze(true)`);
  const lines = await session.evaluate(`[...new Set(ucsdStory.traffic.transit.vehicles.map((v) => v.line))].map((l) => [l.id, l.stops.length])`);
  for (const [line, count] of lines) for (let i = 0; i < count; i++) {
    const r = await session.evaluate(`(() => {
      const { traffic: { transit }, player, state, simulate, colliders } = ucsdStory;
      const run = (seconds, until) => { for (let t = 0; t < seconds; t += 1 / 30) { simulate(1 / 30); if (until?.()) return t; } return until ? -1 : seconds; };
      const press = (code) => window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
      const vehicle = transit.vehicles.find((v) => v.line.id === '${line}'), { stops } = vehicle.line, stop = stops[${i}];
      player.teleportTo({ x: stop.x, y: stop.y + 120, z: stop.z }, false, colliders);
      player.setLocomotionMode('jetpack', true);
      vehicle.head(stop.at - 14); vehicle.speed = 4; vehicle.hailed = true;
      const came = run(30, () => vehicle.doors >= 1 && vehicle.stop === stop);
      const section = vehicle.sections[0], out = section.group.localToWorld(vehicle.group.position.clone().set(-section.body.half.x - 1, 0.6, section.doors[0]));
      player.setLocomotionMode('foot', true);
      player.teleportTo(out, false, colliders);
      run(0.2);
      const on = { ...state.position }, prompt = document.querySelector('.hud-prompts').innerText.replace(/\\s+/g, ' ');
      press('KeyF'); run(0.1);
      const boarded = Boolean(transit.ridden);
      press('KeyF'); run(0.05);
      const landed = { ...state.position }, off = !transit.ridden;
      run(1);
      const floor = section.group.position.y, moved = Math.hypot(state.position.x - landed.x, state.position.z - landed.z);
      return { stop: stop.name, came, boarded, off, prompt, step: +(state.position.y - floor).toFixed(2), moved: +moved.toFixed(2), grounded: state.grounded,
        gap: +Math.hypot(state.position.x - out.x, state.position.z - out.z).toFixed(2) };
    })()`, 300_000);
    const bad = r.came < 0 || !r.boarded || !r.off || !r.grounded || r.moved > 1.2 || Math.abs(r.step) > 0.8;
    if (bad) problems.push(`${line} ${r.stop}`);
    console.log(`${bad ? 'FAIL' : 'ok  '} ${line.padEnd(16)} ${r.stop.padEnd(34)} step ${r.step} m, pushed ${r.moved} m${bad ? ` ${JSON.stringify(r)}` : ''}`);
  }
} finally {
  await session.close();
}
console.log(problems.length ? `${problems.length} stops failed` : 'Every stop works');
process.exitCode = problems.length ? 1 : 0;
