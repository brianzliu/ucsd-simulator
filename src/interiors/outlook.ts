/**
 * The campus seen from inside. It is photographed all round once, as the player walks in, so it has the hour and the weather of
 * that moment. The photograph keeps the distance to everything, and each pane follows the line of sight into it until it meets
 * something. So trees and paving near the glass slide past those behind, and grow as the player comes closer.
 * Whatever moves is left out, because it would stand frozen.
 */
import * as THREE from 'three';
import { handheld } from '../engine/device';
import { LIFT } from './site';

const FACE = handheld ? 384 : 768, FAR = 2900;
/** Each step along the line of sight turns this far, in radians, as seen from the camera, so near things get short steps and far ones long. */
const TURN = handheld ? 0.06 : 0.035, STEPS = handheld ? 36 : 64;
/** People, vehicles and what belongs to them. */
const MOVING = /^(ucsd_campus_traffic|campus_life_people|gliderport_folk|beach_folk|coast_gliders|surfers|surfboard_wakes|surfboard_leashes|story_actor_.*|story_beacon|ucsd_student_player)$/;

const sheet = new THREE.PlaneGeometry(2, 2), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const SHEET = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** Copies one side of the photograph into the cubes, as light and as metres. */
function copier(fragmentShader: string, value: THREE.Texture): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  const mesh = new THREE.Mesh(sheet, new THREE.ShaderMaterial({ uniforms: { uFrom: { value } }, vertexShader: SHEET, fragmentShader, depthTest: false, depthWrite: false }));
  mesh.frustumCulled = false;
  return mesh;
}

export class Outlook {
  readonly material: THREE.ShaderMaterial;
  /** Leaves out what is nearer than this. `LiveOutside` draws that part itself. */
  from = 0.3;
  private seen: THREE.WebGLCubeRenderTarget | null = null;
  private far: THREE.WebGLCubeRenderTarget | null = null;

  /** `at` is in the real world, just outside the glass and clear of the wall. */
  constructor(readonly at: THREE.Vector3) {
    this.material = new THREE.ShaderMaterial({
      name: 'outlook', side: THREE.DoubleSide,
      uniforms: { uSeen: { value: null }, uFar: { value: null }, uReady: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) }, uAt: { value: at.clone().setY(at.y + LIFT) } },
      vertexShader: /* glsl */ `varying vec3 vAt; void main() {
        vec4 at = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          at = instanceMatrix * at;
        #endif
        at = modelMatrix * at; vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }`,
      fragmentShader: /* glsl */ `uniform samplerCube uSeen, uFar; uniform float uReady; uniform vec3 uAt, uTint; varying vec3 vAt;
        #ifdef LIVE
          uniform sampler2D uNear[LIVE]; uniform vec4 uGlass[LIVE]; uniform float uLive; uniform vec2 uScreen;
          vec4 nearby() {
            vec2 at = gl_FragCoord.xy / uScreen; vec4 seen = vec4(0.0); float gap = 0.5;
            #pragma unroll_loop_start
            for (int i = 0; i < 3; i++) {
              if (uLive > float(UNROLLED_LOOP_INDEX) && abs(dot(uGlass[i].xyz, vAt) + uGlass[i].w) < gap) { gap = abs(dot(uGlass[i].xyz, vAt) + uGlass[i].w); seen = textureLod(uNear[i], at, 0.0); }
            }
            #pragma unroll_loop_end
            return seen;
          }
        #endif
        float farAt(vec3 p) { return 1.0 / textureLod(uFar, p, 0.0).r; }
        void main() {
          #ifdef LIVE
            vec4 near = nearby();
            if (near.a > 0.99) { gl_FragColor = vec4(min(near.rgb, vec3(6.0)) * uTint, 1.0);
              #include <colorspace_fragment>
              return; }
          #endif
          vec3 sight = vAt - cameraPosition, c;
          float away = length(sight), spread = length(fwidth(sight / away));
          vec3 ray = sight / away, start = vAt - uAt;
          if (uReady > 0.5) {
            #ifdef LIVE
            // What is left to the photograph is far off, so where it stands is known well enough without following the line.
            float t = farAt(ray);
            #else
            float off = max(length(cross(start, ray)), 0.001), t = 0.0, before = 0.0, last = farAt(start);
            // The pane lies in the wall, so the way may begin behind something.
            bool behind = length(start) > last, wall = behind;
            for (int i = 0; i < ${STEPS}; i++) {
              float l = length(start + ray * t);
              before = t;
              t = min(t + max(${TURN} * l * l / off, 0.04), ${FAR}.0);
              vec3 p = start + ray * t;
              float far = farAt(p);
              if (length(p) <= far) behind = wall = false;
              else if (behind) {
                // Out from behind something, but already past what is there: nobody photographed this part. The nearest that was will do.
                if (!wall && far > last * 1.25 + 0.5) break;
              } else {
                float low = before, high = t;
                for (int k = 0; k < 7; k++) {
                  float middle = (low + high) * 0.5;
                  vec3 m = start + ray * middle;
                  if (length(m) > farAt(m)) high = middle; else low = middle;
                }
                vec3 m = start + ray * high;
                float deep = length(m);
                // Either the line of sight goes into a surface here, or it only passes behind an edge.
                if (deep - farAt(m) < 0.06 * deep + 0.15) { t = high; break; }
                behind = true;
              }
              last = far;
              if (t >= ${FAR}.0) break;
            }
            #endif
            vec3 p = start + ray * t;
            float level = log2(max(1.0, spread * (away + t) / max(length(p), 0.3) * ${(FACE / 1.5708).toFixed(1)}));
            c = textureLod(uSeen, p, level).rgb;
          }
          else c = mix(vec3(0.20, 0.23, 0.15), mix(vec3(0.75, 0.86, 0.98), vec3(0.32, 0.52, 0.86), smoothstep(0.0, 0.7, ray.y)), smoothstep(-0.03, 0.03, ray.y));
          #ifdef LIVE
            c = mix(c, near.rgb / max(near.a, 0.01), near.a);
          #endif
          gl_FragColor = vec4(min(c, vec3(6.0)) * uTint, 1.0);
          #include <colorspace_fragment>
        }`,
    });
  }

  capture(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
    this.seen ??= new THREE.WebGLCubeRenderTarget(FACE, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
    this.far ??= new THREE.WebGLCubeRenderTarget(FACE, { format: THREE.RedFormat, type: THREE.HalfFloatType, depthBuffer: false });
    const side = new THREE.WebGLRenderTarget(FACE, FACE, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(FACE, FACE, THREE.UnsignedIntType) });
    const light = copier('uniform sampler2D uFrom; varying vec2 vUv; void main() { gl_FragColor = texture2D(uFrom, vUv); }', side.texture);
    const metres = copier(/* glsl */ `uniform sampler2D uFrom; varying vec2 vUv; void main() {
      float z = ${(this.from * FAR).toFixed(1)} / (${FAR}.0 - texture2D(uFrom, vUv).r * ${(FAR - this.from).toFixed(1)});
      gl_FragColor = vec4(1.0 / min(z * length(vec3(vUv * 2.0 - 1.0, 1.0)), ${FAR}.0), 0.0, 0.0, 1.0); }`, side.depthTexture!);
    // Only the six directions of this camera are used: it cannot keep distances itself.
    const probe = new THREE.CubeCamera(this.from, FAR, this.seen), hidden: THREE.Object3D[] = [];
    probe.position.copy(this.at);
    probe.coordinateSystem = renderer.coordinateSystem;
    probe.updateCoordinateSystem();
    probe.updateMatrixWorld(true);
    scene.traverse((o) => { if (o.visible && MOVING.test(o.name)) { o.visible = false; hidden.push(o); } });
    const before = renderer.getRenderTarget(), tone = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping;
    probe.children.forEach((camera, i) => {
      renderer.setRenderTarget(side); renderer.clear(); renderer.render(scene, camera as THREE.PerspectiveCamera);
      // Mipmaps are made after a side is drawn. Once, after the last, is enough.
      this.seen!.texture.generateMipmaps = i === 5;
      renderer.setRenderTarget(this.seen, i); renderer.render(light, flat);
      renderer.setRenderTarget(this.far, i); renderer.render(metres, flat);
    });
    renderer.setRenderTarget(before);
    renderer.toneMapping = tone;
    for (const one of hidden) one.visible = true;
    side.depthTexture!.dispose(); side.dispose(); light.material.dispose(); metres.material.dispose();
    const { uSeen, uFar, uReady } = this.material.uniforms;
    uSeen.value = this.seen.texture; uFar.value = this.far.texture; uReady.value = 1;
  }

  dispose(): void { this.seen?.dispose(); this.far?.dispose(); this.material.dispose(); }
}
