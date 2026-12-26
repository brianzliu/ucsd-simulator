/** The Pacific: open sea, surf, swash and the people in it. `createTerrainMesh` adds it to the world. */
import * as THREE from 'three';
import { skyUniforms } from '../../engine/skyColours';
import { OCEAN_Y } from '../shoreline';
import { firstWave, seaClock, shoreX, waveNumber } from './surf';
import { createSurfers, type Surfers } from './surfers';
import { createWaterMaterial } from './waterMaterial';
import { buildWaterGeometry, COLUMN_STEP } from './waterMesh';

/** The world clock starts a few sets in. */
const START = 2000;

export function createOcean(ground: (x: number, z: number) => number, animate?: Array<(t: number) => void>): THREE.Group {
  const group = new THREE.Group();
  group.name = 'ucsd_ocean';
  const { material, uniforms, textures } = createWaterMaterial(ground, shoreX);
  // The full sheet has 180,000 vertices, so it is made when the player first comes to the shore.
  let near: THREE.BufferGeometry | null = null;
  const far = buildWaterGeometry(true);
  const water = new THREE.Mesh(far, material);
  water.name = 'pacific_ocean';
  water.frustumCulled = false;
  // Before other see-through things, which stand on it or in front of it.
  water.renderOrder = -5;
  water.raycast = () => {};
  water.userData = { isOcean: true, oceanY: OCEAN_Y, extraDisposableTextures: textures };
  group.add(water);

  const eye = new THREE.Vector3();
  water.onBeforeRender = (_renderer, _scene, camera) => {
    eye.setFromMatrixPosition(camera.matrixWorld);
    uniforms.uColumnZ.value = Math.round(Math.min(Math.max(eye.z, -1900), 2400) / (COLUMN_STEP * 8)) * COLUMN_STEP * 8;
    // Waves are only drawn in full from the shore, the cliffs and the air above them.
    const close = eye.x < shoreX(eye.z) + 560;
    water.geometry = close ? near ??= buildWaterGeometry(false) : far;
    uniforms.uChange.value.set(close ? 1.135 : 1.27, close ? 64 : 34);
    material.uniformsNeedUpdate = true;
  };

  let surfers: Surfers | null = null;
  const step = (t: number): void => {
    const time = START + t, first = firstWave(time);
    uniforms.uTime.value = seaClock.now = time;
    const waves = uniforms.uWaves.value as THREE.Vector4[];
    waves.forEach((slot, i) => {
      const wave = waveNumber(first + i);
      slot.set(wave.arrives - time, wave.height, wave.phase, wave.phase2);
    });
    if (t > 0 && eye.x < -400) surfers ??= createSurfers(group, ground);
    surfers?.update(time, eye, skyUniforms.uSunDir.value.y < -0.07);
  };
  step(0);
  animate?.push(step);
  return group;
}
