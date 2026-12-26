/**
 * The people in the water. Each waits outside the break, picks a real wave from `surf.ts`, paddles into it, rides the
 * open face ahead of the white water, then kicks out or falls and paddles back.
 */
import * as THREE from 'three';
import { noiseTexture } from '../../engine/noiseTexture';
import { Bystander } from '../../game/bystanders';
import { peopleReady } from '../../game/people/assets';
import { Person } from '../../game/people/person';
import { SurfRider } from '../../game/people/surfing';
import { seededRandom, type Look } from '../../game/people/wardrobe';
import { PIER_LINE } from '../districts/sio/pierLine';
import { OCEAN_Y } from '../shoreline';
import { breakAge, crestAt, faceAt, nearestWave, shoreX, surfaceAt, travel, breaksAt, delay, waveNumber, waveShape, type Wave } from './surf';
import { buildSurfboard, type BoardShape } from './surfboard';

/** Surfers move only when the eye is this near. */
const ACTIVE = 950;
/** Just ahead of the lip, in seconds before the wave breaks. */
const POCKET = -0.5;
const TRAIL = 16;

interface Entry { spot: 'blacks' | 'pier'; look: Look; board: BoardShape; goofy: boolean; s: number; z: number }

const SUIT = { top: 0x14161a, bottom: 0x121418, shoes: 0x0e0f12, bag: null, headphones: null, glasses: false, cap: null };
const SHORT = { width: 0.49, thickness: 0.062, round: false }, LONG = { width: 0.57, thickness: 0.078, round: true };
const PEOPLE: Entry[] = [
  { spot: 'blacks', look: { ...SUIT, template: 'white_m2' }, board: { ...SHORT, length: 1.88, deck: 0xf2f1ea, band: 0xc4452f }, goofy: false, s: 104, z: -455 },
  { spot: 'blacks', look: { ...SUIT, template: 'south_f2', top: 0x1b2733 }, board: { ...SHORT, length: 1.80, deck: 0xf4efe0, band: 0x2f7f93 }, goofy: true, s: 98, z: -500 },
  { spot: 'blacks', look: { ...SUIT, template: 'black_m1', top: 0x20242b }, board: { ...SHORT, length: 1.95, deck: 0xe8e6de, band: 0x23262b }, goofy: false, s: 112, z: -405 },
  { spot: 'blacks', look: { ...SUIT, template: 'hisp_m3' }, board: { ...SHORT, length: 1.85, deck: 0xf3d58a, band: 0xe8e6de }, goofy: true, s: 92, z: -560 },
  { spot: 'blacks', look: { ...SUIT, template: 'black_f2' }, board: { ...LONG, length: 2.70, deck: 0xa9cfc4, band: 0xf3efe2 }, goofy: false, s: 116, z: -350 },
  { spot: 'blacks', look: { ...SUIT, template: 'white_m2', hair: 0xb08a55 }, board: { ...SHORT, length: 1.90, deck: 0xf2f1ea, band: 0x2c4a7a }, goofy: false, s: 100, z: -615 },
  { spot: 'pier', look: { ...SUIT, template: 'south_f2' }, board: { ...LONG, length: 2.75, deck: 0xf1ead8, band: 0xd0703c }, goofy: false, s: 92, z: 1545 },
  { spot: 'pier', look: { ...SUIT, template: 'hisp_m3' }, board: { ...SHORT, length: 1.90, deck: 0xf2f1ea, band: 0x4a7d52 }, goofy: true, s: 98, z: 1500 },
  { spot: 'pier', look: { ...SUIT, template: 'white_m2', hair: 0x2a1d14 }, board: { ...LONG, length: 2.65, deck: 0xd9e2e4, band: 0x9b2f35 }, goofy: false, s: 96, z: 1745 },
];
const SPOTS = { blacks: -480, pier: 1620 };

/** Metres along the shore from the pier's piles. */
const pierGap = (s: number, z: number): number => {
  const x = shoreX(z) - s;
  return Math.abs((x - PIER_LINE.x) * PIER_LINE.dz - (z - PIER_LINE.z) * PIER_LINE.dx);
};

interface Plan { wave: Wave; z: number; dir: 1 | -1; at: number; seconds: number }

/** Speed along the wave that keeps a rider just ahead of the lip. */
const chase = (age: number, speed: number, dt: number): number => {
  const want = Math.min(Math.max(5 + 7 * (age - POCKET), 0.8), 10.5);
  return speed + Math.min(Math.max(want - speed, -7 * dt), 6 * dt);
};

/** Follows a wave from a take-off point to see how long the open face lasts. */
function rideLength(wave: Wave, z: number, dir: number, at: number): number {
  let speed = 0.5, seconds = 0;
  for (; seconds < 16; seconds += 0.25) {
    const t = at + seconds, age = breakAge(wave, z, t), s = crestAt(wave, z, t);
    if (seconds > 1.2 && (age > 0.9 || age < -4.5) || s < 26 || pierGap(s, z) < 11) break;
    if (waveShape(wave, z, s, age)[0] < 0.8) break;
    speed = chase(age, speed, 0.25);
    z += dir * speed * 0.25;
  }
  return seconds;
}

type Mood = 'wait' | 'line-up' | 'ride' | 'over' | 'fall' | 'return';

class Surfer {
  readonly group = new THREE.Group();
  readonly person: Person;
  readonly rider: SurfRider;
  readonly board: THREE.Mesh;
  /** Recent places of the tail, newest first: x, z and how white the water was. */
  readonly trail = new Float32Array(TRAIL * 3);
  s: number;
  z: number;
  plan: Plan | null = null;
  private mood: Mood = 'wait';
  private since = 0;
  private yaw = -Math.PI / 2;
  private phase = 0;
  private along = 0;
  private lead = 0;
  private roll = 0;
  private height = 0;
  private pitch = 0;
  private turn = 0;
  private trailIn = 0;
  private side = 1;
  /** Stays on a closing wave too long. */
  private greedy = false;
  private rest: number;
  private readonly random: () => number;

  constructor(readonly entry: Entry, index: number, material: THREE.Material) {
    this.random = seededRandom(`surfer_${index}`);
    this.person = new Person(`surfer_${index}`, entry.look);
    if (entry.look.template === 'white_m2' || entry.look.template === 'hisp_m3') this.person.body.tint('bottom', 0.10, 0.10, 0.11);
    this.rider = new SurfRider(this.person, entry.goofy);
    this.board = new THREE.Mesh(buildSurfboard(entry.board), material);
    this.board.name = 'surfboard';
    this.board.castShadow = true;
    this.group.name = `surfer_${index}`;
    this.group.rotation.order = 'YXZ';
    this.group.add(this.board, this.person.group);
    this.s = entry.s;
    this.z = entry.z;
    this.rest = this.random() * 14;
  }

  /** Back to the line-up, after nobody has watched for a while. */
  reset(): void {
    this.s = this.entry.s + (this.random() - 0.5) * 8;
    this.z = this.entry.z + (this.random() - 0.5) * 14;
    this.become('wait');
    this.plan = null;
    this.yaw = -Math.PI / 2;
    this.person.group.visible = true;
    this.rider.reset();
    this.trail.fill(0);
  }

  private become(mood: Mood): void {
    this.mood = mood;
    this.group.userData.mood = mood;
    this.since = 0;
  }

  /** Looks for a wave worth catching among the next few. */
  private choose(time: number, others: readonly Surfer[]): void {
    const first = nearestWave(this.z, this.s, time).n;
    let best: Plan | null = null, score = 4.2;
    for (let n = first + 1; n <= first + 4; n++) {
      const wave = waveNumber(n);
      if (wave.height < 1.05) continue;
      for (let z = this.z - 27; z <= this.z + 27; z += 4.5) {
        if (others.some((o) => o !== this && o.plan?.wave.n === n && Math.abs(o.plan.z - z) < 55)) continue;
        const from = breaksAt(wave, z), at = wave.arrives + delay(z) - travel(from) - 1.0;
        const s = crestAt(wave, z, at), wait = at - time;
        if (wait < 8 + Math.hypot(s + 7 - this.s, z - this.z) / 1.3 || wait > 45 || pierGap(s, z) < 22) continue;
        for (const dir of [1, -1] as const) {
          const seconds = rideLength(wave, z, dir, at);
          const worth = seconds + wave.height * 1.5 - Math.abs(z - this.z) * 0.03 - wait * 0.03;
          if (seconds > 3.4 && worth > score) { score = worth; best = { wave, z, dir, at, seconds }; }
        }
      }
    }
    this.plan = best;
    this.greedy = this.random() < 0.35;
    if (best) this.become('line-up');
  }

  /** Paddles toward a point in surf coordinates. Returns the distance left. */
  private paddleTo(s: number, z: number, speed: number, dt: number): number {
    const dx = -(s - this.s) + (shoreX(z) - shoreX(this.z)), dz = z - this.z, left = Math.hypot(dx, dz);
    if (left < 0.4) return left;
    this.face(Math.atan2(dx, dz), 1.1, dt);
    const pull = speed * (0.85 + 0.3 * Math.abs(Math.sin(this.phase))) * Math.max(0.15, Math.cos(this.yaw - Math.atan2(dx, dz)));
    this.move(Math.sin(this.yaw) * pull * dt, Math.cos(this.yaw) * pull * dt);
    this.phase += dt * 3.6;
    this.rider.paddle(dt, this.phase, 1);
    return left;
  }

  private move(dx: number, dz: number): void {
    const x = shoreX(this.z) - this.s + dx;
    this.z += dz;
    this.s = shoreX(this.z) - x;
  }

  private face(yaw: number, rate: number, dt: number): void {
    const turn = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw));
    const step = Math.min(Math.max(turn, -rate * dt), rate * dt);
    this.yaw += step;
    this.turn += (step / Math.max(dt, 1e-3) - this.turn) * Math.min(1, dt * 5);
  }

  update(dt: number, time: number, others: readonly Surfer[], near: number): void {
    this.since += dt;
    const { person, rider, entry } = this;
    let dive = 0, white = 0, rideAt: number | null = null, sit = 0, wild = 0;
    const seaward = -Math.PI / 2 + 0.25 * Math.sin(time * 0.05 + entry.z);

    if (this.mood === 'wait') {
      const away = Math.hypot(this.s - entry.s, this.z - entry.z);
      if (away > 9) this.paddleTo(entry.s, entry.z, 1.0, dt);
      else {
        this.face(seaward, 0.35, dt);
        rider.sit(dt, time);
        sit = 1;
        // Each swell pushes a waiting surfer a little toward the beach and lets them slide back.
        if (this.since > this.rest) {
          this.since = 0;
          this.rest = 2.5 + this.random() * 2;
          this.choose(time, others);
        }
      }
    } else if (this.mood === 'line-up') {
      const { wave, z, at } = this.plan!, left = at - time, spot = crestAt(wave, z, at) + 7;
      if (left > 6.5) {
        const far = Math.hypot(this.s - spot, this.z - z);
        if (far > 1.2) this.paddleTo(spot, z, Math.min(1.7, Math.max(1.1, far / Math.max(left - 7, 1))), dt);
        else { this.face(left < 12 ? Math.PI / 2 : seaward, 0.7, dt); rider.sit(dt, time); sit = 1; }
      } else {
        // Turn for shore and dig hard as the wave lifts the tail.
        this.face(Math.PI / 2 + this.plan!.dir * -0.15, 1.6, dt);
        this.phase += dt * (left < 3 ? 6.8 : 4.2);
        rider.paddle(dt, this.phase, 1);
        this.move(Math.sin(this.yaw) * dt * (left < 3 ? 2.1 : 0.7), 0);
        this.z += (z - this.z) * Math.min(1, dt * 0.8);
        const crest = crestAt(wave, this.z, time), front = waveShape(wave, this.z, crest, breakAge(wave, this.z, time))[1];
        // Once the face arrives under the board it carries it along.
        this.lead = Math.min(0, this.s - crest);
        if (this.lead > -0.75 * front) {
          this.lead = -0.75 * front;
          this.s = crest + this.lead;
          if (left < 0.35) { this.become('ride'); this.along = 0.6; this.side = this.plan!.dir; }
        } else if (left < -1.5) { this.plan = null; this.become('return'); }
      }
    } else if (this.mood === 'ride') {
      const { wave, dir } = this.plan!, before = shoreX(this.z) - this.s;
      const age = breakAge(wave, this.z, time);
      this.along = chase(age, this.along, dt);
      this.z += dir * this.along * dt;
      const crest = crestAt(wave, this.z, time), [height, front] = waveShape(wave, this.z, crest, age);
      // Down the face, round the bottom, then up and down it in long turns.
      const up = this.since < 2 ? -0.75 - 0.55 * Math.sin(Math.min(this.since / 2, 1) * Math.PI / 2) : -0.92 - 0.38 * Math.cos((this.since - 2) * 1.75);
      this.lead += (up * front - this.lead) * Math.min(1, dt * 4);
      this.s = crest + this.lead;
      const dx = shoreX(this.z) - this.s - before;
      this.face(Math.atan2(dx, dir * this.along * dt) - dir * 0.12, 3.2, dt);
      rideAt = this.lead;
      const rise = Math.min(1, this.since / 0.75), crouch = 0.35 + 0.35 * Math.min(1, Math.abs(this.turn)) + (this.since < 1.6 ? 0.25 : 0);
      rider.ride(dt, { time, roll: this.roll, crouch, rise });
      white = this.since > 0.3 ? 1 : 0.3;
      if (this.since > 1.3 && age > 1.0) this.become('fall');
      else if (this.since > 1.5 && (age < -4.5 || height < 0.75 || crest < 26 || pierGap(this.s, this.z) < 11) || this.since > 15 || !this.greedy && this.since > Math.max(2.4, this.plan!.seconds - 1.6)) this.become('over');
    } else if (this.mood === 'over') {
      // Climb over the shoulder and let the wave go.
      const { wave, dir } = this.plan!, crest = crestAt(wave, this.z, time), back = waveShape(wave, this.z, crest, 0)[2];
      this.along = Math.max(1, this.along - 3 * dt);
      this.z += dir * this.along * dt;
      this.lead += dt * (3 + 3 * this.since);
      this.s = crest + this.lead;
      this.face(dir > 0 ? -0.6 : Math.PI + 0.6, 2.6, dt);
      rideAt = this.lead;
      white = 0.6;
      rider.ride(dt, { time, roll: this.roll, crouch: 0.5, rise: 1 });
      if (this.lead > back * 0.55) { this.plan = null; this.become('return'); }
    } else if (this.mood === 'fall') {
      const t = this.since;
      wild = Math.max(0, 1 - t / 3.6);
      if (t < 0.8) rider.tumble(dt, { time, roll: this.roll, crouch: 0.4, rise: 1 }, t / 0.8, this.side);
      person.group.visible = t < 0.8 || t > 3.4;
      // The white water drags the board toward the beach on its leash.
      this.move(dt * 3.4 * Math.max(0, 1 - t / 2.8), this.side * dt * 0.8 * wild);
      this.yaw += dt * 2.2 * wild * this.side;
      if (t > 3.4) rider.paddle(dt, this.phase, 0);
      if (t > 4.6) { this.plan = null; this.become('return'); }
    } else {
      const next = nearestWave(this.z, this.s, time), off = this.s - crestAt(next, this.z, time);
      // Push under broken waves on the way out.
      if (breakAge(next, this.z, time) > 0.2) dive = Math.exp(-((off / 2.6) ** 2));
      if (this.paddleTo(entry.s, entry.z, 1.75, dt) < 6) this.become('wait');
      rider.paddle(dt, this.phase, 1 - dive);
    }

    // ---- Sit the board on the water ----
    const half = entry.board.length * 0.42, sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const x = shoreX(this.z) - this.s, wave = this.plan?.wave;
    const level = (dx: number, dz: number): number => {
      if (rideAt === null || !wave) return surfaceAt(x + dx, this.z + dz, time).y;
      const z = this.z + dz, s = shoreX(z) - x - dx;
      return faceAt(wave, z, time, s - crestAt(wave, z, time));
    };
    const nose = level(sin * half, cos * half), tail = level(-sin * half, -cos * half), middle = level(0, 0);
    const left = level(cos * 0.28, -sin * 0.28), right = level(-cos * 0.28, sin * 0.28);
    const ease = Math.min(1, dt * (rideAt === null ? 8 : 14));
    const riding = rideAt !== null;
    const wantPitch = Math.atan2(nose - tail, half * 2) * (riding ? 1 : 0.8) + (sit ? 0.16 : 0.03) - dive * 0.5 + wild * 0.7 * Math.sin(this.since * 3);
    const bank = Math.atan2(left - right, 0.56);
    const wantRoll = riding ? Math.min(Math.max(bank * 0.86 - this.turn * 0.12, -1.05), 1.05) : bank * 0.7 + wild * Math.sin(this.since * 4.3);
    this.pitch += (wantPitch - this.pitch) * ease;
    this.roll += (wantRoll - this.roll) * ease;
    const y = (riding ? middle + Math.abs(Math.sin(this.roll)) * 0.06 : Math.max(middle, (nose + tail) / 2)) + (sit ? 0.02 : riding ? 0.13 : 0.065) - dive * 1.0;
    this.height = riding || this.since > 0.6 ? y : this.height + (y - this.height) * Math.min(1, dt * 12);
    this.group.position.set(x, this.height + OCEAN_Y, this.z);
    this.group.rotation.set(-this.pitch, this.yaw, this.roll);
    person.update(dt, 0, 0, 0, 0, () => 0);
    person.body.setLevel(near < 14 ? 0 : near < 40 ? 1 : near < 110 ? 2 : 3);

    this.trailIn -= dt;
    if (this.trailIn < 0) {
      this.trailIn = 0.1;
      this.trail.copyWithin(3, 0, (TRAIL - 1) * 3);
    }
    this.trail[0] = x - sin * half;
    this.trail[1] = this.z - cos * half;
    this.trail[2] = white;
  }
}

/** Two friends carrying boards along the sand. */
class Carrier {
  readonly group = new THREE.Group();
  readonly who: Bystander;
  private readonly person: Person;
  private readonly board: THREE.Mesh;
  private z: number;
  private dir = -1;
  private yaw = Math.PI;

  constructor(index: number, private readonly ground: (x: number, z: number) => number, material: THREE.Material) {
    this.person = new Person(`carrier_${index}`, { ...SUIT, template: index ? 'black_f2' : 'hisp_m3' });
    if (!index) this.person.body.tint('bottom', 0.10, 0.10, 0.11);
    this.person.pose = 'carry';
    this.who = new Bystander(`beach_surfer_${index}`, 'surfer', this.person, 'carry');
    this.board = new THREE.Mesh(buildSurfboard({ ...SHORT, length: index ? 1.8 : 1.92, deck: 0xf2f1ea, band: index ? 0x7a4c8c : 0x2f7f93 }), material);
    this.board.castShadow = true;
    this.group.name = `beach_surfer_${index}`;
    this.board.name = `beach_board_${index}`;
    this.group.add(this.person.group, this.board);
    this.z = -330 - index * 1.7;
    this.board.rotation.order = 'YXZ';
    this.s = -17 - index * 1.1;
  }
  private readonly s: number;
  get position(): THREE.Vector3 { return this.person.group.position; }

  /** `pace` is 0 while either friend is talking. */
  update(dt: number, near: number, pace: number): void {
    if (this.z < -640) this.dir = 1;
    if (this.z > -300) this.dir = -1;
    const x = shoreX(this.z) - this.s, slope = shoreX(this.z + this.dir) - shoreX(this.z);
    const want = Math.atan2(slope, this.dir), turn = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
    this.yaw += Math.min(Math.max(turn, -dt), dt);
    this.z += this.dir * 1.25 * pace * dt * Math.max(0, Math.cos(turn));
    const y = this.ground(x, this.z), yaw = this.who.face(dt, x, y, this.z, this.yaw);
    this.person.update(dt, x, y, this.z, yaw, (px, pz) => this.ground(px, pz));
    this.person.body.setLevel(near < 14 ? 0 : near < 40 ? 1 : near < 110 ? 2 : 3);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    // Under the right arm, on its rail, nose slightly up.
    this.board.position.set(x - c * 0.27 + s * 0.10, y + 0.98, this.z + s * 0.27 + c * 0.10);
    this.board.rotation.set(-0.10, yaw, Math.PI / 2 - 0.12);
  }
}

export interface Surfers {
  /** `eye` is the camera, `dark` hides everyone. */
  update(time: number, eye: THREE.Vector3, dark: boolean): void;
}

/** Returns null until the people have loaded. */
export function createSurfers(parent: THREE.Group, ground: (x: number, z: number) => number): Surfers | null {
  if (!peopleReady()) return null;
  const material = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  const surfers = PEOPLE.map((entry, i) => new Surfer(entry, i, material));
  const carriers = [0, 1].map((i) => new Carrier(i, ground, material));
  const all = new THREE.Group();
  all.name = 'surfers';
  all.add(...surfers.map((s) => s.group), ...carriers.map((c) => c.group));
  const wake = new Wake(surfers), leash = new Leash(surfers);
  all.add(wake.mesh, leash.mesh);
  parent.add(all);
  const last = { blacks: -1e9, pier: -1e9 };
  let frame = 0;
  return {
    update(time, eye, dark) {
      frame++;
      let any = false;
      for (const spot of ['blacks', 'pier'] as const) {
        const z = SPOTS[spot], far = Math.hypot(eye.x - shoreX(z), eye.z - z), here = !dark && far < ACTIVE;
        any ||= here;
        const group = surfers.filter((s) => s.entry.spot === spot);
        for (const s of group) s.group.visible = here;
        if (spot === 'blacks') for (const c of carriers) c.group.visible = c.who.present = here && far < 600;
        // Far away a few steps a second are enough.
        if (!here || (far > 420 && frame % 3)) continue;
        const gap = time - last[spot];
        last[spot] = time;
        if (gap <= 0) continue;
        if (gap > 2) for (const s of group) s.reset();
        const dt = Math.min(gap, 0.1);
        for (const s of group) s.update(dt, time, surfers, eye.distanceTo(s.group.position));
        if (spot === 'blacks' && far < 600) {
          const pace = Math.min(...carriers.map((c) => c.who.pace));
          for (const c of carriers) c.update(dt, eye.distanceTo(c.position), pace);
        }
      }
      all.visible = any;
      if (any) { wake.update(time); leash.update(); }
    },
  };
}

/** White water torn up by the tail and rails, lying on the moving surface. */
class Wake {
  readonly mesh: THREE.Mesh;
  private readonly position: THREE.BufferAttribute;
  private readonly colour: THREE.BufferAttribute;
  private readonly uv: THREE.BufferAttribute;

  constructor(private readonly surfers: readonly Surfer[]) {
    const count = surfers.length * TRAIL * 3, index: number[] = [];
    this.position = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    this.colour = new THREE.BufferAttribute(new Float32Array(count * 4).fill(1), 4);
    surfers.forEach((_, k) => {
      for (let i = 0; i < TRAIL - 1; i++) for (let j = 0; j < 2; j++) {
        const a = (k * TRAIL + i) * 3 + j;
        index.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
      }
    });
    this.uv = new THREE.BufferAttribute(new Float32Array(count * 2), 2);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', this.position);
    geometry.setAttribute('uv', this.uv);
    geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    geometry.setAttribute('color', this.colour);
    geometry.setIndex(index);
    this.mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: 0xe6ecec, vertexColors: true, alphaMap: noiseTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
    this.mesh.name = 'surfboard_wakes';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -4;
    this.mesh.raycast = () => {};
  }

  update(time: number): void {
    this.surfers.forEach(({ trail, plan }, k) => {
      let white = 0;
      for (let i = 0; i < TRAIL; i++) white = Math.max(white, trail[i * 3 + 2]);
      for (let i = 0; i < TRAIL; i++) {
        const x = trail[i * 3], z = trail[i * 3 + 1], next = Math.max(0, i - 1), prev = Math.min(TRAIL - 1, i + 1);
        let ax = trail[next * 3 + 1] - trail[prev * 3 + 1], az = -(trail[next * 3] - trail[prev * 3]);
        const size = Math.hypot(ax, az) || 1, wide = (0.10 + i * 0.055) * (0.8 + 0.35 * Math.sin(i * 2.3 + time * 3));
        ax *= wide / size; az *= wide / size;
        for (let j = 0; j < 3; j++) {
          const at = (k * TRAIL + i) * 3 + j, px = x + ax * (j - 1), pz = z + az * (j - 1);
          let y = 0, show = 1;
          if (white > 0) {
            const wave = plan?.wave ?? nearestWave(pz, shoreX(pz) - px, time);
            const s = shoreX(pz) - px;
            const crest = crestAt(wave, pz, time), front = waveShape(wave, pz, crest, breakAge(wave, pz, time))[1];
            y = faceAt(wave, pz, time, s - crest);
            // The face carries old marks up and stretches them away.
            show = Math.min(1, Math.max(0, (-(s - crest) / front - 0.45) * 2.2));
          }
          this.position.setXYZ(at, px, y + OCEAN_Y + 0.05, pz);
          this.uv.setXY(at, (px + pz * 0.3) * 0.31, pz * 0.31);
          const patch = 0.65 + 0.35 * Math.sin(i * 1.7 + j * 2 + k);
          this.colour.setW(at, j === 1 ? trail[i * 3 + 2] * (1 - i / (TRAIL - 1)) ** 0.7 * patch * 1.5 * show : 0);
        }
      }
    });
    this.position.needsUpdate = true;
    this.colour.needsUpdate = true;
    this.uv.needsUpdate = true;
  }
}

/** Cords from each tail to the back ankle. */
class Leash {
  readonly mesh: THREE.LineSegments;
  private readonly position: THREE.BufferAttribute;
  private static readonly STEPS = 7;

  constructor(private readonly surfers: readonly Surfer[]) {
    this.position = new THREE.BufferAttribute(new Float32Array(surfers.length * Leash.STEPS * 6), 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', this.position);
    this.mesh = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: 0x15171a }));
    this.mesh.name = 'surfboard_leashes';
    this.mesh.frustumCulled = false;
    this.mesh.raycast = () => {};
  }

  update(): void {
    this.surfers.forEach(({ group, person, entry }, k) => {
      group.updateMatrix();
      const bones = person.body.at, i = (entry.goofy ? 20 : 31) * 3, scale = person.body.mesh.scale.x;
      ankle.set(bones[i] * scale, bones[i + 1] * scale + 0.06, bones[i + 2] * scale);
      tail.set(0, 0.01, -entry.board.length * 0.46);
      for (let step = 0; step < Leash.STEPS; step++) for (let end = 0; end < 2; end++) {
        const t = (step + end) / Leash.STEPS;
        point.lerpVectors(tail, ankle, t);
        point.x += Math.sin(t * Math.PI) * 0.22 * (entry.goofy ? 1 : -1);
        point.y += Math.sin(t * Math.PI) * (person.group.visible ? 0.05 : -0.3);
        point.applyMatrix4(group.matrix);
        this.position.setXYZ((k * Leash.STEPS + step) * 2 + end, point.x, point.y, point.z);
      }
    });
    this.position.needsUpdate = true;
  }
}
const ankle = new THREE.Vector3(), tail = new THREE.Vector3(), point = new THREE.Vector3();
