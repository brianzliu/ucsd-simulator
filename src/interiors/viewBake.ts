/** Takes the pictures that `windowViews.ts` shows. Runs in the interior lab only, never in the game. */
import * as THREE from 'three';
import { FACE, FACES, FAR_FACE, VIEW_GLSL } from './viewCode';

const COPY = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** `eye` is in the room as it stands, lifted. Returns both pictures as six faces in two rows of three. */
export function bakeView(renderer: THREE.WebGLRenderer, scene: THREE.Scene, eye: THREE.Vector3): { light: HTMLCanvasElement; far: HTMLCanvasElement } {
  const near = 0.08, end = 300;
  const camera = new THREE.PerspectiveCamera(90, 1, near, end);
  camera.position.copy(eye);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.Scene(), still = new THREE.Camera();
  quad.frustumCulled = false; flat.add(quad);
  const shoot = (size: number, far: boolean): HTMLCanvasElement => {
    const wide = far ? size : size * 2;
    const taken = new THREE.WebGLRenderTarget(wide, wide, far
      ? { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(wide, wide, THREE.FloatType) }
      : { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const packed = new THREE.WebGLRenderTarget(size, size);
    const material = new THREE.ShaderMaterial({
      vertexShader: COPY, depthTest: false, depthWrite: false, uniforms: { uMap: { value: far ? taken.depthTexture : taken.texture } },
      fragmentShader: /* glsl */ `uniform sampler2D uMap; varying vec2 vUv; ${VIEW_GLSL}
        void main() {
          vec4 c = texture2D(uMap, vUv);
          ${far ? `float z = c.r * 2.0 - 1.0, d = ${(2 * near * end).toFixed(4)} / (${(end + near).toFixed(4)} - z * ${(end - near).toFixed(4)});
          gl_FragColor = vec4(packFar(d * length(vec3(vUv * 2.0 - 1.0, 1.0))), 1.0);` : 'gl_FragColor = vec4(packLight(c.rgb), 1.0);'}
        }`,
    });
    quad.material = material;
    const canvas = document.createElement('canvas'), pixels = new Uint8Array(size * size * 4);
    canvas.width = size * 3; canvas.height = size * 2;
    const ink = canvas.getContext('2d')!, picture = ink.createImageData(size, size);
    FACES.forEach(({ look, up }, i) => {
      camera.up.set(...up);
      camera.lookAt(eye.x + look[0], eye.y + look[1], eye.z + look[2]);
      renderer.setRenderTarget(taken); renderer.clear(); renderer.render(scene, camera);
      renderer.setRenderTarget(packed); renderer.render(flat, still);
      renderer.readRenderTargetPixels(packed, 0, 0, size, size, pixels);
      for (let row = 0; row < size; row++) picture.data.set(pixels.subarray((size - 1 - row) * size * 4, (size - row) * size * 4), row * size * 4);
      ink.putImageData(picture, (i % 3) * size, Math.floor(i / 3) * size);
    });
    renderer.setRenderTarget(null);
    taken.dispose(); packed.dispose(); material.dispose();
    return canvas;
  };
  return { light: shoot(FACE, false), far: shoot(FAR_FACE, true) };
}
