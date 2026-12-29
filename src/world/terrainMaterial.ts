import { applyCoastMaterial } from './coast/coastMaterial';
import * as THREE from 'three';
import { GROUND_DETAIL_GLSL, GROUND_LAYERS, groundDetailUniforms, loadGroundDetail } from '../engine/groundDetail';
import { phoneTexture } from '../engine/phoneTextures';
import { ASPHALT_GLSL, LAND_COVER_GLSL, LAND_SEAM, landCoverUniforms } from './landCover';

/** Ground kinds in the shaders: the four mapped classes in `landDistances` order, then the unmapped ones. */
export const GROUND_KIND = { lawn: 0, paved: 1, bed: 2, bare: 3, natural: 4, rock: 5, sand: 6 } as const;

/**
 * Classifies the ground at a world position. Inside the surveyed window the vector outlines decide, so edges are
 * lines. Outside it the 2 m land-cover raster does, with noise to break up its cells.
 */
export const groundClassGlsl = (oceanY: number) => /* glsl */ `
  uniform sampler2D uSplatMap;
  uniform float uHasLandCover;
  uniform vec3 uSplatWindow;
  struct Ground { int kind; int other; float edge; vec3 fields; };

  Ground classifyGround(vec3 w, vec3 n) {
    vec2 p = w.xz;
    vec4 s = vec4(-4.0);
    vec3 fields = vec3(0.0, 0.42, 0.55);
    float jitter = gdNoise(p * 2.3) * 0.62 + gdNoise(p * 7.9 + 3.7) * 0.38 - 0.5;
    if (landInside(p)) {
      s = landDistances(p);
      fields = landFields(p);
    } else if (uHasLandCover > 0.5) {
      vec2 uv = clamp((p - uSplatWindow.xy) / uSplatWindow.z, 0.0, 1.0);
      vec3 splat = texture2D(uSplatMap, vec2(uv.x, 1.0 - uv.y)).rgb;
      float steep = 1.0 - smoothstep(0.79, 0.975, n.y);
      s = (vec4(splat.r * (1.0 - steep), splat.g, 0.0, splat.b) - 0.5) * 6.0 + jitter;
    }
    // Planting and soil have ragged edges against wild ground. Paving and mown edges do not.
    s += jitter * vec4(0.35, 0.0, 0.25, 1.1);

    float above = w.y - (${oceanY.toFixed(3)});
    float coastal = 1.0 - smoothstep(-1060.0, -1000.0, p.x);
    bool strand = coastal > 0.5 && above + jitter * 1.2 < 3.4;
    if (coastal > 0.5) s.w = -4.0;

    Ground g;
    g.fields = fields;
    g.kind = 4; g.other = 4; g.edge = 4.0;
    float first = -${LAND_SEAM.toFixed(3)}, second = -8.0;
    for (int i = 0; i < 4; i++) {
      if (s[i] > first) { second = first; g.other = g.kind; first = s[i]; g.kind = i; }
      else if (s[i] > second) { second = s[i]; g.other = i; }
    }
    // Natural ground carries no distance of its own: its edge is where the best class crosses zero.
    if (g.kind == 4) g.edge = max(0.0, -max(max(s.x, s.y), max(s.z, s.w)));
    else if (second <= -${LAND_SEAM.toFixed(3)}) { g.edge = max(0.0, first); g.other = 4; }
    else g.edge = max(0.0, 0.5 * (first - second));

    // Sandstone shows where the coastal bluffs are too steep to hold plants.
    float west = 1.0 - smoothstep(-900.0, -780.0, p.x);
    float bluff = west * (1.0 - smoothstep(0.66, 0.80, n.y + jitter * 0.16));
    if (strand && n.y > 0.8) { g.kind = 6; g.other = 6; g.edge = 4.0; }
    else if (bluff > 0.5 && above > -0.5) { g.kind = 5; g.other = 4; g.edge = 4.0; }
    return g;
  }
`;

/** Colour in rgb plus relief, for one ground kind. `foot` is the size of a pixel on the ground. */
const GROUND_COLOUR_GLSL = /* glsl */ `
  struct Shade { vec3 colour; vec2 relief; };
  vec3 warmCool(vec3 colour, float balance, float amount) {
    float t = (balance - 0.5) * amount;
    return colour * vec3(1.0 + t, 1.0 - t * 0.35, 1.0 - t * 0.5);
  }
  Shade shadeGround(int kind, vec3 w, vec3 n, vec3 fields, vec2 dx, vec2 dy, float foot) {
    vec2 p = w.xz;
    Shade o;
    if (kind == 0) {
      vec4 d = gdSample(p, dx, dy, ${GROUND_LAYERS.lawn}.0, 1.35);
      vec4 broad = gdSample(p.yx + 71.0, dx.yx, dy.yx, ${GROUND_LAYERS.lawn}.0, 9.5);
      float light = mix(d.x, 1.0, 0.12) * mix(1.0, broad.x, 0.32);
      // New turf is one even green with faint mowing lines. The brightness of the aerial, full there, marks it.
      float mown = 0.035 * smoothstep(-0.25, 0.25, sin(p.x * 1.45 + 0.2 * sin(p.y * 0.05))) - 0.0175;
      vec3 turf = mix(gdLawnTint(p, fields.y), gdLinear(vec3(0.335, 0.425, 0.18)) * (1.0 + mown), 0.85 * smoothstep(0.9, 0.99, fields.z));
      o.colour = warmCool(turf * light, d.w, 0.9);
      o.relief = d.yz * 0.85;
    } else if (kind == 1) {
      vec4 d = gdSample(p, dx, dy, ${GROUND_LAYERS.gravel}.0, 0.62);
      float stain = gdFbm(p * 0.21 + 9.4), cool = gdFbm(p * 0.045);
      // The outline of the asphalt is a line. Only beyond the map does the brightness of the aerial tell the two apart.
      float tar = landInside(p) ? asphaltDepth(p) : (0.415 - fields.z) * 40.0;
      float slab = 1.0 - smoothstep(-0.5 * foot, 0.5 * foot, tar);
      vec3 concrete = mix(gdLinear(vec3(0.60, 0.585, 0.555)), gdLinear(vec3(0.70, 0.685, 0.65)), stain);
      vec3 asphalt = mix(gdLinear(vec3(0.27, 0.275, 0.28)), gdLinear(vec3(0.36, 0.36, 0.355)), 0.5 + (stain - 0.5) * 0.35);
      o.colour = mix(asphalt * mix(1.0, d.x, 0.8), concrete * mix(1.0, d.x, 0.3), slab) * (0.96 + 0.08 * cool);
      o.relief = d.yz * mix(0.35, 0.12, slab);
    } else if (kind == 2) {
      vec4 d = gdSample(p, dx, dy, ${GROUND_LAYERS.mulch}.0, 1.55);
      float age = gdFbm(p * 0.23 + 3.0);
      vec3 col = mix(gdLinear(vec3(0.325, 0.255, 0.20)), gdLinear(vec3(0.465, 0.385, 0.305)), age);
      o.colour = warmCool(col * d.x, d.w, 0.35);
      o.relief = d.yz;
    } else if (kind == 3 || kind == 6) {
      vec4 d = gdSample(p, dx, dy, ${GROUND_LAYERS.gravel}.0, kind == 6 ? 1.1 : 1.9);
      float drift = gdFbm(p * 0.13 + 6.0);
      if (kind == 6) {
        float ripple = gdFbm(p * vec2(1.6, 0.35));
        o.colour = mix(gdLinear(vec3(0.735, 0.635, 0.475)), gdLinear(vec3(0.83, 0.745, 0.585)), drift) * mix(1.0, d.x, 0.42) * (0.93 + 0.14 * ripple);
        o.relief = d.yz * 0.45;
      } else {
        o.colour = warmCool(mix(gdLinear(vec3(0.55, 0.455, 0.335)), gdLinear(vec3(0.685, 0.595, 0.455)), drift) * d.x, d.w, 0.25);
        o.relief = d.yz * 0.8;
      }
    } else if (kind == 5) {
      // Torrey Pines sandstone: beds that follow height, on the side the face looks to.
      vec2 q = abs(n.x) > abs(n.z) ? w.zy : w.xy;
      vec2 qx = dFdx(q), qy = dFdy(q);
      vec4 d = gdSample(q, qx, qy, ${GROUND_LAYERS.rock}.0, 5.5);
      float warp = gdFbm(p * 0.05) * 3.0;
      float strata = gdNoise(vec2(w.y * 1.7 + warp, p.x * 0.02)) * 0.6 + gdNoise(vec2(w.y * 5.1 + warp, p.y * 0.05)) * 0.4;
      float rust = smoothstep(0.55, 0.85, gdFbm(vec2((p.x + p.y) * 0.06, w.y * 0.5)));
      vec3 col = mix(gdLinear(vec3(0.735, 0.655, 0.52)), gdLinear(vec3(0.665, 0.56, 0.425)), smoothstep(0.3, 0.7, strata));
      o.colour = mix(col, gdLinear(vec3(0.56, 0.41, 0.30)), rust * 0.3) * d.x;
      o.relief = vec2(d.y, 0.0);
    } else {
      // Wild ground: litter under crowns, dry grass in the open, worn soil between.
      float patchy = gdFbm(p * 0.34 + 4.0), broad = gdFbm(p * 0.06 + 21.0);
      float shade = smoothstep(0.18, 0.62, fields.x + (patchy - 0.5) * 0.7);
      float worn = smoothstep(0.60, 0.74, gdFbm(p * 0.19 + 40.0)) * (1.0 - fields.y * 0.8);
      vec4 a = vec4(0.0), b = vec4(0.0);
      vec3 ca = vec3(0.0), cb = vec3(0.0);
      if (shade > 0.01) {
        a = gdSample(p, dx, dy, ${GROUND_LAYERS.duff}.0, 1.7);
        ca = warmCool(mix(gdLinear(vec3(0.36, 0.275, 0.19)), gdLinear(vec3(0.505, 0.405, 0.285)), broad) * a.x, a.w, 0.45);
      }
      if (shade < 0.99) {
        b = gdSample(p, dx, dy, ${GROUND_LAYERS.dry}.0, 1.5);
        vec3 straw = mix(gdLinear(vec3(0.50, 0.435, 0.285)), gdLinear(vec3(0.635, 0.56, 0.385)), broad);
        vec3 green = mix(gdLinear(vec3(0.335, 0.345, 0.205)), gdLinear(vec3(0.45, 0.445, 0.285)), patchy);
        cb = mix(straw, green, smoothstep(0.36, 0.62, fields.y + (patchy - 0.5) * 0.7) * 0.6);
        // Where the aerial is green but nothing is mown, low scrub and its litter darken the soil in patches.
        float scrub = smoothstep(0.48, 0.62, gdFbm(p * 0.42 + 61.0) + (fields.y - 0.45) * 0.5);
        cb = mix(cb, gdLinear(vec3(0.315, 0.29, 0.20)), scrub * 0.55) * b.x;
        if (worn > 0.01) {
          vec4 c = gdSample(p, dx, dy, ${GROUND_LAYERS.gravel}.0, 1.9);
          float k = smoothstep(0.35, 0.65, worn + (c.x - b.x) * 0.35);
          cb = mix(cb, mix(gdLinear(vec3(0.50, 0.405, 0.29)), gdLinear(vec3(0.60, 0.50, 0.37)), broad) * c.x, k);
          b = mix(b, c, k);
        }
      }
      // The brighter litter lies on top, so the two meet leaf by leaf instead of in a haze.
      float k = shade <= 0.01 ? 0.0 : shade >= 0.99 ? 1.0 : smoothstep(0.38, 0.62, shade + (a.x - b.x) * 0.22);
      o.colour = mix(cb, ca, k) * (0.8 + 0.4 * clamp(fields.z * 1.1, 0.0, 1.0));
      o.relief = mix(b.yz, a.yz, k);
    }
    return o;
  }

  Shade shadeTerrain(vec3 w, vec3 n, vec2 dx, vec2 dy) {
    float foot = max(0.5 * (length(dx) + length(dy)), 1e-4);
    Ground g = classifyGround(w, n);
    Shade s = shadeGround(g.kind, w, n, g.fields, dx, dy, foot);
    if (g.other != g.kind && g.edge < foot) {
      Shade t = shadeGround(g.other, w, n, g.fields, dx, dy, foot);
      float k = 0.5 + 0.5 * g.edge / foot;
      s.colour = mix(t.colour, s.colour, k);
      s.relief = mix(t.relief, s.relief, k);
    }
    // Built edges: a concrete mow strip round beds, a kerb where a bed meets paving, a trimmed cut along a lawn.
    int low = min(g.kind, g.other), high = max(g.kind, g.other);
    float reach = 0.0;
    vec3 edging = gdLinear(vec3(0.63, 0.615, 0.58));
    if (low == 0 && high == 2) reach = 0.075;
    else if (low == 1 && (high == 2 || high == 4)) reach = 0.075;
    else if (low == 0 && high == 1) { reach = 0.03; edging = gdLinear(vec3(0.22, 0.19, 0.13)); }
    if (reach > 0.0) {
      float line = (1.0 - smoothstep(reach - 0.5 * foot, reach + 0.5 * foot, g.edge)) * min(1.0, 2.0 * reach / foot);
      s.colour = mix(s.colour, edging * (0.92 + 0.16 * gdNoise(w.xz * 9.0)), line);
      s.relief *= 1.0 - line;
    }
    return s;
  }
`;

export interface TerrainMaterial { material: THREE.MeshStandardMaterial; uniforms: Record<string, THREE.IUniform>; textures: THREE.Texture[] }

/** Material of the campus ground: classified by survey outlines, detailed by stochastic scans. */
export function createTerrainMaterial(oceanY: number, splat: { minX: number; minZ: number; span: number }): TerrainMaterial {
  const land = landCoverUniforms();
  const grey = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  grey.needsUpdate = true;
  const uniforms: Record<string, THREE.IUniform> = {
    ...groundDetailUniforms, ...land.uniforms,
    uSplatMap: { value: grey }, uHasLandCover: { value: 0 },
    uSplatWindow: { value: new THREE.Vector3(splat.minX, splat.minZ, splat.span) },
  };
  // Keep the shared object, so the scans reach the material whenever they finish loading.
  uniforms.uGroundDetail = groundDetailUniforms.uGroundDetail;
  const textures: THREE.Texture[] = [grey, ...land.textures];
  if (typeof document !== 'undefined') {
    void loadGroundDetail();
    const show = (map: THREE.Texture): void => {
      map.colorSpace = THREE.NoColorSpace;
      map.minFilter = THREE.LinearMipmapLinearFilter;
      uniforms.uSplatMap.value = map;
      uniforms.uHasLandCover.value = 1;
      textures.push(map);
    };
    const packed = phoneTexture('splatmap');
    if (packed) show(packed);
    else new THREE.TextureLoader().load('/textures/ucsd_splatmap.png', show, undefined, () => { /* The surveyed window still covers the campus. */ });
  }

  const material = new THREE.MeshStandardMaterial({ roughness: 0.94, metalness: 0 });
  material.name = 'campus_ground';
  material.customProgramCacheKey = () => 'ucsd_ground_v7';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGroundPos;\nvarying vec3 vGroundNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGroundPos = position;\nvGroundNormal = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vGroundPos;
        varying vec3 vGroundNormal;
        ${GROUND_DETAIL_GLSL}
        ${LAND_COVER_GLSL}
        ${ASPHALT_GLSL}
        ${groundClassGlsl(oceanY)}
        ${GROUND_COLOUR_GLSL}`)
      .replace('#include <color_fragment>', `
        // Ground that the haze hides completely is only the colour of the haze.
        #ifdef USE_FOG
          bool hazed = -vFogView.z >= fogFar;
        #else
          const bool hazed = false;
        #endif
        vec2 groundDx = dFdx(vGroundPos.xz), groundDy = dFdy(vGroundPos.xz);
        Shade ground = Shade(vec3(0.5), vec2(0.0));
        if (!hazed) ground = shadeTerrain(vGroundPos, normalize(vGroundNormal), groundDx, groundDy);
        diffuseColor.rgb = ground.colour;`)
      .replace('#include <normal_fragment_maps>', `
        normal = normalize(normal + (viewMatrix * vec4(ground.relief.x, 0.0, ground.relief.y, 0.0)).xyz * 0.75);`);
    applyCoastMaterial(shader, textures);
  };
  return { material, uniforms, textures };
}
