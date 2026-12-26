/**
 * Gait measured without a browser. `scripts/gait_bench.mjs` bundles this for Node, so a change to the footwork can be
 * checked in seconds: joint angles against published norms, foot slide, feet against stair edges, and contact sheets.
 */
import { preloadPeople } from '../game/people/assets';
import { bone, SIDES } from '../game/people/body';
import { Person } from '../game/people/person';
import { SHAPES, type Leg, type Shape } from './gaitScenes';

export { preloadPeople };

export interface Scene {
  name: string;
  /** [seconds, speed in m/s, turn rate] one after another. */
  path: Leg[];
  ground?: Shape;
  id?: string;
  /** Seconds left out of the figures while the gait settles. */
  settle?: number;
  /** `physics` snaps the body to each tread as the player does, `walker` eases it as the crowd does. */
  body?: 'physics' | 'walker';
  fps?: number;
  jumps?: number[];
}

export interface Bench { person: Person; ground: (x: number, z: number) => number; frames: Pose[] }

interface Point { x: number; y: number; z: number }
interface Pose {
  t: number; x: number; y: number; z: number; yaw: number; phase: number; moving: boolean;
  hips: Point; head: Point;
  /** Heel, ball and toe tip of the left foot, then the right. */
  sole: Point[];
  /** Degrees for left and right: hip flexion from vertical, knee bend, ankle bend with the toes up positive, foot pitch. */
  hip: number[]; knee: number[]; ankle: number[]; foot: number[];
  trunk: number; planted: boolean[];
}

const DEG = 180 / Math.PI;

/** Walks one person through a scene. `see` is called with every solved frame. */
export function simulate(scene: Scene, see?: (person: Person, pose: Pose) => void): Bench {
  const person = new Person(scene.id ?? 'player', { template: scene.id ?? 'player', scale: 1 });
  const ground = SHAPES[scene.ground ?? 'flat'];
  const at = (x: number, z: number): number => ground(x, z);
  const dt = 1 / (scene.fps ?? 60);
  let x = 0, z = 0, yaw = 0, t = 0, y = at(0, 0), vy = 0, air = false;
  person.update(0, x, y, z, yaw, at);
  person.reset();
  const frames: Pose[] = [];
  const jumps = [...(scene.jumps ?? [])];
  let speed = 0;
  for (const [seconds, wanted, rate] of scene.path) {
    for (let k = 0; k < Math.round(seconds / dt); k++) {
      yaw += rate * dt;
      speed += (wanted - speed) * (1 - Math.exp(-11 * dt));
      x += Math.sin(yaw) * speed * dt;
      z += Math.cos(yaw) * speed * dt;
      t += dt;
      const under = scene.body === 'walker' ? at(x, z) : Math.max(at(x, z), at(x + Math.sin(yaw) * 0.18, z + Math.cos(yaw) * 0.18), at(x - Math.sin(yaw) * 0.18, z - Math.cos(yaw) * 0.18));
      if (jumps.length && t >= jumps[0]) { jumps.shift(); vy = 7.4; air = true; }
      if (air) {
        vy -= 22 * dt;
        y += vy * dt;
        if (vy < 0 && y <= under) { y = under; air = false; vy = 0; }
      } else y = scene.body === 'walker' ? under + (y - under) * Math.exp(-16 * dt) : under;
      person.update(dt, x, y, z, yaw, at, air);
      const pose = read(person, t, x, y, z, yaw);
      frames.push(pose);
      see?.(person, pose);
    }
  }
  return { person, ground: at, frames };
}

function read(person: Person, t: number, x: number, y: number, z: number, yaw: number): Pose {
  const { body, gait } = person, { at, world, frame } = body, k = body.mesh.scale.x;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const out = (px: number, py: number, pz: number): Point => ({ x: x + (px * c + pz * s) * k, y: y + py * k, z: z + (pz * c - px * s) * k });
  const turned = (i: number, vx: number, vy: number, vz: number): Point => {
    const [qx, qy, qz, qw] = world.subarray(i * 4, i * 4 + 4);
    const tx = 2 * (qy * vz - qz * vy), ty = 2 * (qz * vx - qx * vz), tz = 2 * (qx * vy - qy * vx);
    return out(at[i * 3] + vx + qw * tx + qy * tz - qz * ty, at[i * 3 + 1] + vy + qw * ty + qz * tx - qx * tz, at[i * 3 + 2] + vz + qw * tz + qx * ty - qy * tx);
  };
  const pose: Pose = {
    t, x, y, z, yaw, phase: gait.phase, moving: gait.moving, hips: out(at[0], at[1], at[2]), head: out(at[bone('head') * 3], at[bone('head') * 3 + 1], at[bone('head') * 3 + 2]),
    sole: [], hip: [], knee: [], ankle: [], foot: [], trunk: 0, planted: SIDES.map((side) => gait.feet[side].planted),
  };
  const chest = bone('neck') * 3;
  pose.trunk = Math.atan2(at[chest + 2] - at[2], at[chest + 1] - at[1]) * DEG;
  for (const side of SIDES) {
    const [h, n, a, toes] = ['thigh', 'calf', 'foot', 'toes'].map((name) => bone(name + side));
    const { heel, ball, toe, down, joint, jointUp } = frame.sole;
    // The ball rests on the ground with the toes, so it is measured with them once the heel is up.
    pose.sole.push(turned(a, 0, -down, heel), turned(toes, 0, -jointUp, Math.max(0, ball - joint)), turned(toes, 0, -jointUp, toe - joint));
    const lean = (i: number, j: number): number => Math.atan2(at[j * 3 + 2] - at[i * 3 + 2], at[i * 3 + 1] - at[j * 3 + 1]);
    const thigh = lean(h, n), shin = lean(n, a);
    const q = world.subarray(a * 4, a * 4 + 4);
    const pitch = Math.asin(Math.max(-1, Math.min(1, -2 * (q[1] * q[2] - q[3] * q[0]))));
    pose.hip.push(thigh * DEG);
    pose.knee.push((thigh - shin) * DEG);
    pose.foot.push(-pitch * DEG);
    pose.ankle.push((-pitch - shin) * DEG);
  }
  return pose;
}

export interface Report {
  steps: number; stepsPerMinute: number; stepLength: number;
  /** Drift of the bearing sole point while a foot is down, in centimetres. */
  slideMean: number; slideMax: number;
  /** Deepest a sole point goes into the ground or a riser, in centimetres, on the ground and in the swing. */
  sinkStance: number; sinkSwing: number;
  /** How far the lowest sole point hangs above the ground in stance. */
  floatMax: number;
  /** Lowest clearance of the toe in mid swing. */
  clearance: number;
  /** Share of stances whose ball is over the edge of a tread. */
  overEdge: number;
  kneeMin: number; kneeMax: number; kneeSpeed: number; kneeAccel: number; ankleMax: number;
  /** Vertical speed and acceleration of the pelvis and head: the range tells smooth from jolting. */
  hipsRise: number[]; headAccel: number; hipsTravel: number;
}

export function measure({ frames, ground }: Bench, settle = 1.2, fps = 60): Report {
  const used = frames.filter((f) => f.t > settle);
  const slides: number[] = [];
  let steps = 0, sinkStance = 0, sinkSwing = 0, floatMax = 0, clearance = 1, over = 0, kneeMin = 99, kneeMax = 0, kneeSpeed = 0, kneeAccel = 0, ankleMax = -99;
  for (const s of [0, 1]) {
    let drift = 0, held = 0, was = -1;
    used.forEach((f, i) => {
      const points = f.sole.slice(s * 3, s * 3 + 3);
      const heights = points.map((p) => p.y - ground(p.x, p.z));
      const planted = f.planted[s];
      const low = heights.indexOf(Math.min(...heights));
      const depth = -heights[low] * 100;
      if (planted) sinkStance = Math.max(sinkStance, depth); else sinkSwing = Math.max(sinkSwing, depth);
      if (planted) floatMax = Math.max(floatMax, heights[low] * 100);
      else if (i > 0 && i + 1 < used.length && !used[i - 1].planted[s] && f.moving) {
        const before = used[i - 1].sole[s * 3 + 1];
        if (Math.hypot(points[1].x - before.x, points[1].z - before.z) * fps > 1) clearance = Math.min(clearance, Math.min(...heights));
      }
      if (planted && i > 0 && used[i - 1].planted[s]) {
        const b = used[i - 1].sole[s * 3 + low], p = points[low];
        if (low === was) drift += Math.hypot(p.x - b.x, p.z - b.z);
        was = low;
        held++;
      }
      if (i > 0 && planted !== used[i - 1].planted[s]) {
        if (planted) { steps++; const later = used[Math.min(used.length - 1, i + 8)].sole[s * 3 + 1]; if (ground(later.x, later.z) < later.y - 0.04) over++; }
        else if (held > 3) slides.push(drift * 100);
        drift = held = 0;
      }
      kneeMin = Math.min(kneeMin, f.knee[s]);
      kneeMax = Math.max(kneeMax, f.knee[s]);
      if (planted) ankleMax = Math.max(ankleMax, f.ankle[s]);
      if (i > 0) kneeSpeed = Math.max(kneeSpeed, Math.abs(f.knee[s] - used[i - 1].knee[s]) * fps);
      if (i > 1) kneeAccel = Math.max(kneeAccel, Math.abs(f.knee[s] - 2 * used[i - 1].knee[s] + used[i - 2].knee[s]) * fps * fps);
    });
  }
  const rise = used.slice(1).map((f, i) => (f.hips.y - used[i].hips.y) * fps);
  const head = used.slice(2).map((f, i) => (f.head.y - 2 * used[i + 1].head.y + used[i].head.y) * fps * fps);
  const time = used[used.length - 1].t - used[0].t;
  const travel = Math.hypot(used[used.length - 1].x - used[0].x, used[used.length - 1].z - used[0].z);
  const round = (v: number, d = 1): number => +v.toFixed(d);
  return {
    steps, stepsPerMinute: round((steps / time) * 60, 0), stepLength: round(travel / Math.max(1, steps), 2),
    slideMean: round(slides.reduce((a, b) => a + b, 0) / Math.max(1, slides.length)), slideMax: round(Math.max(0, ...slides)),
    sinkStance: round(sinkStance), sinkSwing: round(sinkSwing), floatMax: round(floatMax), clearance: round(clearance * 100),
    overEdge: round(over / Math.max(1, steps), 2), kneeMin: round(kneeMin), kneeMax: round(kneeMax, 0), kneeSpeed: round(kneeSpeed, 0), kneeAccel: round(kneeAccel, 0), ankleMax: round(ankleMax),
    hipsRise: [round(Math.min(...rise), 2), round(Math.max(...rise), 2)], headAccel: round(Math.sqrt(head.reduce((a, b) => a + b * b, 0) / head.length)),
    hipsTravel: round((Math.max(...used.map((f) => f.hips.y - f.y)) - Math.min(...used.map((f) => f.hips.y - f.y))) * 100),
  };
}

/** Joint angles of the left leg averaged into `bins` parts of the cycle from heel strike. */
export function cycle({ frames }: Bench, settle = 1.2, bins = 20): Record<'hip' | 'knee' | 'ankle' | 'foot' | 'hipsUp', number[]> {
  const sums = { hip: new Array(bins).fill(0), knee: new Array(bins).fill(0), ankle: new Array(bins).fill(0), foot: new Array(bins).fill(0), hipsUp: new Array(bins).fill(0) };
  const n = new Array(bins).fill(0);
  for (const f of frames) {
    if (f.t < settle || !f.moving) continue;
    const b = Math.floor(f.phase * bins) % bins;
    n[b]++;
    sums.hip[b] += f.hip[0]; sums.knee[b] += f.knee[0]; sums.ankle[b] += f.ankle[0]; sums.foot[b] += f.foot[0]; sums.hipsUp[b] += (f.hips.y - f.y) * 100;
  }
  for (const list of Object.values(sums)) list.forEach((v, i) => { list[i] = n[i] ? +(v / n[i]).toFixed(1) : NaN; });
  return sums;
}

/** Skinned triangles of the current pose in world space, coarse enough to draw quickly. */
export function skin(person: Person, level = 1): { position: Float32Array; index: Uint16Array; part: Uint8Array } {
  const { mesh, template } = person.body;
  const geometry = template.geometries[level];
  const bones = (mesh.skeleton.boneTexture!.image as unknown as { data: Float32Array }).data;
  const { position, skinIndex, skinWeight, aPart } = geometry.attributes;
  const { start, count } = geometry.drawRange;
  const index = (geometry.index!.array as Uint16Array).slice(start, start + count);
  const out = new Float32Array(position.count * 3), part = new Uint8Array(position.count), done = new Uint8Array(position.count);
  const { x: gx, y: gy, z: gz } = person.group.position, c = Math.cos(person.group.rotation.y), s = Math.sin(person.group.rotation.y), k = mesh.scale.x;
  for (const i of index) {
    if (done[i]) continue;
    done[i] = 1;
    const px = position.getX(i), py = position.getY(i), pz = position.getZ(i);
    let x = 0, y = 0, z = 0;
    for (let j = 0; j < 4; j++) {
      const w = skinWeight.getComponent(i, j);
      if (!w) continue;
      const m = skinIndex.getComponent(i, j) * 16;
      x += w * (bones[m] * px + bones[m + 4] * py + bones[m + 8] * pz + bones[m + 12]);
      y += w * (bones[m + 1] * px + bones[m + 5] * py + bones[m + 9] * pz + bones[m + 13]);
      z += w * (bones[m + 2] * px + bones[m + 6] * py + bones[m + 10] * pz + bones[m + 14]);
    }
    out[i * 3] = gx + (x * c + z * s) * k;
    out[i * 3 + 1] = gy + y * k;
    out[i * 3 + 2] = gz + (z * c - x * s) * k;
    const p = aPart.getX(i);
    part[i] = person.body.shows(PARTS[p]) ? p : 255;
  }
  return { position: out, index, part };
}

const PARTS = ['skin', 'eyes', 'lashes', 'teeth', 'hair', 'top', 'inner', 'bottom', 'shoes', 'pack', 'straps', 'headphones', 'glasses', 'cap', 'helmet', 'phone'] as const;

export const groundOf = (scene: Scene): ((x: number, z: number) => number) => SHAPES[scene.ground ?? 'flat'];

/** Every frame between two moments, for tracing a kink. */
export const trace = ({ frames, ground }: Bench, from: number, to: number): string => frames.filter((f) => f.t >= from && f.t < to).map((f) =>
  [f.t.toFixed(3), f.phase.toFixed(3), f.planted.map(Number).join(''), ...[f.knee, f.ankle, f.foot].map((v) => v.map((a) => a.toFixed(1).padStart(6)).join('')), ' ' + f.sole.map((p) => ((p.y - ground(p.x, p.z)) * 100).toFixed(0).padStart(4)).join(''), (f.hips.y * 100).toFixed(1).padStart(7), f.y.toFixed(2), [1, 4].map((k) => `${f.sole[k].z.toFixed(2)},${f.sole[k].y.toFixed(2)}`).join(' ')].join('  ')).join('\n');
