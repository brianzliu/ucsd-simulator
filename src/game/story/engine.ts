import type { LocomotionMode, QuestMarker } from '../../types/game';
import type { WorldCoord } from '../../types/world';
import { CAST, type CastId } from './cast';
import { conditionHolds } from './conditions';
import { DialogueRunner, type DialogueView } from './dialogue';
import type { PlaceId } from './places';
import type { StorySave } from './save';
import type { ActId, CastMember, Cond, Ending, Flags, LookSpot, Quest, Scene, Speaker, Staging, Step, StepKind, StoryFrame, TapeEntry } from './types';

/** Steps that a jetpack, a fast-travel jump or a second quest would break. */
const GUARDED: ReadonlySet<StepKind> = new Set(['run', 'follow', 'sneak']);
const TALK_REACH = 3.4;
const GUARD_SPEED = 1.35;
const GUARD_RANGE = 17;
const GUARD_HALF_ANGLE = 0.62;

export type StoryEvent =
  | { type: 'act'; act: ActId }
  | { type: 'quest_started'; quest: Quest }
  | { type: 'quest_completed'; quest: Quest }
  | { type: 'step'; quest: Quest; step: Step }
  | { type: 'clock'; hour: number; label: string }
  | { type: 'await_trolley' }
  | { type: 'checkpoint' }
  | { type: 'bark'; who: Speaker; text: string }
  | { type: 'photo'; good: boolean; text: string }
  | { type: 'found'; count: number; need: number }
  | { type: 'gate'; index: number; total: number }
  | { type: 'wrong_code' }
  | { type: 'failed'; reason: string }
  | { type: 'respawn'; at: WorldCoord }
  | { type: 'ending'; ending: Ending; lines: string[] };

/** What the game is waiting for. Everything except `play` holds the player still. */
type Phase =
  | { kind: 'play' }
  | { kind: 'talk'; runner: DialogueRunner; with: CastId | null; then: () => void }
  | { kind: 'code'; step: Extract<Step, { do: 'code' }>; misses: number }
  | { kind: 'failed'; reason: string }
  | { kind: 'ending'; ending: Ending; lines: string[] };

export interface Prompt {
  label: string;
  key: 'E' | 'V' | 'N';
}

export interface TrackerView {
  quest: Quest;
  objective: string;
  detail: string;
  progress?: string;
  secondsLeft?: number;
  /** How close the player is to being noticed, 0 to 1. */
  notice?: number;
  carrying?: string;
}

/** A character moved by the engine: someone leading the way, or a guard on patrol. */
export interface Mover {
  who: CastId;
  position: WorldCoord;
  yaw: number;
  moving: boolean;
  speed: number;
}

interface Patrol extends Mover {
  route: WorldCoord[];
  /** The authored points of the route, where a guard stops to look around. */
  stops: ReadonlySet<WorldCoord>;
  leg: number;
  pause: number;
}

interface StepRun {
  entry: WorldCoord | null;
  seconds: number;
  started: boolean;
  gate: number;
  notice: number;
  misses: number;
  barks: number;
  movers: Patrol[];
}

export interface QuestStatus {
  quest: Quest;
  status: 'active' | 'open' | 'done';
  objective?: string;
  tracked: boolean;
}

export interface StoryScript {
  quests: readonly Quest[];
  tapes: readonly TapeEntry[];
}

export interface StoryWorld {
  place(id: PlaceId): WorldCoord;
  /** Height of the ground for a character near a known height. */
  ground(x: number, z: number, near: number): number;
  /** A walkable line through the given points. */
  route(points: readonly WorldCoord[]): WorldCoord[];
}

const distance = (a: WorldCoord, b: WorldCoord) => Math.hypot(a.x - b.x, a.z - b.z);
const isNear = (a: WorldCoord, b: WorldCoord, radius: number, height = 5) =>
  distance(a, b) <= radius && Math.abs(a.y - b.y) <= height;

/**
 * Runs the story. It holds no rendering or DOM code: the director feeds it a frame of world state,
 * draws what the getters describe and reacts to its events. Quests are plain data (see types.ts).
 */
export class StoryEngine {
  private enabled = false;
  private flags: Flags = {};
  private done = new Set<string>();
  private readonly active = new Map<string, { step: number; seen: Set<string> }>();
  private tracked: Quest | null = null;
  private phase: Phase = { kind: 'play' };
  private run: StepRun = this.freshRun();
  private frame: StoryFrame | null = null;
  private prompt: (Prompt & { act: () => void }) | null = null;
  private waiting: (Prompt & { act: () => void }) | null = null;
  private lifted = false;
  private readonly listeners = new Set<(event: StoryEvent) => void>();

  constructor(private readonly script: StoryScript, private readonly world: StoryWorld) {}

  // ---- Lifecycle ----

  onEvent(listener: (event: StoryEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(event: StoryEvent): void {
    for (const listener of this.listeners) listener(event);
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  /** Begins a new story, or picks up a saved one. */
  start(save?: StorySave): void {
    this.enabled = true;
    this.flags = { ...save?.flags };
    this.active.clear();
    this.tracked = null;
    this.phase = { kind: 'play' };
    this.done = new Set(save?.done.filter((id) => this.quest(id)));
    for (const [id, entry] of Object.entries(save?.active ?? {})) {
      const quest = this.quest(id);
      if (!quest || this.done.has(id)) continue;
      // A step that no longer exists sends the player back to the start of that quest.
      const step = Math.max(0, quest.steps.findIndex((item) => item.id === entry.step));
      this.active.set(id, { step, seen: new Set(entry.seen) });
    }
    this.frame = null;
    this.focus(this.quest(save?.tracked ?? '') ?? this.activeMain());
    if (!this.tracked) this.startNextMain();
  }

  save(): StorySave {
    const active: StorySave['active'] = {};
    for (const [id, { step, seen }] of this.active) active[id] = { step: this.quest(id)!.steps[step].id, seen: [...seen] };
    return { flags: { ...this.flags }, done: [...this.done], active, tracked: this.tracked?.id ?? null };
  }

  /** Where a reload should put the player: guarded steps start over from where they began. */
  savePosition(): WorldCoord | null {
    const step = this.step();
    return step && GUARDED.has(step.do) ? this.run.entry : null;
  }

  private quest(id: string): Quest | undefined {
    return this.script.quests.find((quest) => quest.id === id);
  }

  /** A character's name and role, as the player knows them now. */
  person(who: CastId): { name: string; role: string } {
    const { name, role, later }: CastMember = CAST[who];
    return later && this.holds(later.if) ? later : { name, role };
  }

  private holds(cond: Cond | undefined): boolean {
    return conditionHolds(cond, this.flags, this.done);
  }

  private activeMain(): Quest | null {
    return this.script.quests.find((quest) => quest.kind === 'main' && this.active.has(quest.id)) ?? null;
  }

  private startNextMain(): void {
    if (this.activeMain()) return this.focus(this.activeMain());
    const next = this.script.quests.find((quest) =>
      quest.kind === 'main' && !this.done.has(quest.id) && this.holds(quest.if));
    if (next) this.begin(next);
  }

  private begin(quest: Quest): void {
    this.active.set(quest.id, { step: 0, seen: new Set() });
    if (quest.checkpoint) this.emit({ type: 'checkpoint' });
    if (quest.act) this.emit({ type: 'act', act: quest.act });
    if (quest.when) this.emit({ type: 'clock', hour: quest.when.hour, label: quest.when.label });
    this.emit({ type: 'quest_started', quest });
    this.tracked = quest;
    this.enterStep(true);
  }

  /** Returns to a quest that is already under way. */
  private focus(quest: Quest | null): void {
    this.tracked = quest && this.active.has(quest.id) ? quest : null;
    if (this.tracked) this.enterStep(false);
  }

  // ---- Steps ----

  private step(): Step | null {
    const entry = this.tracked && this.active.get(this.tracked.id);
    return entry ? this.tracked!.steps[entry.step] ?? null : null;
  }

  private freshRun(): StepRun {
    return { entry: null, seconds: 0, started: false, gate: 0, notice: 0, misses: 0, barks: 0, movers: [] };
  }

  /** `fresh` is false when the step had already begun, so the clock is left alone. */
  private enterStep(fresh: boolean): void {
    const quest = this.tracked!;
    const entry = this.active.get(quest.id)!;
    while (entry.step < quest.steps.length && !this.holds(quest.steps[entry.step].if)) entry.step++;
    const step = quest.steps[entry.step];
    if (!step) return this.finishQuest(quest);
    this.run = this.freshRun();
    this.lifted = false;
    this.placeMovers(step);
    if (fresh && step.clock) this.emit({ type: 'clock', hour: step.clock.hour, label: step.clock.label ?? '' });
    this.emit({ type: 'step', quest, step });
    if (step.do === 'scene') this.talk(step.scene, null, () => this.finishStep());
    if (step.do === 'ending') this.showEnding(step.endings);
  }

  private placeMovers(step: Step): void {
    const mover = (who: CastId, route: readonly PlaceId[]): Patrol => {
      const stops = route.map((id) => this.world.place(id));
      const points = this.world.route(stops);
      return {
        who, route: points, stops: new Set(stops), position: { ...points[0] }, leg: 1, pause: 0, moving: false, speed: GUARD_SPEED,
        yaw: Math.atan2(points[1].x - points[0].x, points[1].z - points[0].z),
      };
    };
    if (step.do === 'follow') this.run.movers = [mover(step.who, step.route)];
    if (step.do === 'sneak') this.run.movers = step.guards.map((guard) => mover(guard.who, [...guard.patrol, guard.patrol[0]]));
  }

  private finishStep(): void {
    const step = this.step();
    if (!step) return;
    const next = () => {
      Object.assign(this.flags, step.set);
      const entry = this.active.get(this.tracked!.id)!;
      entry.step++;
      entry.seen.clear();
      this.enterStep(true);
    };
    this.lifted = false;
    if (step.after) this.talk(step.after, null, next);
    else next();
  }

  private finishQuest(quest: Quest): void {
    this.active.delete(quest.id);
    this.done.add(quest.id);
    this.tracked = null;
    this.run = this.freshRun();
    this.emit({ type: 'quest_completed', quest });
    if (this.phase.kind === 'play') this.startNextMain();
  }

  private showEnding(endings: readonly Ending[]): void {
    const ending = endings.find((item) => this.holds(item.if));
    if (!ending) return this.finishStep();
    const lines = ending.lines.flatMap((line) =>
      typeof line === 'string' ? [line] : this.holds(line.if) ? [line.text] : []);
    this.flags.ending = ending.id;
    this.phase = { kind: 'ending', ending, lines };
    this.emit({ type: 'ending', ending, lines });
  }

  private fail(reason: string): void {
    this.run.misses++;
    this.phase = { kind: 'failed', reason };
    this.emit({ type: 'failed', reason });
  }

  // ---- Talking ----

  private talk(scene: Scene, who: CastId | null, then: () => void): void {
    const runner = new DialogueRunner(scene, this.flags, this.done);
    if (runner.ended) {
      Object.assign(this.flags, runner.flags);
      return then();
    }
    this.phase = { kind: 'talk', runner, with: who, then };
  }

  private settleTalk(): void {
    if (this.phase.kind !== 'talk' || !this.phase.runner.ended) return;
    const { runner, then } = this.phase;
    Object.assign(this.flags, runner.flags);
    this.phase = { kind: 'play' };
    then();
  }

  advance(): void {
    if (this.phase.kind !== 'talk') return;
    this.phase.runner.advance();
    this.settleTalk();
  }

  choose(index: number): void {
    if (this.phase.kind !== 'talk' || !this.phase.runner.choose(index)) return;
    this.settleTalk();
  }

  // ---- Player input ----

  interact(): boolean {
    if (this.phase.kind !== 'play' || !this.prompt) return false;
    this.prompt.act();
    return true;
  }

  /** Raises or lowers the camera while a photo is wanted. */
  toggleCamera(): boolean {
    if (this.phase.kind !== 'play' || this.step()?.do !== 'photo') return false;
    this.lifted = !this.lifted;
    return true;
  }

  isCameraUp(): boolean {
    return this.lifted && this.phase.kind === 'play';
  }

  /** Skips ahead to the hour, or the train, that the step is waiting for. */
  skipWait(): boolean {
    if (this.phase.kind !== 'play' || !this.waiting) return false;
    this.waiting.act();
    return true;
  }

  submitCode(code: string): boolean {
    if (this.phase.kind !== 'code') return false;
    if (code.trim() !== this.phase.step.answer) {
      this.phase = { ...this.phase, misses: this.phase.misses + 1 };
      this.emit({ type: 'wrong_code' });
      return false;
    }
    this.phase = { kind: 'play' };
    this.finishStep();
    return true;
  }

  cancelCode(): void {
    if (this.phase.kind === 'code') this.phase = { kind: 'play' };
  }

  retry(): void {
    if (this.phase.kind !== 'failed') return;
    const step = this.step()!;
    const { entry, misses } = this.run;
    const at = step.do === 'sneak' ? this.world.place(step.from) : entry;
    this.phase = { kind: 'play' };
    this.run = { ...this.freshRun(), entry: at, misses };
    this.placeMovers(step);
    if (at) this.emit({ type: 'respawn', at });
  }

  closeEnding(): void {
    if (this.phase.kind !== 'ending') return;
    this.phase = { kind: 'play' };
    this.finishStep();
  }

  /** Follows another active quest. A timed or escort step left halfway starts over later. */
  track(id: string): boolean {
    if (this.phase.kind !== 'play') return false;
    const quest = this.quest(id);
    if (!quest || !this.active.has(id)) return false;
    if (this.tracked !== quest) this.focus(quest);
    return true;
  }

  // ---- Frame ----

  update(frame: StoryFrame): void {
    this.frame = frame;
    this.prompt = null;
    this.waiting = null;
    if (!this.enabled || this.phase.kind !== 'play') return;
    if (!this.tracked) {
      this.startNextMain();
      if (this.phase.kind !== 'play') return;
    }
    const step = this.step();
    if (step) {
      this.run.entry ??= { ...frame.position };
      this.updateStep(step, frame);
    }
    if (this.phase.kind !== 'play' || this.prompt || this.restriction()) return;
    for (const { quest, at } of this.openQuests()) {
      if (!isNear(frame.position, at, TALK_REACH)) continue;
      const who = quest.giver!.who;
      this.offer(`Talk to ${this.person(who).name}`, () => {
        this.begin(quest);
        // The giver is the first person the quest talks to, so go straight into it.
        const first = this.step();
        if (first?.do === 'talk' && first.who === who) this.talk(first.scene, who, () => this.finishStep());
      });
      return;
    }
  }

  private offer(label: string, act: () => void, key: Prompt['key'] = 'E'): void {
    this.prompt = { label, key, act };
  }

  private updateStep(step: Step, frame: StoryFrame): void {
    const { position, dt } = frame;
    const run = this.run;
    switch (step.do) {
      case 'talk': {
        const at = this.actorAt(step.who);
        if (at && isNear(position, at, TALK_REACH)) {
          this.offer(`Talk to ${this.person(step.who).name}`, () => this.talk(step.scene, step.who, () => this.finishStep()));
        }
        break;
      }
      case 'reach':
        if (frame.grounded && isNear(position, this.world.place(step.at), step.radius ?? 6)) this.finishStep();
        break;
      case 'look': {
        const spot = this.unseen(step).map((item) => ({ item, at: this.world.place(item.at) }))
          .filter(({ item, at }) => isNear(position, at, item.radius ?? 3.2))
          .sort((a, b) => distance(position, a.at) - distance(position, b.at))[0]?.item;
        if (spot) this.offer(spot.prompt, () => this.examine(step, spot));
        break;
      }
      case 'follow':
        this.updateFollow(step, frame);
        break;
      case 'run': {
        if (!run.started) {
          const start = this.world.place(step.route[0]);
          if (step.modes.includes(frame.mode) && isNear(position, start, 8)) {
            this.offer('Start the run', () => { run.started = true; run.gate = 1; });
          }
          break;
        }
        run.seconds += dt;
        const gate = this.world.place(step.route[run.gate]);
        if (step.modes.includes(frame.mode) && isNear(position, gate, 7, 8)) {
          run.gate++;
          this.emit({ type: 'gate', index: run.gate - 1, total: step.route.length - 1 });
          if (run.gate >= step.route.length) this.finishStep();
        } else if (run.seconds >= this.allowance(step.seconds)) {
          this.fail('Out of time.');
        }
        break;
      }
      case 'photo':
        this.updatePhoto(step, frame);
        break;
      case 'wait': {
        if (!isNear(position, this.world.place(step.at), step.radius ?? 9)) break;
        const { from, to } = step;
        const inside = from < to ? frame.hour >= from && frame.hour < to : frame.hour >= from || frame.hour < to;
        if (inside) this.finishStep();
        else this.waiting = { key: 'N', label: `Wait until ${clockText(from)}`, act: () => this.emit({ type: 'clock', hour: from + 0.05, label: 'Later' }) };
        break;
      }
      case 'trolley':
        if (!isNear(position, this.world.place(step.at), step.radius ?? 9)) break;
        if (frame.trolleyStopped) this.finishStep();
        else this.waiting = { key: 'N', label: 'Wait for the next train', act: () => this.emit({ type: 'await_trolley' }) };
        break;
      case 'sneak':
        this.updateSneak(step, frame);
        break;
      case 'code':
        if (isNear(position, this.world.place(step.at), 3.4)) {
          this.offer(step.prompt, () => { this.phase = { kind: 'code', step, misses: 0 }; });
        }
        break;
      case 'listen': {
        const inside = isNear(position, this.world.place(step.at), step.radius ?? 5);
        run.started = inside;
        if (inside) run.seconds += dt;
        if (run.seconds >= step.seconds) this.finishStep();
        break;
      }
    }
  }

  private unseen(step: Extract<Step, { do: 'look' }>): LookSpot[] {
    const seen = this.active.get(this.tracked!.id)!.seen;
    return step.spots.filter((spot) => !seen.has(spot.id));
  }

  private lookProgress(step: Extract<Step, { do: 'look' }>): { count: number; need: number } {
    const wanted = step.spots.filter((spot) => !spot.decoy);
    const left = new Set(this.unseen(step));
    return { count: wanted.filter((spot) => !left.has(spot)).length, need: step.need ?? wanted.length };
  }

  private examine(step: Extract<Step, { do: 'look' }>, spot: LookSpot): void {
    this.talk(spot.scene, null, () => {
      const seen = this.active.get(this.tracked!.id)!.seen;
      seen.add(spot.id);
      if (spot.decoy) return;
      const { count, need } = this.lookProgress(step);
      this.emit({ type: 'found', count, need });
      if (count >= need) this.finishStep();
    });
  }

  /** Walks along the mover's route, pausing at authored points. Returns true during a pause. */
  private walk(mover: Patrol, dt: number, pause: number, loop = false): boolean {
    mover.moving = false;
    if (mover.pause > 0) {
      mover.pause -= dt;
      return true;
    }
    const goal = mover.route[mover.leg];
    if (!goal) return true;
    const dx = goal.x - mover.position.x;
    const dz = goal.z - mover.position.z;
    const left = Math.hypot(dx, dz);
    const stride = Math.min(left, mover.speed * dt);
    if (left > 1e-4) {
      mover.position.x += dx / left * stride;
      mover.position.z += dz / left * stride;
      mover.position.y = this.world.ground(mover.position.x, mover.position.z, mover.position.y);
      mover.yaw = Math.atan2(dx, dz);
      mover.moving = true;
    }
    if (left - stride < 0.02) {
      mover.leg++;
      if (loop && mover.leg === mover.route.length) mover.leg = 1;
      if (mover.stops.has(goal) && mover.leg < mover.route.length) mover.pause = pause;
    }
    return false;
  }

  private updateFollow(step: Extract<Step, { do: 'follow' }>, frame: StoryFrame): void {
    const run = this.run;
    const [mover] = run.movers;
    const gap = distance(frame.position, mover.position);
    mover.speed = step.speed ?? 2.05;
    mover.moving = false;
    const total = routeLength(mover.route);
    const covered = total - routeLength([mover.position, ...mover.route.slice(mover.leg)]);

    if (step.tail) {
      const { near, far } = step.tail;
      // The clock only starts once the player is in position.
      if (!run.started && gap > far) return;
      run.started = true;
      const paused = this.walk(mover, frame.dt, 2.6);
      const tooClose = gap < near * (paused ? 1.6 : 1) && frame.canSee(eye(mover.position), eye(frame.position));
      run.notice = clamp01(run.notice + frame.dt * (tooClose ? (paused ? 0.75 : 0.5) * this.leniency() : -0.25));
      run.seconds = gap > far ? run.seconds + frame.dt : 0;
      if (run.notice >= 1) return this.fail(`${this.person(step.who).name} noticed you.`);
      if (run.seconds > 7) return this.fail(`You lost sight of ${this.person(step.who).name}.`);
    } else if (gap <= (step.leash ?? 9)) {
      run.started = true;
      this.walk(mover, frame.dt, 0);
    } else {
      mover.yaw = Math.atan2(frame.position.x - mover.position.x, frame.position.z - mover.position.z);
    }

    const bark = step.barks?.[run.barks];
    if (bark && covered / total >= bark.at) {
      run.barks++;
      this.emit({ type: 'bark', who: bark.who, text: bark.text });
    }
    if (mover.leg >= mover.route.length && (step.tail || gap <= 5)) this.finishStep();
  }

  private updateSneak(step: Extract<Step, { do: 'sneak' }>, frame: StoryFrame): void {
    let seen = 0;
    for (const guard of this.run.movers) {
      this.walk(guard, frame.dt, 2.2, true);
      const gap = distance(guard.position, frame.position);
      if (gap > GUARD_RANGE) continue;
      const bearing = Math.atan2(frame.position.x - guard.position.x, frame.position.z - guard.position.z);
      const off = Math.abs(Math.atan2(Math.sin(bearing - guard.yaw), Math.cos(bearing - guard.yaw)));
      if ((off < GUARD_HALF_ANGLE || gap < 2.6) && frame.canSee(eye(guard.position), eye(frame.position))) {
        seen = Math.max(seen, 0.35 + 1.3 * (1 - gap / GUARD_RANGE));
      }
    }
    this.run.notice = clamp01(this.run.notice + frame.dt * (seen > 0 ? seen * this.leniency() : -0.3));
    if (this.run.notice >= 1) return this.fail('You were spotted.');
    if (isNear(frame.position, this.world.place(step.to), 3.5)) this.finishStep();
  }

  private updatePhoto(step: Extract<Step, { do: 'photo' }>, frame: StoryFrame): void {
    if (!this.lifted) {
      const near = isNear(frame.position, this.world.place(step.from), 45, 20);
      if (near) this.offer('Raise your camera', () => this.toggleCamera(), 'V');
      return;
    }
    this.offer('Take the photo', () => {
      const subject = this.world.place(step.subject);
      const offCentre = frame.aim({ ...subject, y: subject.y + step.height });
      const from = this.world.place(step.from);
      if (offCentre > 0.45) return this.emit({ type: 'photo', good: false, text: 'It isn’t in the middle of the frame.' });
      if (!isNear(frame.position, from, step.radius)) return this.emit({ type: 'photo', good: false, text: step.hint });
      this.emit({ type: 'photo', good: true, text: '' });
      this.finishStep();
    });
  }

  /** Repeated failures buy a little more time and patience. */
  private allowance(seconds: number): number {
    return seconds * (1 + 0.2 * Math.max(0, this.run.misses));
  }

  private leniency(): number {
    return 1 / (1 + 0.35 * this.run.misses);
  }

  // ---- What to show ----

  /** Who stands where right now, side-quest givers included. */
  stage(): Map<CastId, { at: WorldCoord; pose: Staging['pose']; mover?: Mover }> {
    const stage = new Map<CastId, { at: WorldCoord; pose: Staging['pose']; mover?: Mover }>();
    if (!this.enabled) return stage;
    for (const [who, { at, pose }] of this.blocking()) {
      if (at) stage.set(who, { at: this.world.place(at), pose });
    }
    for (const mover of this.run.movers) stage.set(mover.who, { at: mover.position, pose: 'idle', mover });
    for (const { quest, at } of this.openQuests()) stage.set(quest.giver!.who, { at, pose: quest.giver!.pose });
    return stage;
  }

  /** Staging accumulated over the tracked quest so far. */
  private blocking(): Map<CastId, Staging> {
    const blocking = new Map<CastId, Staging>();
    const entry = this.tracked && this.active.get(this.tracked.id);
    if (!entry) return blocking;
    const { giver } = this.tracked!;
    if (giver) blocking.set(giver.who, giver);
    for (const step of this.tracked!.steps.slice(0, entry.step + 1)) {
      if (!this.holds(step.if)) continue;
      for (const staging of step.cast ?? []) blocking.set(staging.who, staging);
    }
    return blocking;
  }

  private actorAt(who: CastId): WorldCoord | null {
    const at = this.blocking().get(who)?.at;
    return at ? this.world.place(at) : null;
  }

  /** Side quests on offer, and where to find the person offering. */
  openQuests(): { quest: Quest; at: WorldCoord }[] {
    const busy = this.blocking();
    const movers = new Set(this.run.movers.map(({ who }) => who));
    const taken = new Set<CastId>();
    return this.script.quests.flatMap((quest) => {
      const giver = quest.giver;
      if (!giver || this.done.has(quest.id) || this.active.has(quest.id) || !this.holds(quest.if)) return [];
      // One person can only be in one place.
      if (busy.get(giver.who)?.at || movers.has(giver.who) || taken.has(giver.who)) return [];
      taken.add(giver.who);
      return [{ quest, at: this.world.place(giver.at) }];
    });
  }

  /** What the keys do right now. Someone may want a word where the player is waiting, so there can be two. */
  prompts(): Prompt[] {
    return this.phase.kind === 'play' ? [this.prompt, this.waiting].filter((prompt) => prompt !== null) : [];
  }

  dialogue(): (DialogueView & { with: CastId | null }) | null {
    return this.phase.kind === 'talk' ? { ...this.phase.runner.view(), with: this.phase.with } : null;
  }

  codeView(): { label: string; length: number; hint: string } | null {
    if (this.phase.kind !== 'code') return null;
    const { step, misses } = this.phase;
    return { label: step.label, length: step.answer.length, hint: step.hints[Math.min(misses, step.hints.length) - 1] ?? '' };
  }

  phaseKind(): Phase['kind'] {
    return this.phase.kind;
  }

  failure(): string | null {
    return this.phase.kind === 'failed' ? this.phase.reason : null;
  }

  endingView(): { title: string; lines: string[] } | null {
    return this.phase.kind === 'ending' ? { title: this.phase.ending.title, lines: this.phase.lines } : null;
  }

  currentStep(): Step | null {
    return this.step();
  }

  /** The people the engine is walking around: a companion, a target or guards. */
  guards(): readonly Mover[] {
    return this.run.movers;
  }

  /** Failed attempts at the current step. */
  misses(): number {
    return this.run.misses;
  }

  sound(): 'tape' | 'tree' | 'wind' | 'water' | null {
    const step = this.step();
    return this.phase.kind === 'play' && step?.do === 'listen' && this.run.started ? step.sound : null;
  }

  /** Which ways of getting around the current step allows, and why the rest are out. Fast travel is out too. */
  restriction(): { modes: readonly LocomotionMode[]; reason: string } | null {
    const step = this.enabled ? this.step() : null;
    if (!step) return null;
    if (step.carrying) return { modes: ['foot'], reason: `You’re carrying ${step.carrying}.` };
    if (step.do === 'sneak') return { modes: ['foot'], reason: 'Too noisy. Stay on foot.' };
    if (step.do === 'follow') return { modes: ['foot', 'skateboard'], reason: `You’re with ${this.person(step.who).name}.` };
    if (step.do === 'run' && this.run.started) return { modes: ['foot', ...step.modes], reason: 'Not during a timed run.' };
    return null;
  }

  tracker(): TrackerView | null {
    const quest = this.tracked;
    const step = this.step();
    if (!this.enabled || !quest || !step) return null;
    const run = this.run;
    const view: TrackerView = { quest, objective: step.objective, detail: '', carrying: step.carrying };
    const position = this.frame?.position;
    const target = this.stepTarget(step);
    if (position && target) {
      const away = Math.round(distance(position, target.at));
      if (target.radius && away <= target.radius) view.detail = 'It’s somewhere around here';
      else view.detail = `${target.label ? `${target.label} · ` : ''}${away} m`;
    }
    if (step.do === 'look') {
      const { count, need } = this.lookProgress(step);
      if (need > 1) view.progress = `${count} of ${need}`;
    }
    if (step.do === 'run') {
      view.secondsLeft = Math.max(0, this.allowance(step.seconds) - run.seconds);
      if (run.started) view.progress = `Checkpoint ${run.gate} of ${step.route.length - 1}`;
      else view.detail = `Needs a ${step.modes.join(' or ')} · ${view.detail}`;
    }
    if (step.do === 'listen' && run.started) view.progress = `${Math.min(100, Math.round(run.seconds / step.seconds * 100))}%`;
    if (step.do === 'sneak' || (step.do === 'follow' && step.tail)) view.notice = run.notice;
    if (step.do === 'follow' && step.tail && position) {
      const gap = distance(position, run.movers[0].position);
      view.detail = gap < step.tail.near ? 'Too close' : gap > step.tail.far ? 'Losing them' : 'Good distance';
    }
    return view;
  }

  private stepTarget(step: Step): { at: WorldCoord; label: string; radius?: number } | null {
    const spot = (id: PlaceId) => ({ at: this.world.place(id), label: '' });
    switch (step.do) {
      case 'talk': {
        const at = this.actorAt(step.who);
        return at && { at, label: this.person(step.who).name };
      }
      case 'look': {
        if (step.search) return { at: this.world.place(step.search.at), label: '', radius: step.search.radius };
        const position = this.frame?.position;
        const points = this.unseen(step).map((item) => this.world.place(item.at));
        if (position) points.sort((a, b) => distance(position, a) - distance(position, b));
        return points[0] ? { at: points[0], label: '' } : null;
      }
      case 'follow': return { at: this.run.movers[0].position, label: this.person(step.who).name };
      case 'run': return spot(step.route[Math.min(this.run.gate, step.route.length - 1)]);
      case 'photo': return step.hideSpot ? { ...spot(step.subject), radius: 45 } : spot(step.from);
      case 'sneak': return spot(step.to);
      case 'reach': case 'wait': case 'trolley': case 'code': case 'listen': return spot(step.at);
      default: return null;
    }
  }

  markers(): QuestMarker[] {
    if (!this.enabled) return [];
    const markers: QuestMarker[] = [];
    const step = this.step();
    const target = step && this.stepTarget(step);
    if (target) {
      markers.push({ at: target.at, kind: this.tracked!.kind, label: step.objective, radius: target.radius });
    }
    if (step?.do === 'look' && !step.search) {
      for (const spot of this.unseen(step)) {
        const at = this.world.place(spot.at);
        if (at !== target?.at) markers.push({ at, kind: this.tracked!.kind, label: spot.prompt });
      }
    }
    if (step?.do === 'sneak') {
      for (const { who, position, yaw } of this.run.movers) markers.push({ at: position, kind: 'guard', label: this.person(who).name, yaw });
    }
    for (const { quest, at } of this.openQuests()) markers.push({ at, kind: 'giver', label: this.person(quest.giver!.who).name });
    return markers;
  }

  journal(): { quests: QuestStatus[]; tapes: TapeEntry[] } {
    const open = new Set(this.openQuests().map(({ quest }) => quest));
    const quests = this.script.quests.flatMap((quest): QuestStatus[] => {
      const entry = this.active.get(quest.id);
      const tracked = quest === this.tracked;
      if (entry) return [{ quest, status: 'active', tracked, objective: quest.steps[entry.step].objective }];
      if (this.done.has(quest.id)) return [{ quest, status: 'done', tracked }];
      return open.has(quest) ? [{ quest, status: 'open', tracked }] : [];
    });
    return { quests, tapes: this.script.tapes.filter((tape) => this.holds(tape.if)) };
  }

  /** The story after the ending has been seen. */
  isFinished(): boolean {
    return Boolean(this.flags.ending) && !this.activeMain();
  }
}

const eye = (at: WorldCoord): WorldCoord => ({ ...at, y: at.y + 1.5 });
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

function routeLength(points: readonly WorldCoord[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += distance(points[i - 1], points[i]);
  return total;
}

export function clockText(hour: number): string {
  const minutes = Math.round((((hour % 24) + 24) % 24) * 60);
  const hours = Math.floor(minutes / 60) % 24;
  return `${hours % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${hours < 12 ? 'am' : 'pm'}`;
}
