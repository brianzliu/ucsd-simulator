/** Baseball and softball: a pitcher and a batter, real flights and bounces, and fielders who have to get there in time. */
import type { LocalKind } from '../../types/game';
import type { Look } from '../../game/people/wardrobe';
import { Athlete, Ball, type Field, type Point, type Spot } from './athlete';
import { Scene } from './game';
import { ballSkin, bat, glove, kit, type Team } from './kits';

export interface DiamondSpec {
  name: string; kind: LocalKind; field: Field;
  /** Distance between bases and from the plate to the rubber, in metres. */
  base: number; mound: number; fence: number;
  softball?: boolean;
  teams: readonly [Team, Team];
  /** Ends of the bench rail for each team, and the way out of it. */
  dugouts: readonly [{ from: Spot; to: Spot; out: Spot; heading: number }, { from: Spot; to: Spot; out: Spot; heading: number }];
}

/** Bearings from the plate in radians, positive towards first base, with the distance in base lengths. */
const polar = (turn: number, r: number): Spot => ({ u: -Math.sin(turn) * r, v: Math.cos(turn) * r });
const Q = Math.PI / 4;

class Ballplayer extends Athlete {
  team = 0;
  number = 0;
  route: Spot[] = [];
  /** Base they hold or run to, 1 to 4, or 0. */
  bound = 0;
  held = 0;
  out = false;
  bench: Spot = { u: 0, v: 0 };
  walk(pace: number, ...points: Spot[]): void { this.route = points; this.go(points[0].u, points[0].v, pace); this.gait = pace; }
  private gait = 3;
  follow(): void {
    if (this.route.length && this.distance(this.route[0]) < 0.7) { this.route.shift(); if (this.route.length) this.go(this.route[0].u, this.route[0].v, this.gait); }
  }
}

type Outcome = 'ball' | 'looking' | 'missed' | 'foul' | 'grounder' | 'liner' | 'fly' | 'homer';

export class Diamond extends Scene {
  private readonly ball: Ball;
  private readonly teams: [Ballplayer[], Ballplayer[]] = [[], []];
  private readonly umpire: Athlete;
  private readonly baseUmpire: Athlete;
  private readonly bases: Spot[];
  private readonly posts: Spot[];
  private fielding = 0;
  private order = [0, 0];
  private batter!: Ballplayer;
  private phase: 'change' | 'walkup' | 'ready' | 'pitch' | 'flight' | 'live' | 'return' | 'homer' = 'change';
  private timer = 0;
  private outcome: Outcome = 'ball';
  private holder: Ballplayer | null = null;
  private chaser: { p: Ballplayer; at: Spot; t: number; high: boolean } | null = null;
  private thrown: { to: Ballplayer; base: number; t: number } | null = null;
  private touched = false;
  private swung = false;
  private meet = 0;
  readonly count = { balls: 0, strikes: 0, outs: 0 };
  readonly score = [0, 0];

  constructor(private readonly spec: DiamondSpec) {
    super(spec.name, spec.field, spec.fence * 0.75);
    const { field, base: b, mound, softball, teams } = spec;
    this.bases = [{ u: 0, v: 0 }, polar(Q, b), polar(0, b * Math.SQRT2), polar(-Q, b), { u: 0, v: 0 }];
    this.posts = [{ u: 0, v: mound }, { u: 0, v: -1.55 }, polar(0.66, b * 1.1), polar(0.3, b * 1.42), polar(-0.66, b * 1.06), polar(-0.3, b * 1.42), polar(-0.5, spec.fence * 0.76), polar(0.02, spec.fence * 0.83), polar(0.5, spec.fence * 0.76)];
    this.balls.push(this.ball = new Ball(field, softball ? 0.049 : 0.037, ballSkin(softball ? 'softball' : 'baseball'), 0.45, softball ? 4 : 3.2));
    // The ball is shown a little larger than life, or nobody would see it.
    this.ball.mesh.scale.setScalar(1.7);
    for (const t of [0, 1]) for (let i = 0; i < 9; i++) {
      const look: Look = kit(teams[t], i + t * 3);
      const d = spec.dugouts[t], k = (i + 0.5) / 9, bench = { u: d.from.u + (d.to.u - d.from.u) * k, v: d.from.v + (d.to.v - d.from.v) * k };
      const p = this.add(new Ballplayer(field, { id: `${spec.name}_${t}_${i}`, kind: spec.kind, look, at: bench, heading: d.heading, fast: 6.4 + (i % 4) * 0.25 }));
      p.team = t; p.number = i; p.bench = bench;
      const mitt = glove(i === 1);
      p.worn.push({ object: mitt, bone: 'handL', x: 0, y: -0.11, z: 0.02 });
      const stick = bat(softball ? 0x2f3b55 : [0xc79a5b, 0x2a2724, 0xa8743d][i % 3]);
      p.tool = stick;
      stick.visible = false;
      this.teams[t].push(p);
    }
    const blue = { cap: 0x1b1d22, top: 0x2f4a72, bottom: 0x4a4f58 };
    this.umpire = this.add(new Athlete(field, { id: `${spec.name}_umpire`, kind: 'umpire', look: { template: 'black_m2', bag: null, ...blue }, at: { u: 0.25, v: -2.7 } }));
    this.baseUmpire = this.add(new Athlete(field, { id: `${spec.name}_umpire_2`, kind: 'umpire', look: { template: 'white_m3', bag: null, ...blue }, at: polar(0.9, b * 1.15) }));
    this.change(true);
    Object.assign(this.offence[0], { u: 2.4, v: -1.8 });
  }

  private get defence(): Ballplayer[] { return this.teams[this.fielding]; }
  private get offence(): Ballplayer[] { return this.teams[1 - this.fielding]; }
  private get pitcher(): Ballplayer { return this.defence[0]; }

  private equip(p: Ballplayer, what: 'glove' | 'bat' | 'none'): void {
    if (p.tool) p.tool.visible = what === 'bat';
    for (const { object } of p.worn) object.visible = what === 'glove';
  }

  /** Three out: the sides trade places. */
  private change(first = false): void {
    if (!first) this.fielding = 1 - this.fielding;
    Object.assign(this.count, { balls: 0, strikes: 0, outs: 0 });
    this.phase = 'change'; this.timer = 0;
    this.defence.forEach((p, i) => {
      const post = this.posts[i], { out } = this.spec.dugouts[p.team];
      this.equip(p, 'glove'); p.hold(null); p.bound = p.held = 0; p.fixed = null;
      if (first) { p.u = post.u; p.v = post.v; } else p.walk(4.2, out, post);
      p.watch = this.bases[0];
    });
    this.offence.forEach((p) => {
      this.equip(p, 'none'); p.hold(null); p.bound = p.held = 0; p.fixed = null; p.out = false;
      p.watch = this.posts[0];
      if (!first) p.walk(2.6, this.spec.dugouts[p.team].out, p.bench); 
    });
    this.holder = this.pitcher;
  }

  /** The next batter leaves the bench, and the one after picks up a bat. */
  private callBatter(): void {
    const team = 1 - this.fielding, next = this.offence[this.order[team] % 9];
    this.order[team]++;
    if (this.batter && this.batter.team === team && !this.batter.held && this.batter !== next) this.sit(this.batter);
    this.batter = next;
    next.out = false; next.bound = next.held = 0;
    this.equip(next, 'bat'); next.hold('batIdle');
    next.walk(3.3, this.spec.dugouts[team].out, { u: 0.95, v: -0.9 }, { u: 0.95, v: -0.05 });
    const after = this.offence[this.order[team] % 9], { out } = this.spec.dugouts[team];
    if (!after.held) { this.equip(after, 'bat'); after.hold('batIdle'); after.walk(1.6, out, { u: out.u * 0.62, v: out.v * 0.9 - 1 }); }
    this.count.balls = this.count.strikes = 0;
    this.phase = 'walkup'; this.timer = 0;
  }
  private sit(p: Ballplayer): void {
    this.equip(p, 'none'); p.hold(null); p.fixed = null; p.bound = p.held = 0;
    p.walk(2.4, this.spec.dugouts[p.team].out, p.bench);
  }

  private retire(p: Ballplayer): void { if (p.out) return; p.out = true; p.bound = p.held = 0; this.count.outs++; p.route = []; this.sit(p); this.umpire.play('rebound', { rate: 0.8 }); }

  /** Follows the ball ahead of time and finds who gets there first. */
  private whoFields(): Diamond['chaser'] {
    const b = this.ball, ghost = new Ball(this.spec.field, b.radius, b.mesh.clone(false), 0.45, this.spec.softball ? 4 : 3.2);
    Object.assign(ghost, { u: b.u, v: b.v, h: b.h, du: b.du, dv: b.dv, dh: b.dh });
    let landed = false;
    for (let t = 0; t < 9; t += 0.05) {
      ghost.step(0.05);
      if (ghost.h <= ghost.radius + 0.01) landed = true;
      const r = Math.hypot(ghost.u, ghost.v);
      if (ghost.h > 2.3 || (r > this.spec.fence && !landed)) continue;
      for (const p of this.defence) {
        if (p.number === 1 && r > 14) continue;
        const reach = Math.max(0, p.distance(ghost) - 0.9);
        if (reach <= p.fast * 0.92 * Math.max(0, t - 0.35)) return { p, at: { u: ghost.u, v: ghost.v }, t, high: !landed };
      }
    }
    return { p: this.defence[7], at: { u: ghost.u, v: ghost.v }, t: 9, high: false };
  }

  private hit(): void {
    const { ball, spec } = this, { outcome } = this, scale = spec.base / 27.4;
    let turn = this.between(-0.72, 0.72), speed = 30, rise = 0;
    if (outcome === 'foul') { turn = (this.chance(0.5) ? 1 : -1) * this.between(0.95, 1.9); speed = this.between(18, 28); rise = this.between(0.25, 0.8); }
    if (outcome === 'grounder') { speed = this.between(20, 33); rise = -0.1; }
    if (outcome === 'liner') { speed = this.between(28, 36); rise = this.between(0.12, 0.2); }
    if (outcome === 'fly') { speed = this.between(26, 33); rise = this.between(0.6, 0.95); }
    if (outcome === 'homer') { speed = this.between(38, 40); rise = this.between(0.5, 0.62); turn *= 0.8; }
    speed *= scale ** 0.5;
    ball.held = false;
    ball.du = -Math.sin(turn) * Math.cos(rise) * speed; ball.dv = Math.cos(turn) * Math.cos(rise) * speed; ball.dh = Math.sin(rise) * speed;
    this.timer = 0; this.touched = false;
    if (outcome === 'foul') { this.phase = 'return'; this.count.strikes = Math.min(2, this.count.strikes + 1); this.timer = -1.4; return; }
    this.chaser = this.whoFields();
    this.phase = outcome === 'homer' ? 'homer' : 'live';
    const caught = this.chaser?.high && outcome !== 'homer';
    this.batter.bound = 1;
    this.run(this.batter, 1);
    // Runners go on the ground and wait on a ball in the air.
    for (const r of this.offence) if (r.held && !r.out) { if (!caught) { r.bound = r.held + (this.chaser!.t > 3.2 ? 2 : 1); if (r.bound > 4) r.bound = 4; this.run(r, r.held + 1); } }
    if (!caught && this.chaser!.t > 3.6) this.batter.bound = 2;
    // The infield covers its bags.
    const cover: [number, number][] = [[2, 1], [3, 2], [5, 2], [4, 3]];
    for (const [who, at] of cover) { const p = this.defence[who]; if (p !== this.chaser!.p && !(who === 5 && this.chaser!.p !== this.defence[3])) { const bag = this.bases[at]; p.walk(5.6, { u: bag.u * 0.985, v: bag.v * 0.985 }); } }
  }

  private run(p: Ballplayer, base: number): void {
    this.equip(p, 'none'); p.hold(null); p.fixed = null;
    const to = this.bases[base];
    p.route = []; p.go(to.u + (base === 1 ? to.u * 0.02 : 0), to.v + (base === 1 ? to.v * 0.02 : 0), p.fast);
  }

  private toss(from: Ballplayer, to: Ballplayer, base: number): void {
    this.thrown = { to, base, t: -1 };
    from.fixed = Math.atan2(to.u - from.u, to.v - from.v); from.stay();
    from.play('throw', { rate: 1.15 });
    this.holder = from;
  }

  protected play(dt: number): void {
    const { ball, batter, pitcher, defence, count } = this, [, catcher] = defence;
    this.timer += dt;
    for (const t of this.teams) for (const p of t) p.follow();
    for (const p of defence) p.watch = this.phase === 'change' ? null : ball;
    this.umpire.hold(this.phase === 'pitch' || this.phase === 'flight' ? 'umpire' : null);
    this.umpire.watch = this.baseUmpire.watch = ball;
    if (this.holder) this.holder.hold(this.holder.number === 1 ? 'crouch' : null);

    // A throw: it leaves the hand, crosses, and lands in the other glove.
    if (this.thrown && this.holder) {
      const { thrown, holder } = this;
      if (thrown.t < 0) {
        if (holder.motion.strikes()) {
          ball.carry(holder.hand('R'));
          const d = holder.distance(thrown.to), t = d / (d > 30 ? 27 : 24) + 0.05;
          ball.send({ ...thrown.to.ahead(0.12, 1.35, 0.42) }, t);
          thrown.t = t; this.holder = null; holder.fixed = null;
        }
      }
    } else if (this.thrown) {
      const { thrown } = this;
      const before = thrown.t; thrown.t -= dt;
      if (before > 0.16 && thrown.t <= 0.16) thrown.to.play('catchChest');
      if (thrown.t <= 0) {
        this.holder = thrown.to; this.thrown = null; ball.carry(thrown.to.hand('L'));
        if (thrown.base === 1 && batter.held < 1 && batter.bound >= 1 && !batter.out && batter.distance(this.bases[1]) > 0.8) this.retire(batter);
      }
    }

    switch (this.phase) {
      case 'change':
        if (defence.every((p, i) => p.distance(this.posts[i]) < 1.5) || this.timer > 26) this.callBatter();
        return;
      case 'walkup': {
        defence.forEach((p, i) => { if (i > 1 && p.arrived(0.6)) p.hold(null); });
        if (batter.arrived(0.25) && !batter.route.length || this.timer > 20) { this.phase = 'ready'; this.timer = 0; }
        return;
      }
      case 'ready': {
        // At the plate, left side to the mound.
        batter.stay(); batter.fixed = -Math.PI / 2; batter.hold('bat'); batter.watch = pitcher;
        catcher.stay(); catcher.fixed = 0; catcher.hold('crouch');
        pitcher.watch = null; pitcher.fixed = 0;
        if (pitcher.distance(this.posts[0]) > 0.3) pitcher.go(this.posts[0].u, this.posts[0].v, 1.6); else pitcher.stay();
        if (!pitcher.motion.busy) pitcher.hold('keepHold');
        this.holder = pitcher;
        defence.forEach((p, i) => { if (i > 1) { const q = this.posts[i]; if (p.distance(q) > 0.8) p.go(q.u, q.v, 2.4); p.hold(this.timer > 1.6 ? 'field' : null); } });
        for (const r of this.offence) if (r.held) { const b = this.bases[r.held], n = this.bases[r.held + 1] ?? this.bases[0]; r.go(b.u + (n.u - b.u) * 0.1, b.v + (n.v - b.v) * 0.1, 1.5); r.watch = ball; if (r.arrived(0.5)) r.hold('field'); }
        if (this.timer > 3.2) {
          this.phase = 'pitch'; this.timer = 0;
          pitcher.play(this.spec.softball ? 'windmill' : 'pitch');
          const roll = this.random();
          this.outcome = roll < 0.27 ? 'ball' : roll < 0.4 ? 'looking' : roll < 0.52 ? 'missed' : roll < 0.68 ? 'foul' : roll < 0.83 ? 'grounder' : roll < 0.9 ? 'liner' : roll < 0.982 ? 'fly' : 'homer';
        }
        return;
      }
      case 'pitch': {
        if (!pitcher.motion.strikes()) return;
        ball.carry(pitcher.hand('R'));
        this.holder = null;
        const wild = this.outcome === 'ball', t = ball.v / (this.spec.softball ? 26 : 35), end: Point = { u: wild ? (this.chance(0.5) ? 0.55 : -0.5) : this.between(-0.15, 0.18), v: -1.1, h: wild ? this.between(0.3, 1.5) : this.between(0.65, 1.05) };
        ball.send(end, t * 1.06);
        this.meet = t * 0.97; this.swung = false;
        this.phase = 'flight'; this.timer = 0;
        return;
      }
      case 'flight': {
        const swings = this.outcome !== 'ball' && this.outcome !== 'looking';
        if (swings && !this.swung && this.timer > this.meet - 0.26) { this.swung = true; batter.play('swing', { rate: 1 }); }
        if (swings && this.outcome !== 'missed' && this.timer >= this.meet) { this.hit(); return; }
        if (ball.v < -0.75) {
          ball.carry(catcher.hand('L')); this.holder = catcher;
          if (this.outcome === 'ball') count.balls++; else { count.strikes++; this.umpire.play('chestPass'); }
          this.phase = 'return'; this.timer = 0;
        }
        return;
      }
      case 'return': {
        // Dead ball: back to the pitcher, then the next pitch or the next batter.
        if (this.timer < 0.9) { if (this.timer > 0 && !this.holder && !this.thrown) { this.holder = catcher; ball.carry(catcher.hand('L')); } return; }
        const { holder } = this;
        if (holder && holder !== pitcher && !this.thrown) { holder.hold(null); this.toss(holder, pitcher, 0); return; }
        if (holder !== pitcher || this.thrown || this.timer < 2.6) return;
        this.afterPlay();
        return;
      }
      case 'homer': {
        for (const r of this.offence) if (r.bound || r.held) this.advance(r, 4, 4.4);
        for (const p of this.offence) if (!p.bound && !p.held) p.pose = this.timer < 7 ? 'cheer' : 'stand';
        if (ball.h <= ball.radius && ball.speed > 0) ball.stop();
        if (this.timer > 24 || !this.offence.some((p) => p.bound || p.held)) { for (const p of this.offence) p.pose = 'stand'; ball.carry(catcher.hand('L')); this.holder = catcher; this.phase = 'return'; this.timer = 0; }
        return;
      }
      case 'live': {
        const { chaser } = this;
        if (chaser && !this.touched) {
          const { p } = chaser;
          p.route = [];
          if (p.motion.busy) p.stay(); else p.go(chaser.at.u, chaser.at.v);
          const left = chaser.t - this.timer;
          if (left < 0.26 && !p.motion.busy) p.play(chaser.high && ball.h > 1.6 ? 'catchHigh' : ball.h < 0.8 ? 'scoop' : 'catchChest');
          if ((left <= 0 && p.distance(ball) < 2.2 && ball.h < 2.6) || (left < -0.4 && p.distance(ball) < 1.6)) {
            this.touched = true; this.holder = p; ball.carry(p.hand('L')); p.stay();
            if (chaser.high) { this.retire(batter); this.timer = 0; }
          } else if (left < -0.6) { chaser.at = ball.after(0.4); chaser.t = this.timer + 0.5; }
        }
        for (const r of this.offence) if (r.bound) this.advance(r, r.bound, r.fast);
        if (this.touched && this.holder && !this.thrown && !this.holder.motion.busy) {
          const first = defence[2], racing = batter.bound >= 1 && batter.held < 1 && !batter.out;
          if (racing && this.holder !== first) { this.toss(this.holder, first, 1); return; }
          if (racing && this.holder === first) first.go(this.bases[1].u, this.bases[1].v);
          if (!racing && this.holder !== pitcher) {
            const infield = this.holder.number < 6 ? pitcher : defence[3];
            if (this.holder !== infield) { this.toss(this.holder, infield, 0); return; }
          }
        }
        const running = this.offence.some((p) => p.bound > p.held);
        if (this.touched && !running && !this.thrown && this.timer > 2.5) { this.phase = 'return'; this.timer = 0.9; }
        if (this.timer > 16) { for (const r of this.offence) if (r.bound) { r.held = r.bound > 3 ? 0 : r.bound; r.bound = 0; } this.holder = pitcher; this.thrown = null; this.phase = 'return'; this.timer = 0.9; }
      }
    }
  }

  /** Runs on towards the base a runner is bound for, touching the ones between. */
  private advance(r: Ballplayer, bound: number, pace: number): void {
    r.bound = bound;
    const next = r.held + 1;
    if (r.held >= bound) return;
    const bag = this.bases[next];
    r.go(bag.u, bag.v, pace);
    if (r.distance(bag) > 0.75) return;
    r.held = next;
    if (next === 4) { this.score[r.team]++; r.bound = r.held = 0; r.play('rebound', { rate: 0.7 }); this.sit(r); } else if (next >= bound) { r.bound = 0; r.go(bag.u, bag.v, 1.5); }
  }

  private afterPlay(): void {
    const { count, batter } = this;
    const onBase = this.offence.filter((p) => p.held);
    // Two on one bag cannot happen: the one behind goes back.
    for (const a of onBase) for (const b of onBase) if (a !== b && a.held === b.held) { if (a.held < 3) a.held++; else this.sit(a); }
    this.offence.forEach((p) => { p.pose = 'stand'; });
    if (count.strikes >= 3) this.retire(batter);
    const walked = count.balls >= 4;
    if (walked) {
      for (const base of [3, 2, 1]) { const r = this.offence.find((p) => p.held === base && p !== batter), forced = [1, 2, 3].slice(0, base).every((k) => this.offence.some((p) => p.held === k)); if (r && forced) { r.held = base === 3 ? 0 : base + 1; if (base === 3) { this.score[r.team]++; this.sit(r); } } }
      batter.held = 1; this.equip(batter, 'none'); batter.hold(null); batter.fixed = null; batter.walk(3, this.bases[1]);
    }
    if (count.outs >= 3) { this.change(); return; }
    if (walked || batter.out || batter.held || !batter.tool?.visible) this.callBatter(); else { this.phase = 'ready'; this.timer = 0.6; }
  }

  protected override dress(): void {
    const { holder, ball } = this;
    if (!holder) return;
    const throwing = this.thrown || this.phase === 'pitch' || holder === this.pitcher;
    ball.carry(holder.hand(throwing ? 'R' : 'L', 0.1));
  }
}

