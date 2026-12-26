/** Body positions on a board, scooter, bicycle or jetpack, in body space. */
import { BIKE } from './props';
import type { Mount, Person } from './person';
import { clamp, lerp, smoothstep } from './quat';

const emptyMount = (): Mount => ({
  hips: { x: 0, y: 0.9, z: 0, pitch: 0, yaw: 0, roll: 0 },
  feet: { L: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, R: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 } },
});

export interface Motion {
  speed: number;
  /** Metres rolled so far, which turns cranks and paces pushes. */
  rolled: number;
  time: number;
  /** Lean into a turn, radians, positive to the left. */
  lean: number;
  grounded: boolean;
  vertical: number;
}

/** Keeps one mount object per rider, so posing every frame allocates nothing. */
export class Rider {
  private readonly mount = emptyMount();
  private readonly hand = { L: { x: 0, y: 0, z: 0, pitch: 0, roll: 0 }, R: { x: 0, y: 0, z: 0, pitch: 0, roll: 0 } };
  private push = 1;
  private crouch = 0;

  constructor(private readonly person: Person) {}

  /** Unit scale: props are real size, bodies vary, so distances are divided by the body's scale. */
  private get k(): number { return 1 / this.person.body.mesh.scale.x; }

  private standing(): number {
    const { frame } = this.person.body;
    return frame.stance - frame.hipOffset.L[1];
  }

  /** Sideways stance, knees soft, with a push from the back foot now and then. */
  skateboard(dt: number, m: Motion, pushes: boolean): void {
    const { mount, k } = this;
    const deck = 0.1 * k;
    if (pushes && this.push >= 1 && m.speed > 1 && m.speed < 9 && m.grounded && Math.floor(m.rolled / 17) !== Math.floor((m.rolled - m.speed * dt) / 17)) this.push = 0;
    this.push = Math.min(1, this.push + dt / 0.95);
    const p = this.push;
    const off = p < 1 ? smoothstep(0, 0.2, p) * (1 - smoothstep(0.75, 1, p)) : 0;
    const stroke = lerp(0.3, -0.62, smoothstep(0.18, 0.68, p));
    this.crouch += ((m.grounded ? clamp(0.05 + m.speed * 0.009, 0.05, 0.2) : 0.22) - this.crouch) * Math.min(1, dt * 9);
    const side = lerp(-1.12, -0.35, off);
    const { hips, feet } = mount;
    hips.x = lerp(0.02, 0.05, off) - m.lean * 0.12;
    hips.z = lerp(0, 0.1, off);
    hips.y = this.standing() + deck - this.crouch - off * 0.09;
    hips.pitch = 0.1 + this.crouch * 0.9 + off * 0.16;
    hips.yaw = side;
    hips.roll = 0;
    Object.assign(feet.L!, { x: 0.0, y: deck, z: 0.21 * k, yaw: lerp(-0.85, -0.3, off), pitch: 0 });
    Object.assign(feet.R!, {
      x: -0.02 - 0.16 * off, y: lerp(deck, 0, off) + Math.sin(clamp(p * 1.02, 0, 1) * Math.PI) * (1 - off) * 0.12 * (p < 1 ? 1 : 0),
      z: lerp(-0.23 * k, stroke, off), yaw: lerp(-1.25, -0.1, off), pitch: -off * smoothstep(0.45, 0.75, p) * 0.7,
    });
    mount.hands = undefined;
    this.apply('ride');
  }

  /** Both hands on the bar, one foot ahead of the other. */
  scooter(m: Motion): void {
    const { mount, k } = this;
    const { hips, feet } = mount;
    const deck = 0.163 * k;
    const hurry = clamp(m.speed / 18, 0, 1);
    hips.x = -m.lean * 0.1;
    hips.y = this.standing() + deck - 0.035 - hurry * 0.05 + Math.sin(m.time * 9) * 0.002 * hurry;
    hips.z = (-0.1 - hurry * 0.07) * k;
    hips.pitch = 0.07 + hurry * 0.16;
    hips.yaw = -0.12;
    hips.roll = -m.lean * 0.3;
    Object.assign(feet.L!, { x: 0.035, y: deck, z: 0.1 * k, yaw: 0.02, pitch: 0 });
    Object.assign(feet.R!, { x: -0.035, y: deck, z: -0.17 * k, yaw: -0.35, pitch: 0 });
    this.grips(0.2 * k, 1.155 * k, 0.215 * k, 1.25);
    this.apply('scooter');
  }

  /** Feet turn with the cranks. Stopped riders put a foot down. */
  bicycle(m: Motion): void {
    const { mount, k } = this;
    const { hips, feet } = mount;
    const stopped = 1 - smoothstep(0.2, 1.2, m.speed);
    const angle = m.rolled / 0.92;
    const [by, bz] = BIKE.crank;
    const { frame } = this.person.body;
    hips.x = stopped * 0.05;
    hips.y = BIKE.saddle * k + 0.1 - frame.hipOffset.L[1] - 0.02 - stopped * 0.03;
    hips.z = -0.265 * k;
    hips.pitch = 0.3;
    hips.yaw = Math.sin(angle) * 0.03;
    hips.roll = Math.cos(angle) * 0.02;
    for (const s of ['L', 'R'] as const) {
      const sign = s === 'L' ? 1 : -1;
      const a = angle + (s === 'L' ? 0 : Math.PI);
      const foot = feet[s]!;
      const down = s === 'L' ? stopped : 0;
      // The ball of the foot is on the pedal, so the ankle sits behind it.
      foot.x = lerp(0.125 * k, 0.24, down) * sign;
      foot.y = lerp((by - Math.cos(a) * BIKE.crankLength + 0.012) * k, 0, down);
      foot.z = lerp((bz - Math.sin(a) * BIKE.crankLength) * k - frame.sole.ball, 0.02, down);
      foot.yaw = 0.05 * sign;
      foot.pitch = lerp(-0.16 + 0.2 * Math.sin(a - 0.6), 0, down);
    }
    const [gx, gy, gz] = BIKE.grip;
    this.grips(gx * k, (gy + 0.035) * k, (gz - 0.085) * k, 1.05);
    this.apply('bike');
  }

  private grips(x: number, y: number, z: number, pitch: number): void {
    for (const s of ['L', 'R'] as const) Object.assign(this.hand[s], { x: s === 'L' ? x : -x, y, z, pitch: -pitch, roll: -0.35 });
    this.mount.hands = this.hand;
  }

  /** Hangs from the pack with trailing legs, hands on the control arms. */
  jetpack(m: Motion): void {
    const { mount } = this;
    const { hips, feet } = mount;
    const rush = clamp(m.speed / 30, 0, 1.1);
    const lean = 0.08 + rush * 0.62;
    const top = this.standing();
    hips.x = 0;
    hips.y = top + Math.sin(m.time * 2.6) * 0.02;
    hips.z = 0;
    hips.pitch = lean;
    hips.yaw = 0;
    hips.roll = -m.lean * 0.5;
    const drift = Math.sin(m.time * 1.7) * 0.03;
    const climb = clamp(m.vertical / 20, -1, 1) * 0.05;
    Object.assign(feet.L!, { x: 0.1, y: 0.1 + rush * 0.18 - climb, z: -0.08 - rush * 0.5 + drift, yaw: 0.1, pitch: -0.75 - rush * 0.35 });
    Object.assign(feet.R!, { x: -0.1, y: 0.17 + rush * 0.2 - climb, z: -0.2 - rush * 0.5 - drift, yaw: -0.12, pitch: -0.85 - rush * 0.35 });
    mount.hands = undefined;
    this.apply('fly');
  }

  private apply(pose: Person['pose']): void {
    this.person.pose = pose;
    this.person.mount = this.mount;
  }

  dismount(): void {
    if (this.person.mount === this.mount) this.person.mount = null;
    this.push = 1;
  }
}
