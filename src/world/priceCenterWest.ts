import * as THREE from 'three';
import type { ColliderBox } from '../types/world';
import reviewViews from './buildingPipeline/reviewViews.json';
import { CentralSite, surface } from './districts/central/kit';
import { FacadeBatch, type DistrictMaterials } from './districts/facadeKit';
import { buildPlaza, TERRACE_Y, WEST_STEPS, type Beds } from './priceCenter/plaza';
import { Soup } from './priceCenter/soup';
import { buildTerraces, TERRACE_ROUTES } from './priceCenter/terraces';
import { PRICE_WEST_FOUNTAIN_BASINS } from './priceCenterFountainData';
import { buildPriceWestStoreProps } from './priceWestStores';
import { sampleElevation } from './terrain';

// Everything of Price Center West outside its survey mesh: the plaza, the terraces and the fountain cascade.
export const PRICE_WEST_REVIEW_VIEWS = reviewViews.price_center_west;
export const PRICE_WEST_COURTYARD_FEATURES = ['price_center_plaza', 'price_center_terraces', 'price_center_cascade'] as const;
/** From the lawn down the broad steps to the plaza. */
export const PRICE_WEST_CASCADE_ROUTE = { westX: WEST_STEPS.head, eastX: WEST_STEPS.foot + 2, z: WEST_STEPS.z } as const;
export const PRICE_WEST_BALCONY_Y = TERRACE_Y;
export const PRICE_WEST_TERRACE_ROUTES = TERRACE_ROUTES;

export function buildPriceWestCourtyard(materials: DistrictMaterials): {
  group: THREE.Group; colliders: ColliderBox[]; update(elapsed: number): void;
} {
  const group = new THREE.Group();
  group.name = 'price_center_west_courtyard';
  const colliders: ColliderBox[] = [];
  const beds: Beds = { shrubs: [], grasses: [], trees: [] };
  for (const [name, build] of [['price_center_plaza', buildPlaza], ['price_center_terraces', buildTerraces]] as const) {
    const batch = new FacadeBatch(), site = new CentralSite(batch, materials, { x: 0, y: 0, z: 0 }, name), soup = new Soup();
    build(site, soup, beds);
    colliders.push(...site.finish().map((box) => ({ ...box, tag: 'price_center_west' })));
    for (const mesh of soup.meshes()) batch.add(mesh);
    batch.finish().name = name;
    group.add(batch.group);
  }
  group.add(planting(beds, materials));

  const fountain = new THREE.Group();
  fountain.name = 'price_center_cascade';
  const rims = new FacadeBatch(), coping = surface(0xc8c3b8);
  const waterTime = { value: 0 };
  const water = new THREE.MeshStandardMaterial({
    color: 0x2086b8, roughness: 0.26, metalness: 0.04, polygonOffset: true, polygonOffsetFactor: -1,
  });
  water.onBeforeCompile = (shader) => {
    shader.uniforms.uPriceWaterTime = waterTime;
    const varying = 'varying vec2 vPriceWaterXZ;';
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${varying}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPriceWaterXZ = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${varying}\nuniform float uPriceWaterTime;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float ripple = sin(vPriceWaterXZ.x * 8.5 + vPriceWaterXZ.y * 3.1 - uPriceWaterTime * 2.1);
        float crossRipple = sin(vPriceWaterXZ.x * 3.7 - vPriceWaterXZ.y * 7.4 + uPriceWaterTime * 1.2);
        diffuseColor.rgb *= 0.91 + 0.15 * ripple * crossRipple;`);
  };
  for (const basin of PRICE_WEST_FOUNTAIN_BASINS) {
    const mx = basin.reduce((sum, point) => sum + point[0], 0) / basin.length;
    const mz = basin.reduce((sum, point) => sum + point[1], 0) / basin.length;
    const height = sampleElevation(mx, mz) + 0.18;
    const shape = new THREE.Shape(basin.map(([x, z]) => new THREE.Vector2(x, -z)));
    const geometry = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
    const pool = new THREE.Mesh(geometry, water);
    pool.position.y = height;
    pool.receiveShadow = true;
    fountain.add(pool);
    // The reference shows pale concrete coping and low weirs between blue pools.
    for (let i = 0; i < basin.length; i++) {
      const [x, z] = basin[i];
      const [nextX, nextZ] = basin[(i + 1) % basin.length];
      const length = Math.hypot(nextX - x, nextZ - z);
      if (length < 0.18) continue;
      rims.box(coping, (x + nextX) / 2, height - 0.12, (z + nextZ) / 2, length + 0.13, 0.55, 0.32, Math.atan2(z - nextZ, nextX - x));
    }
  }
  fountain.add(rims.finish());
  group.add(fountain);

  // Tenant forecourts: Target benches, the Trove mailbox and Starbucks terrace tables.
  const storeProps = buildPriceWestStoreProps();
  group.add(storeProps.group);
  colliders.push(...storeProps.colliders);
  return { group, colliders, update(elapsed) { waterTime.value = elapsed; } };
}

/** Stand-ins that src/world/vegetation/authoredPlants.ts exchanges for real plants, and the tree trunks. */
function planting({ shrubs, grasses, trees }: Beds, materials: DistrictMaterials): THREE.Group {
  const group = new THREE.Group(), at = new THREE.Object3D();
  const place = (geometry: THREE.BufferGeometry, material: THREE.Material, spots: Beds['trees'], y: number, size: (i: number) => [number, number]) => {
    const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
    spots.forEach(([x, ground, z], i) => {
      const [r, h] = size(i);
      at.position.set(x, ground + y, z);
      at.rotation.y = i * 2.4;
      at.scale.set(r, h, r);
      at.updateMatrix();
      mesh.setMatrixAt(i, at.matrix);
    });
    group.add(mesh);
    return mesh;
  };
  const ball = new THREE.IcosahedronGeometry(1, 1);
  place(ball, new THREE.MeshStandardMaterial({ color: 0x4f6b35 }), shrubs, 0.3, (i) => [0.46 + i % 3 * 0.05, 0.34 + i % 4 * 0.04]);
  place(ball, new THREE.MeshStandardMaterial({ color: 0x6d7f3c }), trees, 2.05, (i) => [1.05 + i % 3 * 0.15, 1.35]);
  place(new THREE.ConeGeometry(0.3, 0.6, 5), new THREE.MeshStandardMaterial({ color: 0x9aa060 }), grasses, 0.05, () => [1, 1]).name = 'triton_planting_grass';
  place(new THREE.CylinderGeometry(0.045, 0.06, 1.8, 7), materials.plain(0x6d5a45, 0.9), trees, 0.8, () => [1, 1]);
  return group;
}
