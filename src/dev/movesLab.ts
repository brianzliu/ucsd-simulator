/** Dev-only picture strips of the sport movements, on an empty floor. Opened by scripts/moves_lab.mjs. */
import * as THREE from 'three';
import { preloadPeople } from '../game/people/assets';
import { CLIPS, Motion, type MoveName, STANCES, type StanceName } from '../game/people/moves';
import { Person } from '../game/people/person';
import { kit, TEAMS } from '../world/campusLife/kits';

const FRAMES = 8;
await preloadPeople();
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fb2c2);
scene.add(new THREE.HemisphereLight(0xffffff, 0x7a7466, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(3, 6, 4);
scene.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8c9489 }));
scene.add(floor);
const camera = new THREE.OrthographicCamera();
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
document.body.append(renderer.domElement);
const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.8, 8).rotateX(Math.PI / 2).translate(0, 0, 0.36), new THREE.MeshStandardMaterial({ color: 0xb98a4e }));

/** One row per movement: the frames side by side, from the front left and from the side. */
function strip(names: string[]): string {
  const W = 190, H = 200, canvas = document.createElement('canvas'), draw = canvas.getContext('2d')!;
  canvas.width = W * FRAMES * 2; canvas.height = H * names.length;
  renderer.setSize(W, H, false);
  Object.assign(camera, { left: -1.25, right: 1.25, top: 1.32, bottom: -1.32, near: 0.1, far: 40 });
  camera.updateProjectionMatrix();
  names.forEach((name, row) => {
    const person = new Person('lab', { template: undefined, bag: null, wear: ['shorts', 'tee'], cap: null });
    const motion = person.motion = new Motion(person.height / 1.75), ground = () => 0;
    scene.add(person.group);
    const isClip = name in CLIPS, keys = isClip ? CLIPS[name as MoveName].keys : null, length = keys ? keys[keys.length - 1].t : 1;
    const tool = keys ? keys.some((k) => 'tool' in k) : 'tool' in STANCES[name as StanceName];
    if (tool) person.body.mesh.add(stick);
    const step = (dt: number): void => {
      motion.update(dt);
      person.update(dt, 0, 0, 0, 0, ground);
      if (tool) motion.place(stick, person.body.at, 3 * HAND);
    };
    if (isClip && tool) motion.hold(name === 'swing' ? 'bat' : 'racket');
    for (let i = 0; i < 40; i++) step(1 / 30);
    if (isClip) motion.play(name as MoveName); else motion.hold(name as StanceName);
    for (let i = 0; i < FRAMES; i++) {
      const frames = Math.round(length / (FRAMES - 1) * 60);
      if (i) for (let k = 0; k < frames; k++) step(1 / 60);
      for (const [side, angle] of [[0, 0.6], [1, -Math.PI / 2]] as const) {
        camera.position.set(Math.sin(angle) * 10, 1.6, Math.cos(angle) * 10);
        camera.lookAt(0, 1.15, 0);
        renderer.render(scene, camera);
        draw.drawImage(renderer.domElement, (i + side * FRAMES) * W, row * H);
      }
    }
    draw.font = '16px sans-serif';
    draw.fillText(name, 6, row * H + 18);
    stick.removeFromParent();
    person.dispose();
  });
  return canvas.toDataURL('image/jpeg', 0.85);
}
const { boneIndex } = (await import('../game/people/assets')).peopleAssets(), HAND = boneIndex.handR;

/** Everyone in their uniform, front and back. */
function uniforms(): string {
  const teams = Object.entries(TEAMS), W = 230, H = 400, canvas = document.createElement('canvas'), draw = canvas.getContext('2d')!;
  canvas.width = W * teams.length; canvas.height = H * 2;
  renderer.setSize(W, H, false);
  Object.assign(camera, { left: -0.58, right: 0.58, top: 1.0, bottom: -1.0, near: 0.1, far: 40 });
  camera.updateProjectionMatrix();
  teams.forEach(([name, team], i) => {
    const person = new Person(name, kit(team, i % 4));
    scene.add(person.group);
    for (let k = 0; k < 20; k++) person.update(0.1, 0, 0, 0, 0, () => 0);
    for (const back of [0, 1]) {
      camera.position.set(back ? -3 : 3, 1.3, back ? -10 : 10); camera.lookAt(0, 0.95, 0);
      renderer.render(scene, camera);
      draw.drawImage(renderer.domElement, i * W, back * H);
    }
    draw.font = '16px sans-serif'; draw.fillText(name, i * W + 6, 18);
    person.dispose(); person.group.removeFromParent();
  });
  return canvas.toDataURL('image/jpeg', 0.9);
}

/** The Triton hand sign: whole body, palm, back of the hand and both sides. */
function trident(): string {
  const S = 420, bodies = ['white_m1', 'black_f2', 'east_m1'], canvas = document.createElement('canvas'), draw = canvas.getContext('2d')!;
  canvas.width = S * 5; canvas.height = S * bodies.length;
  renderer.setSize(S, S, false);
  bodies.forEach((template, row) => {
    const person = new Person(template, { template, bag: null });
    person.pose = 'trident';
    scene.add(person.group);
    for (let k = 0; k < 40; k++) person.update(0.05, 0, 0, 0, 0, () => 0);
    const at = (name: string): THREE.Vector3 => new THREE.Vector3().fromArray(person.body.at, boneIndex[name] * 3).multiplyScalar(person.body.mesh.scale.x), hand = at('fingersR');
    [0, 0, Math.PI, Math.PI / 2, -Math.PI / 2].forEach((angle, i) => {
      const r = i ? 0.16 : 1.25, aim = i ? hand : new THREE.Vector3(0, 1.15, 0);
      Object.assign(camera, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: 40 }); camera.updateProjectionMatrix();
      camera.position.set(aim.x + Math.sin(angle) * 10, aim.y, aim.z + Math.cos(angle) * 10); camera.lookAt(aim);
      renderer.render(scene, camera);
      draw.drawImage(renderer.domElement, i * S, row * S);
    });
    person.dispose();
  });
  return canvas.toDataURL('image/jpeg', 0.9);
}

declare global { interface Window { movesLab?: { strip: typeof strip; uniforms: typeof uniforms; trident: typeof trident; names: string[] } } }
window.movesLab = { strip, uniforms, trident, names: [...Object.keys(CLIPS), ...Object.keys(STANCES)] };
