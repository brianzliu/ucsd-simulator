/**
 * The real room behind the glass, for somebody close to a window on a computer. It is built out of sight, 100 m up, and drawn
 * by a second camera that much higher than the first. The panes then show that picture point for point, so it fits the building.
 */
import * as THREE from 'three';
import type { TimeOfDayLighting } from '../types/engine';
import type { InteriorCellHandle } from '../world/interiorBridge';
import { LIFT } from './site';

/** Leaves out what stands in the windows of the room itself, so that one can look in. */
export function clearPanes(cell: InteriorCellHandle): void {
  cell.group.traverse((o) => { const { material } = o as THREE.Mesh; if (material instanceof THREE.ShaderMaterial && material.name === 'outlook') o.visible = false; });
}

/** Returns a function that waits for the next frame once `spend` milliseconds have gone since the last wait. */
export function breaths(spend: number): () => Promise<void> {
  let since = performance.now();
  return async () => {
    if (performance.now() - since < spend) return;
    await new Promise((resolve) => { requestAnimationFrame(resolve); });
    since = performance.now();
  };
}

const DARK = new THREE.Color(0x070b14);

export class LiveRoom {
  readonly target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera();
  private readonly sky = new THREE.Color();
  private readonly sun = new THREE.DirectionalLight(); private readonly hemi = new THREE.HemisphereLight(); private readonly fill = new THREE.AmbientLight();
  private readonly size = new THREE.Vector2(); private readonly corner = new THREE.Vector3();
  private clock = 0;
  ready = false;

  constructor(readonly site: string, private readonly cell: InteriorCellHandle, renderer: THREE.WebGLRenderer) {
    clearPanes(cell);
    this.scene.background = this.sky;
    this.scene.add(cell.group, this.sun, this.sun.target, this.hemi, this.fill);
    cell.group.updateMatrixWorld(true);
    this.light(cell.lighting!());
    void this.prepare(renderer).catch((error) => { console.warn(`The room ${site} was not prepared.`, error); }).then(() => { this.ready = !this.gone; });
  }

  /** Sends everything to the graphics card a little at a time, so that walking past does not stop the picture. */
  private async prepare(renderer: THREE.WebGLRenderer): Promise<void> {
    const pause = breaths(4), meshes: THREE.Mesh[] = [], textures = new Set<THREE.Texture>(), spot = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    this.cell.group.traverse((o) => { if (o instanceof THREE.Mesh) meshes.push(o); });
    for (const { material } of meshes) for (const one of [material].flat()) for (const value of Object.values(one)) if (value instanceof THREE.Texture) textures.add(value);
    for (const texture of textures) { if (this.gone) break; renderer.initTexture(texture); await pause(); }
    // Shaders differ with the kind of target, so they are made for the one that will be used.
    const within = (work: () => void): void => { const before = renderer.getRenderTarget(); renderer.setRenderTarget(spot); work(); renderer.setRenderTarget(before); };
    for (const mesh of meshes) { if (this.gone) break; within(() => { renderer.compile(mesh, this.camera, this.scene); }); await pause(); }
    if (!this.gone) { let done: Promise<unknown> = Promise.resolve(); within(() => { done = renderer.compileAsync(this.scene, this.camera); }); await done; }
    // Drawing a mesh once, into a single point, uploads its shape.
    const shown = meshes.map(({ visible }) => visible), auto = renderer.shadowMap.autoUpdate;
    for (const mesh of meshes) mesh.visible = false;
    for (const [i, mesh] of meshes.entries()) {
      if (this.gone) break;
      const culled = mesh.frustumCulled;
      mesh.visible = shown[i]; mesh.frustumCulled = false;
      renderer.shadowMap.autoUpdate = false;
      within(() => { renderer.render(this.scene, this.camera); });
      renderer.shadowMap.autoUpdate = auto;
      mesh.visible = false; mesh.frustumCulled = culled;
      await pause();
    }
    meshes.forEach((mesh, i) => { mesh.visible = shown[i]; });
    spot.dispose();
  }
  private gone = false;

  private light({ sunColor, sunIntensity, sunDirection, ambientSkyColor, ambientGroundColor, ambientIntensity }: TimeOfDayLighting): void {
    this.sun.color.setHex(sunColor); this.sun.intensity = sunIntensity; this.sun.position.set(...sunDirection).add(this.sun.target.position);
    this.hemi.color.setHex(ambientSkyColor); this.hemi.groundColor.setHex(ambientGroundColor); this.hemi.intensity = ambientIntensity;
    // As `LightingRig` does it once the player is inside.
    this.fill.color.setHex(ambientSkyColor); this.fill.intensity = ambientIntensity * 0.22;
  }

  /** `panes` bounds the glass on show, which is all that gets drawn. `outside` is seen through windows on the far side. */
  draw(renderer: THREE.WebGLRenderer, eye: THREE.PerspectiveCamera, panes: THREE.Box3, dt: number, outside: TimeOfDayLighting): void {
    const { target, camera, size, corner } = this;
    renderer.getDrawingBufferSize(size);
    if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y);
    camera.copy(eye, false);
    camera.matrixAutoUpdate = true; camera.position.setFromMatrixPosition(eye.matrixWorld); camera.quaternion.setFromRotationMatrix(eye.matrixWorld);
    let x0 = 1, x1 = -1, y0 = 1, y1 = -1;
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? panes.max.x : panes.min.x, i & 2 ? panes.max.y : panes.min.y, i & 4 ? panes.max.z : panes.min.z).applyMatrix4(eye.matrixWorldInverse);
      if (corner.z > -0.1) { x0 = y0 = -1; x1 = y1 = 1; break; }
      corner.applyMatrix4(eye.projectionMatrix);
      x0 = Math.min(x0, corner.x); x1 = Math.max(x1, corner.x); y0 = Math.min(y0, corner.y); y1 = Math.max(y1, corner.y);
    }
    const px = (v: number, n: number): number => Math.max(0, Math.min(n, Math.round((v * 0.5 + 0.5) * n)));
    const left = px(x0, size.x), low = px(y0, size.y), wide = px(x1, size.x) - left, high = px(y1, size.y) - low;
    if (wide < 1 || high < 1) return;
    camera.position.y += LIFT;
    camera.updateMatrixWorld();
    this.cell.update?.(dt, this.clock += dt);
    // Windows on the far side show plain sky by day and dark glass at night.
    const night = THREE.MathUtils.smoothstep(outside.windowEmissiveIntensity, 0.12, 0.8);
    this.sky.setHex(0xb4c9de).lerp(DARK, night);
    const before = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, clear = renderer.autoClear;
    renderer.shadowMap.autoUpdate = false; renderer.autoClear = true;
    target.scissorTest = true; target.scissor.set(left, low, wide, high);
    renderer.setRenderTarget(target);
    renderer.render(this.scene, camera);
    renderer.setRenderTarget(before);
    renderer.shadowMap.autoUpdate = auto; renderer.autoClear = clear;
  }

  dispose(): void { this.gone = true; this.scene.remove(this.cell.group); this.cell.dispose(); this.target.dispose(); }
}
