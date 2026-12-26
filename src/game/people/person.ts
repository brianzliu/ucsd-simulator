/** A living body: footwork, attitude, gaze, blinking and speech combined into one pose each frame. */
import * as THREE from 'three';
import { bone, Body, SIDES, type Side } from './body';
import { Gait, type Ground, type Hold, mannerOf, PLAIN, type Placement } from './gait';
import { indoorSurface, personMaterials } from './material';
import type { Motion } from './moves';
import { POSE_SIZE, writePose, type PoseName } from './poses';
import { foldRing } from './trident';
import { clamp, damp, lerp, qEuler, qMul, smoothstep, wrapAngle } from './quat';
import { dressBody, seededRandom, type Look } from './wardrobe';

/** Where a wrist goes in body space. `turn` rolls the hand about its fingers, so that 1.5 lays the palm down when they point ahead. */
export interface Wrist { x: number; y: number; z: number; pitch: number; roll: number; turn?: number }

/** Rider, sitter or climber: the pelvis and feet are placed by hand, in body space. */
export interface Mount {
  hips: { x: number; y: number; z: number; pitch: number; yaw: number; roll: number };
  feet: Partial<Record<Side, Hold>>;
  /** Wrist targets such as handlebars, with an elbow direction. */
  hands?: Partial<Record<Side, Wrist>>;
  /** How far the wrists follow `hands`, from 0 to 1. Left out, they follow fully. */
  grip?: number;
  /** How quickly the body settles here. A rider hops on at 9. */
  ease?: number;
}

/** Resting shoulders sit lower than the modelled ones. */
const DROP = 0.15;

export class Person {
  readonly body: Body;
  readonly gait: Gait;
  readonly group = new THREE.Group();
  pose: PoseName = 'stand';
  speaking = false;
  /** Mouth opening from 0 to 1 supplied by real speech, instead of the made-up chatter of `speaking`. */
  mouth: number | null = null;
  /** Height in metres. */
  readonly height: number;
  /** Set to keep the body on a chair, board or bike. */
  mount: Mount | null = null;
  /** Sport and exercise movements laid over the walk. */
  motion: Motion | null = null;
  /** World point to watch, or null to look where the body wants. */
  gaze: THREE.Vector3 | null = null;
  /** Hands busy with something, each followed by its weight from 0 to 1. Works standing, sitting and kneeling. */
  readonly busy: Record<Side, Wrist & { w: number }> = { L: { x: 0, y: 0, z: 0, pitch: 0, roll: 0, w: 0 }, R: { x: 0, y: 0, z: 0, pitch: 0, roll: 0, w: 0 } };
  private lastMount: Mount | null = null;
  private mounted = 0;
  private readonly now = new Float32Array(POSE_SIZE);
  private readonly want = new Float32Array(POSE_SIZE);
  private time: number;
  private blinkIn: number;
  private blink = 0;
  private glanceIn = 2;
  private readonly glance = { yaw: 0, pitch: 0 };
  private readonly look = { yaw: 0, pitch: 0, eyeYaw: 0, eyePitch: 0 };
  private talk = 0;
  /** How far the hand has made the Triton sign. */
  private sign = 0;
  private energy = 0.6;
  private shift = 0;
  /** Personal habits of the arms and back: swing as a factor, the rest in radians. */
  private readonly habit = { swing: 1, elbow: 0, out: 0, lean: 0, uneven: 0 };
  /** Loose swim trunks keep the hanging hands a little further out. */
  private readonly clear: number;
  private readonly random: () => number;
  private readonly hand = new Float32Array(4);
  private readonly spare = new Float32Array(4);
  private readonly placement: Placement = { x: 0, y: 0, z: 0, yaw: 0, scale: 1, airborne: false, ground: () => 0 };
  private first = true;

  constructor(seed: string, look: Look = {}) {
    this.body = dressBody(seed, look);
    this.clear = look.swim ? 0.07 : 0;
    const own = seededRandom(seed + ':gait');
    this.gait = new Gait(this.body.frame, seed === 'player' ? PLAIN : mannerOf(own, this.body.template.masculine));
    if (seed !== 'player') {
      const wide = (): number => own() + own() - 1;
      Object.assign(this.habit, { swing: 1 + wide() * 0.35, elbow: wide() * 0.16, out: wide() * 0.05, lean: wide() * 0.035, uneven: wide() * 0.14 });
    }
    this.random = seededRandom(seed + ':life');
    this.time = this.random() * 60;
    this.blinkIn = this.random() * 4;
    this.group.add(this.body.mesh);
    this.height = this.body.template.height * this.body.mesh.scale.x;
  }

  /** Moves and poses the body. Positions are world metres with y on the ground, or in the air when airborne. */
  update(dt: number, x: number, y: number, z: number, yaw: number, ground: Ground, airborne = false): void {
    const p = this.placement;
    p.x = x; p.y = y; p.z = z; p.yaw = yaw; p.airborne = airborne; p.ground = ground;
    p.scale = this.body.mesh.scale.x;
    this.group.position.set(x, y, z);
    this.group.rotation.y = yaw;
    this.time += dt;
    this.gait.update(dt, p);
    this.attitude(dt);
    this.eyes(dt);
    this.assemble(dt);
    this.body.commit();
  }

  /** Lights the body with ceiling lamps, or with the open sky for null. */
  indoors(lamps: { value: number } | null): void {
    this.body.mesh.material = lamps ? indoorSurface(lamps) : personMaterials().surface;
  }

  /** Sits on something `seat` metres above the ground, with the feet flat ahead of it. */
  sit(seat: number, floor = 0): void {
    const { frame, mesh } = this.body;
    const k = 1 / mesh.scale.x;
    const [hipX, hipY] = frame.hipOffset.L;
    const y = seat * k + 0.115 - hipY;
    // Shins tip forward or back so the soles meet the floor.
    const knee = Math.min(frame.calf + frame.sole.down, y + hipY - floor * k + 0.02);
    const shin = Math.sqrt(Math.max(0, (frame.calf + frame.sole.down) ** 2 - knee ** 2)) * 0.8;
    const foot = (sign: number): Hold => ({ x: sign * (hipX + 0.035), y: floor * k, z: frame.thigh * 0.93 + shin + sign * 0.03, yaw: sign * 0.14, pitch: 0 });
    this.mount = { hips: { x: 0, y, z: 0, pitch: -0.1, yaw: 0, roll: 0 }, feet: { L: foot(1), R: foot(-1) } };
  }

  private attitude(dt: number): void {
    // Nobody holds the straps of a bag they left at home.
    writePose(this.want, this.pose === 'straps' && !this.body.shows('straps') ? 'stand' : this.pose, this.time, this.energy);
    const rate = this.first ? 1e3 : this.pose === 'wave' || this.pose === 'cheer' || this.pose === 'release' ? 9 : 6;
    for (let i = 0; i < POSE_SIZE; i++) this.now[i] = damp(this.now[i], this.want[i], rate, dt);
    this.sign = damp(this.sign, this.pose === 'trident' ? 1 : 0, 9, dt);
    if (this.sign < 0.01) this.sign = 0;
    foldRing(this.body, this.sign);
    this.body.show('phone', this.pose === 'phone' || this.pose === 'sitPhone');
    this.first = false;
  }

  private eyes(dt: number): void {
    this.blinkIn -= dt;
    if (this.blinkIn < 0) {
      this.blink = 1;
      this.blinkIn = this.random() < 0.15 ? 0.3 : 2 + this.random() * 4.5;
    }
    this.blink = Math.max(0, this.blink - dt / 0.17);
    this.glanceIn -= dt;
    if (this.glanceIn < 0) {
      const busy = this.pose === 'phone' || this.pose === 'sitPhone' || this.pose === 'laptop' || this.pose === 'work';
      const wide = this.gait.moving ? 0.35 : 0.6;
      const rest = this.random() < 0.45 || busy;
      this.glance.yaw = rest ? 0 : (this.random() * 2 - 1) * wide;
      this.glance.pitch = rest ? 0 : (this.random() * 2 - 1.2) * 0.12;
      this.glanceIn = 1.2 + this.random() * 4;
      this.energy = 0.3 + this.random() * 0.7;
      this.shift = this.random() < 0.5 ? this.random() * 2 - 1 : this.shift;
    }
    let { yaw, pitch } = this.glance;
    if (this.gaze) {
      const p = this.group.position;
      const dx = this.gaze.x - p.x, dz = this.gaze.z - p.z;
      const flat = Math.hypot(dx, dz);
      const turn = wrapAngle(Math.atan2(dx, dz) - this.group.rotation.y);
      // People do not crane backwards: past the shoulder they give up.
      if (Math.abs(turn) < 1.75) {
        yaw = clamp(turn, -1.25, 1.25);
        pitch = clamp(-Math.atan2(this.gaze.y - p.y - this.height * 0.93, Math.max(flat, 0.3)), -0.6, 0.6);
      }
    }
    const look = this.look;
    look.yaw = damp(look.yaw, yaw * 0.72, 5, dt);
    look.pitch = damp(look.pitch, pitch * 0.7, 5, dt);
    // Eyes arrive before the head does.
    look.eyeYaw = damp(look.eyeYaw, clamp(yaw - look.yaw, -0.5, 0.5), 30, dt);
    look.eyePitch = damp(look.eyePitch, clamp(pitch - look.pitch, -0.3, 0.3), 30, dt);
    this.talk = damp(this.talk, this.speaking || (this.mouth ?? 0) > 0.05 ? 1 : 0, 10, dt);
  }

  private assemble(dt: number): void {
    const { body, gait, now, look, time } = this;
    const { hips, run, stride } = gait;
    const { local } = body;
    const still = 1 - stride;
    // Weight drifts from leg to leg while standing.
    const settle = still * (1 - gait.air) * (this.pose === 'cheer' ? 0.2 : 1);
    const drift = (Math.sin(time * 0.37) * 0.35 + this.shift * 0.65) * settle;
    let hx = hips.x + drift * 0.032, hy = hips.y - Math.abs(drift) * 0.006, hz = hips.z;
    // Bending back while standing puts the weight against whatever is behind.
    if (now[16] < 0) hz += now[16] * 0.8 * still;
    let hPitch = hips.pitch, hYaw = hips.yaw + drift * 0.05, hRoll = hips.roll + drift * 0.045;

    if (this.mount) this.lastMount = this.mount;
    this.mounted = damp(this.mounted, this.mount ? 1 : 0, this.lastMount?.ease ?? 9, dt);
    if (this.mounted > 0.995 && this.mount) this.mounted = 1;
    const w = this.lastMount ? smoothstep(0, 1, this.mounted) : 0;
    if (w > 0.002 && this.lastMount) {
      const m = this.lastMount;
      hx = lerp(hx, m.hips.x, w); hy = lerp(hy, m.hips.y, w); hz = lerp(hz, m.hips.z, w);
      hPitch = lerp(hPitch, m.hips.pitch, w); hYaw = lerp(hYaw, m.hips.yaw, w); hRoll = lerp(hRoll, m.hips.roll, w);
      for (const s of SIDES) if (m.feet[s]) gait.hold(s, m.feet[s]!, w);
    }
    // The spine answers the sway of the walk, not a dive or a crouch.
    const sway = hRoll;
    const move = this.motion, laid = move?.now;
    if (move && laid) {
      hx += laid[0]; hy += laid[1]; hz += laid[2]; hPitch += laid[3]; hYaw += laid[4]; hRoll += laid[5];
      for (const s of SIDES) { const f = move.foot(s); if (f.w > 0.01) gait.hold(s, f, Math.min(1, f.w)); }
    }
    qEuler(local, 0, hPitch, hYaw, hRoll);

    const breath = Math.sin(time * (1.5 + run * 2.2)) * (0.008 + 0.012 * run);
    const bend = now[16] + this.habit.lean * stride * (1 - w) + (laid?.[6] ?? 0), turn = now[17] + (laid?.[7] ?? 0), lean = now[18] + (laid?.[8] ?? 0);
    // Shoulders answer the hips.
    const counter = (-hips.yaw * 2.05) * (1 - w);
    const lookTurn = look.yaw * 0.18;
    this.set('spine', bend * 0.34 - hPitch * 0.25 * (1 - w), counter * 0.3 + turn * 0.3 + lookTurn * 0.3, -sway * 0.55 + lean * 0.4);
    this.set('ribs', bend * 0.33 + breath * 0.5, counter * 0.35 + turn * 0.35 + lookTurn * 0.35, -sway * 0.35 + lean * 0.3);
    this.set('chest', bend * 0.33 - breath, counter * 0.35 + turn * 0.35 + lookTurn * 0.35, -sway * 0.25 + lean * 0.3);

    const trunkPitch = hPitch * (1 - 0.25 * (1 - w)) + bend;
    const trunkYaw = hYaw + counter + turn + lookTurn;
    const speech = this.talk * (Math.sin(time * 3.1) * 0.03 + Math.sin(time * 5.3 + 1) * 0.02);
    // Eyes go to the steps ahead, more on the way down.
    const watchful = gait.stairs * stride * (1 - w) * (gait.grade < 0 ? 0.2 : 0.09);
    const nod = -trunkPitch * 0.9 + now[19] + look.pitch + speech + 0.03 + watchful + (laid?.[9] ?? 0);
    const face = -trunkYaw + now[20] + look.yaw + lookTurn + (laid?.[10] ?? 0);
    const tilt = now[21] - sway * 0.1 + speech * 0.8 - gait.yawRate * 0.02 * stride;
    this.set('neck', nod * 0.42, face * 0.45, tilt * 0.4);
    this.set('head', nod * 0.58, face * 0.55, tilt * 0.6);

    const mouth = this.mouth !== null ? clamp(this.mouth, 0, 1) : this.talk * clamp(0.5 + 0.35 * Math.sin(time * 17) + 0.35 * Math.sin(time * 11.3 + 0.7) + 0.2 * Math.sin(time * 23.1), 0, 1);
    this.set('jaw', -0.035 + mouth * 0.13, 0, 0);
    const shut = Math.sin(clamp(this.blink, 0, 1) * Math.PI);
    for (const s of SIDES) {
      this.set('eye' + s, look.eyePitch, look.eyeYaw, 0);
      this.set('lid' + s, shut * 0.42 + look.eyePitch * 0.4 + 0.02, 0, 0);
    }

    for (const s of SIDES) this.swingArm(s, w);
    body.trunk(hx, hy, hz);
    for (const s of SIDES) {
      const f = gait.feet[s];
      const sign = f.sign;
      const splay = 0.09 * sign + Math.sin(f.yaw - this.group.rotation.y) * 0.6;
      // Knees follow the hips of a rider and the feet of a walker.
      const px = lerp(splay, 0.14 * sign, w), turnX = Math.sin(hYaw * w), turnZ = Math.cos(hYaw * w);
      body.leg(s, f.ankle[0], f.ankle[1], f.ankle[2], f.turn, w > 0.5 ? 0 : f.toes, px * turnZ + turnX, turnZ - px * turnX);
    }
    const hands = this.lastMount?.hands, grip = this.lastMount?.grip ?? 1;
    if (w > 0.002 && hands) for (const s of SIDES) if (hands[s] && grip > 0.002) this.reach(s, hands[s]!, w * grip);
    for (const s of SIDES) if (this.busy[s].w > 0.002) this.reach(s, this.busy[s], this.busy[s].w);
    if (move) for (const s of SIDES) {
      const h = move.hand(s), i = bone('hand' + s) * 3, k = Math.min(1, h.w), sign = s === 'L' ? 1 : -1;
      // Elbows drop below a low hand and open to the side of a raised one.
      if (k > 0.01) body.arm(s, lerp(body.at[i], h.x, k), lerp(body.at[i + 1], h.y, k), lerp(body.at[i + 2], h.z, k), null, 0.55 * sign, h.y > this.body.frame.stance * 1.62 ? -0.25 : -0.7, -0.45);
    }
  }

  private set(name: string, pitch: number, yaw: number, roll: number): void {
    qEuler(this.body.local, bone(name) * 4, pitch, yaw, roll);
  }

  /** Blends the walking swing with the pose's own arm. */
  private swingArm(s: Side, mounted: number): void {
    const { gait, now, body, habit } = this;
    const o = s === 'L' ? 0 : 8;
    const sign = s === 'L' ? 1 : -1;
    const { run, dash, stairs, stride, speed, air } = gait;
    const theta = gait.phase * Math.PI * 2 + (s === 'L' ? Math.PI : 0) + 0.18;
    const forward = Math.cos(theta);
    const pace = clamp(speed / 1.4, 0, 1.6);
    const free = (1 - now[o + 7]) * stride * (1 - mounted);
    // Arms stay quieter on stairs and drive hard in a sprint.
    const amplitude = lerp((0.1 + 0.2 * pace) * habit.swing * (1 + sign * habit.uneven), 0.46 + 0.42 * dash, run) * (1 - 0.3 * stairs);
    const lag = Math.cos(theta - 0.45);
    let flex = now[o] + free * (forward * amplitude + lerp(-0.05, -0.16, run) + Math.max(0, gait.grade) * 0.12);
    let out = now[o + 1] + free * lerp(habit.out, 0.1, run) + this.clear * (1 - now[o + 7]);
    let twist = now[o + 2] + free * lerp(0.04 + 0.05 * forward, 0.1 + (0.12 - 0.06 * dash) * forward, run);
    let elbow = now[o + 3] + free * lerp(0.1 + habit.elbow + (0.13 + 0.05 * pace) * lag * pace, 1.36 + (0.16 + 0.2 * dash) * lag, run);
    const curl = now[o + 6] + free * lerp(0.05, 0.95 - 0.3 * dash, run);
    if (air > 0.01) {
      const k = air * (1 - now[o + 7]) * (1 - mounted);
      flex = lerp(flex, 0.3 * sign + 0.25, k); out = lerp(out, 0.62, k); elbow = lerp(elbow, 0.85, k); twist = lerp(twist, 0.1, k);
    }
    // Shoulders shrug slightly with the reach.
    this.set('clavicle' + s, 0, -sign * clamp(flex, -0.5, 1.4) * 0.12, sign * (smoothstep(1.2, 2.6, Math.abs(flex) + Math.max(0, out)) * 0.6 - DROP));
    const q = bone('upperArm' + s) * 4;
    // Order: swing forward, then away from the side, then twist about the arm.
    qEuler(this.spare, 0, -flex, 0, sign * (out + DROP));
    qEuler(this.hand, 0, 0, -sign * twist, 0);
    qMul(body.local, q, this.spare, 0, this.hand, 0);
    this.set('forearm' + s, -elbow, -sign * now[o + 4], 0);
    // Loose wrists trail the forearm a little.
    this.set('hand' + s, free * (1 - 0.6 * run) * 0.1 * Math.sin(theta - 0.5) * pace, 0, -sign * now[o + 5]);
    this.set('fingers' + s, 0, 0, -sign * curl);
    this.set('fingerTips' + s, 0, 0, -sign * curl * 1.25);
    const thumb = s === 'R' ? this.sign : 0;
    // The thumb lies across the palm to hold the ring finger down.
    this.set('thumb' + s, 0.2 - curl * 0.1 + thumb * 1.35, thumb * 0.68, -sign * (curl * 0.35 + thumb * 0.27));
  }

  private reach(s: Side, h: Wrist, w: number): void {
    const { body } = this;
    const i = bone('hand' + s) * 3;
    const sign = s === 'L' ? 1 : -1;
    qEuler(this.hand, 0, h.pitch, 0, h.roll * sign);
    if (h.turn) { qEuler(this.spare, 0, 0, -h.turn * sign, 0); qMul(this.hand, 0, this.hand, 0, this.spare, 0); }
    body.arm(s, lerp(body.at[i], h.x, w), lerp(body.at[i + 1], h.y, w), lerp(body.at[i + 2], h.z, w), w > 0.6 ? this.hand : null, 0.45 * sign, -0.6, -0.6);
  }

  /** Carries an object on a bone, offset from the joint in the neutral stance. */
  attach(object: THREE.Object3D, name: string, x: number, y: number, z: number): void {
    const { body } = this;
    const i = bone(name);
    if (object.parent !== body.mesh) body.mesh.add(object);
    object.quaternion.fromArray(body.world, i * 4);
    object.position.set(x, y, z).applyQuaternion(object.quaternion);
    object.position.x += body.at[i * 3];
    object.position.y += body.at[i * 3 + 1];
    object.position.z += body.at[i * 3 + 2];
  }

  /** Forgets the past, after a teleport. */
  reset(): void {
    this.gait.reset(this.placement);
    this.first = true;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.body.dispose();
  }
}
