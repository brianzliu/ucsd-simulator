/**
 * Sports uniforms, painted on the clothes by the shared people shader: number and team name, sleeves cut to length, shorts
 * over leggings, side stripes and socks. The numbers a uniform needs sit in a free row of the bone texture.
 */
import * as THREE from 'three';
import { peopleAssets } from './assets';
import type { Body } from './body';

/** First free row of the bone texture after the tints and the skull. */
const ROW = 11;

export interface Uniform {
  /** Across the chest. One of `WORDS`, or nothing. */
  word?: string;
  number?: number;
  top: number; trim: number; bottom: number;
  /** Colour of the number and name. */
  ink: number;
  /** Length of the sleeves in metres from the shoulder. 0 leaves the arms bare. */
  sleeve?: number;
  /** An undershirt shows below the sleeve in this colour. Otherwise bare skin does. */
  under?: number;
  /** Shorts for bodies that wear leggings; false keeps long trousers. */
  shorts?: boolean;
  socks?: number; kneeSocks?: boolean;
  /** Thin stripes down the shirt and trousers, or the broad ones of a referee. */
  stripes?: 'pin' | 'referee';
}

export const WORDS = ['UC SAN DIEGO', 'TRITONS', 'USC', 'IRVINE', 'LONG BEACH', 'FULLERTON'];
const WIDTH = 1024, HEIGHT = 1024, CELL = 102, DIGITS = 176, WORD = 128;

let atlas: THREE.CanvasTexture | null = null;
/** Digits on top and names below: red is the figure, green adds its outline. */
export function lettering(): THREE.Texture {
  if (atlas) return atlas;
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!;
  canvas.width = WIDTH; canvas.height = HEIGHT;
  c.fillStyle = '#000'; c.fillRect(0, 0, WIDTH, HEIGHT);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const write = (text: string, x: number, y: number, size: number, wide: number, line: number): void => {
    c.font = `900 ${size}px "Arial Narrow", "Avenir Next Condensed", "Roboto Condensed", Arial, sans-serif`;
    const k = Math.min(1.25, wide / c.measureText(text).width);
    c.save(); c.translate(x, y); c.scale(k, 1);
    c.lineWidth = line; c.strokeStyle = '#00ff00'; c.strokeText(text, 0, 0);
    c.fillStyle = '#ffff00'; c.fillText(text, 0, 0);
    c.restore();
  };
  for (let i = 0; i < 10; i++) write(String(i), (i + 0.5) * CELL, DIGITS / 2 + 8, 196, 74, 18);
  WORDS.forEach((word, i) => write(word, WIDTH / 2, DIGITS + (i + 0.5) * WORD + 4, 118, Math.min(960, word.length * 118), 14));
  atlas = new THREE.CanvasTexture(canvas);
  atlas.flipY = false;
  atlas.anisotropy = 4;
  return atlas;
}

export const UNIFORM_VERTEX_PARS = /* glsl */ `
varying vec3 vRest;
varying float vArm;
flat varying float vKit;
`;
export const UNIFORM_VERTEX = /* glsl */ `
  vKit = texelFetch(boneTexture, ivec2(0, ${ROW}), 0).x;
  vRest = position;
  vArm = 0.0;
  if (vKit > 0.5) for (int i = 0; i < 4; i++) {
    float b = skinIndex[i];
    if ((b > 11.5 && b < 17.5) || (b > 22.5 && b < 28.5)) vArm += skinWeight[i];
  }
`;
export const UNIFORM_PARS = /* glsl */ `
varying vec3 vRest;
varying float vArm;
flat varying float vKit;
uniform highp sampler2D boneTexture;
uniform sampler2D uLettering;
vec4 kit(int i) { return texelFetch(boneTexture, ivec2(i, ${ROW}), 0); }
/** p runs from 0 to 1 across the box. */
vec2 letterAt(vec2 p, vec4 cell, float lod) {
  if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return vec2(0.0);
  return textureLod(uLettering, (cell.xy + p * cell.zw) / vec2(${WIDTH}.0, ${HEIGHT}.0), lod).rg;
}
vec2 numberAt(vec2 p, float number, float height, float lod) {
  float wide = height * ${(CELL / DIGITS).toFixed(4)} * 0.92;
  float tens = floor(number / 10.0), ones = mod(number, 10.0), y = 0.5 - p.y / height;
  if (tens < 0.5) return letterAt(vec2(p.x / wide + 0.5, y), vec4(ones * ${CELL}.0, 0.0, ${CELL}.0, ${DIGITS}.0), lod);
  return letterAt(vec2(p.x / wide + 1.0, y), vec4(tens * ${CELL}.0, 0.0, ${CELL}.0, ${DIGITS}.0), lod)
    + letterAt(vec2(p.x / wide, y), vec4(ones * ${CELL}.0, 0.0, ${CELL}.0, ${DIGITS}.0), lod);
}
/** Colour of the uniform at this point of the body, or the colour it already had. */
vec3 uniformAt(vec3 was, vec4 texel) {
  vec4 a = kit(0), top = kit(1), trim = kit(2), bottom = kit(3), sock = kit(4), skin = kit(5), arm = kit(6), marks = kit(7), ink = kit(8), shades = kit(9);
  vec3 p = vRest;
  float side = abs(p.x), aa = max(fwidth(p.y) + fwidth(p.x), 1e-4);
  float light = dot(texel.rgb, vec3(0.3, 0.6, 0.1));
  if (vPart == 5.0) {
    float shade = texel.a < 0.9 ? 1.0 : clamp(light / shades.x, 0.74, 1.1), along = dot(vec2(side, p.y) - arm.xy, arm.zw);
    vec3 c = top.rgb;
    float edge = top.a < 0.01 ? smoothstep(0.42, 0.42 + fwidth(vArm) + 0.01, vArm) : vArm > 0.5 ? smoothstep(top.a - aa, top.a + aa, along) : 0.0;
    if (ink.a > 0.0) c = mix(c, trim.rgb, smoothstep(0.44, 0.47, abs(fract(p.x / ink.a) - 0.5)) * 0.85);
    else if (ink.a < 0.0) c = mix(c, trim.rgb, step(0.5, fract(p.x / -ink.a + 0.25)));
    else {
      // Panels under the arms, down to the hem.
      float panel = 1.0 - smoothstep(0.03, 0.03 + aa, abs(p.z - marks.w));
      if (vArm < 0.4 && side > arm.x * 0.6) c = mix(c, trim.rgb, panel * step(p.y, arm.y - 0.1));
    }
    // A band round the end of the sleeve, or round the armhole.
    float band = top.a < 0.01 ? step(0.24, vArm) : vArm > 0.5 ? step(top.a - 0.022, along) : 0.0;
    c = mix(c, trim.rgb, band);
    bool front = p.z > marks.w;
    float lod = log2(max(1.0, fwidth(p.x) * 900.0)), torso = marks.x - marks.y;
    vec2 q = vec2(front ? p.x : -p.x, p.y - marks.y);
    if (vArm < 0.3) {
      vec2 l = vec2(0.0);
      if (front) {
        if (a.z > 0.5) l += letterAt(vec2(q.x / (torso * 0.62) + 0.5, 0.5 - (q.y - torso * 0.68) / (torso * 0.115)), vec4(0.0, ${DIGITS}.0 + (a.z - 1.0) * ${WORD}.0, ${WIDTH}.0, ${WORD}.0), lod);
        if (a.y >= 0.0) l += numberAt(q - vec2(0.0, torso * (a.z > 0.5 ? 0.45 : 0.56)), a.y, torso * 0.29, lod);
      } else if (a.y >= 0.0) l += numberAt(q - vec2(0.0, torso * 0.55), a.y, torso * 0.4, lod);
      c = mix(mix(c, trim.rgb, min(l.g, 1.0) * a.w), ink.rgb, min(l.r, 1.0));
    }
    vec3 below = sock.a > 0.5 ? kit(10).rgb : skin.rgb;
    return min(mix(c, below, edge) * shade, vec3(0.82));
  }
  if (vPart == 7.0) {
    float shade = clamp(light / shades.y, 0.74, 1.1);
    vec3 c = bottom.rgb;
    if (ink.a > 0.0) c = mix(c, trim.rgb, smoothstep(0.44, 0.47, abs(fract(p.x / ink.a) - 0.5)) * 0.85);
    float down = clamp((marks.y - p.y) / 0.45, 0.0, 1.0), middle = marks.z;
    // The stripe follows the outside of the leg, which slants outwards on the way down.
    float outer = side - (middle + down * 0.04), seam = 1.0 - smoothstep(0.016, 0.016 + aa, abs(p.z - marks.w * 0.5 - 0.01));
    if (outer > 0.04 && ink.a >= 0.0) c = mix(c, trim.rgb, seam);
    if (p.y > marks.y + 0.03 && trim.a <= 0.0) c = mix(c, trim.rgb, 0.9);
    if (trim.a > 0.0) {
      c = mix(c, trim.rgb, 1.0 - smoothstep(trim.a + 0.012, trim.a + 0.012 + aa, p.y));
      vec3 leg = mix(skin.rgb, sock.rgb, 1.0 - smoothstep(bottom.a, bottom.a + aa, p.y));
      c = mix(leg, c, smoothstep(trim.a - aa, trim.a, p.y));
    }
    return min(c * shade, vec3(0.82));
  }
  if (vPart == 8.0 && p.y > shades.w + 0.035) return sock.rgb * 0.9;
  if (vPart == 0.0 && p.y < bottom.a && trim.a > 0.0) return sock.rgb * 0.9;
  return was;
}
`;

const colour = new THREE.Color();
const linear = (hex: number): [number, number, number] => { colour.setHex(hex); return [colour.r, colour.g, colour.b]; };

export function wearUniform(body: Body, uniform: Uniform): void {
  const { layers } = body.template, assets = peopleAssets(), { joint } = body.frame;
  const data = body.mesh.skeleton.boneTexture!.image.data as Float32Array;
  const at = (name: string, axis: number): number => joint[assets.boneIndex[name] * 3 + axis];
  const put = (i: number, ...values: number[]): void => { data.set(values, (ROW * 16 + i) * 4); };
  const mean = (part: 'top' | 'bottom'): number => { const [r, g, b] = assets.layerMean(layers[part] ?? ''); return r * 0.3 + g * 0.6 + b * 0.1; };
  const skin = assets.layerMean(layers.skin ?? ''), tint = 9 * 16 * 4;
  const { word, number = -1, top, trim, bottom, ink, sleeve = 0, under, shorts = true, socks = 0xf0efe9, kneeSocks = false, stripes } = uniform;
  const ax = at('forearmL', 0) - at('upperArmL', 0), ay = at('forearmL', 1) - at('upperArmL', 1), l = Math.hypot(ax, ay), knee = at('calfL', 1), ankle = at('footL', 1);
  // Real shorts keep their own hem.
  const own = layers.bottom === 'shorts' || layers.bottom === 'denim_shorts';
  put(0, 1, number, word ? WORDS.indexOf(word) + 1 : 0, ink === trim ? 0 : 1);
  put(1, ...linear(top), sleeve);
  put(2, ...linear(trim), shorts ? (own ? 0.001 : knee + 0.09) : 0);
  put(3, ...linear(bottom), kneeSocks ? knee - 0.06 : ankle + 0.13);
  put(4, ...linear(socks), under === undefined ? 0 : 1);
  put(5, skin[0] * data[tint] * 0.92, skin[1] * data[tint + 1] * 0.88, skin[2] * data[tint + 2] * 0.86, 0);
  put(6, at('upperArmL', 0), at('upperArmL', 1), ax / l, ay / l);
  put(7, at('neck', 1), at('hips', 1), at('thighL', 0), at('ribs', 2));
  put(8, ...linear(ink), stripes === 'pin' ? 0.042 : stripes === 'referee' ? -0.075 : 0);
  put(9, Math.max(0.04, mean('top')), Math.max(0.04, mean('bottom')), knee, ankle);
  put(10, ...linear(under ?? 0), 0);
  body.mesh.skeleton.boneTexture!.needsUpdate = true;
}
