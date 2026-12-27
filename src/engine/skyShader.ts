import * as THREE from 'three';
import type { TimeOfDayLighting } from '../types/engine';
import { SKY_GLSL, skyUniforms, updateSky } from './skyColours';

export interface SkyDomeHandle {
  mesh: THREE.Mesh;
  update(lighting: TimeOfDayLighting, cameraPos: THREE.Vector3): void;
  dispose(): void;
}

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;

  void main() {
    vWorldDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    // Behind everything else.
    gl_Position.z = gl_Position.w;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  ${SKY_GLSL}

  float hash12(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  /** One star per cell of a cube around the viewer, so none are stretched and none swim. */
  float stars(vec3 dir) {
    vec3 a = abs(dir);
    float side = a.x > a.y && a.x > a.z ? 1.0 : a.y > a.z ? 2.0 : 3.0;
    vec2 face = side == 1.0 ? dir.yz / a.x : side == 2.0 ? dir.xz / a.y : dir.xy / a.z;
    face = face * 46.0 + side * 131.0 + (side == 1.0 ? sign(dir.x) : side == 2.0 ? sign(dir.y) : sign(dir.z)) * 57.0;
    vec2 cell = floor(face);
    float pick = hash12(cell);
    if (pick < 0.86) return 0.0;
    vec2 at = 0.2 + 0.6 * vec2(hash12(cell + 7.1), hash12(cell + 19.7));
    float size = max(fwidth(face.x) + fwidth(face.y), 1e-4);
    float near = length(fract(face) - at) / clamp(size, 0.02, 0.2);
    float magnitude = pow((pick - 0.86) / 0.14, 7.0);
    return exp(-near * near * 2.2) * (0.10 + 1.5 * magnitude);
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    vec3 sky = skyClear(dir);

    if (uNight > 0.02) {
      float dark = uNight * uNight;
      sky += vec3(0.80, 0.88, 1.0) * stars(dir) * dark * smoothstep(0.01, 0.22, dir.y);
      // A lit limb and grey maria are enough at this size.
      vec3 side = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0))), up = cross(side, uMoonDir);
      vec2 disc = vec2(dot(dir, side), dot(dir, up)) / 0.0088;
      float r = dot(disc, disc);
      if (r < 1.3 && dot(dir, uMoonDir) > 0.0) {
        float maria = texture2D(uSkyNoise, disc * 0.12 + 0.4).r;
        float gibbous = smoothstep(-0.12, 0.25, disc.x * 0.8 + 0.45 + 0.35 * sqrt(max(1.0 - r, 0.0)));
        sky += uMoonLight * (1.0 - smoothstep(0.82, 1.08, r)) * gibbous * mix(0.65, 1.7, smoothstep(0.35, 0.62, maria));
      }
    }

    // Thick air near the horizon squashes the sun and frays its edge.
    float height = asin(clamp(uSunDir.y, -1.0, 1.0));
    if (height > -0.03 && dot(dir, uSunDir) > 0.99) {
      float squash = mix(1.0, 0.76, exp(-max(height, 0.0) * 16.0));
      float across = acos(clamp(dot(normalize(dir.xz), normalize(uSunDir.xz)), -1.0, 1.0)) * cos(height);
      float rise = asin(dir.y) - height;
      float fray = (texture2D(uSkyNoise, vec2(0.37, dir.y * 9.0)).r - 0.5) * 0.0026 * exp(-max(height, 0.0) * 26.0);
      float r = length(vec2(across + fray, rise / squash));
      float edge = 1.0 - smoothstep(0.0091, 0.0101, r);
      // The limb is darker and redder than the middle.
      sky = mix(sky, sky + uSunDisc * mix(vec3(0.80, 0.55, 0.36), vec3(1.0), sqrt(max(1.0 - r * r / 1.0e-4, 0.0))), edge);
      sky += uSunDisc * 0.055 * exp(-max(r - 0.0095, 0.0) * 62.0) * (1.0 - edge);
    }

    sky = skyClouds(dir, sky, 0.0);

    // Break up banding in the long gradients.
    sky += (hash12(gl_FragCoord.xy) - 0.5) / 180.0 * (sky + 0.02);
    gl_FragColor = vec4(max(sky, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** A camera-centred dome showing sky, sun, moon, stars and clouds. The colours live in `skyColours.ts`. */
export function createSkyDome(): SkyDomeHandle {
  const geometry = new THREE.SphereGeometry(2800, 32, 24);
  const material = new THREE.ShaderMaterial({
    vertexShader: SKY_VERTEX_SHADER,
    fragmentShader: SKY_FRAGMENT_SHADER,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { ...skyUniforms },
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'SkyDome';
  mesh.frustumCulled = false;
  // After whatever is solid, to fill only what is left.
  mesh.renderOrder = 10;

  return {
    mesh,
    update(lighting: TimeOfDayLighting, cameraPos: THREE.Vector3): void {
      mesh.position.copy(cameraPos);
      updateSky(lighting);
    },
    dispose(): void {
      geometry.dispose();
      material.dispose();
    },
  };
}
