/**
 * Footwork. Steps advance with distance travelled and a planted foot keeps its place in the world. Each landing is
 * planned from the ground it will meet, so feet find the treads of a stair, and the pelvis rides between the two
 * footholds rather than on the ground under the body.
 *
 * Timing and joint ranges follow published gait data: Winter and Perry for walking, Novacheck for running, Riener and
 * Protopapadaki for stairs. `scripts/gait_bench.mjs` prints the result beside those norms.
 */
import type { Frame, Side } from './body';
import { SIDES } from './body';
import { findFoothold, foothold, groundNear, type Ground } from './foothold';
import { clamp, damp, lerp, qEuler, smoothstep, wrapAngle } from './quat';

export type { Ground } from './foothold';

export interface Placement {
  x: number; y: number; z: number; yaw: number;
  scale: number;
  airborne: boolean;
  ground: Ground;
}

/** A foot held by something other than the ground, in body space: a pedal, a deck, a chair's floor. */
export interface Hold { x: number; y: number; z: number; yaw: number; pitch: number }

/** How one person's walk differs from the next. Everything is a factor around 1 except the turn-out, in radians. */
export interface Manner { stride: number; width: number; turnOut: number; bounce: number; sway: number; twist: number; strike: number }
export const PLAIN: Manner = { stride: 1, width: 1, turnOut: 0.11, bounce: 1, sway: 1, twist: 1, strike: 1 };

/** A walk of one's own. Hips move more in some people, feet turn out more in others. */
export function mannerOf(random: () => number, masculine: boolean): Manner {
  const near = (spread: number): number => 1 + (random() + random() - 1) * spread;
  return {
    stride: near(0.09), width: near(0.4) * (masculine ? 1.08 : 0.86), turnOut: 0.11 * near(0.9), bounce: near(0.4),
    sway: near(0.35) * (masculine ? 0.86 : 1.22), twist: near(0.35) * (masculine ? 0.92 : 1.1), strike: near(0.3),
  };
}

interface Foot {
  side: Side;
  sign: 1 | -1;
  /** World point on the ground below the ankle of the flat foot. */
  x: number; y: number; z: number; yaw: number;
  /** Uphill angle of the ground along the foot. */
  slope: number;
  planted: boolean;
  /** Progress through the step in the air, and where it began. */
  t: number;
  fromX: number; fromY: number; fromZ: number; fromYaw: number; fromPitch: number; fromSlope: number;
  /** Where the step will land, and the point it was planned for. */
  toX: number; toY: number; toZ: number; toSlope: number;
  aimX: number; aimZ: number; planned: boolean;
  /** Offset from the wanted point to the foothold found near it. */
  offX: number; offZ: number;
  /** The landing is on or beside an edge, so it keeps to the foothold. */
  edge: boolean;
  /** 1 when the step goes up or down an edge rather than along a slope. */
  step: number;
  /** Extra height that carries the foot over whatever lies between. */
  over: number;
  /** Foot angle at touchdown: heel first on the level, toes first on the way down a step. */
  strike: number;
  /** Toe-up angle on top of the slope. */
  pitch: number;
  toes: number;
  lift: number;
  /** Solved ankle in body space and foot turn. */
  ankle: [number, number, number];
  turn: Float32Array;
  hip: [number, number, number];
  /** How far this foot pulls the pelvis below its free height. */
  pull: number;
}

/** Heel rises before the shin tips further than this over the foot. */
const ANKLE_LIMIT = 0.5;
/** Most the heel can rise while the ball stays down. */
const TIPTOE = 1.12;

export class Gait {
  readonly feet: Record<Side, Foot>;
  /** Pelvis in body space. */
  readonly hips = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 };
  /** Step cycle of the left foot, 0 at its heel strike. */
  phase = 0;
  speed = 0;
  /** 0 walking, 1 running. */
  run = 0;
  /** 0 jogging, 1 sprinting. */
  dash = 0;
  /** 0 standing, 1 in full stride. */
  stride = 0;
  yawRate = 0;
  accel = 0;
  /** 1 while off the ground. */
  air = 0;
  moving = false;
  /** Rise over run between the last footholds, and how much of it is steps rather than slope, 0 to 1. */
  grade = 0;
  stairs = 0;
  private duty = 0.62;
  private stepLength = 0.7;
  private boost = 0;
  private vx = 0;
  private vz = 0;
  private lastYaw = 0;
  /** World height the pelvis rides on, eased between footholds, and its speed. */
  private base = 0;
  private baseSpeed = 0;
  private lastGoal = 0;
  /** Heights of the last two footholds, and which foot has the newer one. */
  private before = 0;
  private under = 0;
  private latest: Side = 'L';
  /** Tread depth of the stair being climbed, or 0, and how many are taken at a time. */
  private tread = 0;
  private treads = 1;
  private sway = 0;
  /** Pelvis drop forced by the legs. It grows at once and eases off. */
  private sink = 0;
  /** Deepest drop the legs may force; past it a foot has to step. */
  private most = 0.1;
  private dip = 0;
  private dipSpeed = 0;
  private fallSpeed = 0;
  private lastY = 0;
  private wasAirborne = false;
  private last = { x: 0, z: 0 };
  private started = false;
  private sinceStep = 1;
  private readonly spare = new Float32Array(4);

  constructor(private readonly frame: Frame, private readonly manner: Manner = PLAIN) {
    const foot = (side: Side): Foot => ({
      side, sign: side === 'L' ? 1 : -1, x: 0, y: 0, z: 0, yaw: 0, slope: 0, planted: true, t: 0,
      fromX: 0, fromY: 0, fromZ: 0, fromYaw: 0, fromPitch: 0, fromSlope: 0, toX: 0, toY: 0, toZ: 0, toSlope: 0, aimX: 0, aimZ: 0, planned: false,
      offX: 0, offZ: 0, edge: false, step: 0, over: 0, strike: 0, pitch: 0, toes: 0, lift: 0,
      ankle: [0, 0, 0], turn: new Float32Array([0, 0, 0, 1]), hip: [0, 0, 0], pull: 0,
    });
    this.feet = { L: foot('L'), R: foot('R') };
  }

  /** Puts both feet under the body at once, after a teleport or a long pause. */
  reset(p: Placement): void {
    this.started = true;
    this.moving = false;
    this.vx = this.vz = this.speed = this.stride = this.run = this.dash = this.yawRate = this.accel = this.air = 0;
    this.dip = this.dipSpeed = this.sink = this.grade = this.stairs = this.tread = this.baseSpeed = this.sway = 0;
    this.last.x = p.x;
    this.last.z = p.z;
    this.lastYaw = p.yaw;
    this.lastY = p.y;
    this.wasAirborne = p.airborne;
    for (const s of SIDES) {
      const f = this.feet[s];
      this.neutral(f, p, scratchGoal);
      f.yaw = scratchGoal.yaw;
      this.drop(f, p, scratchGoal.x, scratchGoal.z);
    }
    this.under = this.before = Math.min(this.feet.L.y, this.feet.R.y);
    this.base = this.lastGoal = p.airborne ? p.y : this.under;
  }

  private neutral(f: Foot, p: Placement, out: { x: number; z: number; yaw: number }): void {
    const side = f.sign * (Math.abs(this.frame.hipOffset.L[0]) + 0.012) * p.scale;
    const ahead = f.sign * 0.025 * p.scale;
    out.x = p.x + Math.cos(p.yaw) * side + Math.sin(p.yaw) * ahead;
    out.z = p.z - Math.sin(p.yaw) * side + Math.cos(p.yaw) * ahead;
    out.yaw = p.yaw + f.sign * this.manner.turnOut * 1.6;
  }

  /** Sets a foot down flat on the best foothold near a point. */
  private drop(f: Foot, p: Placement, x: number, z: number): void {
    findFoothold(p, this.frame.sole, x, z, f.yaw, p.y, 1);
    f.offX = foothold.x - x; f.offZ = foothold.z - z;
    f.x = foothold.x; f.y = foothold.y; f.z = foothold.z;
    f.slope = foothold.slope;
    f.edge = foothold.edges > 0;
    f.planted = true;
    f.pitch = f.toes = f.lift = f.strike = 0;
  }

  private lift(f: Foot): void {
    f.planted = f.planned = false;
    f.t = 0;
    f.fromX = f.x; f.fromY = f.y; f.fromZ = f.z; f.fromYaw = f.yaw; f.fromPitch = f.pitch; f.fromSlope = f.slope;
    f.over = 0;
    this.sinceStep = 0;
  }

  /** Someone running far away is seen a few times a second. Their steps are too quick for that, so they get frames between. */
  update(dt: number, p: Placement): void {
    const parts = this.started && this.run > 0.2 ? Math.min(3, Math.ceil(dt / 0.07)) : 1;
    if (parts < 2 || Math.hypot(p.x - this.last.x, p.z - this.last.z) > 3) { this.step(dt, p); return; }
    const { x, y, z, yaw } = p;
    const x0 = this.last.x, y0 = this.lastY, z0 = this.last.z, turn = wrapAngle(yaw - this.lastYaw);
    for (let i = 1; i <= parts; i++) {
      const t = i / parts;
      p.x = lerp(x0, x, t); p.y = lerp(y0, y, t); p.z = lerp(z0, z, t); p.yaw = yaw - turn * (1 - t);
      this.step(dt / parts, p);
    }
  }

  private step(dt: number, p: Placement): void {
    if (!this.started) this.reset(p);
    const dx = p.x - this.last.x, dz = p.z - this.last.z;
    const jump = Math.hypot(dx, dz);
    if (jump > 3 + dt * 45 || Math.abs(p.y - this.lastY) > 4 + dt * 60) { this.reset(p); }
    this.last.x = p.x;
    this.last.z = p.z;
    if (dt <= 0) { this.solve(p, dt); return; }
    const k = 1 - Math.exp(-dt * 18);
    const moved = jump > 3 + dt * 45 ? 0 : jump;
    this.vx += ((moved ? dx / dt : 0) - this.vx) * k;
    this.vz += ((moved ? dz / dt : 0) - this.vz) * k;
    const before = this.speed;
    this.speed = Math.hypot(this.vx, this.vz);
    this.accel = damp(this.accel, (this.speed - before) / dt, 7, dt);
    this.yawRate = damp(this.yawRate, wrapAngle(p.yaw - this.lastYaw) / dt, 16, dt);
    this.lastYaw = p.yaw;
    const vy = (p.y - this.lastY) / dt;
    this.lastY = p.y;
    this.pace(dt, p);

    if (p.airborne) this.fly(dt, p, vy);
    else {
      if (this.wasAirborne) this.land(p);
      this.walk(dt, p, moved);
    }
    this.wasAirborne = p.airborne;
    this.air = damp(this.air, p.airborne ? 1 : 0, p.airborne ? 14 : 22, dt);
    this.stride = damp(this.stride, this.moving ? clamp(this.speed / 0.9, 0.15, 1) : 0, 9, dt);
    // A landing pushes the pelvis down and lets it spring back.
    this.dipSpeed += (-this.dip * 190 - this.dipSpeed * 21) * dt;
    this.dip = clamp(this.dip + this.dipSpeed * dt, -0.02, 0.32);
    this.ride(dt, p);
    this.solve(p, dt);
  }

  /** Share of the usual speed people keep on this ground: about half on stairs, a little less on a slope. */
  ease(running: boolean): number {
    const slope = 1 - clamp(this.grade > 0 ? this.grade * 0.85 : -this.grade * 0.35, 0, 0.4);
    return lerp(slope, running ? 0.4 : 0.47, this.stairs);
  }

  /** Step length and the share of the cycle a foot spends on the ground, from speed, leg length and the ground. */
  private pace(dt: number, p: Placement): void {
    const size = ((this.frame.thigh + this.frame.calf) * p.scale) / 0.88;
    const pace = this.speed / Math.sqrt(size);
    // Steps bring the change to a run forward: nobody walks up a flight at three metres a second.
    this.run = damp(this.run, smoothstep(2.35 - 0.75 * this.stairs, 2.95 - 0.75 * this.stairs, pace), 8, dt);
    this.dash = damp(this.dash, smoothstep(3.8, 6, pace), 6, dt);
    const walkStep = Math.sqrt(0.39 * Math.max(pace, 0.35)) * size * this.manner.stride;
    const runStep = (pace / (2.62 + 0.09 * pace)) * size;
    let step = Math.max(0.3 * size, lerp(walkStep, runStep, this.run)) * (1 - 0.35 * Math.min(Math.abs(this.grade), 0.4) * (1 - this.stairs));
    if (this.tread && (this.tread < 0.5 || this.run > 0.5)) {
      // One tread at a time, or more when the feet could not keep up. Going down they patter before they skip.
      const want = (this.speed * (this.grade > 0 ? 0.41 : 0.26)) / this.tread;
      if (want > this.treads + 0.62 || want < this.treads - 0.5) this.treads = clamp(Math.round(want), 1, 2);
      const offset = this.feet[this.latest].edge ? this.lead() : 0;
      step = this.treads * this.tread * (1 + clamp(offset, -0.12, 0.12));
    } else {
      // Broad plaza steps and single ones are taken with short strides.
      this.treads = 1;
      step *= 1 - 0.36 * this.stairs * (1 - this.run);
    }
    this.stepLength = step;
    // Running up stairs keeps a foot down nearly all the time.
    this.duty = lerp(clamp(0.69 - 0.055 * pace, 0.55, 0.67), Math.max(clamp(0.46 - 0.03 * pace, 0.27, 0.42), (this.grade > 0 ? 0.5 : 0.4) * this.stairs), this.run);
  }

  /** How much further ahead than planned the feet are finding their treads, as a share of a step. */
  private lead(): number {
    const f = this.feet[this.latest];
    return ((f.offX * this.vx + f.offZ * this.vz) / Math.max(this.speed, 0.2)) / (this.treads * this.tread) * 0.6;
  }

  private touch(f: Foot): void {
    f.planted = true;
    this.before = this.under;
    this.under = f.y;
    this.latest = f.side;
    const other = this.feet[f.side === 'L' ? 'R' : 'L'];
    const run = Math.hypot(f.x - other.x, f.z - other.z);
    this.grade = lerp(this.grade, run > 0.12 ? clamp((f.y - other.y) / run, -0.9, 0.9) : 0, 0.65);
  }

  private land(p: Placement): void {
    this.dipSpeed = clamp(-this.fallSpeed * 0.42, 0, 4.2);
    for (const s of SIDES) {
      const f = this.feet[s];
      f.yaw = p.yaw + wrapAngle(f.yaw - p.yaw) * 0.5;
      this.drop(f, p, f.x + this.vx * 0.05, f.z + this.vz * 0.05);
    }
    this.under = this.before = Math.min(this.feet.L.y, this.feet.R.y);
    this.base = this.lastGoal = p.y;
    this.baseSpeed = this.tread = 0;
    if (this.speed > 0.5) this.begin();
  }

  private fly(dt: number, p: Placement, vy: number): void {
    this.fallSpeed = vy;
    this.moving = false;
    const split = clamp(this.speed / 6, 0, 1) * clamp(0.55 + vy * 0.07, 0.25, 1);
    for (const s of SIDES) {
      const f = this.feet[s];
      this.neutral(f, p, scratchGoal);
      // The legs drift from the last stride into the jump and are under the body again before it lands.
      const ahead = f.sign * (0.06 + 0.24 * split) * p.scale;
      const k = 1 - Math.exp(-11 * dt);
      f.x += p.x - this.flewX + (scratchGoal.x + Math.sin(p.yaw) * ahead - (f.x + p.x - this.flewX)) * k;
      f.z += p.z - this.flewZ + (scratchGoal.z + Math.cos(p.yaw) * ahead - (f.z + p.z - this.flewZ)) * k;
      f.yaw += wrapAngle(scratchGoal.yaw - f.yaw) * k;
      f.planted = f.planned = f.edge = false;
      f.t = 1;
      f.y = this.wasAirborne ? p.y : damp(f.y, p.y, 30, dt);
      f.slope = damp(f.slope, 0, 12, dt);
      // Toes hang after the push-off and come up to meet the ground.
      f.pitch = damp(f.pitch, vy > -2 ? -0.62 : -0.22, vy > -2 ? 12 : 7, dt);
      f.toes = damp(f.toes, 0, 12, dt);
      // The left knee drives up more than the right.
      f.lift = damp(f.lift, (f.sign > 0 ? 0.26 : 0.12) * clamp(0.6 + vy * 0.12, 0.2, 1.1), 10, dt);
    }
  }

  private get flewX(): number { return this.flew.x; }
  private get flewZ(): number { return this.flew.z; }
  private readonly flew = { x: 0, z: 0 };

  /** Enters the step cycle with the foot that trails the direction of travel. */
  private begin(): void {
    const { L, R } = this.feet;
    const behind = (L.x - R.x) * this.vx + (L.z - R.z) * this.vz < 0 ? L : R;
    const swinging = !L.planted ? L : !R.planted ? R : null;
    const first = swinging ?? behind;
    if (!swinging) this.lift(first);
    first.planned = false;
    const at = this.duty + first.t * (1 - this.duty);
    this.phase = first === L ? at : (at + 0.5) % 1;
    this.moving = true;
    this.boost = 0.5;
  }

  private walk(dt: number, p: Placement, moved: number): void {
    if (!this.moving && this.speed > 0.16) this.begin();
    else if (this.moving && this.speed < 0.1) this.moving = false;
    this.sinceStep += dt;
    this.stairs = damp(this.stairs, this.tread || (this.moving && (this.feet.L.edge || this.feet.R.edge) && Math.abs(this.grade) > 0.12) ? 1 : 0, 7, dt);
    if (this.moving) {
      // While braking the legs keep their rhythm, or a trailing foot would hang in the air.
      const rhythm = dt * clamp(-this.accel * 0.12, 0, 1.6);
      const rate = Math.max(moved / (2 * this.stepLength) * (1 + this.boost), rhythm);
      this.boost = Math.max(0, this.boost - rate * 1.2);
      this.phase = (this.phase + rate) % 1;
      for (const s of SIDES) this.stepMoving(this.feet[s], p, dt, (s === 'L' ? this.phase : this.phase + 0.5) % 1);
      return;
    }
    this.tread = 0;
    this.grade = damp(this.grade, 0, 3, dt);
    for (const s of SIDES) this.stepStanding(this.feet[s], this.feet[s === 'L' ? 'R' : 'L'], p, dt);
  }

  private stepMoving(f: Foot, p: Placement, dt: number, phase: number): void {
    const { duty } = this;
    if (phase < duty) {
      if (!f.planted) this.setDown(f, p);
      const reach = Math.hypot(f.x - p.x, f.z - p.z) / p.scale;
      const other = this.feet[f.side === 'L' ? 'R' : 'L'];
      const twisted = Math.abs(wrapAngle(f.yaw - p.yaw)) > 0.9;
      const late = (twisted || reach > this.frame.thigh + this.frame.calf - 0.02) && phase > duty * 0.35;
      if ((late || f.pull > this.most) && (other.planted || other.t > 0.8)) {
        // The body turned or left this foot behind: step now.
        this.phase = f.side === 'L' ? duty : (duty + 0.5) % 1;
        this.lift(f);
        return;
      }
      this.roll(f, phase / duty);
      return;
    }
    if (f.planted) this.lift(f);
    f.t = clamp((phase - duty) / (1 - duty), 0, 1);
    this.aim(f, p, dt, phase);
    this.swing(f, f.t);
  }

  /** Heel strike, foot flat, heel off and toe off of a foot on the ground. */
  private roll(f: Foot, s: number): void {
    const { run, stairs } = this;
    const quick = clamp(this.speed / 1.2, 0.35, 1);
    const settle = f.strike > 0 ? lerp(0.17, 0.26, run) : lerp(0.3, 0.22, run);
    const down = this.grade < 0 ? stairs : 0;
    // Stairs push off from a flatter foot. Coming down the heel only leaves when the shin has to tip over it.
    const heelOff = lerp(0.98, 0.86 + 0.16 * this.dash, run) * quick * (1 - stairs * lerp(0.42, 0.12, run)) * (1 - 0.3 * down);
    const from = lerp(0.57 + 0.05 * stairs, 0.4, run);
    const rise = clamp((s - from) / (1 - from), 0, 1);
    f.pitch = f.strike * (1 - smoothstep(0, settle, s)) - heelOff * rise ** 1.6;
    f.toes = clamp(-f.pitch, 0, 1.05);
    f.lift = 0;
  }

  /** Works out where the step will land. On edges the choice stands unless the body changes course. */
  private aim(f: Foot, p: Placement, dt: number, phase: number): void {
    const { run, duty } = this;
    const left = Math.min(((1 - phase) * 2 * this.stepLength) / Math.max(this.speed, 0.2), 0.7);
    const inv = 1 / Math.max(this.speed, 1e-3);
    const ahead = duty * this.stepLength * lerp(lerp(0.73, 0.94, this.stairs), lerp(0.82, 0.76, this.dash), run) * clamp(this.speed / 0.6, 0.3, 1);
    const turn = clamp(this.yawRate * left * 0.6, -0.6, 0.6);
    const c = Math.cos(turn), n = Math.sin(turn);
    // Curve the predicted path with the current turn.
    const ux = this.vx * inv * c + this.vz * inv * n, uz = this.vz * inv * c - this.vx * inv * n;
    const width = f.sign * lerp(0.062, lerp(0.035, 0.022, this.dash), run) * this.manner.width * p.scale;
    const yaw = p.yaw + turn;
    const x = p.x + (this.vx + ux * this.speed) * 0.5 * left + ux * ahead + Math.cos(yaw) * width;
    const z = p.z + (this.vz + uz * this.speed) * 0.5 * left + uz * ahead - Math.sin(yaw) * width;
    const face = yaw + f.sign * lerp(this.manner.turnOut, 0.04, run);
    if (!f.planned || (Math.hypot(x - f.aimX, z - f.aimZ) > 0.07 && f.t < 0.8)) {
      this.plan(f, p, x, z, face);
      this.tread = foothold.tread || (foothold.edges && this.tread ? this.tread : 0);
    }
    this.track(f, p, dt, x, z, face);
  }

  private plan(f: Foot, p: Placement, x: number, z: number, yaw: number): void {
    const other = this.feet[f.side === 'L' ? 'R' : 'L'];
    const first = !f.planned;
    findFoothold(p, this.frame.sole, x, z, yaw, other.y, this.treads);
    f.planned = true;
    f.aimX = x; f.aimZ = z;
    f.edge = foothold.edges > 0;
    f.offX = foothold.x - x; f.offZ = foothold.z - z;
    f.toY = foothold.y; f.toSlope = foothold.slope;
    if (first) { f.toX = foothold.x; f.toZ = foothold.z; }
    const rise = f.toY - f.fromY;
    f.step = f.edge || (Math.abs(rise) > 0.06 && Math.abs(f.toSlope) < 0.08 && Math.abs(f.fromSlope) < 0.08) ? 1 : 0;
    const drop = f.edge ? clamp((other.y - f.toY - 0.03) / 0.1, 0, 1) : 0;
    const climb = f.edge ? clamp((f.toY - other.y - 0.03) / 0.1, 0, 1) : 0;
    const level = lerp(0.33 * this.manner.strike, lerp(0.07, -0.12, this.dash), this.run) * clamp(this.speed / 1.3, 0.1, 1) * (1 - Math.max(0, this.grade) * 1.6 * (1 - this.stairs));
    f.strike = lerp(lerp(level, -0.03, climb), lerp(-0.42, -0.34, this.run), drop);
    this.clear(f, p, yaw);
  }

  /** Raises the arc until heel, ball and toes pass over everything between the two footholds. */
  private clear(f: Foot, p: Placement, yaw: number): void {
    f.over = 0;
    if (!f.step) return;
    const { heel, ball, toe } = this.frame.sole;
    const from = f.t, sx = Math.sin(yaw) * p.scale, sz = Math.cos(yaw) * p.scale;
    let need = 0;
    for (let t = Math.max(0.08, from); t < 0.96; t += 0.06) {
      this.swing(f, t);
      for (const [point, room] of [[heel - 0.015, 0.035], [ball, 0.035], [toe + 0.02, 0.045]] as const) {
        const raised = f.pitch > 0 ? (point - heel) * Math.sin(f.pitch)
          : point > ball ? (point - ball) * Math.sin(f.pitch + f.toes) : (ball - point) * Math.sin(-f.pitch);
        const gap = f.y + f.lift + raised * p.scale - groundNear(p, f.x + sx * point, f.z + sz * point) - room * Math.min(1, (1 - t) * 5);
        need = Math.max(need, -gap / Math.max(0.3, hump(t)));
      }
    }
    f.over = Math.min(need, 0.3);
  }

  /** Lets the landing follow small changes of speed and course. */
  private track(f: Foot, p: Placement, dt: number, x: number, z: number, yaw: number): void {
    const k = 1 - Math.exp(-dt * 22);
    f.toX += ((f.edge ? f.aimX + f.offX : x) - f.toX) * (f.edge ? k : 1);
    f.toZ += ((f.edge ? f.aimZ + f.offZ : z) - f.toZ) * (f.edge ? k : 1);
    if (!f.edge) f.toY = groundNear(p, f.toX, f.toZ);
    f.yaw = f.fromYaw + wrapAngle(yaw - f.fromYaw) * smoothstep(0, 0.9, f.t);
  }

  /** Puts the foot at a point of its arc. */
  private swing(f: Foot, t: number): void {
    const { run, dash } = this, stairs = f.step;
    const quick = clamp(this.speed / 1.2, 0.35, 1);
    const rise = f.toY - f.fromY;
    // The foot leaves rolling and arrives almost still, so neither end of the step skids. Under a tread it goes up first.
    const late = rise > 0.06 ? 0.2 * stairs : 0, u = clamp((t - late) / (1 - late), 0, 1);
    const lead = lerp(0.5, 0.35, run) * (1 - stairs), end = lerp(0.25, 0.4 + 0.2 * dash, run) * (1 - stairs);
    const s = lead * (u * u * u - 2 * u * u + u) + u * u * (3 - 2 * u) + end * (u * u * u - u * u);
    f.x = lerp(f.fromX, f.toX, s);
    f.z = lerp(f.fromZ, f.toZ, s);
    // The knee folds and draws the foot back from the riser on its way up.
    const back = rise > 0.06 ? 0.055 * stairs * hump(Math.min(1, t / 0.5)) : 0;
    f.x -= Math.sin(f.yaw) * back; f.z -= Math.cos(f.yaw) * back;
    f.slope = lerp(f.fromSlope, f.toSlope, smoothstep(0.1, 0.9, t));
    // Climb early and come down late, so the toes clear the edges.
    f.y = f.fromY + rise * (rise > 0 ? smoothstep(-0.05 * stairs, lerp(0.95, 0.66, stairs), t) : smoothstep(lerp(0.05, 0.2, stairs), 1, t));
    const tuck = lerp(lerp(1.08, 0.42, stairs), 1.25 + 0.2 * dash, run) * quick;
    // Going down, the foot levels out as soon as it leaves, so the toes clear the edge without a high knee.
    const down = rise < -0.06 ? stairs : 0;
    const peak = lerp(lerp(0.14, 0.3, run), 0.32, down);
    const tip = lerp(Math.max(tuck, -f.fromPitch), 0.3, down);
    f.pitch = t < peak ? lerp(f.fromPitch, -tip, smoothstep(-0.1, peak, t)) : lerp(-tip, f.strike, smoothstep(peak, lerp(0.84, 0.97, run), t));
    f.toes = clamp(-f.pitch, 0, 1.05) * (1 - smoothstep(0.05, 0.5, t));
    // The foot lifts off behind the body, skims the ground beside the other leg and reaches out.
    const kick = lerp(0.036 * (1 - stairs), (0.02 + 0.026 * this.speed) * (1 - 0.45 * stairs), run) * quick;
    f.lift = kick * Math.sin(Math.PI * t ** lerp(0.62, 0.8, run)) ** 1.5 + 0.02 * quick * Math.sin(Math.PI * t) + f.over * hump(t);
  }

  private setDown(f: Foot, p: Placement): void {
    if (!f.planned) this.plan(f, p, f.x, f.z, f.yaw);
    f.t = 1;
    // The last frame of the swing can fall a little short of the foothold.
    if (f.edge || Math.hypot(f.toX - f.x, f.toZ - f.z) < 0.09) { f.x = f.toX; f.z = f.toZ; }
    this.rest(f, p);
    this.touch(f);
  }

  /** Lays a foot on the ground where it is. */
  private rest(f: Foot, p: Placement): void {
    if (f.edge) { f.y = f.toY; f.slope = f.toSlope; return; }
    const { heel, ball } = this.frame.sole;
    const sx = Math.sin(f.yaw) * p.scale, sz = Math.cos(f.yaw) * p.scale;
    const back = groundNear(p, f.x + sx * heel, f.z + sz * heel), front = groundNear(p, f.x + sx * ball, f.z + sz * ball);
    f.y = back + ((front - back) * -heel) / (ball - heel);
    f.slope = Math.atan2(front - back, (ball - heel) * p.scale);
  }

  private stepStanding(f: Foot, other: Foot, p: Placement, dt: number): void {
    const goal = scratchGoal;
    this.neutral(f, p, goal);
    if (f.planted) {
      f.pitch = damp(f.pitch, 0, 14, dt);
      f.toes = clamp(-f.pitch, 0, 1.05);
      f.lift = 0;
      // A foot moved onto a tread counts as in place.
      const off = Math.min(Math.hypot(goal.x - f.x, goal.z - f.z), Math.hypot(goal.x + f.offX - f.x, goal.z + f.offZ - f.z));
      const twist = Math.abs(wrapAngle(goal.yaw - f.yaw));
      if (f.pull > this.most && other.planted) { this.lift(f); return; }
      const want = off / 0.13 + twist / 0.5;
      const otherOff = Math.abs(wrapAngle(other.yaw - p.yaw));
      if (want > 1 && other.planted && this.sinceStep > 0.05 && twist + off * 3 >= otherOff * 0.6) this.lift(f);
      return;
    }
    const far = Math.hypot(f.fromX - p.x, f.fromZ - p.z);
    f.t = Math.min(1, f.t + dt / clamp(0.42 - far * 0.35, 0.24, 0.36));
    // Lead a turn in place so the foot lands where the body will face.
    const yaw = goal.yaw + clamp(this.yawRate * 0.22, -0.6, 0.6), x = goal.x + this.vx * 0.1, z = goal.z + this.vz * 0.1;
    if (!f.planned || (Math.hypot(x - f.aimX, z - f.aimZ) > 0.07 && f.t < 0.7)) {
      this.plan(f, p, x, z, yaw);
      if (f.strike > 0) f.strike = 0.05;
    }
    this.track(f, p, dt, x, z, yaw);
    const s = f.t * f.t * (3 - 2 * f.t);
    f.x = lerp(f.fromX, f.toX, s);
    f.z = lerp(f.fromZ, f.toZ, s);
    const rise = f.toY - f.fromY;
    f.y = f.fromY + rise * (rise > 0 ? smoothstep(0, 0.6, f.t) : smoothstep(0.35, 1, f.t));
    f.slope = lerp(f.fromSlope, f.toSlope, s);
    const tip = Math.min(-0.35, f.fromPitch);
    f.pitch = f.t < 0.25 ? lerp(f.fromPitch, tip, f.t / 0.25) : lerp(tip, f.strike, smoothstep(0.25, 0.95, f.t));
    f.toes = clamp(-f.fromPitch, 0, 1.05) * (1 - smoothstep(0, 0.4, f.t));
    f.lift = (0.035 + f.over) * hump(f.t);
    if (f.t >= 1) this.setDown(f, p);
  }

  /** Moves the pelvis from one foothold to the next: late on the way up, early on the way down, never in jolts. */
  private ride(dt: number, p: Placement): void {
    const newer = this.feet[this.latest], older = this.feet[this.latest === 'L' ? 'R' : 'L'];
    let goal: number;
    if (p.airborne) {
      this.base = this.lastGoal = p.y;
      this.baseSpeed = 0;
      return;
    }
    if (this.moving) {
      const from = between(this.before, this.under);
      // Until the other foot has lifted, expect the next step to go on like the last.
      const next = older.planted || !older.planned ? this.under + (this.under - this.before) * (newer.edge || Math.abs(this.grade) < 0.35 ? 1 : 0) : older.toY;
      const u = clamp(((this.latest === 'L' ? this.phase : this.phase + 0.5) % 1) * 2, 0, 1);
      // Climbing, the leg straightens early in the step. Descending, it gives way late.
      const bend = clamp((next - this.under) * 4, -0.55, 0.55);
      // The leg behind has to leave before a high step can lift the body.
      const wait = clamp(next - this.under, 0, 0.35) * 0.6, v = clamp((u - wait) / (1 - wait), 0, 1);
      goal = lerp(from, between(this.under, next), v + bend * v * (1 - v));
    } else {
      const low = Math.min(newer.planted ? newer.y : newer.toY, older.planted || older.planned ? (older.planted ? older.y : older.toY) : newer.y);
      const high = Math.max(newer.y, older.planted ? older.y : low);
      goal = between(low, Math.min(high, low + 0.4));
      this.under = this.before = low;
    }
    if (Math.abs(this.base - goal) > 1.2) { this.base = this.lastGoal = goal; this.baseSpeed = 0; }
    const wanted = clamp((goal - this.lastGoal) / dt, -3, 3);
    this.lastGoal = goal;
    const w = this.moving ? lerp(20, 26, this.run) : 11;
    const steps = Math.ceil(dt * 60 - 0.01);
    for (let i = 0; i < steps; i++) {
      const h = dt / steps;
      this.baseSpeed += (w * w * (goal - this.base) + 2 * w * (wanted - this.baseSpeed)) * h / (1 + 2 * w * h);
      this.base += this.baseSpeed * h;
    }
  }

  /** Ankle and foot turn in body space for the current foot state. */
  private place(f: Foot, p: Placement): void {
    const { down, heel, joint, jointUp } = this.frame.sole;
    const c = Math.cos(f.pitch), s = Math.sin(f.pitch);
    // Rotate the ankle about the heel on the ground or about the toe joint above it, then lay the foot on the slope.
    const pivot = f.pitch > 0 ? heel : joint, up = f.pitch > 0 ? 0 : jointUp;
    const lz = pivot - pivot * c - (down - up) * s;
    const ly = up + (down - up) * c - pivot * s;
    const cs = Math.cos(f.slope), ss = Math.sin(f.slope);
    const az = lz * cs - ly * ss, ay = ly * cs + lz * ss;
    const yaw = f.yaw - p.yaw;
    const wx = (f.x - p.x) / p.scale, wz = (f.z - p.z) / p.scale;
    const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw);
    f.ankle[0] = wx * cy - wz * sy + Math.sin(yaw) * az;
    f.ankle[1] = (f.y + f.lift - p.y) / p.scale + ay;
    f.ankle[2] = wx * sy + wz * cy + Math.cos(yaw) * az;
    qEuler(f.turn, 0, -(f.pitch + f.slope), yaw, 0);
  }

  /** Raises the heel of a planted foot when the leg is too short to reach it, or the shin leans too far over it. */
  private tiptoe(f: Foot, p: Placement, hipY: number, reach: number): void {
    const excess = (): number => {
      const dx = f.ankle[0] - f.hip[0], dy = hipY - f.ankle[1], dz = f.hip[2] - f.ankle[2];
      const d = Math.max(Math.hypot(dx, dy, dz), 0.3);
      if (d > reach && dz > 0) return (d - reach) * 5;
      return this.ankleBend(f, hipY) - f.slope - ANKLE_LIMIT;
    };
    for (let i = 0; i < 5; i++) {
      const e = excess();
      if (e < 0.004 || f.pitch <= -TIPTOE) return;
      f.pitch = Math.max(-TIPTOE, Math.min(f.pitch, 0) - e * 0.62);
      f.toes = clamp(-f.pitch, 0, 1.05);
      this.place(f, p);
    }
  }

  /** Forward tilt of the shin plus the foot's own angle: how far the ankle is bent, toes up positive. */
  private ankleBend(f: Foot, hipY: number): number {
    const { thigh, calf } = this.frame;
    const dx = f.ankle[0] - f.hip[0], dy = hipY - f.ankle[1], dz = f.hip[2] - f.ankle[2];
    const d = Math.max(Math.hypot(dx, dy, dz), 0.3);
    return Math.atan2(dz, dy) + Math.acos(clamp((calf * calf + d * d - thigh * thigh) / (2 * calf * d), -1, 1)) + f.pitch;
  }

  /** Turns a foot in the air about its ankle, so it trails and swings through at angles an ankle can take. */
  private dangle(f: Foot, p: Placement, hipY: number): void {
    // Legs swing through and land with a soft knee: the last centimetre of reach is never used in the air.
    const most = (this.frame.thigh + this.frame.calf) * (0.9965 - 0.02 * this.run * (1 - f.t)), soft = 0.02;
    const dx = f.ankle[0] - f.hip[0], dy = f.ankle[1] - hipY, dz = f.ankle[2] - f.hip[2], d = Math.hypot(dx, dy, dz);
    if (d > most - soft) {
      const k = (d < most + soft ? d - (d - most + soft) ** 2 / (4 * soft) : most) / d;
      f.ankle[0] = f.hip[0] + dx * k; f.ankle[1] = hipY + dy * k; f.ankle[2] = f.hip[2] + dz * k;
    }
    const bend = this.ankleBend(f, hipY), hold = 1 - smoothstep(0.72, 1, f.t) * (1 - this.air);
    const high = f.edge && f.toY < f.fromY ? lerp(0.35, -0.2, f.t) : 0.3;
    const low = lerp(-0.42, -0.1, smoothstep(0, 0.55, f.t) * (1 - this.air)), fix = (bend < low ? low - bend : bend > high ? high - bend : 0) * hold;
    if (Math.abs(fix) > 1e-3) qEuler(f.turn, 0, -(f.pitch + f.slope + fix), f.yaw - p.yaw, 0);
  }

  private solve(p: Placement, dt: number): void {
    const { frame, hips, stride, run, dash, stairs, manner } = this;
    const theta = this.phase * Math.PI * 2;
    const mid = this.duty * Math.PI;
    const pace = clamp(this.speed / 1.4, 0, 1.4);
    const up = Math.max(0, this.grade), steep = 1 - 0.45 * stairs;
    hips.yaw = -Math.cos(theta) * lerp(0.085, 0.13 + 0.05 * dash, run) * stride * pace * steep * manner.twist;
    // The side in the air drops just after the other leg takes the load. Bodies also bank into a turn.
    hips.roll = Math.cos(theta - mid + 0.75) * lerp(0.068, 0.075, run) * manner.sway * stride - clamp(this.yawRate * this.speed * 0.022, -0.16, 0.16);
    // Weight moves over the foot that carries it, further when slow.
    const swayGoal = this.moving ? Math.cos(theta - mid - 0.25) * lerp(0.026, 0.01, run) * manner.sway * stride
      : this.feet.L.planted && this.feet.R.planted ? 0 : (this.feet.L.planted ? 0.03 : -0.03) * (1 - this.air);
    this.sway = dt > 0 ? damp(this.sway, swayGoal, this.moving ? 24 : 9, dt) : this.sway;
    hips.x = this.sway;
    hips.pitch = lerp(0.03, 0.09 + 0.012 * this.speed, run) * stride + clamp(this.accel * 0.02, -0.1, 0.17)
      + clamp(this.grade * lerp(0.42, 0.3, stairs), -0.05, 0.19) * stride + Math.cos(2 * theta - 0.9) * 0.012 * stride;
    // Hip joints a touch behind the ankles leave the weight over the middle of the foot.
    hips.z = clamp(this.accel * 0.006, -0.03, 0.04) - frame.hipOffset.L[2] - 0.012 + stride * stairs * (up > 0 ? 0.035 : -0.012);
    // Highest over the standing leg when walking, lowest there when running.
    const bounce = Math.cos(2 * (theta - mid));
    const height = frame.stance - frame.hipOffset.L[1];
    const vault = clamp(0.058 * (this.stepLength / p.scale) ** 2, 0.006, 0.046) * manner.bounce * (1 - 0.75 * stairs);
    const walking = 0.004 + vault * (0.5 - 0.5 * bounce), running = lerp(0.022, 0.034, dash) + lerp(0.031, 0.024, dash) * manner.bounce * bounce;
    const free = (this.base - p.y) / p.scale + height - lerp(walking, running, run) * stride - this.dip;
    let y = free;
    this.most = lerp(0.075, lerp(0.17, 0.22, run), stride);
    const reach = (frame.thigh + frame.calf) * lerp(0.9993, 0.9982, stride);
    const cy = Math.cos(hips.yaw), sy = Math.sin(hips.yaw);
    for (const s of SIDES) {
      const f = this.feet[s];
      this.place(f, p);
      const o = frame.hipOffset[s];
      f.hip[0] = hips.x + o[0] * cy + o[2] * sy;
      f.hip[2] = hips.z - o[0] * sy + o[2] * cy;
      const drop = o[1] + o[0] * Math.sin(hips.roll);
      if (f.planted && this.air < 0.5) this.tiptoe(f, p, free - this.sink + drop, reach);
      const dx = f.ankle[0] - f.hip[0], dz = f.ankle[2] - f.hip[2];
      const flat = Math.min(Math.hypot(dx, dz), reach * 0.97);
      const top = f.ankle[1] + Math.sqrt(reach * reach - flat * flat) - drop;
      // A foot about to land counts more and more; one that just left counts for nothing.
      const slack = f.planted ? 0 : 0.03 + 0.4 * (1 - smoothstep(0.55, 1, f.t));
      let cap = top + slack;
      f.pull = free - cap;
      if (f.pull > this.most) cap = free - this.most;
      const h = clamp(0.5 + (cap - y) / 0.028, 0, 1);
      y = Math.min(lerp(cap, y, h) - 0.014 * h * (1 - h), cap);
    }
    this.sink = Math.max(free - y, damp(this.sink, free - y, 13, dt));
    y = free - this.sink;
    hips.y = lerp(y, Math.max(y, height - 0.12), this.air);
    for (const s of SIDES) if (!this.feet[s].planted) this.dangle(this.feet[s], p, hips.y + frame.hipOffset[s][1] + frame.hipOffset[s][0] * Math.sin(hips.roll));
    this.flew.x = p.x;
    this.flew.z = p.z;
  }

  /** Overrides a foot with a fixed hold. */
  hold(side: Side, hold: Hold, weight: number): void {
    const f = this.feet[side];
    const { down, heel, joint, jointUp } = this.frame.sole;
    const pivot = hold.pitch > 0 ? heel : joint, up = hold.pitch > 0 ? 0 : jointUp;
    const c = Math.cos(hold.pitch), s = Math.sin(hold.pitch);
    const lz = pivot - pivot * c - (down - up) * s, ly = up + (down - up) * c - pivot * s;
    f.ankle[0] = lerp(f.ankle[0], hold.x + Math.sin(hold.yaw) * lz, weight);
    f.ankle[1] = lerp(f.ankle[1], hold.y + ly, weight);
    f.ankle[2] = lerp(f.ankle[2], hold.z + Math.cos(hold.yaw) * lz, weight);
    qEuler(this.spare, 0, -hold.pitch, hold.yaw, 0);
    if (weight >= 1) f.turn.set(this.spare);
    else {
      const dot = f.turn[0] * this.spare[0] + f.turn[1] * this.spare[1] + f.turn[2] * this.spare[2] + f.turn[3] * this.spare[3];
      const flip = dot < 0 ? -1 : 1;
      let n = 0;
      for (let i = 0; i < 4; i++) { f.turn[i] = lerp(f.turn[i], this.spare[i] * flip, weight); n += f.turn[i] ** 2; }
      n = Math.sqrt(n);
      for (let i = 0; i < 4; i++) f.turn[i] /= n;
    }
    if (weight > 0.5) f.toes = 0;
  }
}

/** Pelvis support between two footholds: near the lower one, because the legs reach it from there. */
const between = (a: number, b: number): number => Math.min(a, b) + Math.min(Math.abs(a - b) * 0.2, 0.045);
const hump = (t: number): number => Math.sin(Math.PI * t);

const scratchGoal = { x: 0, z: 0, yaw: 0 };
