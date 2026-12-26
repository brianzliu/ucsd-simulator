/**
 * Dev-only bench for people: poses, close-ups, gait measurements and frame time.
 * Opened by scripts/people_lab.mjs, never by the game.
 */
import * as THREE from 'three';
import { LightingRig, computeTimeOfDayLighting } from '../engine/lighting';
import { CampusRenderer } from '../engine/renderer';
import { createSkyDome } from '../engine/skyShader';
import { createTextureSet } from '../engine/textures';
import { FollowCameraController } from '../game/camera';
import { ColliderSpatialHash, sampleWalkableElevation } from '../game/physics';
import { preloadPeople } from '../game/people/assets';
import { createStoryActor, type StoryActorPose } from '../game/storyActor';
import { StudentController } from '../game/player';
import { CampusTrafficManager } from '../game/traffic';
import type { ColliderBox } from '../types/world';
import { BUILDINGS } from '../world/campusData';
import { loadSurveyMeshes } from '../world/buildingMeshes/runtime';
import { preloadCampusSurveyData } from '../world/surveyDataLoader';
import { buildUcsdWorld } from '../world/worldBuilder';
import { alone, campusFlights, climber, trip } from './climb';
import { DrawnSurface } from './drawnSurface';
import { activityOf, crowdTracks, playerTrack, seated, type SoleTrack, track } from './soleTracks';

type Vec3 = [number, number, number];
interface Shot { eye: Vec3; target: Vec3; fov?: number }

const app = document.getElementById('app')!;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.05, 3600);
const renderer = new CampusRenderer(app, scene, camera);
const rig = new LightingRig(scene);
const sky = createSkyDome();
scene.add(sky.mesh);

const [textures, , surveyMeshes] = await Promise.all([
  createTextureSet(), preloadCampusSurveyData(), loadSurveyMeshes(BUILDINGS), preloadPeople(),
]);
const world = await buildUcsdWorld(textures, undefined, surveyMeshes);
scene.add(world.group);
const grid = new ColliderSpatialHash(world.colliders);

const START = { x: 6.5, y: 0, z: 75 };
let player: StudentController;
let follow: FollowCameraController;
let traffic: CampusTrafficManager;
const held = new Set<string>();
function restart(): void {
  held.clear();
  if (player) { scene.remove(player.getMesh()); player.dispose(); follow.dispose(); }
  if (traffic) { scene.remove(traffic.getGroup()); traffic.dispose(); }
  player = new StudentController(START);
  player.teleportTo(START, true, world.colliders);
  follow = new FollowCameraController(camera, document.createElement('canvas'), 0);
  follow.snapToTarget(player.getState().position);
  traffic = new CampusTrafficManager(world.colliders);
  scene.add(player.getMesh(), traffic.getGroup());
}
restart();

function hold(keys: string[]): void {
  for (const code of held) if (!keys.includes(code)) { held.delete(code); dispatchEvent(new KeyboardEvent('keyup', { code })); }
  for (const code of keys) if (!held.has(code)) { held.add(code); dispatchEvent(new KeyboardEvent('keydown', { code })); }
}

let clock = 0;
function step(dt: number, cameraYaw = 0): void {
  clock += dt;
  player.update(dt, cameraYaw, world.colliders, []);
  traffic.update(dt, player.getState().position);
}

function light(center: THREE.Vector3, hour: number): void {
  const lighting = computeTimeOfDayLighting(hour);
  rig.update(lighting, center, true, 900);
  sky.update(lighting, camera.position);
  renderer.setTimeOfDayLighting(lighting);
}

/** Renders through the game's own post-processing, so stills look like play. */
function draw(shot: Shot, width: number, height: number, hour = 14.5): HTMLCanvasElement {
  camera.position.fromArray(shot.eye);
  camera.fov = shot.fov ?? 40;
  camera.aspect = width / height;
  camera.lookAt(new THREE.Vector3().fromArray(shot.target));
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  light(new THREE.Vector3().fromArray(shot.target), hour);
  renderer.render(1 / 60);
  return renderer.domElement;
}

class Sheet {
  readonly canvas = document.createElement('canvas');
  private readonly ctx = this.canvas.getContext('2d')!;
  private n = 0;
  constructor(private readonly cols: number, rows: number, private readonly w: number, private readonly h: number) {
    this.canvas.width = cols * w;
    this.canvas.height = rows * h;
  }
  add(shot: Shot, label = '', hour?: number): void {
    const x = (this.n % this.cols) * this.w;
    const y = Math.floor(this.n / this.cols) * this.h;
    this.n++;
    this.ctx.drawImage(draw(shot, this.w, this.h, hour), x, y, this.w, this.h);
    this.ctx.fillStyle = '#fff';
    this.ctx.strokeStyle = '#000';
    this.ctx.lineWidth = 3;
    this.ctx.font = '13px sans-serif';
    this.ctx.strokeText(label, x + 6, y + 16);
    this.ctx.fillText(label, x + 6, y + 16);
  }
  url(): string { return this.canvas.toDataURL('image/jpeg', 0.9); }
}

interface PersonView { x: number; y: number; z: number; yaw: number }

/** Camera around a person: `bearing` 0 is in front of the face, 90 on their left. */
function around(p: PersonView, bearing: number, distance: number, height: number, look: number, fov = 30): Shot {
  const a = p.yaw + (bearing * Math.PI) / 180;
  return {
    eye: [p.x + Math.sin(a) * distance, p.y + height, p.z + Math.cos(a) * distance],
    target: [p.x, p.y + look, p.z],
    fov,
  };
}

const person = (id: string): PersonView => {
  if (id === 'player') {
    const s = player.getState();
    return { ...s.position, yaw: s.yaw };
  }
  const s = traffic.getPedestrianById(id)!;
  return { ...s.position, yaw: s.yaw };
};

interface GaitReport {
  steps: number;
  slideMeanCm: number;
  slideP95Cm: number;
  slideMaxCm: number;
  gapMeanCm: number;
  gapP95Cm: number;
  gapMaxCm: number;
  worst: { id: string; x: number; z: number; gapCm: number }[];
  slid: { id: string; x: number; z: number; cm: number }[];
}

/** Follows the sole points of every foot and accumulates drift while a foot bears weight. */
class GaitMeter {
  private readonly slides: number[] = [];
  private readonly gaps: number[] = [];
  private readonly worst: GaitReport['worst'] = [];
  private readonly slid: GaitReport['slid'] = [];
  constructor(private readonly surface: DrawnSurface | null) {}

  sample(track: SoleTrack): void {
    track.read();
    let low = Infinity;
    let lowFoot = 0;
    let lowPoint = 0;
    const n = track.points.length / 2;
    for (let i = 0; i < track.points.length; i++) {
      const p = track.points[i];
      const h = p.y - track.groundAt(p.x, p.z);
      if (h < low) { low = h; lowFoot = i < n ? 0 : 1; lowPoint = i; }
    }
    const now = track.points[lowPoint];
    // A foot bears weight while it holds the lowest sole point on the ground. A running foot skims a little above it.
    const planted = low < 0.02;
    if (track.foot !== (planted ? lowFoot : -1)) {
      if (track.foot >= 0 && track.held > 0.12) {
        this.slides.push(track.drift * 100);
        const now = track.previous[track.foot * n];
        this.slid.push({ id: track.id, x: +now.x.toFixed(1), z: +now.z.toFixed(1), cm: +(track.drift * 100).toFixed(1) });
      }
      track.foot = planted ? lowFoot : -1;
      track.drift = 0;
      track.held = 0;
    } else if (planted) {
      const before = track.previous[lowPoint];
      track.drift += Math.hypot(now.x - before.x, now.z - before.z);
      track.held += 1 / 60;
    }
    if (planted || !track.moving()) {
      const drawn = this.surface?.heightAt(now.x, now.z, track.baseY() + 0.6);
      if (drawn !== null && drawn !== undefined) {
        const gap = Math.abs(now.y - drawn) * 100;
        this.gaps.push(gap);
        if (gap > 8) this.worst.push({ id: track.id, x: +now.x.toFixed(1), z: +now.z.toFixed(1), gapCm: +(100 * (now.y - drawn)).toFixed(1) });
      }
    }
    for (let i = 0; i < track.points.length; i++) track.previous[i].copy(track.points[i]);
  }

  report(): GaitReport {
    const s = this.slides.sort((a, b) => a - b);
    const g = this.gaps.sort((a, b) => a - b);
    const mean = (v: number[]) => +(v.reduce((a, b) => a + b, 0) / Math.max(1, v.length)).toFixed(2);
    const at = (v: number[], q: number) => +(v[Math.min(v.length - 1, Math.floor(v.length * q))] ?? 0).toFixed(2);
    const seen = new Set<string>();
    return {
      steps: s.length, slideMeanCm: mean(s), slideP95Cm: at(s, 0.95), slideMaxCm: at(s, 1),
      gapMeanCm: mean(g), gapP95Cm: at(g, 0.95), gapMaxCm: at(g, 1),
      worst: this.worst.sort((a, b) => Math.abs(b.gapCm) - Math.abs(a.gapCm)).filter((w) => !seen.has(w.id) && seen.add(w.id)).slice(0, 12),
      slid: this.slid.sort((a, b) => b.cm - a.cm).filter((w) => w.cm > 3).slice(0, 8),
    };
  }
}

/** Someone filmed while time passes, bearings down and frames across. */
function filmStrip({ seconds = 1.1, frames = 8, bearings = [90, 0], w = 240, h = 400, distance = 5, height = 1.1, look = 0.92, fov = 26, hour }: Record<string, any>,
  view: () => PersonView, advance: () => void): HTMLCanvasElement {
  const strip = document.createElement('canvas');
  strip.width = frames * w;
  strip.height = bearings.length * h;
  for (let f = 0; f < frames; f++) {
    // Drawing a frame resizes nothing else, so each goes straight onto the strip.
    bearings.forEach((bearing: number, row: number) =>
      strip.getContext('2d')!.drawImage(draw(around(view(), bearing, distance, height, look, fov), w, h, hour), f * w, row * h, w, h));
    for (let i = 0; i < Math.max(1, Math.round((seconds / frames) * 60)); i++) advance();
  }
  return strip;
}

let surface: DrawnSurface | null = null;
function drawnSurface(): DrawnSurface {
  if (surface) return surface;
  // Prepare the ground around everything a walker reaches in three minutes.
  const spots: { x: number; z: number }[] = [];
  const probe = new CampusTrafficManager(world.colliders);
  for (let t = 0; t < 180; t += 0.5) {
    for (let i = 0; i < 10; i++) probe.update(0.05);
    for (const p of probe.getPedestrians()) spots.push({ x: p.position.x, z: p.position.z });
  }
  probe.dispose();
  for (let x = -30; x <= 40; x += 3) for (let z = -20; z <= 160; z += 3) spots.push({ x, z });
  return (surface = new DrawnSurface(world.group, spots));
}

function crowdContacts(boxes: ColliderBox[], seen: Set<ColliderBox>) {
  let overlaps = 0;
  let walls = 0;
  const wallSpots: string[] = [];
  const peds = traffic.getPedestrians();
  for (let i = 0; i < peds.length; i++) {
    const a = peds[i].position;
    for (let j = i + 1; j < peds.length; j++) {
      const b = peds[j].position;
      if (Math.abs(a.x - b.x) < 0.45 && Math.abs(a.z - b.z) < 0.45 && Math.hypot(a.x - b.x, a.z - b.z) < 0.45 && Math.abs(a.y - b.y) < 1.5) overlaps++;
    }
    grid.queryRadius(a.x, a.z, 1, boxes, seen);
    for (const box of boxes) {
      const dx = a.x - box.cx;
      const dz = a.z - box.cz;
      const c = Math.cos(box.rotY);
      const s = Math.sin(box.rotY);
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      const top = box.cy + box.halfH + Math.max(-box.halfD, Math.min(box.halfD, lz)) * (box.rampSlopeZ ?? 0);
      if (top < a.y + 0.5 || box.cy - box.halfH > a.y + 1.6) continue;
      const ox = Math.max(0, Math.abs(lx) - box.halfW);
      const oz = Math.max(0, Math.abs(lz) - box.halfD);
      if (Math.hypot(ox, oz) < 0.15) {
        walls++;
        wallSpots.push(`${peds[i].id}@${a.x.toFixed(0)},${a.z.toFixed(0)}:${box.id}`);
        break;
      }
    }
  }
  return { overlaps, walls, wallSpots };
}

type Command = Record<string, any> & { op: string };

const ops: Record<string, (c: Command) => unknown> = {
  restart() { restart(); },
  /** Steps the game with keys held. */
  run({ seconds = 1, keys = [], yaw = 0, dt = 1 / 60 }) {
    hold(keys);
    for (let t = 0; t < seconds - 1e-6; t += dt) step(dt, yaw);
    return { player: person('player'), speed: Math.hypot(player.getState().velocity.x, player.getState().velocity.z) };
  },
  place({ x, z, y, yaw }) {
    player.teleportTo({ x, y: y ?? 0, z }, y === undefined, world.colliders);
    if (yaw !== undefined) player.setYaw(yaw);
  },
  mode({ mode }) { player.setLocomotionMode(mode); },
  people({ near = 60 }) {
    const p = player.getState().position;
    return traffic.getPedestrians().filter((s) => Math.hypot(s.position.x - p.x, s.position.z - p.z) < near)
      .map((s) => ({ id: s.id, role: s.role, x: +s.position.x.toFixed(1), z: +s.position.z.toFixed(1), speed: +s.speedMps.toFixed(2), does: activityOf(traffic, s.id) }));
  },
  /** One row per person: face, three-quarter, front, side and back. */
  portraits({ ids, w = 300, h = 420, hour }) {
    const sheet = new Sheet(5, ids.length, w, h);
    for (const id of ids) {
      const p = person(id);
      sheet.add(around(p, 0, 1.5, 1.62, 1.58, 18), id, hour);
      sheet.add(around(p, 42, 1.5, 1.66, 1.55, 18), 'three-quarter', hour);
      sheet.add(around(p, 0, 5, 1.2, 0.92, 26), 'front', hour);
      sheet.add(around(p, 90, 5, 1.2, 0.92, 26), 'side', hour);
      sheet.add(around(p, 160, 5, 1.4, 0.92, 26), 'back', hour);
    }
    return { image: sheet.url() };
  },
  /** Steps through `seconds` and films one person from given bearings. */
  film({ id = 'player', keys = [], yaw = 0, ...strip }) {
    hold(keys);
    return { image: filmStrip(strip, () => person(id), () => step(1 / 60, yaw)).toDataURL('image/jpeg', 0.9) };
  },
  /**
   * Sends the player or a passer-by up or down a real flight. Reports the pace, foot slide and height, how far any
   * sole goes into the drawn steps, and how unevenly the view rises. `film` starts a strip that many metres along.
   */
  climb({ flight, down = false, who = 'player', keys = ['KeyW'], pace = 1.35, film = null, ...strip }) {
    const { from, to, yaw, length } = trip(campusFlights()[flight], down);
    const spots = Array.from({ length: Math.ceil(length) + 2 }, (_, i) => ({ x: from[0] + Math.sin(yaw) * i, z: from[1] + Math.cos(yaw) * i }));
    const drawn = new DrawnSurface(world.group, spots, 1.5);
    const y = sampleWalkableElevation(from[0], from[1], grid, 1e4);
    const walker = who === 'player' ? null : climber(from, to, y, grid, who, pace);
    if (walker) scene.add(walker.person.group);
    else {
      player.teleportTo({ x: from[0], y, z: from[1] }, true, world.colliders);
      player.setYaw(yaw);
      follow.snapToTarget(player.getState().position);
    }
    const spot = (): PersonView => walker ? { ...walker.body, yaw: walker.yaw } : person('player');
    const soles = walker ? track(who, walker.person, () => walker.speed > 0.3, grid) : playerTrack(player, grid);
    const around2D = alone(grid);
    const meter = new GaitMeter(drawn);
    const into: number[] = [], views: number[] = [];
    let time = 0;
    hold(walker ? [] : keys);
    const advance = (): void => {
      time += 1 / 60;
      if (walker) walker.update(1 / 60, around2D, null);
      else {
        player.update(1 / 60, yaw + Math.PI, world.colliders, []);
        follow.update(1 / 60, player.getState().position, world.colliders);
        views.push(camera.position.y);
      }
      meter.sample(soles);
      for (const p of soles.points) into.push(Math.max(0, (drawn.heightAt(p.x, p.z, p.y + 0.25) ?? p.y) - p.y) * 100);
    };
    const along = (): number => { const p = spot(); return (p.x - from[0]) * Math.sin(yaw) + (p.z - from[1]) * Math.cos(yaw); };
    let image: string | undefined;
    while (along() < length - 0.9 && time < 60) {
      if (film !== null && !image && along() >= film) image = filmStrip(strip, spot, advance).toDataURL('image/jpeg', 0.9);
      advance();
    }
    hold([]);
    const end = spot();
    if (walker) { scene.remove(walker.person.group); walker.person.dispose(); }
    into.sort((a, b) => a - b);
    const jolts = views.slice(20).map((v, i) => Math.abs(v - 2 * views[i + 19] + views[i + 18]) * 3600).sort((a, b) => a - b);
    // Leave out the few frames where a wall behind the player moves the camera in.
    jolts.length = Math.floor(jolts.length * 0.97);
    const { steps, slideMeanCm, slideMaxCm, gapMeanCm, gapP95Cm } = meter.report();
    return {
      reached: along() >= length - 1, rise: +(end.y - y).toFixed(2), speed: +(along() / time).toFixed(2), steps, slideMeanCm, slideMaxCm, gapMeanCm, gapP95Cm,
      intoStepsP99Cm: +into[Math.floor(into.length * 0.99)].toFixed(1), intoStepsMaxCm: +into[into.length - 1].toFixed(1),
      ...(views.length ? { viewJolt: +Math.sqrt(jolts.reduce((a, b) => a + b * b, 0) / jolts.length).toFixed(2) } : {}), image,
    };
  },
  /** Camera heights are above the ground under the target. */
  still({ eye, target, fov, w = 1280, h = 720, hour }) {
    const base = sampleWalkableElevation(target[0], target[2], grid);
    eye = [eye[0], eye[1] + base, eye[2]];
    target = [target[0], target[1] + base, target[2]];
    const sheet = new Sheet(1, 1, w, h);
    sheet.add({ eye, target, fov }, '', hour);
    return { image: sheet.url() };
  },
  /** View through the follow camera. */
  play({ seconds = 1, keys = [], w = 1280, h = 720 }) {
    hold(keys);
    camera.aspect = w / h;
    for (let t = 0; t < seconds; t += 1 / 60) {
      step(1 / 60, follow.getYaw());
      follow.update(1 / 60, player.getState().position, world.colliders);
    }
    camera.fov = 60;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    const p = player.getState().position;
    light(new THREE.Vector3(p.x, p.y, p.z), 14.5);
    renderer.render(1 / 60);
    const copy = document.createElement('canvas');
    copy.width = w;
    copy.height = h;
    copy.getContext('2d')!.drawImage(renderer.domElement, 0, 0, w, h);
    return { image: copy.toDataURL('image/jpeg', 0.9) };
  },
  /** Foot slide, foot height and body contacts for the crowd around a point. */
  crowd({ x, z, seconds = 60, near = 60 }) {
    const ground = drawnSurface();
    restart();
    player.teleportTo({ x, y: 0, z }, true, world.colliders);
    const meter = new GaitMeter(ground);
    const tracks = crowdTracks(traffic, grid);
    const boxes: ColliderBox[] = [];
    const seen = new Set<ColliderBox>();
    let overlaps = 0;
    let walls = 0;
    let samples = 0;
    const spots = new Map<string, number>();
    for (let f = 0; f < seconds * 60; f++) {
      traffic.update(1 / 60, player.getState().position);
      for (const t of tracks) if (t.moving() && t.distanceTo(x, z) < near) meter.sample(t);
      if (f % 12 === 0) {
        const c = crowdContacts(boxes, seen);
        overlaps += c.overlaps;
        walls += c.walls;
        samples++;
        for (const s of c.wallSpots) { const k = s.replace(/@.*:/, ' '); spots.set(k, (spots.get(k) ?? 0) + 1); }
      }
    }
    return {
      seconds, walkersWithin: near, ...meter.report(),
      overlapsPerSample: +(overlaps / samples).toFixed(2), wallsPerSample: +(walls / samples).toFixed(2),
      wallSpots: [...spots].sort((a, b) => b[1] - a[1]).slice(0, 12),
    };
  },
  /** Height of every walker against the drawn ground, over the whole campus. */
  heights({ seconds = 60 }) {
    const ground = drawnSurface();
    restart();
    const sitting = seated(traffic);
    const off: number[] = [];
    const worst: Record<string, unknown>[] = [];
    for (let t = 0; t < seconds; t += 0.5) {
      for (let i = 0; i < 10; i++) traffic.update(0.05);
      for (const p of traffic.getPedestrians()) {
        if (sitting.has(p.id)) continue;
        const y = ground.heightAt(p.position.x, p.position.z, p.position.y + 1.9);
        if (y === null) continue;
        const d = p.position.y - y;
        off.push(Math.abs(d));
        if (Math.abs(d) > 0.12) worst.push({ id: p.id, x: +p.position.x.toFixed(1), z: +p.position.z.toFixed(1), off: +d.toFixed(2) });
      }
    }
    off.sort((a, b) => a - b);
    const seen = new Set<unknown>();
    return {
      samples: off.length, meanCm: +(100 * off.reduce((a, b) => a + b, 0) / off.length).toFixed(1),
      p95Cm: +(100 * off[Math.floor(off.length * 0.95)]).toFixed(1), maxCm: +(100 * off[off.length - 1]).toFixed(1),
      over12cm: worst.length,
      worst: worst.sort((a, b) => Math.abs(b.off as number) - Math.abs(a.off as number)).filter((w) => !seen.has(w.id) && seen.add(w.id)).slice(0, 15),
    };
  },
  /** The same measurements for the player under scripted input. */
  playerGait({ script, x, z, y }) {
    const ground = drawnSurface();
    player.teleportTo({ x, y: y ?? 0, z }, y === undefined, world.colliders);
    const track = playerTrack(player, grid);
    const out: Record<string, GaitReport> = {};
    for (const { name, keys, seconds, yaw = 0 } of script) {
      const meter = new GaitMeter(ground);
      hold(keys);
      for (let f = 0; f < seconds * 60; f++) { step(1 / 60, yaw); meter.sample(track); }
      out[name] = meter.report();
    }
    return out;
  },
  /** Average frame cost with the game's renderer, waiting for the GPU. Camera heights are above the ground at x, z. */
  perf({ eye, target, x, z, frames = 120, w = 1280, h = 720 }) {
    player.teleportTo({ x, y: 0, z }, true, world.colliders);
    const base = player.getState().position.y;
    eye = [eye[0], eye[1] + base, eye[2]];
    target = [target[0], target[1] + base, target[2]];
    hold([]);
    for (let i = 0; i < 60; i++) step(1 / 60);
    const gl = renderer.webglRenderer.getContext();
    const pixel = new Uint8Array(4);
    draw({ eye, target, fov: 60 }, w, h);
    let update = 0;
    const times: number[] = [];
    const updates: number[] = [];
    const info = renderer.webglRenderer.info;
    info.autoReset = false;
    for (let i = 0; i < frames + 20; i++) {
      const a = performance.now();
      step(1 / 60);
      const b = performance.now();
      info.reset();
      renderer.render(1 / 60);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      if (i >= 20) { times.push(performance.now() - a); update += b - a; updates.push(b - a); }
    }
    info.autoReset = true;
    times.sort((a, b) => a - b);
    updates.sort((a, b) => a - b);
    return {
      medianFrameMs: +times[times.length >> 1].toFixed(2), p95FrameMs: +times[Math.floor(times.length * 0.95)].toFixed(2),
      medianUpdateMs: +updates[updates.length >> 1].toFixed(2), meanUpdateMs: +(update / frames).toFixed(2),
      calls: info.render.calls, triangles: info.render.triangles,
    };
  },
  /** Starts or ends a conversation with a passer-by. `dap` greets them instead. */
  talk({ id = null, open = 0.6, dap = false }) {
    if (dap) { player.triggerDap(); return traffic.triggerDap(id, player.getState().position); }
    traffic.setConversingNpc(id);
    traffic.setNpcSpeechOpen(id, open);
    if (id) player.faceToward(traffic.getPedestrianById(id)!.position);
  },
  /** Story characters in a row, one per pose. The last one walks in from the left. */
  story({ x, z, poses = ['idle', 'lean', 'phone', 'wave', 'cheer', 'sit'], w = 1280, h = 720 }) {
    const at = (px: number, pz: number): number => sampleWalkableElevation(px, pz, grid);
    const actors = (poses as StoryActorPose[]).map((pose, i) => {
      const actor = createStoryActor({ id: `lab_${i}`, role: i === 3 ? 'professor' : 'student', top: [0xd94f3d, 0x2f6f73, 0xf4be00][i % 3], backpack: i % 2 ? null : 0x23262c });
      actor.placeAt({ x: x + i * 1.1, y: at(x + i * 1.1, z), z }, 0);
      actor.setPose(pose);
      scene.add(actor.group);
      return actor;
    });
    const walker = createStoryActor({ id: 'lab_walker', role: 'skater' });
    walker.placeAt({ x: x - 5, y: at(x - 5, z + 1), z: z + 1 }, 0);
    walker.walkTo({ x: x - 1.2, y: 0, z: z + 1 });
    scene.add(walker.group);
    actors[0].lookAt({ x: x + 3, y: at(x, z), z: z + 5 });
    let arrived = 0;
    for (let t = 0; t < 5; t += 1 / 60) {
      actors[0].setSpeech(0.5 + 0.5 * Math.sin(t * 14));
      for (const a of [...actors, walker]) a.update(1 / 60, at);
      if (walker.isWalking()) arrived = t;
    }
    const middle = x + (poses.length - 1) * 0.55 - 0.6;
    const base = at(middle, z);
    const sheet = new Sheet(1, 1, w, h);
    sheet.add({ eye: [middle, base + 1.7, z + 7.5], target: [middle, base + 0.95, z], fov: 34 });
    const stop = walker.group.position.x;
    for (const a of [...actors, walker]) a.dispose();
    return { image: sheet.url(), arrived, stop };
  },
  ground({ x, z, ceiling = 1e9 }) {
    return { walkable: sampleWalkableElevation(x, z, grid, ceiling), drawn: drawnSurface().heightAt(x, z, ceiling) };
  },
};

(window as unknown as { ucsdWorld: unknown }).ucsdWorld = async (command: Command) => ops[command.op](command) ?? null;
