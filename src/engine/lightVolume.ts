/**
 * Light that hangs in the air round a lamp, a cone of lamplight or a glowing drum. Each is one flat, additive quad through the
 * middle of the light, so the depth test hides it behind whatever stands in front. The shader works out in closed form how much
 * light the air scatters along the view ray, so there are no steps to march and no extra passes.
 */
import * as THREE from 'three';
import type { TimeOfDayLighting } from '../types/engine';
import { handheld } from './device';
import { drawn } from './quality';

/** What everything that glows outdoors reads. Materials share these objects. */
export const air = {
  /** Seconds since the game began. It runs on while the player is in a room, so signs seen through a window stay alive. */
  uTime: { value: 0 },
  /** 0 by day, 1 at night. */
  uNight: { value: 0 },
  /** How much light the air scatters: next to none at noon, most in the damp evening and night. */
  uHaze: { value: 0 },
  /** 0 on Light graphics and on phones, which draw the simple version. */
  uFine: { value: 1 },
};

/** Call once a frame, indoors too. */
export function updateAir(seconds: number, lighting: TimeOfDayLighting): void {
  const night = Math.min(1, lighting.windowEmissiveIntensity);
  air.uTime.value = seconds;
  air.uNight.value = night;
  air.uHaze.value = 0.03 + 0.97 * THREE.MathUtils.smoothstep(night, 0.12, 0.7) * Math.min(1.25, 760 / lighting.fogFar);
  air.uFine.value = handheld || drawn.level === 'light' ? 0 : 1;
}

const VOLUME = {
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
} as const satisfies THREE.ShaderMaterialParameters;

/** Quads that nothing should pick, walk on, shade or read as ground. */
export function asLight<T extends THREE.Object3D>(object: T, name: string): T {
  object.name = name;
  object.userData.light = true;
  object.castShadow = object.receiveShadow = false;
  object.raycast = () => {};
  return object;
}

/** Fades with the haze like everything else, but towards nothing, since it adds light. */
const fogged = () => ({ fogColor: { value: new THREE.Color() }, fogNear: { value: 1 }, fogFar: { value: 1000 } });
const FOG_FADE = 'uniform float fogNear, fogFar;\nfloat fogFade(float depth) { return 1.0 - smoothstep(fogNear, fogFar, depth); }';

export interface Beacon {
  mesh: THREE.Mesh;
  /** Brightness from 0 to 1. */
  level: { value: number };
}

/**
 * A lamp seen from afar. `radius` is how far its glow reaches into the haze, in metres. The glow never shrinks below
 * `pixels`, and the haze does not swallow it. `onFrame` runs just before it is drawn, in every view.
 */
export function createBeacon(at: THREE.Vector3, colour: THREE.ColorRepresentation, radius: number, pixels: number, onFrame: () => void): Beacon {
  const level = { value: 1 }, viewport = { value: 720 }, size = new THREE.Vector2();
  const material = new THREE.ShaderMaterial({
    ...VOLUME, uniforms: { ...air, uLevel: level, uColour: { value: new THREE.Color(colour) }, uReach: { value: new THREE.Vector2(radius, pixels) }, uViewport: viewport },
    vertexShader: /* glsl */ `
      uniform vec2 uReach; uniform float uViewport;
      varying vec2 vAt; varying float vPixel, vSize, vFar;
      void main() {
        vec4 centre = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vPixel = -centre.z * 2.0 / (projectionMatrix[1][1] * uViewport);
        vSize = max(uReach.x, uReach.y * vPixel);
        vAt = position.xy * vSize;
        vFar = length(centre.xyz);
        // Just in front of the lantern, whose own frame would cut into the glare.
        centre.xyz *= 1.0 - min(0.5, 1.2 / vFar);
        centre.xy += vAt;
        gl_Position = projectionMatrix * centre;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uLevel, uNight, uHaze; uniform vec3 uColour;
      varying vec2 vAt; varying float vPixel, vSize, vFar;
      void main() {
        float miss = length(vAt), edge = max(0.0, 1.0 - miss * miss / (vSize * vSize));
        if (edge <= 0.0 || uLevel <= 0.0) discard;
        // Light that falls off with the square of the distance, added up along a ray that misses the lamp by h, comes to pi / h.
        float grain = max(0.3, 1.3 * vPixel), scattered = grain / (miss + grain) * edge * edge * edge;
        float core = max(0.34, mix(2.6, 1.9, uNight) * vPixel), glare = exp(-miss * miss / (core * core));
        // At night the eye sees a wider glare round a bright point.
        float wide = 0.28 * uNight * exp(-miss / (core * 2.4));
        float carried = exp(-vFar * 0.00045);
        gl_FragColor = vec4(uColour * uLevel * carried * (glare * mix(2.2, 3.4, uNight) + wide + scattered * max(0.62 * uHaze, 0.12)), 0.0);
      }`,
  });
  const mesh = asLight(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material), 'light_beacon');
  mesh.position.copy(at);
  // It is seen from beyond the haze, and its size on screen depends on the camera.
  mesh.frustumCulled = false;
  mesh.onBeforeRender = (renderer) => {
    onFrame();
    viewport.value = (renderer.getRenderTarget() ?? renderer.getDrawingBufferSize(size)).height;
    material.uniformsNeedUpdate = true;
  };
  return { mesh, level };
}

export interface ConeSpot { x: number; y: number; z: number; /** Height of the lamp above what it lights. */ drop: number }

/** Soft cones of light under downward lamps. `slope` is how much the cone widens per metre. */
export function createLightCones(spots: readonly ConeSpot[], colour: THREE.ColorRepresentation, slope: number, strength: number): THREE.InstancedMesh {
  const material = new THREE.ShaderMaterial({
    ...VOLUME, fog: true, uniforms: { ...fogged(), ...air, uColour: { value: new THREE.Color(colour).multiplyScalar(strength) }, uSlope: { value: slope } },
    vertexShader: /* glsl */ `
      ${FOG_FADE}
      uniform float uHaze, uFine, uSlope;
      varying vec3 vRay; varying vec3 vEye; varying float vDrop, vFade;
      void main() {
        vec3 apex = instanceMatrix[3].xyz; vDrop = instanceMatrix[1][1];
        vec2 to = cameraPosition.xz - apex.xz; float flatFar = max(0.01, length(to)); vec2 aside = vec2(-to.y, to.x) / flatFar;
        vec3 at = apex; at.xz += aside * position.x * vDrop * uSlope * 1.12; at.y += (position.y * 0.5 - 0.5) * vDrop;
        vec4 view = viewMatrix * vec4(at, 1.0);
        vEye = cameraPosition - apex; vRay = at - cameraPosition;
        // Too weak to draw by day, on simple graphics, from right above and far off.
        vFade = uFine * fogFade(-view.z) * smoothstep(0.08, 0.3, uHaze) * uHaze * smoothstep(0.25, 0.9, flatFar / length(vEye)) * smoothstep(0.4, 2.0, flatFar);
        gl_Position = vFade > 0.0 ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColour; uniform float uSlope;
      varying vec3 vRay; varying vec3 vEye; varying float vDrop, vFade;
      void main() {
        vec3 d = normalize(vRay); float kk = uSlope * uSlope;
        float a = dot(d.xz, d.xz) - kk * d.y * d.y, b = dot(vEye.xz, d.xz) - kk * vEye.y * d.y, c = dot(vEye.xz, vEye.xz) - kk * vEye.y * vEye.y;
        float inside = b * b - a * c;
        if (inside <= 0.0 || a <= 0.0) discard;
        float root = sqrt(inside), enter = max(0.0, (-b - root) / a), leave = (-b + root) / a;
        // Stay between the lamp and the ground.
        float up = abs(d.y) < 1e-4 ? 1e-4 : d.y, t0 = -vEye.y / up, t1 = (-vDrop - vEye.y) / up;
        enter = max(enter, min(t0, t1)); leave = min(leave, max(t0, t1));
        if (leave <= enter) discard;
        float nearest = -dot(vEye, d), miss = max(0.12, length(vEye + d * nearest));
        float light = (atan((leave - nearest) / miss) - atan((enter - nearest) / miss)) / miss;
        light *= smoothstep(0.0, 1.0, (leave - enter) / (1.7 * uSlope * max(0.3, length(vEye + d * (enter + leave) * 0.5))));
        float low = -(vEye.y + d.y * nearest) / vDrop;
        gl_FragColor = vec4(uColour * vFade * light * (1.0 - smoothstep(0.55, 1.0, low)), 0.0);
      }`,
  });
  const mesh = asLight(new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), material, spots.length), 'light_cones');
  const matrix = new THREE.Matrix4();
  let reach = 0;
  spots.forEach(({ x, y, z, drop }, i) => { mesh.setMatrixAt(i, matrix.makeScale(1, drop, 1).setPosition(x, y, z)); reach = Math.max(reach, drop); });
  mesh.computeBoundingSphere();
  mesh.boundingSphere!.radius += reach;
  return mesh;
}

/**
 * The air round an upright drum that glows between two heights. A long glowing cylinder lights the air as 1 / distance, which
 * adds up to asinh along the ray. `colours` are the bottom, middle and top of the drum.
 */
export function createDrumHalo(centre: THREE.Vector3, drum: { r: number; low: number; high: number }, reach: number, strength: number, colours: { value: THREE.Color[] }, onFrame: () => void): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    ...VOLUME, fog: true, uniforms: { ...fogged(), ...air, uWash: colours, uDrum: { value: new THREE.Vector4(drum.r, drum.low, drum.high, reach) }, uStrength: { value: strength } },
    vertexShader: /* glsl */ `
      ${FOG_FADE}
      uniform vec4 uDrum; uniform float uHaze;
      varying vec3 vRay; varying vec3 vEye; varying float vFade;
      void main() {
        vec3 axis = modelMatrix[3].xyz; vec2 to = cameraPosition.xz - axis.xz; float far = max(0.01, length(to)); vec2 aside = vec2(-to.y, to.x) / far;
        // Seen from close by, the round sides stand wider than the middle does.
        float widen = min(3.0, 1.0 / sqrt(max(0.05, 1.0 - uDrum.w * uDrum.w / (far * far))));
        vec3 at = axis; at.xz += aside * position.x * uDrum.w * widen; at.y += mix(uDrum.y - uDrum.w + uDrum.x, uDrum.z + uDrum.w - uDrum.x, position.y * 0.5 + 0.5);
        vec4 view = viewMatrix * vec4(at, 1.0);
        vEye = cameraPosition - axis; vRay = at - cameraPosition;
        vFade = fogFade(-view.z) * uHaze * smoothstep(0.35, 0.8, far / length(vEye));
        gl_Position = uHaze > 0.06 && vFade > 0.0 ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec4 uDrum; uniform vec3 uWash[3]; uniform float uStrength;
      varying vec3 vRay; varying vec3 vEye; varying float vFade;
      void main() {
        vec3 d = normalize(vRay); float s = max(0.05, length(d.xz)); vec2 way = d.xz / s;
        float along = -dot(vEye.xz, way), miss = max(uDrum.x * 0.8, length(vEye.xz + way * along)), left = uDrum.w * uDrum.w - miss * miss;
        if (left <= 0.0) discard;
        float chord = sqrt(left), light = (asinh(chord / miss) - asinh(max(-chord, -along) / miss)) / s;
        float high = vEye.y + d.y * along / s, past = max(0.0, max(high - uDrum.z + 3.0, uDrum.y + 2.0 - high));
        float edge = 1.0 - smoothstep(0.0, uDrum.w - uDrum.x, length(vec2(max(0.0, miss - uDrum.x), past * 1.15)));
        float level = clamp((high - uDrum.y) / (uDrum.z - uDrum.y), 0.0, 1.0);
        vec3 colour = level < 0.5 ? mix(uWash[0], uWash[1], level * 2.0) : mix(uWash[1], uWash[2], level * 2.0 - 1.0);
        gl_FragColor = vec4(colour * uStrength * vFade * light * edge * edge, 0.0);
      }`,
  });
  const mesh = asLight(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material), 'light_halo');
  mesh.position.copy(centre);
  mesh.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, (drum.low + drum.high) / 2, 0), reach + 20);
  mesh.onBeforeRender = onFrame;
  return mesh;
}
