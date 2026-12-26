import * as THREE from 'three';
import { letGo } from '../../engine/letGo';
import { SLOTS } from './surf';

/** What a row of vertices follows. */
export const ROW = { back: 0, face: 1, ahead: 2, open: 3, sand: 4 } as const;
export const SAND_REACH = 72;

/** Spacing along the shore under the camera, and the step the mesh moves in, so vertices keep their places. */
export const COLUMN_STEP = 1.5;

/**
 * A sheet of water in wave space: x holds the distance along the shore from the camera, y the wave it belongs to and
 * z the place on that wave. The vertex shader turns this into metres, so the rows travel with the crests and a thrown
 * lip gets as many vertices as it needs.
 */
export function buildWaterGeometry(coarse: boolean): THREE.BufferGeometry {
  const half: number[] = [0];
  for (let step: number = COLUMN_STEP * (coarse ? 8 : 1); half.at(-1)! < 2600; step *= half.at(-1)! < 70 ? 1 : coarse ? 1.12 : 1.055) half.push(half.at(-1)! + step);
  half.push(6000, 20000, 160000);
  const columns = [...half.slice(1).reverse().map((v) => -v), ...half];

  const strips: { kind: number; slot: number; at: number[] }[] = [];
  const spread = (count: number) => Array.from({ length: count + 1 }, (_, i) => i / count);
  // Everything from far to near, so the sheet hides itself without sorting.
  strips.push({ kind: ROW.open, slot: SLOTS + 1, at: spread(coarse ? 34 : 64).reverse() });
  for (let slot = SLOTS + 1; slot >= 2; slot--) {
    const at = [
      ...spread(coarse ? 6 : 13).reverse().map((w) => w),
      ...spread(coarse ? 7 : 24).slice(1).map((w) => 1 + w),
      ...spread(coarse ? 3 : 7).slice(1).map((w) => 2 + w),
    ];
    strips.push({ kind: ROW.back, slot, at });
  }
  strips.push({ kind: ROW.sand, slot: 2, at: spread(coarse ? 8 : 30) });

  const position: number[] = [], kinds: number[] = [], index: number[] = [];
  for (const { kind, slot, at } of strips) {
    const first = kinds.length;
    at.forEach((w, row) => {
      // Along a wave, 0 to 1 runs from the crest out to sea, 1 to 2 down the face and 2 to 3 across the trough.
      const place = kind !== ROW.back ? kind : row < (coarse ? 7 : 14) ? ROW.back : w <= 2 ? ROW.face : ROW.ahead;
      for (const z of columns) {
        position.push(z, slot, place === ROW.face ? w - 1 : place === ROW.ahead ? w - 2 : w);
        kinds.push(place);
      }
    });
    for (let row = 0; row < at.length - 1; row++) for (let c = 0; c < columns.length - 1; c++) {
      const a = first + row * columns.length + c, b = a + columns.length;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('aKind', new THREE.Float32BufferAttribute(kinds, 1));
  geometry.setIndex(index);
  // Asked for when the picture is sorted, by which time the numbers are gone.
  geometry.computeBoundingSphere();
  // Only the shader reads the sheet, and it stays on the graphics card.
  for (const attribute of [geometry.getAttribute('position'), geometry.getAttribute('aKind'), geometry.getIndex()!]) {
    (attribute as THREE.BufferAttribute).onUpload(function (this: THREE.BufferAttribute) { letGo(this.array); });
  }
  return geometry;
}
