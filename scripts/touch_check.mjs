#!/usr/bin/env node
// Plays by touch in an emulated phone: real multi-touch events, checked against where the player and the camera end up.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { openWorldSession } from './world_live.mjs';

if (process.argv.includes('--help')) {
  console.log('Usage: node scripts/touch_check.mjs [folder for screenshots]\nFails if anything cannot be done by touch.');
  process.exit(0);
}
const folder = process.argv[2];
if (folder) await mkdir(folder, { recursive: true });
const problems = [];
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail === '' ? '' : ` (${detail})`}`);
  if (!ok) problems.push(name);
};

const session = await openWorldSession({ width: 402, height: 874, page: '/?storyTest=1&release=1', ready: 'ucsdStory' });
const { send, evaluate } = session;

let size = { width: 402, height: 874 };
async function hold(width, height, insets) {
  size = { width, height };
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 3, mobile: true, screenWidth: width, screenHeight: height });
  await send('Emulation.setSafeAreaInsetsOverride', { insets }).catch((error) => console.log('No safe areas:', error.message));
  await delay(400);
}
const PORTRAIT = [402, 874, { top: 59, bottom: 34, left: 0, right: 0 }], LANDSCAPE = [874, 402, { top: 0, bottom: 21, left: 59, right: 59 }];

const fingers = new Map();
async function touch(type, id, x, y) {
  if (type === 'touchEnd') fingers.delete(id); else fingers.set(id, { x, y, id });
  // An end event lifts every finger. One finger of several is lifted by a move that leaves it out.
  if (type === 'touchEnd' && fingers.size) type = 'touchMove';
  await send('Input.dispatchTouchEvent', { type, touchPoints: [...fingers.values()] });
}
async function slide(id, from, to, steps = 12, ms = 16) {
  for (let i = 1; i <= steps; i++) {
    await touch('touchMove', id, from[0] + (to[0] - from[0]) * i / steps, from[1] + (to[1] - from[1]) * i / steps);
    await delay(ms);
  }
}
const shoot = async (name) => {
  if (!folder) return;
  await delay(250);
  const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 }, 120_000);
  await writeFile(path.join(folder, `${name}.jpg`), Buffer.from(data, 'base64'));
};
/** Middle of an element that a finger can really reach, or an error naming what covers it. */
/** Panels take a moment to slide in, and labels to change, so a target gets a second to be there. */
async function reach(selector, text = '') {
  for (const end = Date.now() + 1000; ; await delay(100)) {
    try { return await spotOf(selector, text); } catch (error) { if (Date.now() > end) throw error; }
  }
}
async function spotOf(selector, text) {
  const spot = await evaluate(`(() => {
    const all = [...document.querySelectorAll(${JSON.stringify(selector)})].filter((one) => one.getClientRects().length && one.textContent.includes(${JSON.stringify(text)}));
    if (!all.length) return { missing: true };
    const box = all[0].getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + box.height / 2, top = document.elementFromPoint(x, y);
    return { x, y, width: box.width, height: box.height, covered: all[0].contains(top) ? '' : top ? top.id || top.className || top.tagName : 'outside the screen' };
  })()`);
  if (spot.missing) throw new Error(`Nothing to tap for ${selector} ${text}`);
  if (spot.covered !== '') throw new Error(`${selector} ${text} is covered by ${spot.covered}`);
  return spot;
}
async function tap(selector, text, ms = 60) {
  const { x, y } = await reach(selector, text);
  await touch('touchStart', 9, x, y);
  await delay(ms);
  await touch('touchEnd', 9);
  await delay(150);
}
const until = async (expression, ms = 20_000) => {
  for (const end = Date.now() + ms; Date.now() < end; await delay(100)) if (await evaluate(expression)) return true;
  return false;
};
const state = () => evaluate(`(() => { const { state, cameraController: c } = window.ucsdStory; return { ...state.position, mode: state.mode, vy: state.velocity.y, speed: Math.hypot(state.velocity.x, state.velocity.z), grounded: state.grounded, yaw: c.getYaw(), pitch: c.getPitch(), distance: c.getDistance() }; })()`);
const away = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const stick = async () => { const box = await evaluate(`(() => { const b = document.querySelector('.touch-stick').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`); return box; };
/** Every strip and button should lie inside the screen and clear of the others. */
const crowding = () => evaluate(`(() => {
  const names = ['.hud-roam h2 .tape', '.story-objective .tape', '.hud-radar', '.hud-menu button', '.touch-stick', '.touch-actions button', '.hud-gear', '.key-prompt.visible > span', '.story-prompt:not([hidden]) > span', '.ride-strip.visible', '.hud-toast.visible .tape'];
  const boxes = names.flatMap((name) => [...document.querySelectorAll(name)].filter((one) => one.getClientRects().length).map((one) => ({ name: name + ' ' + one.textContent.trim().slice(0, 20), box: one.getBoundingClientRect() })));
  const wrong = [];
  boxes.forEach(({ name, box }, i) => {
    if (box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1) wrong.push(name + ' leaves the screen');
    for (const other of boxes.slice(i + 1)) if (Math.min(box.right, other.box.right) - Math.max(box.left, other.box.left) > 3 && Math.min(box.bottom, other.box.bottom) - Math.max(box.top, other.box.top) > 5) wrong.push(name + ' meets ' + other.name);
  });
  return wrong;
})()`);
const tidy = async (name) => { const wrong = await crowding(); check(`layout: ${name}`, wrong.length === 0, wrong.join('; ')); await shoot(name); };

async function reload() {
  await session.request({ op: 'reload' });
  if (!await until(`(() => { const s = document.querySelector('.ucsd-start'); return s && !s.inert; })()`, 120_000)) throw new Error('The start screen never came.');
  await delay(1500);
}

async function run() {
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await hold(...PORTRAIT);
  await evaluate('localStorage.clear()');
  await reload();
  const { level } = await evaluate(`({ level: document.querySelector('.ucsd-start-quality :checked').value })`);
  check('a phone starts with Light graphics', level === 'light', level);

  for (const [name, view] of [['start-portrait', PORTRAIT], ['start-landscape', LANDSCAPE], ['start-small', [320, 568, { top: 20, bottom: 0, left: 0, right: 0 }]], ['start-tablet', [820, 1180, { top: 24, bottom: 20, left: 0, right: 0 }]]]) {
    await hold(...view);
    const hidden = await evaluate(`[...document.querySelectorAll('.ucsd-start-quality > p, .ucsd-start-quality label, .ucsd-start-actions button')].filter((one) => { one.scrollIntoView({ block: 'nearest' }); const b = one.getBoundingClientRect(), at = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !one.contains(at); }).map((one) => one.textContent.trim())`);
    check(`${name}: everything can be seen and tapped`, hidden.length === 0, hidden.join(', '));
    await shoot(name);
  }
  await hold(...PORTRAIT);
  await tap('.ucsd-start-controls');
  await shoot('start-controls');
  check('help names touch, not keys', await evaluate(`(() => { const t = document.querySelector('.ucsd-start-help').innerText; return t.includes('left thumb') && !t.includes('Shift'); })()`));
  await tap('.ucsd-start-help .button');
  await tap('[data-start="roam"]');
  await until(`!document.querySelector('.ucsd-start')`);
  await delay(5500);

  // ---- Moving and looking ----
  const base = await stick();
  let before = await state();
  await touch('touchStart', 1, ...base);
  await slide(1, base, [base[0], base[1] - 50]);
  await delay(1500);
  let after = await state();
  check('the stick moves the player', away(before, after) > 3, `${away(before, after).toFixed(1)} m`);
  check('forward is where the camera looks', (before.x - after.x) * Math.sin(before.yaw) + (before.z - after.z) * Math.cos(before.yaw) > 2.5);
  // The second finger looks while the first still walks.
  before = after;
  await touch('touchStart', 2, 330, 400);
  await slide(2, [330, 400], [230, 370]);
  after = await state();
  check('a second finger turns the camera while walking', Math.abs(after.yaw - before.yaw) > 0.4 && after.pitch < before.pitch - 0.1 && away(before, after) > 0.3, `yaw ${(after.yaw - before.yaw).toFixed(2)}, ${away(before, after).toFixed(1)} m`);
  await touch('touchEnd', 2);
  const walking = (await state()).speed;
  const fast = await reach('.touch-actions button', 'Sprint');
  await touch('touchStart', 3, fast.x, fast.y);
  await touch('touchEnd', 3);
  await delay(1500);
  after = await state();
  check('Sprint makes the player run', after.speed > walking + 1.5, `${walking.toFixed(1)} to ${after.speed.toFixed(1)} m/s`);
  await reach('.hud-gears button[data-mode="skateboard"]');
  // DevTools cannot lift one finger of several, and Chrome sends no click for a second finger, so only its lift is made up.
  await evaluate(`document.querySelector('.hud-gears button[data-mode="skateboard"]').dispatchEvent(new PointerEvent('pointerup', { pointerId: 999, pointerType: 'touch', isPrimary: false, bubbles: true }))`);
  check('ways of moving change while walking', await until(`window.ucsdStory.player.getState().mode === 'skateboard'`, 2000));
  await evaluate(`window.ucsdStory.player.setLocomotionMode('foot')`);
  await until(`document.querySelector('.touch-actions .main').textContent === 'Jump'`, 2000);
  const jump = await reach('.touch-actions button', 'Jump');
  await touch('touchStart', 4, jump.x, jump.y);
  await delay(120);
  after = await state();
  await touch('touchEnd', 4);
  check('Jump leaves the ground', !after.grounded);
  await touch('touchEnd', 1);
  await delay(1200);
  check('letting go stops the player', (await state()).speed < 0.2);
  before = await state();
  await touch('touchStart', 1, 260, 300);
  await touch('touchStart', 2, 300, 420);
  await slide(2, [300, 420], [300, 340]);
  check('a pinch moves the camera away', (await state()).distance > before.distance + 0.5);
  await touch('touchEnd', 1);
  await touch('touchEnd', 2);
  check('the page neither zoomed, scrolled nor selected', await evaluate(`visualViewport.scale === 1 && scrollY === 0 && !String(getSelection())`));

  // ---- Ways of moving ----
  for (const mode of ['skateboard', 'scooter', 'jetpack']) {
    await tap(`.hud-gear[data-mode="${mode}"]`);
    check(`tapping a picture picks the ${mode}`, (await state()).mode === mode);
  }
  const up = await reach('.touch-actions button', 'Up');
  before = await state();
  await touch('touchStart', 5, up.x, up.y);
  await delay(1500);
  await touch('touchEnd', 5);
  after = await state();
  check('Up lifts the jetpack', after.y > before.y + 8, `${(after.y - before.y).toFixed(1)} m`);
  await tidy('jetpack-portrait');
  const sink = await reach('.touch-actions button', 'Down');
  await touch('touchStart', 5, sink.x, sink.y);
  await delay(900);
  await touch('touchEnd', 5);
  check('Down lowers it', (await state()).y < after.y - 3);
  await hold(...LANDSCAPE);
  await tidy('jetpack-landscape');
  await tap('.hud-gear[data-mode="foot"]');
  await delay(3500);
  const wide = await stick();
  before = await state();
  await touch('touchStart', 1, ...wide);
  await slide(1, wide, [wide[0] + 45, wide[1]]);
  await delay(900);
  await touch('touchEnd', 1);
  check('the stick works sideways too', away(before, await state()) > 1.5);

  // ---- People ----
  const meet = async () => {
    for (let i = 0; i < 40; i++) {
      await evaluate(`(() => { const s = window.ucsdStory, p = s.traffic.getPedestrians?.() ?? []; const near = s.traffic.findNearestPedestrian(s.state.position, 60); const one = near ?? p[0]; if (one) s.player.teleportTo({ x: one.position.x + 1.1, y: one.position.y, z: one.position.z }, true, s.colliders); })()`);
      if (await until(`document.querySelector('#hud-npc-prompt').classList.contains('visible')`, 700)) return true;
    }
    return false;
  };
  check('walking up to someone offers a talk', await meet());
  await tidy('talk-prompt-landscape');
  await tap('#hud-npc-prompt > span', 'Talk to').catch((error) => check('talk prompt', false, error.message));
  check('tapping it opens the talk', await until(`document.querySelector('#hud-npc-modal').classList.contains('open')`, 3000));
  await delay(1200);
  await shoot('talk-landscape');
  await hold(...PORTRAIT);
  await tap('#hud-npc-speech');
  await tap('#hud-npc-quick-prompts button');
  check('a reply is answered', await until(`document.querySelector('#hud-npc-you-echo').textContent.startsWith('You:')`, 8000));
  await delay(1200);
  await shoot('talk-portrait');
  await tap('#hud-npc-close-btn');
  check('Leave ends it', !await evaluate(`document.querySelector('#hud-npc-modal').classList.contains('open')`));
  await meet();
  await tidy('talk-prompt-portrait');
  await tap('#hud-npc-prompt > span', 'Dap up').catch((error) => check('dap prompt', false, error.message));
  check('Dap up answers', await until(`document.querySelector('#hud-toast').classList.contains('visible')`, 3000));

  // ---- Map and controls ----
  await tap('#hud-radar');
  check('the small map opens the large one', await until(`document.querySelector('.hud-map-backdrop').open`, 5000));
  await delay(700);
  await shoot('map-portrait');
  await hold(...LANDSCAPE);
  await shoot('map-landscape');
  await hold(...PORTRAIT);
  const canvas = await reach('#hud-map-canvas');
  const readout = `document.querySelector('#hud-map-canvas').toDataURL().length`;
  const drawnBefore = await evaluate(readout);
  await touch('touchStart', 1, canvas.x - 30, canvas.y);
  await touch('touchStart', 2, canvas.x + 30, canvas.y);
  await slide(2, [canvas.x + 30, canvas.y], [canvas.x + 130, canvas.y]);
  await touch('touchEnd', 2);
  await touch('touchEnd', 1);
  await delay(300);
  check('a pinch zooms the map', await evaluate(readout) !== drawnBefore);
  await touch('touchStart', 1, canvas.x + 40, canvas.y + 40);
  await touch('touchEnd', 1);
  await delay(300);
  before = await state();
  await tap('#hud-map-btn-fast-travel');
  await delay(500);
  check('fast travel works', away(before, await state()) > 5 && !await evaluate(`document.querySelector('.hud-map-backdrop').open`));
  await tap('#hud-help-open');
  await delay(400);
  await shoot('controls-portrait');
  const camera = (await state()).distance;
  await tap('[data-press="KeyC"]');
  await delay(300);
  check('a settings button in Controls acts', (await state()).distance !== camera && !await evaluate(`document.querySelector('#hud-help-modal').open`));

  // ---- Riding ----
  const boarded = await (async () => {
    for (let i = 0; i < 240; i++) {
      const at = await evaluate(`(() => { const s = window.ucsdStory; for (const v of s.traffic.transit.vehicles) { if (!v.line.loop || v.halted === null || v.halted > 4 || v.doors < 0.9) continue; const one = v.sections[0], p = one.group.localToWorld(new one.group.position.constructor(-one.body.half.x - 1.0, 0.4, one.doors[0])); s.player.teleportTo({ x: p.x, y: p.y, z: p.z }, true, s.colliders); return true; } return false; })()`).catch((error) => { throw new Error(`transit: ${error.message}`); });
      if (at && await until(`[...document.querySelectorAll('.hud-prompts .key-prompt.visible')].some((p) => p.textContent.includes('Get on'))`, 1500)) return true;
      await delay(250);
    }
    return false;
  })();
  check('a bus offers a ride', boarded);
  if (boarded) {
    await tap('.key-prompt.visible > span', 'Get on');
    check('tapping gets on', await until(`document.querySelector('.hud-root').classList.contains('riding')`, 2000));
    await delay(600);
    before = await state();
    await touch('touchStart', 1, 100, 400);
    await slide(1, [100, 400], [220, 400]);
    await touch('touchEnd', 1);
    check('looking around works from the seat', Math.abs((await state()).yaw - before.yaw) > 0.3);
    await tidy('ride-portrait');
    await hold(...LANDSCAPE);
    await tidy('ride-landscape');
    await hold(...PORTRAIT);
    await tap('.key-prompt.visible > span', 'Look from outside');
    check('the outside view works', await until(`document.querySelector('.hud-prompts').textContent.includes('Sit inside')`, 2000));
    const off = await evaluate(`/Get off here|Request|Get off at/.exec(document.querySelector('.hud-prompts').textContent)?.[0]`);
    await tap('.key-prompt.visible > span', off);
    check('getting off works', await until(`!document.querySelector('.hud-root').classList.contains('riding')`, 150_000));
  }

  // ---- The arena ----
  await evaluate(`(() => { const s = window.ucsdStory, d = s.world.portals.find((p) => p.spec.status === 'ready'); const yaw = d.worldYawRad; s.player.teleportTo({ x: d.worldPos.x + Math.sin(yaw) * 1.5, y: d.worldPos.y, z: d.worldPos.z + Math.cos(yaw) * 1.5 }, true, s.colliders); })()`);
  await until(`document.querySelector('#hud-portal-prompt').classList.contains('visible')`, 4000);
  await tidy('door-portrait');
  await tap('#hud-portal-prompt > span');
  check('the door opens the arena', await until(`window.ucsdStory.state.position.y > 90`, 30_000));
  await delay(1500);
  await shoot('arena-portrait');
  await hold(...LANDSCAPE);
  await shoot('arena-landscape');
  await hold(...PORTRAIT);
  check('the way out is offered at the entrance', await until(`document.querySelector('#hud-portal-prompt').classList.contains('visible')`, 4000));
  await tap('#hud-portal-prompt > span');
  check('and leads outside', await until(`window.ucsdStory.state.position.y < 60`, 10_000));

  // ---- Story ----
  await reload();
  await tap('[data-start="story"]');
  check('the story opens with a title card', await until(`!!document.querySelector('.story-card') && !document.querySelector('.story-card').hidden`, 5000));
  await delay(900);
  await shoot('story-card');
  await touch('touchStart', 1, 200, 500);
  await touch('touchEnd', 1);
  let spoken = 0;
  for (let i = 0; i < 400; i++) {
    const view = await evaluate('window.ucsdStory.guide()');
    if (view.phase === 'play' && view.do && view.do !== 'talk') break;
    if (view.phase === 'play' && view.prompts.includes('E')) { await tap('.story-prompt > span'); continue; }
    if (view.phase === 'play') {
      if (view.far > 3) { await evaluate(`(() => { const s = window.ucsdStory, m = s.engine.markers()[0].at; s.player.teleportTo({ x: m.x + 1.4, y: m.y, z: m.z }, true, s.colliders); })()`); }
      await delay(400);
      if (spoken && view.prompts.length === 0 && i > 300) break;
      if (view.prompts.includes('E') && spoken === 0) await tidy('story-prompt');
      continue;
    }
    if (view.phase === 'card') { await delay(500); await touch('touchStart', 1, 200, 500); await touch('touchEnd', 1); continue; }
    if (view.choices) {
      await delay(350);
      if (spoken < 1000) { spoken += 1000; await shoot('story-choices'); await hold(...LANDSCAPE); await shoot('story-choices-landscape'); await hold(...PORTRAIT); }
      await tap('.story-choices button');
    } else {
      await tap('.story-dialogue .talk-line');
      if (spoken++ === 1) await shoot('story-line');
    }
  }
  check('conversations can be read and answered by touch', spoken > 1002, `${spoken % 1000} taps`);
  await delay(1500);
  await tidy('story-play');
  await tap('.hud-menu button', 'Journal');
  await delay(400);
  await shoot('journal');
  await tap('.story-close');
  check('the journal opens and closes', await evaluate(`!document.querySelector('.story-journal').open`));

  // The phone camera is a step of its own.
  const photo = await evaluate(`(() => { const s = window.ucsdStory; for (const q of s.script.quests) for (const step of q.steps) if (step.do === 'photo') { s.jump(q.id, step.id); const at = s.places.get(step.from); s.player.teleportTo(at, false, s.colliders); return q.id; } return null; })()`);
  if (photo) {
    for (let i = 0; i < 12 && await evaluate(`window.ucsdStory.guide().phase !== 'play'`); i++) { await delay(600); await touch('touchStart', 1, 200, 700); await touch('touchEnd', 1); }
    await until(`document.querySelector('.story-prompt').textContent.includes('Raise your camera') && !document.querySelector('.story-prompt').hidden`, 5000);
    await tap('.story-prompt > span', 'Raise your camera');
    check('the phone camera comes up', await until('window.ucsdStory.engine.isCameraUp()', 3000));
    before = await state();
    await touch('touchStart', 1, 100, 600);
    await slide(1, [100, 600], [180, 600]);
    await touch('touchEnd', 1);
    check('and is aimed by dragging', Math.abs((await state()).yaw - before.yaw) > 0.2);
    await shoot('camera-portrait');
    await tap('.story-prompt > span', 'Put it away');
    check('and goes away again', await until('!window.ucsdStory.engine.isCameraUp()', 3000));
  }

  // ---- Back to keys ----
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyW', key: 'w', windowsVirtualKeyCode: 87 });
  check('a keyboard brings back the usual interface', await evaluate(`!document.documentElement.classList.contains('touch') && getComputedStyle(document.querySelector('.touch-actions')).display === 'none'`) !== false);
}

try {
  await run();
} catch (error) {
  await shoot('failed').catch(() => {});
  check(`the run finished: ${error.message}`, false);
} finally {
  await session.close();
}
console.log(problems.length ? `${problems.length} problems` : 'All of it works by touch.');
process.exitCode = problems.length ? 1 : 0;
