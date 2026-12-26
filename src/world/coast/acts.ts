/** Things people on the coast do with their time: short routines, and games with a ball or a disc. */
import * as THREE from 'three';
import { bone, SIDES, type Side } from '../../game/people/body';
import type { Mount, Person, Wrist } from '../../game/people/person';
import type { PoseName } from '../../game/people/poses';
import { clamp, damp, lerp, smoothstep, wrapAngle } from '../../game/people/quat';
import type { Bystander } from '../../game/bystanders';
import { createKitMaterial, PartKit } from '../propKit';

export type Doing =
  | 'watch' | 'sip' | 'coffee' | 'read' | 'lotion' | 'phone' | 'photo' | 'point' | 'talk' | 'stretch'
  | 'brakes' | 'harness' | 'gather' | 'build' | 'wax' | 'scoop' | 'pick' | 'skim';

/** One thing to do for some seconds. With `at` they first walk there. */
export interface Beat { do: Doing; for: number; at?: readonly [x: number, z: number]; yaw?: number; pace?: number }

type Hands = Partial<Record<Side, Wrist>>;
type Held = 'bottle' | 'cup' | 'book';
interface Scene {
  pose?: PoseName;
  sitting?: PoseName;
  held?: Held;
  /** Knees on the ground, or squatting over it. */
  low?: 'kneel' | 'crouch';
  hands?(person: Person, t: number, seated: boolean): Hands;
}

const at = (p: Person, name: string): [number, number, number] => {
  const i = bone(name) * 3;
  return [p.body.at[i], p.body.at[i + 1], p.body.at[i + 2]];
};
const wave = (t: number, period: number): number => 0.5 - 0.5 * Math.cos((t / period) * Math.PI * 2);
/** Rises to 1 for part of every `period` seconds. */
const now_and_then = (t: number, period: number, share: number): number => {
  const u = (t / period) % 1;
  return smoothstep(0, share * 0.35, u) * (1 - smoothstep(share * 0.65, share, u));
};
const blend = (a: Wrist, b: Wrist, k: number): Wrist => ({
  x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k), pitch: lerp(a.pitch, b.pitch, k), roll: lerp(a.roll, b.roll, k), turn: lerp(a.turn ?? 0, b.turn ?? 0, k),
});

/** Someone sitting on the sand leans a wrist on the raised knee. */
function onKnee(p: Person, s: Side): Wrist {
  const [x, y, z] = at(p, 'calf' + s);
  return { x: x + (s === 'L' ? 0.01 : -0.01), y: y + 0.075, z: z - 0.03, pitch: -1.05, roll: 0.1 };
}
const drink = (tilt: number, near: number) => (p: Person, t: number): Hands => {
  const [, y, z] = at(p, 'jaw'), [, chest] = at(p, 'chest');
  return { R: blend({ x: -0.17, y: chest - 0.1, z: z + 0.2, pitch: -1.5, roll: 0 }, { x: -0.045, y: y - 0.1, z: z + near, pitch: tilt, roll: -0.25 }, now_and_then(t + 5.5, 7.5, 0.34)) };
};
const SCENES: Record<Doing, Scene> = {
  watch: {},
  sip: { held: 'bottle', hands: drink(-2.95, 0.19) },
  coffee: { held: 'cup', hands: drink(-2.1, 0.13) },
  phone: { pose: 'phone', sitting: 'sitPhone' },
  point: { pose: 'point', sitting: 'point' },
  talk: { pose: 'talk', sitting: 'talk' },
  stretch: { pose: 'stretch', sitting: 'stretch' },
  brakes: { pose: 'brakes' },
  read: {
    held: 'book', sitting: 'work', pose: 'work',
    hands(p, t) {
      const [, y] = at(p, 'chest'), turn = now_and_then(t, 9, 0.2);
      const hold = (x: number): Wrist => ({ x, y: y - 0.08, z: 0.36, pitch: -1.95, roll: -0.1, turn: -0.5 });
      return { L: hold(0.13), R: hold(-0.13 + 0.17 * turn) };
    },
  },
  lotion: {
    sitting: 'work', pose: 'work',
    hands(p, t) {
      const rub = wave(t, 1.5), arm = t % 17 > 8.5;
      if (!arm) {
        const s = t % 17 < 4.5 ? 'R' : 'L', knee = at(p, 'calf' + s), ankle = at(p, 'foot' + s), k = 0.05 + 0.5 * rub, side = s === 'L' ? 1 : -1;
        const stroke: Wrist = { x: lerp(knee[0], ankle[0], k) + side * 0.05, y: lerp(knee[1], ankle[1], k) + 0.09, z: lerp(knee[2], ankle[2], k) - 0.02, pitch: -1.0, roll: 0, turn: 0.4 };
        const other = s === 'R' ? 'L' : 'R';
        return { [s]: stroke, [other]: onKnee(p, other) };
      }
      const [, y] = at(p, 'ribs'), hand = at(p, 'handL'), elbow = at(p, 'forearmL'), k = 0.1 + 0.75 * rub;
      return { L: { x: 0.12, y: y + 0.08, z: 0.4, pitch: -1.6, roll: 0, turn: 0.9 }, R: { x: lerp(hand[0], elbow[0], k) - 0.06, y: lerp(hand[1], elbow[1], k) + 0.05, z: lerp(hand[2], elbow[2], k) - 0.03, pitch: -1.5, roll: -0.7, turn: 0.9 } };
    },
  },
  photo: {
    pose: 'phone', sitting: 'sitPhone',
    hands(p, t) {
      const [, y, z] = at(p, 'eyeL'), sweep = 0.05 * Math.sin(t * 0.7);
      return { R: { x: 0.02 + sweep, y: y - 0.12, z: z + 0.35, pitch: -2.75, roll: 0, turn: -1.4 } };
    },
  },
  harness: {
    pose: 'work',
    hands(p, t) {
      const [, y] = at(p, 'spine'), tug = wave(t, 1.3), up = smoothstep(0.45, 0.55, wave(t, 11)) * 0.2;
      return { L: { x: 0.08 + 0.05 * tug, y: y + 0.06 + up, z: 0.24, pitch: -1.3, roll: -0.5, turn: 0.3 }, R: { x: -0.08 - 0.03 * wave(t + 0.5, 1.3), y: y + 0.03 + up + 0.04 * tug, z: 0.24, pitch: -1.3, roll: -0.5, turn: 0.3 } };
    },
  },
  gather: {
    pose: 'work', low: 'kneel',
    hands(_p, t) {
      const pull = (phase: number, x: number): Wrist => { const k = wave(t + phase, 2.2); return { x, y: lerp(0.14, 0.34, k), z: lerp(0.62, 0.36, k), pitch: -1.1, roll: 0, turn: 0.7 }; };
      return { L: pull(0, 0.13), R: pull(1.1, -0.13) };
    },
  },
  build: {
    pose: 'work', low: 'kneel',
    hands(_p, t) {
      const pat = wave(t, 0.8), scoop = now_and_then(t, 7, 0.45);
      const shape = (s: number): Wrist => ({ x: s * (0.17 + 0.05 * pat), y: 0.24 + 0.05 * pat, z: 0.55, pitch: -1.15, roll: 0, turn: 0.25 });
      return { L: shape(1), R: blend(shape(-1), { x: -0.36, y: 0.12, z: 0.45, pitch: -0.8, roll: 0, turn: 0.9 }, scoop) };
    },
  },
  wax: {
    pose: 'work', low: 'kneel',
    hands: (_p, t) => ({ R: { x: -0.05 + 0.13 * Math.cos(t * 4.2), y: 0.2, z: 0.52 + 0.1 * Math.sin(t * 4.2), pitch: -1.35, roll: 0, turn: 1.1 }, L: { x: 0.24, y: 0.2, z: 0.46, pitch: -1.2, roll: 0, turn: 1.1 } }),
  },
  scoop: {
    pose: 'work', low: 'crouch',
    hands(_p, t) {
      const k = now_and_then(t, 3, 0.6), cup = (x: number): Wrist => ({ x, y: lerp(0.1, 0.42, k), z: 0.46, pitch: -1.4, roll: 0, turn: lerp(0.4, -0.9, k) });
      return { L: cup(0.08), R: cup(-0.08) };
    },
  },
  pick: {
    pose: 'work', low: 'crouch',
    hands: (p, t) => ({ R: { x: -0.1 + 0.12 * Math.sin(t * 0.9), y: 0.12 + 0.12 * now_and_then(t, 2.6, 0.5), z: 0.46, pitch: -0.7, roll: 0, turn: 0.6 }, L: onKnee(p, 'L') }),
  },
  skim: {},
};

let material: THREE.Material | null = null;
const shapes = new Map<string, THREE.BufferGeometry>();
function shape(kind: Held | 'ball' | 'disc'): THREE.Mesh {
  material ??= createKitMaterial(0.55, 0);
  if (!shapes.has(kind)) {
    const kit = new PartKit();
    // Bottles and cups stand along +Z, the way a fist holds them.
    if (kind === 'bottle') kit.add(new THREE.CylinderGeometry(0.033, 0.033, 0.17, 10).translate(0, 0.01, 0), 0x2f7f93).add(new THREE.CylinderGeometry(0.014, 0.03, 0.035, 10).translate(0, 0.112, 0), 0x2f7f93).add(new THREE.CylinderGeometry(0.016, 0.016, 0.022, 8).translate(0, 0.14, 0), 0xe8e6df);
    else if (kind === 'cup') kit.add(new THREE.CylinderGeometry(0.041, 0.03, 0.11, 12).translate(0, 0.01, 0), 0xf2efe6).add(new THREE.CylinderGeometry(0.043, 0.043, 0.012, 12).translate(0, 0.07, 0), 0x3b2a20);
    else if (kind === 'book') for (const s of [1, -1]) kit.add(new THREE.BoxGeometry(0.135, 0.2, 0.012).translate(s * 0.07, 0, -0.004).rotateY(s * 0.22), 0xf4f0e4).add(new THREE.BoxGeometry(0.142, 0.21, 0.004).translate(s * 0.072, 0, 0.005).rotateY(s * 0.22), 0xa8323a);
    else if (kind === 'ball') { const ball = new THREE.IcosahedronGeometry(0.105, 3), panels = [0xf4f0e6, 0xf0c04a, 0x2a62b8]; for (let k = 0; k < 3; k++) kit.add(slice(ball, k), panels[k]); }
    else kit.add(new THREE.LatheGeometry([[0, 0.012], [0.09, 0.012], [0.125, 0.002], [0.137, -0.016], [0.128, -0.014], [0.115, 0], [0, 0.006]].map(([x, y]) => new THREE.Vector2(x, y)), 28), 0xf6f1e4);
    const built = kit.build();
    if (kind === 'bottle' || kind === 'cup') built.rotateX(Math.PI / 2);
    shapes.set(kind, built);
  }
  const mesh = new THREE.Mesh(shapes.get(kind)!, material);
  mesh.name = `held_${kind}`;
  mesh.castShadow = true;
  mesh.raycast = () => {};
  return mesh;
}
/** The third of a ball's faces that bears one of its three colours. */
function slice(ball: THREE.BufferGeometry, k: number): THREE.BufferGeometry {
  const from = ball.getAttribute('position'), normal = ball.getAttribute('normal'), p: number[] = [], n: number[] = [];
  for (let i = 0; i < from.count; i += 3) {
    const x = from.getX(i) + from.getX(i + 1) + from.getX(i + 2), z = from.getZ(i) + from.getZ(i + 1) + from.getZ(i + 2);
    if (Math.floor(((Math.atan2(z, x) / Math.PI + 1) / 2) * 6) % 3 !== k) continue;
    for (let j = i; j < i + 3; j++) { p.push(from.getX(j), from.getY(j), from.getZ(j)); n.push(normal.getX(j), normal.getY(j), normal.getZ(j)); }
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
}

/** Eases the hands between tasks, so nothing jumps when one ends. */
function aim(person: Person, hands: Hands, dt: number, rate = 9): void {
  for (const s of SIDES) {
    const want = hands[s], h = person.busy[s];
    if (want) {
      const k = h.w < 0.02 ? 1 : 1 - Math.exp(-rate * dt);
      for (const key of ['x', 'y', 'z', 'pitch', 'roll'] as const) h[key] += (want[key] - h[key]) * k;
      h.turn = lerp(h.turn ?? 0, want.turn ?? 0, k);
    }
    h.w = damp(h.w, want ? 1 : 0, rate * 0.6, dt);
  }
}

function low(person: Person, kind: 'kneel' | 'crouch'): Mount {
  const { thigh, calf, hipOffset } = person.body.frame, [hx, hy] = hipOffset.L;
  if (kind === 'crouch') return { ease: 4.5, hips: { x: 0, y: 0.36 - hy, z: -0.16, pitch: 0.4, yaw: 0, roll: 0 }, feet: { L: { x: hx + 0.05, y: 0, z: 0.12, yaw: 0.25, pitch: 0 }, R: { x: -hx - 0.04, y: 0, z: -0.06, yaw: -0.2, pitch: -0.55 } } };
  // Thighs lean back a little from the knees, with the toes tucked under.
  const lean = 0.42, knee = Math.sin(lean) * thigh, foot = (s: number) => ({ x: s * (hx + 0.03), y: -0.055, z: knee - calf * 0.97 - 0.13, yaw: 0, pitch: -1.05 });
  return { ease: 4.5, hips: { x: 0, y: 0.06 + Math.cos(lean) * thigh - hy, z: 0, pitch: 0.3, yaw: 0, roll: 0 }, feet: { L: foot(1), R: foot(-1) } };
}

/** Where someone who moves about is and which way they head. */
export class Feet {
  private speed = 0;
  constructor(public x: number, public z: number, public yaw: number) {}
  /** Steps toward a point. Returns the distance left. Without `face` they turn into their path. */
  go(dt: number, x: number, z: number, pace: number, face?: number): number {
    const dx = x - this.x, dz = z - this.z, left = Math.hypot(dx, dz), heading = left > 0.12 && face === undefined ? Math.atan2(dx, dz) : face ?? this.yaw;
    const off = wrapAngle(heading - this.yaw);
    this.yaw = wrapAngle(this.yaw + clamp(off * (1 - Math.exp(-7 * dt)), -4 * dt, 4 * dt));
    // Facing the wrong way, they turn before they set off.
    const ready = face === undefined ? Math.max(0, Math.cos(off)) ** 2 : 1;
    this.speed = damp(this.speed, left < 0.05 ? 0 : Math.min(pace, 0.25 + left * 2) * ready, 6, dt);
    const step = Math.min(left, this.speed * dt);
    if (left > 1e-4) { this.x += (dx / left) * step; this.z += (dz / left) * step; }
    return left - step;
  }
}

/** Runs one person through a list of things to do, over and over. A talk with the player interrupts them. */
export class Routine {
  readonly feet: Feet;
  private index = 0;
  private t: number;
  private walking = false;
  private held: Held | null = null;
  private readonly things = new Map<Held, THREE.Mesh>();
  private readonly lows: Partial<Record<'kneel' | 'crouch', Mount>> = {};
  private readonly seat: Mount | null;

  constructor(private readonly person: Person, private readonly beats: readonly Beat[], x: number, z: number, private readonly home: number, private readonly onSand: boolean, start: number) {
    this.feet = new Feet(x, z, home);
    this.seat = person.mount;
    this.index = start % beats.length;
    this.t = (start * 2.7) % beats[this.index].for;
    const first = beats[this.index];
    if (first.at) [this.feet.x, this.feet.z] = first.at;
  }

  /** Call after `Bystander.face`, which leaves the pose for a talk or a rest. */
  play(dt: number, who: Bystander): void {
    const { person, seat, onSand } = this, free = who.pace > 0.6 && !who.talking;
    let beat = this.beats[this.index];
    if (free) {
      this.t += this.walking ? 0 : dt;
      if (this.t > beat.for) { this.index = (this.index + 1) % this.beats.length; this.t = 0; beat = this.beats[this.index]; }
    }
    const goal = beat.at, yaw = beat.yaw ?? this.home;
    if (goal && free && !(person.mount && !seat)) {
      const left = Math.hypot(goal[0] - this.feet.x, goal[1] - this.feet.z);
      this.walking = this.feet.go(dt, goal[0], goal[1], beat.pace ?? 1.05, left < 0.35 ? yaw : undefined) > 0.3;
    } else if (!this.walking && free && !seat) this.feet.go(dt, this.feet.x, this.feet.z, 0, yaw);
    const scene = SCENES[beat.do], { t } = this, on = free && !this.walking;
    // Things come out of the bag beside them or a pocket, and go back there.
    const carrying = scene.held !== undefined || beat.do === 'phone' || beat.do === 'photo';
    const out = !carrying || (t > 0.75 && t < beat.for - 0.75);
    if (on && out) {
      const pose = seat ? scene.sitting : scene.pose;
      if (pose) person.pose = pose;
      if (beat.do === 'skim') person.pose = t % 5 < 3 ? 'stand' : t % 5 < 3.9 ? 'windup' : t % 5 < 4.5 ? 'release' : 'stand';
    }
    if (!seat) person.mount = on && scene.low && t < beat.for - 0.6 ? (this.lows[scene.low] ??= low(person, scene.low)) : null;
    let hands: Hands = {};
    if (on) {
      if (carrying && !out) hands = { R: seat ? { x: -0.34, y: person.body.at[1] - (onSand ? 0.02 : 0.06), z: 0.12, pitch: -0.3, roll: 0.2 } : { x: -0.2, y: person.body.at[1] - 0.02, z: 0.02, pitch: 0, roll: 0.1 } };
      else if (scene.hands && (!scene.low || person.mount)) hands = scene.hands(person, t, seat !== null);
    }
    if (onSand) {
      const loose = on && out && !scene.hands && beat.do !== 'watch';
      const both = beat.do === 'talk' || beat.do === 'stretch';
      if (!hands.L && !(loose && both)) hands.L = onKnee(person, 'L');
      if (!hands.R && !loose) hands.R = onKnee(person, 'R');
    }
    aim(person, hands, dt);
    this.held = on && out ? scene.held ?? null : null;
  }

  /** Call after the person is posed, to put what they hold in their hands. */
  carry(): void {
    const { person, held, things } = this;
    if (held && !things.has(held)) things.set(held, shape(held));
    for (const [kind, mesh] of things) {
      mesh.visible = kind === held;
      if (!mesh.visible) continue;
      if (kind !== 'book') { person.attach(mesh, 'handR', 0.035, -0.085, 0.02); continue; }
      const l = at(person, 'handL'), [, y, z] = at(person, 'chest');
      if (mesh.parent !== person.body.mesh) person.body.mesh.add(mesh);
      mesh.position.set(l[0] - 0.13, l[1] + 0.09, l[2] + 0.05);
      // Pages face the reader.
      mesh.rotation.set(Math.atan2(y + 0.35 - mesh.position.y, mesh.position.z - z) , 0, 0);
    }
  }
}

export interface Player { person: Person; who: Bystander; x: number; z: number; feet: Feet; y: number }

/** Friends keeping a ball in the air, or throwing a disc. The one it comes to runs to where it will land. */
export class Rally {
  readonly thing: THREE.Mesh;
  private holder = 0;
  private to = 1;
  private flying = false;
  private t = 0;
  private span = 1;
  private bend = 0;
  private serial = 1;
  private readonly from = new THREE.Vector3();
  private readonly end = new THREE.Vector3();
  private readonly spot = { x: 0, z: 0 };
  private readonly grip = new THREE.Vector3();

  constructor(private readonly kind: 'ball' | 'disc', private readonly players: Player[], private readonly ground: (x: number, z: number) => number) {
    this.thing = shape(kind);
  }

  private random(): number { const s = Math.sin(this.serial++ * 127.1) * 43758.5453; return s - Math.floor(s); }

  private throwIt(): void {
    const { players, kind } = this, n = players.length;
    this.to = (this.holder + 1 + Math.floor(this.random() * (n - 1))) % n;
    const p = players[this.to], a = this.random() * Math.PI * 2, r = this.random() * (kind === 'ball' ? 0.6 : 1.7);
    this.spot.x = p.x + Math.sin(a) * r; this.spot.z = p.z + Math.cos(a) * r;
    this.from.copy(this.thing.position);
    const dx = this.from.x - this.spot.x, dz = this.from.z - this.spot.z, d = Math.hypot(dx, dz) || 1, tall = p.person.height;
    // It arrives above the brow, or at the chest for a disc.
    const ahead = kind === 'ball' ? 0.2 : 0.42;
    this.end.set(this.spot.x + (dx / d) * ahead, this.ground(this.spot.x, this.spot.z) + tall * (kind === 'ball' ? 1.1 : 0.74), this.spot.z + (dz / d) * ahead);
    this.span = kind === 'ball' ? 1.35 + this.random() * 0.25 : 0.7 + d / 8.5;
    this.bend = (this.random() - 0.3) * d * 0.14;
    this.flying = true;
    this.t = 0;
  }

  update(dt: number): void {
    const { players, kind, thing } = this, ready = players.every(({ who }) => who.pace > 0.9 && !who.talking), ball = kind === 'ball';
    this.t += dt;
    if (this.flying && this.t >= this.span) {
      this.flying = false;
      this.holder = this.to;
      this.t = 0;
      thing.position.copy(this.end);
      if (ball && ready) this.throwIt();
    } else if (!this.flying && ready && this.t > (ball ? 0.9 : 2.5)) this.throwIt();
    else if (!this.flying && !ready) this.t = Math.min(this.t, 0.5);

    if (this.flying) {
      const s = this.t / this.span, dx = this.end.x - this.from.x, dz = this.end.z - this.from.z, d = Math.hypot(dx, dz) || 1, side = Math.sin(s * Math.PI) * this.bend;
      thing.position.lerpVectors(this.from, this.end, ball ? s : 1 - (1 - s) ** 1.25);
      thing.position.y += ball ? 4.905 * s * (1 - s) * this.span ** 2 : Math.sin(s * Math.PI) * d * 0.07;
      if (ball) { thing.rotation.x += dt * 2.4; thing.rotation.z += dt * 1.3; }
      else { thing.position.x += (-dz / d) * side; thing.position.z += (dx / d) * side; thing.rotation.set(0.12, thing.rotation.y + dt * 22, -Math.sign(this.bend) * 0.2); }
    }
    players.forEach((p, i) => this.pose(p, i, dt));
    if (!this.flying) this.hold(dt);
  }

  private pose(p: Player, i: number, dt: number): void {
    const { players, kind, thing, flying, holder, to, t, span } = this, { person, who, feet } = p, free = who.pace > 0.6 && !who.talking, ball = kind === 'ball';
    const receiving = flying && i === to, other = receiving ? players[holder] : i === holder ? players[flying ? to : (holder + 1) % players.length] : null;
    let x = p.x, z = p.z;
    if (receiving || (!flying && i === holder && t < 0.8)) ({ x, z } = this.spot.x ? this.spot : p);
    let cx = 0, cz = 0;
    for (const q of players) { cx += q.x / players.length; cz += q.z / players.length; }
    const look = ball ? [cx, cz] : other ? [other.feet.x, other.feet.z] : [thing.position.x, thing.position.z], face = Math.atan2(look[0] - feet.x, look[1] - feet.z);
    if (free) feet.go(dt, x, z, ball ? 1.8 : receiving ? 3 : 1.4, face);
    const y = this.ground(feet.x, feet.z), yaw = who.face(dt, feet.x, y, feet.z, feet.yaw);
    p.y = y;
    const hands: Hands = {};
    let rate = 12;
    if (free) {
      person.gaze = thing.position;
      const near = receiving ? smoothstep(span - 0.5, span - 0.25, t) : 0, after = flying && i === holder && t < 0.28;
      if (near > 0.01 || (ball && after)) {
        // Hands come up to where the ball meets them, then follow it for a moment.
        const goal = receiving ? this.end : this.from, up = after ? 0.1 : ball ? -0.05 : 0;
        rate = 16;
        this.around(hands, person, goal, up, y, yaw, ball);
      }
      if (!ball && i === holder) {
        if (!flying && t > 1.55) person.pose = 'windup';
        else if (flying && t < 0.45) person.pose = 'release';
      }
    }
    if (!flying && i === holder && ball) Object.assign(hands, { L: { x: 0.13, y: at(person, 'ribs')[1] - 0.02, z: 0.3, pitch: -1.5, roll: 0, turn: -0.2 }, R: { x: -0.13, y: at(person, 'ribs')[1] - 0.02, z: 0.3, pitch: -1.5, roll: 0, turn: -0.2 } });
    aim(person, hands, dt, rate);
    person.update(dt, feet.x, y, feet.z, yaw, this.ground);
  }

  /** Wrists either side of a point in the world. */
  private around(hands: Hands, person: Person, goal: THREE.Vector3, up: number, y: number, yaw: number, ball: boolean): void {
    const p = person.group.position, k = 1 / person.body.mesh.scale.x, dx = goal.x - p.x, dz = goal.z - p.z, c = Math.cos(yaw), s = Math.sin(yaw);
    const lx = clamp((dx * c - dz * s) * k, -0.3, 0.3), lz = clamp((dx * s + dz * c) * k, 0.1, 0.5), ly = (goal.y + up - y) * k;
    for (const side of SIDES) {
      const sign = side === 'L' ? 1 : -1;
      hands[side] = ball ? { x: lx + sign * 0.12, y: ly - 0.13, z: lz - 0.05, pitch: -2.75, roll: 0.25, turn: 0.7 } : { x: lx + sign * 0.13, y: ly, z: lz - 0.14, pitch: -1.6, roll: -0.35, turn: 0.2 };
    }
  }

  /** Keeps it with whoever has it. */
  private hold(dt: number): void {
    const { thing, grip } = this, { person } = this.players[this.holder], { body } = person;
    if (this.kind === 'ball') { const l = at(person, 'handL'), r = at(person, 'handR'); grip.set((l[0] + r[0]) / 2, (l[1] + r[1]) / 2 + 0.03, (l[2] + r[2]) / 2 + 0.09); }
    else {
      const i = bone('handR'), turn = new THREE.Quaternion().fromArray(body.world, i * 4), r = at(person, 'handR');
      grip.set(0.03, -0.17, 0.05).applyQuaternion(turn).add(new THREE.Vector3(...r));
      thing.rotation.set(0.15, thing.rotation.y, 0);
    }
    person.group.updateMatrixWorld();
    body.mesh.localToWorld(grip);
    thing.parent?.worldToLocal(grip);
    thing.position.lerp(grip, 1 - Math.exp(-(this.t < 0.4 ? 14 : 60) * dt));
  }
}
