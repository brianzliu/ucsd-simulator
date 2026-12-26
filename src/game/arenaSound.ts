/** The sound of a basketball game, made on the spot like the rest of the campus: crowd, ball, whistle and horn. */
export interface AudioDesk { ctx: AudioContext; out: AudioNode; noise: AudioBuffer }

export class ArenaSound {
  private crowd: { level: GainNode; roar: GainNode; source: AudioBufferSourceNode[] } | null = null;

  constructor(private readonly desk: () => AudioDesk | null) {}

  private start(): AudioDesk | null {
    const desk = this.desk();
    if (!desk || this.crowd) return desk;
    const { ctx, out, noise } = desk, level = ctx.createGain(), roar = ctx.createGain(), source: AudioBufferSourceNode[] = [];
    level.gain.value = 0; roar.gain.value = 0;
    // A murmur of many voices: noise in the bands where speech is loudest, each wavering at its own pace.
    for (const [frequency, q, share, rate] of [[320, 1.1, 0.5, 0.83], [620, 1.4, 0.42, 1.07], [1150, 1.6, 0.2, 1.31]] as const) {
      const s = ctx.createBufferSource(), band = ctx.createBiquadFilter(), gain = ctx.createGain(), sway = ctx.createOscillator(), depth = ctx.createGain();
      s.buffer = noise; s.loop = true; s.playbackRate.value = rate;
      band.type = 'bandpass'; band.frequency.value = frequency; band.Q.value = q;
      gain.gain.value = share; sway.frequency.value = 0.21 * rate; depth.gain.value = share * 0.3;
      sway.connect(depth).connect(gain.gain); sway.start();
      s.connect(band).connect(gain); gain.connect(level); s.start(); source.push(s);
    }
    const s = ctx.createBufferSource(), band = ctx.createBiquadFilter();
    s.buffer = noise; s.loop = true; band.type = 'bandpass'; band.frequency.value = 950; band.Q.value = 0.7;
    s.connect(band).connect(roar); s.start(); source.push(s);
    level.connect(out); roar.connect(out);
    level.gain.setTargetAtTime(0.5, ctx.currentTime, 0.8);
    this.crowd = { level, roar, source };
    return desk;
  }

  update(): void { this.start(); }

  cheer(strength: number, seconds: number): void {
    const desk = this.start();
    if (!desk || !this.crowd) return;
    const { gain } = this.crowd.roar, t = desk.ctx.currentTime;
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(strength * 1.5, t, 0.12);
    gain.setTargetAtTime(0, t + seconds * 0.5, seconds * 0.4);
  }

  private tone(type: OscillatorType, from: number, to: number, seconds: number, peak: number, wobble = 0): void {
    const desk = this.start();
    if (!desk) return;
    const { ctx, out } = desk, t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + seconds);
    if (wobble) { const w = ctx.createOscillator(), d = ctx.createGain(); w.frequency.value = 38; d.gain.value = wobble; w.connect(d).connect(o.frequency); w.start(t); w.stop(t + seconds); }
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.008); g.gain.setValueAtTime(peak, t + seconds * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    o.connect(g).connect(out); o.start(t); o.stop(t + seconds + 0.02);
  }
  private hiss(frequency: number, q: number, seconds: number, peak: number): void {
    const desk = this.start();
    if (!desk) return;
    const { ctx, out, noise } = desk, t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; f.type = 'bandpass'; f.frequency.value = frequency; f.Q.value = q;
    g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + seconds);
  }

  /** `near` runs from 1 beside the court to 0 far away. */
  bounce(near: number): void { this.tone('sine', 118, 58, 0.12, 0.2 + 0.45 * near); this.hiss(1500, 1, 0.04, 0.12 * near + 0.03); }
  swish(near: number): void { this.hiss(3600, 0.8, 0.22, 0.25 + 0.3 * near); }
  rim(near: number): void { this.tone('triangle', 410, 330, 0.16, 0.15 + 0.2 * near); }
  squeak(near: number): void { if (near > 0.05) this.tone('sine', 2100 + Math.random() * 700, 2700, 0.07, 0.05 * near); }
  /** Drums and a bass line for the dancers, one call a beat. */
  beat(n: number): void {
    const bar = Math.floor(n / 8) % 4, root = [55, 55, 73.4, 65.4][bar];
    if (n % 2 === 0) this.tone('sine', 130, 42, 0.2, 0.5); else this.hiss(1900, 0.7, 0.13, 0.32);
    this.hiss(7600, 1.2, 0.04, 0.12);
    this.tone('sawtooth', root * (n % 8 === 6 ? 1.5 : 1), root, 0.2, 0.12);
    if (n % 4 === 0) for (const k of [4, 5, 6]) this.tone('square', root * k, root * k, 0.12, 0.03);
  }
  /** Two stamps and a clap from the whole house. */
  stomp(n: number): void { if (n % 4 < 2) this.tone('sine', 90, 45, 0.16, 0.4); else if (n % 4 === 2) this.hiss(1300, 0.8, 0.14, 0.5); }
  whistle(): void { this.tone('sine', 2850, 2800, 0.5, 0.2, 150); this.tone('sine', 3140, 3100, 0.5, 0.13, 150); }
  horn(): void { for (const f of [233, 311, 466]) this.tone('sawtooth', f, f, 1.5, 0.13); }

  stop(): void {
    if (!this.crowd) return;
    const { level, roar, source } = this.crowd;
    this.crowd = null;
    for (const s of source) s.stop();
    level.disconnect(); roar.disconnect();
  }
}
