/**
 * One person: a shared skinned mesh plus their own bone and tint texture.
 *
 * Space: the body stands on y = 0 facing +Z with its left side toward +X.
 * Poses use a neutral stance with straight legs and arms hanging down. Limb bones run along local -Y and hinge about X.
 */
import * as THREE from 'three';
import { peopleAssets, type PartName, type PersonTemplate } from './assets';
import { personMaterials, SKULL_ROW, TEXELS, TINT_ROW } from './material';
import { clamp, qBetween, qEuler, qLimb, qMul, qRotate } from './quat';

export type Side = 'L' | 'R';
export const SIDES: readonly Side[] = ['L', 'R'];

/** Rest-pose data shared by everyone on one template. */
export interface Frame {
  /** Turn from the modelled pose to the neutral stance, per bone. */
  align: Float32Array;
  /** Joint offset from its parent in the neutral stance. */
  offset: Float32Array;
  joint: Float32Array;
  thigh: number;
  calf: number;
  upperArm: number;
  forearm: number;
  /** Hip joint height with straight legs and flat feet. */
  stance: number;
  /** Hip joints from the pelvis, and ankle above the sole. */
  hipOffset: Record<Side, [number, number, number]>;
  /** Sole points from the ankle, with the foot flat and pointing ahead. */
  sole: { down: number; heel: number; ball: number; toe: number;
    /** The joint where the toes bend: how far ahead of the ankle and how high above the ground. */
    joint: number; jointUp: number };
}

const frames = new Map<string, Frame>();

export function bone(name: string): number {
  return peopleAssets().boneIndex[name];
}

function buildFrame(template: PersonTemplate): Frame {
  const { parents } = peopleAssets();
  const count = parents.length;
  const joint = new Float32Array(template.joints.flat());
  const align = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) align[i * 4 + 3] = 1;
  const dir = (a: number, b: number): [number, number, number] => {
    const x = joint[b * 3] - joint[a * 3], y = joint[b * 3 + 1] - joint[a * 3 + 1], z = joint[b * 3 + 2] - joint[a * 3 + 2];
    const n = Math.hypot(x, y, z);
    return [x / n, y / n, z / n];
  };
  const length = (a: number, b: number): number => Math.hypot(
    joint[b * 3] - joint[a * 3], joint[b * 3 + 1] - joint[a * 3 + 1], joint[b * 3 + 2] - joint[a * 3 + 2]);
  const turn = [0, 0, 0, 1], first = [0, 0, 0, 1], v = [0, 0, 0];
  for (const s of SIDES) {
    const [upper, fore, hand, fingers, tips, thumb] = ['upperArm', 'forearm', 'hand', 'fingers', 'fingerTips', 'thumb'].map((n) => bone(n + s));
    // Hang each arm bone straight down, then twist it so the elbow folds forward and the palm faces the thigh.
    const hang = (index: number, along: [number, number, number], across: [number, number, number], towards: [number, number]): void => {
      qBetween(first, 0, ...along, 0, -1, 0);
      qRotate(v, 0, first, 0, ...across);
      const angle = Math.atan2(v[0], v[2]);
      qEuler(turn, 0, 0, Math.atan2(towards[0], towards[1]) - angle, 0);
      qMul(align, index * 4, turn, 0, first, 0);
    };
    const u = dir(upper, fore), f = dir(fore, hand), h = dir(hand, fingers);
    // The forearm bends toward the front, so what is left of it after removing the upper arm points to +Z.
    const k = u[0] * f[0] + u[1] * f[1] + u[2] * f[2];
    const bend: [number, number, number] = [f[0] - u[0] * k, f[1] - u[1] * k, f[2] - u[2] * k];
    hang(upper, u, bend, [0, 1]);
    const back: [number, number, number] = [-u[0], -u[1], -u[2]];
    hang(fore, f, back, [0, 1]);
    const a = template.knuckles[`index${s}`], b = template.knuckles[`little${s}`];
    hang(hand, h, [a[0] - b[0], a[1] - b[1], a[2] - b[2]], [s === 'L' ? -0.12 : 0.12, 1]);
    // The wrist shares its twist with the forearm.
    qMul(turn, 0, align, hand * 4, [-align[fore * 4], -align[fore * 4 + 1], -align[fore * 4 + 2], align[fore * 4 + 3]], 0);
    const half = Math.atan2(turn[1], turn[3]);
    qEuler(turn, 0, 0, Math.atan2(Math.sin(half * 2), Math.cos(half * 2)) * 0.5, 0);
    qMul(align, fore * 4, turn, 0, align, fore * 4);
    for (const i of [fingers, tips, thumb]) align.copyWithin(i * 4, hand * 4, hand * 4 + 4);

    const [thigh, calf, foot, toes] = ['thigh', 'calf', 'foot', 'toes'].map((n) => bone(n + s));
    qBetween(align, thigh * 4, ...dir(thigh, calf), 0, -1, 0);
    qBetween(align, calf * 4, ...dir(calf, foot), 0, -1, 0);
    const t = dir(foot, toes);
    qEuler(align, foot * 4, 0, -Math.atan2(t[0], t[2]), 0);
    align.copyWithin(toes * 4, foot * 4, foot * 4 + 4);
  }
  const offset = new Float32Array(count * 3);
  for (let i = 1; i < count; i++) {
    const p = parents[i];
    qRotate(offset, i * 3, align, p * 4, joint[i * 3] - joint[p * 3], joint[i * 3 + 1] - joint[p * 3 + 1], joint[i * 3 + 2] - joint[p * 3 + 2]);
  }
  const thighL = bone('thighL'), calfL = bone('calfL'), footL = bone('footL'), upperL = bone('upperArmL'), foreL = bone('forearmL');
  const thigh = length(thighL, calfL), calf = length(calfL, footL);
  const sole = template.soles.L;
  const down = joint[footL * 3 + 1];
  const hip = (s: Side): [number, number, number] => {
    const i = bone('thigh' + s) * 3;
    return [offset[i], offset[i + 1], offset[i + 2]];
  };
  return {
    align, offset, joint, thigh, calf, upperArm: length(upperL, foreL), forearm: length(foreL, bone('handL')),
    stance: thigh + calf + down, hipOffset: { L: hip('L'), R: hip('R') },
    sole: { down, heel: sole.heel - joint[footL * 3 + 2] + 0.012, ball: sole.ball - joint[footL * 3 + 2], toe: sole.toe - joint[footL * 3 + 2],
      joint: offset[(footL + 1) * 3 + 2], jointUp: down + offset[(footL + 1) * 3 + 1] },
  };
}

export function frameOf(template: PersonTemplate): Frame {
  let frame = frames.get(template.id);
  if (!frame) frames.set(template.id, (frame = buildFrame(template)));
  return frame;
}

/** Just enough of a skeleton for the renderer: it only reads the texture. */
class TextureSkeleton extends THREE.Skeleton {
  private static readonly none: THREE.Bone[] = [];
  constructor(texture: THREE.DataTexture) {
    super(TextureSkeleton.none, []);
    this.boneTexture = texture;
  }
  override update(): void {}
}

export class Body {
  readonly template: PersonTemplate;
  readonly frame: Frame;
  readonly mesh: THREE.SkinnedMesh;
  /** Turns relative to the parent bone, in the neutral stance. The trunk and arms read these. */
  readonly local: Float32Array;
  /** Turns and joint positions in body space after a solve. */
  readonly world: Float32Array;
  readonly at: Float32Array;
  private readonly texture: THREE.DataTexture;
  private readonly data: Float32Array;
  private level = 0;

  constructor(template: PersonTemplate) {
    this.template = template;
    this.frame = frameOf(template);
    const count = peopleAssets().bones.length;
    this.local = new Float32Array(count * 4);
    this.world = new Float32Array(count * 4);
    this.at = new Float32Array(count * 3);
    this.data = new Float32Array(TEXELS * TEXELS * 4);
    this.texture = new THREE.DataTexture(this.data, TEXELS, TEXELS, THREE.RGBAFormat, THREE.FloatType);
    const { surface, depth } = personMaterials();
    this.mesh = new THREE.SkinnedMesh(template.geometries[0], surface);
    this.mesh.name = `person_${template.id}`;
    this.mesh.bindMode = THREE.DetachedBindMode;
    this.mesh.bind(new TextureSkeleton(this.texture), new THREE.Matrix4());
    this.mesh.boundingSphere = template.geometries[0].boundingSphere!;
    this.mesh.customDepthMaterial = depth;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.rest();
    for (let i = 0; i < peopleAssets().parts.length; i++) this.data.fill(1, (TINT_ROW * TEXELS + i) * 4, (TINT_ROW * TEXELS + i + 1) * 4);
    const { joint } = this.frame, eye = bone('eyeL') * 3;
    this.data.set([0, joint[eye + 1], joint[eye + 2] - 0.085], SKULL_ROW * TEXELS * 4);
  }

  /** Clears every joint back to the neutral stance. */
  rest(): void {
    this.local.fill(0);
    for (let i = 3; i < this.local.length; i += 4) this.local[i] = 1;
  }

  /** Multiplies a part's texture by a linear colour. */
  tint(part: PartName, r: number, g: number, b: number): void {
    const at = (TINT_ROW * TEXELS + peopleAssets().parts.indexOf(part)) * 4;
    this.data[at] = r;
    this.data[at + 1] = g;
    this.data[at + 2] = b;
    this.texture.needsUpdate = true;
  }

  show(part: PartName, visible: boolean): void {
    const at = (TINT_ROW * TEXELS + peopleAssets().parts.indexOf(part)) * 4 + 3;
    const value = visible ? 1 : -1;
    if (this.data[at] === value) return;
    this.data[at] = value;
    this.texture.needsUpdate = true;
  }

  shows(part: PartName): boolean {
    return this.data[(TINT_ROW * TEXELS + peopleAssets().parts.indexOf(part)) * 4 + 3] > 0;
  }

  setLevel(level: number): void {
    if (level === this.level) return;
    this.level = level;
    this.mesh.geometry = this.template.geometries[level];
  }

  set(name: string, pitch: number, yaw = 0, roll = 0): void {
    qEuler(this.local, bone(name) * 4, pitch, yaw, roll);
  }

  /** Runs down the chain from `first` to `last` using the local turns. */
  private chain(first: number, last: number): void {
    const { parents } = peopleAssets();
    const { offset } = this.frame;
    for (let i = first; i <= last; i++) {
      const p = parents[i];
      qMul(this.world, i * 4, this.world, p * 4, this.local, i * 4);
      this.place(i, p, offset);
    }
  }

  private place(i: number, p: number, offset: Float32Array): void {
    qRotate(this.at, i * 3, this.world, p * 4, offset[i * 3], offset[i * 3 + 1], offset[i * 3 + 2]);
    this.at[i * 3] += this.at[p * 3];
    this.at[i * 3 + 1] += this.at[p * 3 + 1];
    this.at[i * 3 + 2] += this.at[p * 3 + 2];
  }

  /** Places the pelvis and solves the trunk, head and hanging arms. Legs follow with `leg`. */
  trunk(x: number, y: number, z: number): void {
    this.world.set(this.local.subarray(0, 4), 0);
    this.at[0] = x;
    this.at[1] = y;
    this.at[2] = z;
    this.chain(1, bone('lidR'));
    for (const s of SIDES) {
      this.chain(bone('clavicle' + s), bone('thumb' + s));
      this.place(bone('thigh' + s), 0, this.frame.offset);
    }
  }

  private limb(root: number, mid: number, end: number, a: number, b: number, x: number, y: number, z: number,
    px: number, py: number, pz: number, bendSign: number): void {
    const { at, world } = this;
    let dx = x - at[root * 3], dy = y - at[root * 3 + 1], dz = z - at[root * 3 + 2];
    const reach = Math.hypot(dx, dy, dz) || 1e-5;
    dx /= reach; dy /= reach; dz /= reach;
    const d = clamp(reach, Math.abs(a - b) + 0.02, (a + b) * 0.9995);
    // The middle joint sits off the straight line, toward the pole.
    const along = (a * a - b * b + d * d) / (2 * d);
    const out = Math.sqrt(Math.max(0, a * a - along * along));
    const k = px * dx + py * dy + pz * dz;
    let ox = px - dx * k, oy = py - dy * k, oz = pz - dz * k;
    const n = Math.hypot(ox, oy, oz) || 1;
    ox /= n; oy /= n; oz /= n;
    const mx = dx * along + ox * out, my = dy * along + oy * out, mz = dz * along + oz * out;
    const ex = dx * d - mx, ey = dy * d - my, ez = dz * d - mz;
    // Hinge axis: with the pole ahead and the limb hanging it is +X, the body's left.
    const hx = (oy * dz - oz * dy) * bendSign, hy = (oz * dx - ox * dz) * bendSign, hz = (ox * dy - oy * dx) * bendSign;
    qLimb(world, root * 4, mx / a, my / a, mz / a, hx, hy, hz);
    this.place(mid, root, this.frame.offset);
    qLimb(world, mid * 4, ex / b, ey / b, ez / b, hx, hy, hz);
    this.place(end, mid, this.frame.offset);
  }

  /** Bends a leg so the ankle reaches a point in body space. `foot` is the foot's turn, `toes` its upward toe bend. */
  leg(side: Side, x: number, y: number, z: number, foot: Float32Array | number[], toes: number, poleX: number, poleZ: number): void {
    const f = bone('foot' + side);
    this.limb(bone('thigh' + side), bone('calf' + side), f, this.frame.thigh, this.frame.calf, x, y, z, poleX, 0.1, poleZ, 1);
    this.world.set(foot, f * 4);
    qEuler(this.local, (f + 1) * 4, -toes, 0, 0);
    this.chain(f + 1, f + 1);
  }

  /** Bends an arm so the wrist reaches a point in body space, with the hand turned to `hand`. */
  arm(side: Side, x: number, y: number, z: number, hand: Float32Array | number[] | null, poleX: number, poleY: number, poleZ: number): void {
    const h = bone('hand' + side);
    this.limb(bone('upperArm' + side), bone('forearm' + side), h, this.frame.upperArm, this.frame.forearm, x, y, z, poleX, poleY, poleZ, -1);
    if (hand) this.world.set(hand, h * 4);
    else qMul(this.world, h * 4, this.world, (h - 1) * 4, this.local, h * 4);
    this.chain(h + 1, h + 3);
  }

  /** Writes the solved pose to the texture the shader reads. */
  commit(): void {
    const { align, joint } = this.frame;
    const { world, at, data } = this;
    const q = scratch;
    for (let i = 0; i * 3 < at.length; i++) {
      qMul(q, 0, world, i * 4, align, i * 4);
      const x = q[0], y = q[1], z = q[2], w = q[3];
      const m = i * 16;
      const xx = x * x, yy = y * y, zz = z * z, xy = x * y, xz = x * z, yz = y * z, wx = w * x, wy = w * y, wz = w * z;
      data[m] = 1 - 2 * (yy + zz); data[m + 1] = 2 * (xy + wz); data[m + 2] = 2 * (xz - wy); data[m + 3] = 0;
      data[m + 4] = 2 * (xy - wz); data[m + 5] = 1 - 2 * (xx + zz); data[m + 6] = 2 * (yz + wx); data[m + 7] = 0;
      data[m + 8] = 2 * (xz + wy); data[m + 9] = 2 * (yz - wx); data[m + 10] = 1 - 2 * (xx + yy); data[m + 11] = 0;
      const jx = joint[i * 3], jy = joint[i * 3 + 1], jz = joint[i * 3 + 2];
      data[m + 12] = at[i * 3] - (data[m] * jx + data[m + 4] * jy + data[m + 8] * jz);
      data[m + 13] = at[i * 3 + 1] - (data[m + 1] * jx + data[m + 5] * jy + data[m + 9] * jz);
      data[m + 14] = at[i * 3 + 2] - (data[m + 2] * jx + data[m + 6] * jy + data[m + 10] * jz);
      data[m + 15] = 1;
    }
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}

const scratch = new Float32Array(4);
