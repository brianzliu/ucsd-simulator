/** Dev-only studio: people on a plain floor, without loading the campus. Opened as people-lab.html?studio=1. */
import * as THREE from 'three';
import { LightingRig, computeTimeOfDayLighting } from '../engine/lighting';
import { CampusRenderer } from '../engine/renderer';
import { createSkyDome } from '../engine/skyShader';
import { peopleAssets, preloadPeople } from '../game/people/assets';
import { dressBody } from '../game/people/wardrobe';
import type { Body } from '../game/people/body';
import { Person } from '../game/people/person';
import { buildJetpack, type Jetpack } from '../game/people/jetpack';
import { buildBicycle, buildScooter, buildSkateboard } from '../game/people/props';
import { Rider } from '../game/people/riding';
import type { PoseName } from '../game/people/poses';
import { Cast, Eye, type Extra } from '../world/coast/cast';

const app = document.getElementById('app')!;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 3600);
const renderer = new CampusRenderer(app, scene, camera);
const rig = new LightingRig(scene);
const sky = createSkyDome();
scene.add(sky.mesh);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x9a948a, roughness: 1 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
await preloadPeople();

export interface View { bearing: number; distance: number; height: number; look: number; fov: number }
const VIEWS: Record<string, View> = {
  face: { bearing: 0, distance: 1.4, height: 0.92, look: 0.905, fov: 15 },
  three: { bearing: 40, distance: 1.4, height: 0.93, look: 0.9, fov: 17 },
  front: { bearing: 0, distance: 5, height: 0.68, look: 0.51, fov: 23 },
  side: { bearing: 90, distance: 5, height: 0.68, look: 0.51, fov: 23 },
  back: { bearing: 160, distance: 5, height: 0.75, look: 0.51, fov: 23 },
  chest: { bearing: 20, distance: 2, height: 0.8, look: 0.75, fov: 20 },
  hand: { bearing: 65, distance: 1.5, height: 0.6, look: 0.47, fov: 14 },
  profile: { bearing: 90, distance: 1.4, height: 0.92, look: 0.905, fov: 15 },
};

function shoot(body: Body, view: View, w: number, h: number, hour: number, root: THREE.Object3D = body.mesh): HTMLCanvasElement {
  const tall = body.template.height * body.mesh.scale.x;
  const a = root.rotation.y + (view.bearing * Math.PI) / 180;
  const p = root.position;
  camera.position.set(p.x + Math.sin(a) * view.distance, p.y + view.height * tall, p.z + Math.cos(a) * view.distance);
  camera.fov = view.fov;
  camera.aspect = w / h;
  camera.lookAt(p.x, p.y + view.look * tall, p.z);
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  const lighting = computeTimeOfDayLighting(hour);
  rig.update(lighting, p, true, 900);
  sky.update(lighting, camera.position);
  renderer.setTimeOfDayLighting(lighting);
  // Settle the frame blending before keeping a picture.
  for (let i = 0; i < 3; i++) renderer.render(0.2);
  return renderer.domElement;
}

type Command = Record<string, any> & { op: string };
const ops: Record<string, (c: Command) => unknown> = {
  /** Grid of people by view, in the neutral stance unless `raw` asks for the modelled pose. */
  templates({ ids, views = ['face', 'three', 'front', 'side', 'back'], w = 260, h = 380, hour = 14.5, looks = {}, level = 0, yaw = 0.5, seed = '', jaw = -0.03 }) {
    const people: string[] = ids ?? peopleAssets().templates.map((t) => t.id);
    const canvas = document.createElement('canvas');
    canvas.width = w * views.length;
    canvas.height = h * people.length;
    const context = canvas.getContext('2d')!;
    people.forEach((id, row) => {
      const body = dressBody(id + seed, { template: id, scale: 1, ...looks });
      body.setLevel(level);
      body.mesh.rotation.y = yaw;
      scene.add(body.mesh);
      const { stance, hipOffset, sole } = body.frame;
      const hips = stance - hipOffset.L[1] - 0.004;
      body.set('jaw', jaw);
      for (const s of ['L', 'R']) { body.set('fingers' + s, -0.35); body.set('fingerTips' + s, -0.45); }
      body.set('forearmL', -0.18);
      body.set('forearmR', -0.18);
      body.set('upperArmL', 0.05, 0, 0.1);
      body.set('upperArmR', 0.05, 0, -0.1);
      body.trunk(0, hips, 0);
      for (const s of ['L', 'R'] as const) {
        const side = s === 'L' ? 1 : -1;
        body.leg(s, side * 0.085, sole.down, 0, [0, side * 0.06, 0, 0.998], 0, side * 0.12, 1);
      }
      body.commit();
      views.forEach((name: string, column: number) => context.drawImage(shoot(body, VIEWS[name], w, h, hour), column * w, row * h, w, h));
      context.fillStyle = '#fff';
      context.fillText(id, 6, row * h + 14);
      scene.remove(body.mesh);
      body.dispose();
    });
    return { image: canvas.toDataURL('image/jpeg', 0.92) };
  },
  /**
   * Frames of one person moving. `path` lists [seconds, speed, yaw rate] legs and frames are spread over the last `film` seconds.
   * `stairs` raises the floor by that much every 0.3 m, `slope` tilts it.
   */
  film({ id = 'player', path = [[3, 1.4, 0]], film = 1, frames = 8, views = ['side', 'front'], w = 200, h = 340, hour = 14.5, pose = 'stand', stairs = 0, slope = 0, looks = {}, speaking = false }) {
    const person = new Person(id, { template: id, scale: 1, ...looks });
    person.pose = pose as PoseName;
    person.speaking = speaking;
    scene.add(person.group);
    const ground = (_x: number, z: number): number => (stairs ? Math.floor(Math.max(0, z - 1) / 0.3) * stairs : slope * z);
    const steps = new THREE.Group();
    if (stairs) for (let i = 1; i < 40; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(3, stairs, 0.3), floor.material);
      step.position.set(0, stairs * (i - 0.5), 1 + 0.3 * i + 0.15);
      step.receiveShadow = true;
      steps.add(step);
    }
    if (slope) floor.rotation.x = -Math.PI / 2 - Math.atan(slope);
    scene.add(steps);
    const canvas = document.createElement('canvas');
    canvas.width = w * frames;
    canvas.height = h * views.length;
    const context = canvas.getContext('2d')!;
    const total = path.reduce((n: number, leg: number[]) => n + leg[0], 0);
    let x = 0, z = 0, yaw = 0, t = 0, shot = 0;
    const dt = 1 / 60;
    for (const [seconds, speed, rate] of path) {
      for (let k = 0; k < Math.round(seconds * 60); k++) {
        yaw += rate * dt;
        x += Math.sin(yaw) * speed * dt;
        z += Math.cos(yaw) * speed * dt;
        t += dt;
        person.update(dt, x, ground(x, z), z, yaw, ground);
        if (shot < frames && t >= total - film + (film * shot) / frames) {
          views.forEach((v: string, row: number) => context.drawImage(shoot(person.body, VIEWS[v], w, h, hour, person.group), shot * w, row * h, w, h));
          shot++;
        }
      }
    }
    scene.remove(steps);
    floor.rotation.x = -Math.PI / 2;
    person.dispose();
    return { image: canvas.toDataURL('image/jpeg', 0.92) };
  },
  /** Riders at several moments. */
  ride({ kind, speed = 5, frames = 6, film = 1.1, views = ['side', 'front'], id = 'player', w = 240, h = 340, hour = 14.5, looks = {} }) {
    const person = new Person(id, { template: id, scale: 1, bag: kind === 'jetpack' ? null : undefined, ...looks });
    const rider = new Rider(person);
    const prop = kind === 'skateboard' ? buildSkateboard() : kind === 'scooter' ? buildScooter() : kind === 'jetpack' ? buildJetpack() : buildBicycle(0x2a5c8a);
    if (kind !== 'jetpack') person.group.add(prop.group);
    scene.add(person.group);
    const canvas = document.createElement('canvas');
    canvas.width = w * frames;
    canvas.height = h * views.length;
    const context = canvas.getContext('2d')!;
    const every = Math.max(1, Math.round((film / frames) * 60));
    let z = 0;
    const lift = kind === 'jetpack' ? 0.6 : 0;
    for (let i = 0; i < 180 + every * frames; i++) {
      z += speed / 60;
      const motion = { speed, rolled: z, time: i / 60, lean: 0, grounded: kind !== 'jetpack', vertical: 0 };
      if (kind === 'skateboard') rider.skateboard(1 / 60, motion, true);
      else if (kind === 'scooter') rider.scooter(motion);
      else if (kind === 'jetpack') rider.jetpack(motion);
      else { rider.bicycle(motion); (prop as ReturnType<typeof buildBicycle>).crank.rotation.x = z / 0.92; }
      person.update(1 / 60, 0, lift, z, 0, () => 0, kind === 'jetpack');
      if (kind === 'jetpack') { person.attach(prop.group, 'chest', 0, 0, 0); (prop as Jetpack).setThrust(1, false, i / 60); }
      const f = (i - 180) / every;
      if (f >= 0 && Number.isInteger(f)) views.forEach((v: string, row: number) => context.drawImage(shoot(person.body, VIEWS[v], w, h, hour, person.group), f * w, row * h, w, h));
    }
    person.dispose();
    return { image: canvas.toDataURL('image/jpeg', 0.92) };
  },
  /** People at the coast with their routines and games on the flat floor, one row per view, `every` seconds apart. */
  cast({ extras, frames = 8, every = 1, start = 0, views = [{ position: [3, 1.4, 3], target: [0, 0.8, 0], fov: 30 }], w = 260, h = 260, hour = 14.5 }) {
    const eye = new Eye(), cast = new Cast('studio', extras as Extra[], eye, undefined, () => 0);
    eye.at.set(0, 1, 0);
    for (const watch of eye.watchers) watch();
    scene.add(cast.group);
    const canvas = document.createElement('canvas');
    canvas.width = w * frames;
    canvas.height = h * views.length;
    const context = canvas.getContext('2d')!;
    const run = (seconds: number): void => { for (let k = 0; k < Math.round(seconds * 60); k++) cast.update(1 / 60); };
    run(start);
    for (let f = 0; f < frames; f++) {
      if (f) run(every);
      views.forEach(({ position, target, fov = 30 }: { position: [number, number, number]; target: [number, number, number]; fov?: number }, row: number) => {
        camera.position.set(...position);
        camera.fov = fov;
        camera.aspect = w / h;
        camera.lookAt(...target);
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        const lighting = computeTimeOfDayLighting(hour);
        rig.update(lighting, new THREE.Vector3(...target), true, 900);
        sky.update(lighting, camera.position);
        renderer.setTimeOfDayLighting(lighting);
        for (let i = 0; i < 3; i++) renderer.render(0.2);
        context.drawImage(renderer.domElement, f * w, row * h, w, h);
      });
    }
    scene.remove(cast.group);
    return { image: canvas.toDataURL('image/jpeg', 0.92) };
  },
  poses({ list, id = 'player', views = ['front', 'side'], w = 230, h = 340, hour = 14.5, looks = {} }) {
    const canvas = document.createElement('canvas');
    canvas.width = w * list.length;
    canvas.height = h * views.length;
    const context = canvas.getContext('2d')!;
    list.forEach((pose: PoseName, column: number) => {
      const person = new Person(id, { template: id, scale: 1, ...looks });
      person.pose = pose;
      scene.add(person.group);
      if (pose === 'sit' || pose === 'sitPhone' || pose === 'laptop') person.sit(0.45);
      for (let i = 0; i < 90; i++) person.update(1 / 60, 0, 0, 0, 0.5, () => 0);
      views.forEach((v: string, row: number) => context.drawImage(shoot(person.body, VIEWS[v], w, h, hour, person.group), column * w, row * h, w, h));
      context.fillStyle = '#fff';
      context.fillText(pose, column * w + 6, 14);
      person.dispose();
    });
    return { image: canvas.toDataURL('image/jpeg', 0.92) };
  },
};
(window as unknown as { ucsdWorld: unknown }).ucsdWorld = async (command: Command) => ops[command.op](command) ?? null;
