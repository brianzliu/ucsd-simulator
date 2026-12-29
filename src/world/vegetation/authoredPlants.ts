import * as THREE from 'three';
import type { PlantInstance } from './field';

/** Plant kinds that a placeholder can turn into. */
export type AuthoredKind = 'shrub' | 'evergreen' | 'paleBloom' | 'agave' | 'grass' | 'strap' | 'sage';
export type AuthoredPlants = Record<AuthoredKind, PlantInstance[]>;

/** Drawn size of each archetype at scale 1: half its width, and its height. */
const SIZE: Record<AuthoredKind, [number, number]> = {
  shrub: [0.72, 0.95], evergreen: [1.2, 1.75], paleBloom: [0.74, 0.92], agave: [0.62, 0.65], grass: [0.52, 0.96], strap: [0.52, 0.94], sage: [0.78, 0.9],
};

/**
 * Beds planted with cones and spheres, by mesh name. `foot` is how far below the instance origin the plant meets
 * the soil, in units of its vertical scale plus metres. `size` is the scale of the plant that replaces it.
 */
const STAND_INS: Record<string, { kind: AuthoredKind; foot: [number, number]; size: [number, number]; mixed?: boolean }> = {
  marshall_agave: { kind: 'agave', foot: [0.5, 0], size: [0.85, 1.25] },
  marshall_ornamental_grass: { kind: 'grass', foot: [0.5, 0.02], size: [0.75, 1.1], mixed: true },
  marshall_white_flowers: { kind: 'paleBloom', foot: [0, 0.75], size: [0.75, 1.05] },
  seventh_planting_grass: { kind: 'grass', foot: [0, 0.02], size: [0.7, 1.05], mixed: true },
  scripps_planting_grass: { kind: 'grass', foot: [0, 0.02], size: [0.75, 1.25], mixed: true },
  triton_planting_grass: { kind: 'grass', foot: [0, 0.05], size: [0.7, 1.05] },
  triton_planting_agave: { kind: 'agave', foot: [0, 0.02], size: [0.9, 1.3] },
};

const hash = (x: number, z: number): number => { const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return n - Math.floor(n); };

/** Long beds read as planted when one species runs for a few metres before the next takes over. */
function driftKind(x: number, z: number): AuthoredKind {
  const drift = Math.sin(x * 0.31 + Math.sin(z * 0.23) * 1.7) + Math.sin(z * 0.37 + x * 0.11) + (hash(z, x) - 0.5) * 0.9;
  return drift > 0.9 ? 'strap' : drift > -0.4 ? 'grass' : drift > -1.1 ? 'sage' : 'shrub';
}

const TONES: Record<AuthoredKind, number[]> = {
  shrub: [0x718c4a, 0x638046], evergreen: [0x5f7a40], paleBloom: [0x6f8f48, 0x7c9850], agave: [0xa3b8a8, 0x93ad9c],
  grass: [0x94966a, 0xa19a74, 0x7f8f58], strap: [0x76914e, 0x82985a], sage: [0x9aa483, 0x8d9a78],
};

/**
 * The landscape modules mark their planting with green balls, cones and spheres. This takes those out of the
 * finished world and returns a real plant for each, in the same place. Trees, stones, artworks and anything that
 * is not green stay as they are.
 */
export function takeAuthoredShrubs(world: THREE.Object3D): AuthoredPlants {
  const plants: AuthoredPlants = { shrub: [], evergreen: [], paleBloom: [], agave: [], grass: [], strap: [], sage: [] };
  const taken: THREE.Mesh[] = [];
  const matrix = new THREE.Matrix4(), at = new THREE.Vector3(), scale = new THREE.Vector3(), turn = new THREE.Quaternion();
  const euler = new THREE.Euler(), color = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 };
  world.updateMatrixWorld(true);
  world.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const { material, geometry } = object;
    const standIn = STAND_INS[object.name];
    if (object instanceof THREE.InstancedMesh && standIn) {
      for (let i = 0; i < object.count; i++) {
        object.getMatrixAt(i, matrix);
        matrix.premultiply(object.matrixWorld).decompose(at, turn, scale);
        const pick = hash(at.x, at.z), kind = standIn.mixed ? driftKind(at.x, at.z) : standIn.kind;
        const size = standIn.size[0] + (standIn.size[1] - standIn.size[0]) * pick;
        plants[kind].push({
          x: at.x, y: at.y - standIn.foot[0] * scale.y - standIn.foot[1] - 0.04, z: at.z, yaw: pick * 40, scaleXZ: size, scaleY: size * (0.9 + 0.2 * hash(at.z, at.x)),
          color: new THREE.Color(TONES[kind][Math.floor(hash(at.z, at.x) * TONES[kind].length)]),
        });
      }
      taken.push(object);
      return;
    }
    if (!(geometry instanceof THREE.IcosahedronGeometry) || !(material instanceof THREE.MeshStandardMaterial)) return;
    const { radius, detail } = geometry.parameters;
    if (detail > 1) return;
    const instances = object instanceof THREE.InstancedMesh ? object : null;
    const found: Array<[AuthoredKind, PlantInstance]> = [];
    for (let i = 0; i < (instances?.count ?? 1); i++) {
      color.copy(material.color);
      if (instances) {
        instances.getMatrixAt(i, matrix);
        matrix.premultiply(object.matrixWorld);
        if (instances.instanceColor) color.multiply(new THREE.Color().fromBufferAttribute(instances.instanceColor, i));
      } else matrix.copy(object.matrixWorld);
      matrix.decompose(at, turn, scale);
      color.getHSL(hsl);
      const halfWidth = radius * (Math.abs(scale.x) + Math.abs(scale.z)) / 2, halfHeight = radius * Math.abs(scale.y);
      if (hsl.h < 0.16 || hsl.h > 0.48 || hsl.s < 0.04 || halfWidth > 1.9 || halfHeight > 1.5) return;
      const kind: AuthoredKind = detail === 0 && halfHeight < halfWidth * 0.55 ? 'agave' : halfWidth > 0.95 ? 'evergreen' : 'shrub';
      const [width, height] = SIZE[kind];
      // Keep the tone of the original, at the brightness the leaf texture expects.
      color.setHSL(hsl.h, Math.min(hsl.s, 0.42), kind === 'agave' ? 0.62 : THREE.MathUtils.clamp(hsl.l * 1.15 + 0.18, 0.34, 0.5));
      found.push([kind, {
        x: at.x, y: at.y - halfHeight * 0.95, z: at.z, yaw: euler.setFromQuaternion(turn, 'YXZ').y + i * 2.4,
        scaleXZ: halfWidth * 1.08 / width, scaleY: Math.max(halfHeight * 2, 0.3) / height, color: color.clone(),
      }]);
    }
    taken.push(object);
    for (const [kind, plant] of found) plants[kind].push(plant);
  });
  for (const mesh of taken) {
    mesh.removeFromParent();
    mesh.geometry.dispose();
  }
  return plants;
}
