import * as THREE from 'three';
import { letGo } from './letGo';
import { phoneTexture } from './phoneTextures';
import { fetchImage } from './download';

/**
 * Sharp detail for soft ground: grass, bark mulch, leaf litter, dry grass, decomposed granite and sandstone.
 *
 * Six CC0 scans (scripts/build_ground_textures.py) sit in one texture array. They are sampled on a triangular
 * lattice whose every cell takes its own random offset and rotation, so no tile shows from any height, while
 * mipmaps and anisotropic filtering keep the ground crisp up close and calm at a distance. A layer holds only
 * relief, brightness and a red to green balance. Colours come from the caller.
 */
export const GROUND_LAYERS = { lawn: 0, mulch: 1, duff: 2, dry: 3, gravel: 4, rock: 5 } as const;

const SIZE = 1024;
const DEPTH = 6;

/** Shared by every ground material, so the texture may arrive after they compile. */
export const groundDetailUniforms = { uGroundDetail: { value: neutral() as THREE.Texture } };

function neutral(): THREE.DataArrayTexture {
  const flat = new Uint8Array(DEPTH * 4);
  for (let i = 0; i < DEPTH; i++) flat.set([147, 128, 128, 128], i * 4);
  const texture = new THREE.DataArrayTexture(flat, 1, 1, DEPTH);
  texture.needsUpdate = true;
  return texture;
}

let loading: Promise<void> | undefined;

/** Loads the scans once. Ground materials show plain colours until it settles. */
export function loadGroundDetail(): Promise<void> {
  if (typeof document === 'undefined') return Promise.resolve();
  const packed = phoneTexture('ground');
  if (packed) { groundDetailUniforms.uGroundDetail.value = packed; return Promise.resolve(); }
  loading ??= (async () => {
    const [surface, chroma] = await Promise.all([fetchImage('/textures/ground/surface.webp'), fetchImage('/textures/ground/chroma.webp')]);
    const canvas = document.createElement('canvas');
    canvas.width = SIZE * 2;
    canvas.height = SIZE;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const data = new Uint8Array(SIZE * SIZE * 4 * DEPTH);
    for (let layer = 0; layer < DEPTH; layer++) {
      ctx.drawImage(surface, 0, layer * SIZE, SIZE, SIZE, 0, 0, SIZE, SIZE);
      const texels = ctx.getImageData(0, 0, SIZE, SIZE).data;
      ctx.drawImage(chroma, 0, Math.floor(layer / 3) * SIZE, SIZE, SIZE, SIZE, 0, SIZE, SIZE);
      const balance = ctx.getImageData(SIZE, 0, SIZE, SIZE).data;
      for (let i = 3, c = layer % 3; i < texels.length; i += 4, c += 4) texels[i] = balance[c];
      data.set(texels, layer * SIZE * SIZE * 4);
    }
    const texture = new THREE.DataArrayTexture(data, SIZE, SIZE, DEPTH);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    // The pixels live on the GPU after the first upload.
    texture.onUpdate = () => { letGo(data); (texture.image as unknown as { data: null }).data = null; texture.onUpdate = null!; };
    groundDetailUniforms.uGroundDetail.value = texture;
  })().catch((error) => console.warn('Ground detail textures are missing:', error));
  return loading;
}

/** Noise shared by the ground, the grass blades and the authored lawns. Coordinates are world metres. */
export const GROUND_NOISE_GLSL = /* glsl */ `
  float gdHash(vec2 p) {
    p = fract(p * vec2(0.1031, 0.1030));
    p += dot(p, p.yx + 33.33);
    return fract((p.x + p.y) * p.x);
  }
  float gdNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
    return mix(mix(gdHash(i), gdHash(i + vec2(1.0, 0.0)), u.x),
               mix(gdHash(i + vec2(0.0, 1.0)), gdHash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float gdFbm(vec2 p) {
    mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);
    float a = gdNoise(p); p = turn * p * 2.03 + 17.13;
    float b = gdNoise(p); p = turn * p * 2.03 + 17.13;
    return a * 0.57 + b * 0.29 + gdNoise(p) * 0.14;
  }
  vec3 gdLinear(vec3 srgb) { return pow(srgb, vec3(2.2)); }

  /** Mean lawn colour: watered drifts, dry patches and wear. \`green\` is the aerial greenness, 0.5 on average. */
  vec3 gdLawnTint(vec2 p, float green) {
    float drift = gdFbm(p * 0.16 + 5.2);
    float broad = gdFbm(p * 0.031 + 1.7);
    vec3 col = mix(gdLinear(vec3(0.275, 0.345, 0.155)), gdLinear(vec3(0.395, 0.455, 0.22)), smoothstep(0.25, 0.75, drift));
    float dry = smoothstep(0.52, 0.85, broad + (0.5 - green) * 0.7) * smoothstep(0.3, 0.7, gdNoise(p * 0.9 + 3.0));
    return mix(col, gdLinear(vec3(0.53, 0.50, 0.27)), dry * 0.55);
  }
`;

/** \`gdSample\` returns brightness (mean 1), relief x and z, and the red to green balance (mean 0.5). */
export const GROUND_DETAIL_GLSL = /* glsl */ `
  uniform highp sampler2DArray uGroundDetail;
  ${GROUND_NOISE_GLSL}
  vec4 gdTap(vec2 uv, vec2 dx, vec2 dy, vec2 cell, float layer) {
    float a = gdHash(cell + 7.7) * 6.2832, c = cos(a), s = sin(a);
    mat2 turn = mat2(c, s, -s, c);
    vec2 shift = vec2(gdHash(cell + 1.3), gdHash(cell + 41.9));
    vec4 t = textureGrad(uGroundDetail, vec3(turn * uv + shift, layer), turn * dx, turn * dy);
    return vec4(3.0 * t.x * t.x, vec2(t.y * 2.0 - 1.0, 1.0 - t.z * 2.0) * turn, t.w);
  }
  vec4 gdSample(vec2 p, vec2 dx, vec2 dy, float layer, float metres) {
    vec2 uv = p / metres;
    dx /= metres; dy /= metres;
    vec2 skew = vec2(uv.x - 0.57735 * uv.y, 1.1547 * uv.y) * 1.9;
    vec2 base = floor(skew), f = fract(skew);
    float z = 1.0 - f.x - f.y, s = step(0.0, -z), k = 2.0 * s - 1.0;
    vec3 w = vec3(-z * k, s - f.y * k, s - f.x * k);
    w = pow(max(w, 0.0), vec3(6.0));
    w /= w.x + w.y + w.z;
    vec4 sum = vec4(0.0);
    float total = 0.0;
    if (w.x > 0.06) { sum += w.x * gdTap(uv, dx, dy, base + s, layer); total += w.x; }
    if (w.y > 0.06) { sum += w.y * gdTap(uv, dx, dy, base + vec2(s, 1.0 - s), layer); total += w.y; }
    if (w.z > 0.06) { sum += w.z * gdTap(uv, dx, dy, base + vec2(1.0 - s, s), layer); total += w.z; }
    return sum / total;
  }
`;
