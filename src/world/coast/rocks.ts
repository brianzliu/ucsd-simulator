import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ColliderBox } from '../../types/world';
import { groundAsl } from '../districts/sio/kit';
import { PartKit } from '../propKit';
import { OCEAN_Y, sampleTerrainNormal } from '../terrain';
import { mulberry32 } from '../vegetation/atlas';
import type { Eye } from './cast';
import { ACCESS_ROAD, beachX, toLine, TRAIL } from './routes';

const NORTH = -1838, SOUTH = 330;

interface Piece { x: number; y: number; z: number; yaw: number; tip: number; w: number; h: number; d: number; tone: number }

/** Broken block: a sphere cut by random planes, so faces are flat and edges sharp but worn. */
function block(seed: number, cuts: number, detail: number): THREE.BufferGeometry {
  const random = mulberry32(seed), planes = Array.from({ length: cuts }, () => new THREE.Vector4(...new THREE.Vector3().randomDirection().set(random() - 0.5, (random() - 0.5) * 0.9, random() - 0.5).normalize().toArray(), 0.55 + random() * 0.3));
  const geometry = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute('normal').deleteAttribute('uv')), position = geometry.getAttribute('position'), v = new THREE.Vector3(), shade: number[] = [];
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    for (const plane of planes) {
      const over = v.x * plane.x + v.y * plane.y + v.z * plane.z - plane.w;
      if (over > 0) v.addScaledVector(plane as unknown as THREE.Vector3, -over);
    }
    // Bedding shows as shallow steps round the block.
    v.multiplyScalar(1 + 0.03 * Math.sin(v.y * 17 + seed));
    position.setXYZ(i, v.x, v.y, v.z);
    const s = 0.80 + 0.22 * Math.max(0, v.y) + 0.08 * Math.sin(v.y * 17 + seed);
    shade.push(s, s * 0.985, s * 0.95);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Sandstone skin from world position: grain, staining and damp feet for the blocks that stand in wet sand. */
function rockMaterial(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRock;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvRock = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRock;
      float rockHash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float rockNoise(vec3 p) {
        vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(rockHash(i), rockHash(i + vec3(1,0,0)), f.x), mix(rockHash(i + vec3(0,1,0)), rockHash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(rockHash(i + vec3(0,0,1)), rockHash(i + vec3(1,0,1)), f.x), mix(rockHash(i + vec3(0,1,1)), rockHash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float grain = rockNoise(vRock * 23.0) * 0.5 + rockNoise(vRock * 61.0) * 0.5, stain = rockNoise(vRock * 1.7);
        float seen = 1.0 - smoothstep(12.0, 60.0, length(vViewPosition));
        diffuseColor.rgb *= (0.78 + 0.44 * stain) * mix(1.0, 0.72 + 0.56 * grain, seen);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.56, 0.52), 1.0 - smoothstep(1.4, 2.4, vRock.y - (${OCEAN_Y.toFixed(3)}) + stain * 0.6));
      }`);
  };
  material.customProgramCacheKey = () => 'coast_rock';
  return material;
}

const SAND_STONE = [0xb99a6c, 0xc8ab7d, 0xa98a5f, 0xd0b98f, 0xb08a58], SHALE = [0x8f8a72, 0x9a937a, 0x7f7a66], COBBLE = [0x8b8881, 0xa39f96, 0x77746e, 0xb8ae9c, 0x94806b];

/** Instances in tiles that switch off with distance. */
class Field {
  readonly group = new THREE.Group();
  private readonly tiles: { mesh: THREE.InstancedMesh; centre: THREE.Vector3; reach: number }[] = [];

  add(name: string, geometry: THREE.BufferGeometry, material: THREE.Material, pieces: readonly Piece[], reach: number, tile = 128): void {
    const buckets = new Map<number, Piece[]>();
    for (const piece of pieces) { const key = Math.floor(piece.z / tile); buckets.set(key, [...buckets.get(key) ?? [], piece]); }
    const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler(), color = new THREE.Color();
    for (const list of buckets.values()) {
      const mesh = new THREE.InstancedMesh(geometry, material, list.length);
      mesh.name = name;
      mesh.castShadow = mesh.receiveShadow = true;
      list.forEach((p, i) => {
        turn.setFromEuler(euler.set(p.tip, p.yaw, p.tip * 0.6, 'YXZ'));
        mesh.setMatrixAt(i, matrix.compose(new THREE.Vector3(p.x, p.y + OCEAN_Y, p.z), turn, new THREE.Vector3(p.w, p.h, p.d)));
        mesh.setColorAt(i, color.setHex(p.tone));
      });
      mesh.computeBoundingSphere();
      this.group.add(mesh);
      this.tiles.push({ mesh, centre: mesh.boundingSphere!.center, reach: reach + mesh.boundingSphere!.radius });
    }
  }

  cull(eye: Eye): void { for (const { mesh, centre, reach } of this.tiles) mesh.visible = eye.distance(centre) < reach; }
}

export function buildRocks(): { group: THREE.Group; colliders: ColliderBox[]; cull(eye: Eye): void } {
  const field = new Field(), colliders: ColliderBox[] = [], random = mulberry32(7331), material = rockMaterial();
  field.group.name = 'coast_rocks';
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)];
  const clear = (x: number, z: number, r: number): boolean => toLine(TRAIL, x, z) > r + 1.6 && toLine(ACCESS_ROAD, x, z) > r + 3;
  const wave = (z: number, k: number): number => 0.5 + 0.25 * Math.sin(z * 0.031 * k + k) + 0.25 * Math.sin(z * 0.0117 * k + 2.1 * k);
  const blocks: Piece[][] = [[], [], []], ledges: Piece[][] = [[], []], cobbles: Piece[] = [], kelp: Piece[] = [];

  // Fallen blocks gather below the steepest faces, large ones rolled farthest.
  for (let z = NORTH; z < SOUTH; z += 1.1) {
    const toe = beachX(z, 4.6), steep = (groundAsl(toe + 24, z) - groundAsl(toe + 2, z)) / 22, many = wave(z, 1) ** 2 * Math.min(1.6, steep * 1.7);
    for (let k = 0; k < 3; k++) {
      if (random() > many) continue;
      const size = 0.16 + random() ** 4 * 1.5, x = toe + (random() - 0.62) * (3.5 + size * 4), at = z + random();
      if (!clear(x, at, size)) continue;
      const y = groundAsl(x, at);
      if (y < 1.6) continue;
      const piece = { x, y: y - size * 0.1 - 0.1, z: at, yaw: random() * 6.3, tip: (random() - 0.5) * 0.7, w: size * (0.85 + random() * 0.5), h: size * (0.55 + random() * 0.35), d: size * (0.7 + random() * 0.4), tone: pick(random() < 0.3 ? SHALE : SAND_STONE) };
      blocks[Math.floor(random() * 3)].push(piece);
      if (size > 0.55) colliders.push({ id: `coast_boulder_${colliders.length}`, cx: x, cy: y + OCEAN_Y + size * 0.1, cz: at, halfW: piece.w * 0.72, halfH: piece.h * 0.85, halfD: piece.d * 0.72, rotY: piece.yaw, walkableTop: size < 0.8, tag: 'boulder' });
    }
  }
  // Harder beds stand proud of the face as broken shelves, which the 1 m survey smooths away.
  for (let z = NORTH; z < SOUTH; z += 3.1) for (let k = 0; k < 7; k++) {
    const x = beachX(z, 5) + 4 + random() ** 1.3 * 95, at = z + random() * 3, n = sampleTerrainNormal(x, at), asl = groundAsl(x, at);
    if (n.y > 0.72 || asl > 104 || asl < 7 || !clear(x, at, 2.2)) continue;
    // Shelves keep to a few levels that wander slowly along the coast.
    if (Math.abs(((asl + at * 0.012 + 3 * Math.sin(at * 0.02)) / 11.5) % 1 - 0.5) > 0.17) continue;
    const along = Math.atan2(n.x, n.z) + (random() - 0.5) * 0.3, long = 0.8 + random() ** 2 * 2.6, thick = 0.22 + random() * 0.4;
    ledges[k % 2].push({ x: x - n.x * 0.25, y: asl - thick * 0.35, z: at - n.z * 0.25, yaw: along, tip: (random() - 0.5) * 0.12, w: long, h: thick, d: 0.6 + random() * 0.6, tone: pick(asl < 26 ? SHALE : SAND_STONE) });
  }
  // Cobbles lie in a few lenses at the back of the beach.
  for (const [from, to] of [[-1790, -1690], [-1420, -1360], [-1180, -1150], [-560, -520], [-60, 10], [180, 230]]) for (let i = 0; i < (to - from) * 16; i++) {
    const z = from + random() * (to - from), taper = Math.sin((z - from) / (to - from) * Math.PI), x = beachX(z, 3.9) - 1.5 + (random() + random() - 1) * 4.2 * taper, size = 0.06 + random() ** 2 * 0.13;
    if (clear(x, z, 0.3)) cobbles.push({ x, y: groundAsl(x, z) + size * 0.2, z, yaw: random() * 6.3, tip: random() * 0.4, w: size * 1.3, h: size * 0.65, d: size, tone: pick(COBBLE) });
  }
  // Kelp thrown up along the last tide lines.
  for (let z = NORTH; z < SOUTH; z += 2.6) {
    if (random() > 0.18 + wave(z, 3) * 0.5) continue;
    const at = z + random() * 2, x = beachX(at, random() < 0.75 ? 2.2 + random() * 0.25 : 2.75) + random() * 0.8, size = 0.35 + random() ** 2 * 0.95;
    kelp.push({ x, y: groundAsl(x, at), z: at, yaw: random() * 6.3, tip: 0, w: size, h: size * 0.6, d: size, tone: pick([0x7a6230, 0x66512a, 0x8a7236, 0x6f6a34]) });
  }

  blocks.forEach((list, i) => field.add('coast_boulders', block(11 + i, 9, 2), material, list, 700));
  ledges.forEach((list, i) => field.add('coast_ledges', block(31 + i, 14, 1), material, list, 900));
  field.add('coast_cobbles', block(51, 0, 1), material, cobbles, 55, 32);
  field.add('coast_kelp', kelpClump(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }), kelp, 160);
  return { group: field.group, colliders, cull: (eye) => field.cull(eye) };
}

/** Heap of straps, stalks and floats. */
function kelpClump(): THREE.BufferGeometry {
  const kit = new PartKit(), random = mulberry32(90);
  for (let i = 0; i < 22; i++) {
    const a = random() * 6.3, r = 0.35 + random() ** 2 * 0.8, bend = (random() - 0.5) * 5, points: [number, number, number][] = [];
    for (let k = 0; k < 7; k++) { const t = k / 6 * r, b = a + bend * k / 6; points.push([Math.cos(b) * t + (random() - 0.5) * 0.16, 0.03 + (0.24 - 0.2 * k / 6) * random(), Math.sin(b) * t + (random() - 0.5) * 0.16]); }
    if (i < 6) kit.tube(points, 0.014, 0xd8c8a0, 8, 4);
    else {
      const ribbon = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 14, 0.075, 3, false);
      kit.add(ribbon.scale(1, 0.5, 1), random() < 0.5 ? 0xffffff : 0xc9b58a);
    }
  }
  for (let i = 0; i < 7; i++) kit.add(new THREE.SphereGeometry(0.035, 6, 5).translate((random() - 0.5) * 1.3, 0.05, (random() - 0.5) * 1.3), 0xe8d2a0);
  return kit.build();
}
