import * as THREE from 'three';
import { GROUND_NOISE_GLSL } from '../../engine/groundDetail';
import { drawn } from '../../engine/quality';
import { LAND_COVER_GLSL } from '../landCover';
import { OCEAN_Y, sampleElevation } from '../terrain';
import { groundClassGlsl } from '../terrainMaterial';
import { mulberry32 } from './atlas';

/** Edge of the captured square in metres, and its resolution. */
const SPAN = 56;
const TEXELS = 512;
/** Camera travel before the capture is refreshed. Blades reach SPAN / 2 minus this. */
const REFRESH = 4;
/** From higher than this above the ground no blade is wider than a pixel. */
const MAX_HEIGHT = 24;
const SOLID_LAYER = 29;
const SOIL_LAYER = 30;

type Strand = 'turf' | 'wild' | 'litter';

interface CarpetSpec { strand: Strand; step: number; from: number; to: number; geometry: () => THREE.BufferGeometry }

/** Blades as single triangles. \`aSide\` is half the blade's width, kept apart so the shader can widen far blades. */
function tuft(seed: number, blades: number, spread: number, halfWidth: number, lean: number): THREE.BufferGeometry {
  const rng = mulberry32(seed), position: number[] = [], side: number[] = [];
  for (let i = 0; i < blades; i++) {
    const angle = rng() * Math.PI * 2, reach = Math.sqrt(rng()) * spread, face = rng() * Math.PI;
    const x = Math.cos(angle) * reach, z = Math.sin(angle) * reach, tip = 0.62 + 0.38 * rng(), out = lean * (0.3 + rng());
    const bend = rng() * Math.PI * 2;
    position.push(x, 0, z, x, 0, z, x + Math.cos(bend) * out, tip, z + Math.sin(bend) * out);
    side.push(Math.cos(face) * halfWidth, Math.sin(face) * halfWidth, -Math.cos(face) * halfWidth, -Math.sin(face) * halfWidth, 0, 0);
  }
  return strandGeometry(position, side);
}

/** Two sickle leaves and a curl of bark, each a folded sliver lying on the ground. */
function fallenLeaves(): THREE.BufferGeometry {
  const rng = mulberry32(411), position: number[] = [], side: number[] = [];
  for (const [length, half] of [[0.055, 0.007], [0.045, 0.008], [0.085, 0.009]]) {
    const a = rng() * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), x = (rng() - 0.5) * 0.2, z = (rng() - 0.5) * 0.2, lift = 0.006 + rng() * 0.01;
    const [p, q, r] = [[x - c * length, 0.002, z - s * length], [x, lift, z], [x + c * length, 0.003 + rng() * 0.02, z + s * length]];
    position.push(...p, ...q, ...q, ...q, ...q, ...r);
    side.push(0, 0, -s * half, c * half, s * half, -c * half, s * half, -c * half, -s * half, c * half, 0, 0);
  }
  return strandGeometry(position, side);
}

function strandGeometry(position: number[], side: number[]): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 2));
  return geometry;
}

const CARPETS: CarpetSpec[] = [
  { strand: 'turf', step: 0.075, from: 0, to: 6.5, geometry: () => tuft(5, 6, 0.045, 0.0024, 0.35) },
  { strand: 'turf', step: 0.165, from: 5.5, to: 23, geometry: () => tuft(9, 5, 0.1, 0.0042, 0.35) },
  { strand: 'wild', step: 0.27, from: 0, to: 24, geometry: () => tuft(21, 11, 0.045, 0.0032, 0.55) },
  { strand: 'litter', step: 0.17, from: 0, to: 12, geometry: fallenLeaves },
];

const STRAND_GLSL: Record<Strand, string> = {
  turf: /* glsl */ `
    keep = kind == 1.0 ? 1.0 : 0.0;
    height = 0.032 + 0.034 * h3;
    vec3 tint = soil.z < 0.0 ? mix(unpackTint(-soil.z), gdLawnTint(root, 0.5), 0.8) : gdLawnTint(root, soil.z);
    tint *= mix(vec3(0.86, 0.94, 0.8), vec3(1.22, 1.1, 1.0), h4);
    vStrand = tint * mix(0.62, 1.32, position.y);`,
  wild: /* glsl */ `
    float patchy = gdNoise(root * 0.55 + 11.0) * 0.65 + gdNoise(root * 1.9) * 0.35;
    float lush = max(soil.z, 0.0);
    keep = kind == 5.0 && h3 < smoothstep(0.42, 0.72, patchy + lush * 0.25 - soil.w * 0.22) * 0.85 ? 1.0 : 0.0;
    height = (0.10 + 0.24 * h4 * h4) * (0.75 + 0.5 * patchy);
    vec3 straw = gdLinear(mix(vec3(0.56, 0.485, 0.31), vec3(0.72, 0.65, 0.45), h2));
    vec3 green = gdLinear(mix(vec3(0.34, 0.40, 0.19), vec3(0.46, 0.50, 0.26), h2));
    vStrand = mix(straw, green, smoothstep(0.3, 0.65, lush + (h1 - 0.5) * 0.4)) * mix(0.6, 1.15, position.y);`,
  litter: /* glsl */ `
    float grove = kind == 5.0 ? smoothstep(0.2, 0.6, soil.w) : kind == 3.0 ? 0.35 * soil.w : kind == 1.0 ? 0.10 * smoothstep(0.3, 0.8, soil.w) : 0.0;
    keep = h3 < grove ? 1.0 : 0.0;
    height = 1.0;
    vec3 leaf = h4 < 0.5 ? mix(vec3(0.52, 0.40, 0.27), vec3(0.66, 0.54, 0.38), h4 * 2.0) : h4 < 0.8 ? vec3(0.48, 0.32, 0.22) : vec3(0.62, 0.58, 0.49);
    vStrand = gdLinear(leaf) * (0.8 + 0.4 * h2);`,
};

/**
 * Real grass, dry tufts and fallen leaves around the camera.
 *
 * Every few metres of travel the ground around the camera is drawn once from above into a small float texture:
 * its height, its kind and its tint, with anything built on it marked as solid. The vertex shader reads that
 * texture at each blade's root, so blades stand on the drawn surface, stop at every kerb, wall and bench, and
 * cost nothing at load time. Blade positions hash from world cells and stay put while the camera moves.
 */
export function createGroundCarpet(world: THREE.Group, terrain: THREE.Object3D): THREE.Group {
  const group = new THREE.Group();
  group.name = 'ground_carpet';
  const soilUniforms = terrain.getObjectByName('ucsd_terrain_mesh')?.userData.groundUniforms as Record<string, THREE.IUniform> | undefined;
  if (typeof document === 'undefined' || !soilUniforms) return group;

  const target = new THREE.WebGLRenderTarget(TEXELS, TEXELS, {
    type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false,
  });
  const overhead = new THREE.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 0, 60);
  overhead.up.set(0, 0, -1);
  const uniforms = {
    uSoil: { value: target.texture }, uCentre: { value: new THREE.Vector2(1e6, 1e6) }, uEye: { value: new THREE.Vector3() },
    uTime: { value: 0 }, uPixel: { value: 0.0015 },
  };

  const captureVertex = /* glsl */ `
    varying vec3 vAt; varying vec3 vUpward;
    void main() {
      mat4 model = modelMatrix;
      #ifdef USE_INSTANCING
        model = modelMatrix * instanceMatrix;
      #endif
      vec4 at = model * vec4(position, 1.0);
      vAt = at.xyz; vUpward = normal;
      gl_Position = projectionMatrix * viewMatrix * at;
    }`;
  const solid = new THREE.ShaderMaterial({
    vertexShader: captureVertex, side: THREE.DoubleSide,
    fragmentShader: 'varying vec3 vAt; void main() { gl_FragColor = vec4(vAt.y, 0.0, 0.0, 0.0); }',
  });
  const soil = new THREE.ShaderMaterial({
    vertexShader: captureVertex, uniforms: soilUniforms,
    fragmentShader: `varying vec3 vAt; varying vec3 vUpward;
      ${GROUND_NOISE_GLSL} ${LAND_COVER_GLSL} ${groundClassGlsl(OCEAN_Y)}
      void main() {
        Ground g = classifyGround(vAt, normalize(vUpward));
        // The coast module paints its own sage, sand and rock on the bluffs.
        bool bluff = vAt.x < -1000.0 && vAt.z < 560.0 && g.kind > 2;
        gl_FragColor = vec4(vAt.y, g.edge < 0.02 || bluff ? 0.0 : float(g.kind) + 1.0, g.fields.y, g.fields.x);
      }`,
  });
  /** Lawns and beds that the district modules lay over the terrain keep their own colour. */
  const authored = new Map<THREE.Material, THREE.ShaderMaterial>();
  const authoredSoil = (material: THREE.MeshStandardMaterial): THREE.ShaderMaterial => {
    let capture = authored.get(material);
    if (!capture) {
      const { r, g, b } = material.color;
      const byte = (v: number) => Math.round(Math.min(1, v) * 255);
      // A lawn coloured per vertex shows the campus mean instead.
      const tint = material.vertexColors ? 0.5 : -(1 + byte(r) * 65536 + byte(g) * 256 + byte(b));
      capture = new THREE.ShaderMaterial({
        vertexShader: captureVertex, uniforms: { uKind: { value: material.userData.surfaceKind === 'lawn' ? 1 : 3 }, uTint: { value: tint } },
        fragmentShader: 'uniform float uKind; uniform float uTint; varying vec3 vAt; void main() { gl_FragColor = vec4(vAt.y, uKind, uTint, 0.0); }',
      });
      authored.set(material, capture);
    }
    return capture;
  };

  const soils: Array<{ mesh: THREE.Mesh; capture: THREE.Material }> = [];
  terrain.getObjectByName('ucsd_terrain_mesh')!.children.forEach((mesh) => soils.push({ mesh: mesh as THREE.Mesh, capture: soil }));
  const visit = (object: THREE.Object3D): void => {
    if (object === terrain || object.name === 'ucsd_foliage' || object.name === 'door_mats_light' || object.userData.light) return;
    if (object instanceof THREE.Mesh && !Array.isArray(object.material)) {
      const kind = object.material.userData.surfaceKind;
      if ((kind === 'lawn' || kind === 'mulch' || kind === 'earth') && !(object instanceof THREE.InstancedMesh)) {
        soils.push({ mesh: object, capture: authoredSoil(object.material) });
      } else object.layers.enable(SOLID_LAYER);
    } else if (object instanceof THREE.Mesh) object.layers.enable(SOLID_LAYER);
    object.children.forEach(visit);
  };
  visit(world);
  for (const { mesh } of soils) mesh.layers.enable(SOIL_LAYER);

  const clear = new THREE.Color(0, 0, 0);
  const previousClear = new THREE.Color();
  function capture(renderer: THREE.WebGLRenderer, scene: THREE.Scene, eye: THREE.Vector3): void {
    // Snap to texels so blades do not hop between neighbouring samples.
    const texel = SPAN / TEXELS, x = Math.round(eye.x / texel) * texel, z = Math.round(eye.z / texel) * texel;
    uniforms.uCentre.value.set(x, z);
    overhead.position.set(x, eye.y + 2.2, z);
    overhead.lookAt(x, eye.y - 10, z);
    overhead.updateMatrixWorld();
    const { background, overrideMaterial, matrixWorldAutoUpdate } = scene;
    const bound = renderer.getRenderTarget(), shadows = renderer.shadowMap.autoUpdate, alpha = renderer.getClearAlpha(), { autoClear } = renderer;
    renderer.getClearColor(previousClear);
    const drawn = soils.map(({ mesh }) => mesh.material);
    renderer.shadowMap.autoUpdate = false;
    scene.matrixWorldAutoUpdate = false;
    scene.background = null;
    renderer.setRenderTarget(target);
    renderer.setClearColor(clear, 0);
    renderer.autoClear = false;
    renderer.clear();
    scene.overrideMaterial = solid;
    overhead.layers.set(SOLID_LAYER);
    renderer.render(scene, overhead);
    scene.overrideMaterial = null;
    soils.forEach(({ mesh, capture: material }) => { mesh.material = material; });
    overhead.layers.set(SOIL_LAYER);
    renderer.render(scene, overhead);
    soils.forEach(({ mesh }, i) => { mesh.material = drawn[i]; });
    Object.assign(scene, { background, overrideMaterial, matrixWorldAutoUpdate });
    renderer.autoClear = autoClear;
    renderer.shadowMap.autoUpdate = shadows;
    renderer.setClearColor(previousClear, alpha);
    renderer.setRenderTarget(bound);
  }

  const eye = new THREE.Vector3();
  let grounded = true;
  const prepare = (renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void => {
    eye.setFromMatrixPosition(camera.matrixWorld);
    uniforms.uEye.value.copy(eye);
    uniforms.uTime.value = performance.now() / 1000;
    if (camera instanceof THREE.PerspectiveCamera) {
      uniforms.uPixel.value = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.max(1, renderer.domElement.height);
    }
    const { uCentre } = uniforms;
    if (Math.abs(eye.x - uCentre.value.x) < REFRESH && Math.abs(eye.z - uCentre.value.y) < REFRESH && Math.abs(eye.y - capturedY) < REFRESH) return;
    capturedY = eye.y;
    grounded = eye.y - sampleElevation(eye.x, eye.z) < MAX_HEIGHT;
    if (grounded) capture(renderer, scene, eye);
    else uCentre.value.set(eye.x, eye.z);
  };
  let capturedY = 1e6;

  for (const spec of CARPETS) {
    const base = spec.geometry();
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', base.getAttribute('position'));
    geometry.setAttribute('aSide', base.getAttribute('aSide'));
    const cells: number[] = [], reach = Math.ceil(spec.to / spec.step);
    for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) {
      const d = Math.hypot(i, j) * spec.step;
      if (d <= spec.to && d >= spec.from - spec.step) cells.push(i, j);
    }
    // In random order, so that drawing only the first part thins the grass evenly.
    const rng = mulberry32(97);
    for (let i = cells.length / 2 - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1)) * 2, k = i * 2;
      [cells[k], cells[k + 1], cells[j], cells[j + 1]] = [cells[j], cells[j + 1], cells[k], cells[k + 1]];
    }
    geometry.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array(cells), 2));
    geometry.instanceCount = cells.length / 2;
    const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    material.name = `carpet_${spec.strand}_${spec.to}`;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec2 aCell; attribute vec2 aSide;
          uniform sampler2D uSoil; uniform vec2 uCentre; uniform vec3 uEye; uniform float uTime; uniform float uPixel;
          varying vec3 vStrand;
          ${GROUND_NOISE_GLSL}
          vec3 unpackTint(float code) {
            code -= 1.0;
            float r = floor(code / 65536.0), g = floor((code - r * 65536.0) / 256.0);
            return vec3(r, g, code - r * 65536.0 - g * 256.0) / 255.0;
          }
          vec4 soilTexel(ivec2 at) { return texelFetch(uSoil, clamp(at, ivec2(0), ivec2(${TEXELS - 1})), 0); }`)
        .replace('#include <beginnormal_vertex>', `
          vec2 cell = floor(uEye.xz / ${spec.step.toFixed(4)}) + aCell;
          float h1 = gdHash(cell), h2 = gdHash(cell + 31.7), h3 = gdHash(cell + 67.3), h4 = gdHash(cell + 113.9);
          vec2 root = (cell + vec2(h1, h2)) * ${spec.step.toFixed(4)};
          float away = distance(root, uEye.xz);
          vec3 objectNormal = vec3(0.0, 1.0, 0.0);
          vec3 transformed = vec3(0.0);
          float keep = 0.0;
          vStrand = vec3(0.0);
          vec2 toRoot = vec2(root.x - uCentre.x, uCentre.y - root.y) / ${SPAN.toFixed(1)} + 0.5;
          float near = ${spec.from > 0 ? `smoothstep(${(spec.from - 0.1).toFixed(2)}, ${(spec.from + 0.9).toFixed(2)}, away)` : '1.0'};
          float fade = near * (1.0 - smoothstep(${(spec.to * 0.55).toFixed(2)}, ${spec.to.toFixed(2)}, away + (h1 - 0.5) * 2.0));
          // Skip the texture reads for blades outside the view.
          vec4 seen = projectionMatrix * viewMatrix * vec4(root.x, uEye.y - 1.5, root.y, 1.0);
          if (fade > 0.02 && (away < 3.0 || (seen.w > 0.0 && abs(seen.x) < seen.w * 1.25))) {
            vec2 at = toRoot * ${TEXELS.toFixed(1)};
            vec4 soil = soilTexel(ivec2(at));
            float kind = soil.y;
            if (kind > 0.5) {
              float height = 0.0;
              ${STRAND_GLSL[spec.strand]}
              if (keep > 0.5) {
                vec2 f = at - 0.5; ivec2 c = ivec2(floor(f)); f -= vec2(c);
                float ya = soilTexel(c).x, yb = soilTexel(c + ivec2(1, 0)).x, yc = soilTexel(c + ivec2(0, 1)).x, yd = soilTexel(c + ivec2(1, 1)).x;
                float y = mix(mix(ya, yb, f.x), mix(yc, yd, f.x), f.y);
                // Beside a wall or a kerb the neighbours belong to it, so trust the root's own height.
                if (abs(y - soil.x) > 0.12) y = soil.x;
                else objectNormal = normalize(vec3(ya - yb + yc - yd, ${(2 * SPAN / TEXELS).toFixed(4)}, yc + yd - ya - yb));
                float turn = h4 * 6.2832, cs = cos(turn), sn = sin(turn);
                mat2 spin = mat2(cs, sn, -sn, cs);
                float size = ${spec.strand === 'turf' ? '1.0' : spec.strand === 'wild' ? '(0.8 + 0.6 * h1)' : '(0.75 + 0.6 * h1)'};
                vec2 flat2 = spin * position.xz * ${spec.strand === 'litter' ? 'size' : spec.strand === 'turf' ? 'vec2(1.0)' : 'size'} ${spec.strand === 'litter' ? '' : '* mix(1.0, height * 6.0, position.y)'};
                float broaden = max(1.0, away * uPixel * 0.55 / ${spec.strand === 'litter' ? '0.007' : spec.strand === 'wild' ? '0.0032' : spec.from > 0 ? '0.0042' : '0.0024'});
                vec2 across = spin * aSide * min(broaden, 6.0);
                float sway = position.y * position.y * height * ${spec.strand === 'litter' ? '0.0' : '0.18'} * sin(uTime * 1.7 + root.x * 0.6 + root.y * 0.4 + h1 * 2.0);
                transformed = vec3(root.x + flat2.x + across.x + sway, y + position.y * height * fade, root.y + flat2.y + across.y + sway * 0.5);
                transformed.xz = mix(root, transformed.xz, min(1.0, fade * 1.6));
              }
            }
          }`)
        .replace('#include <begin_vertex>', '')
        .replace('#include <project_vertex>', '#include <project_vertex>\nif (keep < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vStrand;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb = vStrand;')
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
    };
    material.customProgramCacheKey = () => material.name;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = material.name;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.userData.source = 'foliage:ground_carpet';
    mesh.raycast = () => {};
    mesh.onBeforeRender = (renderer, scene, camera) => {
      prepare(renderer, scene as THREE.Scene, camera);
      geometry.instanceCount = grounded ? Math.floor(cells.length / 2 * drawn.quality.grass) : 0;
    };
    group.add(mesh);
  }
  group.children[0].userData.extraDisposableTextures = [target];
  return group;
}
