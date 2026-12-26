/**
 * Flight paths off the gliderport, baked once into tables that repeat, so any moment can be looked up without a
 * simulation. A path is the pilot's hang point. The wing direction comes from the sideways pull the path needs,
 * passed through a swinging pendulum, which is why the canopy tips into a turn first and the pilot follows.
 */
export type Ground = (x: number, z: number) => number;

/** One moment: hang point, horizontal air heading, unit vector from the pilot to the canopy, how full the canopy is. */
export interface Moment {
  x: number; y: number; z: number;
  yaw: number;
  ux: number; uy: number; uz: number;
  fill: number;
  /** Turn rate, positive to the pilot's left. */
  turn: number;
  /** 1 while the feet are on the ground. */
  afoot: number;
}

export interface Track { period: number; at(t: number, out: Moment): void }

const DT = 0.1, G = 9.81, FIELDS = 10;
/** Onshore breeze that the pilots point into, metres per second towards the east. */
const WIND = 3.2;
/** Hang point above the feet of a standing pilot. */
export const HANG = 1.12;

const wrap = (i: number, n: number): number => ((i % n) + n) % n;
const ease = (t: number): number => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

export const moment = (): Moment => ({ x: 0, y: 0, z: 0, yaw: 0, ux: 0, uy: 1, uz: 0, fill: 1, turn: 0, afoot: 0 });

function smoothLoop(values: Float64Array, sigma: number): Float64Array {
  const n = values.length, reach = Math.ceil(sigma * 3), out = new Float64Array(n);
  let total = 0;
  const weight = Array.from({ length: reach * 2 + 1 }, (_, i) => { const w = Math.exp(-((i - reach) ** 2) / (2 * sigma * sigma)); total += w; return w; });
  for (let i = 0; i < n; i++) for (let k = -reach; k <= reach; k++) out[i] += values[wrap(i + k, n)] * weight[k + reach] / total;
  return out;
}

/** Fills in headings and wing directions for a closed path sampled every DT. `slope` is how the ground climbs downwind of the launch. */
function fly(x: Float64Array, y: Float64Array, z: Float64Array, fill?: Float64Array, afoot?: Float64Array, facing?: Float64Array, slope = 0): Track {
  const n = x.length, table = new Float32Array(n * FIELDS);
  const pull = [x, z].map((axis) => {
    const target = smoothLoop(Float64Array.from({ length: n }, (_, i) => (axis[wrap(i + 1, n)] - 2 * axis[i] + axis[wrap(i - 1, n)]) / (DT * DT * G)), 3);
    const out = new Float64Array(n);
    let q = 0, v = 0;
    // Two laps, so the swing at the end of the table meets its start.
    for (let i = 0; i < n * 2; i++) {
      v += ((target[wrap(i + 6, n)] - q) * 3.4 - 1.75 * v) * DT;
      q += v * DT;
      out[i % n] = q;
    }
    return out;
  });
  let yaw = 0;
  for (let i = 0; i < n; i++) {
    const vx = (x[wrap(i + 1, n)] - x[wrap(i - 1, n)]) / (2 * DT), vz = (z[wrap(i + 1, n)] - z[wrap(i - 1, n)]) / (2 * DT);
    const course = facing && afoot![i] ? facing[i] : Math.atan2(vx - WIND, vz);
    yaw = i ? yaw + Math.atan2(Math.sin(course - yaw), Math.cos(course - yaw)) : course;
    const f = fill ? fill[i] : 1;
    // A canopy on the ground lies downwind of the pilot, and swings overhead as it fills.
    const lie = (1 - ease(f)) * Math.PI / 2, level = 1 / Math.hypot(pull[0][i], 1, pull[1][i]);
    let ux = pull[0][i] * level * Math.cos(lie) - Math.sin(yaw) * Math.sin(lie);
    let uy = level * Math.cos(lie) + slope * Math.sin(lie), uz = pull[1][i] * level * Math.cos(lie) - Math.cos(yaw) * Math.sin(lie);
    const size = Math.hypot(ux, uy, uz);
    ux /= size; uy /= size; uz /= size;
    table.set([x[i], y[i], z[i], yaw, ux, uy, uz, f, 0, afoot ? afoot[i] : 0], i * FIELDS);
  }
  const lap = Math.round((yaw - table[3]) / (Math.PI * 2)) * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const next = table[wrap(i + 5, n) * FIELDS + 3] + (i + 5 >= n ? lap : 0), last = table[wrap(i - 5, n) * FIELDS + 3] - (i < 5 ? lap : 0);
    table[i * FIELDS + 8] = (next - last) / (10 * DT);
  }
  const period = n * DT;
  return {
    period,
    at(t, out) {
      const s = wrap(t, period) / DT, i = Math.min(n - 1, Math.floor(s)), u = s - i, a = i * FIELDS, b = wrap(i + 1, n) * FIELDS;
      const mix = (k: number): number => table[a + k] + (table[b + k] - table[a + k]) * u;
      out.x = mix(0); out.y = mix(1); out.z = mix(2);
      out.yaw = table[a + 3] + (table[b + 3] + (i === n - 1 ? lap : 0) - table[a + 3]) * u;
      out.ux = mix(4); out.uy = mix(5); out.uz = mix(6);
      out.fill = mix(7); out.turn = mix(8); out.afoot = table[a + 9];
    },
  };
}

export interface Beat {
  /** The two ends of the beat, on its landward side. */
  from: readonly [x: number, z: number];
  to: readonly [x: number, z: number];
  /** Turn radius. */
  radius: number;
  speed: number;
  /** Mean height of the hang point above the sea, and how far it wanders. */
  asl: number;
  swing: number;
  /** Ground kept below the pilot's feet. */
  clear?: number;
}

/** Long figure of eight along the cliff: every turn is made out over the sea, and each leg drifts back in to the lift. */
export function soaringTrack(beat: Beat, ground: Ground, sea: number): Track {
  const { from, to, radius, speed } = beat;
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]) / 2, ax = (to[0] - from[0]) / (2 * length), az = (to[1] - from[1]) / (2 * length);
  // Seaward side of the line, which runs roughly north to south.
  const side = az > 0 ? -1 : 1, ox = az * side, oz = -ax * side;
  const plan: [number, number][] = [];
  for (const way of [1, -1]) {
    for (let i = 0; i < 80; i++) { const t = i / 80; plan.push([way * length * (2 * t - 1), 2 * radius * (1 - ease(t))]); }
    for (let i = 0; i < 30; i++) { const a = i / 30 * Math.PI; plan.push([way * (length + radius * Math.sin(a)), radius * (1 - Math.cos(a))]); }
  }
  const world = plan.map(([s, d]) => [(from[0] + to[0]) / 2 + ax * s + ox * d, (from[1] + to[1]) / 2 + az * s + oz * d]);
  const run = [0];
  for (let i = 1; i <= world.length; i++) run.push(run[i - 1] + Math.hypot(world[i % world.length][0] - world[i - 1][0], world[i % world.length][1] - world[i - 1][1]));
  const n = Math.round(run[world.length] / speed / DT), x = new Float64Array(n), y = new Float64Array(n), z = new Float64Array(n);
  for (let i = 0, k = 0; i < n; i++) {
    const s = i / n * run[world.length];
    while (run[k + 1] < s) k++;
    const u = (s - run[k]) / (run[k + 1] - run[k]), a = world[k], b = world[(k + 1) % world.length];
    x[i] = a[0] + (b[0] - a[0]) * u; z[i] = a[1] + (b[1] - a[1]) * u;
  }
  const px = smoothLoop(x, 12), pz = smoothLoop(z, 12);
  for (let i = 0; i < n; i++) {
    const w = i / n * Math.PI * 2, wander = 0.55 * Math.sin(w + from[1]) + 0.3 * Math.sin(2 * w + 1.3) + 0.15 * Math.sin(5 * w + from[0]);
    y[i] = Math.max(sea + beat.asl + beat.swing * wander, ground(px[i], pz[i]) + (beat.clear ?? 14) + HANG);
  }
  return fly(px, smoothLoop(y, 14), pz);
}

/** Waypoint of a launch: plan position and height above the sea; no height means on foot. */
export type Waypoint = readonly [x: number, z: number, asl?: number];

/**
 * Lay out, inflate, run off the edge, soar, come round behind the lawn and land where it began.
 * Laps last `period` seconds. The first and last waypoints are the launch spot, and the ones without a height are run on foot.
 */
export function launchTrack(points: readonly Waypoint[], ground: Ground, sea: number, period: number, speed = 9.6): Track {
  const rich: { x: number; z: number; y: number; afoot: boolean }[] = [];
  const [tx, tz] = points[0], facing = Math.atan2(points[1][0] - tx, points[1][1] - tz);
  const height = ([x, z, asl]: Waypoint): number => asl === undefined ? ground(x, z) + HANG : asl + sea;
  const spline = (a: number, b: number, c: number, d: number, t: number): number =>
    0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i + 1 < points.length; i++) {
    const [p, q, r, s] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    for (let k = 0; k < 40; k++) {
      const t = k / 40;
      rich.push({ x: spline(p[0], q[0], r[0], s[0], t), z: spline(p[1], q[1], r[1], s[1], t),
        y: height(q) + (height(r) - height(q)) * ease(t), afoot: q[2] === undefined && r[2] === undefined });
    }
  }
  rich.push({ x: points.at(-1)![0], z: points.at(-1)![1], y: height(points.at(-1)!), afoot: true });
  const run = [0];
  for (let i = 1; i < rich.length; i++) run.push(run[i - 1] + Math.hypot(rich[i].x - rich[i - 1].x, rich[i].z - rich[i - 1].z));
  const whole = run.at(-1)!, lift = run[rich.findIndex((p) => !p.afoot)];
  const xs: number[] = [], ys: number[] = [], zs: number[] = [], fills: number[] = [], feet: number[] = [];
  const RISE = 3.4, DROP = 2.6;
  const rest = (seconds: number, fill: (t: number) => number): void => {
    for (let i = 0; i < seconds / DT; i++) { xs.push(tx); zs.push(tz); ys.push(ground(tx, tz) + HANG); fills.push(fill(i * DT)); feet.push(1); }
  };
  rest(RISE, (t) => t / RISE);
  for (let s = 0, k = 0; s < whole - 0.05;) {
    while (k + 2 < run.length && run[k + 1] < s) k++;
    const u = Math.min(1, (s - run[k]) / Math.max(run[k + 1] - run[k], 1e-6)), a = rich[k], b = rich[k + 1];
    const x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u, floor = ground(x, z) + HANG;
    const y = Math.max(a.y + (b.y - a.y) * u, floor), left = whole - s;
    xs.push(x); zs.push(z); ys.push(y); fills.push(1); feet.push(y - floor < 0.05 ? 1 : 0);
    // Runs up to flying speed, then flares off almost all of it over the last metres.
    s += Math.max(0.5, Math.min(1.2 + (6.4 - 1.2) * ease(s / lift) + (speed - 6.4) * ease((s - lift) / 30), 1.1 + (speed - 1.1) * ease(left / 26))) * DT;
  }
  rest(DROP, (t) => 1 - t / DROP);
  // The rest of the lap is spent on the lawn, with the canopy laid out for the next flight.
  rest(Math.max(4, period - xs.length * DT), () => 0);
  const smooth = (list: number[], sigma: number): Float64Array => smoothLoop(Float64Array.from(list), sigma);
  const x = smooth(xs, 4), z = smooth(zs, 4), y = smooth(ys, 5);
  for (let i = 0; i < y.length; i++) if (feet[i]) y[i] = ground(x[i], z[i]) + HANG;
  return fly(x, y, z, Float64Array.from(fills), Float64Array.from(feet), new Float64Array(xs.length).fill(facing), (ground(tx - Math.sin(facing) * 7.5, tz - Math.cos(facing) * 7.5) - ground(tx, tz)) / 7.5);
}
