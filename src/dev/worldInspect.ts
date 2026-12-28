import * as THREE from 'three';
import { SITES } from '../interiors/sites';
import { WindowViews } from '../interiors/windowViews';
import type { ColliderBox } from '../types/world';
import type { BuiltUcsdWorld } from '../world/worldBuilder';
import { ColliderSpatialHash, sampleWalkableElevation } from '../game/physics';
import { worldToGeo } from '../world/projection';
import { sourceFileOf, sourceOf } from '../world/provenance';
import { sampleBaseElevation, sampleElevation, sampleSurveyElevation, sampleTerrainNormal } from '../world/terrain';
import { featuresAt } from '../world/terrainSculpt';
import type { CampusRenderer } from '../engine/renderer';
import type { WalkReport } from './walkCheck';
import type { LightingRig } from '../engine/lighting';
import { computeTimeOfDayLighting } from '../engine/lighting';

type Point = [number, number, number];
type CameraOptions = {
  position?: Point;
  target?: Point;
  fov?: number;
  grid?: boolean;
  labels?: boolean;
  colliders?: boolean;
  /** Time of day in hours, 0 to 24. */
  hour?: number;
  /** World clock in seconds for moving things such as waves. Later views carry on from it. */
  seconds?: number;
  /** Name of a moving object that `position` and `target` are measured from, such as `surfer_0`. */
  follow?: string;
  /** Names of world groups to leave out, such as `ucsd_foliage`. An empty list shows everything again. */
  hide?: string[];
  /** Render through the game's post-processing instead of the plain renderer. */
  final?: boolean;
};

type Command =
  | ({ op: 'cam' | 'shot' } & CameraOptions)
  | { op: 'pick'; x: number; y: number }
  | { op: 'probe'; x: number; z: number; ceiling?: number }
  | { op: 'perf'; frames?: number }
  | { op: 'walk'; points: (number[] | { x: number; z: number; y?: number })[] }
  | { op: 'reach'; bounds?: [number, number, number, number]; only?: string[] }
  | { op: 'lint'; bounds: [number, number, number, number]; limit?: number };

interface InspectorOptions {
  world: BuiltUcsdWorld;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: CampusRenderer;
  lightingRig: LightingRig;
  updateSky(position: THREE.Vector3, hour: number): void;
}

declare global {
  interface Window {
    ucsdWorld?: (command: Command) => Promise<unknown>;
  }
}

const BOX_EDGES = [
  [0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6],
  [3, 7], [4, 5], [4, 6], [5, 7], [6, 7],
] as const;

function boxCorners(box: ColliderBox): THREE.Vector3[] {
  const { cx, cy, cz, rotY, halfW, halfH, halfD, rampSlopeZ = 0 } = box;
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  return [-halfD, halfD].flatMap((z) => [-halfH, halfH].flatMap((y) =>
    [-halfW, halfW].map((x) => new THREE.Vector3(
      cx + x * cos + z * sin, cy + y + rampSlopeZ * z, cz - x * sin + z * cos,
    )),
  ));
}

function numbers(values: unknown[], label: string): asserts values is number[] {
  if (!values.every((value) => typeof value === 'number' && Number.isFinite(value))) {
    throw new Error(`${label} must contain finite numbers.`);
  }
}

export function installWorldInspector({ world, scene, camera, renderer, lightingRig, updateSky }: InspectorOptions) {
  const grid = new ColliderSpatialHash(world.colliders);
  const windows = new WindowViews(SITES, renderer.webglRenderer);
  scene.add(windows.group);
  let hour = 12.5;
  let seconds = 0;
  let lighting = computeTimeOfDayLighting(hour);
  let hidden: THREE.Object3D[] = [];
  const readyAt = performance.now();
  const ray = new THREE.Raycaster();
  const target = new THREE.Vector3(6.5, 3, 25);
  const overlay = document.createElement('canvas');
  overlay.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:3';
  document.body.append(overlay);
  const ctx = overlay.getContext('2d')!;
  const view = { grid: false, labels: false, colliders: false, final: false };

  camera.position.set(15, 12, 87);

  const project = (point: THREE.Vector3) => {
    const screen = point.clone().project(camera);
    if (screen.z < -1 || screen.z > 1) return undefined;
    return [(screen.x + 1) * overlay.width / 2, (1 - screen.y) * overlay.height / 2] as const;
  };

  function line(a: THREE.Vector3, b: THREE.Vector3) {
    const start = project(a);
    const end = project(b);
    if (!start || !end) return;
    ctx.beginPath();
    ctx.moveTo(...start);
    ctx.lineTo(...end);
    ctx.stroke();
  }

  function label(point: THREE.Vector3, text: string) {
    const at = project(point);
    if (!at || at[0] < 0 || at[0] > overlay.width || at[1] < 0 || at[1] > overlay.height) return;
    ctx.strokeText(text, ...at);
    ctx.fillText(text, ...at);
  }

  function draw() {
    const width = window.innerWidth;
    const height = Math.max(1, window.innerHeight);
    if (overlay.width !== width || overlay.height !== height) {
      overlay.width = width;
      overlay.height = height;
      renderer.setSize(width, height);
    }
    camera.aspect = width / height;
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const settings = renderer.getSettings();
    lightingRig.update(lighting, target, settings.shadowsEnabled, settings.drawDistanceMeters);
    updateSky(camera.position, hour);
    if (view.final) renderer.render(1 / 30);
    else renderer.renderNeutral(scene, camera);
    ctx.clearRect(0, 0, width, height);
    const radius = THREE.MathUtils.clamp(camera.position.distanceTo(target) * 0.8, 20, 150);
    const nearTarget = (x: number, z: number) => Math.hypot(x - target.x, z - target.z) <= radius;
    ctx.font = '12px monospace';
    ctx.lineWidth = 3;
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#091324';
    if (view.labels) {
      for (const portal of world.portals) {
        const { x, y, z } = portal.worldPos;
        if (nearTarget(x, z)) label(new THREE.Vector3(x, y + 1.5, z), portal.spec.id);
      }
    }
    if (view.grid) {
      const spacing = radius > 80 ? 10 : 5;
      const startX = Math.floor((target.x - radius) / spacing) * spacing;
      const startZ = Math.floor((target.z - radius) / spacing) * spacing;
      const ground = (x: number, z: number) => new THREE.Vector3(x, sampleElevation(x, z) + 0.05, z);
      for (let x = startX; x <= target.x + radius; x += spacing) {
        for (let z = startZ; z <= target.z + radius; z += spacing) {
          if (!nearTarget(x, z)) continue;
          const p = ground(x, z);
          ctx.lineWidth = 1;
          ctx.strokeStyle = '#95e6fd8c';
          line(p, ground(x + spacing, z));
          line(p, ground(x, z + spacing));
          if ((x % (spacing * 2) === 0 && z % (spacing * 2) === 0) || radius <= 20) {
            ctx.strokeStyle = '#091324';
            ctx.lineWidth = 3;
            label(p, `${x}, ${z}`);
          }
        }
      }
    }
    if (view.colliders) {
      ctx.lineWidth = 1;
      for (const box of world.colliders) {
        if (!nearTarget(box.cx, box.cz)) continue;
        ctx.strokeStyle = box.walkableTop ? '#22ffc280' : '#ff9d5680';
        const corners = boxCorners(box);
        for (const [a, b] of BOX_EDGES) line(corners[a], corners[b]);
      }
    }
  }

  function setHour(next: number) {
    hour = next;
    lighting = computeTimeOfDayLighting(hour);
    for (const material of world.emissiveWindowMaterials) material.emissiveIntensity = lighting.windowEmissiveIntensity;
    renderer.setTimeOfDayLighting(lighting);
    runTo(seconds);
  }

  /** Steps the moving parts of the world in short frames, as the game would. */
  function runTo(next: number) {
    const from = next < seconds || next - seconds > 120 ? next : seconds;
    const frames = Math.max(1, Math.ceil((next - from) * 30));
    // Lamp pools and halos follow the lens brightness in their frame callback, so this runs even at a standstill.
    for (let i = 1; i <= frames; i++) for (const animate of world.animatedMeshes) animate(from + (next - from) * i / frames);
    seconds = next;
  }

  /** Mean time to draw the current view, with the GPU drained after every frame. */
  function perf(frames = 30) {
    const gl = renderer.domElement.getContext('webgl2')!;
    const pixel = new Uint8Array(4);
    const times: number[] = [];
    for (let i = 0; i < frames + 5; i++) {
      const start = performance.now();
      draw();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      if (i >= 5) times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    let meshes = 0, triangles = 0;
    world.group.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const { index, attributes } = object.geometry as THREE.BufferGeometry;
      meshes++;
      triangles += (index?.count ?? attributes.position?.count ?? 0) / 3 * (object instanceof THREE.InstancedMesh ? object.count : 1);
    });
    return { medianMs: times[times.length >> 1], p90Ms: times[Math.floor(times.length * 0.9)], meshes, triangles: Math.round(triangles),
      loadMs: Math.round(readyAt) };
  }

  function setView(options: CameraOptions) {
    for (const point of [options.position, options.target]) {
      if (!point) continue;
      if (point.length !== 3) throw new Error('Camera position and target each require x, y and z.');
      numbers(point, 'Camera coordinates');
    }
    if (options.fov !== undefined && !(options.fov >= 5 && options.fov <= 150)) {
      throw new Error('FOV must be between 5 and 150 degrees.');
    }
    if (options.hour !== undefined) {
      numbers([options.hour], 'Hour');
      setHour(options.hour);
    }
    if (options.seconds !== undefined) {
      numbers([options.seconds], 'Seconds');
      runTo(options.seconds);
    }
    if (options.hide) {
      for (const object of hidden) object.visible = true;
      hidden = options.hide.flatMap((name) => world.group.getObjectsByProperty('name', name)).filter((object) => object.visible);
      for (const object of hidden) object.visible = false;
    }
    if (options.position) camera.position.fromArray(options.position);
    if (options.target) target.fromArray(options.target);
    const followed = options.follow ? world.group.getObjectByName(options.follow) : undefined;
    if (options.follow && !followed) throw new Error(`Nothing is named ${options.follow}.`);
    if (followed) {
      const at = followed.getWorldPosition(new THREE.Vector3());
      if (options.position) camera.position.add(at);
      if (options.target) target.add(at);
    }
    if (options.fov !== undefined) camera.fov = options.fov;
    if (options.seconds !== undefined) {
      // Some animation depends on where the camera stands, so show it the view first.
      draw();
      runTo(seconds);
      // Neutral drawing leaves old depth behind, which would keep a ghost of whatever moved.
      renderer.domElement.getContext('webgl2')!.clear(WebGL2RenderingContext.DEPTH_BUFFER_BIT);
    }
    Object.assign(view, {
      grid: options.grid ?? view.grid,
      labels: options.labels ?? view.labels,
      colliders: options.colliders ?? view.colliders,
      final: options.final ?? view.final,
    });
    draw();
    return { position: camera.position.toArray(), target: target.toArray(), fov: camera.fov, ...view, following: followed?.userData };
  }

  function pick(x: number, y: number) {
    numbers([x, y], 'Pick coordinates');
    const bounds = renderer.domElement.getBoundingClientRect();
    if (x < bounds.left || y < bounds.top || x >= bounds.right || y >= bounds.bottom) return null;
    ray.setFromCamera(new THREE.Vector2(
      (x - bounds.left) / bounds.width * 2 - 1, 1 - (y - bounds.top) / bounds.height * 2,
    ), camera);
    const meshes: THREE.Mesh[] = [];
    world.group.traverseVisible((object) => {
      if (object instanceof THREE.Mesh) meshes.push(object);
    });
    const hit = ray.intersectObjects(meshes, false)[0];
    if (!hit) return null;
    const mesh = hit.object as THREE.Mesh;
    const matrix = mesh.matrixWorld.clone();
    if (mesh instanceof THREE.InstancedMesh && hit.instanceId !== undefined) {
      const instance = new THREE.Matrix4();
      mesh.getMatrixAt(hit.instanceId, instance);
      matrix.multiply(instance);
    }
    const material = Array.isArray(mesh.material) ? mesh.material[hit.face?.materialIndex ?? 0] : mesh.material;
    const normal = hit.normal ?? hit.face?.normal;
    const source = sourceOf(mesh, hit.instanceId) ?? 'unknown';
    return {
      source,
      sourceFile: sourceFileOf(source, mesh),
      object: mesh.name || mesh.parent?.name,
      material: material?.name || material?.type,
      color: material && 'color' in material && material.color instanceof THREE.Color ? '#' + material.color.getHexString() : undefined,
      instance: hit.instanceId,
      triangle: hit.faceIndex,
      distance: hit.distance,
      world: hit.point.toArray(),
      normal: normal?.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(matrix)).toArray(),
      geo: worldToGeo(hit.point.x, hit.point.z),
      sculptFeatures: source === 'terrain' ? featuresAt(hit.point.x, hit.point.z) : undefined,
    };
  }

  let walks: WalkReport & { error?: string } | undefined;

  window.ucsdWorld = async (command) => {
    switch (command.op) {
      case 'cam':
      case 'shot':
        setView(command);
        await windows.settle(camera, lighting);
        return setView({});
      case 'perf':
        return perf(command.frames);
      case 'pick':
        return pick(command.x, command.y);
      case 'probe': {
        const { x, z, ceiling } = command;
        numbers(ceiling === undefined ? [x, z] : [x, z, ceiling], 'Probe coordinates');
        const nearby: ColliderBox[] = [];
        grid.queryRadius(x, z, 2, nearby);
        const distance = (box: ColliderBox) => {
          const dx = x - box.cx, dz = z - box.cz;
          const cos = Math.cos(box.rotY), sin = Math.sin(box.rotY);
          return Math.hypot(Math.max(0, Math.abs(dx * cos - dz * sin) - box.halfW),
            Math.max(0, Math.abs(dx * sin + dz * cos) - box.halfD));
        };
        return {
          x, z, geo: worldToGeo(x, z),
          surveyY: sampleSurveyElevation(x, z), sculptedY: sampleBaseElevation(x, z), terrainY: sampleElevation(x, z),
          sculptFeatures: featuresAt(x, z),
          normal: sampleTerrainNormal(x, z),
          walkableY: sampleWalkableElevation(x, z, grid, ceiling),
          nearby: nearby.map((box) => ({ box, distance: distance(box) }))
            .filter((item) => item.distance <= 2).sort((a, b) => a.distance - b.distance)
            .map(({ box: { id, source, cy, halfH, walkableTop }, distance }) =>
              ({ id, source, cy, halfH, walkableTop, distance })),
        };
      }
      case 'walk': {
        const { walkRoute } = await import('../world/worldAudit');
        const points = command.points.map((point) => {
          if (Array.isArray(point) && point.length !== 2 && point.length !== 3) {
            throw new Error('Waypoints require [x,z], [x,y,z] or {x,z,y?}.');
          }
          const location = Array.isArray(point)
            ? { x: point[0], z: point.at(-1)!, y: point.length === 3 ? point[1] : undefined }
            : point;
          numbers(location.y === undefined ? [location.x, location.z] : [location.x, location.y, location.z], 'Waypoint');
          return location;
        });
        if (points.length < 2 || points.length > 256) throw new Error('Walk requires 2 to 256 waypoints.');
        return walkRoute(world.colliders, points);
      }
      case 'reach': {
        // Starts with `bounds`; without them it tells how far the walks have come.
        if (command.bounds) {
          const report: typeof walks = walks = { done: false, stage: 'start', checked: {}, faults: [] };
          const { checkWalks } = await import('./walkCheck');
          checkWalks(world, grid, report, command.bounds, command.only)
            .catch((error: Error) => { report.error = error.stack ?? error.message; }).finally(() => { report.done = true; });
        }
        return walks;
      }
      case 'lint': {
        const { auditWorld } = await import('../world/worldAudit');
        return auditWorld(world, { bounds: command.bounds, limit: command.limit });
      }
      default:
        throw new Error('Unknown world inspection operation.');
    }
  };

  setHour(hour);
  draw();
  window.addEventListener('resize', draw);
  return () => {
    window.removeEventListener('resize', draw);
    overlay.remove();
    delete window.ucsdWorld;
  };
}
