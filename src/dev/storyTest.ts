import * as THREE from 'three';
import type { FollowCameraController } from '../game/camera';
import { raycastCameraObstruction, resolvePlayerPhysics, STEP_UP_HEIGHT } from '../game/physics';
import type { StudentController } from '../game/player';
import type { CastId } from '../game/story/cast';
import type { StoryDirector } from '../game/story/director';
import type { StoryEvent } from '../game/story/engine';
import { findPath } from '../game/story/pathfind';
import { isClear, standingHeight } from '../game/story/placement';
import { PLACES, type PlaceId } from '../game/story/places';
import { SCRIPT } from '../game/story/quests';
import { loadSave, parseSave } from '../game/story/save';
import type { Step } from '../game/story/types';
import type { CampusTrafficManager } from '../game/traffic';
import type { LocomotionMode } from '../types/game';
import type { WorldCoord } from '../types/world';
import type { StartCamera } from '../ui/startCamera';
import type { BuiltUcsdWorld } from '../world/worldBuilder';

interface StoryTestOptions {
  world: BuiltUcsdWorld;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  startCamera: StartCamera;
  player: StudentController;
  cameraController: FollowCameraController;
  traffic: CampusTrafficManager;
  director: StoryDirector;
  /** One frame of the real game loop. */
  simulate(dt: number): void;
  draw(dt: number): void;
  freeze(on: boolean): void;
}

interface PlayOptions {
  /** Replies are chosen by the first of these that appears in the text, otherwise the first one. */
  prefer?: string[];
  /** Quests to take from their givers when they appear. */
  sides?: string[];
  /** Fail each timed, tailing and sneaking step once before doing it properly. */
  failFirst?: boolean;
  /** Save, throw the state away and load it again on entering every step. */
  reload?: boolean;
  /** Stop once this quest is finished. */
  until?: string;
}

interface StepReport {
  quest: string;
  step: string;
  do: string;
  seconds: number;
  talkSeconds: number;
  fails: number;
  note: string;
}

declare global {
  interface Window {
    ucsdStory?: ReturnType<typeof createStoryTest>;
  }
}

const DT = 1 / 30;
const READING_WORDS_PER_SECOND = 3.4;
const FAST_TRAVEL_OVER = 420;
const flat = (a: WorldCoord, b: WorldCoord) => Math.hypot(a.x - b.x, a.z - b.z);
const round = (value: number) => Math.round(value * 100) / 100;
const pause = () => new Promise((resolve) => { window.setTimeout(resolve, 0); });

function createStoryTest(options: StoryTestOptions) {
  const { world, scene, camera, player, cameraController, traffic, director, simulate, draw, freeze } = options;
  const { engine, places } = director;
  const { colliders } = world;
  const state = player.getState();
  const ids = Object.keys(PLACES) as PlaceId[];

  // ---- Placement ----

  const solid = (): THREE.Object3D[] => {
    const found: THREE.Object3D[] = [];
    world.group.traverseVisible((object) => {
      if (object instanceof THREE.Mesh && !/portal|beacon|ocean|water/iu.test(object.name)) found.push(object);
    });
    return found;
  };

  /**
   * Checks where every person and target stands: clear of colliders and planting, on the drawn ground,
   * and not inside anything that is drawn without a collider.
   */
  function placement() {
    const meshes = solid();
    const ray = new THREE.Raycaster();
    const heads = [0.35, 0.95, 1.55];
    return ids.map((id) => {
      const at = places.get(id);
      const source = PLACES[id] as { exact?: boolean };
      const issues: string[] = [];
      let covered = '';
      const exact = 'exact' in source && source.exact === true;
      if (!exact && !isClear(colliders, at.x, at.z, at.y)) issues.push('not clear');
      if (!exact) {
        ray.far = 0.5;
        const blocked = new Set<string>();
        for (const height of heads) {
          for (let i = 0; i < 8; i++) {
            const angle = i / 8 * Math.PI * 2;
            const out = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
            // Cast inwards as well, since faces only stop rays from the front.
            for (const [from, way] of [[0, 1], [0.5, -1]]) {
              ray.set(new THREE.Vector3(at.x, at.y + height, at.z).addScaledVector(out, from), out.clone().multiplyScalar(way));
              const hit = ray.intersectObjects(meshes, false)[0];
              if (hit) blocked.add(nameOf(hit.object));
            }
          }
        }
        // A room without its own colliders looks clear from inside, so look for a roof as well.
        ray.far = 60;
        ray.set(new THREE.Vector3(at.x, at.y + 1.9, at.z), new THREE.Vector3(0, 1, 0));
        const roof = ray.intersectObjects(meshes, false).find(({ object }) => /^building_|landmark/u.test(nameOf(object)));
        if (roof) covered = `${nameOf(roof.object)} at ${round(roof.distance + 1.9)} m`;
        if (blocked.size) issues.push(`touches ${[...blocked].join(', ')}`);
        ray.far = 3;
        ray.set(new THREE.Vector3(at.x, at.y + 1, at.z), new THREE.Vector3(0, -1, 0));
        const ground = ray.intersectObjects(meshes, false)[0];
        const gap = ground ? 1 - ground.distance : NaN;
        if (!(Math.abs(gap) < 0.12)) issues.push(`drawn ground is ${ground ? `${round(gap)} m off at ${nameOf(ground.object)}` : 'missing'}`);
      }
      return { id, x: round(at.x), y: round(at.y), z: round(at.z), exact, covered, issues };
    });
  }

  function nameOf(object: THREE.Object3D): string {
    for (let node: THREE.Object3D | null = object; node; node = node.parent) if (node.name) return node.name;
    return object.type;
  }

  /** Same contract as walkRoute, but follows the story's own path search. */
  function walk(from: WorldCoord, to: WorldCoord) {
    const path = findPath(colliders, from, to);
    if (!path) return { reached: false, why: 'no path' };
    const position = { ...from };
    let grounded = true, vertical = 0, length = 0;
    for (const goal of path.slice(1)) {
      let frames = Math.ceil(flat(position, goal) * 32) + 160;
      while (flat(position, goal) > 0.24 && frames-- > 0) {
        const left = flat(position, goal);
        const velocity = { x: (goal.x - position.x) / left * 3, y: vertical, z: (goal.z - position.z) / left * 3 };
        grounded = resolvePlayerPhysics(position, velocity, 1 / 60, grounded, colliders).grounded;
        vertical = velocity.y;
      }
      length += 1;
      if (flat(position, goal) > 0.4) return { reached: false, why: `stuck at ${round(position.x)}, ${round(position.z)}, leg ${length} of ${path.length - 1}` };
    }
    const drop = Math.abs(position.y - to.y);
    return drop > STEP_UP_HEIGHT + 0.15 ? { reached: false, why: `ends ${round(drop)} m off in height` } : { reached: true, why: '' };
  }

  /** Every trip the quests ask for, step by step, that is short enough to walk. */
  function journeys(): [PlaceId, PlaceId][] {
    const trips = new Map<string, [PlaceId, PlaceId]>();
    for (const quest of SCRIPT.quests) {
      let last: PlaceId | null = quest.giver?.at ?? null;
      const cast = new Map<CastId, PlaceId | null>();
      if (quest.giver) cast.set(quest.giver.who, quest.giver.at);
      for (const step of quest.steps) {
        for (const { who, at } of step.cast ?? []) cast.set(who, at);
        const stops: (PlaceId | null | undefined)[] =
          step.do === 'talk' ? [cast.get(step.who)] :
          step.do === 'look' ? step.spots.map(({ at }) => at) :
          step.do === 'run' || step.do === 'follow' ? [...step.route] :
          step.do === 'photo' ? [step.from] :
          step.do === 'sneak' ? [step.from, step.to] :
          'at' in step ? [step.at] : [];
        const patrols = step.do === 'sneak' ? step.guards.map(({ patrol }) => [...patrol, patrol[0]]) : [];
        for (const line of [[last, ...stops], ...patrols]) {
          for (let i = 1; i < line.length; i++) {
            const [from, to] = [line[i - 1], line[i]];
            if (!from || !to || from === to) continue;
            if (flat(places.get(from), places.get(to)) <= FAST_TRAVEL_OVER) trips.set(`${from}>${to}`, [from, to]);
          }
        }
        last = stops[stops.length - 1] ?? last;
      }
    }
    return [...trips.values()];
  }

  /** Walks each trip with the player's physics. */
  async function reachability(pairs = journeys()) {
    const results = [];
    for (const [from, to] of pairs) {
      const started = performance.now();
      results.push({ from, to, metres: Math.round(flat(places.get(from), places.get(to))), ...walk(places.get(from), places.get(to)), ms: Math.round(performance.now() - started) });
      await pause();
    }
    return results;
  }

  // ---- Playing ----

  const held = new Set<string>();
  const key = (type: 'keydown' | 'keyup', code: string) =>
    window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true }));
  const tap = (code: string) => { key('keydown', code); key('keyup', code); };
  const hold = (code: string, on: boolean) => {
    if (on === held.has(code)) return;
    if (on) held.add(code); else held.delete(code);
    key(on ? 'keydown' : 'keyup', code);
  };
  const letGo = () => { for (const code of [...held]) hold(code, false); };
  const element = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector);
  const isShown = (selector: string) => element(selector)?.hidden === false;

  let elapsed = 0;
  let talking = 0;
  let frames = 0;
  async function tick(): Promise<void> {
    simulate(DT);
    elapsed += DT;
    if (++frames % 240 === 0) await pause();
  }

  const paths = new Map<string, WorldCoord[] | null>();
  function route(to: WorldCoord): WorldCoord[] | null {
    const id = [state.position.x, state.position.z, to.x, to.z].map((v) => Math.round(v)).join();
    if (!paths.has(id)) paths.set(id, findPath(colliders, { ...state.position }, to));
    return paths.get(id)!;
  }

  function steer(goal: WorldCoord): void {
    // The player walks away from the camera, so put the camera on the far side.
    cameraController.setOrbitView(Math.atan2(state.position.x - goal.x, state.position.z - goal.z));
    hold('KeyW', true);
  }

  /** Runs to a point with the player's own controls. `keepOn` can end the trip early. */
  async function go(to: WorldCoord, within = 0.8, keepOn: () => boolean = () => true, sprint = true): Promise<void> {
    if (flat(state.position, to) > FAST_TRAVEL_OVER && !engine.restriction()) {
      const door = world.portals.map(({ worldPos }) => worldPos)
        .filter((at) => flat(at, to) > 12)
        .sort((a, b) => flat(a, to) - flat(b, to))
        .find((at) => findPath(colliders, { ...at, y: standingHeight(colliders, at.x, at.z, at.y) }, to));
      if (!door) throw new Error(`No entrance to fast travel to near ${round(to.x)}, ${round(to.z)}`);
      player.teleportTo({ ...door, y: standingHeight(colliders, door.x, door.z, door.y) });
      elapsed += 12;
    }
    // A mouse movement would end the camera's drift back from the last conversation. This does the same.
    cameraController.snapToTarget(state.position);
    let tries = 0;
    for (;;) {
      const path = route(to);
      if (!path) throw new Error(`No way from ${JSON.stringify(state.position)} to ${JSON.stringify(to)}`);
      let stuck = false;
      for (const [index, goal] of path.slice(1).entries()) {
        const near = index === path.length - 2 ? within : 0.7;
        let best = Infinity, idle = 0;
        while (flat(state.position, goal) > near) {
          if (!keepOn() || engine.phaseKind() !== 'play') return letGo();
          hold('ShiftLeft', sprint && flat(state.position, goal) > 3);
          steer(goal);
          await tick();
          const left = flat(state.position, goal);
          idle = left < best - 0.02 ? 0 : idle + DT;
          best = Math.min(best, left);
          if (idle > 1.5) { stuck = true; break; }
        }
        if (stuck) break;
      }
      letGo();
      if (!stuck) return;
      if (++tries > 4) throw new Error(`Stuck at ${JSON.stringify(state.position)} on the way to ${JSON.stringify(to)}`);
      paths.clear();
    }
  }

  async function wait(seconds: number): Promise<void> {
    letGo();
    for (let t = 0; t < seconds; t += DT) await tick();
  }

  async function setMode(mode: LocomotionMode): Promise<void> {
    if (state.mode !== mode) tap(`Digit${['foot', 'skateboard', 'scooter', 'jetpack'].indexOf(mode) + 1}`);
    await tick();
  }

  /** Clears title cards, conversations and panels until the player has control. */
  async function settleTalk(prefer: string[], log: (text: string) => void): Promise<void> {
    for (let guard = 0; guard < 6000; guard++) {
      if (engine.failure()) return;
      if (isShown('.story-card')) {
        await wait(0.5);
        tap('Enter');
        await tick();
        continue;
      }
      const view = engine.dialogue();
      if (!view) {
        if (engine.phaseKind() === 'ending') return;
        await tick();
        if (!isShown('.story-card') && !engine.dialogue()) return;
        continue;
      }
      await tick();
      if (!isShown('.story-dialogue')) throw new Error('A conversation is running without its panel.');
      const words = view.text.split(/\s+/u).length + (view.choices ?? []).reduce((sum, { text }) => sum + text.split(/\s+/u).length, 0);
      talking += 0.5 + words / READING_WORDS_PER_SECOND;
      tap('Enter');
      if (view.choices) {
        await wait(0.4);
        const wanted = prefer.map((part) => view.choices!.findIndex(({ text }) => text.includes(part))).find((index) => index >= 0) ?? 0;
        log(`reply: ${view.choices[wanted].text}`);
        tap(`Digit${wanted + 1}`);
      } else {
        await tick();
        if (engine.dialogue()?.text === view.text) tap('Enter');
      }
      await tick();
    }
    throw new Error('A conversation never ended.');
  }

  async function retry(): Promise<void> {
    await tick();
    const button = element<HTMLButtonElement>('.story-failed button');
    if (!button || !element<HTMLDialogElement>('.story-failed')!.open) throw new Error('No way to retry was offered.');
    button.click();
    await tick();
    if (engine.failure()) throw new Error('Retry did nothing.');
  }

  const interact = async (what: string) => {
    await tick();
    const prompts = engine.prompts();
    if (!prompts.some(({ key }) => key === 'E')) throw new Error(`Expected an [E] prompt for ${what}, got ${JSON.stringify(prompts)} at ${JSON.stringify(state.position)}`);
    tap('KeyE');
    await tick();
  };

  function wantedPlace(step: Extract<Step, { do: 'look' }>): PlaceId {
    const seen = new Set(engine.save().active[engine.tracker()!.quest.id].seen);
    return step.spots.find((spot) => !seen.has(spot.id))!.at;
  }

  const aim = (at: WorldCoord) => {
    const point = new THREE.Vector3(at.x, at.y, at.z).project(options.camera);
    return Math.max(Math.abs(point.x), Math.abs(point.y));
  };
  const aimAt = async (target: WorldCoord) => {
    const eye = state.position.y + 1.6;
    const run = flat(state.position, target);
    cameraController.snapToTarget(state.position);
    cameraController.setOrbitView(Math.atan2(state.position.x - target.x, state.position.z - target.z), 0.3 - Math.atan2(target.y - eye, run));
    await tick();
    await tick();
  };

  async function sneak(step: Extract<Step, { do: 'sneak' }>): Promise<void> {
    const goal = places.get(step.to);
    const line = findPath(colliders, { ...state.position }, goal);
    if (!line) throw new Error('No way through the guarded area.');
    let leg = 1;
    const seenAt = (at: WorldCoord, seconds: number) => engine.guards().some((guard) => {
      const ahead = guard.moving ? guard.speed * seconds : 0;
      const from = { x: guard.position.x + Math.sin(guard.yaw) * ahead, y: guard.position.y + 1.5, z: guard.position.z + Math.cos(guard.yaw) * ahead };
      const gap = flat(from, at);
      const off = Math.atan2(at.x - from.x, at.z - from.z) - guard.yaw;
      return gap < 4 || (gap < 19 && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.8 &&
        raycastCameraObstruction(from, { ...at, y: at.y + 1.5 }, colliders, 0) >= 0.98);
    });
    for (let t = 0; t < 240 && engine.currentStep() === step && engine.phaseKind() === 'play'; t += DT) {
      const next = line[Math.min(leg, line.length - 1)];
      const left = flat(state.position, next);
      if (left < 0.7 && leg < line.length - 1) { leg++; continue; }
      const stride = Math.min(4, left);
      const ahead = { ...state.position, x: state.position.x + (next.x - state.position.x) / left * stride, z: state.position.z + (next.z - state.position.z) / left * stride };
      const safe = !seenAt(ahead, 0.7);
      if (safe || (engine.tracker()?.notice ?? 0) > 0.3) {
        hold('ShiftLeft', true);
        steer(next);
      } else letGo();
      await tick();
    }
    letGo();
  }

  async function perform(step: Step, sabotage: boolean): Promise<string | void> {
    switch (step.do) {
      case 'talk': {
        const at = engine.stage().get(step.who)?.at;
        if (!at) throw new Error(`${step.who} is not on stage.`);
        await go(at, 2);
        const actor = director.actorPosition(step.who);
        if (!actor || flat(actor, at) > 1) throw new Error(`${step.who} is not standing where the quest expects.`);
        await interact(step.who);
        return;
      }
      case 'look': {
        const at = places.get(wantedPlace(step));
        await go(at, 1);
        await interact(step.id);
        return;
      }
      case 'reach':
        return go(places.get(step.at), 1.5, () => engine.currentStep() === step);
      case 'listen':
        await go(places.get(step.at), 1);
        return wait(step.seconds + 0.5);
      case 'wait':
      case 'trolley': {
        await go(places.get(step.at), 2, () => engine.currentStep() === step);
        await tick();
        if (engine.currentStep() !== step) return 'already the right time';
        if (!engine.prompts().some(({ key }) => key === 'N')) throw new Error('No offer to skip the wait.');
        tap('KeyN');
        for (let t = 0; t < 40 && engine.currentStep() === step && engine.phaseKind() === 'play'; t += 0.5) {
          if (isShown('.story-card')) tap('Enter');
          await wait(0.5);
        }
        return;
      }
      case 'code': {
        await go(places.get(step.at), 1.2);
        await interact('the code');
        const input = element<HTMLInputElement>('.story-code input')!;
        const form = element<HTMLFormElement>('.story-code form')!;
        input.value = '000';
        form.requestSubmit();
        await tick();
        if (!engine.codeView()?.hint) throw new Error('A wrong code gave no hint.');
        input.value = step.answer;
        form.requestSubmit();
        await tick();
        return;
      }
      case 'photo': {
        const subject = places.get(step.subject);
        const target = { ...subject, y: subject.y + step.height };
        await go(places.get(step.from), 1);
        tap('KeyV');
        await tick();
        if (!engine.isCameraUp()) throw new Error('The camera did not come up.');
        await aimAt({ ...target, x: target.x + 80 });
        tap('KeyE');
        await tick();
        if (engine.currentStep() !== step) throw new Error('A photo of nothing was accepted.');
        await aimAt(target);
        const clear = raycastCameraObstruction({ ...state.position, y: state.position.y + 1.6 }, target, colliders, 0);
        const offCentre = aim(target);
        tap('KeyE');
        await tick();
        if (engine.currentStep() === step && engine.phaseKind() === 'play') throw new Error(`The photo was refused, aimed ${round(offCentre)} off centre.`);
        return `clear line of sight for ${Math.round(clear * 100)}% of the way`;
      }
      case 'run': {
        await setMode(step.modes[0]);
        await go(places.get(step.route[0]), 2);
        await interact('the start');
        if (sabotage) {
          await wait(step.seconds + 1);
          return 'let the clock run out';
        }
        for (const gate of step.route.slice(1)) await go(places.get(gate), 5, () => engine.currentStep() === step);
        await setMode('foot');
        return;
      }
      case 'follow': {
        const { tail } = step;
        for (let t = 0; t < 420 && engine.currentStep() === step && engine.phaseKind() === 'play'; t += DT) {
          const [mover] = engine.guards();
          const gap = flat(state.position, mover.position);
          const want = sabotage ? (tail ? 1 : 3) : tail ? Math.min(tail.near * 1.6 + 2.5, tail.far - 4) : 3;
          if (gap > want) {
            const line = flat(state.position, mover.position) > 6 ? route(mover.position) : null;
            hold('ShiftLeft', gap > want + 4 || (sabotage && Boolean(tail)));
            steer(line?.[1] ?? mover.position);
          } else letGo();
          await tick();
        }
        letGo();
        return;
      }
      case 'sneak':
        if (sabotage) {
          await go(engine.guards()[0].position, 1.5);
          await wait(2);
          return 'walked up to the guard';
        }
        return sneak(step);
      default:
        await tick();
    }
  }

  /** Plays on from wherever the story is, using only key presses, and reports every step. */
  async function play({ prefer = [], sides = [], failFirst = false, reload = false, until }: PlayOptions = {}) {
    const report: StepReport[] = [];
    const events: string[] = [];
    const log = (text: string) => { events.push(text); };
    const stop = engine.onEvent((event: StoryEvent) => {
      if (event.type === 'quest_started' || event.type === 'quest_completed') log(`${event.type}: ${event.quest.id}`);
      if (event.type === 'photo') log(`photo: ${event.good ? 'good' : event.text}`);
      if (event.type === 'failed') log(`failed: ${event.reason}`);
      if (event.type === 'ending') log(`ending: ${event.ending.id}`);
    });
    const failed = new Set<string>();
    let reloaded = '';
    let where = '';
    freeze(true);
    try {
      for (let guard = 0; guard < 900; guard++) {
        await settleTalk(prefer, log);
        if (engine.phaseKind() === 'ending') break;
        const { quest } = engine.tracker() ?? {};
        const step = engine.currentStep();
        if ((until && engine.save().done.includes(until)) || !quest || !step) break;
        where = `${quest.id}/${step.id}`;

        const side = quest.kind === 'main' && !engine.restriction() &&
          engine.openQuests().find(({ quest: open }) => sides.includes(open.id) && !engine.save().done.includes(open.id));
        if (side && engine.phaseKind() === 'play') {
          await go(side.at, 2);
          await interact(side.quest.id);
          if (engine.tracker()?.quest !== side.quest && !engine.dialogue()) throw new Error(`${side.quest.id} did not begin.`);
          continue;
        }

        if (reload && reloaded !== where) {
          reloaded = where;
          director.save();
          const save = loadSave();
          if (!save) throw new Error('The save could not be read back.');
          const before = JSON.stringify([engine.save(), state.tritonCash, state.gpa, state.mode]);
          player.teleportTo({ x: 0, y: 0, z: 75 });
          player.addCash(999);
          director.start(save);
          await tick();
          const after = JSON.stringify([engine.save(), state.tritonCash, state.gpa, state.mode]);
          if (before !== after) throw new Error(`Reloading changed the story: ${before} became ${after}`);
          await settleTalk(prefer, log);
          if (engine.currentStep() !== step) continue;
        }

        const crowd = [...engine.stage()];
        for (const [i, [who, { at }]] of crowd.entries()) {
          const other = crowd.slice(i + 1).find(([, { at: there }]) => flat(at, there) < 0.9);
          if (other) throw new Error(`${who} and ${other[0]} stand in the same spot.`);
        }
        elapsed = talking = 0;
        const attempts = engine.misses();
        const sabotage = failFirst && ['run', 'sneak'].includes(step.do) || (failFirst && step.do === 'follow' && Boolean(step.tail));
        const note = await perform(step, sabotage && !failed.has(where));
        let fails = 0;
        if (engine.failure()) {
          fails = 1;
          failed.add(where);
          await retry();
        } else if (sabotage && !failed.has(where)) throw new Error('Trying to fail did not fail.');
        if (fails && engine.misses() !== attempts + 1) throw new Error('The failure was not counted.');
        await settleTalk(prefer, log);
        report.push({ quest: quest.id, step: step.id, do: step.do, seconds: round(elapsed), talkSeconds: round(talking), fails, note: note ?? '' });
        const tries = report.filter((entry) => entry.quest === quest.id && entry.step === step.id && entry.do !== 'look').length;
        if (tries > 6) throw new Error('Not getting anywhere.');
      }
    } catch (error) {
      return { error: `${where}: ${(error as Error).message}`, report, events };
    } finally {
      letGo();
      stop();
      freeze(false);
    }
    return { error: null, report, events, story: engine.save(), finished: engine.phaseKind() === 'ending' ? 'ending' : engine.isFinished() ? 'finished' : 'playing' };
  }

  let guided: { id: string; line: WorldCoord[]; leg: number } | null = null;

  /** What someone at the keyboard would see: where to walk next, and what is on screen. Used to play with real input. */
  function guide() {
    const step = engine.currentStep();
    const screen = {
      quest: engine.tracker()?.quest.id ?? null, step: step?.id ?? null, do: step?.do ?? null, mode: state.mode,
      phase: isShown('.story-card') ? 'card' : engine.phaseKind(),
      choices: document.querySelectorAll('.story-choices button').length,
      focused: document.activeElement?.closest('.story-choices') !== null,
      prompts: engine.prompts().map(({ key: code }) => code),
      ride: step?.do === 'run' ? step.modes[0] : 'foot',
      turn: 0, left: 0, far: 0,
    };
    if (!step || screen.phase !== 'play') return screen;
    const markerAt = engine.markers()[0]?.at;
    const goal = step.do === 'look' ? places.get(wantedPlace(step)) : markerAt;
    if (!goal) return screen;
    const id = `${screen.quest}/${screen.step}/${round(goal.x)}/${round(goal.z)}`;
    if (guided?.id !== id) guided = { id, line: findPath(colliders, { ...state.position }, goal) ?? [state.position, goal], leg: 1 };
    const { line } = guided;
    while (guided.leg < line.length - 1 && flat(state.position, line[guided.leg]) < 1.6) guided.leg++;
    const next = line[guided.leg];
    const wanted = Math.atan2(state.position.x - next.x, state.position.z - next.z);
    const turn = wanted - cameraController.getYaw();
    screen.turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    screen.left = flat(state.position, next);
    screen.far = flat(state.position, goal);
    return screen;
  }

  /** Starts a quest from its first or a named step, with everything before it already done. */
  function jump(questId: string, stepId?: string, flags = {}) {
    const main = SCRIPT.quests.filter(({ kind }) => kind === 'main');
    const quest = SCRIPT.quests.find(({ id }) => id === questId)!;
    const before = quest.kind === 'main' ? main.slice(0, main.indexOf(quest)) : [];
    const { x, y, z } = state.position;
    director.start({
      version: 1, savedAt: 0,
      player: { x, y, z, yaw: state.yaw, mode: 'foot', cash: 420, gpa: 3.65, hour: state.timeOfDayHours, distance: 0, landmarks: [] },
      story: { flags, done: before.map(({ id }) => id), active: { [questId]: { step: stepId ?? quest.steps[0].id, seen: [] } }, tracked: questId },
    });
  }

  return {
    placement, reachability, play, guide, replan: () => { guided = null; }, jump, settleTalk, wait, tap, freeze, places, engine, director, player, cameraController, state,
    script: SCRIPT, parseSave, aimAt, scene, camera, startCamera: options.startCamera, traffic, simulate, colliders, world,
    go: (id: PlaceId, within?: number) => go(places.get(id), within),
    /** Draws the current moment, for a screenshot. Film at another frame rate by giving its step. */
    draw: (dt = DT) => draw(dt),
    actor: (who: CastId) => director.actorPosition(who),
  };
}

/** Test hooks for the story, only in development with `?storyTest=1`. See scripts/story_playtest.mjs. */
export function installStoryTest(options: StoryTestOptions): void {
  window.ucsdStory = createStoryTest(options);
}
