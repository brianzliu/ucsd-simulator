/** One material draws everyone. Bone matrices and the part tints both come from the per-person bone texture. */
import * as THREE from 'three';
import { peopleAssets } from './assets';
import { TRIDENT_VERTEX } from './trident';
import { lettering, UNIFORM_PARS, UNIFORM_VERTEX, UNIFORM_VERTEX_PARS } from './uniform';

/** Bone texture width in texels: 33 bones fill the first 132, tints start at row 9. */
export const TEXELS = 16;
export const TINT_ROW = 9;
/** Middle of the skull at eye height, where hair is drawn in under a hat. */
export const SKULL_ROW = 10;

const PART_PARS = /* glsl */ `
attribute float aLayer;
attribute float aPart;
varying vec4 vTint;
varying vec2 vPersonUv;
flat varying float vLayer;
flat varying float vPart;
`;
const PART_VERTEX = /* glsl */ `
  vTint = texelFetch(boneTexture, ivec2(int(aPart), ${TINT_ROW}), 0);
  vLayer = aLayer;
  vPart = aPart;
  vPersonUv = vec2(uv.x * 3.0 - 1.0, 2.0 - uv.y * 3.0);
`;
/** Hair above the ears lies flat under a cap (part 13) or helmet (part 14). */
const HAT_VERTEX = /* glsl */ `
  if (aPart == 4.0 && max(texelFetch(boneTexture, ivec2(13, ${TINT_ROW}), 0).a, texelFetch(boneTexture, ivec2(14, ${TINT_ROW}), 0).a) > 0.0) {
    vec3 skull = texelFetch(boneTexture, ivec2(0, ${SKULL_ROW}), 0).xyz;
    transformed = mix(transformed, skull + (transformed - skull) * 0.84, smoothstep(0.015, 0.06, transformed.y - skull.y));
  }
`;
/** A negative tint alpha folds the part away. */
const HIDE_VERTEX = /* glsl */ `
  if (vTint.a < 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
`;

const FRAGMENT_PARS = /* glsl */ `
precision highp sampler2DArray;
uniform sampler2DArray personLayers;
varying vec4 vTint;
varying vec2 vPersonUv;
flat varying float vLayer;
flat varying float vPart;
float gSkin = 0.0;
`;

const COLOUR = /* glsl */ `
  vec4 texel = texture(personLayers, vec3(vPersonUv, vLayer));
  bool cutout = vPart == 2.0 || vPart == 4.0;
  if (cutout) {
    // Mip levels thin out strands, so give them back some cover with distance.
    vec2 texels = fwidth(vPersonUv) * vec2(textureSize(personLayers, 0).xy);
    float level = max(0.0, 0.5 * log2(max(dot(texels, texels), 1e-6)));
    if (texel.a * (1.0 + level * 0.28) < 0.42) discard;
    diffuseColor.rgb = texel.rgb * vTint.rgb;
  } else {
    diffuseColor.rgb = mix(texel.rgb, min(texel.rgb * vTint.rgb, vec3(0.82)), texel.a);
  }
  if (vKit > 0.5) diffuseColor.rgb = uniformAt(diffuseColor.rgb, texel);
  gSkin = vPart == 0.0 ? 1.0 : 0.0;
`;

const ROUGHNESS = /* glsl */ `
  float roughnessFactor = 0.92;
  if (vPart == 0.0) roughnessFactor = 0.56;
  else if (vPart == 1.0) roughnessFactor = 0.12;
  else if (vPart == 2.0 || vPart == 4.0) roughnessFactor = 0.6;
  else if (vPart == 3.0) roughnessFactor = 0.35;
  else if (vPart == 8.0) roughnessFactor = 0.72;
  else if (vPart == 11.0 || vPart == 12.0 || vPart == 14.0 || vPart == 15.0) roughnessFactor = 0.38;
`;

let shared: { surface: THREE.MeshStandardMaterial; depth: THREE.MeshDepthMaterial } | null = null;

export function personMaterials(): { surface: THREE.MeshStandardMaterial; depth: THREE.MeshDepthMaterial } {
  if (shared) return shared;
  const layers = { value: peopleAssets().layers };
  const surface = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, metalness: 0, envMapIntensity: 0.4 });
  // Two-sided drawing covers hair cards and open cuffs; shadows stay single-sided to avoid acne.
  surface.shadowSide = THREE.BackSide;
  surface.onBeforeCompile = (shader) => {
    shader.uniforms.personLayers = layers;
    shader.uniforms.uLettering = { value: lettering() };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + PART_PARS + UNIFORM_VERTEX_PARS)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + PART_VERTEX + HAT_VERTEX + TRIDENT_VERTEX + UNIFORM_VERTEX)
      .replace('#include <project_vertex>', '#include <project_vertex>\n' + HIDE_VERTEX);
    // Light bleeds a little past the shadow line on skin, most of it red.
    const lights = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
      'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
      `float rawNL = dot( geometryNormal, directLight.direction );
	vec3 wrap = vec3( 0.34, 0.13, 0.08 );
	vec3 soft = clamp( ( rawNL + wrap ) / ( ( 1.0 + wrap ) * ( 1.0 + wrap ) ), 0.0, 1.0 );
	vec3 diffuseIrradiance = mix( irradiance, soft * directLight.color, gSkin );
	reflectedLight.directDiffuse += diffuseIrradiance * BRDF_Lambert( material.diffuseColor );`,
    );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAGMENT_PARS + UNIFORM_PARS)
      .replace('#include <map_fragment>', COLOUR)
      .replace('#include <roughnessmap_fragment>', ROUGHNESS)
      .replace('#include <lights_physical_pars_fragment>', lights);
  };
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aPart;')
      .replace('#include <project_vertex>', `#include <project_vertex>
  if (texelFetch(boneTexture, ivec2(int(aPart), ${TINT_ROW}), 0).a < 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`);
  };
  shared = { surface, depth };
  return shared;
}

let indoor: { surface: THREE.MeshStandardMaterial; light: { value: number } } | null = null;

/** The same material for people under ceiling lamps, which light them from above by `light`. */
export function indoorSurface(light: { value: number }): THREE.MeshStandardMaterial {
  if (indoor?.light === light) return indoor.surface;
  const { surface: open } = personMaterials(), surface = open.clone();
  surface.shadowSide = open.shadowSide;
  surface.onBeforeCompile = (shader, renderer) => {
    open.onBeforeCompile(shader, renderer);
    shader.uniforms.uLamps = light;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uLamps;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += diffuseColor.rgb * uLamps * (0.75 + 0.45 * dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));`);
  };
  surface.customProgramCacheKey = () => 'person-indoors';
  indoor = { surface, light };
  return surface;
}
