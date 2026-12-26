import type * as THREE from 'three';
import { surfSound } from '../world/ocean/surf';
import { OCEAN_Y } from '../world/shoreline';
import type { AudioDesk } from './arenaSound';
import type { LocomotionMode, StudentState } from '../types/game';
import { TransitSounds } from './transit/sounds';
import type { Transit } from './transit/transit';
import type { Vehicle } from './transit/vehicle';

export type StorySound = 'tape' | 'tree' | 'wind' | 'water';

const STORY_SOUNDS: Record<StorySound, { cutoff: number; level: number; sway: number; tones: readonly number[] }> = {
  tape: { cutoff: 4200, level: 0.24, sway: 0.7, tones: [220, 277.18, 329.63] },
  tree: { cutoff: 900, level: 0.3, sway: 0.28, tones: [174.61, 261.63] },
  wind: { cutoff: 480, level: 0.6, sway: 0.13, tones: [] },
  water: { cutoff: 700, level: 0.55, sway: 0.16, tones: [] },
};

/**
 * Procedural WebAudio synthesizer for UCSD campus sound effects & ambience.
 * Zero external audio files; lazy-unlocked on first user gesture, [M] mute toggle.
 */
export class CampusAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rollFilter: BiquadFilterNode | null = null;
  private rollGain: GainNode | null = null;
  private scooterOsc: OscillatorNode | null = null;
  private scooterGain: GainNode | null = null;
  private jetpackFilter: BiquadFilterNode | null = null;
  private jetpackGain: GainNode | null = null;
  private jetpackOsc: OscillatorNode | null = null;
  private jetpackOscGain: GainNode | null = null;

  /** Low roar and bright wash of the sea, built the first time the player comes near it. */
  private surf: { roar: GainNode; wash: GainNode; tone: BiquadFilterNode } | null = null;

  private noise: AudioBuffer | null = null;
  private transit: TransitSounds | null = null;
  private storySound: { kind: StorySound; gain: GainNode; sources: AudioScheduledSourceNode[] } | null = null;

  private muted = false;
  private stepTimer = 0;
  private onMuteChange?: (muted: boolean) => void;

  private readonly onUnlockBound: () => void;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;

  constructor(onMuteChange?: (muted: boolean) => void) {
    this.onMuteChange = onMuteChange;

    this.onUnlockBound = () => this.ensureContext();
    this.onKeyDownBound = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      this.ensureContext();
      if (!e.repeat && e.code === 'KeyM') {
        this.toggleMute();
      }
    };

    window.addEventListener('pointerdown', this.onUnlockBound, { passive: true });
    // On a touch screen only lifting the finger counts as permission to play sound.
    window.addEventListener('pointerup', this.onUnlockBound, { passive: true });
    window.addEventListener('keydown', this.onKeyDownBound);
    document.addEventListener('visibilitychange', this.onHide);
  }

  /** The game stands still in a hidden tab, so nothing should go on humming there. */
  private readonly onHide = (): void => {
    if (document.hidden) void this.ctx?.suspend();
    else void this.ctx?.resume();
  };

  private ensureContext(): AudioContext | null {
    if (this.ctx) {
      // Safari calls it "interrupted" after a phone call.
      if (this.ctx.state !== 'running') {
        void this.ctx.resume();
      }
      return this.ctx;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.32;
    master.connect(ctx.destination);

    // Continuous filtered noise loop for skateboard wheel roll
    const bufferSize = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    const rollFilter = ctx.createBiquadFilter();
    rollFilter.type = 'bandpass';
    rollFilter.frequency.value = 180;
    rollFilter.Q.value = 1.4;

    const rollGain = ctx.createGain();
    rollGain.gain.value = 0;

    noiseSrc.connect(rollFilter);
    rollFilter.connect(rollGain);
    rollGain.connect(master);
    noiseSrc.start();

    // Subtle Spin e-scooter electric motor hum
    const scooterOsc = ctx.createOscillator();
    scooterOsc.type = 'triangle';
    scooterOsc.frequency.value = 110;

    const scooterGain = ctx.createGain();
    scooterGain.gain.value = 0;
    scooterOsc.connect(scooterGain);
    scooterGain.connect(master);
    scooterOsc.start();

    // Jetpack twin-turbine exhaust whoosh + low turbine hum
    const jetNoiseSrc = ctx.createBufferSource();
    jetNoiseSrc.buffer = noiseBuf;
    jetNoiseSrc.loop = true;

    const jetpackFilter = ctx.createBiquadFilter();
    jetpackFilter.type = 'lowpass';
    jetpackFilter.frequency.value = 340;
    jetpackFilter.Q.value = 1.1;

    const jetpackGain = ctx.createGain();
    jetpackGain.gain.value = 0;

    jetNoiseSrc.connect(jetpackFilter);
    jetpackFilter.connect(jetpackGain);
    jetpackGain.connect(master);
    jetNoiseSrc.start();

    const jetpackOsc = ctx.createOscillator();
    jetpackOsc.type = 'sawtooth';
    jetpackOsc.frequency.value = 68;

    const jetOscFilter = ctx.createBiquadFilter();
    jetOscFilter.type = 'lowpass';
    jetOscFilter.frequency.value = 180;

    const jetpackOscGain = ctx.createGain();
    jetpackOscGain.gain.value = 0;

    jetpackOsc.connect(jetOscFilter);
    jetOscFilter.connect(jetpackOscGain);
    jetpackOscGain.connect(master);
    jetpackOsc.start();

    this.ctx = ctx;
    this.masterGain = master;
    this.rollFilter = rollFilter;
    this.rollGain = rollGain;
    this.scooterOsc = scooterOsc;
    this.scooterGain = scooterGain;
    this.jetpackFilter = jetpackFilter;
    this.jetpackGain = jetpackGain;
    this.jetpackOsc = jetpackOsc;
    this.jetpackOscGain = jetpackOscGain;

    return ctx;
  }

  /** For sound made elsewhere, such as the arena. Null until the player has clicked or pressed a key. */
  desk(): AudioDesk | null {
    return this.ctx && this.masterGain ? { ctx: this.ctx, out: this.masterGain, noise: this.getNoise(this.ctx) } : null;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.32, this.ctx.currentTime, 0.03);
    }
    this.onMuteChange?.(muted);
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private updateSurf({ position }: StudentState): void {
    const { ctx, masterGain } = this;
    if (!ctx || !masterGain) return;
    const { roar, crash } = surfSound(position.x, position.y - OCEAN_Y, position.z);
    if (!this.surf) {
      if (roar < 0.01) return;
      const layer = (type: BiquadFilterType, frequency: number, rate: number): { gain: GainNode; filter: BiquadFilterNode } => {
        const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
        source.buffer = this.getNoise(ctx);
        source.loop = true;
        source.playbackRate.value = rate;
        filter.type = type;
        filter.frequency.value = frequency;
        filter.Q.value = 0.4;
        gain.gain.value = 0;
        source.connect(filter).connect(gain).connect(masterGain);
        source.start();
        return { gain, filter };
      };
      const low = layer('lowpass', 260, 0.71), high = layer('bandpass', 900, 0.93);
      this.surf = { roar: low.gain, wash: high.gain, tone: high.filter };
    }
    // A quest that asks the player to listen to the water brings its own.
    const under = this.storySound ? 0.4 : 1, now = ctx.currentTime;
    this.surf.roar.gain.setTargetAtTime((roar * 0.34 + crash * 0.42) * under, now, 0.18);
    this.surf.wash.gain.setTargetAtTime(crash * 0.30 * under, now, 0.14);
    this.surf.tone.frequency.setTargetAtTime(620 + 1500 * crash, now, 0.25);
  }

  /** Updates footsteps, skateboard wheel rumble, scooter motor hum, and jetpack thrusters. */
  update(dt: number, state: StudentState): void {
    if (
      !this.ctx ||
      !this.rollGain ||
      !this.rollFilter ||
      !this.scooterGain ||
      !this.scooterOsc ||
      !this.jetpackGain ||
      !this.jetpackFilter ||
      !this.jetpackOsc ||
      !this.jetpackOscGain
    ) {
      return;
    }

    this.updateSurf(state);
    const now = this.ctx.currentTime;
    const speed = Math.hypot(state.velocity.x, state.velocity.z);

    if (state.mode === 'jetpack' && !this.muted) {
      this.rollGain.gain.setTargetAtTime(0, now, 0.05);
      this.scooterGain.gain.setTargetAtTime(0, now, 0.05);

      if (state.grounded && speed < 0.3 && state.velocity.y <= 0.1) {
        // Quiet idle turbine purr on the ground
        this.jetpackFilter.frequency.setTargetAtTime(220, now, 0.08);
        this.jetpackGain.gain.setTargetAtTime(0.015, now, 0.08);
        this.jetpackOsc.frequency.setTargetAtTime(58, now, 0.08);
        this.jetpackOscGain.gain.setTargetAtTime(0.012, now, 0.08);
      } else if (state.grounded) {
        // Walking on ground wearing jetpack
        this.jetpackFilter.frequency.setTargetAtTime(240, now, 0.08);
        this.jetpackGain.gain.setTargetAtTime(0.02, now, 0.08);
        this.jetpackOsc.frequency.setTargetAtTime(64, now, 0.08);
        this.jetpackOscGain.gain.setTargetAtTime(0.015, now, 0.08);

        const interval = 0.4;
        this.stepTimer += dt;
        if (this.stepTimer >= interval) {
          this.stepTimer = 0;
          this.playFootstep(false);
        }
      } else {
        // Airborne hover, climb, cruise, or boost
        const climbNorm = Math.max(0, state.velocity.y / 20);
        const speedNorm = Math.min(1, speed / 30);
        const boostBonus = state.sprinting ? 0.35 : 0;
        const thrust = Math.min(1.2, 0.32 + speedNorm * 0.45 + climbNorm * 0.4 + boostBonus);

        this.jetpackFilter.frequency.setTargetAtTime(280 + thrust * 620, now, 0.06);
        this.jetpackGain.gain.setTargetAtTime(0.045 + thrust * 0.1, now, 0.06);
        this.jetpackOsc.frequency.setTargetAtTime(64 + thrust * 58, now, 0.06);
        this.jetpackOscGain.gain.setTargetAtTime(0.022 + thrust * 0.028, now, 0.06);
      }
      return;
    }

    this.jetpackGain.gain.setTargetAtTime(0, now, 0.06);
    this.jetpackOscGain.gain.setTargetAtTime(0, now, 0.06);

    if (this.muted || !state.grounded || speed < 0.3) {
      this.rollGain.gain.setTargetAtTime(0, now, 0.06);
      this.scooterGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    if (state.mode === 'foot') {
      this.rollGain.gain.setTargetAtTime(0, now, 0.05);
      this.scooterGain.gain.setTargetAtTime(0, now, 0.05);

      const interval = state.sprinting ? 0.3 : 0.34;
      this.stepTimer += dt;
      if (this.stepTimer >= interval) {
        this.stepTimer = 0;
        this.playFootstep(state.sprinting);
      }
    } else if (state.mode === 'skateboard') {
      this.scooterGain.gain.setTargetAtTime(0, now, 0.05);
      const intensity = Math.min(1, speed / 10.5);
      this.rollFilter.frequency.setTargetAtTime(140 + intensity * 260, now, 0.05);
      this.rollGain.gain.setTargetAtTime(intensity * 0.14, now, 0.06);
    } else {
      // Spin e-scooter electric hum
      this.rollGain.gain.setTargetAtTime(0, now, 0.05);
      const intensity = Math.min(1, speed / 13.5);
      this.scooterOsc.frequency.setTargetAtTime(95 + intensity * 155, now, 0.05);
      this.scooterGain.gain.setTargetAtTime(intensity * 0.05, now, 0.06);
    }
  }

  private playFootstep(sprinting: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(sprinting ? 135 : 105, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.055);

    gain.gain.setValueAtTime(sprinting ? 0.14 : 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  playJump(mode: LocomotionMode): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (mode === 'jetpack') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.16);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.19);
      return;
    }

    osc.type = mode === 'skateboard' ? 'triangle' : 'sine';
    const startFreq = mode === 'skateboard' ? 210 : 170;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 1.9, now + 0.09);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playLand(impactSpeed: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(0.24, Math.max(0.05, impactSpeed * 0.018));

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.09);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playModeSwitch(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.06);

    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  /** The handle of a door: it turns and the latch opens, or it rattles against the lock. */
  playDoor(opens: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    for (const [at, pitch, level] of opens ? [[0, 1900, 0.16], [0.16, 620, 0.3]] : [[0, 1500, 0.2], [0.09, 1150, 0.26], [0.2, 1600, 0.16], [0.28, 1100, 0.22]]) {
      const hit = this.ctx.createBufferSource(), tone = this.ctx.createBiquadFilter(), gain = this.ctx.createGain();
      hit.buffer = this.getNoise(this.ctx);
      tone.type = 'bandpass';
      tone.frequency.value = pitch;
      tone.Q.value = 3.5;
      gain.gain.setValueAtTime(level, now + at);
      gain.gain.exponentialRampToValueAtTime(0.001, now + at + 0.07);
      hit.connect(tone).connect(gain).connect(this.masterGain);
      hit.start(now + at, at);
      hit.stop(now + at + 0.08);
    }
  }

  playArrival(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.08);

    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playLandmarkChime(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const notes = [523.25, 659.25, 783.99];
    this.playArpeggio(notes, 0.07, 0.12);
  }

  playMissionComplete(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    // Warm synth fanfare chord
    const notes = [440, 554.37, 659.25, 880];
    this.playArpeggio(notes, 0.085, 0.24);
  }

  playCheckpoint(): void {
    if (this.muted) return;
    this.playArpeggio([659.25, 987.77], 0.06, 0.12);
  }

  playFailure(): void {
    if (this.muted) return;
    this.playArpeggio([329.63, 311.13, 233.08], 0.16, 0.16);
  }

  /** Slow open fifths under an act title. */
  playActCue(): void {
    if (this.muted) return;
    this.playArpeggio([146.83, 220, 293.66, 440, 587.33], 0.32, 0.14);
  }

  /** Two short clicks, like a shutter opening and closing. */
  playShutter(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    for (const delay of [0, 0.09]) {
      const start = this.ctx.currentTime + delay;
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.getNoise(this.ctx);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 2400;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.3, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.04);
      noise.connect(filter).connect(gain).connect(this.masterGain);
      noise.start(start);
      noise.stop(start + 0.05);
    }
  }

  /** A sound the story asks the player to stand and listen to, or null for none. */
  setStorySound(kind: StorySound | null): void {
    if (kind === this.storySound?.kind || (kind && (!this.ctx || !this.masterGain))) return;
    if (this.storySound) {
      const { gain, sources } = this.storySound;
      const now = gain.context.currentTime;
      gain.gain.setTargetAtTime(0, now, 0.25);
      for (const source of sources) source.stop(now + 1.5);
      this.storySound = null;
    }
    if (!kind || !this.ctx || !this.masterGain) return;

    const ctx = this.ctx;
    const { cutoff, level, sway, tones } = STORY_SOUNDS[kind];
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(level, ctx.currentTime, 0.5);
    gain.connect(this.masterGain);

    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoise(ctx);
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoff;
    filter.Q.value = 0.6;
    noise.connect(filter).connect(gain);

    // A slow wave opens and closes the filter: gusts, swell or tape wobble.
    const wave = ctx.createOscillator();
    wave.frequency.value = sway;
    const depth = ctx.createGain();
    depth.gain.value = cutoff * 0.5;
    wave.connect(depth).connect(filter.frequency);

    const voices = tones.map((frequency) => {
      const voice = ctx.createOscillator();
      voice.type = 'triangle';
      voice.frequency.value = frequency;
      const drift = ctx.createGain();
      drift.gain.value = frequency * 0.012;
      wave.connect(drift).connect(voice.frequency);
      const voiceGain = ctx.createGain();
      voiceGain.gain.value = 0.16;
      voice.connect(voiceGain).connect(gain);
      return voice;
    });
    const sources = [noise, wave, ...voices];
    for (const source of sources) source.start();
    this.storySound = { kind, gain, sources };
  }

  private getNoise(ctx: AudioContext): AudioBuffer {
    if (!this.noise) {
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    return this.noise;
  }

  /** Lets the trains and buses be heard from where the camera is. */
  hearTransit(transit: Transit, ears: THREE.Camera): void {
    if (!this.ctx || !this.masterGain) return;
    this.transit ??= new TransitSounds(this.ctx, this.masterGain);
    this.transit.update(transit, ears);
  }

  transitRequest(far: number, inside: boolean): void { this.transit?.request(far, inside); }

  transitDoors(vehicle: Vehicle, opening: boolean, far: number, inside: boolean): void {
    this.transit?.doors(vehicle, opening, far, inside);
  }

  /** Plays a crisp hand-dap slap transient + warm palm thump. */
  playDapSlap(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    // 1. Crisp palm slap noise burst
    const len = Math.floor(this.ctx.sampleRate * 0.065);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.24));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1650, now);
    filter.Q.setValueAtTime(1.1, now);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.32, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);

    // 2. Warm low palm thump
    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(155, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.07);
    oGain.gain.setValueAtTime(0.18, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(oGain);
    oGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  private playArpeggio(freqs: number[], stepSec: number, gainPeak: number): void {
    if (!this.ctx || !this.masterGain) return;
    const start = this.ctx.currentTime;

    for (let i = 0; i < freqs.length; i++) {
      const t = start + i * stepSec;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freqs[i], t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(gainPeak, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.36);
    }
  }

  dispose(): void {
    window.removeEventListener('pointerdown', this.onUnlockBound);
    window.removeEventListener('pointerup', this.onUnlockBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    document.removeEventListener('visibilitychange', this.onHide);
    this.transit?.dispose();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
