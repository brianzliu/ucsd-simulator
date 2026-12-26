/** Basketball, from a pick-up run on an outdoor court to the game in LionTree Arena. */

import type { LocalKind } from '../../types/game';
import type { Look } from '../../game/people/wardrobe';
import { clamp } from '../../game/people/quat';
import { Athlete, Ball, walkOff, walkOn, type Field, type Point, type Spot } from './athlete';
import { Scene } from './game';
import { ballSkin } from './kits';
import { Match, SECOND_SHOT, SHOT, WARMUP, type MatchState } from './match';

export type HoopsEvent = 'bounce' | 'score' | 'three' | 'dunk' | 'miss' | 'rebound' | 'steal' | 'whistle' | 'buzzer' | 'shot' | 'foul' | 'tip'
  /** Only with officials: a free throw drops, the shot clock runs out, a break starts, play goes on. */
  | 'point' | 'violation' | 'timeout' | 'half' | 'overtime' | 'final' | 'start';
export interface HoopsSpec {
  name: string; field: Field; kind: LocalKind;
  /** Half the width and half the length of the court, and how far the rims are from the middle. */
  half: readonly [u: number, v: number]; rim: number;
  teams: readonly [readonly Look[], readonly Look[]];
  /** Officials and a clock, for a real game, and where the teams rest: beside the table and through the doors. */
  official?: { look: Look; from?: Partial<MatchState>; bench: readonly [Spot, Spot]; doors: readonly [Spot, Spot]; /** Where the way to the doors turns off. */ corner: Spot };
  onEvent?: (event: HoopsEvent, team: number, at: Spot) => void;
  dunks?: boolean;
}

const RIM = 3.05, THREE_POINT = 6.75;
/** Bearings and distances from the basket. */
const SPREAD: Record<number, readonly (readonly [number, number])[]> = {
  5: [[0.05, 8.3], [0.9, 7.4], [-0.95, 7.3], [1.42, 6.9], [-0.5, 2.9]],
  4: [[0.05, 7.4], [0.95, 6.6], [-0.95, 6.6], [0.5, 2.8]],
  3: [[0.05, 7], [0.95, 6.2], [-0.95, 6]],
};

class Hooper extends Athlete { team = 0; n = 0; spot = 0; tired = 0; bench = false }

export class Hoops extends Scene {
  readonly ball: Ball;
  readonly teams: [Hooper[], Hooper[]] = [[], []];
  private readonly refs: Athlete[] = [];
  private offence = 0;
  private owner: Hooper | null = null;
  private phase: 'tip' | 'inbound' | 'live' | 'pass' | 'shot' | 'loose' | 'free' | 'dead' = 'inbound';
  private timer = 0;
  private think = 1;
  private beat = 0;
  private target: Hooper | null = null;
  private flight = 0;
  private steal: Hooper | null = null;
  private shooter: Hooper | null = null;
  private act: 'jump' | 'layup' | 'dunk' | 'pass' | null = null;
  private good = false;
  private worth = 2;
  private drive = false;
  private free = 0;
  private stuck = 0;
  score: [number, number] = [0, 0];
  /** The clock and rules of a real game. A pick-up game has none. */
  readonly match: Match | null = null;
  private expired = false;
  /** Who gets the ball for the second half. */
  private arrow = 1;
  private readonly from: Spot = { u: 0, v: 0 };

  constructor(private readonly spec: HoopsSpec) {
    super(spec.name, spec.field, spec.half[1]);
    const { field, teams, official } = spec;
    this.balls.push(this.ball = new Ball(field, 0.121, ballSkin('basket'), 0.74, 1.2));
    for (const t of [0, 1]) teams[t].forEach((look, n) => {
      const p = this.add(new Hooper(field, { id: `${spec.name}_${t}_${n}`, kind: spec.kind, look, at: { u: (n - 2) * 1.6, v: (t ? 1 : -1) * 3 }, fast: 6.3 + (n % 3) * 0.3 }));
      p.team = t; p.n = p.spot = n;
      this.teams[t].push(p);
    });
    if (official) for (let i = 0; i < 3; i++) this.refs.push(this.add(new Athlete(field, { id: `${spec.name}_ref_${i}`, kind: 'umpire', look: { ...official.look, template: ['black_m2', 'white_m3', 'hisp_m1'][i] }, at: { u: 6, v: 0 }, fast: 5.6 })));
    if (official) { this.match = new Match(official.from, this.random); this.score = this.match.score; }
    if (this.match && !this.match.score[0] && this.match.stage === 'play') this.tip(); else this.inbound(0);
  }

  /** The team shooting free throws, or -1. */
  get atLine(): number { return this.phase === 'free' && (this.match?.stage ?? 'play') === 'play' ? this.shooter!.team : -1; }
  get attacking(): number { return this.offence; }
  get resting(): boolean { return this.match !== null && this.match.stage !== 'play'; }
  /** Whoever scored or was fouled last. */
  get star(): number { return this.shooter?.n ?? 0; }

  /** Jumps to the next thing worth watching. */
  skip(): void {
    const { match } = this;
    if (!match) return;
    const over = match.ahead();
    this.score = match.score;
    if (over) this.close(); else if (match.stage === 'play') this.inbound(this.chance(0.5) ? 1 : 0);
  }

  private get clock(): number { return this.match?.clock ?? 1e9; }
  private get shotClock(): number { return this.match?.shot ?? 30; }
  private set shotClock(s: number) { if (this.match) this.match.shot = s; }

  private tip(): void {
    this.phase = 'tip'; this.timer = 0; this.owner = null; this.act = null; this.flight = 0; this.shooter = null; this.offence = 0; this.shotClock = SHOT;
    for (const p of [...this.teams[0], ...this.teams[1]]) { p.fixed = null; p.hold(null); p.pose = 'stand'; }
  }

  /** The horn has gone and nothing is in the air. */
  private close(): void {
    const what = this.match!.endPeriod();
    this.expired = false; this.owner = null; this.act = null; this.drive = false; this.timer = 0; this.leap = this.contest = 0;
    for (const p of [...this.teams[0], ...this.teams[1]]) { p.fixed = null; p.hold(null); p.motion.stop(); }
    this.tell(what, this.match!.winner);
  }

  /** What everybody does while the clock stands: huddles, the changing rooms, warming up, the end of the game. */
  private rest(dt: number): void {
    const match = this.match!, { teams, refs, ball, spec: { official, rim } } = this, { stage, since } = match, all = [...teams[0], ...teams[1]];
    match.left -= dt; match.since += dt;
    if (!(stage === 'final' && since < 3)) { ball.carry(refs[0].hand('R', 0.13)); }
    refs.forEach((r, i) => { r.watch = { u: 0, v: 0 }; r.hold(null); r.go(8.3, (i - 1) * 1.6, 2.2); });
    const jog = (): void => all.forEach((p) => {
      // Two lines of runners circle through their own half, with a jump at the basket.
      const s = p.team ? 1 : -1, a = since * 0.55 + p.n * Math.PI * 0.4, u = Math.sin(a) * 4.6, v = s * (rim * 0.55 + Math.cos(a) * rim * 0.4);
      p.pose = 'stand'; p.watch = null; p.fixed = null; p.hold(null);
      if (walkOn(p, official!.corner, 3.4)) return;
      p.go(u, v, 3.4);
      if (!p.motion.busy && Math.cos(a) > 0.97 && p.arrived(1.5)) { p.play('layup'); p.jump(0.35); }
    });
    if (match.left <= 0) {
      if (stage === 'final') { match.rest('warmup', WARMUP); this.timer = 0; return; }
      const next = match.resume();
      this.score = match.score; this.timer = 0; this.flight = 0;
      for (const p of all) { p.pose = 'stand'; p.fixed = null; p.hold(null); p.motion.stop(); }
      if (next === 'tip') this.tip(); else if (next === 'second') this.inbound(this.arrow); else if (this.phase !== 'free') this.inbound(this.offence);
      this.tell('start');
      return;
    }
    if (stage === 'timeout' || stage === 'overtime') {
      all.forEach((p) => {
        const c = official!.bench[p.team], a = p.n / 5 * Math.PI * 2 + 0.6;
        p.watch = c; p.fixed = null;
        p.hold(p.arrived(0.5) ? 'hold' : null);
        p.go(c.u + Math.sin(a) * 1.05, c.v + Math.cos(a) * 1.05, 2.6);
      });
    } else if (stage === 'halftime' && match.left > 45) {
      all.forEach((p) => { const d = official!.doors[p.team]; p.watch = null; p.fixed = null; p.hold(null); walkOff(p, official!.corner, d, 1.9 + p.n * 0.14); });
    } else if (stage === 'final') this.finale(since);
    else jog();
  }

  /** Winners in a heap, losers with their hands on their hips, then the handshakes. */
  private finale(t: number): void {
    const { winner } = this.match!, { doors, corner } = this.spec.official!;
    for (const p of [...this.teams[0], ...this.teams[1]]) {
      const won = p.team === winner, s = p.team ? 1 : -1;
      p.hold(null); p.fixed = null;
      if (t < 20) {
        if (won) {
          const a = p.n / 5 * Math.PI * 2 + t * 0.25;
          p.watch = { u: 0, v: 0 }; p.pose = 'cheer'; p.go(Math.sin(a) * 1.15, Math.cos(a) * 1.15, 5);
          if (p.arrived(0.7) && this.chance(0.03)) p.jump(0.3 + this.random() * 0.2);
        } else { p.watch = { u: 0, v: 0 }; p.pose = p.n % 2 ? 'stand' : 'crossed'; p.go((p.n - 2) * 1.5, s * 6.5, 1.3); }
      } else if (t < 38) {
        // The two lines walk past each other.
        p.pose = 'stand'; p.watch = null;
        const k = t - 26;
        p.go(s * 0.48, k < 0 ? s * (2 + p.n * 1.1) : s * (2 + p.n * 1.1 - k * 1.25), k < 0 ? 3 : 1.35);
        if (k > 0 && Math.abs(p.v) < 4.5) p.hold('slap');
      } else { p.pose = won && p.n % 2 ? 'wave' : 'stand'; p.watch = null; walkOff(p, corner, doors[p.team], 2.3 + p.n * 0.12); }
      p.who?.resting(p.pose);
    }
  }

  private way(team: number): 1 | -1 { return team ? -1 : 1; }
  private hoop(team: number): Spot { return { u: 0, v: this.way(team) * this.spec.rim }; }
  private tell(event: HoopsEvent, team = this.offence): void { this.spec.onEvent?.(event, team, this.ball); }
  private place(team: number, spot: number): Spot {
    const [a, r] = SPREAD[this.teams[0].length][spot], hoop = this.hoop(team), way = this.way(team), [U] = this.spec.half;
    return { u: clamp(hoop.u + Math.sin(a) * r, -U + 0.5, U - 0.5), v: hoop.v - way * Math.cos(a) * r };
  }
  private guard(p: Hooper): Hooper { return this.teams[1 - p.team][p.n]; }
  private room(p: Hooper): number { return Math.min(...this.teams[1 - p.team].map((o) => o.distance(p))); }

  private inbound(team: number): void {
    this.offence = team; this.phase = 'inbound'; this.timer = 0; this.owner = null; this.shotClock = 30; this.act = null; this.drive = false;
    const mine = this.teams[team];
    mine.forEach((p, i) => { p.spot = i; });
    // The second guard throws it in to the first.
    this.shooter = mine[Math.min(1, mine.length - 1)];
    this.target = mine[0];
  }

  private give(p: Hooper): void {
    this.owner = p; const second = this.phase === 'loose' && p.team === this.offence; if (second) this.shotClock = SECOND_SHOT; this.phase = 'live'; this.think = this.between(0.7, 1.6); this.act = null; this.drive = false; this.beat = 0; p.fixed = null; this.stuck = 0;
    if (p.team !== this.offence) { this.offence = p.team; this.shotClock = 30; const guard = this.teams[p.team][0], old = p.spot; p.spot = 0; if (guard !== p) guard.spot = old; }
  }

  private pass(from: Hooper, to: Hooper): void {
    this.act = 'pass'; this.target = to; this.owner = from; from.stay();
    from.fixed = Math.atan2(to.u - from.u, to.v - from.v); from.play('chestPass');
  }

  private shoot(p: Hooper, kind: 'jump' | 'layup' | 'dunk'): void {
    const hoop = this.hoop(p.team);
    this.act = kind; this.shooter = p; this.drive = false;
    p.fixed = Math.atan2(hoop.u - p.u, hoop.v - p.v);
    if (kind === 'jump') { p.stay(); p.play('shot'); this.leap = 0.23; this.height = 0.34; } else {
      p.go(hoop.u - Math.sin(p.fixed) * (kind === 'dunk' ? 0.42 : 0.62), hoop.v - Math.cos(p.fixed) * (kind === 'dunk' ? 0.42 : 0.62), 5);
      p.play(kind); this.leap = kind === 'dunk' ? 0.06 : 0.1; this.height = kind === 'dunk' ? 0.86 : 0.55;
    }
    const o = this.guard(p);
    if (o.distance(p) < 2.2) { this.contest = 0.3; }
  }
  private leap = 0; private height = 0; private contest = 0;

  /** The ball leaves the shooter's hand. */
  private release(): void {
    const p = this.shooter!, { ball, act } = this, hoop = this.hoop(p.team), way = this.way(p.team), d = p.distance(hoop);
    ball.carry(p.hand('R', 0.14));
    this.from.u = p.u; this.from.v = p.v;
    this.worth = d > THREE_POINT - 0.05 && act === 'jump' ? 3 : 2;
    const open = Math.min(this.room(p), 3);
    this.good = this.chance(act === 'dunk' ? 0.96 : act === 'layup' ? 0.6 : this.phase === 'free' ? 0.74 : (this.worth === 3 ? 0.27 : 0.36) + open * 0.05);
    p.fixed = null; this.owner = null; this.act = null;
    if (act === 'dunk') { ball.h = RIM + 0.12; ball.u = hoop.u; ball.v = hoop.v; this.flight = 0.05; ball.send({ u: hoop.u, v: hoop.v, h: RIM - 0.1 }, 0.06); this.tell('dunk', p.team); } else {
      const miss = this.good ? 0 : this.between(0.2, 0.28), a = this.random() * 6.28, to: Point = { u: hoop.u + Math.sin(a) * miss, v: hoop.v + Math.cos(a) * miss + (act === 'layup' ? way * 0.05 : 0), h: RIM + (this.good ? 0.02 : 0.08) };
      this.flight = act === 'layup' ? 0.5 : 0.72 + d * 0.065;
      ball.send(to, this.flight);
      this.tell('shot', p.team);
    }
    if (this.phase !== 'free') { this.phase = 'shot'; if (this.match) this.match.tally[p.team].tries++; }
    else this.timer = -9;
  }

  /** The ball reaches the rim. */
  private rim(): void {
    const { ball } = this, p = this.shooter!, hoop = this.hoop(p.team), free = this.phase === 'free';
    if (this.good) {
      Object.assign(ball, { u: hoop.u, v: hoop.v, h: RIM - 0.05, du: 0, dv: this.way(p.team) * 0.2, dh: -2.2 });
      const points = free ? 1 : this.worth;
      if (this.match) this.match.points(p.team, p.n, points); else this.score[p.team] += points;
      this.tell(points === 3 ? 'three' : free && this.match ? 'point' : 'score', p.team);
    } else {
      const a = this.random() * 6.28, s = this.between(1.6, 3.8);
      ball.du = Math.sin(a) * s; ball.dv = -this.way(p.team) * Math.abs(Math.cos(a)) * s; ball.dh = this.between(1.6, 3.4);
      this.tell('miss', p.team);
    }
    if (free && --this.free > 0) { this.timer = -3; return; }
    if (this.expired) { this.close(); return; }
    if (this.good) { this.phase = 'dead'; this.timer = 1.1; this.offence = 1 - p.team; if (this.match?.plead(this.offence)) this.tell('timeout', this.offence); } else { this.phase = 'loose'; this.timer = 0; }
  }

  private foul(p: Hooper): void {
    this.tell('whistle'); this.tell('foul', p.team);
    this.owner = null; this.act = null; this.drive = false; this.phase = 'free'; this.free = 2; this.timer = 0; this.shooter = p; p.fixed = null; p.motion.stop();
    this.refs[0]?.play('rebound', { rate: 0.6 });
    if (this.match) { this.match.fouls[1 - p.team]++; this.stop(); }
  }

  /** A dead ball, which is when the breaks are taken. */
  private stop(): void { if (this.match?.pause()) this.tell('timeout', -1); }

  protected play(dt: number): void {
    if (this.resting) { this.rest(dt); return; }
    const { ball, teams, spec: { half: [U, V] } } = this, attack = teams[this.offence], defend = teams[1 - this.offence], hoop = this.hoop(this.offence), way = this.way(this.offence);
    this.timer += dt;
    for (const t of teams) for (const p of t) p.watch = ball;
    if (this.leap > 0) { this.leap -= dt; if (this.leap <= 0) this.shooter?.jump(this.height); }
    if (this.contest > 0) { this.contest -= dt; if (this.contest <= 0 && this.shooter) { const o = this.guard(this.shooter); if (o.distance(this.shooter) < 2.4) { o.play('block'); o.jump(0.4); } } }
    const { match, phase } = this, live = phase === 'live' || phase === 'pass';
    if (match && !this.expired && (live || phase === 'shot' || phase === 'loose' || (phase === 'dead' && !match.stopsOnBasket))) {
      match.clock -= dt;
      if (live) match.shot -= match.shotOff ? 0 : dt;
      if (match.clock <= 0) { match.clock = 0; this.expired = true; this.tell('buzzer'); }
      else if (live && match.shot <= 0 && !this.act) { this.tell('whistle'); this.tell('violation'); this.inbound(1 - this.offence); this.stop(); return; }
    }
    // A shot already in the air still counts.
    if (this.expired && this.phase !== 'shot') { this.close(); return; }
    this.officials(dt);

    switch (this.phase) {
      case 'tip': {
        const [a, b] = [teams[0][4], teams[1][4]], ref = this.refs[0];
        for (const p of [...teams[0], ...teams[1]]) {
          const s = p.team ? 1 : -1, ring = p.n * 1.45 + (p.team ? 0.7 : 0);
          if (p.n === 4) p.go(0, s * 0.55, 3); else p.go(Math.sin(ring) * 2.6, Math.cos(ring) * 2.6, 3.4);
          p.hold(p.arrived(0.5) ? 'guard' : null);
        }
        ref?.go(-0.75, 0, 3);
        if (this.flight > 0) {
          const before = this.flight; this.flight -= dt;
          if (before > 0.6 && this.flight <= 0.6) for (const p of [a, b]) { p.play('rebound', { rate: 1.3 }); p.jump(0.55); }
          if (this.flight <= 0) { const won = this.chance(0.55) ? 0 : 1, to = teams[won][0]; this.offence = won; this.arrow = 1 - won; this.phase = 'pass'; this.target = to; this.steal = null; this.flight = 0.45; ball.send({ u: to.u, v: to.v, h: 1.3 }, 0.45); this.tell('tip', won); }
          return;
        }
        if (ref) ball.carry(ref.hand('R', 0.13));
        if (this.timer > 7 || (this.timer > 3 && a.arrived(0.3) && b.arrived(0.3) && ref?.arrived(0.4))) { ball.u = 0; ball.v = 0; ball.held = false; ball.dh = 6.6; ball.du = ball.dv = 0; this.flight = 1.05; this.tell('whistle'); }
        return;
      }
      case 'dead': {
        // After a basket the other side fetches the ball from under it.
        this.shape(attack, defend, hoop, way, false);
        if (this.timer > 2.2) this.inbound(this.offence);
        return;
      }
      case 'inbound': {
        const taker = this.shooter as Hooper, base = -way * (V + 0.35), at = { u: 1.6, v: base }, guard = this.target!;
        this.shape(attack, defend, hoop, way, true, taker);
        if (!ball.held && taker.distance(ball) > 1 && ball.h < 1.5 && taker.distance(at) > 1.6 && Math.abs(ball.v) < V + 5 && this.timer < 5) { taker.go(ball.u, ball.v, 4.6); return; }
        ball.carry(between(taker.hand('L', 0.13), taker.hand('R', 0.13)));
        taker.hold('hold');
        taker.go(at.u, at.v, 3.4);
        guard.go(-0.6, base + way * 4.5, 3.6);
        if (this.timer > 6 || (taker.distance(at) < 0.4 && guard.arrived(1.2) && this.timer > 1.4)) { taker.hold(null); this.phase = 'live'; this.pass(taker, guard); }
        return;
      }
      case 'free': {
        const p = this.shooter!, line = { u: 0, v: this.hoop(p.team).v - this.way(p.team) * 4.19 }, all = [...teams[1 - p.team], ...teams[p.team].filter((o) => o !== p)];
        all.forEach((o, i) => { const s = i % 2 ? 1 : -1, deep = i < 6 ? 1.0 + Math.floor(i / 2) * 1.05 : 7.4; o.go(s * (i < 6 ? 2.7 : 1.9), this.hoop(p.team).v - this.way(p.team) * deep, 2.4); if (o.arrived(0.5)) o.hold('hold'); });
        p.go(line.u, line.v, 2.2);
        if (this.flight > 0) { this.flight -= dt; if (this.flight <= 0) this.rim(); return; }
        if (this.timer < 0) return;
        if (this.act === 'jump') { ball.carry(between(p.hand('L', 0.12), p.hand('R', 0.12))); if (p.motion.strikes()) this.release(); return; }
        if (!p.arrived(0.25)) { ball.carry(this.refs[0]?.hand('R') ?? p.hand('R')); return; }
        ball.carry(between(p.hand('L', 0.12), p.hand('R', 0.12))); p.hold('hold');
        if (this.timer > 3.5) { p.stay(); p.fixed = Math.atan2(-p.u, this.hoop(p.team).v - p.v); this.act = 'jump'; p.play('shot'); this.timer = 0; }
        return;
      }
      case 'shot': {
        this.shape(attack, defend, hoop, way, false);
        // Everyone near the basket turns for the rebound.
        for (const t of teams) for (const p of t) if (p !== this.shooter && p.distance(hoop) < 5) p.go(hoop.u + (p.u - hoop.u) * 0.6, hoop.v + (p.v - hoop.v) * 0.6, 3);
        this.flight -= dt;
        if (this.flight <= 0) this.rim();
        return;
      }
      case 'loose': {
        const t = Math.max(0.1, ball.falls(2.3)), spot = ball.after(t), all = [...teams[0], ...teams[1]].sort((a, b) => a.distance(spot) - (a.team === this.offence ? 0 : 0.9) - b.distance(spot) + (b.team === this.offence ? 0 : 0.9));
        this.shape(attack, defend, hoop, way, false);
        all.slice(0, 3).forEach((p) => p.go(clamp(spot.u, -U, U), clamp(spot.v, -V, V), p.fast));
        const p = all[0];
        if (p.distance(ball) < 1.25 && ball.h < 2.75 && ball.dh < 1.5) {
          if (ball.h > 1.7 && !p.airborne && !p.motion.busy) { p.play('rebound', { rate: 1.4 }); p.jump(0.35); }
          if (p.distance(ball) < 0.95 && ball.h < p.h + 2.35) { this.tell('rebound', p.team); if (this.match) this.match.tally[p.team].boards++; this.give(p); this.think = 0.8; }
        } else if (this.timer > 6 || Math.abs(ball.v) > V + 3 || Math.abs(ball.u) > U + 3) { this.tell('whistle'); this.inbound(1 - this.offence); this.stop(); }
        return;
      }
      case 'pass': {
        this.shape(attack, defend, hoop, way, true);
        const to = this.steal ?? this.target!, before = this.flight;
        this.flight -= dt;
        if (before > 0.16 && this.flight <= 0.16) to.play('catchChest');
        if (this.flight <= 0) { if (this.steal) this.tell('steal', to.team); this.steal = null; this.give(to); }
        return;
      }
      default: this.handle(dt);
    }
  }

  private handle(dt: number): void {
    const { ball, teams } = this, p = this.owner;
    if (!p) { this.phase = 'loose'; return; }
    const attack = teams[this.offence], defend = teams[1 - this.offence], hoop = this.hoop(this.offence), way = this.way(this.offence);
    this.shape(attack, defend, hoop, way, true, p);
    if (this.act) {
      this.stuck += dt;
      if (p.motion.strikes()) {
        if (this.act === 'pass') {
          const to = this.target!, d = p.distance(to);
          ball.carry(between(p.hand('L', 0.12), p.hand('R', 0.12)));
          const lurking = defend.find((o) => o.distance({ u: (p.u + to.u) / 2, v: (p.v + to.v) / 2 }) < 1.1);
          this.steal = lurking && this.chance(0.16) ? lurking : null;
          const end = this.steal ?? to;
          this.flight = Math.max(0.25, d / 12.5);
          ball.send({ ...end.ahead(0, 1.25, 0.35), u: end.u + end.du * this.flight * 0.7, v: end.v + end.dv * this.flight * 0.7 }, this.flight);
          p.fixed = null; p.hold(null); this.owner = null; this.phase = 'pass'; this.act = null;
        } else if (this.act !== 'jump' && this.act !== 'dunk' && this.spec.official && this.chance(0.16)) this.foul(p);
        else this.release();
      } else if (!p.motion.busy || this.stuck > 2) { this.act = null; p.fixed = null; }
      return;
    }

    const spot = this.place(p.team, p.spot), far = p.distance(hoop);
    // Last seconds: put it up from wherever they are.
    if (this.clock < 1.6 && far < 15) { this.shoot(p, 'jump'); return; }
    this.think -= dt;
    if (this.drive) {
      const o = this.guard(p), swerve = o.distance(p) < 1.5 ? (p.u - o.u > 0 ? 1 : -1) * 1.1 : 0;
      p.go(hoop.u + swerve, hoop.v - way * 0.7, 5.8);
      if (far < 2.5) { this.shoot(p, this.spec.dunks && p.n > 1 && this.room(p) > 0.9 && this.chance(0.5) ? 'dunk' : 'layup'); return; }
      if (this.think < -2.5) this.drive = false;
    } else p.go(spot.u, spot.v, far > 11 ? 5.2 : 2.6);
    if (this.think < 0 && !this.drive && far < 10.5) {
      this.think = this.between(0.8, 2);
      const room = this.room(p), late = this.shotClock < 6 || this.clock < 6 || this.timer > 22;
      if (far < 7.7 && (room > 1.9 ? this.chance(0.55) : this.chance(late ? 0.6 : 0.1))) { this.shoot(p, 'jump'); return; }
      if (this.chance(late ? 0.6 : 0.26)) { this.drive = true; this.think = 0; return; }
      const mates = attack.filter((m) => m !== p).map((m) => ({ m, value: Math.min(this.room(m), 4) + this.random() * 2.5 - Math.abs(p.distance(m) - 5) * 0.15 })).sort((a, b) => b.value - a.value);
      if (mates[0]) { this.pass(p, mates[0].m); return; }
    } else if (this.think < 0) this.think = 0.4;
    // Off the ball, two of them swap places now and then.
    if (this.chance(dt * 0.35)) { const free = attack.filter((m) => m !== p), a = this.pick(free), b = this.pick(free); [a.spot, b.spot] = [b.spot, a.spot]; }

    // The dribble: down from the hand, off the floor and back.
    p.hold('dribble');
    const rate = 1.55 + Math.min(1, p.speed / 5) * 0.6, before = this.beat;
    this.beat = (this.beat + dt * rate) % 1;
    const phase = this.beat, high = Math.abs(1 - 2 * phase) ** 1.35, hand = p.ahead(-0.34, 0.86, 0.36 + Math.min(0.25, p.speed * 0.05));
    p.motion.press = phase < 0.3 ? phase / 0.3 : Math.max(0, 1 - (phase - 0.3) / 0.5);
    ball.carry({ u: hand.u, v: hand.v, h: ball.radius + (hand.h - ball.radius) * high });
    if (before < 0.5 && phase >= 0.5) this.tell('bounce');
  }

  /** Moves everyone who has nothing better to do: attackers to their spots, defenders between their man and the basket. */
  private shape(attack: Hooper[], defend: Hooper[], hoop: Spot, way: number, ready: boolean, except?: Hooper): void {
    const now = this.owner ?? this.target;
    for (const p of attack) {
      if (p === except || p.motion.busy) continue;
      const s = this.place(p.team, p.spot), wander = Math.sin(this.timer * 0.7 + p.n * 2.1) * 0.8;
      if (this.owner !== p) p.hold(p.distance(hoop) < 9 && p.speed < 1.5 ? 'hold' : null);
      p.go(s.u + wander, s.v + wander * 0.4, p.distance(s) > 5 ? 5.4 : 2.8);
    }
    for (const o of defend) {
      if (o === except || o.motion.busy) continue;
      const man = this.guard(o), at = this.place(man.team, man.spot), on = man === now && ready, mu = on || man.distance(hoop) < 9.5 ? man.u : at.u, mv = on || man.distance(hoop) < 9.5 ? man.v : at.v;
      const du = hoop.u - mu, dv = hoop.v - mv, d = Math.hypot(du, dv) || 1, gap = Math.min(on ? (this.drive ? 0.7 : 1.15) : 1.9, d * 0.6);
      let u = mu + du / d * gap, v = mv + dv / d * gap;
      // In their own half the defence waits at the arc.
      if (Math.abs(hoop.v - v) > 10.5) { v = hoop.v - way * 9.2; u *= 0.6; }
      const away = o.distance({ u, v });
      if (away > 0.35) o.go(u, v, clamp(away * 2.2, 1.2, this.drive && on ? 5.6 : 5.8)); else o.stay();
      o.watch = on ? man : { u: (man.u + this.ball.u) / 2, v: (man.v + this.ball.v) / 2 };
      o.hold(o.speed > 3.4 || !ready ? null : on ? 'guardSet' : 'guard');
    }
  }

  private officials(_dt: number): void {
    if (this.phase === 'tip') return;
    const { refs, ball, spec: { half: [U, V] } } = this, way = this.way(this.offence), busy = this.phase === 'free' && this.timer < 2;
    refs.forEach((r, i) => {
      const at = [{ u: U + 0.7, v: ball.v * 0.45 - way * 3.5 }, { u: -U * 0.62, v: way * (V + 0.8) }, { u: -U - 0.8, v: way * (this.spec.rim - 6) }][i];
      r.watch = ball;
      if (r.distance(at) > 1.3 || !r.arrived(0.5)) r.go(at.u, at.v, 5); else r.stay();
      if (!r.motion.busy) r.hold(busy && i === 0 ? 'whistle' : null);
    });
  }

  protected override dress(): void {
    const { owner, act, ball, shooter } = this;
    if (owner && act) { const down = act !== 'pass' && owner.motion.untilContact < 0.12; ball.carry(down ? owner.hand('R', 0.14) : between(owner.hand('L', 0.13), owner.hand('R', 0.13))); } else if (this.phase === 'inbound' && ball.held && shooter) ball.carry(between(shooter.hand('L', 0.13), shooter.hand('R', 0.13)));
  }
}

const between = (a: Point, b: Point): Point => ({ u: (a.u + b.u) / 2, v: (a.v + b.v) / 2, h: (a.h + b.h) / 2 });
