/** Body positions on a surfboard. The body lives in board space: +Z is the nose and y = 0 is the deck. */
import type { Mount, Person } from './person';
import { lerp } from './quat';

/**
 * One posture as a flat list, so any two can be mixed: pelvis (x, y, z, pitch, yaw, roll), front and back foot
 * (x, y, z, yaw, pitch), left and right hand (x, y, z, pitch, roll) and how far the hands follow their targets.
 */
type Posture = Float32Array;
const SIZE = 27, HANDS = 16, GRIP = 26;

export interface SurfMotion {
  time: number;
  /** Board roll in radians, which the body leans against. */
  roll: number;
  /** 0 standing tall, 1 folded right down. */
  crouch: number;
  /** 0 to 1 through the jump to the feet. */
  rise: number;
}

export class SurfRider {
  private readonly from: Posture = new Float32Array(SIZE);
  private readonly to: Posture = new Float32Array(SIZE);
  private readonly now: Posture = new Float32Array(SIZE);
  private readonly mount: Mount = {
    hips: { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 },
    feet: { L: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, R: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 } },
    hands: { L: { x: 0, y: 0, z: 0, pitch: 0, roll: 0 }, R: { x: 0, y: 0, z: 0, pitch: 0, roll: 0 } },
    grip: 0,
  };
  private started = false;

  /** `goofy` riders stand with the right foot ahead. */
  constructor(private readonly person: Person, private readonly goofy: boolean) {}

  /** Lying down, one arm after the other. `effort` 0 rests the hands on the rails. */
  prone(phase: number, effort: number, out = this.to): Posture {
    out.set([0, 0.12, -0.16, 1.5, 0.05 * Math.sin(phase) * effort, 0.10 * Math.sin(phase) * effort,
      0.09, 0.05, -1.30, 0.06, -1.42, -0.09, 0.05, -1.31, -0.06, -1.42]);
    for (let k = 0; k < 2; k++) {
      const sign = k ? -1 : 1, a = phase + k * Math.PI, at = HANDS + k * 5;
      // Reach ahead, pull down past the rail, and swing back over the water.
      out[at] = sign * lerp(0.27, 0.40, effort);
      out[at + 1] = lerp(0.02, -0.10 + 0.30 * Math.sin(a), effort);
      out[at + 2] = lerp(0.42, 0.36 + 0.46 * Math.cos(a), effort);
      out[at + 3] = lerp(-1.4, -1.35 + 0.5 * Math.cos(a), effort);
      out[at + 4] = 0;
    }
    out[GRIP] = 1;
    return out;
  }

  /** Astride the board with the legs in the water. */
  sitting(time: number, out = this.to): Posture {
    const drift = Math.sin(time * 1.1) * 0.05;
    out.set([0, 0.115 - this.person.body.frame.hipOffset.L[1], -0.22, 0.02 + drift * 0.3, 0, 0,
      0.31, -0.62, 0.08 + drift, 0.3, -0.45, -0.31, -0.62, 0.08 - drift, -0.3, -0.45]);
    out.fill(0, HANDS);
    return out;
  }

  /** On the feet, sideways, knees bent. */
  standing(m: SurfMotion, out = this.to): Posture {
    const { frame } = this.person.body, up = frame.stance - frame.hipOffset.L[1];
    const drop = 0.16 + 0.32 * m.crouch;
    out.set([0.03 - m.roll * 0.10, up - drop, -0.10, 0.10 + 0.62 * drop, -1.12, 0,
      0.02, 0, 0.24, -0.92, 0, -0.03, 0, -0.52, -1.42, 0]);
    out[5] = -m.roll * 0.62;
    out.fill(0, HANDS);
    return out;
  }

  /** Hands on the deck and the feet swinging under. */
  private springing(out = this.to): Posture {
    out.set([0, 0.52, -0.30, 1.15, -0.45, 0, 0.02, 0.10, -0.12, -0.7, -0.3, -0.03, 0.02, -0.62, -1.1, -0.5,
      0.25, 0.10, 0.30, -1.2, 0, -0.25, 0.10, 0.30, -1.2, 0, 1]);
    return out;
  }

  paddle(dt: number, phase: number, effort: number): void {
    this.prone(phase, effort);
    this.person.pose = 'paddle';
    this.settle(dt, 7);
  }

  sit(dt: number, time: number): void {
    this.sitting(time);
    this.person.pose = 'sit';
    this.settle(dt, 3.5);
  }

  ride(dt: number, m: SurfMotion): void {
    this.person.pose = m.rise > 0.55 ? 'surf' : 'paddle';
    const s = m.rise * 2;
    if (s < 1) this.mix(this.prone(0, 0, this.from), this.springing(), s * s * (3 - 2 * s));
    else {
      this.springing(this.from);
      this.mix(this.from, this.standing(m), Math.min(1, s - 1) ** 0.8);
    }
    this.settle(dt, 16);
  }

  /** Knocked over the side: `t` runs from upright to under. */
  tumble(dt: number, m: SurfMotion, t: number, side: number): void {
    const out = this.standing(m);
    out[0] += side * 0.9 * t;
    out[1] -= 1.7 * t * t;
    out[5] = -side * 1.5 * t;
    for (const foot of [6, 11]) {
      out[foot] += side * 0.35 * t;
      out[foot + 1] += 0.35 * t - 1.5 * t * t;
    }
    this.person.pose = 'cheer';
    this.settle(dt, 14);
  }

  private mix(a: Posture, b: Posture, t: number): void {
    for (let i = 0; i < SIZE; i++) this.to[i] = lerp(a[i], b[i], t);
  }

  private settle(dt: number, rate: number): void {
    const { now, to, mount, goofy } = this, k = this.started ? 1 - Math.exp(-rate * dt) : 1;
    this.started = true;
    for (let i = 0; i < SIZE; i++) now[i] += (to[i] - now[i]) * k;
    const flip = goofy ? -1 : 1, { hips, feet, hands } = mount;
    hips.x = now[0] * flip; hips.y = now[1]; hips.z = now[2]; hips.pitch = now[3]; hips.yaw = now[4] * flip; hips.roll = now[5];
    for (const [foot, at] of [[goofy ? feet.R! : feet.L!, 6], [goofy ? feet.L! : feet.R!, 11]] as const) {
      foot.x = now[at] * flip; foot.y = now[at + 1]; foot.z = now[at + 2]; foot.yaw = now[at + 3] * flip; foot.pitch = now[at + 4];
    }
    for (const [hand, at] of [[hands!.L!, HANDS], [hands!.R!, HANDS + 5]] as const) {
      hand.x = now[at]; hand.y = now[at + 1]; hand.z = now[at + 2]; hand.pitch = now[at + 3]; hand.roll = now[at + 4];
    }
    mount.grip = now[GRIP];
    this.person.mount = mount;
  }

  /** Forgets the last posture, after a jump in time. */
  reset(): void { this.started = false; }
}
