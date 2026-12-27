/**
 * The campus behind the windows of the room the player is in, for a computer. A second camera, 100 m down at the real building, draws
 * what stands near it, once for every wall of glass in view and only over that glass. Its near plane lies in the glass, so
 * the walls of the building itself are left out. Everything farther comes from the photograph of `Outlook`.
 */
import * as THREE from 'three';
import type { HazeCulling } from '../engine/hazeCulling';
import type { InteriorCellHandle } from '../world/interiorBridge';
import type { Outlook } from './outlook';
import { LIFT } from './site';

/** Walls of glass drawn at once, and how far off things are still drawn. */
export const WALLS = 3;
const REACH = 60;
/** The photograph starts nearer than that, since the two measure depth along different directions. */
const PHOTO_FROM = 42;

/** One wall of glass, up in the room. The plane looks outwards. */
interface Glass { plane: THREE.Plane; box: THREE.Box3; area: number }

/** Finds the walls of glass that show one outlook. */
function wallsOf(cell: InteriorCellHandle, { at, material }: Outlook): Glass[] {
  const walls: Glass[] = [], matrix = new THREE.Matrix4(), outside = at.clone().setY(at.y + LIFT);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), triangle = new THREE.Triangle(a, b, c), normal = new THREE.Vector3();
  cell.group.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o.material !== material) return;
    const { index, attributes: { position } } = o.geometry as THREE.BufferGeometry, count = index?.count ?? position.count;
    for (let i = 0; i < (o instanceof THREE.InstancedMesh ? o.count : 1); i++) {
      if (o instanceof THREE.InstancedMesh) { o.getMatrixAt(i, matrix); matrix.premultiply(o.matrixWorld); } else matrix.copy(o.matrixWorld);
      for (let k = 0; k < count; k += 3) {
        [a, b, c].forEach((p, j) => p.fromBufferAttribute(position, index ? index.getX(k + j) : k + j).applyMatrix4(matrix));
        const area = triangle.getArea();
        triangle.getNormal(normal);
        if (area < 0.05 || Math.abs(normal.y) > 0.5) continue;
        if (normal.dot(outside) < normal.dot(a)) normal.negate();
        const found = walls.find(({ plane }) => plane.normal.dot(normal) > 0.995 && Math.abs(plane.distanceToPoint(a)) < 0.4);
        const wall = found ?? { plane: new THREE.Plane().setFromNormalAndCoplanarPoint(normal, a), box: new THREE.Box3(), area: 0 };
        if (!found) walls.push(wall);
        wall.box.expandByPoint(a).expandByPoint(b).expandByPoint(c); wall.area += area;
      }
    }
  });
  const whole = walls.reduce((sum, { area }) => sum + area, 0);
  return walls.filter(({ area }) => area > whole * 0.04);
}

export class LiveOutside {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera();
  private readonly sun = new THREE.DirectionalLight(); private readonly hemi = new THREE.HemisphereLight(); private readonly fill = new THREE.AmbientLight();
  private readonly targets: THREE.WebGLRenderTarget[] = [];
  private readonly uniforms = { uLive: { value: 0 }, uNear: { value: [] as THREE.Texture[] }, uGlass: { value: Array.from({ length: WALLS }, () => new THREE.Vector4()) }, uScreen: { value: new THREE.Vector2(1, 1) } };
  private walls: Glass[] = [];
  private readonly size = new THREE.Vector2(); private readonly corner = new THREE.Vector3(); private readonly at = new THREE.Vector3();
  private readonly plane = new THREE.Plane(); private readonly clip = new THREE.Vector4(); private readonly q = new THREE.Vector4();

  /** `rig` is the light of the campus, which is copied when the player goes in. */
  constructor(private readonly outdoors: readonly THREE.Object3D[], private readonly haze: HazeCulling, private readonly rig: { sunLight: THREE.DirectionalLight; hemiLight: THREE.HemisphereLight; ambientLight: THREE.AmbientLight; fog: THREE.Fog }) {
    this.scene.add(this.sun, this.sun.target, this.hemi, this.fill);
    // Otherwise the position of everything on campus is worked out again for every picture.
    this.scene.matrixAutoUpdate = false;
  }

  /** Before the photographs are taken: rooms with a round front of glass keep the full photograph. */
  prepare(cell: InteriorCellHandle): void {
    this.walls = [];
    for (const outlook of cell.outlooks ?? []) {
      const walls = wallsOf(cell, outlook);
      if (!walls.length || walls.length > WALLS) continue;
      outlook.from = PHOTO_FROM;
      Object.assign(outlook.material.uniforms, this.uniforms);
      outlook.material.defines = { ...outlook.material.defines, LIVE: WALLS };
      outlook.material.needsUpdate = true;
      for (const wall of walls) {
        const same = this.walls.find(({ plane }) => plane.normal.dot(wall.plane.normal) > 0.995 && Math.abs(plane.constant - wall.plane.constant) < 0.4);
        if (same) same.box.union(wall.box); else this.walls.push(wall);
      }
    }
    if (!this.walls.length) return;
    const { sunLight, hemiLight, ambientLight, fog } = this.rig;
    this.sun.target.removeFromParent(); this.sun.copy(sunLight, false); this.scene.add(this.sun.target); this.sun.shadow.needsUpdate = true; this.sun.shadow.autoUpdate = false;
    this.hemi.copy(hemiLight); this.fill.copy(ambientLight); this.scene.fog = fog.clone();
  }

  /** Takes over what `InteriorStage` has removed from the scene. */
  open(): void { if (this.walls.length) this.scene.add(...this.outdoors); }
  /** Call after the campus is back in its own scene. */
  close(): void {
    this.walls = []; this.uniforms.uLive.value = 0;
    for (const target of this.targets.splice(0)) target.dispose();
    this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
  }

  /** True while the campus was drawn for the last frame. */
  get showing(): boolean { return this.uniforms.uLive.value > 0; }

  /** Draws the campus for the glass in view. */
  draw(renderer: THREE.WebGLRenderer, eye: THREE.PerspectiveCamera, sky: THREE.Object3D): void {
    this.uniforms.uLive.value = 0;
    if (!this.walls.length) return;
    eye.updateMatrixWorld();
    this.at.setFromMatrixPosition(eye.matrixWorld);
    renderer.getDrawingBufferSize(this.size);
    const seen = this.walls.map((wall) => ({ wall, rect: this.rect(wall.box, eye) })).filter(({ wall, rect }) => rect && wall.plane.distanceToPoint(this.at) < -0.05)
      .sort((p, q) => q.rect![2] * q.rect![3] - p.rect![2] * p.rect![3]).slice(0, WALLS);
    if (!seen.length) return;
    const before = renderer.getRenderTarget(), { autoUpdate, needsUpdate } = renderer.shadowMap, clear = renderer.autoClear, alpha = renderer.getClearAlpha(), colour = renderer.getClearColor(new THREE.Color()), shown = sky.visible;
    renderer.setClearColor(0, 0); renderer.autoClear = true; sky.visible = false;
    // The sun keeps the shadows of the first frame.
    renderer.shadowMap.autoUpdate = true;
    const { camera } = this;
    seen.forEach(({ wall, rect }, i) => {
      const target = this.targets[i] ??= new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
      if (target.width !== this.size.x || target.height !== this.size.y) target.setSize(this.size.x, this.size.y);
      camera.copy(eye, false); camera.position.setFromMatrixPosition(eye.matrixWorld); camera.quaternion.setFromRotationMatrix(eye.matrixWorld);
      camera.position.y -= LIFT; camera.updateMatrixWorld();
      if (!i) this.haze.update(camera, REACH);
      this.clipAt(wall.plane);
      target.scissorTest = true; target.scissor.set(...rect!);
      renderer.setRenderTarget(target);
      // Nothing moves between two walls of glass.
      this.scene.matrixWorldAutoUpdate = !i;
      renderer.render(this.scene, camera);
      this.uniforms.uNear.value[i] = target.texture;
      this.uniforms.uGlass.value[i].set(wall.plane.normal.x, wall.plane.normal.y, wall.plane.normal.z, wall.plane.constant);
    });
    while (this.uniforms.uNear.value.length < WALLS) this.uniforms.uNear.value.push(this.targets[0].texture);
    this.uniforms.uLive.value = seen.length; this.uniforms.uScreen.value.copy(this.size);
    renderer.setRenderTarget(before);
    Object.assign(renderer.shadowMap, { autoUpdate, needsUpdate }); renderer.autoClear = clear; renderer.setClearColor(colour, alpha); sky.visible = shown;
  }

  /** Puts the near plane into the glass (Lengyel, "Oblique View Frustum Depth Projection and Clipping"). */
  private clipAt({ normal, constant }: THREE.Plane): void {
    const { camera, plane, clip, q } = this;
    // A little outside the glass as drawn, and 100 m further down.
    plane.normal.copy(normal); plane.constant = constant + normal.y * LIFT - 0.12;
    plane.applyMatrix4(camera.matrixWorldInverse);
    const { elements: m } = camera.projectionMatrix;
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    q.set((Math.sign(clip.x) + m[8]) / m[0], (Math.sign(clip.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    m[2] = clip.x; m[6] = clip.y; m[10] = clip.z + 1; m[14] = clip.w;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }

  /** The part of the screen that a wall of glass covers, in pixels from the lower left, or null when it is out of view. */
  private rect({ min, max }: THREE.Box3, eye: THREE.PerspectiveCamera): [number, number, number, number] | null {
    const { corner, size } = this;
    let x0 = 1, x1 = -1, y0 = 1, y1 = -1, behind = 0;
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).applyMatrix4(eye.matrixWorldInverse);
      if (corner.z > -0.1) { behind++; continue; }
      corner.applyMatrix4(eye.projectionMatrix);
      x0 = Math.min(x0, corner.x); x1 = Math.max(x1, corner.x); y0 = Math.min(y0, corner.y); y1 = Math.max(y1, corner.y);
    }
    if (behind === 8) return null;
    if (behind) { x0 = y0 = -1; x1 = y1 = 1; }
    const px = (v: number, n: number): number => Math.max(0, Math.min(n, Math.round((v * 0.5 + 0.5) * n)));
    const left = px(x0, size.x), low = px(y0, size.y), wide = px(x1, size.x) - left, high = px(y1, size.y) - low;
    return wide < 1 || high < 1 ? null : [left, low, wide, high];
  }
}
