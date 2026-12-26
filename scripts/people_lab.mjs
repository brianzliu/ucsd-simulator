#!/usr/bin/env node
/**
 * Measures and films people in the real campus.
 *
 *   node scripts/people_lab.mjs measure [--seconds 60]     foot slide, foot height, contacts and frame time
 *   node scripts/people_lab.mjs stairs                     the real campus stairs only
 *   node scripts/people_lab.mjs film <out-dir>             contact sheets of the player and passers-by
 *   node scripts/people_lab.mjs run <out-dir> <jobs.json>  [[name, command], ...] for src/dev/peopleLab.ts
 *
 * Both also climb real stairs: see `campusFlights` in src/dev/climb.ts.
 *
 * Slide is how far the lowest sole point drifts while that foot bears weight. Overlap counts pairs closer than
 * 45 cm, and walls count people within 15 cm of a collider at body height, both sampled five times a second.
 */
import fs from 'node:fs';
import path from 'node:path';
import { openWorldSession } from './world_live.mjs';

const PLACES = {
  library_walk: { x: 6.5, z: 75, eye: [6.5, 3, 81], target: [6.5, 1.6, 40] },
  ridge_walk: { x: -285, z: -260, eye: [-285, 3, -254], target: [-285, 1.6, -300] },
};
const STAIRS = ['marshall_market', 'marshall_grand_stair', 'geisel_library_walk', 'price_center_stairs'];
const W = ['KeyW'], SPRINT = ['KeyW', 'ShiftLeft'];
const PLAYER_SCRIPT = [
  { name: 'walk', keys: W, seconds: 14 }, { name: 'sprint', keys: SPRINT, seconds: 4 }, { name: 'stop', keys: [], seconds: 2 },
  { name: 'turns', keys: ['KeyA'], seconds: 3 }, { name: 'back', keys: ['KeyS'], seconds: 14 },
];

const climb = (extra) => ({ op: 'climb', seconds: 1.2, bearings: [90, 0, 160], ...extra });
const film = (extra) => ({ op: 'film', seconds: 1.1, ...extra });
const FILM_JOBS = [
  ['portraits', { op: 'portraits', ids: ['player', 'ped_22', 'ped_11', 'ped_14'] }],
  ['place', { op: 'place', x: 6.5, z: 140, yaw: Math.PI }],
  ['settle', { op: 'run', keys: W, seconds: 2 }],
  ['walk', film({ keys: W })],
  ['sprint_up', { op: 'run', keys: SPRINT, seconds: 1 }],
  ['sprint', film({ keys: SPRINT, seconds: 0.66 })],
  ['stop', film({ keys: [], seconds: 0.9 })],
  ['turn_left', film({ keys: ['KeyA'], seconds: 0.8 })],
  ['turn_around', film({ keys: ['KeyD'], seconds: 0.8 })],
  ['rest', { op: 'run', seconds: 1 }],
  ['jump', film({ keys: ['Space'], seconds: 1.4 })],
  ['passer_by', film({ id: 'ped_11' })],
  ...['marshall_market', 'geisel_library_walk', 'price_center_stairs'].flatMap((flight) => [
    [`${flight}_up`, climb({ flight, film: 2.6 })], [`${flight}_down`, climb({ flight, down: true, film: 2.6 })],
    [`${flight}_run`, climb({ flight, keys: SPRINT, film: 3.2 })],
    [`${flight}_walker_up`, climb({ flight, who: 'climber', film: 2.6 })], [`${flight}_walker_down`, climb({ flight, who: 'climber', down: true, film: 2.6 })],
  ]),
];

function measureJobs(seconds) {
  const jobs = [];
  for (const [name, view] of Object.entries(PLACES)) jobs.push([`frame ${name}`, { op: 'perf', ...view }]);
  for (const [name, { x, z }] of Object.entries(PLACES)) jobs.push([`crowd ${name}`, { op: 'crowd', x, z, seconds }]);
  jobs.push(['heights', { op: 'heights', seconds }]);
  jobs.push(['player', { op: 'playerGait', x: 6.5, z: 140, script: PLAYER_SCRIPT }]);
  return [...jobs, ...stairJobs()];
}

function stairJobs() {
  const jobs = [];
  for (const flight of STAIRS) {
    for (const down of [false, true]) {
      const way = down ? 'down' : 'up';
      jobs.push([`${flight} ${way} player`, { op: 'climb', flight, down }], [`${flight} ${way} sprint`, { op: 'climb', flight, down, keys: SPRINT }]);
      jobs.push([`${flight} ${way} passer-by`, { op: 'climb', flight, down, who: 'climber' }]);
    }
  }
  return jobs;
}

const [mode = 'measure', out, file] = process.argv.slice(2);
const at = process.argv.indexOf('--seconds');
const jobs = mode === 'film' ? FILM_JOBS : mode === 'stairs' ? stairJobs() : mode === 'run' ? JSON.parse(fs.readFileSync(file, 'utf8')) : measureJobs(at > 0 ? Number(process.argv[at + 1]) : 60);
const films = mode === 'film' || mode === 'run';
if (films && !out) throw new Error('Name an output directory.');
if (films) fs.mkdirSync(out, { recursive: true });

const session = await openWorldSession({ page: '/src/dev/people-lab.html' });
try {
  for (const [name, command] of jobs) {
    const result = await session.request(command);
    if (result?.image) {
      fs.writeFileSync(path.join(out, `${name}.jpg`), Buffer.from(result.image.split(',')[1], 'base64'));
      console.log(path.join(out, `${name}.jpg`));
      delete result.image;
    }
    console.log(name, JSON.stringify(result));
  }
} finally {
  await session.close();
}
