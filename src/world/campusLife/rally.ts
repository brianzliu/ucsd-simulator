/** Games over a net: tennis and beach volleyball. Every flight is worked out in advance, so whoever plays next knows where to be. */
import type { Look } from '../../game/people/wardrobe';
import { clamp } from '../../game/people/quat';
import { Athlete, Ball, type Field, type Point, type Spot } from './athlete';
import { Scene } from './game';
import { ballSkin, racket } from './kits';

const G = 9.81;

export class Tennis extends Scene {
  private readonly ball: Ball;
  private readonly players: Athlete[] = [];
  private server = 0;
  private side = 1;
  /** Whose stroke is next, where and when. */
  private next: { who: number; at: Point; t: number; miss: boolean; started: boolean; back: boolean } | null = null;
  private phase: 'ready' | 'serve' | 'rally' | 'over' = 'ready';
  private timer = 0;
  private hits = 0;

  constructor(name: string, field: Field, looks: readonly [Look, Look], colours: readonly [number, number] = [0x20252c, 0xb23a34]) {
    super(name, field, 14);
    this.balls.push(this.ball = new Ball(field, 0.034, ballSkin('tennis'), 0.74, 1.4));
    this.ball.mesh.scale.setScalar(1.8);
    for (const i of [0, 1]) {
      const p = this.add(new Athlete(field, { id: `${name}_${i}`, kind: 'tennis_player', look: looks[i], at: { u: 0, v: i ? 12.4 : -12.4 }, heading: i ? Math.PI : 0, fast: 6.6 }));
      p.tool = racket(colours[i]);
      this.players.push(p);
    }
  }

  /** From here to there, high enough over the net. */
  private flight(to: Point, pace: number): number {
    const { ball } = this, d = Math.hypot(to.u - ball.u, to.v - ball.v);
    let t = d / pace;
    for (let i = 0; i < 30; i++) {
      const k = -ball.v / (to.v - ball.v), h = ball.h + (to.h - ball.h) * k + G / 2 * t * t * k * (1 - k);
      if (h > 1.18) break;
      t += 0.04;
    }
    ball.send(to, t);
    return t;
  }

  /** Plans the reply to a ball that is on its way. */
  private expect(who: number, land: Point, t: number, late = 0.4): void {
    const { ball } = this, p = this.players[who], up = 0.74 * Math.abs(ball.dh - G * t), after = clamp((13 - Math.abs(land.v)) / Math.max(4, Math.abs(ball.dv) * 0.82), 0.22, Math.min(late + 0.25, up / G * 1.7));
    const at = { u: land.u + ball.du * 0.82 * after, v: land.v + ball.dv * 0.82 * after, h: Math.max(0.35, 0.034 + up * after - G / 2 * after * after) };
    const f = who ? -1 : 1, fore = at.u + f * 0.62, back = at.u - f * 0.62, useBack = Math.abs(back - p.u) + 0.5 < Math.abs(fore - p.u);
    const stand = { u: useBack ? back : fore, v: at.v - f * 0.45 };
    p.go(stand.u, stand.v, p.fast);
    this.next = { who, at, t: t + after, miss: p.distance(stand) > p.fast * (t + after - 0.25), started: false, back: useBack };
  }

  private over(): void { this.phase = 'over'; this.timer = 0; this.next = null; }

  protected play(dt: number): void {
    const { ball, players, next } = this;
    this.timer += dt;
    for (const p of players) { p.watch = ball; if (!p.motion.busy) p.hold('racket'); }
    if (this.phase === 'ready' || this.phase === 'over') {
      if (this.phase === 'over' && ball.speed > 0.1 && ball.h <= ball.radius) ball.stop();
      if (this.phase === 'over' && this.timer < 2.2) { for (const p of players) p.stay(); return; }
      if (this.phase === 'over') { this.phase = 'ready'; this.timer = 0; this.side = -this.side; if (this.chance(0.3)) this.server = 1 - this.server; }
      const s = players[this.server], r = players[1 - this.server], f = this.server ? -1 : 1;
      s.go(this.side * f * 0.8, -f * 12.1, 2); r.go(this.side * f * -3.2, f * 12.6, 2);
      ball.carry(s.hand('L'));
      if (this.timer > 2.6 && s.arrived(0.4)) { s.stay(); s.play('serve'); this.phase = 'serve'; this.timer = 0; s.fixed = this.server ? Math.PI : 0; }
      return;
    }
    if (this.phase === 'serve') {
      const s = players[this.server], f = this.server ? -1 : 1;
      if (this.timer < 0.5) ball.carry(s.hand('L'));
      else if (ball.held) { const top = s.ahead(-0.12, 2.62, 0.4); ball.send(top, 0.5); }
      if (s.motion.strikes()) {
        s.fixed = null;
        const to = { u: -this.side * f * this.between(1, 3.6), v: f * this.between(4.8, 6.2), h: 0.034 }, t = this.flight(to, 34);
        this.phase = 'rally'; this.hits = 1;
        this.expect(1 - this.server, to, t, 0.7);
      }
      return;
    }
    if (!next) return;
    next.t -= dt;
    const p = players[next.who], other = players[1 - next.who];
    if (!next.started && next.t < 0.44) {
      next.started = true;
      if (!next.miss) { p.fixed = next.who ? Math.PI : 0; p.play(next.back ? 'backhand' : 'forehand', { rate: 0.44 / Math.max(0.2, next.t) }); }
    }
    if (next.t > 0) return;
    p.fixed = null;
    if (next.miss) { this.over(); return; }
    this.hits++;
    const f = next.who ? -1 : 1, slip = this.chance(0.07 + this.hits * 0.012), attack = this.chance(0.35);
    Object.assign(ball, next.at);
    if (slip && this.chance(0.5)) { ball.send({ u: ball.u * 0.4, v: 0, h: 0.5 }, Math.abs(ball.v) / 20); this.netted = Math.abs(ball.v) / 20; this.over(); return; }
    const to = { u: slip ? (this.chance(0.5) ? 1 : -1) * 4.8 : (other.u > 0 ? -1 : 1) * this.between(attack ? 2.4 : 0.4, 3.6), v: f * this.between(attack ? 7 : 8.4, 10.9), h: 0.034 }, t = this.flight(to, attack ? 24 : 17);
    if (slip) { this.over(); return; }
    p.go(0, -f * 12.2, 4.4);
    this.expect(1 - next.who, to, t);
  }
  private netted = 0;

  protected override dress(dt: number): void {
    if (this.netted > 0) { this.netted -= dt; if (this.netted <= 0) { this.ball.du = 0.1; this.ball.dv *= -0.04; } }
  }
}

export class Volleyball extends Scene {
  private readonly ball: Ball;
  private readonly teams: [Athlete[], Athlete[]] = [[], []];
  private touch: { who: Athlete; team: number; n: number; at: Point; t: number; fail: boolean; begun: boolean } | null = null;
  private server = 0;
  private turn = 0;
  private timer = 0;
  private phase: 'ready' | 'serve' | 'rally' | 'over' = 'ready';

  constructor(name: string, field: Field, looks: readonly (readonly Look[])[], private readonly half: readonly [u: number, v: number] = [4, 8]) {
    super(name, field, 10);
    this.balls.push(this.ball = new Ball(field, 0.105, ballSkin('volley'), 0.25, 5));
    looks.forEach((team, t) => team.forEach((look, i) => this.teams[t].push(this.add(new Athlete(field, { id: `${name}_${t}_${i}`, kind: 'volleyball_player', look, at: this.spot(t, i), heading: t ? Math.PI : 0, fast: 5.2 })))));
  }

  private spot(team: number, i: number): Spot {
    const n = this.teams[team]?.length || 2, f = team ? 1 : -1, across = n < 3 ? (i ? 1 : -1) * 0.5 : [-0.55, 0.55, 0][i % 3], deep = n < 3 ? 0.55 : [0.68, 0.68, 0.3][i % 3];
    return { u: across * this.half[0], v: f * deep * this.half[1] };
  }

  /** Sends the ball to somebody, who starts moving at once. */
  private to(team: number, n: number, at: Point, t: number, avoid?: Athlete): void {
    this.ball.send(at, t);
    const who = [...this.teams[team]].filter((p) => p !== avoid || this.teams[team].length < 2).sort((a, b) => a.distance(at) - b.distance(at))[0], f = team ? -1 : 1;
    const stand = { u: at.u + (n === 2 ? f * 0.2 : 0), v: at.v - f * (n === 1 ? 0.08 : 0.5) };
    who.go(stand.u, stand.v, 5.2);
    this.touch = { who, team, n, at, t, fail: n === 0 && this.chance(0.21), begun: false };
  }

  protected play(dt: number): void {
    const { ball, teams, touch } = this, [U, V] = this.half;
    this.timer += dt;
    for (const t of [0, 1]) teams[t].forEach((p, i) => {
      p.watch = ball;
      if (p === touch?.who) return;
      if (!p.motion.busy) p.hold('volley');
      if (this.phase !== 'serve') { const s = this.spot(t, i); if (p.distance(s) > 0.7) p.go(s.u, s.v, 2.8); }
    });
    if (this.phase === 'over') {
      if (this.timer > 1.7) { this.phase = 'ready'; this.timer = 0; }
      return;
    }
    if (this.phase === 'ready' || this.phase === 'serve') {
      const s = teams[this.server][this.turn % teams[this.server].length], f = this.server ? -1 : 1;
      s.go(0.8 * f, -f * (V + 0.6), 2.6);
      ball.carry(mid(s.hand('L'), s.hand('R')));
      s.hold('keepHold');
      if (this.phase === 'ready' && this.timer > 1.1 && s.arrived(0.4)) { this.phase = 'serve'; s.play('spike', { rate: 0.8 }); s.fixed = this.server ? Math.PI : 0; }
      if (this.phase === 'serve' && s.motion.strikes()) {
        s.fixed = null; ball.carry(s.hand('R', 0.14));
        this.phase = 'rally';
        this.to(1 - this.server, 0, { u: this.between(-U * 0.7, U * 0.7), v: f * this.between(V * 0.4, V * 0.8), h: 0.95 }, 1.25);
      }
      return;
    }
    if (!touch) return;
    touch.t -= dt;
    const { who, team, n, at } = touch, f = team ? -1 : 1, lead = [0.24, 0.22, 0.34][n];
    if (!touch.begun && touch.t < lead + (n === 2 ? 0.06 : 0)) {
      touch.begun = true; who.stay(); who.fixed = team ? Math.PI : 0;
      if (!touch.fail) who.play((['bump', 'set', 'spike'] as const)[n]);
      if (n === 2) { who.jump(0.5); const wall = [...teams[1 - team]].sort((a, b) => Math.abs(a.v) - Math.abs(b.v))[0]; if (Math.abs(wall.v) < 2.4) { wall.play('block'); wall.jump(0.45); } }
    }
    if (touch.t > 0) return;
    who.fixed = null;
    if (touch.fail) { this.touch = null; this.phase = 'over'; this.timer = 0; this.server = 1 - team; this.turn++; return; }
    Object.assign(ball, at);
    if (n === 0) this.to(team, 1, { u: this.between(-1.2, 1.2), v: -f * 1.6, h: 2.1 }, 1.15, who);
    else if (n === 1) this.to(team, 2, { u: clamp(at.u + (at.u > 0 ? -2 : 2), -U + 1, U - 1), v: -f * 0.9, h: 2.75 }, 1.2, who);
    else this.to(1 - team, 0, { u: this.between(-U * 0.85, U * 0.85), v: f * this.between(V * 0.45, V * 0.92), h: 0.7 }, this.chance(0.3) ? 1.25 : 0.62);
  }
}
const mid = (a: Point, b: Point): Point => ({ u: (a.u + b.u) / 2, v: (a.v + b.v) / 2, h: (a.h + b.h) / 2 + 0.03 });
