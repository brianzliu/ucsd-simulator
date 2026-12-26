/**
 * The Triton hand sign: the thumb holds down the ring finger and the other three stand up like a trident. The skeleton moves
 * all fingers as one, so the vertex shader folds the ring finger alone, found by its place between the knuckles.
 */
import type { Body } from './body';
import { peopleAssets } from './assets';

/** Free row of the bone texture under the uniform. */
const ROW = 12;

export const TRIDENT_VERTEX = /* glsl */ `
  vec4 ringA = texelFetch(boneTexture, ivec2(0, ${ROW}), 0);
  if (ringA.w > 0.0 && transformed.x < 0.0) {
    vec3 across = texelFetch(boneTexture, ivec2(1, ${ROW}), 0).xyz, along = texelFetch(boneTexture, ivec2(2, ${ROW}), 0).xyz;
    vec3 rel = transformed - ringA.xyz;
    float wide = dot(across, across), f = dot(rel, across) / wide;
    vec3 knuckle = across * f, off = rel - knuckle;
    float d = dot(off, along);
    // The fingers spread towards their tips.
    if (f > 0.5 && f < 0.83 + d * 2.4 && d > 0.004 && d < 0.13 && dot(off, off) < 0.02) {
      vec3 palm = -normalize(cross(across, along));
      float h = dot(off, palm), first = 1.15 * ringA.w, second = 1.25 * ringA.w, L = 0.042;
      vec2 q = d < L ? mat2(cos(first), sin(first), -sin(first), cos(first)) * vec2(d, h)
        : L * vec2(cos(first), sin(first)) + mat2(cos(first + second), sin(first + second), -sin(first + second), cos(first + second)) * vec2(d - L, h);
      transformed = ringA.xyz + knuckle + along * q.x + palm * q.y;
    }
  }
`;

/** Folds the ring finger of the right hand by `amount`, from 0 to 1. */
export function foldRing(body: Body, amount: number): void {
  const data = body.mesh.skeleton.boneTexture!.image.data as Float32Array, at = ROW * 16 * 4;
  if (data[at + 3] === amount) return;
  const { indexR: a, littleR: b } = body.template.knuckles, { joint } = body.frame, { boneIndex } = peopleAssets();
  const from = boneIndex.fingersR * 3, to = boneIndex.fingerTipsR * 3, d = [0, 1, 2].map((i) => joint[to + i] - joint[from + i]), w = [0, 1, 2].map((i) => b[i] - a[i]);
  // Along the fingers and square to the knuckles.
  const k = (d[0] * w[0] + d[1] * w[1] + d[2] * w[2]) / (w[0] ** 2 + w[1] ** 2 + w[2] ** 2), e = d.map((v, i) => v - w[i] * k), l = Math.hypot(e[0], e[1], e[2]);
  data.set([...a, amount, ...w, 0, e[0] / l, e[1] / l, e[2] / l, 0], at);
  body.mesh.skeleton.boneTexture!.needsUpdate = true;
}
