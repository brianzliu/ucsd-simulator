import * as THREE from 'three';
import { lightUniforms, SKY_GLSL, skyUniforms } from '../../../engine/skyColours';

/** One row of blue gums on a clear background, 40 m long and 20 m high. It repeats along the wall. */
function groveRow() {
  if (typeof document === 'undefined') return null; // map checks run in Node
  const W = 1024, H = 512, S = W / 40, canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d')!;
  let s = 90210;
  const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const wrapped = (draw: (shift: number) => void, x: number, reach: number) => { draw(0); if (x < reach) draw(W); if (x > W - reach) draw(-W); };
  const leaves = ['#2f3d25', '#40522f', '#52653a', '#6a7a48', '#83904f', '#99a066'];
  for (let i = 0; i < 9; i++) {
    const x = (i + 0.2 + next() * 0.6) * W / 9, high = (13 + next() * 6) * S, thick = (0.2 + next() * 0.22) * S, lean = (next() - 0.5) * 3 * S;
    wrapped((shift) => {
      const keep = s;
      const bark = g.createLinearGradient(x + shift - thick, 0, x + shift + thick, 0);
      bark.addColorStop(0, '#d9cbb4'); bark.addColorStop(0.55, '#a89882'); bark.addColorStop(1, '#5f5446');
      g.strokeStyle = bark; g.lineCap = 'round';
      const limb = (x0: number, y0: number, x1: number, y1: number, w: number) => { g.lineWidth = w; g.beginPath(); g.moveTo(x0 + shift, H - y0); g.quadraticCurveTo((x0 + x1) / 2 + shift + (next() - 0.5) * w * 2, H - (y0 + y1) / 2, x1 + shift, H - y1); g.stroke(); };
      limb(x, -4, x + lean * 0.6, high * 0.62, thick * 2);
      for (let k = 0; k < 6; k++) {
        const from = 0.36 + k * 0.05, to: [number, number] = [x + lean + (next() - 0.5) * 7.4 * S, high * (0.6 + next() * 0.4)];
        limb(x + lean * from, high * from, to[0], to[1], thick * (0.9 - k * 0.08));
        for (let c = 0; c < 3; c++) {
          const cx = to[0] + (next() - 0.5) * 2.6 * S, cy = to[1] + (next() - 0.4) * 1.8 * S, r = (0.7 + next() * 0.9) * S;
          for (let n = 0; n < 62; n++) {
            const a = next() * 6.283, d = Math.sqrt(next()) * r, up = Math.sin(a) * d * 0.6;
            // Leaves hang, and the top of each clump catches the light.
            g.fillStyle = leaves[Math.min(5, Math.max(0, Math.floor(2.4 + up / r * 3 + next() * 2)))];
            g.save(); g.translate(cx + Math.cos(a) * d + shift, H - cy - up); g.rotate((next() - 0.5) * 1.3); g.fillRect(-1, -3, 2 + next(), 5 + next() * 4); g.restore();
          }
        }
      }
      if (shift === 0) return;
      s = keep;
    }, x, 9 * S);
  }
  for (let i = 0; i < 1500; i++) { g.fillStyle = leaves[Math.floor(next() * 4)]; const x = next() * W, y = Math.pow(next(), 2.2) * (1.1 + 0.8 * Math.sin(x * 0.05)) * S; g.fillRect(x, H - y, 2, 5); }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/**
 * Mirror glass for the Forum's wall. A real reflection would draw the campus twice, so the shader follows each
 * reflected ray to the bark on the ground, to three rows of gums in front of the wall, and to the sky of the hour.
 */
export function groveMirror(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ color: 0x8d9690, roughness: 0.2, metalness: 0.9 });
  const row = groveRow();
  if (!row) return material;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, skyUniforms, lightUniforms, { uRow: { value: row } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMirrorAt, vMirrorFacing;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 mirrorAt = vec4(transformed, 1.0); vec3 mirrorFacing = objectNormal;
        #ifdef USE_INSTANCING
          mirrorAt = instanceMatrix * mirrorAt; mirrorFacing = mat3(instanceMatrix) * (mirrorFacing / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)));
        #endif
        vMirrorAt = (modelMatrix * mirrorAt).xyz; vMirrorFacing = mat3(modelMatrix) * mirrorFacing;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vMirrorAt, vMirrorFacing;
        uniform sampler2D uRow; uniform vec3 uLight, uAmbient;
        ${SKY_GLSL}
        vec3 mirrored() {
          vec3 n = normalize(vMirrorFacing), ray = reflect(normalize(vMirrorAt - cameraPosition), n);
          vec3 along = normalize(vec3(-n.z, 0.0, n.x));
          float away = max(dot(ray, n), 0.02), floorY = 15.5;
          vec3 lit = uAmbient + uLight * 0.62, sky = skyClouds(ray, skyClear(vec3(ray.x, max(ray.y, 0.02), ray.z)), 1.0);
          vec3 seen = sky;
          if (ray.y < 0.0) {
            vec3 at = vMirrorAt + ray * (floorY - vMirrorAt.y) / ray.y;
            float mottle = texture2D(uSkyNoise, at.xz * 0.11).r * 0.6 + texture2D(uSkyNoise, at.xz * 0.9).r * 0.5;
            seen = mix(vec3(0.075, 0.045, 0.028), vec3(0.26, 0.165, 0.10), mottle) * lit;
          }
          for (int i = 2; i >= 0; i--) {
            float gap = i == 0 ? 8.0 : i == 1 ? 17.0 : 30.0;
            vec3 at = vMirrorAt + ray * gap / away;
            vec2 uv = vec2(dot(at, along) / 40.0 + float(i) * 0.37, (at.y - floorY) / (20.0 + float(i)));
            if (uv.y < 0.0 || uv.y > 1.0) continue;
            vec4 tree = texture2D(uRow, uv);
            float haze = float(i) * 0.1;
            seen = mix(seen, mix(tree.rgb / max(tree.a, 0.2) * lit, sky * 0.7, haze), smoothstep(0.25, 0.75, tree.a));
          }
          return seen * vec3(0.80, 0.86, 0.84);
        }`)
      .replace('#include <opaque_fragment>', 'if (abs(vMirrorFacing.y) < 0.5) outgoingLight = mirrored();\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => 'grove-mirror';
  return material;
}
