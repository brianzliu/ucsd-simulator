import * as THREE from 'three';
import { air, asLight, createDrumHalo } from '../../../engine/lightVolume';
import type { PlanPoint } from '../facadeKit';

/**
 * The LED media mesh round the Alumni and Welcome Center: some 165,000 discs hung in steel fabric, which show pictures by day and
 * night and leave the glass behind them in view. Every disc is worked out in the shader from its place on the drum, and so is
 * the picture. There is no bitmap or video.
 */
export interface Sheet { from: number; to: number; r: number; low: number; high: number }
/** Angles run from south towards east. The mesh comes in two sheets with a dark slot between them. */
const RAD = Math.PI / 180;
export const VEIL: Sheet = { from: -13 * RAD, to: 200 * RAD, r: 14.1, low: 4.9, high: 27.2 }, BLADE: Sheet = { from: -160 * RAD, to: -19 * RAD, r: 14.6, low: 9.6, high: 29.6 };
export const DRUM_CENTRE: PlanPoint = [140.9, 332.9];
/** World height of the plaza at the drum. Heights of the sheets are measured from here. */
export const DRUM_GRADE = -1.05;

/** Metres between discs in a row. With rows in honeycomb order, 165,000 discs fill the 1,890 square metres of both sheets. */
const PITCH = 0.115;
/** One radius for both sheets, so that a picture runs on from one to the other. */
const RADIUS = 14.2;
/** Pictures repeat three times round the drum, so one is in view from every side. */
const REPEAT = Math.PI * 2 * RADIUS / 3;

/** Seconds a scene lasts, and for the average light it throws: its colours at the bottom, middle and top of the drum. */
interface Scene { seconds: number; from: number[]; to?: number[] }
const SCENES: readonly Scene[] = [
  // 0 The name over a blue wash.
  { seconds: 16, from: [0x10809c, 0x2c70c8, 0x2850c0] },
  // 1 Ocean swell.
  { seconds: 18, from: [0x07606e, 0x0a56b0, 0x062a78] },
  // 2 The sun goes down into the sea.
  { seconds: 24, from: [0x7a4030, 0xff8038, 0x8a4a78], to: [0x1c2a5c, 0x93305c, 0x2a1c5c] },
  // 3 Points of colour.
  { seconds: 14, from: [0x3c2030, 0x40301c, 0x203c34] },
  // 4 A fork among rising bubbles.
  { seconds: 14, from: [0x1c5a80, 0x0c3a74, 0x061a4c] },
];
const CYCLE = SCENES.reduce((sum, { seconds }) => sum + seconds, 0);
/** Seconds in which one scene turns into the next, disc by disc. */
const TURN = 2.2;

const show = {
  /** Scene, the one after it, how far the change has come, and how far the first has run from 0 to 1. */
  uShow: { value: new THREE.Vector4(0, 1, 0, 0) },
  uWash: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color()] },
};
const washes = SCENES.map(({ from, to = from }) => [from.map((c) => new THREE.Color(c)), to.map((c) => new THREE.Color(c))]);
const later = new THREE.Color();
let directed = NaN;

/** Chooses the scene for this moment. It runs as the drum is drawn, so it needs no call from the game. */
function direct(): void {
  const now = air.uTime.value;
  if (now === directed) return;
  directed = now;
  let at = now % CYCLE, scene = 0;
  while (at >= SCENES[scene].seconds) at -= SCENES[scene++].seconds;
  const next = (scene + 1) % SCENES.length, { seconds } = SCENES[scene];
  const turn = THREE.MathUtils.smoothstep(at, seconds - TURN, seconds), run = at / seconds;
  show.uShow.value.set(scene, next, turn, run);
  show.uWash.value.forEach((colour, i) => colour.copy(washes[scene][0][i]).lerp(washes[scene][1][i], run).lerp(later.copy(washes[next][0][i]), turn));
}

const PICTURES = /* glsl */ `
  /** This spot in discs, and the width of a pixel in discs. */
  vec2 ledAt; float ledPixel;
  uniform vec4 uShow; uniform float uTime, uNight, uFine;
  varying vec2 vSheet;
  float ledHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float ledNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(ledHash(i), ledHash(i + vec2(1.0, 0.0)), f.x), mix(ledHash(i + vec2(0.0, 1.0)), ledHash(i + 1.0), f.x), f.y);
  }
  float ledSeg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, e = b - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0.0, 1.0)); }
  float ledRing(vec2 p, vec2 extent, float r) { vec2 q = abs(p) - extent + r; return abs(length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r); }

  /** Distance to the strokes of a capital in a box 1 wide and 1.5 high: T R I O N C E. */
  float ledLetter(int c, vec2 p) {
    if (c == 0) return min(ledSeg(p, vec2(0.0, 1.5), vec2(1.0, 1.5)), ledSeg(p, vec2(0.5, 0.0), vec2(0.5, 1.5)));
    if (c == 1) return min(min(ledSeg(p, vec2(0.0), vec2(0.0, 1.5)), ledSeg(p, vec2(0.45, 0.68), vec2(0.98, 0.0))), p.x < 0.45
      ? min(ledSeg(p, vec2(0.0, 1.5), vec2(0.45, 1.5)), ledSeg(p, vec2(0.0, 0.68), vec2(0.45, 0.68))) : ledRing(p - vec2(0.45, 1.09), vec2(0.5, 0.41), 0.4));
    if (c == 2) return ledSeg(p, vec2(0.5, 0.0), vec2(0.5, 1.5));
    if (c == 3) return ledRing(p - vec2(0.5, 0.75), vec2(0.5, 0.75), 0.36);
    if (c == 4) return min(min(ledSeg(p, vec2(0.0), vec2(0.0, 1.5)), ledSeg(p, vec2(1.0, 0.0), vec2(1.0, 1.5))), ledSeg(p, vec2(0.0, 1.5), vec2(1.0, 0.0)));
    if (c == 5) return max(ledRing(p - vec2(0.5, 0.75), vec2(0.5, 0.75), 0.36), min(p.x - 0.62, 0.3 - abs(p.y - 0.75)) + 0.12);
    return min(min(ledSeg(p, vec2(0.0), vec2(0.0, 1.5)), ledSeg(p, vec2(0.0, 1.5), vec2(0.92, 1.5))), min(ledSeg(p, vec2(0.0, 0.76), vec2(0.8, 0.76)), ledSeg(p, vec2(0.0), vec2(0.92, 0.0))));
  }
  const int LED_WORDS[12] = int[12](0, 1, 2, 0, 3, 4, 5, 6, 4, 0, 6, 1);
  /** 1 inside a six-letter word centred on x = 0, with its foot at y = 0. */
  float ledWord(vec2 p, int first, float size, float soft) {
    p /= size;
    // An I needs less room than the other letters.
    if (first == 0) { float q = p.x + 0.725; p.x = abs(q) < 0.36 ? p.x : p.x + sign(q) * 0.36; }
    float place = p.x / 1.45 + 3.0, i = floor(place);
    if (i < 0.0 || i > 5.0 || p.y < -0.4 || p.y > 1.9) return 0.0;
    return 1.0 - smoothstep(0.165 - soft / size, 0.165 + soft / size, ledLetter(LED_WORDS[first + int(i)], vec2((place - i) * 1.45 - 0.225, p.y)));
  }

  vec3 ledName(vec2 p, float soft) {
    float t = uTime * 0.07;
    float wash = ledNoise(vec2(p.x * 0.10 + t, p.y * 0.055 - t)), streak = ledNoise(vec2(p.x * 0.75 + p.y * 0.22, p.y * 0.05 + t * 2.0));
    vec3 c = mix(vec3(0.0, 0.26, 0.40), vec3(0.04, 0.12, 0.66), smoothstep(0.25, 0.75, wash));
    c = mix(c, vec3(0.02, 0.50, 0.66), 0.6 * smoothstep(0.45, 0.9, streak)) * (0.62 + 0.38 * smoothstep(0.1, 0.7, wash + streak * 0.4));
    float x = mod(p.x - uTime * 0.5 + ${(REPEAT / 2).toFixed(4)}, ${REPEAT.toFixed(4)}) - ${(REPEAT / 2).toFixed(4)};
    float top = ledWord(vec2(x, p.y - 13.4), 0, 2.75, soft), under = ledWord(vec2(x, p.y - 7.2), 6, 2.75, soft);
    c = mix(c, vec3(1.0, 1.0, 1.0), top);
    return mix(c, vec3(1.0, 0.72, 0.03), under);
  }

  vec3 ledSwell(vec2 p) {
    float t = uTime;
    vec3 c = mix(vec3(0.0, 0.10, 0.34), vec3(0.01, 0.02, 0.13), clamp(p.y / 26.0, 0.0, 1.0));
    c += vec3(0.02, 0.10, 0.20) * smoothstep(0.55, 0.95, ledNoise(vec2(p.x * 0.35 + t * 0.2, p.y * 0.9)));
    int layers = uFine > 0.5 ? 5 : 3;
    for (int i = 0; i < layers; i++) {
      float k = float(i) / float(layers - 1), f = float(i);
      // Whole numbers of waves go round the drum, so nothing breaks where it closes.
      float a = p.x / ${RADIUS.toFixed(1)};
      float y = mix(20.0, 3.6, k) + 1.5 * sin(a * 3.0 + t * (0.32 + 0.09 * f) + f * 2.1) + 0.75 * sin(a * 7.0 - t * (0.5 + 0.05 * f) + f * 1.3) + 0.3 * sin(a * 17.0 + t * 1.1 + f);
      float d = y - p.y;
      vec3 body = mix(vec3(0.01, 0.16, 0.62), vec3(0.0, 0.52, 0.56), k) * (0.22 + 0.78 * exp(-max(d, 0.0) * 0.34));
      c = mix(c, body, smoothstep(-0.05, 0.2, d));
      // Foam is thick on the crest and trails off down the face in streaks.
      float under = max(d, 0.0), streak = ledNoise(vec2(p.x * 1.1 + d * 0.8 - t * 0.5, d * 0.9 + f * 7.0));
      c += vec3(0.30, 0.62, 0.74) * smoothstep(-0.05, 0.12, d) * (0.85 * exp(-under * 2.6) * (0.3 + 0.9 * streak) + 0.5 * smoothstep(0.55, 0.95, streak) * exp(-under * 0.75));
    }
    return c;
  }

  vec3 ledSunset(vec2 p, float run) {
    float x = mod(p.x - 8.0 + ${(REPEAT / 2).toFixed(4)}, ${REPEAT.toFixed(4)}) - ${(REPEAT / 2).toFixed(4)};
    float sea = 7.0 + 0.16 * sin(p.x * 0.9 + uTime), sunY = mix(16.5, 3.2, run), low = clamp((p.y - sea) / 17.0, 0.0, 1.0);
    vec3 warm = mix(vec3(1.0, 0.27, 0.02), vec3(0.58, 0.06, 0.10), run), cool = mix(vec3(0.17, 0.05, 0.40), vec3(0.04, 0.02, 0.20), run);
    vec3 sky = mix(warm, cool, pow(low, 0.62));
    float away = length(vec2(x, p.y - sunY));
    sky += vec3(1.0, 0.30, 0.03) * 0.5 * exp(-away * 0.34);
    float cloud = smoothstep(0.52, 0.78, ledNoise(vec2(p.x * 0.13 + uTime * 0.03, p.y * 0.85)));
    sky = mix(sky, mix(vec3(0.85, 0.15, 0.16), vec3(0.24, 0.07, 0.28), run), cloud * 0.55);
    sky = mix(sky, vec3(1.25, 0.72, 0.14), 1.0 - smoothstep(2.75, 2.95, away));
    float deep = sea - p.y;
    vec3 water = mix(warm * 0.42, vec3(0.02, 0.07, 0.24), clamp(deep / 5.0 + 0.25, 0.0, 1.0));
    float glint = smoothstep(0.52, 0.80, ledNoise(vec2(p.x * 0.9, p.y * 3.2 + uTime * 0.9))) * exp(-abs(x) / (1.2 + max(deep, 0.0) * 0.55));
    water += vec3(1.0, 0.55, 0.16) * glint * (1.0 - 0.75 * smoothstep(0.75, 1.0, run));
    water += vec3(0.10, 0.12, 0.26) * smoothstep(0.62, 0.9, ledNoise(vec2(p.x * 0.45 + uTime * 0.25, p.y * 2.2 - uTime * 0.3)));
    return mix(sky, water, smoothstep(-0.06, 0.06, deep));
  }

  /** Every fourth disc of every fourth row. They stay apart for longer than the others do, then fade to their mean. */
  vec3 ledPoints(vec2 p) {
    float turn = p.x / ${RADIUS.toFixed(1)} + p.y * 0.05 - uTime * 0.12;
    vec3 hue = 0.5 + 0.5 * cos(turn * 2.0 + vec3(0.4, 2.3, 4.4)); hue = mix(vec3(1.0, 0.25, 0.30), hue, 0.75); hue *= hue;
    vec2 grid = floor((ledAt + 1.5) * 0.25); p = (grid * 4.0 + 0.5) * vec2(${PITCH}, ${(PITCH * Math.sqrt(3) / 2).toFixed(5)});
    float r = max(0.37, ledPixel * 0.75), away = length((ledAt - grid * 4.0 - 0.5) * vec2(1.0, 0.866));
    float lit = (1.0 - smoothstep(r * 0.8, r * 1.2, away)) * 0.137 / (r * r), far = smoothstep(0.8, 1.9, ledPixel);
    float wave = 0.5 + 0.5 * sin(p.x / ${RADIUS.toFixed(1)} * 6.0 + p.y * 0.4 - uTime * 1.3), blink = 0.35 + 0.65 * smoothstep(0.2, 0.8, ledNoise(grid * 0.7 + uTime * 0.5));
    return hue * mix(lit * blink * 3.2, 0.19, far) * (0.4 + 0.9 * wave) + hue * 0.04 * wave;
  }

  /** A plain fork leaning to one side: our own drawing, not the university's mark. */
  vec3 ledFork(vec2 p, float soft) {
    vec3 c = mix(vec3(0.0, 0.20, 0.36), vec3(0.0, 0.03, 0.16), clamp(p.y / 22.0, 0.0, 1.0));
    c += vec3(0.0, 0.12, 0.20) * ledNoise(vec2(p.x * 0.25 + p.y * 0.15, p.y * 0.12 - uTime * 0.25));
    for (int i = 0; i < 2; i++) {
      float size = 1.7 + float(i) * 1.5; vec2 q = vec2(p.x + 0.3 * sin(p.y * 0.5 + uTime * 0.6), p.y - uTime * (0.9 + 0.5 * float(i))) / size, id = floor(q);
      float r = 0.08 + 0.16 * ledHash(id + 11.0), d = length(q - id - 0.3 - 0.4 * vec2(ledHash(id), ledHash(id + 5.0)));
      c += vec3(0.10, 0.45, 0.60) * step(0.55, ledHash(id + 3.0)) * (1.0 - smoothstep(0.0, 0.09, abs(d - r)));
    }
    float x = mod(p.x - 7.7 + ${(REPEAT / 2).toFixed(4)}, ${REPEAT.toFixed(4)}) - ${(REPEAT / 2).toFixed(4)};
    // Upright, one unit is the distance from the middle prong to a side one.
    vec2 q = mat2(0.825, 0.565, -0.565, 0.825) * vec2(x, p.y - 10.4) / 2.75; q.x = abs(q.x);
    float d = min(ledSeg(q, vec2(0.0, -2.05), vec2(0.0, 1.5)), q.y > 0.45 ? ledSeg(q, vec2(1.0, 0.45), vec2(1.0, 1.05)) : abs(length(q - vec2(0.0, 0.45)) - 1.0)) - 0.15;
    vec2 tip = q.x < 0.5 ? vec2(q.x, q.y - 1.95) : vec2(abs(q.x - 1.0), q.y - 1.6);
    d = min(d, max(-0.62 - tip.y, dot(vec2(tip.x, tip.y), vec2(0.86, 0.51))));
    float s = soft / 2.75;
    c = mix(c, vec3(1.0, 0.76, 0.06), 1.0 - smoothstep(0.09 - s, 0.09 + s, d));
    return mix(c, vec3(0.04, 0.36, 0.74), 1.0 - smoothstep(-0.03 - s, -0.03 + s, d));
  }

  vec3 ledScene(float which, vec2 p, float soft, float run) {
    if (which < 0.5) return ledName(p, soft);
    if (which < 1.5) return ledSwell(p);
    if (which < 2.5) return ledSunset(p, run);
    if (which < 3.5) return ledPoints(p);
    return ledFork(p, soft);
  }
`;

let made: THREE.MeshStandardMaterial | undefined;

function material(): THREE.MeshStandardMaterial {
  if (made) return made;
  made = new THREE.MeshStandardMaterial({ color: 0xb9bbb8, roughness: 0.42, metalness: 0.35, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  made.name = 'media_mesh';
  made.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, show, { uTime: air.uTime, uNight: air.uNight, uFine: air.uFine });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSheet;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvSheet = uv;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${PICTURES}\nvec3 ledLight;`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
      {
        // Discs in honeycomb order: every other row is shifted by half a disc.
        vec2 pitch = vec2(${PITCH}, ${(PITCH * Math.sqrt(3) / 2).toFixed(5)});
        vec2 q = vSheet / pitch; ledAt = q; float row = floor(q.y); q.x += 0.5 * mod(row, 2.0);
        vec2 cell = vec2(floor(q.x), row), inner = (fract(q) - 0.5) * vec2(1.0, 0.866);
        float width = max(length(dFdx(vSheet)), length(dFdy(vSheet))) / pitch.x; ledPixel = width;
        float far = smoothstep(0.20, 0.48, width);
        // By day the sun outshines the display, and more of the glass shows through.
        float dark = smoothstep(0.02, 0.45, uNight);
        float r = length(inner), disc = 1.0 - smoothstep(0.37 - width * 0.6, 0.37 + width * 0.6, r);
        float wire = 1.0 - smoothstep(0.035, 0.035 + width, abs(inner.y));
        // Each disc shows one colour. From afar they blend into the picture, so nothing shimmers.
        vec2 at = mix((cell + vec2(0.5 - 0.5 * mod(row, 2.0), 0.5)) * pitch, vSheet, far);
        float soft = 0.03 + 0.6 * width * pitch.x;
        vec3 light = ledScene(uShow.x, at, soft, uShow.w);
        if (uShow.z > 0.0) {
          float turned = mix(step(ledHash(cell + 7.0), uShow.z), uShow.z, far);
          light = mix(light, ledScene(uShow.y, at, soft, 0.0), turned);
        }
        // Discs and wires cover this much of the view on average.
        float cover = mix(max(disc * 0.96, wire * 0.75), 0.50, far), glare = clamp(dot(light, vec3(0.3, 0.6, 0.25)) * 1.6, 0.0, 1.0) * float(gl_FrontFacing);
        // Bright discs drown out what stands behind them.
        cover += (0.86 - cover) * glare * mix(0.25, 0.62, dark) * step(cover, 0.86);
        diffuseColor.rgb *= mix(mix(0.45, 1.0, disc) * mix(0.9, 1.08, ledHash(cell)) * mix(0.55, 1.0, smoothstep(0.10, 0.16, r)), 0.86, far);
        diffuseColor.a = cover;
        // The backs of the discs are dark. Strong light carries over the gaps, as it does in the eye.
        ledLight = light * (gl_FrontFacing ? mix(disc, 0.92, far) : 0.03) * mix(0.72, 1.30, dark);
      }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += ledLight;');
  };
  made.customProgramCacheKey = () => 'triton-media-mesh';
  return made;
}

/** Both sheets as one mesh, centred on the drum with y = 0 at the plaza. */
export function buildMediaMesh(): THREE.Mesh {
  const position: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [];
  for (const { from, to, r, low, high } of [VEIL, BLADE]) {
    const n = Math.round((to - from) / 0.071), first = position.length / 3;
    for (let i = 0; i <= n; i++) for (const h of [low, high]) {
      const a = from + (to - from) * i / n, x = Math.sin(a), z = Math.cos(a);
      position.push(x * (r + 0.09), h, z * (r + 0.09)); normal.push(x, 0, z); uv.push(a * RADIUS, h - VEIL.low);
    }
    for (let i = 0, k = first; i < n; i++, k += 2) index.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
  }
  const geometry = new THREE.BufferGeometry().setIndex(index);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(geometry, material());
  mesh.name = 'triton_media_mesh';
  mesh.onBeforeRender = direct;
  return mesh;
}

/** The light the display throws on the plaza and into the air. `groundAt` gives the height of the paving. */
export function buildDisplayLight(groundAt: (x: number, z: number) => number): THREE.Group {
  const group = new THREE.Group(), [cx, cz] = DRUM_CENTRE;
  group.name = 'triton_display_light';
  const centre = new THREE.Vector3(cx, DRUM_GRADE, cz);
  group.add(createDrumHalo(centre, { r: VEIL.r, low: VEIL.low, high: VEIL.high }, 33, 0.13, show.uWash, direct));

  // Rings of paving round the drum, closer together near its foot.
  const position: number[] = [], index: number[] = [], around = 96, rings = [12.3, 13.5, 15, 17, 19.5, 22.5, 26, 30, 35, 41, 48];
  rings.forEach((r) => {
    for (let i = 0; i < around; i++) {
      const a = i / around * Math.PI * 2, x = Math.sin(a) * r, z = Math.cos(a) * r;
      position.push(x, THREE.MathUtils.clamp(groundAt(cx + x, cz + z) - DRUM_GRADE, -4, 4) + 0.2, z);
    }
  });
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < around; i++) {
    const a = k * around + i, b = k * around + (i + 1) % around;
    index.push(a, a + around, b, b, a + around, b + around);
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setIndex(index);
  const pool = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    // Lit paving is its own colour times the light, so this multiplies what is already drawn.
    blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { fogColor: { value: new THREE.Color() }, fogNear: { value: 1 }, fogFar: { value: 1000 }, ...show, uTime: air.uTime, uNight: air.uNight },
    // By day there is nothing to see, so nothing is filled.
    vertexShader: 'uniform float uNight; varying vec3 vAt; varying float vDepth; void main() { vAt = position; vec4 v = modelViewMatrix * vec4(position, 1.0); vDepth = -v.z; gl_Position = uNight > 0.08 ? projectionMatrix * v : vec4(2.0, 2.0, 2.0, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform vec3 uWash[3]; uniform float uTime, uNight, fogNear, fogFar;
      varying vec3 vAt; varying float vDepth;
      void main() {
        float r = length(vAt.xz), away = max(0.05, r - ${VEIL.r.toFixed(1)}), a = atan(vAt.x, vAt.z);
        // Share of the sky above this spot that the sheet fills, for a wide sheet between two heights.
        float low = ${VEIL.low.toFixed(1)}, high = ${VEIL.high.toFixed(1)};
        float seen = 0.5 * (away / sqrt(away * away + low * low) - away / sqrt(away * away + high * high)) * sqrt(${VEIL.r.toFixed(1)} / r);
        seen *= 1.0 - smoothstep(24.0, 47.0, r);
        // The slot between the sheets, and the open side behind the drum, throw less.
        seen *= 1.0 - 0.45 * exp(-pow((a + 0.28) / 0.13, 2.0) * smoothstep(40.0, 14.0, r));
        float drift = 0.85 + 0.15 * sin(a * 5.0 + uTime * 0.5) * sin(r * 0.35 - uTime * 0.7);
        vec3 light = (uWash[0] * 0.45 + uWash[1] * 0.35 + uWash[2] * 0.20) * seen * drift;
        gl_FragColor = vec4(light * 34.0 * uNight * uNight * (1.0 - smoothstep(fogNear, fogFar, vDepth)), 0.0);
      }`,
  });
  const mesh = asLight(new THREE.Mesh(geometry, pool), 'light_pool');
  mesh.position.copy(centre);
  mesh.onBeforeRender = direct;
  group.add(mesh);
  return group;
}
