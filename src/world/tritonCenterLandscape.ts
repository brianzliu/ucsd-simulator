import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { proceduralSurfaceMaterial } from '../engine/proceduralSurface';
import type { UcsdTextureSet } from '../engine/textures';
import type { ColliderBox, PathSpec } from '../types/world';
import { sampleElevation } from './terrain';
import trace from './tritonCenterSurvey.json';

/**
 * Triton Center pedestrian surroundings, drawn from the trace in tritonCenterSurvey.json ("surroundings"; see map-agents/areas/triton_center/README.md for the surveyed / photo-fitted /
 * unverified status of every feature): the herringbone-paver Carlos Malamud Plaza, the Hall terrace steps, oval
 * planting beds with grasses, succulents and agave, boulders, street trees, long stone benches, bike racks, pole
 * lights, trash trios, the CARLOS MALAMUD PLAZA stone block and the Rojo Negro totems in the Administrative
 * Services passage. No tiled bitmaps: paving and mulch shade from world position.
 */

type V2 = readonly [number, number];
const surroundings = trace.surroundings;

// --- Paths ----------------------------------------------------------------------------------------------------

/** No new walks: the plaza paving joins the mapped north diagonal and the Gilman sidewalk directly. */
export const TRITON_SITE_PATHS: PathSpec[] = [];

// --- Procedural surfaces --------------------------------------------------------------------------------------

const GROUND_GLSL = /* glsl */ `
  float tHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float tNoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(tHash(i), tHash(i + vec2(1.0, 0.0)), u.x), mix(tHash(i + vec2(0.0, 1.0)), tHash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float tFbm(vec2 p) {
    float sum = 0.0; float amp = 0.5; mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) { sum += amp * tNoise(p); p = turn * p * 2.03 + 17.13; amp *= 0.5; }
    return sum / 0.9375;
  }
  vec3 tLinear(vec3 c) { return pow(c, vec3(2.2)); }
  // Herringbone pavers (Carlos-Malamud-Plaza-2000.jpg): 0.36 x 0.12 m units in 3-row blocks alternating direction,
  // grey-tan with per-unit tone variation and dark joints. Fades to the mean colour with distance (no aliasing).
  vec3 tPaver(vec2 p, float dist) {
    const float unitLen = 0.36;
    vec2 q = mat2(0.7071, -0.7071, 0.7071, 0.7071) * p / unitLen;
    vec2 cell = floor(q);
    vec2 f = fract(q);
    bool horizontal = mod(cell.x + cell.y, 2.0) < 1.0;
    vec2 r = horizontal ? f : f.yx;
    float row = floor(r.y * 3.0);
    float edgeY = abs(fract(r.y * 3.0) - 0.5);
    float edgeX = min(r.x, 1.0 - r.x);
    float id = tHash(cell + vec2(row, horizontal ? 3.0 : 7.0));
    float joint = smoothstep(0.43, 0.5, edgeY) + smoothstep(0.03, 0.0, edgeX) * 0.9;
    float fade = smoothstep(14.0, 38.0, dist);
    vec3 base = mix(tLinear(vec3(0.600, 0.585, 0.560)), tLinear(vec3(0.700, 0.680, 0.640)), id);
    base = mix(base, tLinear(vec3(0.560, 0.565, 0.570)), step(0.9, tHash(cell * 1.7 + row)) * 0.5);
    float mottle = tFbm(p * 0.35);
    vec3 col = mix(base, tLinear(vec3(0.340, 0.330, 0.320)), clamp(joint, 0.0, 1.0) * 0.55 * (1.0 - fade));
    vec3 mean = tLinear(vec3(0.600, 0.585, 0.560));
    col = mix(col, mean, fade);
    return col * (0.92 + 0.16 * mottle);
  }
`;

function groundMaterial(kind: 'paver' | 'mulch'): THREE.MeshStandardMaterial {
  const material = kind === 'mulch' ? proceduralSurfaceMaterial('mulch', { color: 0x5f422b, roughness: 0.98 })
    : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  material.polygonOffset = true;
  material.polygonOffsetFactor = -2;
  material.polygonOffsetUnits = -2;
  if (kind === 'mulch') return material;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTWorld;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vTWorld;\n${GROUND_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb = tPaver(vTWorld.xz, length(vViewPosition));`);
  };
  material.customProgramCacheKey = () => 'triton-ground-paver';
  return material;
}

/** Canvas textures need a DOM; the headless collision audits run without one and fall back to flat colours. */
function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Merge coloured primitives into one geometry (vertex colours) so each furniture type is one instanced draw. */
class PartList {
  private readonly parts: THREE.BufferGeometry[] = [];
  box(color: number, x: number, y: number, z: number, w: number, h: number, d: number): this {
    const geo = new THREE.BoxGeometry(w, h, d);
    geo.translate(x, y, z);
    return this.tint(geo, color);
  }
  cylinder(color: number, x: number, y: number, z: number, radius: number, h: number, segments = 8, rotateX = 0, rotateZ = 0): this {
    const geo = new THREE.CylinderGeometry(radius, radius, h, segments);
    if (rotateX) geo.rotateX(rotateX);
    if (rotateZ) geo.rotateZ(rotateZ);
    geo.translate(x, y, z);
    return this.tint(geo, color);
  }
  ring(color: number, x: number, y: number, z: number, radius: number, tube: number): this {
    const geo = new THREE.TorusGeometry(radius, tube, 5, 14);
    geo.rotateY(Math.PI / 2);
    geo.translate(x, y, z);
    return this.tint(geo, color);
  }
  hoop(color: number, x: number, y: number, z: number, radius: number, tube: number): this {
    const geo = new THREE.TorusGeometry(radius, tube, 5, 10, Math.PI);
    geo.rotateY(Math.PI / 2);
    geo.translate(x, y, z);
    return this.tint(geo, color);
  }
  private tint(geo: THREE.BufferGeometry, color: number): this {
    const c = new THREE.Color(color);
    const flat = geo.index ? geo.toNonIndexed() : geo;
    flat.deleteAttribute('uv');
    const count = flat.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b; }
    flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.push(flat);
    return this;
  }
  build(): THREE.BufferGeometry {
    const merged = mergeGeometries(this.parts) ?? new THREE.BoxGeometry(0.1, 0.1, 0.1);
    this.parts.forEach((p) => p.dispose());
    return merged;
  }
}

function grassClump(): THREE.BufferGeometry {
  const blades: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const blade = new THREE.ConeGeometry(0.07, 1, 4);
    blade.translate(0, 0.5, 0);
    const a = (i / 9) * Math.PI * 2;
    blade.rotateZ(Math.cos(a) * 0.32);
    blade.rotateX(Math.sin(a) * 0.32);
    blade.translate(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12);
    blades.push(blade);
  }
  const merged = mergeGeometries(blades) ?? new THREE.ConeGeometry(0.1, 1, 4);
  blades.forEach((b) => b.dispose());
  return merged;
}

/** Agave: a rosette of broad pointed leaves that fan out from the base. */
function agaveRosette(): THREE.BufferGeometry {
  const leaves: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 14; i++) {
    const leaf = new THREE.ConeGeometry(0.11, 1, 4);
    leaf.translate(0, 0.5, 0);
    leaf.scale(1, 1, 0.35);
    leaf.rotateZ(0.55 + (i % 3) * 0.28);
    leaf.rotateY((i / 14) * Math.PI * 2 + (i % 2) * 0.2);
    leaves.push(leaf);
  }
  const merged = mergeGeometries(leaves) ?? new THREE.ConeGeometry(0.1, 1, 4);
  leaves.forEach((l) => l.dispose());
  return merged;
}

const STONE = { top: 0xd4c8b0, riser: 0xa59b88, plinth: 0x6e6659, block: 0xbfb298 };

export function buildTritonCenterLandscape(_textures?: UcsdTextureSet): {
  group: THREE.Group; colliders: ColliderBox[]; emissiveMaterials: THREE.MeshStandardMaterial[];
} {
  const group = new THREE.Group();
  group.name = 'triton_center_surroundings';
  const colliders: ColliderBox[] = [];
  const emissiveMaterials: THREE.MeshStandardMaterial[] = [];
  if (!surroundings) return { group, colliders, emissiveMaterials };
  const rand = mulberry(5150);
  const transform = new THREE.Object3D();
  const tint = new THREE.Color();
  const ground = (x: number, z: number) => sampleElevation(x, z);

  // ---- Terrain-draped surfaces ----------------------------------------------------------------------------
  function drape(name: string, outlines: V2[][], material: THREE.Material, offset: number, tile: number): void {
    const vertices: number[] = [];
    const uv: number[] = [];
    function tessellate(a: THREE.Vector2, b: THREE.Vector2, c: THREE.Vector2, depth: number): void {
      if (depth < 6 && Math.max(a.distanceToSquared(b), b.distanceToSquared(c), c.distanceToSquared(a)) > 5) {
        const ab = a.clone().lerp(b, 0.5);
        const bc = b.clone().lerp(c, 0.5);
        const ca = c.clone().lerp(a, 0.5);
        tessellate(a, ab, ca, depth + 1);
        tessellate(ab, b, bc, depth + 1);
        tessellate(ca, bc, c, depth + 1);
        tessellate(ab, bc, ca, depth + 1);
        return;
      }
      const area = (b.y - a.y) * (c.x - a.x) - (b.x - a.x) * (c.y - a.y);
      for (const p of (area >= 0 ? [a, b, c] : [a, c, b])) {
        vertices.push(p.x, ground(p.x, p.y) + offset, p.y);
        uv.push(p.x / tile, p.y / tile);
      }
    }
    for (const ring of outlines) {
      const outline = ring.map(([x, z]) => new THREE.Vector2(x, z));
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outline.slice(), [])) tessellate(outline[a], outline[b], outline[c], 0);
    }
    if (!vertices.length) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const paverMaterial = groundMaterial('paver');
  const mulchMaterial = groundMaterial('mulch');
  drape('triton_plaza_pavers', surroundings.paving.map(({ x0, z0, x1, z1 }) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as V2[]),
    paverMaterial, 0.11, 4);

  // ---- Planting beds ----------------------------------------------------------------------------------------
  const curbMaterial = new THREE.MeshStandardMaterial({ color: STONE.block, roughness: 0.9, side: THREE.DoubleSide });
  const ovalPoint = (bed: { cx: number; cz: number; rx: number; rz: number; yaw: number }, a: number, shrink = 0): V2 => {
    const lx = Math.cos(a) * (bed.rx - shrink);
    const lz = Math.sin(a) * (bed.rz - shrink);
    return [bed.cx + lx * Math.cos(bed.yaw) + lz * Math.sin(bed.yaw), bed.cz - lx * Math.sin(bed.yaw) + lz * Math.cos(bed.yaw)];
  };
  for (const bed of surroundings.ovalBeds) {
    const angles = Array.from({ length: 28 }, (_, i) => (i / 28) * Math.PI * 2);
    drape(`triton_${bed.id}`, [angles.map((a) => ovalPoint(bed, a))], mulchMaterial, 0.18, 3);
    // Low stone kerb around the bed.
    const outer = new THREE.Shape(angles.map((a) => new THREE.Vector2(...ovalPoint(bed, a))));
    outer.holes.push(new THREE.Path(angles.map((a) => new THREE.Vector2(...ovalPoint(bed, a, 0.16)))));
    const kerb = new THREE.ExtrudeGeometry(outer, { depth: 0.2, bevelEnabled: false });
    kerb.rotateX(Math.PI / 2);
    kerb.translate(0, ground(bed.cx, bed.cz) + 0.3, 0);
    const kerbMesh = new THREE.Mesh(kerb, curbMaterial);
    kerbMesh.name = `triton_${bed.id}_kerb`;
    kerbMesh.castShadow = true;
    kerbMesh.receiveShadow = true;
    group.add(kerbMesh);
    colliders.push({ id: `triton_${bed.id}_bed`, cx: bed.cx, cy: ground(bed.cx, bed.cz) + 0.2, cz: bed.cz,
      halfW: bed.rx, halfH: 0.2, halfD: bed.rz, rotY: bed.yaw, walkableTop: false });
  }

  const plantStyles: Record<string, { geometry: THREE.BufferGeometry; colors: number[]; scale: [number, number, number] }> = {
    grass: { geometry: grassClump(), colors: [0x8c9660, 0x9f9c66, 0x76874d, 0xa5a173], scale: [0.8, 1.05, 0.8] },
    succulent: { geometry: new THREE.IcosahedronGeometry(1, 0), colors: [0x7f9a7a, 0x8aa388, 0x6f8e6c, 0x93a78f], scale: [0.34, 0.16, 0.34] },
    agave: { geometry: agaveRosette(), colors: [0x6c8f84, 0x75988b, 0x62867a], scale: [0.7, 0.7, 0.7] },
  };
  for (const [kind, style] of Object.entries(plantStyles)) {
    const list = surroundings.plants.filter((plant) => plant[2] === kind);
    if (!list.length) continue;
    const mesh = new THREE.InstancedMesh(style.geometry, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), list.length);
    list.forEach(([x, z, , scale], i) => {
      const s = scale as number;
      transform.position.set(x as number, ground(x as number, z as number) + 0.18 + (kind === 'succulent' ? 0.12 * s : 0), z as number);
      transform.rotation.set(0, rand() * Math.PI * 2, 0);
      transform.scale.set(style.scale[0] * s, style.scale[1] * s, style.scale[2] * s);
      transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix);
      mesh.setColorAt(i, tint.setHex(style.colors[Math.floor(rand() * style.colors.length)]));
    });
    mesh.name = `triton_planting_${kind}`;
    mesh.castShadow = kind !== 'succulent';
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const boulderMaterial = new THREE.MeshStandardMaterial({ color: 0x8d8579, roughness: 0.95, flatShading: true });
  surroundings.boulders.forEach((boulder, i) => {
    const geo = new THREE.DodecahedronGeometry(1, 0);
    const positions = geo.getAttribute('position');
    for (let k = 0; k < positions.count; k++) {
      positions.setXYZ(k, positions.getX(k) * (0.9 + rand() * 0.2), positions.getY(k) * 0.62 * (0.9 + rand() * 0.2), positions.getZ(k) * (1.2 + rand() * 0.2));
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, boulderMaterial);
    mesh.scale.setScalar(boulder.scale);
    mesh.position.set(boulder.x, ground(boulder.x, boulder.z) + 0.2 * boulder.scale, boulder.z);
    mesh.rotation.y = rand() * Math.PI;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = `triton_boulder_${i}`;
    group.add(mesh);
    colliders.push({ id: `triton_boulder_${i}`, cx: boulder.x, cy: ground(boulder.x, boulder.z) + 0.3 * boulder.scale, cz: boulder.z,
      halfW: boulder.scale * 1.1, halfH: 0.35 * boulder.scale, halfD: boulder.scale, rotY: 0, walkableTop: false });
  });

  // ---- Hall terrace: stone tiers from the plaza up to the Hall and Strauss entrance level -------------------
  const riserMaterial = new THREE.MeshStandardMaterial({ color: STONE.riser, roughness: 0.92 });
  const treadMaterial = new THREE.MeshStandardMaterial({ color: STONE.top, roughness: 0.88 });
  const plinthMaterial = new THREE.MeshStandardMaterial({ color: STONE.plinth, roughness: 0.9 });
  const lowest = -1.5;
  surroundings.tiers.forEach((tier, k) => {
    const width = tier.x1 - tier.x0;
    const length = tier.z1 - tier.z0;
    const cx = (tier.x0 + tier.x1) / 2;
    const cz = (tier.z0 + tier.z1) / 2;
    const body = new THREE.Mesh(new THREE.BoxGeometry(width, tier.top - 0.08 - lowest, length), riserMaterial);
    body.position.set(cx, (tier.top - 0.08 + lowest) / 2, cz);
    // Pale tread slab whose nosing overhangs the riser by 0.1 m.
    const slab = new THREE.Mesh(new THREE.BoxGeometry(width + 0.1, 0.08, length), treadMaterial);
    slab.position.set(cx - 0.05, tier.top - 0.04, cz);
    for (const mesh of [body, slab]) { mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = `triton_${tier.id}`; group.add(mesh); }
    colliders.push({ id: `triton_${tier.id}`, cx, cy: (tier.top + lowest) / 2, cz, halfW: width / 2, halfH: (tier.top - lowest) / 2,
      halfD: length / 2, rotY: 0, walkableTop: true });
    if (k === 0) {
      // Dark shadow-gap plinth under the first tier (photo: dark band at the base of the stone steps).
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, length), plinthMaterial);
      base.position.set(tier.x0 - 0.02, tier.top - 0.2, cz);
      group.add(base);
    }
  });
  // Stainless handrails at both ends of the terrace (photo: rails rise with the steps).
  const railMaterial = new THREE.MeshStandardMaterial({ color: 0xb4b8bc, roughness: 0.35, metalness: 0.8 });
  const firstTier = surroundings.tiers[0];
  const lastTier = surroundings.tiers[surroundings.tiers.length - 1];
  for (const z of [firstTier.z0 + 0.3, firstTier.z1 - 0.3]) {
    const x0 = firstTier.x0 + 0.1;
    const x1 = lastTier.x0 + 0.3;
    const y0 = firstTier.top + 0.9;
    const y1 = lastTier.top + 0.9;
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, Math.hypot(x1 - x0, y1 - y0), 6), railMaterial);
    rail.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
    rail.rotation.z = -Math.atan2(x1 - x0, y1 - y0);
    rail.castShadow = true;
    group.add(rail);
    const posts = surroundings.tiers.length;
    for (let k = 0; k < posts; k++) {
      const x = x0 + (x1 - x0) * k / (posts - 1);
      const top = y0 + (y1 - y0) * k / (posts - 1);
      const tierTop = surroundings.tiers[k].top;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, top - tierTop + 0.04, 6), railMaterial);
      post.position.set(x, (top + tierTop) / 2, z);
      group.add(post);
    }
  }

  // ---- Street trees: foliage.ts draws them; only the trunks are solid here ---------------------------------
  for (const tree of surroundings.newTrees) {
    const radius = Math.max(0.16, tree.heightM * 0.022) + 0.08;
    colliders.push({ id: `triton_tree_${Math.round(tree.x)}_${Math.round(tree.z)}`, cx: tree.x, cy: ground(tree.x, tree.z) + 1.5, cz: tree.z,
      halfW: radius, halfH: 1.5, halfD: radius, rotY: 0, walkableTop: false });
  }

  // ---- Furniture ------------------------------------------------------------------------------------------
  const furnitureMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.12 });
  const lampHeadMaterial = new THREE.MeshStandardMaterial({ color: 0xe9eef0, roughness: 0.4, emissive: 0xffe2a0, emissiveIntensity: 0 });
  emissiveMaterials.push(lampHeadMaterial);
  const geometries: Record<string, THREE.BufferGeometry> = {
    // Long slab bench on a dark plinth, 4.6 m (photo: cream stone slab with a slatted edge over a shadow gap).
    stone_bench: new PartList().box(STONE.plinth, 0, 0.17, 0, 4.2, 0.34, 0.62).box(STONE.top, 0, 0.42, 0, 4.6, 0.12, 0.9)
      .box(0x8c8372, 0, 0.35, 0.44, 4.6, 0.04, 0.02).build(),
    bike_rack: (() => {
      const parts = new PartList().box(0x2d3135, 0, 0.04, 0, 2.2, 0.04, 0.05);
      for (let i = 0; i < 6; i++) parts.hoop(0x2d3135, -0.9 + i * 0.36, 0.04, 0, 0.3, 0.018);
      for (const [k, tone] of [[0, 0x2f5d8a], [2, 0xb8442c], [4, 0x3d3d3d]] as const) {
        const x = -0.9 + k * 0.36 + 0.18;
        parts.box(tone, x, 0.58, 0, 0.03, 0.03, 0.74)
          .ring(0x1d1f22, x, 0.33, 0.3, 0.3, 0.022).ring(0x1d1f22, x, 0.33, -0.3, 0.3, 0.022);
      }
      return parts.build();
    })(),
    lamp: new PartList().cylinder(0x34383c, 0, 2.4, 0, 0.06, 4.8).box(0x34383c, 0.35, 4.78, 0, 0.7, 0.05, 0.07).build(),
    bins: new PartList().box(0x44484c, -0.55, 0.55, 0, 0.5, 1.1, 0.5).box(0x2f5d8a, 0, 0.55, 0, 0.5, 1.1, 0.5).box(0x4f7a52, 0.55, 0.55, 0, 0.5, 1.1, 0.5).build(),
  };
  const lampHeadGeometry = new THREE.CylinderGeometry(0.28, 0.2, 0.16, 12);
  lampHeadGeometry.translate(0.7, 4.72, 0);
  const byType = new Map<string, Array<(typeof surroundings.furniture)[number]>>();
  for (const item of surroundings.furniture) {
    if (!geometries[item.type]) continue;
    const list = byType.get(item.type) ?? [];
    list.push(item);
    byType.set(item.type, list);
  }
  for (const [type, list] of byType) {
    const mesh = new THREE.InstancedMesh(geometries[type], furnitureMaterial, list.length);
    const heads = type === 'lamp' ? new THREE.InstancedMesh(lampHeadGeometry, lampHeadMaterial, list.length) : null;
    list.forEach((item, i) => {
      const y = ground(item.x, item.z) + 0.11;
      transform.position.set(item.x, y, item.z);
      transform.rotation.set(0, item.yaw, 0);
      transform.scale.set(1, 1, 1);
      transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix);
      heads?.setMatrixAt(i, transform.matrix);
      const size = type === 'stone_bench' ? { w: 2.3, h: 0.28, d: 0.46, lift: 0.28 } : type === 'lamp' ? { w: 0.12, h: 1.2, d: 0.12, lift: 1.2 }
        : type === 'bins' ? { w: 0.85, h: 0.55, d: 0.3, lift: 0.55 } : { w: 1.1, h: 0.35, d: 0.3, lift: 0.35 };
      colliders.push({ id: `triton_${type}_${i}`, cx: item.x, cy: y + size.lift, cz: item.z, halfW: size.w, halfH: size.h, halfD: size.d,
        rotY: item.yaw, walkableTop: false });
    });
    mesh.name = `triton_${type}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (heads) { heads.name = 'triton_lamp_heads'; group.add(heads); }
  }

  // CARLOS MALAMUD PLAZA stone block on the terrace (lettered west face).
  for (const block of surroundings.furniture.filter((item) => item.type === 'plaza_block')) {
    const tier = surroundings.tiers.find((t) => block.x >= t.x0 && block.x <= t.x1) ?? surroundings.tiers[0];
    const stone = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.95, 3.8), new THREE.MeshStandardMaterial({ color: STONE.block, roughness: 0.9 }));
    stone.position.set(block.x, tier.top + 0.475, block.z);
    stone.castShadow = true;
    stone.receiveShadow = true;
    stone.name = 'triton_plaza_block';
    group.add(stone);
    const lettering = canvasTexture(1024, 160, (ctx) => {
      ctx.clearRect(0, 0, 1024, 160);
      ctx.fillStyle = '#4a4338';
      ctx.font = '600 82px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CARLOS MALAMUD PLAZA', 512, 84);
    });
    if (lettering) {
      const text = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 0.5), new THREE.MeshBasicMaterial({ map: lettering, transparent: true, depthWrite: false }));
      text.position.set(block.x - 0.285, tier.top + 0.55, block.z);
      text.rotation.y = -Math.PI / 2;
      text.name = 'triton_plaza_block_lettering';
      group.add(text);
    }
    colliders.push({ id: 'triton_plaza_block', cx: block.x, cy: tier.top + 0.475, cz: block.z, halfW: 0.28, halfH: 0.475, halfD: 1.9, rotY: 0, walkableTop: false });
  }

  // Rojo Negro: three wood totem slabs with ceramic tiles (photo: pale redwood, cut-out silhouettes, glazed ceramic discs).
  for (const sculpture of surroundings.furniture.filter((item) => item.type === 'rojo_negro')) {
    const sculptureRand = mulberry(77);
    const totem = canvasTexture(256, 640, (ctx) => {
      ctx.clearRect(0, 0, 256, 640);
      const wood = ctx.createLinearGradient(0, 0, 256, 0);
      wood.addColorStop(0, '#b87a4b');
      wood.addColorStop(0.5, '#c88d5a');
      wood.addColorStop(1, '#a96c40');
      ctx.fillStyle = wood;
      for (let y = 600; y > 30; y -= 34) {
        const w = 90 + sculptureRand() * 90;
        const x = 128 + (sculptureRand() - 0.5) * 60;
        ctx.beginPath();
        ctx.roundRect(x - w / 2, y - 40, w, 80, 28);
        ctx.fill();
      }
      ctx.fillRect(86, 300, 84, 340);
      ctx.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 16; i++) {
        ctx.beginPath();
        ctx.ellipse(70 + sculptureRand() * 120, 60 + sculptureRand() * 460, 7 + sculptureRand() * 9, 11 + sculptureRand() * 16, sculptureRand() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 70; i++) {
        ctx.fillStyle = ['#e8dcc4', '#9fb7a6', '#d8a24f', '#c25b44', '#f0ebe0', '#6d8fa8'][Math.floor(sculptureRand() * 6)];
        ctx.beginPath();
        ctx.ellipse(40 + sculptureRand() * 176, 40 + sculptureRand() * 560, 9 + sculptureRand() * 9, 9 + sculptureRand() * 12, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    const totemMaterial = new THREE.MeshStandardMaterial({ map: totem ?? undefined, color: totem ? 0xffffff : 0xb87a4b, roughness: 0.75, alphaTest: 0.5, side: THREE.DoubleSide });
    for (let k = 0; k < 3; k++) {
      const slab = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 3.75), totemMaterial);
      const x = sculpture.x + (k - 1) * 1.7;
      const z = sculpture.z + (k === 1 ? 0.5 : 0);
      slab.position.set(x, ground(x, z) + 0.12 + 1.875, z);
      slab.rotation.y = sculpture.yaw + (k - 1) * 0.2;
      slab.castShadow = true;
      slab.name = `triton_rojo_negro_${k + 1}`;
      group.add(slab);
      colliders.push({ id: `triton_rojo_negro_${k + 1}`, cx: x, cy: ground(x, z) + 1.5, cz: z, halfW: 0.7, halfH: 1.5, halfD: 0.15, rotY: slab.rotation.y, walkableTop: false });
    }
  }
  return { group, colliders, emissiveMaterials };
}
