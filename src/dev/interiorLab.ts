/** Dev-only bench for one room without the campus around it: pictures, plans, the views for its windows, and checks. Opened by scripts/interior_lab.mjs. */
import * as THREE from 'three';
import { computeTimeOfDayLighting, LightingRig } from '../engine/lighting';
import { CampusRenderer } from '../engine/renderer';
import { preloadPeople } from '../game/people/assets';
import { ColliderSpatialHash, sampleWalkableElevation } from '../game/physics';
import { ROOMS } from '../interiors/catalog';
import { LIFT, standpoint, type InteriorSite } from '../interiors/site';
import { SITES } from '../interiors/sites';
import { bakeFront, bakeView } from '../interiors/viewBake';
import { hang, lightPane, loadPicture, paneGeometry, paneMaterial } from '../interiors/windowViews';
import type { ColliderBox } from '../types/world';
import type { InteriorCellHandle } from '../world/interiorBridge';

type Vec = [number, number, number];
type Command =
  | { op: 'open'; site: string; door?: string }
  | { op: 'shot'; eye: Vec; target: Vec; fov?: number; campus?: boolean }
  | { op: 'plan'; y: number; span?: number }
  | { op: 'bake'; view: string }
  | { op: 'peep'; view: string; eye: Vec; target: Vec; fov?: number; hour?: number; real?: boolean }
  | { op: 'check' };

const app = document.getElementById('app')!, scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.05, 600);
const renderer = new CampusRenderer(app, scene, camera), rig = new LightingRig(scene);
scene.background = new THREE.Color(0x0e1626);
await preloadPeople();

let cell: InteriorCellHandle, site: InteriorSite, room: THREE.Object3D, clock = 0;

/** People get their bodies two at a time and settle into their poses. */
function settle(steps: number): void {
  for (let i = 0; i < steps; i++) { cell.group.updateMatrixWorld(true); cell.group.traverse((o) => { if (o instanceof THREE.LOD) o.update(camera); }); cell.update?.(1 / 30, clock += 1 / 30); }
}
function light(): void {
  const lighting = cell.lighting?.() ?? computeTimeOfDayLighting(12.5);
  rig.update(lighting, camera.position, true, 900);
  rig.fog.near = 4000; rig.fog.far = 9000;
  renderer.setTimeOfDayLighting(lighting);
}
function look(eye: THREE.Vector3, target: THREE.Vector3, fov = 60): void {
  camera.fov = fov; camera.aspect = innerWidth / innerHeight; camera.position.copy(eye); camera.up.set(0, 1, 0); camera.lookAt(target);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  renderer.setSize(innerWidth, innerHeight);
}
const inRoom = (p: Vec): THREE.Vector3 => room.localToWorld(new THREE.Vector3(...p)), lifted = ([x, y, z]: Vec): THREE.Vector3 => new THREE.Vector3(x, y + LIFT, z);

/** Hides what the pictures leave out: walkers, and the window panes themselves. */
function unbaked(on: boolean): void {
  cell.group.traverse((o) => {
    if (o.userData.unbaked) o.visible = !on;
    const { material } = o as THREE.Mesh;
    if (material instanceof THREE.ShaderMaterial && material.name === 'outlook') material.visible = !on;
  });
}

function check(): unknown {
  const boxes = cell.colliders, grid = new ColliderSpatialHash(boxes), STEP = 0.4, near: ColliderBox[] = [];
  const blocked = (x: number, y: number, z: number): boolean => {
    near.length = 0; grid.queryRadius(x, z, 1, near);
    return near.some((b) => {
      if (b.cy - b.halfH > y + 1.7 || b.cy + b.halfH < y + 0.5) return false;
      const dx = x - b.cx, dz = z - b.cz, c = Math.cos(b.rotY), s = Math.sin(b.rotY);
      return Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - b.halfW), Math.max(0, Math.abs(dx * s + dz * c) - b.halfD)) < 0.32;
    });
  };
  const fromDoor = cell.exitPortals.filter(({ spec }) => site.doors.includes(spec.id)), start = cell.spawnCoord;
  const seen = new Map<string, [number, number, number]>(), queue: [number, number, number][] = [[start.x, start.y, start.z]], falls: Vec[] = [];
  const key = (x: number, y: number, z: number): string => `${Math.round(x / STEP)},${Math.round(y / 0.9)},${Math.round(z / STEP)}`;
  seen.set(key(...queue[0]), queue[0]);
  const local = (x: number, y: number, z: number): Vec => room.worldToLocal(new THREE.Vector3(x, y, z)).toArray().map((v) => +v.toFixed(2)) as Vec;
  for (let i = 0; i < queue.length && queue.length < 200000; i++) {
    const [x, y, z] = queue[i];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx * STEP, nz = z + dz * STEP, ny = sampleWalkableElevation(nx, nz, grid, y + 0.48);
      if (blocked(nx, ny < y - 3 ? y : ny, nz)) continue;
      if (ny < y - 3) { falls.push(local(nx, y, nz)); continue; }
      const k = key(nx, ny, nz);
      if (seen.has(k)) continue;
      const at: [number, number, number] = [nx, ny, nz];
      seen.set(k, at); queue.push(at);
    }
  }
  const reach = (p: { x: number; y: number; z: number }, within: number): boolean => queue.some(([x, y, z]) => Math.hypot(x - p.x, z - p.z) < within && Math.abs(y - p.y) < 1.2);
  let draws = 0, triangles = 0;
  cell.group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    // People share one buffer for all their levels of detail and draw a part of it.
    const { index, attributes, drawRange } = o.geometry as THREE.BufferGeometry;
    draws++; triangles += Math.min(drawRange.count, index?.count ?? attributes.position?.count ?? 0) / 3 * (o instanceof THREE.InstancedMesh ? o.count : 1);
  });
  return {
    spawnBlocked: blocked(start.x, start.y, start.z), floorMetres2: Math.round(queue.length * STEP * STEP),
    unreachableDoors: fromDoor.filter(({ worldPos }) => !reach(worldPos, 0.9)).map(({ spec }) => spec.id), doorsMissing: site.doors.filter((id) => !fromDoor.some(({ spec }) => spec.id === id)),
    unreachableSpots: cell.exitPortals.filter((p) => !fromDoor.includes(p) && !reach(p.worldPos, 2.5)).map(({ spec, worldPos: w }) => `${spec.action} ${local(w.x, w.y, w.z)}`),
    /** Where the player could walk or drop out of the room, in its own axes. Must be empty. */
    holes: falls.length, holesAt: falls.filter((_, i) => i % Math.ceil(falls.length / 12) === 0),
    colliders: boxes.length, draws, triangles: Math.round(triangles),
  };
}

async function run(command: Command): Promise<unknown> {
  switch (command.op) {
    case 'open': {
      if (cell) { scene.remove(cell.group); cell.dispose(); }
      const found = SITES.find(({ id }) => id === command.site);
      if (!found) throw new Error(`No site ${command.site} in src/interiors/sites.ts.`);
      site = found;
      cell = await (await ROOMS[site.id]()).open({ from: command.door ?? site.doors[0], say: () => {}, pause: async () => {} });
      room = cell.group.children[0];
      scene.add(cell.group);
      const { x, y, z } = cell.spawnCoord;
      look(new THREE.Vector3(x, y + 1.6, z), new THREE.Vector3(x + Math.sin(cell.spawnYawRad), y + 1.6, z + Math.cos(cell.spawnYawRad)));
      settle(60);
      return { views: site.views.filter(({ like }) => !like).map(({ id }) => id), spawn: room.worldToLocal(new THREE.Vector3(x, y, z)).toArray() };
    }
    case 'shot': {
      const at = command.campus ? lifted : inRoom;
      look(at(command.eye), at(command.target), command.fov);
      settle(20); light(); renderer.render(1 / 60);
      return true;
    }
    case 'plan': {
      // Cut open at the height asked for and seen from above.
      const box = new THREE.Box3();
      for (const c of cell.colliders) if (c.halfH < 40) box.expandByPoint(new THREE.Vector3(c.cx, c.cy, c.cz));
      const middle = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()), span = command.span ?? Math.max(size.x * innerHeight / innerWidth, size.z) * 1.15 + 2, high = room.localToWorld(new THREE.Vector3(0, command.y, 0)).y;
      const above = new THREE.OrthographicCamera(-span * innerWidth / innerHeight / 2, span * innerWidth / innerHeight / 2, span / 2, -span / 2, 0.01, 60);
      above.up.set(0, 0, -1); above.position.set(middle.x, high, middle.z); above.lookAt(middle.x, high - 1, middle.z); above.updateMatrixWorld();
      camera.position.copy(above.position); settle(10); light();
      renderer.setSize(innerWidth, innerHeight); renderer.renderNeutral(scene, above);
      return { middle: room.worldToLocal(middle).toArray(), span };
    }
    case 'bake': {
      const view = site.views.find(({ id }) => id === command.view)!, place = standpoint(view), eye = lifted([...place.eye]);
      camera.position.copy(eye); settle(60); light();
      unbaked(true);
      const { light: seen, far } = place.glass ? { light: bakeFront(renderer.webglRenderer, scene, eye, place.glass), far: null } : bakeView(renderer.webglRenderer, scene, eye);
      unbaked(false);
      return { light: seen.toDataURL('image/webp', 0.86), far: far?.toDataURL('image/webp', 1) };
    }
    case 'peep': {
      // The panes alone, or with `real` the room itself seen from the same place through nothing at all.
      const view = site.views.find(({ id }) => id === command.view)!;
      if (command.real) { unbaked(true); await run({ op: 'shot', eye: command.eye, target: command.target, fov: command.fov, campus: true }); unbaked(false); return true; }
      const material = paneMaterial(view), mesh = new THREE.Mesh(paneGeometry(view.panes), material), lighting = computeTimeOfDayLighting(command.hour ?? 12.5);
      hang(material, await loadPicture(site.id, view.like ?? view.id, !standpoint(view).glass));
      material.uniforms.uShow.value = 1; lightPane(material, view, THREE.MathUtils.smoothstep(lighting.windowEmissiveIntensity, 0.12, 0.8));
      cell.group.visible = false; scene.add(mesh);
      look(new THREE.Vector3(...command.eye), new THREE.Vector3(...command.target), command.fov);
      rig.update(lighting, camera.position, false, 900); renderer.setTimeOfDayLighting(lighting); renderer.render(1 / 60);
      scene.remove(mesh); cell.group.visible = true;
      return true;
    }
    case 'check': return check();
  }
}
declare global { interface Window { interiorLab?: (command: Command) => Promise<unknown> } }
window.interiorLab = run;
