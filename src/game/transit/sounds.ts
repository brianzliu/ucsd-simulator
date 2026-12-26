/**
 * Trains and buses by ear, made from noise and oscillators: wheels rolling, the clack of each bogie over the rail joints,
 * flanges singing in tight curves, motors that rise with the speed, the horn and bell on the way into a station, brakes and doors.
 */
import * as THREE from 'three';
import type { Transit } from './transit';
import type { Vehicle } from './vehicle';

/** Beyond this nothing of a vehicle is heard except its horn. */
const EARSHOT_M = 190;
const HORN_EARSHOT_M = 600;
/** Rail joints, and the bogies that cross them, from the middle of the train. */
const JOINT_M = 12;
const BOGIES = [20.2, 13.27, 6.32, -6.32, -13.27, -20.2];
const AXLES_M = 1.7;
/** Metres before the stop at which the horn and then the bell sound. */
const HORN_AT = 170;
const BELL_AT = 75;

/** Seconds after the doors shut at which the next station is announced. */
const ANNOUNCE_AFTER = 3;
/** English, Spanish, English, by stop name. Made by scripts/build_announcements.py. */
const ANNOUNCEMENTS: Record<string, string> = {
  'VA Medical Center': 'audio/trolley/va.mp3', 'Central Campus': 'audio/trolley/central.mp3', 'Health La Jolla': 'audio/trolley/health.mp3',
};

interface Voice {
  out: GainNode;
  pan: StereoPannerNode;
  /** Shuts the high notes out inside the car and far away. */
  tone: BiquadFilterNode;
  roar: GainNode;
  roarTone: BiquadFilterNode;
  rumble: GainNode;
  motor: GainNode;
  motors: [OscillatorNode, OscillatorNode];
  squeal: GainNode;
  squealTone: BiquadFilterNode;
  sources: AudioScheduledSourceNode[];
}

/** Which of the approach signals a vehicle has given for the stop ahead. */
interface Approach { stop: number; horn: boolean; bell: boolean; d: number }

export class TransitSounds {
  private readonly voices = new Map<Vehicle['line']['kind'], Voice>();
  private readonly approaches = new Map<Vehicle, Approach>();
  private readonly noise: AudioBuffer;
  private readonly recordings = new Map<string, Promise<AudioBuffer | null>>();
  private announcement: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
  /** The train being ridden, and a number that goes up with each announcement so a late download is dropped. */
  private aboard: Vehicle | null = null;
  private said = 0;
  private readonly right = new THREE.Vector3();
  private readonly away = new THREE.Vector3();

  constructor(private readonly ctx: BaseAudioContext, private readonly master: AudioNode) {
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  private voice(kind: Vehicle['line']['kind']): Voice {
    const known = this.voices.get(kind);
    if (known) return known;
    const { ctx } = this, rail = kind === 'trolley';
    const gain = (value: number) => { const node = ctx.createGain(); node.gain.value = value; return node; };
    const filter = (type: BiquadFilterType, frequency: number, q: number) => {
      const node = ctx.createBiquadFilter();
      node.type = type; node.frequency.value = frequency; node.Q.value = q;
      return node;
    };
    const out = gain(0), pan = ctx.createStereoPanner(), tone = filter('lowpass', 12000, 0.5);
    tone.connect(out).connect(pan).connect(this.master);
    const hiss = ctx.createBufferSource();
    hiss.buffer = this.noise;
    hiss.loop = true;
    const roarTone = filter('bandpass', 500, 0.7), roar = gain(0), low = filter('lowpass', 95, 0.9), rumble = gain(0), squealTone = filter('bandpass', 2700, 26), squeal = gain(0);
    hiss.connect(roarTone).connect(roar).connect(tone);
    hiss.connect(low).connect(rumble).connect(tone);
    hiss.connect(squealTone).connect(squeal).connect(tone);
    const motor = gain(0), soft = filter('lowpass', 1500, 0.4);
    const motors = [ctx.createOscillator(), ctx.createOscillator()] as [OscillatorNode, OscillatorNode];
    motors[0].type = rail ? 'sawtooth' : 'triangle';
    motors[1].type = 'triangle';
    for (const osc of motors) { osc.connect(soft); osc.start(); }
    soft.connect(motor).connect(tone);
    hiss.start();
    const voice: Voice = { out, pan, tone, roar, roarTone, rumble, motor, motors, squeal, squealTone, sources: [hiss, ...motors] };
    this.voices.set(kind, voice);
    return voice;
  }

  /** Call once a frame. The ears are the camera. */
  update(transit: Transit, ears: THREE.Camera): void {
    const aboard = transit.ridden?.line.kind === 'trolley' ? transit.ridden : null;
    if (aboard !== this.aboard) {
      this.aboard = aboard;
      this.hush();
      for (const { name } of aboard?.line.stops ?? []) void this.recording(name);
    }
    const nearest = new Map<Vehicle['line']['kind'], { vehicle: Vehicle; far: number }>();
    for (const vehicle of transit.vehicles) {
      let far = vehicle === transit.ridden ? 0 : Infinity;
      for (const { group } of vehicle.sections) if (group.visible) far = Math.min(far, group.position.distanceTo(ears.position));
      const { kind } = vehicle.line, best = nearest.get(kind);
      if (!best || far < best.far) nearest.set(kind, { vehicle, far });
      if (kind === 'trolley') this.signal(vehicle, far, transit.ridden === vehicle);
    }
    for (const [kind, { vehicle, far }] of nearest) {
      if (far > EARSHOT_M) { this.voices.get(kind)?.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3); continue; }
      this.roll(this.voice(kind), vehicle, far, transit.ridden === vehicle, ears);
    }
  }

  private roll(voice: Voice, vehicle: Vehicle, far: number, inside: boolean, ears: THREE.Camera): void {
    const now = this.ctx.currentTime, { speed, line, d } = vehicle, pace = Math.min(1, speed / 17), rail = line.kind === 'trolley';
    const set = (param: AudioParam, value: number, ease = 0.12) => param.setTargetAtTime(value, now, ease);
    set(voice.out.gain, inside ? 0.62 : this.fade(far, EARSHOT_M), 0.15);
    set(voice.pan.pan, inside ? 0 : this.side(vehicle, ears) * Math.min(1, far / 14), 0.1);
    set(voice.tone.frequency, inside ? 1500 : 12000 / (1 + far / 35), 0.2);
    if (rail) {
      set(voice.roar.gain, 0.5 * pace ** 1.3);
      set(voice.roarTone.frequency, 260 + speed * 42);
      set(voice.rumble.gain, 1.5 * pace);
      set(voice.motor.gain, speed > 0.2 ? 0.035 + 0.05 * (1 - pace) : 0.012);
      set(voice.motors[0].frequency, 55 + speed * 31);
      set(voice.motors[1].frequency, 118 + speed * 62);
      // Flanges sing where the line is held below full speed by a curve.
      const curve = Math.max(0, 1 - line.limit(d) / 17) * Math.min(1, speed / 6);
      set(voice.squeal.gain, curve * 1.6, 0.4);
      set(voice.squealTone.frequency, 2500 + 260 * Math.sin(d * 0.21) + 120 * Math.sin(d * 0.67), 0.15);
    } else {
      set(voice.roar.gain, 0.34 * pace ** 1.2);
      set(voice.roarTone.frequency, 210 + speed * 30);
      set(voice.rumble.gain, 0.7 * pace);
      set(voice.motor.gain, speed > 0.2 ? 0.06 : 0.016);
      set(voice.motors[0].frequency, 70 + speed * 44);
      set(voice.motors[1].frequency, 141 + speed * 88);
    }
  }

  /** Clacks, and what the driver does before a station. */
  private signal(vehicle: Vehicle, far: number, inside: boolean): void {
    const { d, speed, next, halted, remaining } = vehicle;
    let state = this.approaches.get(vehicle);
    if (!state) this.approaches.set(vehicle, state = { stop: next, horn: remaining < HORN_AT, bell: remaining < BELL_AT, d });
    if (state.stop !== next) {
      Object.assign(state, { stop: next, horn: false, bell: false });
      if (inside) void this.announce(vehicle.stop.name);
    }
    const moved = d - state.d;
    if (halted === null && moved > 0 && moved < 8 && far < 95) {
      for (const [i, bogie] of BOGIES.entries()) {
        const past = (((d + bogie) % JOINT_M) + JOINT_M) % JOINT_M;
        if (past >= moved) continue;
        const level = Math.min(1, speed / 9) * (inside ? (i % 3 === 1 ? 0.5 : 0.22) : this.fade(far, 95));
        this.clack(level, 0, inside);
        this.clack(level * 0.85, AXLES_M / Math.max(speed, 2), inside);
      }
    }
    state.d = d;
    if (halted !== null || remaining < 0 || far > HORN_EARSHOT_M) return;
    const loud = inside ? 0.4 : this.fade(far, HORN_EARSHOT_M) ** 0.6;
    if (!state.horn && remaining < HORN_AT) {
      state.horn = true;
      // Two short blasts and a longer one.
      for (const [at, length] of [[0, 0.28], [0.46, 0.28], [0.95, 0.75]]) this.blast(loud, at, length, inside, far);
    }
    if (!state.bell && remaining < BELL_AT) {
      state.bell = true;
      for (let i = 0; i < 5; i++) this.ding(loud * 0.6, i * 0.42, 1180);
    }
  }

  private recording(stop: string): Promise<AudioBuffer | null> {
    let known = this.recordings.get(stop);
    if (!known) {
      const file = ANNOUNCEMENTS[stop];
      known = file ? fetch(`${import.meta.env.BASE_URL}${file}`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((data) => this.ctx.decodeAudioData(data)).catch(() => null) : Promise.resolve(null);
      this.recordings.set(stop, known);
    }
    return known;
  }

  /** Names the next station over the speakers in the ceiling. */
  private async announce(stop: string): Promise<void> {
    this.hush();
    const { ctx } = this, turn = this.said, start = ctx.currentTime + ANNOUNCE_AFTER, buffer = await this.recording(stop);
    if (!buffer || turn !== this.said) return;
    const source = ctx.createBufferSource(), low = ctx.createBiquadFilter(), high = ctx.createBiquadFilter(), gain = ctx.createGain();
    source.buffer = buffer;
    low.type = 'highpass'; low.frequency.value = 260;
    high.type = 'lowpass'; high.frequency.value = 5200;
    gain.gain.value = 1.5;
    source.connect(low).connect(high).connect(gain).connect(this.master);
    source.start(Math.max(start, ctx.currentTime));
    this.announcement = { source, gain };
  }

  private hush(): void {
    this.said++;
    if (!this.announcement) return;
    const { source, gain } = this.announcement, now = this.ctx.currentTime;
    gain.gain.setTargetAtTime(0, now, 0.08);
    source.stop(now + 0.5);
    this.announcement = null;
  }

  /** Air brakes and the chime over the doors as they open or are about to close. */
  doors(vehicle: Vehicle, opening: boolean, far: number, inside: boolean): void {
    const level = inside ? 0.8 : this.fade(far, 60);
    if (level < 0.02) return;
    if (opening) this.burst(level * 0.28, 0, 0.6, 'highpass', 2600);
    const [first, second] = vehicle.line.kind === 'trolley' ? [988, 784] : [1319, 1047];
    this.ding(level * 0.5, opening ? 0.45 : 0, opening ? second : first);
    this.ding(level * 0.5, opening ? 0.7 : 0.25, opening ? first : second);
  }

  /** The ding of the stop sign. */
  request(far: number, inside: boolean): void {
    const level = inside ? 0.9 : this.fade(far, 18);
    if (level > 0.02) this.ding(level, 0, 1568);
  }

  /** Loudness by distance: full beside the track and nothing at `reach`. */
  private fade(far: number, reach: number): number {
    return Math.max(0, 1 - far / reach) ** 2 / (1 + Math.max(0, far - 6) / 28);
  }

  private side({ state: { position } }: Vehicle, ears: THREE.Camera): number {
    this.right.set(1, 0, 0).applyQuaternion(ears.quaternion);
    return this.away.set(position.x, position.y, position.z).sub(ears.position).normalize().dot(this.right) * 0.8;
  }

  private burst(level: number, delay: number, length: number, type: BiquadFilterType, frequency: number, q = 0.7): void {
    const { ctx } = this, start = ctx.currentTime + delay, source = ctx.createBufferSource(), tone = ctx.createBiquadFilter(), gain = ctx.createGain();
    source.buffer = this.noise;
    tone.type = type; tone.frequency.value = frequency; tone.Q.value = q;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, level), start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    source.connect(tone).connect(gain).connect(this.master);
    source.start(start, Math.random() * 1.2);
    source.stop(start + length + 0.02);
  }

  /** One axle over a joint: a knock of steel with a thump of the sleeper under it. */
  private clack(level: number, delay: number, inside: boolean): void {
    if (level < 0.015) return;
    if (!inside) this.burst(level * 0.9, delay, 0.05, 'bandpass', 1500, 1.1);
    this.burst(level * 1.3, delay, 0.09, 'bandpass', 420, 1.6);
    this.note(level * 0.5, delay, 0.12, 78, 'sine', 46);
  }

  private ding(level: number, delay: number, frequency: number): void {
    this.note(level * 0.45, delay, 0.75, frequency, 'sine');
    this.note(level * 0.16, delay, 0.4, frequency * 2.76, 'sine');
  }

  private note(level: number, delay: number, length: number, frequency: number, type: OscillatorType, end = frequency): void {
    const { ctx } = this, start = ctx.currentTime + delay, osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    if (end !== frequency) osc.frequency.exponentialRampToValueAtTime(end, start + length);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, level), start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain).connect(this.master);
    osc.start(start);
    osc.stop(start + length + 0.02);
  }

  /** The horn: three reeds, a little out of tune with each other. */
  private blast(level: number, delay: number, length: number, inside: boolean, far: number): void {
    if (level < 0.01) return;
    const { ctx } = this, start = ctx.currentTime + delay, tone = ctx.createBiquadFilter(), gain = ctx.createGain();
    tone.type = 'lowpass';
    tone.frequency.value = inside ? 900 : 3400 / (1 + far / 160);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level * 0.34, start + 0.04);
    gain.gain.setValueAtTime(level * 0.34, start + length);
    gain.gain.linearRampToValueAtTime(0, start + length + 0.12);
    for (const frequency of [311.1, 392.9, 466.2]) for (const detune of [-5, 6]) {
      const reed = ctx.createOscillator();
      reed.type = 'sawtooth';
      reed.frequency.setValueAtTime(frequency * 0.97, start);
      reed.frequency.linearRampToValueAtTime(frequency, start + 0.07);
      reed.detune.value = detune;
      reed.connect(tone);
      reed.start(start);
      reed.stop(start + length + 0.15);
    }
    tone.connect(gain).connect(this.master);
  }

  dispose(): void {
    this.hush();
    for (const { sources, out } of this.voices.values()) { for (const source of sources) source.stop(); out.disconnect(); }
    this.voices.clear();
  }
}
