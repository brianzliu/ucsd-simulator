/** Quaternion and vector helpers on flat arrays, so posing a crowd allocates nothing. */
export type Flat = Float32Array | number[];

export function qMul(out: Flat, o: number, a: Flat, i: number, b: Flat, j: number): void {
  const ax = a[i], ay = a[i + 1], az = a[i + 2], aw = a[i + 3];
  const bx = b[j], by = b[j + 1], bz = b[j + 2], bw = b[j + 3];
  out[o] = ax * bw + aw * bx + ay * bz - az * by;
  out[o + 1] = ay * bw + aw * by + az * bx - ax * bz;
  out[o + 2] = az * bw + aw * bz + ax * by - ay * bx;
  out[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
}

export function qRotate(out: Flat, o: number, q: Flat, i: number, x: number, y: number, z: number): void {
  const qx = q[i], qy = q[i + 1], qz = q[i + 2], qw = q[i + 3];
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  out[o] = x + qw * tx + qy * tz - qz * ty;
  out[o + 1] = y + qw * ty + qz * tx - qx * tz;
  out[o + 2] = z + qw * tz + qx * ty - qy * tx;
}

/** Yaw about Y, then pitch about X, then roll about Z (applied to a vector in the order Z, X, Y). */
export function qEuler(out: Flat, o: number, pitch: number, yaw: number, roll: number): void {
  const cx = Math.cos(pitch / 2), sx = Math.sin(pitch / 2);
  const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2);
  const cz = Math.cos(roll / 2), sz = Math.sin(roll / 2);
  out[o] = sx * cy * cz + cx * sy * sz;
  out[o + 1] = cx * sy * cz - sx * cy * sz;
  out[o + 2] = cx * cy * sz - sx * sy * cz;
  out[o + 3] = cx * cy * cz + sx * sy * sz;
}

/** Shortest turn from one unit direction to another. */
export function qBetween(out: Flat, o: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number): void {
  let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
  const w = 1 + ax * bx + ay * by + az * bz;
  if (w < 1e-5) { x = 1; y = 0; z = 0; }
  const n = Math.hypot(x, y, z, w) || 1;
  out[o] = x / n; out[o + 1] = y / n; out[o + 2] = z / n; out[o + 3] = w / n;
}

/** A limb frame: local -Y runs along `d`, local X stays close to `h`. */
export function qLimb(out: Flat, o: number, dx: number, dy: number, dz: number, hx: number, hy: number, hz: number): void {
  const yx = -dx, yy = -dy, yz = -dz;
  const k = hx * yx + hy * yy + hz * yz;
  let xx = hx - yx * k, xy = hy - yy * k, xz = hz - yz * k;
  const n = Math.hypot(xx, xy, xz) || 1;
  xx /= n; xy /= n; xz /= n;
  const zx = xy * yz - xz * yy, zy = xz * yx - xx * yz, zz = xx * yy - xy * yx;
  const trace = xx + yy + zz;
  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1);
    out[o + 3] = 0.25 / s; out[o] = (yz - zy) * s; out[o + 1] = (zx - xz) * s; out[o + 2] = (xy - yx) * s;
  } else if (xx > yy && xx > zz) {
    const s = 2 * Math.sqrt(1 + xx - yy - zz);
    out[o + 3] = (yz - zy) / s; out[o] = 0.25 * s; out[o + 1] = (yx + xy) / s; out[o + 2] = (zx + xz) / s;
  } else if (yy > zz) {
    const s = 2 * Math.sqrt(1 + yy - xx - zz);
    out[o + 3] = (zx - xz) / s; out[o] = (yx + xy) / s; out[o + 1] = 0.25 * s; out[o + 2] = (zy + yz) / s;
  } else {
    const s = 2 * Math.sqrt(1 + zz - xx - yy);
    out[o + 3] = (xy - yx) / s; out[o] = (zx + xz) / s; out[o + 1] = (zy + yz) / s; out[o + 2] = 0.25 * s;
  }
}

export function qSlerpInto(out: Flat, o: number, b: Flat, j: number, t: number): void {
  let bx = b[j], by = b[j + 1], bz = b[j + 2], bw = b[j + 3];
  if (out[o] * bx + out[o + 1] * by + out[o + 2] * bz + out[o + 3] * bw < 0) { bx = -bx; by = -by; bz = -bz; bw = -bw; }
  const x = out[o] + (bx - out[o]) * t, y = out[o + 1] + (by - out[o + 1]) * t;
  const z = out[o + 2] + (bz - out[o + 2]) * t, w = out[o + 3] + (bw - out[o + 3]) * t;
  const n = Math.hypot(x, y, z, w) || 1;
  out[o] = x / n; out[o + 1] = y / n; out[o + 2] = z / n; out[o + 3] = w / n;
}

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smoothstep = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const wrapAngle = (a: number): number => {
  const t = (a + Math.PI) % (Math.PI * 2);
  return (t < 0 ? t + Math.PI * 2 : t) - Math.PI;
};
/** Frame-rate independent easing toward a target. */
export const damp = (from: number, to: number, rate: number, dt: number): number => to + (from - to) * Math.exp(-rate * dt);
