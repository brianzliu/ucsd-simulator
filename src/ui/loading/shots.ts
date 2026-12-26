export type Vec3 = [number, number, number];

/** A slow move around a point. `turn` is where the camera stands, in degrees: 0 south of the point, 90 east. */
export interface Shot { x: number; z: number; up?: number; away: [number, number]; turn: [number, number]; pitch: [number, number]; fov: number; /** Least height of the camera above the ground, 5 m if left out. */ low?: number }

export const SHOT_SECONDS = 4.2;
/** Seconds a new view takes to come in from the left. */
export const WIPE = 0.55;
/** Where the last move rests for people who asked for less motion. */
export const STILL_SECONDS = 9;
export const SHOTS: Shot[] = [
  // The whole campus from the south-west.
  { x: -60, z: 120, away: [1900, 1500], turn: [-38, -16], pitch: [36, 30], fov: 42 },
  // Straight down, like a map.
  { x: -60, z: 60, away: [1750, 1500], turn: [-6, 4], pitch: [87, 87], fov: 42 },
  // Marshall and Sixth, with the sea behind.
  { x: -330, z: 0, away: [620, 540], turn: [58, 82], pitch: [21, 17], fov: 45 },
  // The cliffs, from over the water.
  { x: -1020, z: -560, up: -40, away: [900, 780], turn: [-122, -100], pitch: [11, 9], fov: 45 },
  // Around Geisel.
  { x: 6, z: 2, up: 16, away: [270, 230], turn: [128, 176], pitch: [17, 13], fov: 45 },
  // The trolley bridge and Pepper Canyon.
  { x: 440, z: 330, up: 6, away: [560, 480], turn: [112, 84], pitch: [24, 19], fov: 45 },
  // Scripps Pier, looking up at the mesa.
  { x: -1480, z: 1430, up: 20, away: [820, 700], turn: [-62, -40], pitch: [15, 13], fov: 45 },
];
/** How the picture sits on the screen: field of view up and down, and the shift, in half-screens, clear of the title. */
export function lens(fov: number, aspect: number): { fov: number; shift: [number, number] } {
  // On a tall screen the field of view is kept across, not down.
  const wide = Math.min(1, Math.max(0.55, aspect / 1.2));
  return { fov: 2 * Math.atan(Math.tan(fov * Math.PI / 360) / wide) * 180 / Math.PI, shift: aspect > 1.1 ? [0.22, 0] : [0, -0.2] };
}

/**
 * Down Library Walk to Geisel. The loading screen starts this move and the start screen carries it on, so
 * it depends on nothing but the seconds since it began.
 */
export function arrival(seconds: number): { eye: Vec3; target: Vec3; fov: number } {
  const rush = Math.exp(-seconds / 0.9), drift = 1 - Math.exp(-seconds / 14);
  const away = 148 + 300 * rush - 34 * drift, turn = (9 * rush - 3 + 9 * drift) * Math.PI / 180, pitch = (9 + 14 * rush - 2 * drift) * Math.PI / 180;
  const target: Vec3 = [4, 15, 2];
  return {
    target, fov: 45,
    eye: [target[0] + away * Math.cos(pitch) * Math.sin(turn), target[1] + away * Math.sin(pitch), target[2] + away * Math.cos(pitch) * Math.cos(turn)],
  };
}

export function pose(shot: Shot, t: number, groundY: (x: number, z: number) => number): { eye: Vec3; target: Vec3; fov: number } {
  const at = ([from, to]: [number, number]) => from + (to - from) * t;
  const turn = at(shot.turn) * Math.PI / 180, pitch = at(shot.pitch) * Math.PI / 180, away = at(shot.away);
  const target: Vec3 = [shot.x, groundY(shot.x, shot.z) + (shot.up ?? 0), shot.z];
  const eye: Vec3 = [
    target[0] + away * Math.cos(pitch) * Math.sin(turn), target[1] + away * Math.sin(pitch), target[2] + away * Math.cos(pitch) * Math.cos(turn),
  ];
  eye[1] = Math.max(eye[1], groundY(eye[0], eye[2]) + (shot.low ?? 5));
  return { eye, target, fov: shot.fov };
}
