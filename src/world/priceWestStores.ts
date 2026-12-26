import * as THREE from 'three';
import type { ColliderBox } from '../types/world';
import { sampleElevation } from './terrain';

// Price Center West tenants that have storefronts on the surveyed facade.
// Positions are Price Center West site-local meters (+X east, +Z south) from
// the building datum (world 72, 166). Entrances and tenant rooms come from the
// University Centers floor plan and directory; see
// map-agents/areas/price_center_west_stores/README.md for the sources and for
// which details are photo-fitted versus unverified.

export type PriceWestStoreKind = 'target' | 'trove' | 'starbucks' | 'starbucks_sign' | 'starbucks_window'
  | 'bookstore_sign' | 'food_court';

export interface PriceWestStoreSpec {
  id: string;
  kind: PriceWestStoreKind;
  /** Surveyed ring (volume id from surveyedVolumes) that holds the facade edge. */
  volume: 'west_union' | 'north_wing';
  /** Door (or glazing) centre on the wall plane, site-local [x, z]. */
  at: [number, number];
  /** Outward facing, radians; (sin, cos) is the outward vector in [x, z]. */
  facingYawRad: number;
  /** Beacon distance outside the wall for `doorPortal`. */
  portalOffset: number;
  label?: string;
}

export const PRICE_WEST_STORES: readonly PriceWestStoreSpec[] = [
  // Level 2, room 218 (2.101 since 2024): the opening in the short west wall, facing Library Walk.
  { id: 'target', kind: 'target', volume: 'west_union', at: [-46.8, 47.2], facingYawRad: -Math.PI / 2,
    portalOffset: 1.6, label: 'Target Entrance' },
  // Level 2, room 200: The Trove Mail Services at the NW corner of the north wing.
  { id: 'trove', kind: 'trove', volume: 'north_wing', at: [-51.4, -46.9], facingYawRad: -1.54,
    portalOffset: 1.6, label: 'The Trove Mail Center Entrance' },
  // Level 1, room 108 (1.301 since 2024): Starbucks fills the north tip. Its street door is in the
  // rounded northeast corner, beside the campus shuttle stop named after it. The diagonal wall
  // along the terrace only has windows.
  { id: 'starbucks', kind: 'starbucks', volume: 'west_union', at: [45.49, -50.32], facingYawRad: 2.117,
    portalOffset: 1.6, label: 'Starbucks Entrance' },
  { id: 'starbucks_sign', kind: 'starbucks_sign', volume: 'west_union', at: [37.64, -47.52],
    facingYawRad: -2.341, portalOffset: 0 },
  { id: 'starbucks_window', kind: 'starbucks_window', volume: 'west_union', at: [32.24, -43.73],
    facingYawRad: -2.341, portalOffset: 0 },
  // North doors of the food court corridor (room 112), between Starbucks and the stair tower.
  { id: 'food_court_north', kind: 'food_court', volume: 'west_union', at: [26.75, -39.75],
    facingYawRad: -2.341, portalOffset: 2.4, label: 'Food Court & Starbucks (North Doors)' },
  // Level 1, room 114: UCSD Bookstore, plaza (north) face of the south wing. Cream raised
  // lowercase lettering from the 2019 photo; the storefront glazing and navy awnings come from
  // the courtyard builder (priceCenterWest.ts).
  { id: 'bookstore', kind: 'bookstore_sign', volume: 'west_union', at: [-4.5, 9.5], facingYawRad: Math.PI,
    portalOffset: 3.0, label: 'UCSD Bookstore Entrance' },
];

export function priceWestStorePortals() {
  return PRICE_WEST_STORES.filter(({ label }) => label).map((store) => ({
    suffix: store.id,
    label: store.label as string,
    localOffset: [
      store.at[0] + Math.sin(store.facingYawRad) * store.portalOffset, 0,
      store.at[1] + Math.cos(store.facingYawRad) * store.portalOffset,
    ] as [number, number, number],
    facingYawRad: store.facingYawRad,
  }));
}

// ---------------------------------------------------------------------------
// Outdoor furniture in front of the storefronts. Anything more than ~1.5 m from
// the surveyed walls cannot live in the survey mesh, so it is built here.
// ---------------------------------------------------------------------------

const ORIGIN = { x: 72, z: 166 };

function frame(store: PriceWestStoreSpec) {
  const out = { x: Math.sin(store.facingYawRad), z: Math.cos(store.facingYawRad) };
  // Along-wall direction toward the viewer's left (+u in the mesh frame); the viewer's right is -along.
  const along = { x: -out.z, z: out.x };
  const origin = { x: ORIGIN.x + store.at[0], z: ORIGIN.z + store.at[1] };
  return {
    out, along, origin,
    at: (lateral: number, outward: number) => ({
      x: origin.x + along.x * lateral + out.x * outward,
      z: origin.z + along.z * lateral + out.z * outward,
    }),
  };
}

export function buildPriceWestStoreProps(): { group: THREE.Group; colliders: ColliderBox[] } {
  const group = new THREE.Group();
  group.name = 'price_west_store_props';
  const colliders: ColliderBox[] = [];
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const concrete = new THREE.MeshStandardMaterial({ color: 0xb2aea6, roughness: 0.92 });
  const usps = new THREE.MeshStandardMaterial({ color: 0x1b4f9c, roughness: 0.55, metalness: 0.2 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xcfcdc6, roughness: 0.45, metalness: 0.3 });
  const navy = new THREE.MeshStandardMaterial({ color: 0x183d72, roughness: 0.94 });
  const tableGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.05, 14);
  const shadeGeo = new THREE.ConeGeometry(1.35, 0.32, 8);

  function box(material: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, rotY = 0) {
    const mesh = new THREE.Mesh(unit, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.rotation.y = rotY;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }
  const solid = (id: string, x: number, y: number, z: number, w: number, h: number, d: number, rotY: number) =>
    colliders.push({ id, cx: x, cy: y, cz: z, halfW: w / 2, halfH: h / 2, halfD: d / 2, rotY, walkableTop: false,
      tag: 'price_center_west' });

  // Target: poured-concrete bench blocks on the forecourt (reference photo 2020). The red wall is
  // to the viewer's right of the door, so its benches have negative laterals.
  const target = PRICE_WEST_STORES.find(({ kind }) => kind === 'target');
  if (target) {
    const f = frame(target);
    const wallYaw = Math.atan2(-f.along.z, f.along.x);
    for (const [i, [lateral, outward, length, turn]] of ([
      [3.6, 6.2, 3.4, 0.12], [-3.4, 4.2, 2.8, 0.1], [-4.6, 6.9, 3.0, 0.9], [-8.4, 4.4, 2.4, 0.7],
    ] as const).entries()) {
      const p = f.at(lateral, outward);
      const y = sampleElevation(p.x, p.z);
      box(concrete, p.x, y + 0.2, p.z, length, 0.5, 0.62, wallYaw + turn);
      solid(`price_west_target_bench_${i}`, p.x, y + 0.2, p.z, length, 0.5, 0.62, wallYaw + turn);
    }
  }

  // The Trove: blue USPS collection box beside the door (reference photo).
  const trove = PRICE_WEST_STORES.find(({ kind }) => kind === 'trove');
  if (trove) {
    const f = frame(trove);
    const p = f.at(-3.1, 0.9);
    const y = sampleElevation(p.x, p.z);
    const yaw = Math.atan2(-f.along.z, f.along.x);
    box(usps, p.x, y + 0.6, p.z, 0.55, 1.2, 0.5, yaw);
    box(usps, p.x, y + 1.26, p.z, 0.6, 0.14, 0.54, yaw);
    solid('price_west_trove_mailbox', p.x, y + 0.6, p.z, 0.55, 1.2, 0.5, yaw);
  }

  // Starbucks: aluminium cafe tables and navy umbrellas on the terrace along the diagonal windows.
  const starbucks = PRICE_WEST_STORES.find(({ kind }) => kind === 'starbucks_sign');
  if (starbucks) {
    const f = frame(starbucks);
    for (const [lateral, outward] of [[-3.2, 4.6], [2.6, 5.4], [-0.4, 8.2], [4.8, 8.0]] as const) {
      const p = f.at(lateral, outward);
      const y = sampleElevation(p.x, p.z);
      box(metal, p.x, y + 0.5, p.z, 0.05, 1.0, 0.05);
      const table = new THREE.Mesh(tableGeo, metal);
      table.position.set(p.x, y + 0.76, p.z);
      const shade = new THREE.Mesh(shadeGeo, navy);
      shade.position.set(p.x, y + 2.25, p.z);
      box(metal, p.x, y + 1.55, p.z, 0.04, 1.55, 0.04);
      group.add(table, shade);
      for (const [cx, cz] of [[0.78, 0], [-0.78, 0], [0, 0.78]] as const) {
        box(metal, p.x + cx, y + 0.45, p.z + cz, 0.42, 0.04, 0.42);
        box(metal, p.x + cx * 1.12, y + 0.22, p.z + cz * 1.12, 0.05, 0.44, 0.05);
      }
    }
  }
  return { group, colliders };
}
