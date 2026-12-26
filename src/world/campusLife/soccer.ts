/** A match of soccer: two sides that hold a shape, pass, press, shoot and restart by the rules, more or less. */
import type { LocalKind } from '../../types/game';
import { clamp } from '../../game/people/quat';
import { Athlete, Ball, type Field, type Point, type Spot } from './athlete';
import { Scene } from './game';
import { ballSkin, kit, SHORTS_MEN, type Team } from './kits';

export interface Side { team: Team; keeper: number }
export interface SoccerSpec {
  name: string; field: Field;
  /** Half the width and half the length between the goals. */
  half: readonly [u: number, v: number];
  sides: readonly [Side, Side];
  /** Players on a side, keeper included. */
  count: number;
  kind?: LocalKind;
  referee?: boolean;
}

/** Shape as shares of the half width and of the length from the own goal. */
const SHAPES: Record<number, readonly (readonly [number, number])[]> = {
  11: [[-0.68, 0.2], [-0.24, 0.16], [0.24, 0.16], [0.68, 0.2], [-0.5, 0.42], [0, 0.36], [0.5, 0.42], [-0.6, 0.64], [0, 0.7], [0.6, 0.64]],
  7: [[-0.45, 0.2], [0.45, 0.2], [0, 0.38], [-0.6, 0.5], [0.6, 0.5], [0, 0.68]],
  6: [[-0.45, 0.2], [0.45, 0.2], [0, 0.42], [-0.45, 0.64], [0.45, 0.64]],
};
const GOAL = 3.66, BAR = 2.44;

class Player extends Athlete {
  team = 0;
  keeper = false;
  slot: readonly [number, number] = [0, 0];
  /** What the coming kick should do. */
  kick: { to: Point; time: number; roll: number } | null = null;
  rest = 0;
}

export class Soccer extends Scene {
  private readonly ball: Ball;
  private readonly players: Player[] = [];
  private readonly referee: Athlete | null = null;
  private owner: Player | null = null;
  private last: Player | null = null;
  private receiver: Player | null = null;
  private phase: 'play' | 'dead' | 'restart' | 'cheer' = 'restart';
  private timer = 2;
  private taker: Player | null = null;
  private place: Spot = { u: 0, v: 0 };
  private restart: 'kickoff' | 'goal' | 'corner' | 'throw' = 'kickoff';
  private think = 0;
  private dive = false;
  readonly score = [0, 0];

  constructor(private readonly spec: SoccerSpec) {
    super(spec.name, spec.field, Math.max(...spec.half));
    const { field, count, sides, half } = spec;
    this.ground = [half[0] + 5, half[1] + 6];
    this.balls.push(this.ball = new Ball(field, 0.11, ballSkin('soccer'), 0.58, 2.1));
    for (const team of [0, 1]) for (let i = 0; i < count; i++) {
      const side = sides[team], keeper = i === 0, look = kit(keeper ? { ...side.team, wear: { ...side.team.wear, top: side.keeper } } : side.team, i);
      const p = this.add(new Player(field, { id: `${spec.name}_${team}_${i}`, kind: spec.kind ?? 'soccer_player', look, at: { u: 0, v: 0 }, fast: 6 + ((i * 7 + team * 3) % 5) * 0.32 }));
      p.team = team; p.keeper = keeper;
      if (!keeper) p.slot = SHAPES[count][i - 1];
      this.players.push(p);
      const at = this.home(p, { u: 0, v: 0 });
      p.u = at.u; p.v = at.v;
    }
    if (spec.referee) this.referee = this.add(new Athlete(field, { id: `${spec.name}_ref`, kind: 'umpire', look: kit({ pool: SHORTS_MEN, wear: { top: 0xd8e23a, trim: 0x16181c, ink: 0x16181c, bottom: 0x16181c, sleeve: 0.2, socks: 0x16181c, kneeSocks: true, number: -1 } }, 5), at: { u: half[0] * 0.3, v: 0 }, fast: 5.4 }));
    this.set('kickoff', { u: 0, v: 0 }, 0);
  }

  /** The way a team attacks along v. */
  private way(team: number): 1 | -1 { return team ? -1 : 1; }

  /** Where a player belongs, given where the ball is. */
  private home(p: Player, ball: Spot): Spot {
    const [U, V] = this.spec.half, way = this.way(p.team);
    if (p.keeper) {
      const off = clamp(Math.hypot(ball.u, ball.v + way * V) * 0.16, 1.2, 9);
      const a = Math.atan2(ball.u, ball.v * way + V);
      return { u: Math.sin(a) * off * 0.9, v: way * (-V + Math.max(0.6, Math.cos(a) * off * 0.7)) };
    }
    const attack = this.owner ? (this.owner.team === p.team ? 0.12 : -0.05) : 0, along = ball.v * way / V;
    const [su, sv] = p.slot;
    return { u: clamp(su * U * 0.92 + (ball.u - su * U) * 0.22, -U + 1, U - 1), v: way * clamp((sv * 2 - 1 + attack) * V * 0.78 + along * V * 0.42, -V * 0.9, V * 0.86) };
  }

  private set(restart: Soccer['restart'], place: Spot, team: number): void {
    this.restart = restart; this.place = place; this.phase = 'restart'; this.timer = 0;
    this.owner = this.receiver = null;
    const near = this.players.filter((p) => p.team === team && (restart === 'goal' ? p.keeper : !p.keeper)).sort((a, b) => a.distance(place) - b.distance(place));
    this.taker = near[0];
  }

  private launch(p: Player): void {
    const { kick } = p, { ball } = this;
    if (!kick) return;
    p.kick = null;
    if (kick.roll > 0) ball.roll(kick.to, kick.roll); else ball.send(kick.to, kick.time);
    this.owner = null;
    this.last = p;
    p.rest = 0.5;
  }

  /** Draws the foot back. The ball leaves when the foot meets it. */
  private strike(p: Player, to: Point, time: number, roll = 0, hard = false): void {
    p.kick = { to, time, roll };
    p.fixed = Math.atan2(to.u - p.u, to.v - p.v);
    if (this.restart === 'throw' && this.phase === 'restart') p.play('throwIn'); else p.play(hard ? 'kick' : 'pass', { mirror: this.chance(0.2) });
    p.go(p.u + Math.sin(p.fixed) * 0.6, p.v + Math.cos(p.fixed) * 0.6, 1.6);
    this.dive = false;
  }

  /** Metres of clear grass between a point and the nearest opponent. */
  private room(at: Spot, team: number): number {
    let best = 99;
    for (const o of this.players) if (o.team !== team) best = Math.min(best, o.distance(at));
    return best;
  }

  private pass(p: Player, long = false): boolean {
    const way = this.way(p.team), V = this.spec.half[1];
    let best: Player | null = null, top = -9;
    for (const m of this.players) {
      if (m === p || m.team !== p.team || (m.keeper && p.v * way > -V * 0.4)) continue;
      const d = p.distance(m);
      if (d < 5 || d > (long ? 45 : 30)) continue;
      const mid = { u: (p.u + m.u) / 2, v: (p.v + m.v) / 2 }, value = (m.v - p.v) * way * 0.09 + Math.min(this.room(m, p.team), 8) * 0.28 + Math.min(this.room(mid, p.team), 5) * 0.3 - Math.abs(d - 14) * 0.035 + this.random() * 1.6 - (m === this.last ? 1.2 : 0);
      if (value > top) { top = value; best = m; }
    }
    if (!best) return false;
    const d = p.distance(best), lead = d / 13, to = { u: best.u + best.du * lead + this.between(-0.8, 0.8), v: best.v + best.dv * lead + way * Math.min(2, d * 0.08), h: 0.15 };
    this.receiver = best;
    if (d > 24 || long) this.strike(p, to, 0.7 + d / 24, 0, true); else this.strike(p, to, 0, 4.5);
    return true;
  }

  private shoot(p: Player): void {
    const way = this.way(p.team), V = this.spec.half[1], d = Math.hypot(p.u, way * V - p.v), wide = this.chance(0.3);
    const to = { u: (this.chance(0.5) ? 1 : -1) * this.between(wide ? 3.2 : 1.2, wide ? 5.5 : 3.3), v: way * (V + 0.4), h: this.between(0.3, wide ? 3.4 : 1.9) };
    this.receiver = null;
    this.strike(p, to, d / this.between(19, 25), 0, true);
  }

  private decide(p: Player): void {
    const way = this.way(p.team), [, V] = this.spec.half, left = V - p.v * way, room = this.room(p, p.team);
    if (p.keeper) { this.pass(p, true); return; }
    if (left < 24 && Math.abs(p.u) < 6 + left * 0.55 && this.chance(left < 14 ? 0.75 : 0.35)) { this.shoot(p); return; }
    if (room < 2.6 ? this.chance(0.8) : this.chance(0.34)) this.pass(p, this.chance(0.12));
  }

  protected play(dt: number): void {
    const { ball, players, spec: { half: [U, V] } } = this;
    for (const p of players) {
      p.rest = Math.max(0, p.rest - dt);
      if (p.motion.strikes() && p.kick) {
        this.launch(p);
        if (this.phase === 'restart') { this.phase = 'play'; this.taker = null; }
      }
      if (!p.motion.busy) p.fixed = null;
      p.watch = ball;
    }
    if (this.referee) {
      const r = this.referee;
      r.watch = ball;
      const at = { u: ball.u * 0.6 + 9, v: ball.v * 0.82 - 3 };
      if (r.distance(at) > 5) r.go(at.u, at.v, 4.2);
      if (this.phase === 'dead' && !r.motion.busy) r.hold('whistle'); else r.hold(null);
    }

    if (this.phase === 'cheer') {
      this.timer -= dt;
      const star = this.last!;
      for (const p of players) {
        const ours = p.team === star.team;
        p.pose = ours && this.timer > 0.6 ? 'cheer' : 'stand';
        if (p === star) p.go(p.u > 0 ? U - 4 : -U + 4, this.way(p.team) * (V - 9), 5);
        else if (ours && !p.keeper) p.go(star.u + p.slot[0] * 3, star.v + p.slot[1] * 3 - 1, 5.2);
        else if (!ours) { const h = this.home(p, { u: 0, v: 0 }); p.go(h.u, h.v, 1.7); }
      }
      if (this.timer <= 0) { for (const p of players) p.pose = 'stand'; this.set('kickoff', { u: 0, v: 0 }, 1 - star.team); }
      return;
    }
    if (this.phase === 'dead') {
      this.timer -= dt;
      for (const p of players) { const h = this.home(p, ball); p.go(h.u, h.v, 2.4); }
      if (this.timer <= 0) this.set(this.restart, this.place, 1 - (this.last?.team ?? 0));
      return;
    }
    if (this.phase === 'restart') { this.resume(dt); return; }

    const { owner } = this;
    if (owner) {
      const way = this.way(owner.team);
      this.think -= dt;
      if (!owner.motion.busy) {
        // Dribbling: at the goal, bending away from whoever is closest.
        let au = -owner.u * 0.5, av = way * V - owner.v;
        const n = Math.hypot(au, av) || 1; au /= n; av /= n;
        for (const o of players) if (o.team !== owner.team) { const d = owner.distance(o); if (d < 5) { au += (owner.u - o.u) / d * (5 - d) * 0.3; av += (owner.v - o.v) / d * (5 - d) * 0.18; } }
        const m = Math.hypot(au, av) || 1;
        owner.go(clamp(owner.u + au / m * 5, -U + 0.8, U - 0.8), clamp(owner.v + av / m * 5, -V + 1, V - 1), owner.keeper ? 1.5 : 4.6);
        if (this.think < 0) { this.think = this.between(0.45, 0.9); this.decide(owner); }
      }
      if (this.owner) {
        const touch = 0.42 + 0.24 * Math.abs(Math.sin(owner.u * 1.7 + owner.v * 1.7)) * Math.min(1, owner.speed / 3), a = owner.speed > 0.8 ? Math.atan2(owner.du, owner.dv) : owner.heading;
        const u = owner.u + Math.sin(a) * touch - Math.cos(a) * 0.08, v = owner.v + Math.cos(a) * touch + Math.sin(a) * 0.08, k = 1 - Math.exp(-14 * dt);
        ball.held = false;
        ball.du = (u - ball.u) * k / dt; ball.dv = (v - ball.v) * k / dt; ball.dh = 0;
        for (const o of players) if (o.team !== owner.team && o.rest <= 0 && o.distance(ball) < 0.95 && !owner.motion.busy) {
          o.rest = 0.7;
          if (this.chance(0.42)) { owner.rest = 1.1; this.owner = o; this.last = o; this.think = 0.35; break; }
        }
      }
    }

    // Everybody else: chase, press, receive, or keep the shape.
    const spare = ball.after(0.5), order = players.filter((p) => !p.keeper && p !== this.owner).map((p) => ({ p, d: p.distance(this.owner ?? spare) })).sort((a, b) => a.d - b.d);
    const chasing = new Set<Player>();
    for (const team of [0, 1]) {
      const group = order.filter(({ p }) => p.team === team);
      if (this.owner?.team === team) continue;
      if (group[0]) chasing.add(group[0].p);
    }
    if (this.receiver && !this.owner) chasing.add(this.receiver);
    const goingIn = !this.owner && this.last && Math.abs(ball.v) < V && ball.speed > 11 && this.last.team !== undefined;
    for (const p of players) {
      if (p === this.owner || p.motion.busy) continue;
      if (p.keeper) { this.keep(p, Boolean(goingIn)); continue; }
      if (chasing.has(p)) {
        const t = clamp(p.distance(ball) / 7, 0.05, 2), at = this.owner ? { u: this.owner.u + this.owner.du * 0.25, v: this.owner.v + this.owner.dv * 0.25 - this.way(this.owner.team) * -0.7 } : ball.after(ball.h > 1.2 ? ball.falls(0.3) : t);
        p.go(clamp(at.u, -U - 2, U + 2), clamp(at.v, -V - 1, V + 1));
      } else {
        const h = this.home(p, ball), mark = this.owner && this.owner.team !== p.team ? this.nearest(p) : null;
        if (mark && p.distance(mark) < 9) { h.u += (mark.u - h.u) * 0.55; h.v += (mark.v - this.way(p.team) * 1.5 - h.v) * 0.4; }
        if (p.distance(h) > 1.6 || !p.arrived(0.8)) p.go(h.u, h.v, clamp(p.distance(h) * 0.55, 1.5, 5.6)); else p.stay();
      }
    }

    // Control of a loose ball.
    if (!this.owner && ball.h < 1.1) for (const p of players) {
      if (p.rest > 0 || (p === this.last && p.rest > 0) || p.distance(ball) > (p.keeper ? 1.1 : 0.75)) continue;
      if (ball.speed > 15 && !p.keeper && this.chance(0.5)) { p.rest = 0.4; continue; }
      this.owner = p; this.last = p; this.receiver = null; this.think = p.keeper ? 1.2 : 0.35;
      break;
    }
    this.lines();
  }

  private nearest(p: Player): Player | null {
    let best: Player | null = null, d = 99;
    for (const o of this.players) if (o.team !== p.team && !o.keeper && p.distance(o) < d) { d = p.distance(o); best = o; }
    return best;
  }

  private keep(p: Player, shot: boolean): void {
    const { ball } = this, [, V] = this.spec.half, own = -this.way(p.team) * V;
    if (shot && Math.sign(ball.dv) === Math.sign(own) && Math.abs(own - ball.v) < 26) {
      const t = (p.v - ball.v) / ball.dv, u = ball.u + ball.du * t, h = ball.h + ball.dh * t - 4.9 * t * t, across = u - p.u;
      if (t > 0 && Math.abs(u) < GOAL + 0.8 && h < BAR + 0.5) {
        if (t < 0.42 && !this.dive) {
          this.dive = true;
          p.fixed = Math.atan2(ball.u - p.u, ball.v - p.v);
          // Facing the ball, the keeper's right is on this side of the field.
          const right = across * Math.cos(p.fixed) < 0;
          if (Math.abs(across) > 0.9) p.play('dive', { mirror: !right, rate: 0.32 / Math.max(0.2, t) }); else p.play(h > 1.5 ? 'catchHigh' : 'catchChest');
          if (Math.abs(across) < 2.5 && this.chance(0.72)) {
            const saver = p;
            // Parried or held on the way past.
            this.save = { p: saver, t, hold: Math.abs(across) < 1.1 };
          }
        } else if (!this.dive) p.go(clamp(u, -3, 3), p.v, 4.5);
        return;
      }
    }
    const h = this.home(p, ball);
    p.go(h.u, h.v, 3);
  }
  private save: { p: Player; t: number; hold: boolean } | null = null;

  /** Goals, throw-ins, corners and goal kicks. */
  private lines(): void {
    const { ball, spec: { half: [U, V] } } = this;
    if (this.save) {
      this.save.t -= 1 / 60;
      if (this.save.t <= 0.02) {
        const { p, hold } = this.save;
        this.save = null; this.last = p;
        if (hold) { this.owner = p; this.think = 1.6; ball.stop(); } else { ball.dv *= -0.25; ball.du = Math.sign(ball.u - p.u || 1) * 7; ball.dh = 2.5; }
      }
      return;
    }
    const team = this.last?.team ?? 0;
    if (Math.abs(ball.v) > V + 0.12) {
      const end = Math.sign(ball.v), attacked = end === this.way(0) ? 0 : 1;
      if (Math.abs(ball.u) < GOAL && ball.h < BAR) {
        this.score[attacked]++;
        if (this.last && this.last.team !== attacked) this.last = this.players.find((p) => p.team === attacked && !p.keeper)!;
        ball.du *= 0.1; ball.dv *= 0.12;
        this.phase = 'cheer'; this.timer = 6; this.owner = null;
        return;
      }
      this.owner = null; this.phase = 'dead'; this.timer = 1.6;
      if (team === attacked) { this.restart = 'goal'; this.place = { u: Math.sign(ball.u) * 5, v: end * (V - 5.5) }; } else { this.restart = 'corner'; this.place = { u: Math.sign(ball.u) * (U - 0.3), v: end * (V - 0.3) }; }
    } else if (Math.abs(ball.u) > U + 0.12) {
      this.owner = null; this.phase = 'dead'; this.timer = 1.2;
      this.restart = 'throw'; this.place = { u: Math.sign(ball.u) * (U + 0.25), v: ball.v };
    }
  }

  private resume(dt: number): void {
    const { ball, place, taker, players } = this, [U, V] = this.spec.half;
    if (!taker) { this.phase = 'play'; return; }
    const kickoff = this.restart === 'kickoff';
    for (const p of players) {
      if (p === taker || p.motion.busy) continue;
      const h = this.home(p, kickoff ? { u: 0, v: 0 } : place);
      if (kickoff && !p.keeper) { h.v = -this.way(p.team) * Math.max(1.2, -this.way(p.team) * h.v); if (p.team !== taker.team && Math.hypot(h.u, h.v) < 9.2) h.v = -this.way(p.team) * 9.4; }
      if (this.restart === 'corner' && !p.keeper && p.slot[1] > 0.3) { h.u = p.slot[0] * 9; h.v = Math.sign(place.v) * (V - 5 - p.slot[1] * 7); }
      p.go(h.u, h.v, clamp(p.distance(h) * 0.5, 1.4, 5));
    }
    if (taker.motion.busy) return;
    // The ball is walked to its place and set down.
    const thrown = this.restart === 'throw', facing = kickoff ? this.way(taker.team) > 0 ? 0 : Math.PI : Math.atan2(-place.u, thrown ? 0.001 : (this.restart === 'corner' ? Math.sign(place.v) * (V - 9) : 0) - place.v);
    const back = thrown ? 0 : 0.45, at = { u: place.u - Math.sin(facing) * back, v: place.v - Math.cos(facing) * back };
    if (ball.speed < 1 || Math.hypot(ball.u - place.u, ball.v - place.v) > 12) ball.stop();
    taker.go(at.u, at.v, 3.4);
    if (taker.distance(at) > 0.5) { this.timer = 0; return; }
    if (thrown) { taker.hold('keepHold'); ball.carry(midway(taker.hand('L'), taker.hand('R'))); } else { ball.u = place.u; ball.v = place.v; ball.h = ball.radius; ball.stop(); }
    taker.fixed = facing;
    this.timer += dt;
    if (this.timer < (kickoff ? 2.4 : 1.1)) return;
    taker.hold(null);
    if (this.restart === 'corner') {
      const to = { u: this.between(-3, 3), v: Math.sign(place.v) * (V - this.between(5, 10)), h: 1.2 };
      this.receiver = null;
      this.strike(taker, to, U / 20 + 0.4, 0, true);
    } else if (!this.pass(taker, this.restart === 'goal')) this.strike(taker, { u: place.u * 0.6, v: place.v + this.way(taker.team) * 9, h: 0.3 }, 0.9);
    if (thrown && taker.kick) { taker.kick.roll = 0; const t = taker.kick; t.time = clamp(Math.hypot(t.to.u - taker.u, t.to.v - taker.v) / 11, 0.5, 1.6); t.to.h = 0.4; }
  }

  protected override dress(): void {
    const { taker, ball } = this;
    if (this.phase === 'restart' && this.restart === 'throw' && taker && ball.held) ball.carry(midway(taker.hand('L'), taker.hand('R')));
    if (this.owner?.keeper) { this.owner.hold('keepHold'); ball.carry(midway(this.owner.hand('L'), this.owner.hand('R'))); } else for (const p of this.players) if (p.keeper && p !== this.owner && !p.motion.busy) p.hold('field');
  }
}

const midway = (a: Point, b: Point): Point => ({ u: (a.u + b.u) / 2, v: (a.v + b.v) / 2, h: (a.h + b.h) / 2 });
