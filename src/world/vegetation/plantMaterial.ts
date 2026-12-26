import * as THREE from 'three';
import { ATLAS_CELLS, BARKS, LEAF_ALPHA_TEST, type PlantTextures } from './atlas';

/** Plain mipmaps thin out distant crowns. Raising the alpha with the mip level keeps their cover. */
const LEAF_ALPHA_GLSL = /* glsl */ `
  float leafAlpha(float alpha, vec2 uv) {
    vec2 texel = uv * vec2(2048.0, ${512 * ATLAS_CELLS.length / 4}.0);
    vec2 dx = dFdx(texel), dy = dFdy(texel);
    return alpha * (1.0 + 0.2 * max(0.0, 0.5 * log2(max(min(dot(dx, dx), dot(dy, dy)), 1e-6))));
  }`;

const instanced = (shader: THREE.WebGLProgramParametersWithUniforms, lodSphere: THREE.IUniform, beyond: boolean): void => {
  shader.uniforms.uLodSphere = lodSphere;
  if (!beyond) return;
  shader.vertexShader = `uniform vec4 uLodSphere;\n${shader.vertexShader}`.replace('#include <project_vertex>', `#include <project_vertex>
    if (distance(instanceMatrix[3].xyz, uLodSphere.xyz) < uLodSphere.w) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`);
};

/**
 * One material for every leaf, petal and trunk.
 *
 * Leaves take their veins and blemishes from the atlas and their hue from the species. Light that falls on the far
 * side of a leaf shows through it, yellower than the light it reflects. Trunks take a bark scan wrapped in metres.
 * Close plants (`detail`) add the relief of each leaf and bark plate, and a gloss that is strong on waxy leaves and
 * absent on dry grass.
 */
export function createPlantMaterial(textures: PlantTextures, lodSphere: THREE.IUniform, detail: boolean): THREE.MeshPhongMaterial | THREE.MeshLambertMaterial {
  const shared = { map: textures.leaves, alphaTest: LEAF_ALPHA_TEST, side: THREE.DoubleSide, vertexColors: true } as const;
  const material = detail ? new THREE.MeshPhongMaterial({ ...shared, specular: new THREE.Color().setScalar(0.05), shininess: 18 }) : new THREE.MeshLambertMaterial(shared);
  material.name = detail ? 'vegetation_near' : 'vegetation_far';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBark = textures.bark;
    shader.uniforms.uLeafRelief = { value: textures.relief };
    instanced(shader, lodSphere, !detail);
    shader.vertexShader = `attribute float aTint;\nattribute vec3 aBark;\nvarying vec3 vBark;\n${shader.vertexShader}`
      // Bark and flowers keep their own colour. Only leaves take the species tint.
      .replace('#include <color_vertex>', `
        vBark = aBark;
        vColor = color;
        #ifdef USE_INSTANCING_COLOR
          vColor *= mix(vec3(1.0), instanceColor, aTint);
        #endif`);
    const model = detail ? 'BlinnPhong' : 'Lambert';
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vBark;
        uniform highp sampler2DArray uBark;
        uniform sampler2D uLeafRelief;
        ${LEAF_ALPHA_GLSL}
        bool isLeaf;
        vec3 plantRelief = vec3(0.5, 0.5, 0.0);`)
      .replace('#include <map_fragment>', `
        isLeaf = vBark.z < 0.5;
        vec2 plantUv = isLeaf ? vMapUv : vBark.xy;
        vec2 plantDx = dFdx(plantUv), plantDy = dFdy(plantUv);
        if (isLeaf) {
          vec4 leaf = texture2D(map, vMapUv);
          // A card seen along its edge would show as a sliver, so it fades out first.
          float facing = abs(dot(normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), normalize(vViewPosition)));
          diffuseColor *= vec4(leaf.rgb, leafAlpha(leaf.a, vMapUv) * smoothstep(0.06, 0.32, facing));
          ${detail ? 'plantRelief = texture2D(uLeafRelief, vMapUv).xyz;' : ''}
        } else {
          float layer = floor(vBark.z - 0.5);
          diffuseColor.rgb *= pow(textureGrad(uBark, vec3(plantUv, layer), plantDx, plantDy).rgb, vec3(2.2));
          ${detail ? `plantRelief = textureGrad(uBark, vec3(plantUv, layer + ${Object.keys(BARKS).length}.0), plantDx, plantDy).xyz;` : ''}
        }`)
      // Cards carry a crown-shaped normal, so both faces shade alike.
      .replace('#include <normal_fragment_begin>', `
        vec3 normal = normalize(vNormal);
        ${detail ? `{
          vec3 ex = dFdx(-vViewPosition), ey = dFdy(-vViewPosition);
          vec3 a = cross(ey, normal), b = cross(normal, ex);
          vec3 along = a * plantDx.x + b * plantDy.x, down = a * plantDx.y + b * plantDy.y;
          float size = max(dot(along, along), dot(down, down));
          if (size > 0.0) normal = normalize(normal + (along * (plantRelief.x * 2.0 - 1.0) - down * (plantRelief.y * 2.0 - 1.0)) * inversesqrt(size) * (isLeaf ? 0.75 : 1.0));
        }` : ''}
        vec3 nonPerturbedNormal = normal;`)
      .replace('#include <specularmap_fragment>', 'float specularStrength = plantRelief.z * plantRelief.z * 1.5;')
      .replace(`#include <lights_${detail ? 'phong' : 'lambert'}_pars_fragment>`, `#include <lights_${detail ? 'phong' : 'lambert'}_pars_fragment>
        void RE_Direct_Plant(const in IncidentLight light, const in vec3 at, const in vec3 n, const in vec3 view, const in vec3 coat,
          const in ${model}Material surface, inout ReflectedLight reflected) {
          RE_Direct_${model}(light, at, n, view, coat, surface, reflected);
          if (isLeaf) {
            float through = 0.32 * saturate(-dot(n, light.direction) + 0.25) + 0.55 * pow(saturate(-dot(view, light.direction)), 5.0);
            reflected.directDiffuse += through * light.color * BRDF_Lambert(surface.diffuseColor * vec3(1.15, 1.2, 0.55));
          }
        }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Plant`);
  };
  material.customProgramCacheKey = () => `${material.name}_v3`;
  return material;
}

/** Shadow of the same leaves, with the same cover at a distance. */
export function createPlantShadow(textures: PlantTextures): THREE.MeshDepthMaterial {
  const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: textures.leaves, alphaTest: LEAF_ALPHA_TEST, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `attribute vec3 aBark;\nvarying float vIsBark;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvIsBark = aBark.z;');
    shader.fragmentShader = `varying float vIsBark;\n${shader.fragmentShader}`
      .replace('#include <common>', `#include <common>\n${LEAF_ALPHA_GLSL}`)
      .replace('#include <map_fragment>', 'if (vIsBark < 0.5) diffuseColor.a = leafAlpha(texture2D(map, vMapUv).a, vMapUv);');
  };
  material.customProgramCacheKey = () => 'vegetation_shadow';
  return material;
}
