/** The campus seen from inside. It is photographed all round once, as the player walks in, so it has the hour and the weather of that moment. */
import * as THREE from 'three';
import { handheld } from '../engine/device';
import { LIFT } from './site';

/** The scenery is taken to stand on a ball this far around the camera, which gives it a little movement behind the glass. */
const ROUND = 38;

export class Outlook {
  readonly material: THREE.ShaderMaterial;
  private target: THREE.WebGLCubeRenderTarget | null = null;

  /** `at` is in the real world, just outside the glass and clear of the wall. */
  constructor(readonly at: THREE.Vector3) {
    this.material = new THREE.ShaderMaterial({
      name: 'outlook', side: THREE.DoubleSide,
      uniforms: { uSeen: { value: null }, uReady: { value: 0 }, uAt: { value: at.clone().setY(at.y + LIFT) } },
      vertexShader: /* glsl */ `varying vec3 vAt; void main() {
        vec4 at = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          at = instanceMatrix * at;
        #endif
        at = modelMatrix * at; vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }`,
      fragmentShader: /* glsl */ `uniform samplerCube uSeen; uniform float uReady; uniform vec3 uAt; varying vec3 vAt;
        void main() {
          vec3 ray = normalize(vAt - cameraPosition), q = vAt - uAt;
          float b = dot(q, ray), t = -b + sqrt(max(b * b - dot(q, q) + ${(ROUND * ROUND).toFixed(1)}, 0.0));
          vec3 d = q + ray * t, c;
          if (uReady > 0.5) c = textureCube(uSeen, d).rgb;
          else c = mix(vec3(0.20, 0.23, 0.15), mix(vec3(0.75, 0.86, 0.98), vec3(0.32, 0.52, 0.86), smoothstep(0.0, 0.7, ray.y)), smoothstep(-0.03, 0.03, ray.y));
          gl_FragColor = vec4(min(c, vec3(6.0)), 1.0);
          #include <colorspace_fragment>
        }`,
    });
  }

  capture(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
    this.target ??= new THREE.WebGLCubeRenderTarget(handheld ? 256 : 768, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const probe = new THREE.CubeCamera(0.3, 2900, this.target);
    probe.position.copy(this.at);
    probe.update(renderer, scene);
    this.material.uniforms.uSeen.value = this.target.texture;
    this.material.uniforms.uReady.value = 1;
  }

  dispose(): void { this.target?.dispose(); this.material.dispose(); }
}
