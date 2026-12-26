import * as THREE from 'three';
import { GROUND_DETAIL_GLSL, GROUND_LAYERS, groundDetailUniforms } from './groundDetail';

/**
 * Non-repeating surface shading in world space for ground-like materials (lawns, paving, asphalt walks,
 * earth). It replaces tiled canvas bitmaps, whose repeat reads as a grid from any distance. The pattern
 * is computed from world position, so two surfaces never share a tile and adjoining meshes line up.
 *
 * The material's `color` is kept as the mean colour; the shader only adds variation around it
 * (mottling, stains, grit), normalised so the average brightness does not change. Lawns, mulch and earth
 * also take the scanned detail of the campus ground (groundDetail.ts), and lawns and mulch lean towards its
 * colour, so an authored lawn matches the one beside it.
 */
export type ProceduralSurfaceKind = 'lawn' | 'hard' | 'slabs' | 'asphalt' | 'earth' | 'mulch';

/** Linear mean colour of the canvas textures these materials used to multiply (textures.ts). */
export const SURFACE_TEXTURE_MEAN = {
  sidewalkConcrete: 0xcdc7bc,
  campusGrass: 0x5a7f44,
  asphaltWalk: 0x34373c,
  coastalSandstone: 0xc69b68,
} as const;

const SURFACE_GLSL = /* glsl */ `
  #define LAWN_LAYER ${GROUND_LAYERS.lawn}.0
  #define MULCH_LAYER ${GROUND_LAYERS.mulch}.0
  #define GRAVEL_LAYER ${GROUND_LAYERS.gravel}.0
  ${GROUND_DETAIL_GLSL}
  varying vec3 vPsWorld;
  varying vec3 vPsNormal;
  float psHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float psNoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(psHash(i), psHash(i + vec2(1.0, 0.0)), u.x), mix(psHash(i + vec2(0.0, 1.0)), psHash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float psFbm(vec2 p) {
    float sum = 0.0; float amp = 0.5; mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) { sum += amp * psNoise(p); p = turn * p * 2.03 + 17.13; amp *= 0.5; }
    return sum / 0.9375;
  }
  // Each takes the mean colour and returns the shaded one.
  vec3 psLawn(vec3 col, vec2 p, vec2 dx, vec2 dy, float dist) {
    vec4 d = gdSample(p, dx, dy, LAWN_LAYER, 1.35);
    float broad = gdSample(p.yx + 71.0, dx.yx, dy.yx, LAWN_LAYER, 9.5).x;
    col = mix(col, gdLawnTint(p, 0.5), 0.8) * mix(d.x, 1.0, 0.12) * mix(1.0, broad, 0.32);
    float t = (d.w - 0.5) * 0.9;
    return col * vec3(1.0 + t, 1.0 - t * 0.35, 1.0 - t * 0.5);
  }
  vec3 psHard(vec3 col, vec2 p, vec2 dx, vec2 dy, float dist) {
    float mottle = psFbm(p * 0.45); float stain = psFbm(p * 0.085 + 9.4);
    float grit = psNoise(p * 6.5) * 0.6 + psNoise(p * 17.0) * 0.4; float near = 1.0 - smoothstep(12.0, 45.0, dist);
    vec3 m = vec3(0.88 + 0.24 * mottle);
    m = mix(m, vec3(0.80, 0.78, 0.74), smoothstep(0.62, 0.86, stain) * 0.45);
    m *= 0.95 + 0.10 * mix(0.5, grit, near);
    if (near > 0.0 && abs(vPsNormal.y) > 0.6) m *= mix(1.0, gdSample(p, dx, dy, GRAVEL_LAYER, 0.62).x, 0.24 * near);
    return col * m;
  }
  // Poured concrete with saw-cut joints every 1.5 m.
  vec3 psSlabs(vec3 col, vec2 p, vec2 dx, vec2 dy, float dist) {
    vec2 cell = p / 1.5, seam = (0.5 - abs(fract(cell) - 0.5)) * 1.5;
    float foot = max(0.5 * (length(dx) + length(dy)), 1e-4);
    float cut = (1.0 - smoothstep(0.004, 0.006 + foot, min(seam.x, seam.y))) * min(1.0, 0.008 / foot);
    return psHard(col, p, dx, dy, dist) * (0.97 + 0.06 * psHash(floor(cell))) * (1.0 - 0.45 * cut);
  }
  vec3 psAsphalt(vec3 col, vec2 p, vec2 dx, vec2 dy, float dist) {
    float patchy = psFbm(p * 0.12 + 2.1); float wear = psFbm(p * 0.6 + 6.3);
    float aggregate = psNoise(p * 11.0) * 0.5 + psNoise(p * 29.0) * 0.5; float near = 1.0 - smoothstep(8.0, 35.0, dist);
    vec3 m = vec3(0.86 + 0.28 * patchy) * (0.94 + 0.12 * wear);
    m *= 0.90 + 0.20 * mix(0.5, aggregate, near);
    if (near > 0.0) m *= mix(1.0, gdSample(p, dx, dy, GRAVEL_LAYER, 0.62).x, 0.7 * near);
    return col * m;
  }
  vec3 psEarth(vec3 col, vec2 p, vec2 dx, vec2 dy, float dist) {
    float broad = psFbm(p * 0.15 + 4.0); float clods = psFbm(p * 1.1 + 8.0);
    vec3 m = mix(vec3(0.86, 0.88, 0.92), vec3(1.14, 1.12, 1.08), broad) * (0.90 + 0.20 * clods);
    return col * m * gdSample(p, dx, dy, GRAVEL_LAYER, 1.9).x;
  }
  vec3 psMulch(vec3 col, vec2 p, vec2 dx, vec2 dy, float dist) {
    float age = gdFbm(p * 0.23 + 3.0);
    vec4 d = gdSample(p, dx, dy, MULCH_LAYER, 1.55);
    vec3 bark = mix(gdLinear(vec3(0.325, 0.255, 0.20)), gdLinear(vec3(0.465, 0.385, 0.305)), age);
    float t = (d.w - 0.5) * 0.35;
    return mix(col * (0.8 + 0.4 * age), bark, 0.6) * d.x * vec3(1.0 + t, 1.0 - t * 0.35, 1.0 - t * 0.5);
  }
  vec2 psProject(vec3 w, vec3 a) {
    if (a.y >= 0.6) return w.xz;
    return a.x > a.z ? vec2(w.z, w.y) : vec2(w.x, w.y);
  }
`;

const FN: Record<ProceduralSurfaceKind, string> = {
  lawn: 'psLawn', hard: 'psHard', slabs: 'psSlabs', asphalt: 'psAsphalt', earth: 'psEarth', mulch: 'psMulch',
};

/**
 * Turn an existing material into a procedural world-space surface: drops its `map`, multiplies its
 * colour by `textureMean` (the bitmap's average, so the look stays as authored) and adds the pattern.
 */
export function makeSurfaceProcedural<T extends THREE.MeshStandardMaterial>(
  material: T,
  kind: ProceduralSurfaceKind,
  textureMean?: THREE.ColorRepresentation,
): T {
  if (textureMean !== undefined) material.color.multiply(new THREE.Color(textureMean));
  material.map = null;
  material.userData.surfaceKind = kind;
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    Object.assign(shader.uniforms, groundDetailUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPsWorld;\nvarying vec3 vPsNormal;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          mat4 psModel = modelMatrix;
          #ifdef USE_INSTANCING
            psModel = modelMatrix * instanceMatrix;
          #endif
          vPsWorld = (psModel * vec4(transformed, 1.0)).xyz;
          vPsNormal = normalize(mat3(psModel) * objectNormal);
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${SURFACE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 side = abs(vPsNormal);
          diffuseColor.rgb = ${FN[kind]}(diffuseColor.rgb, psProject(vPsWorld, side), psProject(dFdx(vPsWorld), side),
            psProject(dFdy(vPsWorld), side), length(vViewPosition));
        }`);
  };
  material.customProgramCacheKey = () => `${previousKey}|procedural-surface-${kind}`;
  material.needsUpdate = true;
  return material;
}

/** A new world-space procedural surface material. `color` is the final mean colour. */
export function proceduralSurfaceMaterial(
  kind: ProceduralSurfaceKind,
  params: THREE.MeshStandardMaterialParameters = {},
): THREE.MeshStandardMaterial {
  const { map: _map, ...rest } = params;
  return makeSurfaceProcedural(new THREE.MeshStandardMaterial(rest), kind);
}
