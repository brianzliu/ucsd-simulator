/** Takes the pictures that `windowViews.ts` shows. Runs in the interior lab only, never in the game. */
import * as THREE from 'three';
import type { GlassPlane } from './site';
import { FACE, FACES, FAR_BLOCK, FAR_FACE, FRONT, SKIN, VIEW_FAR, VIEW_GLSL } from './viewCode';

const COPY = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** Joins each block of distances into one that leans to the farthest, so that walls outweigh what stands before them. Red and green hold 16 bits. */
function join(from: Float32Array, size: number, out: Uint8ClampedArray): void {
  const side = size / FAR_BLOCK;
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    let sum = 0;
    for (let j = 0; j < FAR_BLOCK; j++) for (let i = 0; i < FAR_BLOCK; i++) sum += Math.min(VIEW_FAR, from[((size - 1 - y * FAR_BLOCK - j) * size + x * FAR_BLOCK + i) * 4]) ** 4;
    const v = Math.round(Math.sqrt((sum / FAR_BLOCK ** 2) ** 0.25 / VIEW_FAR) * 65535), at = (y * side + x) * 4;
    out[at] = v >> 8; out[at + 1] = v & 255; out[at + 2] = 0; out[at + 3] = 255;
  }
}

/** `eye` is in the room as it stands, lifted. Returns the picture and the distances, each as six faces in two rows of three. */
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
    const packed = new THREE.WebGLRenderTarget(size, size, far ? { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter } : {});
    const material = new THREE.ShaderMaterial({
      vertexShader: COPY, depthTest: false, depthWrite: false, uniforms: { uMap: { value: far ? taken.depthTexture : taken.texture } },
      fragmentShader: /* glsl */ `uniform sampler2D uMap; varying vec2 vUv; ${VIEW_GLSL}
        void main() {
          vec4 c = texture2D(uMap, vUv);
          ${far ? `float z = c.r * 2.0 - 1.0, d = ${(2 * near * end).toFixed(4)} / (${(end + near).toFixed(4)} - z * ${(end - near).toFixed(4)});
          gl_FragColor = vec4(d * length(vec3(vUv * 2.0 - 1.0, 1.0)), 0.0, 0.0, 1.0);` : 'gl_FragColor = vec4(packLight(c.rgb), 1.0);'}
        }`,
    });
    quad.material = material;
    const canvas = document.createElement('canvas'), pixels = far ? new Float32Array(size * size * 4) : new Uint8Array(size * size * 4), side = far ? size / FAR_BLOCK : size;
    canvas.width = side * 3; canvas.height = side * 2;
    const ink = canvas.getContext('2d')!, picture = ink.createImageData(side, side);
    FACES.forEach(({ look, up }, i) => {
      camera.up.set(...up);
      camera.lookAt(eye.x + look[0], eye.y + look[1], eye.z + look[2]);
      renderer.setRenderTarget(taken); renderer.clear(); renderer.render(scene, camera);
      renderer.setRenderTarget(packed); renderer.render(flat, still);
      renderer.readRenderTargetPixels(packed, 0, 0, size, size, pixels);
      if (far) join(pixels as Float32Array, size, picture.data);
      else for (let row = 0; row < size; row++) picture.data.set(pixels.subarray((size - 1 - row) * size * 4, (size - row) * size * 4), row * size * 4);
      ink.putImageData(picture, (i % 3) * side, Math.floor(i / 3) * side);
    });
    renderer.setRenderTarget(null);
    taken.dispose(); packed.dispose(); material.dispose();
    return canvas;
  };
  return { light: shoot(FACE, false), far: shoot(FAR_FACE * FAR_BLOCK, true) };
}

/** The room as seen from `eye`, outdoors before the glass. What stands before the glass, and the wall itself, is cut away. */
export function bakeFront(renderer: THREE.WebGLRenderer, scene: THREE.Scene, eye: THREE.Vector3, { nx, nz, back }: GlassPlane): HTMLCanvasElement {
  const { width, height, side, down, up } = FRONT, near = 0.1;
  const camera = new THREE.PerspectiveCamera();
  camera.position.copy(eye); camera.lookAt(eye.x - nx, eye.y, eye.z - nz); camera.updateMatrixWorld();
  camera.projectionMatrix.makePerspective(-side * near, side * near, up * near, -down * near, near, 300);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  const taken = new THREE.WebGLRenderTarget(width * 2, height * 2, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const packed = new THREE.WebGLRenderTarget(width, height), flat = new THREE.Scene(), pixels = new Uint8Array(width * height * 4);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    vertexShader: COPY, depthTest: false, depthWrite: false, uniforms: { uMap: { value: taken.texture } },
    fragmentShader: `uniform sampler2D uMap; varying vec2 vUv; ${VIEW_GLSL} void main() { gl_FragColor = vec4(packLight(texture2D(uMap, vUv).rgb), 1.0); }`,
  }));
  quad.frustumCulled = false; flat.add(quad);
  const before = renderer.clippingPlanes;
  renderer.clippingPlanes = [new THREE.Plane(new THREE.Vector3(-nx, 0, -nz), back - SKIN)];
  renderer.setRenderTarget(taken); renderer.clear(); renderer.render(scene, camera);
  renderer.clippingPlanes = before;
  renderer.setRenderTarget(packed); renderer.render(flat, new THREE.Camera());
  renderer.readRenderTargetPixels(packed, 0, 0, width, height, pixels);
  renderer.setRenderTarget(null);
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  const ink = canvas.getContext('2d')!, picture = ink.createImageData(width, height);
  for (let row = 0; row < height; row++) picture.data.set(pixels.subarray((height - 1 - row) * width * 4, (height - row) * width * 4), row * width * 4);
  ink.putImageData(picture, 0, 0);
  taken.dispose(); packed.dispose(); quad.material.dispose(); quad.geometry.dispose();
  return canvas;
}
