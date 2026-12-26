#!/usr/bin/env node
// Plays the story in a real browser. See docs/story.md.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { openWorldSession } from './world_live.mjs';

const USAGE = `Usage: node scripts/story_playtest.mjs [check ...] [--out <report.json>]
Checks: places, trips, saves, keys, air, quiet, both. All of them run by default.
  places  every person and target stands on clear, drawn ground
  trips   every journey a quest asks for can be walked with the player's physics
  saves   damaged and old saves are refused or repaired
  keys    act one in real time, with real key and mouse events and every frame drawn
  air     the whole main story, ending on air
  quiet   the main story and every side quest, failing each timed and stealth step once first
  both    the main story to the third ending, reloading the save at every step`;

const HOUR = 3_600_000;
const PLAYS = {
  air: { prefer: ['Play it tomorrow'] },
  quiet: { prefer: ['It’s hers. We give it to her', 'I dropped a contact lens'], failFirst: true, sides: 'all' },
  both: { prefer: ['We ask her first', 'I know, and I can’t tell you'], reload: true },
};

const args = process.argv.slice(2);
if (args.includes('--help')) {
  console.log(USAGE);
  process.exit(0);
}
const outAt = args.indexOf('--out');
const out = outAt < 0 ? null : args.splice(outAt, 2)[1];
const checks = args.length ? args : ['places', 'trips', 'saves', 'keys', 'air', 'quiet', 'both'];
const unknown = checks.filter((check) => !['places', 'trips', 'saves', 'keys', ...Object.keys(PLAYS)].includes(check));
if (unknown.length) throw new Error(`Unknown check: ${unknown.join(', ')}\n${USAGE}`);

const results = {};
const problems = [];
const session = await openWorldSession({ width: 1280, height: 720, page: '/?storyTest=1', ready: 'ucsdStory' });
const run = (call, ms = HOUR) => session.evaluate(`window.ucsdStory.${call}`, ms);

/** Loads the page afresh and starts a new story from the start screen, over the last one if there is a save. */
async function newGame() {
  await session.request({ op: 'reload' });
  await session.evaluate(`new Promise((done) => { const wait = () => {
    const screen = document.querySelector('.ucsd-start');
    if (!screen || screen.inert) return setTimeout(wait, 100);
    const over = screen.querySelector('[data-start="new"]');
    (over ?? screen.querySelector('[data-start="story"]')).click();
    if (over) screen.querySelector('.ucsd-start-confirm [value="new"]').click();
    setTimeout(() => done(true), 200);
  }; wait(); })`, 120_000);
}

const KEYS = { Enter: ['Enter', 13, '\r'], KeyW: ['w', 87, 'w'], KeyE: ['e', 69, 'e'], KeyN: ['n', 78, 'n'], ShiftLeft: ['Shift', 16], Digit1: ['1', 49, '1'], Digit2: ['2', 50, '2'] };
const down = new Set();
async function setKey(code, on) {
  if (on === down.has(code)) return;
  if (on) down.add(code); else down.delete(code);
  const [key, windowsVirtualKeyCode, text] = KEYS[code];
  await session.send('Input.dispatchKeyEvent', { type: on ? 'keyDown' : 'keyUp', code, key, windowsVirtualKeyCode, ...(on && text && { text }) });
}
const press = async (code) => { await setKey(code, true); await delay(60); await setKey(code, false); };

/** Turns the camera by dragging with the right button, as a player without pointer lock would. */
async function drag(turn) {
  const dx = Math.max(-420, Math.min(420, Math.round(-turn / 0.00384)));
  const at = { x: 640, y: 330, button: 'right', clickCount: 1 };
  await session.send('Input.dispatchMouseEvent', { ...at, type: 'mousePressed', buttons: 2 });
  await session.send('Input.dispatchMouseEvent', { ...at, type: 'mouseMoved', x: at.x + dx, buttons: 2 });
  await session.send('Input.dispatchMouseEvent', { ...at, type: 'mouseReleased', x: at.x + dx, buttons: 0 });
}

/** Plays act one the slow way. */
async function playByHand() {
  const started = Date.now();
  const log = [];
  let where = '', since = Date.now(), lastPlan = since, best = Infinity;
  while (Date.now() - started < 25 * 60_000) {
    const view = await run('guide()', 60_000);
    if (view.quest === 'two_fences') return { log, minutes: (Date.now() - started) / 60_000 };
    if (`${view.quest}/${view.step}` !== where) {
      where = `${view.quest}/${view.step}`;
      log.push({ where, at: Math.round((Date.now() - started) / 1000) });
      console.log(`  ${log.at(-1).at} s: ${where}`);
      since = Date.now();
      best = Infinity;
    }
    if (Date.now() - since > 90_000) throw new Error(`${where} made no progress for 90 seconds: ${JSON.stringify(view)}`);
    if (view.phase !== 'play') {
      await setKey('KeyW', false);
      await setKey('ShiftLeft', false);
      if (view.choices) {
        if (!view.focused) throw new Error('The replies did not take the keyboard focus.');
        await delay(350);
        // Pick with Enter on the focused reply and with number keys, turn about.
        await press(log.length % 2 ? 'Enter' : 'Digit2');
      } else await press('Enter');
      await delay(view.phase === 'card' ? 500 : 90);
      continue;
    }
    if (view.do === 'run' && view.mode !== view.ride) { await press('Digit2'); await delay(200); continue; }
    if (view.do !== 'run' && view.mode !== 'foot') { await press('Digit1'); await delay(200); continue; }
    if (view.prompts.includes('E') && (view.do === 'run' || view.far < 3.3)) { await setKey('KeyW', false); await press('KeyE'); await delay(150); continue; }
    if (view.prompts.includes('N')) { await setKey('KeyW', false); await press('KeyN'); await delay(200); continue; }
    if (Math.abs(view.turn) > 0.05) await drag(view.turn);
    await setKey('KeyW', view.far > 1.2 && Math.abs(view.turn) < 0.9);
    await setKey('ShiftLeft', view.left > 7 && Math.abs(view.turn) < 0.3);
    if (view.far < best - 0.5) {
      best = view.far;
      since = lastPlan = Date.now();
    } else if (view.far > 1.5 && Date.now() - lastPlan > 12_000) {
      await run('replan()');
      lastPlan = Date.now();
    }
  }
  throw new Error('Act one took too long.');
}

try {
  if (checks.includes('places')) {
    results.places = await run('placement()');
    const covered = results.places.filter((place) => place.covered).map(({ id, covered }) => `${id} (${covered})`);
    if (covered.length) console.log(`under a roof, worth a look: ${covered.join(', ')}`);
    for (const { id, x, z, issues } of results.places) if (issues.length) problems.push(`place ${id} (${x}, ${z}): ${issues.join('; ')}`);
    console.log(`places: ${results.places.length} checked, ${results.places.filter(({ issues }) => issues.length).length} with problems`);
  }
  if (checks.includes('trips')) {
    results.trips = await run('reachability()');
    for (const { from, to, metres, reached, why } of results.trips) if (!reached) problems.push(`trip ${from} to ${to} (${metres} m): ${why}`);
    console.log(`trips: ${results.trips.length} walked, ${results.trips.filter(({ reached }) => !reached).length} failed`);
  }
  if (checks.includes('saves')) {
    const story = { flags: { a: 1, b: {} }, done: ['move_in', 7], active: { roommates: { step: 'gone' }, nothing: 3 }, tracked: 'roommates' };
    const player = { x: 1, y: 2, z: 3, gpa: 99, mode: 'horse' };
    const read = (text) => run(`parseSave(${JSON.stringify(text)})`);
    results.saves = {
      refused: await Promise.all(['', 'nonsense', '[]', 'null', '{"version":0}', '{"version":1}', JSON.stringify({ version: 1, player: { x: null }, story })].map(read)),
      repaired: await read(JSON.stringify({ version: 1, player, story, checkpoint: 'x' })),
    };
    const { refused, repaired } = results.saves;
    if (refused.some((save) => save !== null)) problems.push('a damaged save was accepted');
    if (!repaired || repaired.player.gpa !== 4 || repaired.player.mode !== 'foot' || 'b' in repaired.story.flags ||
        repaired.story.done.length !== 1 || 'checkpoint' in repaired) problems.push(`a partly damaged save was not repaired: ${JSON.stringify(repaired)}`);
    console.log('saves: checked');
  }
  if (checks.includes('keys')) {
    await session.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await newGame();
    try {
      results.keys = await playByHand();
      console.log(`keys: act one played in ${results.keys.minutes.toFixed(1)} minutes with real input`);
    } catch (error) {
      problems.push(`keys: ${error.message}`);
      if (out) await writeFile(`${out}.png`, Buffer.from((await session.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    }
    for (const code of [...down]) await setKey(code, false);
  }
  for (const [name, { sides, ...options }] of Object.entries(PLAYS)) {
    if (!checks.includes(name)) continue;
    await newGame();
    const all = await run('script.quests.filter(({ kind }) => kind === "side").map(({ id }) => id)');
    const main = await run('script.quests.filter(({ kind }) => kind === "main").map(({ id }) => id)');
    const result = await run(`play(${JSON.stringify({ ...options, sides: sides ? all : [] })})`);
    results[name] = result;
    if (result.error) problems.push(`${name}: ${result.error}`);
    else {
      const ending = result.events.find((event) => event.startsWith('ending: '))?.slice(8);
      if (ending !== name) problems.push(`${name}: finished with the ending “${ending}”`);
      // The finale only counts as done once its ending screen is closed.
      const open = new Set([...Object.keys(result.story.active), ...result.story.done]);
      const variants = ['on_the_air', 'low_water', 'two_mics'];
      const missed = [...main.filter((id) => !variants.includes(id)), ...(sides ? all : [])].filter((id) => !open.has(id));
      if (missed.length) problems.push(`${name}: never played ${missed.join(', ')}`);
      if (variants.filter((id) => open.has(id)).length !== 1) problems.push(`${name}: expected exactly one final quest`);
    }
    const minutes = result.report.reduce((sum, { seconds, talkSeconds }) => sum + seconds + talkSeconds, 0) / 60;
    const fails = result.report.reduce((sum, step) => sum + step.fails, 0);
    console.log(`${name}: ${result.report.length} steps, about ${Math.round(minutes)} minutes, ${fails} failures retried${result.error ? `, stopped at ${result.error}` : ''}`);
  }
} finally {
  await session.close();
}

if (out) {
  await mkdir(path.dirname(path.resolve(out)), { recursive: true });
  await writeFile(out, `${JSON.stringify(results, null, 2)}\n`);
}
for (const problem of problems) console.log(`  ${problem}`);
console.log(problems.length ? `${problems.length} problems` : 'Story checks passed.');
process.exitCode = problems.length ? 1 : 0;
