import * as THREE from 'three';

/** Pieces are kept by length, longest first, and a part ends after each of these many metres. */
export const PIECE_METERS = [4, 2, 1, 0.5, 0.25, 0] as const;
/** Pieces that would be shorter than this many pixels are left out. */
const LEAST_PIXELS = 1;
/** Depth into the view beyond which nothing is drawn. `HazeCulling` sets it. */
export const reach = { meters: Infinity };

/** A stretch of the index that is drawn or skipped as a whole: the pieces of one map square. */
export interface PagePart {
  start: number;
  /** Where the pieces of at least `PIECE_METERS[i]` end. */
  ends: number[];
  sphere: THREE.Sphere;
}

interface MultiDraw { multiDrawElementsWEBGL(mode: number, counts: Int32Array, countsFrom: number, type: number, offsets: Int32Array, offsetsFrom: number, draws: number): void }

const frustum = new THREE.Frustum(), projection = new THREE.Matrix4(), sphere = new THREE.Sphere(), size = new THREE.Vector2();
/** Stretches to draw, shared by all pages: one page is drawn at a time. */
let starts = new Int32Array(64), counts = new Int32Array(64), stretches = 0;

function push(start: number, end: number): void {
  if (end <= start) return;
  if (stretches && starts[stretches - 1] + counts[stretches - 1] === start) { counts[stretches - 1] += end - start; return; }
  if (stretches === starts.length) {
    const longer = (from: Int32Array) => { const to = new Int32Array(from.length * 2); to.set(from); return to; };
    starts = longer(starts);
    counts = longer(counts);
  }
  starts[stretches] = start;
  counts[stretches++] = end - start;
}

/**
 * Map squares of one material in shared buffers, drawn in one call. Switching between meshes takes the page far longer than
 * drawing them, so this costs little more than a single mesh, yet each square is still left out when it is out of view or
 * behind the haze, and its smallest pieces once they are under a pixel wide. Its vertices are in world coordinates.
 */
export class PagedMesh extends THREE.Mesh<THREE.BufferGeometry, THREE.Material> {
  /** `keepSmall` draws small pieces from afar as well, such as lamps that glow at night. */
  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, readonly parts: readonly PagePart[], private readonly keepSmall: boolean) {
    super(geometry, material);
  }

  private choose(camera: THREE.Camera, limit: number, pixel: number): void {
    const { elements: m } = camera.matrixWorldInverse;
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    stretches = 0;
    for (const { start, ends, sphere: { center, center: { x, y, z }, radius } } of this.parts) {
      const depth = -(m[2] * x + m[6] * y + m[10] * z + m[14]);
      if (depth - radius > limit) continue;
      sphere.center.copy(center);
      sphere.radius = radius;
      if (!frustum.intersectsSphere(sphere)) continue;
      let level = ends.length - 1;
      if (pixel) {
        const across = m[0] * x + m[4] * y + m[8] * z + m[12], up = m[1] * x + m[5] * y + m[9] * z + m[13];
        const least = (Math.sqrt(across * across + up * up + depth * depth) - radius) * pixel;
        while (level > 0 && PIECE_METERS[level - 1] <= least) level--;
      }
      push(start, ends[level]);
    }
    if (stretches) this.geometry.setDrawRange(starts[0], counts[0]);
    // The renderer turns back before it binds anything.
    else this.geometry.setDrawRange(0, -1);
  }

  /** The renderer has drawn the first stretch and left everything bound for the others. */
  private drawOthers(renderer: THREE.WebGLRenderer): void {
    this.geometry.setDrawRange(0, Infinity);
    if (stretches < 2) return;
    const gl = renderer.getContext(), { array } = this.geometry.index!, width = array.BYTES_PER_ELEMENT;
    const type = width === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, several = renderer.extensions.get('WEBGL_multi_draw') as unknown as MultiDraw | null;
    let total = 0;
    for (let i = 1; i < stretches; i++) {
      starts[i] *= width;
      total += counts[i];
      if (!several) gl.drawElements(gl.TRIANGLES, counts[i], type, starts[i]);
    }
    several?.multiDrawElementsWEBGL(gl.TRIANGLES, counts, 1, type, starts, 1, stretches - 1);
    renderer.info.update(total, gl.TRIANGLES, 1);
  }

  override onBeforeRender = (renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void => {
    const limit = scene.fog instanceof THREE.Fog ? Math.min(scene.fog.far, reach.meters) : Infinity;
    const pixel = this.keepSmall || !(camera instanceof THREE.PerspectiveCamera) ? 0
      : LEAST_PIXELS * 2 / (camera.projectionMatrix.elements[5] * renderer.getDrawingBufferSize(size).y);
    this.choose(camera, limit, pixel);
  };
  override onAfterRender = (renderer: THREE.WebGLRenderer): void => this.drawOthers(renderer);
  override onBeforeShadow = (_renderer: THREE.WebGLRenderer, _object: THREE.Object3D, _camera: THREE.Camera, light: THREE.Camera): void => this.choose(light, Infinity, 0);
  override onAfterShadow = (renderer: THREE.WebGLRenderer): void => this.drawOthers(renderer);
}
