/**
 * The surf as a formula, shared by the shader that draws it and the surfers who ride it.
 *
 * Positions are given as `s`, metres seaward of the mean waterline, and world `z`. Each wave has a number, a height and
 * a time at which it reaches the sand. Its speed follows the depth, so it slows, crowds and steepens on the way in,
 * then breaks where the water is too shallow for its height. Heights vary along the crest, so it breaks at the
 * peaks first and peels toward the shoulders.
 */
import { shoreAt } from '../shoreline';

/** The seabed drops one metre in this many, starting from a little set-up at the waterline. */
export const BED_RUN = 48;
export const SET_UP = 30;
const PACE = 9.81 / BED_RUN;
const REST = 2 * Math.sqrt(SET_UP / PACE);
/** Mean seconds between waves. */
const PERIOD = 12.5;
/** Waves kept in the uniform array: the two that have just run out, then those still coming. */
export const WAVES = 16;
/** Waves drawn with their own rows of vertices, starting at index 2 of the array. */
export const SLOTS = 13;
/** Beyond the first distance a wave starts to blend into the open-sea swell, and past the second it is gone. */
export const FADE: readonly [number, number] = [400, 600];

const SHORE_FROM = -1900, SHORE_STEP = 10, SHORE_COUNT = 441;
/** Waterline x every ten metres of z, smoothed so that wave crests have no corners. */
export const shoreline = Float32Array.from({ length: SHORE_COUNT }, (_, i) => {
  let sum = 0, weight = 0;
  for (let k = -9; k <= 9; k++) {
    const w = Math.exp(-((k / 4.5) ** 2));
    sum += shoreAt(SHORE_FROM + (i + k) * SHORE_STEP)[1] * w;
    weight += w;
  }
  return sum / weight;
});

export function shoreX(z: number): number {
  const f = Math.min(Math.max((z - SHORE_FROM) / SHORE_STEP, 0), SHORE_COUNT - 1.001), i = Math.floor(f);
  return shoreline[i] + (shoreline[i + 1] - shoreline[i]) * (f - i);
}

/** Seconds a crest needs from s to the sand, and back again. */
export const travel = (s: number): number => 2 * Math.sqrt((Math.max(s, 0) + SET_UP) / PACE) - REST;
export const reach = (seconds: number): number => PACE / 4 * (Math.max(seconds, 0) + REST) ** 2 - SET_UP;
export const depthAt = (s: number): number => (Math.max(s, 0) + SET_UP) / BED_RUN;
export const celerity = (s: number): number => Math.sqrt(9.81 * depthAt(s));
/** The lines swing a little and reach the north end first, since the swell comes from the west-northwest. */
export function delay(z: number): number {
  const near = Math.min(Math.max(z, -2400), 2900);
  return 0.009 * near + 5.2 * Math.sin(near / 283 + 0.6) + 2.1 * Math.sin(near / 117 + 2.2) + 0.7 * Math.sin(near / 41);
}
/** Sandbars and the rip channels between them. */
const bars = (z: number): number => 15 * Math.sin(z / 63 + 1.3) + 9 * Math.sin(z / 34 + 0.4);

function hash(n: number, salt: number): number {
  let h = Math.imul(n + 7919, 374761393) ^ Math.imul(salt + 17, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

export interface Wave {
  n: number;
  /** World second at which it meets the sand where `delay` is zero. */
  arrives: number;
  /** Height offshore, before shoaling. */
  height: number;
  phase: number;
  phase2: number;
}

const waves = new Map<number, Wave>();

/** Waves come in sets of three to five, with quieter minutes between. */
export function waveNumber(n: number): Wave {
  let wave = waves.get(n);
  if (!wave) {
    const cycle = Math.floor(n / 10), place = n - cycle * 10;
    const middle = 3.5 + 3 * hash(cycle, 1), set = Math.exp(-(((place - middle) / (1.4 + hash(cycle, 2))) ** 2));
    wave = {
      n, arrives: PERIOD * (n + 0.24 * (hash(n, 3) - 0.5)),
      height: 0.85 + 0.4 * hash(n, 4) + set * (0.75 + 0.6 * hash(cycle, 5)),
      phase: hash(n, 6) * 6.2832, phase2: hash(n, 7) * 6.2832,
    };
    waves.set(n, wave);
    if (waves.size > 400) waves.delete(waves.keys().next().value!);
  }
  return wave;
}

/** Number of the first wave in the uniform array at a world second. */
export const firstWave = (time: number): number => Math.floor(time / PERIOD) - 5;

const heightAlong = (w: Wave, z: number): number =>
  w.height * (1 + 0.2 * Math.sin(z / 47 + w.phase) + 0.16 * Math.sin(z / 83 + w.phase2) + 0.09 * Math.sin(z / 23 + w.phase * 2.7));

/** Distance from the sand at which a wave breaks at z. */
export function breaksAt(w: Wave, z: number): number {
  return Math.max(4, BED_RUN * 1.6 * heightAlong(w, z) ** 0.83 - SET_UP + bars(z));
}

export const crestAt = (w: Wave, z: number, time: number): number => reach(w.arrives - time + delay(z));
/** Seconds until the crest reaches the sand at z. Negative once it has. */
export const crestDue = (w: Wave, z: number, time: number): number => w.arrives - time + delay(z);
/** Seconds since the crest broke at z. Negative while the face is still open. */
export const breakAge = (w: Wave, z: number, time: number): number => travel(breaksAt(w, z)) - crestDue(w, z, time);

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};
const sech2 = (x: number): number => 1 / Math.cosh(Math.min(Math.abs(x), 20)) ** 2;

/** Crest height, front length and back length. */
export function waveShape(w: Wave, z: number, s: number, age: number): [height: number, front: number, back: number] {
  const d = depthAt(s), along = heightAlong(w, z);
  const green = along * (6 / (d + 1)) ** 0.3, bore = (0.36 * d + 0.12) * Math.exp(-Math.max(age, 0) / 14);
  const height = (green + (Math.min(bore, green) - green) * smooth(0.1, 2.4, age)) * (1 - smooth(FADE[0], FADE[1], s)) * smooth(0, 9, s);
  const back = Math.min(6 + 1.7 * d, 20), steep = smooth(-6, -0.1, age);
  return [height, back + (0.62 * height + 0.45 - back) * steep, back];
}

/** Long swells that cross the open sea: direction, wave number, frequency and height. */
export const SWELLS: ReadonlyArray<readonly [dx: number, dz: number, k: number, rate: number, height: number]> = [
  [96, 292, 0.34], [71, 301, 0.17], [128, 276, 0.22], [47, 262, 0.09], [33, 318, 0.06],
].map(([length, bearing, height]) => {
  const k = 2 * Math.PI / length, a = bearing * Math.PI / 180;
  // Bearings are where the swell comes from, so it travels the other way. North is -z.
  return [-Math.sin(a), Math.cos(a), k, Math.sqrt(9.81 * k), height] as const;
});

export function swellHeight(x: number, z: number, s: number, time: number): number {
  let y = 0;
  for (const [dx, dz, k, rate, height] of SWELLS) y += height * Math.sin((x * dx + z * dz) * k - time * rate);
  return y * (0.12 + 0.88 * smooth(120, 520, s)) * smooth(0, 40, s);
}

export interface Surface {
  /** Height above mean sea level. */
  y: number;
  s: number;
  wave: Wave;
  /** Seconds since that wave's crest passed here. Negative ahead of it. */
  since: number;
  age: number;
  height: number;
}

/** The wave nearest to a point. */
export function nearestWave(z: number, s: number, time: number): Wave {
  const due = travel(s) - delay(z) + time;
  let best = waveNumber(Math.round(due / PERIOD));
  for (const n of [best.n - 1, best.n + 1]) {
    const other = waveNumber(n);
    if (Math.abs(other.arrives - due) < Math.abs(best.arrives - due)) best = other;
  }
  return best;
}

/** Water surface at a world point, without the thrown lip. The shader draws the same height. */
export function surfaceAt(x: number, z: number, time: number): Surface {
  const s = shoreX(z) - x, wave = nearestWave(z, s, time);
  const crest = crestAt(wave, z, time), age = breakAge(wave, z, time);
  const [height, front, back] = waveShape(wave, z, crest, age), at = s - crest;
  const swell = swellHeight(x, z, s, time);
  const y = height * sech2(at / (at > 0 ? back : front)) - 0.12 * height * Math.exp(-(((at + 2.2 * front) / (1.2 * front)) ** 2));
  return { y: y + swell, s, wave, since: travel(s) - crestDue(wave, z, time), age, height };
}

/** Shape of the thrown lip, shared with the shader: how far it has gone and how much it replaces the plain face. */
export const LIP = { from: -0.55, to: 0.95, whole: 0.1, closing: 0.85, closed: 1.6 } as const;

/** Height of the face under a rider, hollowed the way the shader hollows it as the lip goes over. `at` is negative ahead of the crest. */
export function faceAt(wave: Wave, z: number, time: number, at: number): number {
  const crest = crestAt(wave, z, time), age = breakAge(wave, z, time), [H, front, back] = waveShape(wave, z, crest, age);
  const plain = (a: number): number => H * (sech2(a / (a > 0 ? back : front)) - 0.12 * Math.exp(-(((a + 2.2 * front) / (1.2 * front)) ** 2)));
  const swell = swellHeight(shoreX(z) - crest - at, z, crest + at, time);
  const open = smooth(LIP.from, LIP.whole, age) * (1 - smooth(LIP.closing, LIP.closed, age)) * smooth(0.5, 1.1, H);
  if (open <= 0 || at >= 0 || at <= -3 * front) return plain(at) + swell;
  const foot = plain(-3 * front);
  const bent = (w: number): [number, number] => {
    const u = ((w - 0.64) / 0.36) ** 0.8, v = 1 - u, flat = -3 * front * w ** 1.15;
    return [flat + (-0.16 * H * v * v + 0.2 * H * u * v - 3 * front * u * u - flat) * open,
      plain(flat) + (0.64 * H * v * v + 2 * foot * u * v + foot * u * u - plain(flat)) * open];
  };
  let low = 0.64, high = 1;
  if (at >= bent(low)[0]) return plain(at) + swell;
  for (let i = 0; i < 12; i++) {
    const middle = (low + high) / 2;
    if (bent(middle)[0] > at) low = middle; else high = middle;
  }
  return bent(high)[1] + swell;
}

/** World second of the last drawn frame, for anything that follows the waves without drawing them. */
export const seaClock = { now: 0 };

/** Surf as heard at a point, each from 0 to 1: the steady roar of the whole beach, and the crash and hiss of the waves close by. */
export function surfSound(x: number, y: number, z: number): { roar: number; crash: number } {
  const time = seaClock.now, s = shoreX(z) - x, off = Math.max(0, -s - 15, s - 130), far = Math.hypot(off, y);
  const roar = Math.exp(-far / 190);
  let crash = 0;
  if (far < 260) for (let n = firstWave(time) + 1; n < firstWave(time) + 13; n++) {
    const wave = waveNumber(n);
    for (const along of [-45, 0, 45]) {
      const age = breakAge(wave, z + along, time), due = crestDue(wave, z + along, time);
      if (age < -0.2 || due < -9) continue;
      // A thud as the lip lands, a rumble while the white water runs in, then a hiss up the sand.
      const loud = 0.75 * Math.exp(-((age - 0.7) ** 2)) + 0.4 * Math.exp(-Math.max(age, 0) / 7) + (due < 0 ? 0.22 * Math.exp(due / 3) : 0);
      const gap = Math.hypot(s - crestAt(wave, z + along, time), along, y);
      crash += loud * wave.height * 0.42 * Math.exp(-gap / 48);
    }
  }
  return { roar, crash: Math.min(1, crash) };
}

const f = (n: number) => (Number.isInteger(n) ? `${n}.0` : `${n}`);

/** The same formulas for the graphics card. `uWaves` holds seconds until arrival, height and two phases. */
export const SURF_GLSL = /* glsl */ `
  uniform vec4 uWaves[${WAVES}];
  uniform float uTime;
  uniform highp sampler2D uShore;

  float shoreX(float z) {
    float f = clamp((z - ${f(SHORE_FROM)}) / ${f(SHORE_STEP)}, 0.0, ${f(SHORE_COUNT - 1.001)});
    ivec2 i = ivec2(int(f), 0);
    return mix(texelFetch(uShore, i, 0).r, texelFetch(uShore, i + ivec2(1, 0), 0).r, fract(f));
  }
  float travel(float s) { return 2.0 * sqrt((max(s, 0.0) + ${f(SET_UP)}) / ${f(PACE)}) - ${f(REST)}; }
  float reach(float t) { float a = max(t, 0.0) + ${f(REST)}; return ${f(PACE / 4)} * a * a - ${f(SET_UP)}; }
  float bedDepth(float s) { return (max(s, 0.0) + ${f(SET_UP)}) / ${f(BED_RUN)}; }
  float delay(float z) { z = clamp(z, -2400.0, 2900.0); return 0.009 * z + 5.2 * sin(z / 283.0 + 0.6) + 2.1 * sin(z / 117.0 + 2.2) + 0.7 * sin(z / 41.0); }
  float heightAlong(vec4 w, float z) {
    return w.y * (1.0 + 0.2 * sin(z / 47.0 + w.z) + 0.16 * sin(z / 83.0 + w.w) + 0.09 * sin(z / 23.0 + w.z * 2.7));
  }
  float breaksAt(vec4 w, float z) {
    return max(4.0, ${f(BED_RUN * 1.6)} * pow(heightAlong(w, z), 0.83) - ${f(SET_UP)} + 15.0 * sin(z / 63.0 + 1.3) + 9.0 * sin(z / 34.0 + 0.4));
  }
  vec3 waveShape(vec4 w, float z, float s, float age) {
    float d = bedDepth(s), along = heightAlong(w, z);
    float green = along * pow(6.0 / (d + 1.0), 0.3), bore = (0.36 * d + 0.12) * exp(-max(age, 0.0) / 14.0);
    float height = mix(green, min(bore, green), smoothstep(0.1, 2.4, age)) * (1.0 - smoothstep(${f(FADE[0])}, ${f(FADE[1])}, s)) * smoothstep(0.0, 9.0, s);
    float back = min(6.0 + 1.7 * d, 20.0);
    return vec3(height, mix(back, 0.62 * height + 0.45, smoothstep(-6.0, -0.1, age)), back);
  }
  float sech2(float x) { float c = cosh(min(abs(x), 20.0)); return 1.0 / (c * c); }
  float profile(vec3 shape, float at) {
    float q = (at + 2.2 * shape.y) / (1.2 * shape.y);
    return shape.x * (sech2(at / (at > 0.0 ? shape.z : shape.y)) - 0.12 * exp(-q * q));
  }
  float swellHeight(vec2 p, float s) {
    float y = 0.0;
    ${SWELLS.map(([dx, dz, k, rate, height]) => `y += ${f(height)} * sin(dot(p, vec2(${f(dx * k)}, ${f(dz * k)})) - uTime * ${f(rate)});`).join('\n    ')}
    return y * (0.12 + 0.88 * smoothstep(120.0, 520.0, s)) * smoothstep(0.0, 40.0, s);
  }
`;
