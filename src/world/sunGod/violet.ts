import * as THREE from 'three';
import type { ColliderBox } from '../../types/world';
import { sampleElevation } from '../terrain';
import site from './site.json';

/**
 * Two Running Violet V Forms (Robert Irwin, 1983): bands of fine blue-violet mesh carried level through the grove on steel
 * poles 7.3 m apart. Pole positions follow the plan of the work and the aerial; the band heights are estimated from photographs.
 */
const BAND = 4.6, CLEAR = 2.75;

export function buildVioletForms(group: THREE.Group, colliders: ColliderBox[]): void {
  const steel = new THREE.MeshStandardMaterial({ name: 'violet v steel', color: 0xb9bbb8, metalness: 0.55, roughness: 0.42 });
  const mesh = new THREE.MeshStandardMaterial({ name: 'violet v mesh', color: 0x6a80cc, roughness: 0.75, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false });
  // A woven mesh closes up as it is seen from the side: clear from the front, solid blue along its length.
  mesh.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float across = max(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.1);
      diffuseColor.a = 1.0 - pow(1.0 - opacity, 1.0 / across);
      #include <opaque_fragment>`);
  };
  mesh.customProgramCacheKey = () => 'violet_v_mesh';
  const origin = group.position, pole = new THREE.CylinderGeometry(0.063, 0.063, 1, 12), rail = new THREE.CylinderGeometry(0.024, 0.024, 1, 6), up = new THREE.Vector3(0, 1, 0);
  const shadow = (object: THREE.Object3D) => { object.userData.noShadow = true; return object; };
  site.violet.forEach((arms, form) => {
    const line = arms as unknown as Array<[number, number]>, posts: Array<[number, number]> = [];
    line.slice(1).forEach(([bx, bz], i) => {
      const [ax, az] = line[i], bays = Math.round(Math.hypot(bx - ax, bz - az) / 7.3);
      for (let k = i ? 1 : 0; k <= bays; k++) posts.push([ax + (bx - ax) * k / bays, az + (bz - az) * k / bays]);
    });
    const low = Math.max(...posts.map(([x, z]) => sampleElevation(x, z))) + CLEAR, high = low + BAND;
    posts.forEach(([x, z], i) => {
      const foot = sampleElevation(x, z) - 0.3, post = new THREE.Mesh(pole, steel);
      post.scale.y = high + 0.05 - foot;
      post.position.set(x - origin.x, (high + 0.05 + foot) / 2 - origin.y, z - origin.z);
      group.add(post);
      colliders.push({ id: `violet_v_${form}_${i}`, cx: x, cy: foot + 1.6, cz: z, halfW: 0.08, halfH: 1.6, halfD: 0.08, rotY: 0, walkableTop: false, tag: 'artwork' });
      if (!i) return;
      const [px, pz] = posts[i - 1], length = Math.hypot(x - px, z - pz), along = new THREE.Vector3((x - px) / length, 0, (z - pz) / length);
      for (const y of [low, low + BAND * 0.52, high]) {
        const bar = new THREE.Mesh(rail, steel);
        bar.scale.y = length;
        bar.position.set((x + px) / 2 - origin.x, y - origin.y, (z + pz) / 2 - origin.z);
        bar.quaternion.setFromUnitVectors(up, along);
        group.add(bar);
      }
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(length, BAND), mesh);
      cloth.position.set((x + px) / 2 - origin.x, (low + high) / 2 - origin.y, (z + pz) / 2 - origin.z);
      cloth.rotation.y = Math.atan2(-along.z, along.x);
      group.add(shadow(cloth));
    });
  });
}
