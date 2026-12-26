/**
 * The sky as one shared source of colour. The dome draws it, the sea reflects it and the fog fades into it,
 * so none of them can disagree at the horizon.
 */
import * as THREE from 'three';
import type { TimeOfDayLighting } from '../types/engine';
import { createSkyTable, fillSkyTable, rowElevation, SKY_HEIGHT, SKY_WIDTH, sunlight } from './atmosphere';
import { noiseTexture } from './noiseTexture';

const DEG = Math.PI / 180;
/** Refill the table once the sun has moved this far. */
const REFILL = 0.04 * DEG;
const table = createSkyTable();

function skyTexture(): THREE.DataTexture {
  const texture = new THREE.DataTexture(new Uint16Array(SKY_WIDTH * SKY_HEIGHT * 4), SKY_WIDTH, SKY_HEIGHT, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  return texture;
}

/** Uniforms for `SKY_GLSL`. Materials share these objects, so one update reaches all of them. */
export const skyUniforms = {
  uSkyAir: { value: skyTexture() },
  uSkyHaze: { value: skyTexture() },
  uSkyNoise: { value: null as THREE.Texture | null },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uSunDisc: { value: new THREE.Color() },
  uMoonDir: { value: new THREE.Vector3(0, 1, 0) },
  uMoonLight: { value: new THREE.Color() },
  uNight: { value: 0 },
  uNightTop: { value: new THREE.Color(0x07102a) },
  uNightHorizon: { value: new THREE.Color(0x1b2b50) },
  /** Sunlight on high cloud toward the sun, overhead and away from it. */
  uCloudSun: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color()] },
  uCloudShade: { value: new THREE.Color() },
  uCloudDrift: { value: 0 },
};

/** The lights as the standard materials see them, for shaders that do their own shading. */
export const lightUniforms = {
  uLightDir: { value: new THREE.Vector3(0, 1, 0) },
  uLight: { value: new THREE.Color() },
  uAmbient: { value: new THREE.Color() },
  /** What glitters on water: the sun until it sets, then the moon. */
  uGlintDir: { value: new THREE.Vector3(0, 1, 0) },
  uGlint: { value: new THREE.Color() },
};

const grey = new THREE.Color();

function updateLights(lighting: TimeOfDayLighting, elevation: number): void {
  const { uLightDir, uLight, uAmbient, uGlintDir, uGlint } = lightUniforms;
  uLightDir.value.fromArray(lighting.sunDirection);
  uLight.value.setHex(lighting.sunColor).multiplyScalar(lighting.sunIntensity / Math.PI);
  uAmbient.value.setHex(lighting.ambientSkyColor);
  uAmbient.value.lerp(grey.setScalar(uAmbient.value.r * 0.3 + uAmbient.value.g * 0.6 + uAmbient.value.b * 0.1), 0.35).multiplyScalar(lighting.ambientIntensity * 1.22 / Math.PI);
  const sun = THREE.MathUtils.smoothstep(elevation / DEG, -0.9, 0.5);
  if (elevation > -0.9 * DEG) {
    uGlintDir.value.copy(skyUniforms.uSunDir.value);
    uGlintDir.value.y = Math.max(uGlintDir.value.y, 0.002);
    uGlint.value.copy(skyUniforms.uSunDisc.value).multiplyScalar(sun * 0.09 * THREE.MathUtils.lerp(1.6, 0.9, THREE.MathUtils.smoothstep(elevation / DEG, 0, 14)));
  } else {
    uGlintDir.value.copy(skyUniforms.uMoonDir.value);
    uGlint.value.copy(skyUniforms.uMoonLight.value).multiplyScalar(0.10);
  }
}

/** Fog colour toward the sun, across it and away from it, then the sun's level direction. Read by every fogged material. */
const fogSky = new Float32Array(12);

/** How bright the average sky is drawn at each sun height, in degrees. Eyes adapt, so dusk falls more slowly than the light does. */
const BRIGHTNESS: ReadonlyArray<readonly [number, number]> = [
  [-18, 0], [-12, 0.002], [-9, 0.012], [-6, 0.04], [-4, 0.085], [-2, 0.14], [0, 0.185], [3, 0.215], [10, 0.26], [30, 0.34], [90, 0.35],
];
const SATURATION: ReadonlyArray<readonly [number, number]> = [[-12, 1.15], [-3, 1.42], [0, 1.5], [5, 1.4], [14, 1.12], [30, 1.06], [90, 1.06]];

function curve(points: ReadonlyArray<readonly [number, number]>, x: number): number {
  let i = 0;
  while (i < points.length - 2 && x > points[i + 1][0]) i++;
  const [x0, y0] = points[i], [x1, y1] = points[i + 1], t = THREE.MathUtils.clamp((x - x0) / (x1 - x0), 0, 1);
  return y0 + (y1 - y0) * t;
}

let filledFor = NaN;
/** The next table, computed a few rows a frame so that no frame waits for all of it. */
let next = NaN, nextRow = 0;
const ROWS_PER_FRAME = 6;
let exposure = 1;
const scratch: [number, number, number] = [0, 0, 0];

function saturate(rgb: ArrayLike<number>, at: number, amount: number, gain: number, out: { r: number; g: number; b: number }): void {
  const grey = rgb[at] * 0.2126 + rgb[at + 1] * 0.7152 + rgb[at + 2] * 0.0722;
  // A hard floor at zero would draw a line across the sky where blue runs out.
  const soft = (channel: number): number => {
    const x = grey + (rgb[at + channel] - grey) * amount;
    return 0.5 * (x + Math.sqrt(x * x + 0.05 * grey * grey)) * gain;
  };
  out.r = soft(0);
  out.g = soft(1);
  out.b = soft(2);
}

/** Turns the finished table into the colours on screen. */
function publish(elevation: number): void {
  const degrees = elevation / DEG;
  let total = 0;
  const cells = SKY_WIDTH * SKY_HEIGHT;
  for (let i = 0; i < cells; i++) total += table.air[i * 4] * 0.21 + table.air[i * 4 + 1] * 0.72 + table.air[i * 4 + 2] * 0.07;
  exposure = curve(BRIGHTNESS, degrees) / Math.max(total / cells, 1e-9);
  const amount = curve(SATURATION, degrees), colour = { r: 0, g: 0, b: 0 };
  for (const [source, texture] of [[table.air, skyUniforms.uSkyAir.value], [table.haze, skyUniforms.uSkyHaze.value]] as const) {
    const data = texture.image.data as Uint16Array;
    for (let i = 0; i < cells * 4; i += 4) {
      saturate(source, i, amount, exposure, colour);
      data[i] = THREE.DataUtils.toHalfFloat(Math.min(colour.r, 6e4));
      data[i + 1] = THREE.DataUtils.toHalfFloat(Math.min(colour.g, 6e4));
      data[i + 2] = THREE.DataUtils.toHalfFloat(Math.min(colour.b, 6e4));
    }
    texture.needsUpdate = true;
  }

  const disc = skyUniforms.uSunDisc.value;
  sunlight(0.05, Math.sin(Math.max(elevation, 0.4 * DEG)), scratch);
  // The disc keeps its hue as it reddens instead of fading out, as an exposure that follows the eye would show it.
  const peak = Math.max(...scratch, 1e-9);
  disc.setRGB(scratch[0] / peak, scratch[1] / peak, scratch[2] / peak).multiplyScalar(2.8 + 16.2 * THREE.MathUtils.smoothstep(degrees, 0, 14));

  // Cloud to the west still sees the sun after cloud to the east has lost it.
  skyUniforms.uCloudSun.value.forEach((light, i) => {
    // High ice keeps its colour a while after the sun has gone from the sea.
    const linger = 1.5 * THREE.MathUtils.smoothstep(-degrees, 0, 3);
    sunlight(6.5, Math.sin(elevation + ([0.5, -0.35, -1.3][i] + linger) * DEG), scratch);
    saturate(scratch, 0, 1.1, 1, light);
    light.multiplyScalar(Math.min(exposure * 0.095, 5.5) * curve([[-7, 0], [-5.2, 0.3], [-3.4, 1.1], [-1, 1], [6, 0.9], [20, 1], [90, 1]], degrees));
  });
  const row = Math.round(SKY_HEIGHT * 0.62) * SKY_WIDTH + (SKY_WIDTH >> 1);
  saturate(table.air, row * 4, amount * 0.8, exposure, skyUniforms.uCloudShade.value);
}

/** Clear-sky colour just above the horizon, by bearing from the sun. */
function horizonColour(bearing: number, out: THREE.Color): THREE.Color {
  const column = bearing / Math.PI * (SKY_WIDTH - 1), amount = curve(SATURATION, filledFor / DEG);
  out.setRGB(0, 0, 0);
  let weight = 0;
  for (let row = 2; row < SKY_HEIGHT && rowElevation(row) < 5 * DEG; row++) {
    const at = (row * SKY_WIDTH + Math.floor(column)) * 4, next = column % 1 ? at + 4 : at, t = column % 1;
    const cos = Math.cos(rowElevation(row) - filledFor) * Math.cos(bearing);
    for (let c = 0; c < 3; c++) {
      const haze = (table.haze[at + c] * (1 - t) + table.haze[next + c] * t) * hazePhase(cos) * 0.5;
      scratch[c] = table.air[at + c] * (1 - t) + table.air[next + c] * t + haze;
    }
    out.r += scratch[0]; out.g += scratch[1]; out.b += scratch[2];
    weight++;
  }
  saturate([out.r, out.g, out.b], 0, amount, exposure / weight, out);
  const night = skyUniforms.uNight.value, dark = skyUniforms.uNightHorizon.value;
  out.r += dark.r * night; out.g += dark.g * night; out.b += dark.b * night;
  return out;
}

function hazePhase(cos: number): number {
  const g = 0.78;
  return 3 / (8 * Math.PI) * (1 - g * g) * (1 + cos * cos) / ((2 + g * g) * (1 + g * g - 2 * g * cos) ** 1.5);
}

const colour = new THREE.Color();

/** Brings every sky uniform up to date. Cheap when the sun has barely moved, so both the dome and the lights may call it. */
export function updateSky(lighting: TimeOfDayLighting): void {
  skyUniforms.uSkyNoise.value ??= noiseTexture();
  const [x, y, z] = lighting.solarDirection;
  skyUniforms.uSunDir.value.set(x, y, z);
  skyUniforms.uMoonDir.value.fromArray(lighting.moonDirection);
  const elevation = Math.asin(THREE.MathUtils.clamp(y, -1, 1));
  skyUniforms.uNight.value = 1 - THREE.MathUtils.smoothstep(elevation / DEG, -11, -1.5);
  const moonUp = THREE.MathUtils.smoothstep(lighting.moonDirection[1], -0.02, 0.1);
  skyUniforms.uMoonLight.value.setRGB(0.62, 0.76, 1).multiplyScalar(moonUp * skyUniforms.uNight.value);
  // Clouds cross the sky over hours, so the clock moves them and no separate timer is needed.
  skyUniforms.uCloudDrift.value = lighting.hour;
  const behind = Math.abs(elevation - filledFor);
  if (!(behind < 0.5 * DEG)) {
    fillSkyTable(table, elevation);
    publish(elevation);
    filledFor = elevation;
    next = NaN;
  } else if (behind >= REFILL || !Number.isNaN(next)) {
    if (Number.isNaN(next)) { next = elevation; nextRow = 0; }
    fillSkyTable(table, next, nextRow, Math.min(nextRow + ROWS_PER_FRAME, SKY_HEIGHT));
    nextRow += ROWS_PER_FRAME;
    if (nextRow >= SKY_HEIGHT) {
      publish(next);
      filledFor = next;
      next = NaN;
    }
  }
  updateLights(lighting, elevation);
  for (let i = 0; i < 3; i++) horizonColour([0.12, 0.5, 1][i] * Math.PI, colour).toArray(fogSky, i * 3);
  const flat = Math.hypot(x, z) || 1;
  fogSky.set([x / flat, 0, z / flat], 9);
}

/** Fog colour across the sun, for anything that wants a single value. */
export function sideFogColour(out: THREE.Color): THREE.Color {
  return out.fromArray(fogSky, 3);
}

/** `skyClear(dir)` is the bare sky, `skyClouds(dir, colour, blur)` lays the clouds over it. */
export const SKY_GLSL = /* glsl */ `
  uniform sampler2D uSkyAir, uSkyHaze, uSkyNoise;
  uniform vec3 uSunDir, uSunDisc, uMoonDir, uMoonLight, uNightTop, uNightHorizon, uCloudShade;
  uniform vec3 uCloudSun[3];
  uniform float uNight, uCloudDrift;

  vec3 skyClear(vec3 dir) {
    float up = max(dir.y, 0.0);
    vec2 flatDir = normalize(dir.xz + vec2(1e-5, 0.0)), flatSun = normalize(uSunDir.xz);
    float bearing = acos(clamp(dot(flatDir, flatSun), -1.0, 1.0)) / 3.14159265;
    float row = sqrt(asin(min(up, 1.0)) / 1.5707963);
    vec2 uv = (vec2(bearing, row) * vec2(${SKY_WIDTH - 1}.0, ${SKY_HEIGHT - 1}.0) + 0.5) / vec2(${SKY_WIDTH}.0, ${SKY_HEIGHT}.0);
    float c = dot(vec3(dir.x, up, dir.z), uSunDir);
    const float g = 0.78;
    float phase = 0.119366 * (1.0 - g * g) * (1.0 + c * c) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * c, 1.5));
    vec3 night = mix(uNightHorizon, uNightTop, pow(up, 0.45));
    night += uMoonLight * (0.05 * pow(max(dot(dir, uMoonDir), 0.0), 12.0) + 0.12 * pow(max(dot(dir, uMoonDir), 0.0), 220.0));
    return texture2D(uSkyAir, uv).rgb + texture2D(uSkyHaze, uv).rgb * phase * 0.5 + night * uNight;
  }

  vec3 skyClouds(vec3 dir, vec3 sky, float blur) {
    if (dir.y < 0.004) return sky;
    vec2 flatDir = dir.xz / (dir.y + 0.10);
    vec2 drift = vec2(uCloudDrift * 0.021, uCloudDrift * 0.013);
    float facing = dot(normalize(dir.xz + vec2(1e-5, 0.0)), normalize(uSunDir.xz)) * (1.0 - 0.6 * dir.y);
    vec3 sun = facing > 0.0 ? mix(uCloudSun[1], uCloudSun[0], facing) : mix(uCloudSun[1], uCloudSun[2], -facing);
    float c = max(dot(dir, uSunDir), 0.0);
    float glare = 0.5 + 0.6 * pow(c, 6.0) + 0.7 * pow(c, 60.0);
    // Far cloud sinks into the haze.
    float fade = smoothstep(0.012, 0.13, dir.y);
    vec3 moon = uMoonLight * (0.018 + 0.12 * pow(max(dot(dir, uMoonDir), 0.0), 24.0));

    // High ice cloud, combed out by the wind into long strands with soft heads.
    vec2 p = mat2(0.82, 0.57, -0.57, 0.82) * flatDir * 0.055 + drift;
    float veil = texture2D(uSkyNoise, p * vec2(0.7, 0.9) + 0.13, blur).r;
    // Fallen ice trails off in long curves, finer along the strand than across it.
    p.y += 0.09 * sin(p.x * 3.1 + 0.8) + (texture2D(uSkyNoise, p * 0.31, blur).r - 0.5) * 0.16;
    float fibre = texture2D(uSkyNoise, p * vec2(0.36, 3.1), blur).r * 0.42 + texture2D(uSkyNoise, p * vec2(0.8, 8.3) + 0.37, blur).r * 0.34
      + texture2D(uSkyNoise, p * vec2(1.7, 19.0) + 0.11, blur).r * 0.24;
    float body = texture2D(uSkyNoise, p * vec2(1.1, 1.9) + 0.71, blur).r;
    float cirrus = smoothstep(0.42, 0.74, veil) * smoothstep(0.36, 0.78, fibre * 0.62 + body * 0.48);
    cirrus = (cirrus + 0.10 * smoothstep(0.40, 0.70, veil)) * fade;
    sky = mix(sky, uCloudShade * 0.6 + sun * glare + moon, min(cirrus * 0.85, 0.9));

    // A lower deck of rippled puffs, in banks with clear sky between them.
    vec2 q = flatDir * 0.15 + drift * 1.9 + vec2(0.31, 0.74);
    float bank = smoothstep(0.53, 0.72, texture2D(uSkyNoise, q * 0.21, blur).r + 0.10 * texture2D(uSkyNoise, q * 0.9, blur).r - 0.05);
    if (bank > 0.10) {
      q += (texture2D(uSkyNoise, q * 1.3, blur).rg - 0.5) * 0.05;
      vec2 toSun = uSunDir.xz * 0.013;
      vec4 puff = texture2D(uSkyNoise, q, blur), lit = texture2D(uSkyNoise, q + toSun, blur);
      float mass = puff.b * 0.75 + texture2D(uSkyNoise, q * 3.1, blur).r * 0.42;
      float ahead = lit.b * 0.75 + texture2D(uSkyNoise, (q + toSun) * 3.1, blur).r * 0.42;
      float thick = smoothstep(0.98 - bank * 0.62, 1.12 - bank * 0.30, mass);
      float shade = smoothstep(0.98 - bank * 0.62, 1.20 - bank * 0.30, ahead);
      // Thin rims pass the light on, thick middles keep it. A high sun lights the whole deck.
      float through = exp(-2.4 * shade) * 1.25 + 0.16 + 0.55 * smoothstep(0.25, 0.8, uSunDir.y);
      float cover = thick * fade * smoothstep(0.10, 0.28, bank) * (0.72 + 0.2 * thick);
      sky = mix(sky, uCloudShade * mix(0.8, 0.5, thick) + sun * through * (glare + 0.25) + moon, cover);
    }
    return sky;
  }
`;

// ---- Fog that takes the colour of the sky behind it ----

const { ShaderChunk, ShaderLib } = THREE;
for (const { uniforms } of Object.values(ShaderLib)) {
  // Uniform cloning copies typed arrays by reference, so every material reads this one array.
  if ('fogColor' in uniforms) uniforms.fogSky = { value: fogSky };
}
ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n  varying vec3 vFogView;\n#endif';
ShaderChunk.fog_vertex = '#ifdef USE_FOG\n  vFogView = mvPosition.xyz;\n#endif';
ShaderChunk.fog_pars_fragment = /* glsl */ `#ifdef USE_FOG
  uniform vec3 fogColor;
  uniform vec3 fogSky[4];
  varying vec3 vFogView;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear, fogFar;
  #endif
#endif`;
ShaderChunk.fog_fragment = /* glsl */ `#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogView.z * vFogView.z);
  #else
    float fogFactor = smoothstep(fogNear, fogFar, -vFogView.z);
  #endif
  float fogFacing = dot(normalize((vec4(vFogView, 0.0) * viewMatrix).xz + 1e-5), fogSky[3].xz);
  vec3 fogTint = fogFacing > 0.0 ? mix(fogSky[1], fogSky[0], fogFacing * fogFacing) : mix(fogSky[1], fogSky[2], -fogFacing);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogTint, fogFactor);
#endif`;
