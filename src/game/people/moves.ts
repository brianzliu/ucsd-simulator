/**
 * Sport and exercise movements laid over the walk: kicks, throws, swings, dives and postures.
 *
 * A clip is a short list of keys in body space, for a right-handed adult of 1.75 m facing +Z with the left side toward
 * +X. Whatever a key leaves out stays with the walk, so a player can run while the arms do something else.
 */
import type { Object3D } from 'three';
import { Matrix4, Vector3 } from 'three';
import type { Side } from './body';

type V3 = readonly [x: number, y: number, z: number];
interface Key {
  t: number;
  /** Shift of the pelvis (x, y, z) and its extra pitch, yaw and roll. */
  hips?: readonly [x: number, y: number, z: number, pitch?: number, yaw?: number, roll?: number];
  /** Bend forward, turn to the left and lean. */
  spine?: V3;
  /** Nod and turn of the head. */
  head?: readonly [nod: number, turn: number];
  /** Wrists, soles (x, y, z, yaw, pitch with toes up positive) and what is swung: the grip, then the way it points. */
  L?: V3; R?: V3;
  l?: readonly [x: number, y: number, z: number, yaw?: number, pitch?: number];
  r?: readonly [x: number, y: number, z: number, yaw?: number, pitch?: number];
  tool?: readonly [x: number, y: number, z: number, dx: number, dy: number, dz: number];
}
interface Clip { keys: readonly Key[]; /** When the ball leaves or meets the hand, foot, bat or racket. */ contact: number; /** Both hands on the tool. */ both?: boolean }

const HIPS = 0, SPINE = 6, HEAD = 9, LEFT = 11, RIGHT = 14, L_FOOT = 17, R_FOOT = 22, TOOL = 27, HOLD_L = 33, HOLD_R = 34, STAND_L = 35, STAND_R = 36, SWUNG = 37, SIZE = 38;
/** Which values belong to one channel and how firmly it is held. Values of an absent channel keep their last place. */
const CHANNELS: readonly [from: number, count: number, weight: number][] = [[LEFT, 3, HOLD_L], [RIGHT, 3, HOLD_R], [L_FOOT, 5, STAND_L], [R_FOOT, 5, STAND_R], [TOOL, 6, SWUNG]];

const RACKET: Key['tool'] = [-0.06, 1.05, 0.4, 0.35, 0.6, 0.6];
export const CLIPS = {
  // ---- Football ----
  kick: { contact: 0.2, keys: [
    { t: 0, hips: [0, -0.03, -0.05, 0.02, -0.25], spine: [0.06, -0.15, 0], L: [0.5, 1.25, 0.2], R: [-0.42, 1.05, -0.2], l: [0.1, 0, 0.12, 0.1, 0], r: [-0.12, 0.34, -0.5, 0, -1] },
    { t: 0.2, hips: [0.02, -0.04, 0.06, -0.08, 0.25], spine: [0.12, 0.05, 0], L: [0.52, 1.2, -0.12], R: [-0.45, 1.1, 0.22], l: [0.1, 0, 0.1, 0.1, 0], r: [-0.07, 0.09, 0.36, 0, -0.55] },
    { t: 0.36, hips: [0.02, -0.01, 0.12, -0.2, 0.35], spine: [0.16, -0.1, 0], L: [0.48, 1.1, -0.2], R: [-0.42, 1.2, 0.3], l: [0.1, 0, 0.06, 0.1, -0.25], r: [0.02, 0.6, 0.72, 0, -0.3] },
    { t: 0.62 }] },
  pass: { contact: 0.17, keys: [
    { t: 0, hips: [0, -0.03, 0], L: [0.4, 1.05, 0.12], R: [-0.36, 1.0, -0.12], l: [0.1, 0, 0.1], r: [-0.12, 0.16, -0.32, -0.7, -0.4] },
    { t: 0.17, hips: [0, -0.04, 0.04, 0, 0.1], L: [0.42, 1.05, -0.08], R: [-0.38, 1.02, 0.12], l: [0.1, 0, 0.08], r: [-0.07, 0.08, 0.3, -1.1, 0.1] },
    { t: 0.3, hips: [0, -0.03, 0.06], r: [-0.05, 0.2, 0.5, -0.9, 0.2], l: [0.1, 0, 0.05] }, { t: 0.5 }] },
  throwIn: { contact: 0.36, keys: [
    { t: 0, spine: [-0.1, 0, 0], L: [0.11, 1.75, 0.2], R: [-0.11, 1.75, 0.2] },
    { t: 0.22, hips: [0, -0.04, 0.05], spine: [-0.32, 0, 0], L: [0.11, 1.8, -0.18], R: [-0.11, 1.8, -0.18], l: [0.1, 0, 0.25], r: [-0.1, 0, -0.25, 0, -0.5] },
    { t: 0.36, spine: [0.1, 0, 0], L: [0.11, 1.98, 0.32], R: [-0.11, 1.98, 0.32], l: [0.1, 0, 0.25], r: [-0.1, 0, -0.25, 0, -0.7] },
    { t: 0.6, spine: [0.35, 0, 0], L: [0.15, 1.3, 0.55], R: [-0.15, 1.3, 0.55] }, { t: 0.85 }] },
  /** To the right, the keeper's own -X. Mirror it for the other side. */
  dive: { contact: 0.32, keys: [
    { t: 0, hips: [0, -0.3, 0, 0.1], spine: [0.3, 0, 0], L: [0.2, 1, 0.4], R: [-0.3, 1, 0.4], l: [0.2, 0, 0, 0, -0.3], r: [-0.25, 0, 0.05] },
    { t: 0.32, hips: [-0.8, -0.3, 0.1, 0, 0, 0.95], spine: [0, 0, 0.1], L: [-1.45, 1.35, 0.3], R: [-1.6, 1.15, 0.3], l: [-0.05, 0.62, -0.05, 0, -0.9], r: [-0.15, 0.2, 0, 0, -0.9] },
    { t: 0.6, hips: [-1.3, -0.72, 0.1, 0, 0, 1.3], spine: [0.1, 0, -0.05], L: [-2.05, 0.45, 0.35], R: [-2.1, 0.25, 0.3], l: [-0.55, 0.3, 0, 0, -0.8], r: [-0.6, 0.05, 0.05, 0, -0.8] },
    { t: 1.15, hips: [-1.25, -0.72, 0.1, 0.1, 0, 1.1], spine: [0.3, 0, -0.25], L: [-1.7, 0.5, 0.5], R: [-1.75, 0.25, 0.45], l: [-0.7, 0.22, 0.1, 0, -0.4], r: [-0.75, 0.05, 0.1, 0, -0.5] },
    { t: 1.7, hips: [-0.5, -0.45, 0, 0.3], spine: [0.4, 0, 0], L: [-0.1, 0.7, 0.4], R: [-0.7, 0.5, 0.4], l: [-0.2, 0, 0.1], r: [-0.6, 0, -0.1, 0, -0.5] }, { t: 2.1 }] },

  // ---- Throwing and catching ----
  throw: { contact: 0.5, keys: [
    { t: 0, L: [0.05, 1.25, 0.32], R: [-0.05, 1.25, 0.3] },
    { t: 0.24, hips: [0, -0.02, -0.08, 0, -0.75], spine: [-0.05, -0.55, 0], head: [0, 1.1], L: [0.2, 1.42, 0.5], R: [-0.5, 1.35, -0.42], l: [0.06, 0.22, 0.25, -0.3, 0], r: [-0.12, 0, -0.18, -1.1, 0] },
    { t: 0.4, hips: [0, -0.12, 0.16, 0, -0.35], spine: [-0.12, -0.35, 0.05], head: [0, 0.6], L: [0.35, 1.35, 0.38], R: [-0.48, 1.72, -0.3], l: [0.1, 0, 0.7, -0.1, 0], r: [-0.1, 0, -0.3, -0.9, -0.3] },
    { t: 0.5, hips: [0, -0.12, 0.26, 0.05, 0.1], spine: [0.16, 0.15, 0.1], head: [0, -0.2], L: [0.32, 1.05, 0.1], R: [-0.32, 1.86, 0.36], l: [0.1, 0, 0.7, 0, 0], r: [-0.12, 0.02, -0.25, -0.4, -0.8] },
    { t: 0.66, hips: [0, -0.14, 0.32, 0.15, 0.4], spine: [0.5, 0.45, 0], L: [0.3, 0.95, -0.1], R: [0.2, 1.0, 0.75], l: [0.1, 0, 0.68], r: [-0.14, 0.12, 0.05, 0, -0.8] },
    { t: 1 }] },
  pitch: { contact: 1.22, keys: [
    { t: 0, hips: [0, 0, 0, 0, -1.2], spine: [0.05, -0.1, 0], head: [0, 1.2], L: [0.1, 1.3, 0.28], R: [0.0, 1.28, 0.26], l: [0.02, 0, 0.16, -1.4, 0], r: [-0.02, 0, -0.14, -1.45, 0] },
    { t: 0.6, hips: [0, 0.01, -0.06, -0.1, -1.4], spine: [0, -0.2, 0], head: [0, 1.3], L: [0, 1.38, 0.26], R: [-0.08, 1.36, 0.22], l: [-0.22, 0.82, 0.22, -1.5, -0.3], r: [-0.02, 0, -0.14, -1.5, 0] },
    { t: 0.95, hips: [0, -0.2, 0.35, 0, -1.1], spine: [0, -0.35, 0], head: [0, 1.2], L: [0.15, 1.35, 0.95], R: [-0.4, 1.2, -0.3], l: [0.02, 0.12, 1.0, -0.5, 0.2], r: [-0.02, 0, -0.14, -1.5, -0.2] },
    { t: 1.1, hips: [0, -0.26, 0.62, 0, -0.3], spine: [-0.15, -0.35, 0.1], head: [0, 0.5], L: [0.35, 1.2, 0.9], R: [-0.5, 1.45, 0.2], l: [0.06, 0, 1.25, -0.1, 0], r: [-0.05, 0.02, -0.12, -1, -0.6] },
    { t: 1.22, hips: [0, -0.26, 0.8, 0.12, 0.2], spine: [0.25, 0.1, 0.15], L: [0.34, 0.95, 0.7], R: [-0.3, 1.62, 1.12], l: [0.06, 0, 1.25], r: [-0.08, 0.08, 0.0, -0.4, -1] },
    { t: 1.42, hips: [0, -0.26, 0.95, 0.35, 0.5], spine: [0.75, 0.35, 0], L: [0.35, 0.85, 0.55], R: [0.25, 0.55, 1.5], l: [0.06, 0, 1.25], r: [-0.2, 0.45, 0.45, 0, -1] },
    { t: 1.9, hips: [0, -0.12, 0.6, 0.1], spine: [0.35, 0, 0], L: [0.2, 0.95, 0.9], R: [-0.2, 0.95, 0.9], l: [0.18, 0, 0.8], r: [-0.22, 0, 0.6] }, { t: 2.3 }] },
  /** Underarm, for softball. */
  windmill: { contact: 0.72, keys: [
    { t: 0, spine: [0.15, 0, 0], L: [0.08, 1.05, 0.35], R: [-0.05, 1.05, 0.35] },
    { t: 0.3, hips: [0, -0.1, 0.1], spine: [0.1, -0.1, 0], L: [0.2, 1.45, 0.5], R: [-0.25, 1.55, 0.45], l: [0.08, 0.15, 0.4], r: [-0.08, 0, -0.1, 0, -0.3] },
    { t: 0.5, hips: [0, -0.12, 0.35, 0, -0.6], spine: [-0.05, -0.3, 0], L: [0.3, 1.3, 0.8], R: [-0.25, 1.95, 0.2], l: [0.08, 0, 1.0], r: [-0.08, 0, -0.1, -0.5, -0.6] },
    { t: 0.62, hips: [0, -0.14, 0.5, 0, -0.5], spine: [0, -0.3, 0], L: [0.35, 1.05, 0.8], R: [-0.4, 1.35, -0.1], l: [0.08, 0, 1.0], r: [-0.08, 0.02, 0, -0.5, -0.8] },
    { t: 0.72, hips: [0, -0.14, 0.62, 0, -0.1], spine: [0.08, 0, 0], L: [0.35, 0.95, 0.65], R: [-0.24, 0.78, 0.7], l: [0.08, 0, 1.0], r: [-0.1, 0.03, 0.2, -0.3, -0.9] },
    { t: 0.9, hips: [0, -0.1, 0.65], spine: [0.1, 0.1, 0], R: [-0.1, 1.45, 1.05], L: [0.3, 1, 0.7], l: [0.08, 0, 0.95], r: [-0.12, 0, 0.4, 0, -0.5] }, { t: 1.4 }] },
  scoop: { contact: 0.26, keys: [
    { t: 0, hips: [0, -0.2, -0.05, 0.2], spine: [0.5, 0, 0], L: [0.12, 0.6, 0.45], R: [-0.12, 0.6, 0.45] },
    { t: 0.26, hips: [0, -0.42, -0.12, 0.45], spine: [0.75, 0, 0], head: [-0.2, 0], L: [0.06, 0.16, 0.52], R: [-0.1, 0.24, 0.48], l: [0.3, 0, 0.12, 0.2], r: [-0.28, 0, -0.08, -0.2, -0.3] },
    { t: 0.55, hips: [0, -0.15, 0], spine: [0.25, 0, 0], L: [0.05, 1.15, 0.32], R: [-0.06, 1.15, 0.3] }, { t: 0.75 }] },
  catchHigh: { contact: 0.22, keys: [
    { t: 0, spine: [-0.05, 0, 0], head: [-0.4, 0], L: [0.14, 1.6, 0.35], R: [-0.12, 1.5, 0.32] },
    { t: 0.22, spine: [-0.1, 0, 0], head: [-0.5, 0], L: [0.12, 1.98, 0.26], R: [-0.06, 1.85, 0.24] },
    { t: 0.5, L: [0.06, 1.25, 0.32], R: [-0.08, 1.25, 0.3] }, { t: 0.7 }] },
  catchChest: { contact: 0.16, keys: [
    { t: 0, L: [0.12, 1.28, 0.42], R: [-0.12, 1.28, 0.42] }, { t: 0.16, L: [0.1, 1.3, 0.48], R: [-0.1, 1.3, 0.48] },
    { t: 0.36, hips: [0, -0.04, 0], L: [0.12, 1.15, 0.28], R: [-0.12, 1.15, 0.28] }, { t: 0.55 }] },
  disc: { contact: 0.42, keys: [
    { t: 0, L: [0.12, 1.1, 0.3], R: [-0.05, 1.1, 0.32] },
    { t: 0.26, hips: [0, -0.08, 0, 0, 0.7], spine: [0.15, 0.6, 0], head: [0, -1], L: [0.4, 1.05, 0.05], R: [0.5, 1.12, 0.1], l: [0.1, 0, -0.1, 0.9], r: [-0.1, 0, 0.35, 0.7] },
    { t: 0.42, hips: [0, -0.08, 0.08, 0, 0.1], spine: [0.1, 0, 0], L: [0.4, 1.0, -0.1], R: [-0.22, 1.18, 0.62], l: [0.1, 0, -0.1, 0.9], r: [-0.1, 0, 0.4, 0.2] },
    { t: 0.6, hips: [0, -0.05, 0.08], spine: [0.08, -0.25, 0], R: [-0.6, 1.3, 0.38] }, { t: 0.9 }] },

  // ---- Bat and racket ----
  swing: { contact: 0.26, both: true, keys: [
    { t: 0, hips: [-0.02, -0.12, 0, 0.1, 0], spine: [0.22, -0.15, 0], head: [-0.1, 1], tool: [-0.22, 1.36, 0.28, -0.25, 0.85, -0.3], l: [0.36, 0, 0, 0.35], r: [-0.32, 0, 0, 0] },
    { t: 0.12, hips: [-0.08, -0.13, 0, 0.1, -0.2], spine: [0.25, -0.35, 0], head: [-0.1, 1.2], tool: [-0.36, 1.34, 0.2, -0.35, 0.75, -0.5], l: [0.42, 0.1, 0.02, 0.4], r: [-0.32, 0, 0, 0] },
    { t: 0.2, hips: [0.04, -0.15, 0, 0.05, 0.35], spine: [0.25, 0, 0], head: [0.1, 0.6], tool: [-0.12, 1.08, 0.42, -0.85, 0.02, 0.4], l: [0.48, 0, 0.02, 0.7], r: [-0.3, 0.02, 0, 0.3, -0.4] },
    { t: 0.26, hips: [0.08, -0.15, 0, 0, 0.8], spine: [0.2, 0.2, 0], head: [0.25, -0.1], tool: [0.12, 1.0, 0.5, 0, -0.08, 1], l: [0.48, 0, 0.02, 0.8], r: [-0.28, 0.04, 0, 0.7, -0.8] },
    { t: 0.36, hips: [0.1, -0.13, 0, 0, 1.15], spine: [0.1, 0.5, 0], tool: [0.42, 1.18, 0.22, 0.8, 0.15, -0.2], l: [0.48, 0, 0.02, 0.9, 0.2], r: [-0.26, 0.05, 0.02, 1, -0.9] },
    { t: 0.5, hips: [0.1, -0.1, 0, 0, 1.25], spine: [0, 0.6, 0], tool: [0.3, 1.45, -0.02, -0.2, 0.25, -0.9], l: [0.48, 0, 0.02, 0.9, 0.2], r: [-0.26, 0.05, 0.02, 1, -0.9] }, { t: 0.95, tool: [0.3, 1.1, 0.25, 0.3, -0.7, 0.3] }] },
  forehand: { contact: 0.44, keys: [
    { t: 0, hips: [0, -0.1, 0], tool: RACKET, L: [0.12, 1.15, 0.45] },
    { t: 0.26, hips: [0, -0.12, 0, 0, -0.8], spine: [0.08, -0.5, 0], head: [0, 1], tool: [-0.58, 1.1, -0.28, -0.4, 0.65, -0.6], L: [0.1, 1.25, 0.5], l: [0.12, 0, 0.35, -0.4], r: [-0.2, 0, -0.12, -1.1] },
    { t: 0.44, hips: [0, -0.1, 0.1, 0, 0.05], spine: [0.1, -0.05, 0], tool: [-0.52, 0.98, 0.42, -0.85, 0.02, 0.45], L: [0.35, 1.2, 0.2], l: [0.12, 0, 0.35, -0.2], r: [-0.18, 0.03, -0.05, -0.5, -0.6] },
    { t: 0.62, hips: [0, -0.05, 0.12, 0, 0.5], spine: [0, 0.45, 0], tool: [0.22, 1.5, 0.35, 0.5, 0.35, -0.6], L: [0.3, 1.35, 0.25], l: [0.12, 0, 0.35], r: [-0.14, 0.06, 0.05, 0.1, -0.9] },
    { t: 1, tool: RACKET }] },
  backhand: { contact: 0.44, both: true, keys: [
    { t: 0, hips: [0, -0.1, 0], tool: RACKET },
    { t: 0.26, hips: [0, -0.12, 0, 0, 0.8], spine: [0.08, 0.55, 0], head: [0, -1.1], tool: [0.48, 1.05, 0.0, 0.5, 0.45, -0.6], l: [0.2, 0, -0.1, 1.1], r: [-0.1, 0, 0.35, 0.4] },
    { t: 0.44, hips: [0, -0.1, 0.1, 0, 0.1], spine: [0.1, 0.15, 0], tool: [0.32, 0.98, 0.48, 0.85, 0.02, 0.45], l: [0.18, 0.03, -0.05, 0.5, -0.6], r: [-0.1, 0, 0.35, 0.2] },
    { t: 0.62, hips: [0, -0.05, 0.1, 0, -0.4], spine: [0, -0.35, 0], tool: [-0.3, 1.45, 0.32, -0.5, 0.4, -0.5], r: [-0.1, 0, 0.35] }, { t: 1, tool: RACKET }] },
  serve: { contact: 1.0, keys: [
    { t: 0, hips: [0, 0, 0, 0, -0.9], spine: [0.05, 0, 0], head: [0, 0.9], tool: [-0.1, 1.05, 0.35, 0.2, 0.3, 0.9], L: [0.05, 1.05, 0.42], l: [0.08, 0, 0.18, -0.7], r: [-0.12, 0, -0.18, -1.3] },
    { t: 0.5, hips: [0, -0.06, 0.05, -0.1, -1], spine: [-0.15, -0.2, 0], head: [-0.5, 0.9], tool: [-0.42, 1.3, -0.3, -0.2, 0.9, -0.2], L: [0.12, 1.98, 0.35], l: [0.08, 0, 0.18, -0.7], r: [-0.12, 0, -0.18, -1.3] },
    { t: 0.8, hips: [0, -0.14, 0.12, -0.1, -0.8], spine: [-0.25, -0.2, 0], head: [-0.6, 0.7], tool: [-0.34, 1.55, -0.25, 0.1, -0.7, -0.6], L: [0.18, 1.7, 0.4], l: [0.08, 0, 0.18, -0.6, -0.4], r: [-0.08, 0, -0.02, -1.1, -0.5] },
    { t: 1.0, hips: [0, 0.07, 0.22, 0, 0], spine: [0.05, 0.05, 0.1], head: [-0.5, 0], tool: [-0.2, 1.98, 0.32, 0.02, 0.95, 0.2], L: [0.25, 1.15, 0.25], l: [0.1, 0.05, 0.25, -0.2, -0.9], r: [-0.1, 0.12, 0, -0.5, -1] },
    { t: 1.2, hips: [0, -0.1, 0.4, 0.2, 0.4], spine: [0.5, 0.35, 0], tool: [0.25, 0.85, 0.7, 0.5, -0.6, 0.1], L: [0.2, 1.05, 0.35], l: [0.1, 0, 0.55], r: [-0.12, 0.25, 0.05, 0, -1] }, { t: 1.7, tool: RACKET }] },

  // ---- Volleyball ----
  bump: { contact: 0.24, keys: [
    { t: 0, hips: [0, -0.22, -0.05, 0.2], spine: [0.25, 0, 0], L: [0.05, 0.8, 0.5], R: [-0.05, 0.8, 0.5], l: [0.28, 0, 0.1, 0.1], r: [-0.28, 0, -0.05, -0.1] },
    { t: 0.24, hips: [0, -0.12, 0.03, 0.1], spine: [0.12, 0, 0], head: [-0.2, 0], L: [0.04, 1.05, 0.55], R: [-0.04, 1.05, 0.55], l: [0.28, 0, 0.1, 0.1], r: [-0.28, 0, -0.05, -0.1, -0.3] }, { t: 0.5 }] },
  set: { contact: 0.22, keys: [
    { t: 0, hips: [0, -0.12, 0], head: [-0.5, 0], L: [0.13, 1.68, 0.2], R: [-0.13, 1.68, 0.2] },
    { t: 0.22, hips: [0, 0.02, 0.02], head: [-0.6, 0], L: [0.13, 1.98, 0.24], R: [-0.13, 1.98, 0.24] }, { t: 0.5 }] },
  spike: { contact: 0.34, keys: [
    { t: 0, hips: [0, -0.1, 0], L: [0.25, 0.9, -0.3], R: [-0.25, 0.9, -0.3] },
    { t: 0.2, hips: [0, 0, 0, -0.1, -0.3], spine: [-0.25, -0.3, 0], head: [-0.3, 0.2], L: [0.2, 1.95, 0.3], R: [-0.42, 1.72, -0.28], l: [0.1, -0.05, -0.25, 0, -1], r: [-0.12, 0.1, -0.35, 0, -1] },
    { t: 0.34, spine: [0.1, 0.15, 0.08], L: [0.28, 1.3, 0.2], R: [-0.2, 2.02, 0.3], l: [0.1, -0.05, -0.05, 0, -0.8], r: [-0.12, 0, -0.1, 0, -0.8] },
    { t: 0.52, hips: [0, -0.02, 0, 0.1, 0.2], spine: [0.4, 0.2, 0], L: [0.25, 1, 0], R: [0.05, 1.05, 0.5] }, { t: 0.8 }] },
  block: { contact: 0.25, keys: [
    { t: 0, hips: [0, -0.18, 0], L: [0.25, 1.45, 0.3], R: [-0.25, 1.45, 0.3] },
    { t: 0.25, head: [-0.3, 0], L: [0.17, 2.02, 0.22], R: [-0.17, 2.02, 0.22] }, { t: 0.5, L: [0.2, 1.7, 0.3], R: [-0.2, 1.7, 0.3] }, { t: 0.7 }] },

  // ---- Basketball ----
  shot: { contact: 0.5, keys: [
    { t: 0, hips: [0, -0.18, -0.03, 0.1], spine: [0.15, 0, 0], L: [0.08, 1.1, 0.36], R: [-0.12, 1.08, 0.34] },
    { t: 0.3, hips: [0, -0.06, 0], spine: [0.02, 0, 0], head: [-0.15, 0], L: [0.04, 1.62, 0.26], R: [-0.14, 1.6, 0.2] },
    { t: 0.5, hips: [0, 0.02, 0.02], spine: [-0.03, 0, 0], head: [-0.25, 0], L: [0.16, 1.72, 0.32], R: [-0.13, 1.97, 0.34] },
    { t: 0.9, hips: [0, -0.03, 0], head: [-0.2, 0], L: [0.24, 1.5, 0.35], R: [-0.13, 1.93, 0.42] }, { t: 1.15 }] },
  layup: { contact: 0.38, keys: [
    { t: 0, L: [0.05, 1.2, 0.35], R: [-0.12, 1.2, 0.35] },
    { t: 0.38, spine: [-0.05, 0, 0.1], head: [-0.4, 0], L: [0.3, 1.45, 0.3], R: [-0.14, 2.03, 0.24], l: [0.1, -0.02, -0.18, 0, -1], r: [-0.1, 0.5, 0.18, 0, -0.5] },
    { t: 0.62, R: [-0.15, 1.95, 0.3], L: [0.3, 1.2, 0.2] }, { t: 0.8 }] },
  dunk: { contact: 0.42, keys: [
    { t: 0, L: [0.1, 1.2, 0.35], R: [-0.1, 1.2, 0.35] },
    { t: 0.24, spine: [-0.2, 0, 0], L: [0.12, 1.95, 0.05], R: [-0.12, 1.95, 0.02], l: [0.12, 0.25, -0.35, 0, -1], r: [-0.12, 0.35, -0.2, 0, -1] },
    { t: 0.42, spine: [0.2, 0, 0], L: [0.12, 1.9, 0.42], R: [-0.12, 1.9, 0.44], l: [0.14, 0.15, 0.05, 0, -0.8], r: [-0.14, 0.2, 0.1, 0, -0.8] },
    { t: 0.62, spine: [0.25, 0, 0], L: [0.2, 1.5, 0.45], R: [-0.2, 1.5, 0.45] }, { t: 0.85 }] },
  chestPass: { contact: 0.18, keys: [
    { t: 0, L: [0.13, 1.25, 0.2], R: [-0.13, 1.25, 0.2] }, { t: 0.18, spine: [0.12, 0, 0], L: [0.09, 1.3, 0.56], R: [-0.09, 1.3, 0.56], l: [0.12, 0, 0.3], r: [-0.12, 0, -0.1, 0, -0.4] }, { t: 0.4 }] },
  rebound: { contact: 0.28, keys: [
    { t: 0, hips: [0, -0.16, 0], L: [0.3, 1.3, 0.3], R: [-0.3, 1.3, 0.3] },
    { t: 0.28, head: [-0.5, 0], L: [0.13, 2.02, 0.2], R: [-0.13, 2.02, 0.2] }, { t: 0.6, hips: [0, -0.1, 0], L: [0.18, 1.35, 0.3], R: [-0.18, 1.35, 0.3] }, { t: 0.9 }] },
} satisfies Record<string, Clip>;

export type MoveName = keyof typeof CLIPS;

/** Postures that last until another is chosen. */
export const STANCES = {
  /** Wound up at the plate with the bat over the back shoulder. The left side faces the pitcher. */
  bat: { ...CLIPS.swing.keys[0], both: true },
  batIdle: { tool: [-0.3, 1.0, 0.2, 0.15, -0.95, 0.15], L: [0.26, 0.98, 0.1] },
  crouch: { hips: [0, -0.5, -0.12, 0.25], spine: [0.3, 0, 0], head: [-0.35, 0], L: [0.1, 0.8, 0.56], R: [-0.22, 0.62, 0.12], l: [0.25, 0, 0.08, 0.45, -0.25], r: [-0.25, 0, 0.02, -0.45, -0.25] },
  field: { hips: [0, -0.2, -0.1, 0.3], spine: [0.35, 0, 0], head: [-0.3, 0], L: [0.2, 0.68, 0.42], R: [-0.2, 0.68, 0.4], l: [0.3, 0, 0.05, 0.25], r: [-0.3, 0, 0, -0.25] },
  umpire: { hips: [0, -0.22, -0.08, 0.3], spine: [0.3, 0, 0], L: [0.2, 0.72, 0.28], R: [-0.2, 0.72, 0.28], l: [0.26, 0, 0.06, 0.2], r: [-0.26, 0, 0, -0.2] },
  racket: { hips: [0, -0.1, 0], spine: [0.12, 0, 0], tool: RACKET, L: [0.12, 1.1, 0.42] },
  guard: { hips: [0, -0.2, -0.06, 0.15], spine: [0.15, 0, 0], L: [0.55, 1.08, 0.3], R: [-0.55, 1.2, 0.3] },
  guardSet: { hips: [0, -0.22, -0.06, 0.15], spine: [0.15, 0, 0], L: [0.52, 1.0, 0.32], R: [-0.42, 1.5, 0.36], l: [0.34, 0, 0.05, 0.25], r: [-0.34, 0, 0, -0.25] },
  hold: { hips: [0, -0.06, 0], spine: [0.1, 0, 0], L: [0.13, 1.14, 0.3], R: [-0.13, 1.14, 0.3] },
  dribble: { hips: [0, -0.1, 0], spine: [0.16, 0, 0], L: [0.4, 1.1, 0.25], R: [-0.34, 0.98, 0.32] },
  handsUp: { L: [0.32, 1.85, 0.15], R: [-0.32, 1.85, 0.15] },
  volley: { hips: [0, -0.14, 0, 0.15], spine: [0.15, 0, 0], L: [0.22, 1.05, 0.4], R: [-0.22, 1.05, 0.4] },
  keepHold: { L: [0.1, 1.2, 0.26], R: [-0.1, 1.2, 0.26] },
  // ---- Yoga and stretching ----
  mountain: { L: [0.1, 1.98, 0.05], R: [-0.1, 1.98, 0.05], head: [-0.15, 0] },
  tree: { hips: [0.06, 0, 0], L: [0.03, 1.36, 0.2], R: [-0.03, 1.36, 0.2], l: [0.04, 0, 0], r: [0.0, 0.52, 0.06, -1.3, -0.6] },
  warrior: { hips: [0, -0.3, 0, 0, -1.2], spine: [0, -0.3, 0], head: [0, 1.4], L: [0.05, 1.14, 0.72], R: [-0.05, 1.14, -0.72], l: [0, 0, 0.58, 0], r: [0, 0, -0.62, -1.4] },
  fold: { hips: [0, -0.02, -0.18, 1.0], spine: [1.0, 0, 0], head: [0.4, 0], L: [0.12, 0.14, 0.18], R: [-0.12, 0.14, 0.18] },
  dog: { hips: [0, -0.16, -0.2, 1.3], spine: [0.85, 0, 0], head: [0.3, 0], L: [0.2, 0.06, 0.72], R: [-0.2, 0.06, 0.72], l: [0.14, 0, -0.5, 0, -0.35], r: [-0.14, 0, -0.5, 0, -0.35] },
  // ---- Everyday ----
  camera: { spine: [0.05, 0, 0], L: [0.08, 1.48, 0.28], R: [-0.1, 1.5, 0.24] },
  balance: { hips: [0, -0.1, 0], L: [0.62, 1.5, 0.05], R: [-0.62, 1.45, 0.05] },
  leash: { R: [-0.26, 0.98, 0.3] },
  flyer: { R: [-0.12, 1.22, 0.5], spine: [0.06, 0, 0] },
  raise: { R: [-0.2, 1.95, 0.08] },
  whistle: { R: [-0.03, 1.52, 0.14] },
  slap: { R: [-0.24, 1.28, 0.42], spine: [0.05, 0, 0] },
  // ---- Cheering and dancing ----
  ready: { L: [0.2, 1.06, 0.1], R: [-0.2, 1.06, 0.1], l: [0.2, 0, 0, 0.15], r: [-0.2, 0, 0, -0.15] },
  clasp: { hips: [0, -0.05, 0], L: [0.05, 1.32, 0.3], R: [-0.05, 1.32, 0.3], l: [0.2, 0, 0, 0.15], r: [-0.2, 0, 0, -0.15] },
  highV: { hips: [0, 0.01, 0], head: [-0.12, 0], L: [0.46, 1.86, 0.1], R: [-0.46, 1.86, 0.1], l: [0.2, 0, 0, 0.15], r: [-0.2, 0, 0, -0.15] },
  lowV: { hips: [0, -0.04, 0], L: [0.5, 0.95, 0.12], R: [-0.5, 0.95, 0.12], l: [0.2, 0, 0, 0.15], r: [-0.2, 0, 0, -0.15] },
  tee: { L: [0.72, 1.42, 0.05], R: [-0.72, 1.42, 0.05], l: [0.24, 0, 0, 0.2], r: [-0.24, 0, 0, -0.2] },
  punchL: { hips: [0.05, -0.05, 0, 0, 0, -0.06], spine: [0, 0.15, 0], L: [0.16, 1.98, 0.12], R: [-0.24, 1.04, 0.06], l: [0.26, 0, 0.05, 0.2], r: [-0.22, 0, 0, -0.2] },
  punchR: { hips: [-0.05, -0.05, 0, 0, 0, 0.06], spine: [0, -0.15, 0], L: [0.24, 1.04, 0.06], R: [-0.16, 1.98, 0.12], l: [0.22, 0, 0, 0.2], r: [-0.26, 0, 0.05, -0.2] },
  swayL: { hips: [0.14, -0.1, 0, 0, 0.2, -0.12], spine: [0.05, 0.25, -0.1], L: [0.62, 1.3, 0.2], R: [0.12, 1.2, 0.34], l: [0.3, 0, 0, 0.3], r: [-0.2, 0, 0, 0, -0.4] },
  swayR: { hips: [-0.14, -0.1, 0, 0, -0.2, 0.12], spine: [0.05, -0.25, 0.1], L: [-0.12, 1.2, 0.34], R: [-0.62, 1.3, 0.2], l: [0.2, 0, 0, 0, -0.4], r: [-0.3, 0, 0, -0.3] },
  low: { hips: [0, -0.34, -0.1, 0.25], spine: [0.25, 0, 0], head: [-0.3, 0], L: [0.3, 0.7, 0.4], R: [-0.3, 0.7, 0.4], l: [0.3, 0, 0.05, 0.35], r: [-0.3, 0, 0.05, -0.35] },
  kickR: { hips: [0.05, 0, 0, -0.12], spine: [0.12, 0, 0], L: [0.62, 1.5, 0.1], R: [-0.62, 1.5, 0.1], l: [0.06, 0, 0], r: [-0.08, 1.22, 0.74, 0, 1.1] },
  kickL: { hips: [-0.05, 0, 0, -0.12], spine: [0.12, 0, 0], L: [0.62, 1.5, 0.1], R: [-0.62, 1.5, 0.1], l: [0.08, 1.22, 0.74, 0, 1.1], r: [-0.06, 0, 0] },
  /** Standing on two pairs of hands, and holding somebody up. */
  aloft: { head: [-0.1, 0], L: [0.46, 1.86, 0.05], R: [-0.46, 1.86, 0.05], l: [0.13, 0, 0, 0.05], r: [-0.13, 0, 0, -0.05] },
  base: { hips: [0, -0.06, 0], head: [-0.4, 0], L: [0.12, 1.58, 0.24], R: [-0.12, 1.58, 0.24], l: [0.18, 0, 0.05], r: [-0.18, 0, -0.05] },
} satisfies Record<string, Omit<Key, 't'> & { both?: boolean }>;
export type StanceName = keyof typeof STANCES;

/** How quickly the body follows its target, per second. */
const CATCH_UP = 26, EASY = 8;
const matrix = new Matrix4(), ahead = new Vector3(), across = new Vector3(), above = new Vector3();

export class Motion {
  /** What the body reads each frame. */
  readonly now = new Float32Array(SIZE);
  private readonly want = new Float32Array(SIZE);
  private clip: Clip | null = null;
  private time = 0;
  private rate = 1;
  private strength = 1;
  private mirrored = false;
  private stance: (Omit<Key, 't'> & { both?: boolean }) | null = null;
  private struck = false;
  /** Bobs the dribbling hand with the ball: 0 is the hand high, 1 pressed down. */
  press = 0;

  /** `size` is the height of the body over 1.75 m. */
  constructor(readonly size: number, readonly left = false) {}

  get busy(): boolean { return this.clip !== null; }
  /** Seconds until the ball is struck, caught or let go. */
  get untilContact(): number { return this.clip ? (this.clip.contact - this.time) / this.rate : Infinity; }
  /** True once, on the frame the ball is met. */
  strikes(): boolean {
    if (!this.clip || this.struck || this.time < this.clip.contact) return false;
    return this.struck = true;
  }

  play(name: MoveName, { rate = 1, strength = 1, mirror = false } = {}): number {
    this.clip = CLIPS[name];
    this.time = 0;
    this.rate = rate; this.strength = strength; this.mirrored = mirror !== this.left; this.struck = false;
    return this.clip.contact / rate;
  }

  hold(name: StanceName | null): void { this.stance = name ? STANCES[name] : null; }
  stop(): void { this.clip = null; }

  private write(key: Omit<Key, 't'> & { both?: boolean }, out: Float32Array, k: number, both: boolean, mirror: boolean): void {
    const m = mirror ? -1 : 1, { size } = this;
    const mix = (i: number, value: number): void => { out[i] += (value - out[i]) * k; };
    const lay = (from: number, v: readonly (number | undefined)[] | undefined, odd: readonly number[], metres: number, scale = 1): void => {
      for (let i = 0; i < odd.length; i++) mix(from + i, (v?.[i] ?? 0) * (odd[i] ? m : 1) * (i < metres ? size : 1) * scale);
    };
    lay(HIPS, key.hips, [1, 0, 0, 0, 1, 1], 3, this.strength);
    lay(SPINE, key.spine, [0, 1, 1], 0, this.strength);
    lay(HEAD, key.head, [0, 1], 0);
    const hand = (from: number, weight: number, v?: V3): void => {
      const fresh = out[weight] < 0.02;
      if (v) for (let i = 0; i < 3; i++) { const value = v[i] * (i ? 1 : m) * size; if (fresh) out[from + i] = value; else mix(from + i, value); }
      mix(weight, v ? 1 : 0);
    };
    const foot = (from: number, weight: number, v?: Key['l']): void => {
      const fresh = out[weight] < 0.02;
      if (v) for (let i = 0; i < 5; i++) { const value = (v[i] ?? 0) * (i === 0 || i === 3 ? m : 1) * (i < 3 ? size : 1); if (fresh) out[from + i] = value; else mix(from + i, value); }
      mix(weight, v ? 1 : 0);
    };
    const { tool } = key;
    if (tool) {
      const fresh = out[SWUNG] < 0.02;
      for (let i = 0; i < 6; i++) { const value = tool[i] * (i % 3 ? 1 : m) * (i < 3 ? size : 1); if (fresh) out[TOOL + i] = value; else mix(TOOL + i, value); }
    }
    mix(SWUNG, tool ? 1 : 0);
    // The hand below the grip belongs to the leading arm.
    const grip: V3 | undefined = tool && [tool[0], tool[1], tool[2]];
    const other: V3 | undefined = tool && both ? [tool[0] - tool[3] * 0.1, tool[1] - tool[4] * 0.1, tool[2] - tool[5] * 0.1] : undefined;
    const right = grip ?? key.R, left = other ?? key.L;
    hand(mirror ? RIGHT : LEFT, mirror ? HOLD_R : HOLD_L, left);
    hand(mirror ? LEFT : RIGHT, mirror ? HOLD_L : HOLD_R, right);
    foot(mirror ? R_FOOT : L_FOOT, mirror ? STAND_R : STAND_L, key.l);
    foot(mirror ? L_FOOT : R_FOOT, mirror ? STAND_L : STAND_R, key.r);
  }

  update(dt: number): void {
    const { clip, want, now } = this;
    if (clip) {
      this.time += dt * this.rate;
      const { keys } = clip, last = keys[keys.length - 1];
      if (this.time >= last.t && (this.struck || this.time > clip.contact + 0.05)) this.clip = null;
      let i = 0;
      while (i < keys.length - 2 && keys[i + 1].t <= this.time) i++;
      const a = keys[i], b = keys[i + 1], span = Math.max(0.01, b.t - a.t), t = Math.min(1, Math.max(0, (this.time - a.t) / span));
      // Fast parts keep their speed through the ball, so only the outer keys are eased.
      const k = i === 0 ? t * t * (3 - 2 * t) : t;
      this.write(a, want, 1, Boolean(clip.both), this.mirrored);
      this.write(b === last && this.stance ? { ...this.stance, ...b } : b, want, k, Boolean(clip.both), this.mirrored);
    } else if (this.stance) {
      this.strength = 1;
      this.write(this.stance, want, 1, Boolean(this.stance.both), this.left);
      if (this.stance === STANCES.dribble) want[(this.left ? LEFT : RIGHT) + 1] -= this.press * 0.2 * this.size;
    } else {
      want.fill(0, HIPS, LEFT);
      for (const [, , weight] of CHANNELS) want[weight] = 0;
    }
    const k = 1 - Math.exp(-(clip ? CATCH_UP * Math.max(1, this.rate) : EASY) * dt);
    for (let i = HIPS; i < LEFT; i++) now[i] += (want[i] - now[i]) * k;
    for (const [from, count, weight] of CHANNELS) {
      const fresh = now[weight] < 0.02;
      if (want[weight] > 0) for (let i = from; i < from + count; i++) now[i] = fresh ? want[i] : now[i] + (want[i] - now[i]) * k;
      now[weight] += (want[weight] - now[weight]) * k;
    }
  }

  hand(side: Side): { x: number; y: number; z: number; w: number } {
    const at = side === 'L' ? LEFT : RIGHT;
    return { x: this.now[at], y: this.now[at + 1], z: this.now[at + 2], w: this.now[side === 'L' ? HOLD_L : HOLD_R] };
  }
  foot(side: Side): { x: number; y: number; z: number; yaw: number; pitch: number; w: number } {
    const at = side === 'L' ? L_FOOT : R_FOOT, v = this.now;
    return { x: v[at], y: v[at + 1], z: v[at + 2], yaw: v[at + 3], pitch: v[at + 4], w: v[side === 'L' ? STAND_L : STAND_R] };
  }

  /** Lays a bat or racket, modelled along its own +Z from the grip, into the hands. `wrist` is where the wrist ended up. */
  place(object: Object3D, wrist: ArrayLike<number>, at: number): void {
    const v = this.now;
    ahead.set(v[TOOL + 3], v[TOOL + 4], v[TOOL + 5]).normalize();
    above.set(0, 1, 0);
    if (Math.abs(ahead.y) > 0.95) above.set(0, 0, 1);
    across.crossVectors(above, ahead).normalize();
    above.crossVectors(ahead, across);
    object.quaternion.setFromRotationMatrix(matrix.makeBasis(across, above, ahead));
    object.position.set(wrist[at], wrist[at + 1], wrist[at + 2]).addScaledVector(ahead, 0.02);
    // The fist closes a little beyond the wrist.
    object.position.y -= 0.03;
  }
}
