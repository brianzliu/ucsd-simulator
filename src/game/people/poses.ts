/**
 * Upper-body attitudes as flat parameter lists, so any pose eases into any other.
 * Angles are radians. Positive `flex` swings an arm forward, `out` away from the body, `twist` turns it inward.
 */
export const ARM = ['flex', 'out', 'twist', 'elbow', 'turn', 'wrist', 'curl', 'hold'] as const;
export type ArmParam = (typeof ARM)[number];
export type ArmPose = Partial<Record<ArmParam, number>>;

export interface Attitude {
  left?: ArmPose;
  right?: ArmPose;
  /** Bend forward, turn and side lean of the spine. */
  spine?: [number, number, number];
  head?: [number, number, number];
}

export type PoseName =
  | 'stand' | 'phone' | 'talk' | 'wave' | 'cheer' | 'think' | 'crossed' | 'lean' | 'sit' | 'sitPhone' | 'straps' | 'pocket'
  | 'laptop' | 'dap' | 'ride' | 'scooter' | 'bike' | 'fly' | 'point'
  | 'paddle' | 'surf' | 'carry' | 'trident'
  | 'work' | 'stretch' | 'brakes' | 'windup' | 'release';

/** `hold` is how much of the arm swing the pose replaces: 1 keeps the arm still while walking. */
const HANG: ArmPose = { flex: -0.02, out: 0.05, twist: 0.02, elbow: 0.2, turn: 0, wrist: 0, curl: 0.46, hold: 0 };

export const POSES: Record<PoseName, (time: number, energy: number) => Attitude> = {
  stand: () => ({}),
  phone: () => ({
    right: { flex: 0.42, out: 0.06, twist: -0.12, elbow: 1.72, turn: 0.75, wrist: 0.1, curl: 0.62, hold: 1 },
    spine: [0.05, 0, 0], head: [0.42, -0.08, 0],
  }),
  talk: (t, e) => {
    const a = Math.sin(t * 2.3) * 0.5 + Math.sin(t * 3.7 + 1) * 0.5, b = Math.sin(t * 1.9 + 2) * 0.5 + Math.sin(t * 4.3) * 0.5;
    return {
      right: { flex: 0.34 + 0.16 * a * e, out: 0.16 + 0.06 * b, twist: 0.32 + 0.2 * b * e, elbow: 1.32 + 0.3 * a * e, turn: -0.5 + 0.3 * b, wrist: 0.12 * a, curl: 0.3, hold: 1 },
      left: { flex: 0.22 + 0.12 * b * e, out: 0.14, twist: 0.3, elbow: 1.05 + 0.3 * b * e, turn: -0.35, wrist: 0, curl: 0.36, hold: 1 },
      spine: [0.02, 0.03 * a, 0], head: [0.03 * Math.sin(t * 2.9), 0.05 * b, 0.04 * a],
    };
  },
  wave: (t) => ({
    right: { flex: 0.5, out: 1.25, twist: -1.35, elbow: 1.75 + 0.12 * Math.sin(t * 8), turn: 0, wrist: 0, curl: 0.12, hold: 1 },
    spine: [0, 0, 0.03], head: [-0.03, 0, 0.05],
  }),
  /** The Triton sign held up high. `Person` shapes the hand. */
  trident: (t) => ({
    right: { flex: 2.75, out: 0.12, twist: 0, elbow: 0.42 + 0.03 * Math.sin(t * 2.1), turn: 1.35, wrist: 0, curl: 0.02, hold: 1 },
    spine: [-0.03, 0, 0.03], head: [-0.05, 0, 0],
  }),
  cheer: (t) => {
    const pump = Math.sin(t * 7) * 0.14;
    return {
      right: { flex: 2.7 + pump, out: 0.26, twist: 0, elbow: 0.5 - pump, curl: 1.2, hold: 1 },
      left: { flex: 2.6 - pump, out: 0.3, twist: 0, elbow: 0.6 + pump, curl: 1.2, hold: 1 },
      spine: [-0.08, 0, 0], head: [-0.2, 0, 0],
    };
  },
  think: () => ({
    right: { flex: 0.72, out: -0.02, twist: 0.36, elbow: 2.34, turn: 0.3, wrist: 0.3, curl: 0.95, hold: 1 },
    left: { flex: 0.35, out: 0.02, twist: 1.05, elbow: 1.5, turn: 0.2, curl: 0.5, hold: 1 },
    head: [0.1, 0.1, 0.05],
  }),
  crossed: () => ({
    right: { flex: 0.5, out: 0.02, twist: 1.12, elbow: 1.66, turn: 0.1, curl: 0.5, hold: 1 },
    left: { flex: 0.36, out: 0.02, twist: 1.12, elbow: 1.72, turn: 0.1, curl: 0.5, hold: 1 },
    spine: [-0.03, 0, 0],
  }),
  lean: () => ({
    right: { flex: 0.5, out: 0.02, twist: 1.12, elbow: 1.66, turn: 0.1, curl: 0.5, hold: 1 },
    left: { flex: 0.36, out: 0.02, twist: 1.12, elbow: 1.72, turn: 0.1, curl: 0.5, hold: 1 },
    spine: [-0.13, 0, 0], head: [0.12, 0, 0],
  }),
  sit: () => ({
    right: { flex: 0.42, out: 0.12, twist: -0.26, elbow: 0.95, turn: 0.55, curl: 0.45, hold: 1 },
    left: { flex: 0.42, out: 0.12, twist: -0.26, elbow: 0.95, turn: 0.55, curl: 0.45, hold: 1 },
    spine: [0.12, 0, 0], head: [-0.03, 0, 0],
  }),
  sitPhone: () => ({
    right: { flex: 0.62, out: 0.06, twist: -0.12, elbow: 1.55, turn: 0.55, wrist: 0.12, curl: 0.62, hold: 1 },
    left: { flex: 0.42, out: 0.12, twist: -0.26, elbow: 0.95, turn: 0.55, curl: 0.45, hold: 1 },
    spine: [0.24, 0, 0], head: [0.36, -0.06, 0],
  }),
  straps: () => ({
    right: { flex: -0.22, out: 0.14, twist: -0.12, elbow: 2.3, turn: 0.4, curl: 1.15, hold: 0.94 },
    left: { flex: -0.22, out: 0.14, twist: -0.12, elbow: 2.3, turn: 0.4, curl: 1.15, hold: 0.94 },
  }),
  pocket: () => ({
    left: { flex: -0.1, out: 0.16, twist: 0.1, elbow: 0.5, turn: 0.1, curl: 0.5, hold: 0.85 },
  }),
  laptop: (t) => ({
    right: { flex: 0.42, out: 0.1, twist: 0.12, elbow: 1.32, turn: 0.85, wrist: 0.1, curl: 0.42 + 0.08 * Math.sin(t * 11), hold: 1 },
    left: { flex: 0.42, out: 0.1, twist: 0.12, elbow: 1.32, turn: 0.85, wrist: 0.1, curl: 0.42 + 0.08 * Math.sin(t * 9 + 1), hold: 1 },
    spine: [0.22, 0, 0], head: [0.24, 0, 0],
  }),
  dap: () => ({
    right: { flex: 0.95, out: 0.1, twist: 0.3, elbow: 0.85, turn: 0, curl: 0.5, hold: 1 },
    spine: [0.06, 0.12, 0],
  }),
  ride: (t) => ({
    right: { flex: 0.1, out: 0.62 + 0.05 * Math.sin(t * 2.1), twist: 0, elbow: 0.55, curl: 0.3, hold: 1 },
    left: { flex: 0.24, out: 0.58 + 0.05 * Math.sin(t * 1.7), twist: 0, elbow: 0.6, curl: 0.3, hold: 1 },
  }),
  scooter: () => ({ spine: [0.05, 0, 0], left: { curl: 1.2 }, right: { curl: 1.2 } }),
  bike: () => ({ spine: [0.42, 0, 0], head: [-0.34, 0, 0], left: { curl: 1.2 }, right: { curl: 1.2 } }),
  fly: (t) => ({
    right: { flex: 0.2, out: 0.5 + 0.04 * Math.sin(t * 5), twist: 0.2, elbow: 1.1, curl: 1.1, hold: 1 },
    left: { flex: 0.2, out: 0.5 + 0.04 * Math.sin(t * 5 + 1), twist: 0.2, elbow: 1.1, curl: 1.1, hold: 1 },
    spine: [0.1, 0, 0],
  }),
  /** Chest lifted off a surfboard, eyes ahead. The hands are placed by the rider. */
  paddle: () => ({ spine: [-0.62, 0, 0], head: [-0.42, 0, 0], left: { curl: 0.18, hold: 1 }, right: { curl: 0.18, hold: 1 } }),
  surf: (t) => ({
    left: { flex: 0.12, out: 1.12 + 0.10 * Math.sin(t * 2.3), twist: 0.1, elbow: 0.42, curl: 0.2, hold: 1 },
    right: { flex: 0.28, out: 0.86 + 0.12 * Math.sin(t * 1.9 + 1), twist: 0.2, elbow: 0.82, curl: 0.25, hold: 1 },
    spine: [0.24, 0.22, 0], head: [-0.05, 0.3, 0],
  }),
  /** A long board held against the right hip. */
  carry: () => ({ right: { flex: -0.06, out: 0.34, twist: 0.1, elbow: 0.62, turn: 0.2, curl: 0.95, hold: 1 }, spine: [0, 0, 0.05] }),
  point: () => ({ right: { flex: 1.35, out: 0.12, twist: 0, elbow: 0.12, curl: 0.55, hold: 1 }, spine: [0, 0.1, 0] }),
  /** Bent over something in the hands, which are placed by whoever plays the scene. */
  work: () => ({ spine: [0.26, 0, 0], head: [0.3, 0, 0], left: { curl: 0.55, hold: 1 }, right: { curl: 0.55, hold: 1 } }),
  /** Reaches up and to each side, then turns at the waist. */
  stretch: (t) => {
    const cycle = (t / 11) % 1, side = Math.sin(cycle * Math.PI * 4), up = cycle < 0.5;
    return up ? {
      right: { flex: 2.75, out: 0.1, twist: 0.3, elbow: 0.4, curl: 0.3, hold: 1 }, left: { flex: 2.75, out: 0.1, twist: 0.3, elbow: 0.4, curl: 0.3, hold: 1 },
      spine: [-0.05, 0, 0.34 * side],
    } : {
      right: { flex: 0.75, out: 0.75, twist: 0.5, elbow: 1.7, curl: 0.4, hold: 1 }, left: { flex: 0.75, out: 0.75, twist: 0.5, elbow: 1.7, curl: 0.4, hold: 1 },
      spine: [0.02, 0.6 * side, 0],
    };
  },
  /** Practises steering a paraglider: hands up at the brakes, pulled down in turn. */
  brakes: (t) => {
    const pull = (phase: number): ArmPose => {
      const down = Math.max(0, Math.sin(t * 1.15 + phase)) ** 1.5;
      return { flex: 2.35 - 1.5 * down, out: 0.42, twist: 0.1, elbow: 0.95 + 0.75 * down, curl: 1.15, hold: 1 };
    };
    return { left: pull(0), right: pull(Math.PI), spine: [0.1, 0.1 * Math.sin(t * 1.15), 0], head: [-0.22, 0, 0] };
  },
  /** A backhand throw, wound up across the body and let go. */
  windup: () => ({ right: { flex: 0.75, out: -0.1, twist: 1.25, elbow: 1.35, curl: 0.9, hold: 1 }, spine: [0.12, 0.55, 0], head: [0, 0, 0] }),
  release: () => ({ right: { flex: 1.15, out: 0.55, twist: 0, elbow: 0.15, curl: 0.2, hold: 1 }, left: { flex: -0.25, out: 0.3, elbow: 0.5, hold: 1 }, spine: [0.1, -0.35, 0] }),
};

/** Eight values per arm, three for the spine, three for the head. */
export const POSE_SIZE = 22;

export function writePose(out: Float32Array, name: PoseName, time: number, energy: number): void {
  const pose = POSES[name](time, energy);
  for (let i = 0; i < 8; i++) {
    const key = ARM[i];
    out[i] = pose.left?.[key] ?? HANG[key]!;
    out[8 + i] = pose.right?.[key] ?? HANG[key]!;
  }
  for (let i = 0; i < 3; i++) {
    out[16 + i] = pose.spine?.[i] ?? 0;
    out[19 + i] = pose.head?.[i] ?? 0;
  }
}
