/**
 * Colours of a clear sky by single scattering plus a multiple-scattering estimate, on the CPU.
 *
 * Air, aerosol and ozone coefficients follow Bruneton and Hillaire. Distances are kilometres.
 * One table covers the whole dome for one sun height, and takes a millisecond or two to refill as the sun moves.
 */

type Rgb = [number, number, number];

const GROUND = 6360, TOP = 6460;
const RAYLEIGH: Rgb = [5.802e-3, 13.558e-3, 33.1e-3];
const OZONE: Rgb = [0.65e-3, 1.881e-3, 0.085e-3];
/** Coastal haze: a little more aerosol than clean continental air, and slightly blue-absorbing. */
const MIE: Rgb = [5.6e-3, 5.5e-3, 5.3e-3];
const MIE_EXTINCTION: Rgb = [6.2e-3, 6.3e-3, 6.6e-3];

const air = (h: number) => Math.exp(-h / 8);
const haze = (h: number) => Math.exp(-h / 1.2);
const ozone = (h: number) => Math.max(0, 1 - Math.abs(h - 25) / 15);

const DEPTH_H = 40, DEPTH_MU = 96;
/** Light left after crossing the air from height h toward a direction with vertical cosine mu. */
const depth = new Float32Array(DEPTH_H * DEPTH_MU * 3);
const heightAt = (i: number) => 100 * (i / (DEPTH_H - 1)) ** 2;
const muAt = (j: number) => { const t = j / (DEPTH_MU - 1) * 2 - 1; return Math.sign(t) * t * t; };

function toTop(h: number, mu: number): number {
  const r = GROUND + h;
  return -r * mu + Math.sqrt(Math.max(0, r * r * (mu * mu - 1) + TOP * TOP));
}

function hitsGround(h: number, mu: number): boolean {
  const r = GROUND + h;
  return mu < 0 && r * r * (mu * mu - 1) + GROUND * GROUND > 0;
}

for (let i = 0; i < DEPTH_H; i++) for (let j = 0; j < DEPTH_MU; j++) {
  const h = heightAt(i), r = GROUND + h;
  // Rays just below the horizon are followed as if they grazed it, so the table stays smooth there.
  const mu = Math.max(muAt(j), -Math.sqrt(Math.max(0, 1 - (GROUND / r) ** 2)) - 0.002);
  const length = toTop(h, mu), steps = 48;
  let a = 0, m = 0, o = 0, last = 0;
  for (let k = 1; k <= steps; k++) {
    const d = length * (k / steps) ** 2, mid = (d + last) / 2, step = d - last;
    last = d;
    const at = Math.max(0, Math.sqrt(r * r + mid * mid + 2 * r * mid * mu) - GROUND);
    a += air(at) * step; m += haze(at) * step; o += ozone(at) * step;
  }
  for (let c = 0; c < 3; c++) depth[(i * DEPTH_MU + j) * 3 + c] = RAYLEIGH[c] * a + MIE_EXTINCTION[c] * m + OZONE[c] * o;
}

/** Sunlight reaching height h, softened over the width of the sun as it crosses the horizon. */
export function sunlight(h: number, mu: number, out: Rgb): Rgb {
  const fi = Math.sqrt(Math.min(Math.max(h, 0), 99.9) / 100) * (DEPTH_H - 1), i = Math.min(Math.floor(fi), DEPTH_H - 2), u = fi - i;
  const fj = (Math.sign(mu) * Math.sqrt(Math.abs(mu)) + 1) / 2 * (DEPTH_MU - 1), j = Math.min(Math.max(Math.floor(fj), 0), DEPTH_MU - 2), v = fj - j;
  const dip = -Math.sqrt(1 - (GROUND / (GROUND + h)) ** 2);
  const t = Math.min(Math.max((mu - dip) / 0.0094 + 0.5, 0), 1), seen = t * t * (3 - 2 * t);
  for (let c = 0; c < 3; c++) {
    const a = (i * DEPTH_MU + j) * 3 + c, b = a + DEPTH_MU * 3;
    out[c] = seen === 0 ? 0 : seen * Math.exp(-((depth[a] * (1 - v) + depth[a + 3] * v) * (1 - u) + (depth[b] * (1 - v) + depth[b + 3] * v) * u));
  }
  return out;
}

const SOFT_H = 10, SOFT_MU = 40;
/** Light that has bounced more than once, per unit of scattering, by height and sun height. */
const soft = new Float32Array(SOFT_H * SOFT_MU * 3);
const softMu = (j: number) => -0.35 + 1.35 * (j / (SOFT_MU - 1)) ** 1.6;
const softHeight = (i: number) => 60 * (i / (SOFT_H - 1)) ** 2;

for (let i = 0; i < SOFT_H; i++) for (let j = 0; j < SOFT_MU; j++) {
  const h0 = softHeight(i) + 0.01, r = GROUND + h0, sunMu = softMu(j), sunFlat = Math.sqrt(1 - sunMu * sunMu);
  const light: Rgb = [0, 0, 0], back: Rgb = [0, 0, 0], s: Rgb = [0, 0, 0];
  const rays = 48;
  for (let n = 0; n < rays; n++) {
    const mu = 1 - (2 * n + 1) / rays, flat = Math.sqrt(1 - mu * mu), toward = flat * Math.cos(n * 2.399963);
    const ground = hitsGround(h0, mu);
    const length = ground ? -r * mu - Math.sqrt(r * r * (mu * mu - 1) + GROUND * GROUND) : toTop(h0, mu);
    const t: Rgb = [1, 1, 1];
    const steps = 14;
    let last = 0;
    for (let k = 1; k <= steps; k++) {
      const d = length * (k / steps) ** 2, mid = (d + last) / 2, step = d - last;
      last = d;
      const at = Math.sqrt(r * r + mid * mid + 2 * r * mid * mu), h = Math.max(0, at - GROUND);
      sunlight(h, (r * sunMu + mid * (mu * sunMu + toward * sunFlat)) / at, s);
      const da = air(h), dm = haze(h), dz = ozone(h);
      for (let c = 0; c < 3; c++) {
        const scatter = RAYLEIGH[c] * da + MIE[c] * dm, lost = RAYLEIGH[c] * da + MIE_EXTINCTION[c] * dm + OZONE[c] * dz;
        const kept = Math.exp(-lost * step), share = lost > 0 ? (1 - kept) / lost : step;
        light[c] += t[c] * scatter * s[c] * share / rays;
        back[c] += t[c] * scatter * share / rays;
        t[c] *= kept;
      }
    }
    if (ground) {
      sunlight(0, sunMu, s);
      for (let c = 0; c < 3; c++) light[c] += t[c] * s[c] * Math.max(0, sunMu) * 0.12 * 4 / rays;
    }
  }
  for (let c = 0; c < 3; c++) soft[(i * SOFT_MU + j) * 3 + c] = light[c] / (4 * Math.PI) / (1 - Math.min(back[c], 0.95));
}

function softLight(h: number, mu: number, out: Rgb): Rgb {
  const fi = Math.sqrt(Math.min(h, 59.9) / 60) * (SOFT_H - 1), i = Math.min(Math.floor(fi), SOFT_H - 2), u = fi - i;
  const fj = Math.max(0, (mu + 0.35) / 1.35) ** 0.625 * (SOFT_MU - 1), j = Math.min(Math.floor(fj), SOFT_MU - 2), v = Math.min(fj - j, 1);
  for (let c = 0; c < 3; c++) {
    const a = (i * SOFT_MU + j) * 3 + c, b = a + SOFT_MU * 3;
    out[c] = (soft[a] * (1 - v) + soft[a + 3] * v) * (1 - u) + (soft[b] * (1 - v) + soft[b + 3] * v) * u;
  }
  return out;
}

export const SKY_WIDTH = 24, SKY_HEIGHT = 48;
/** View height of a table row: rows crowd toward the horizon, where the colours change fastest. */
export const rowElevation = (row: number) => (row / (SKY_HEIGHT - 1)) ** 2 * Math.PI / 2;

/** One dome of colours. `air` already holds the Rayleigh phase; `haze` still needs the forward-scattering phase. */
export interface SkyTable {
  air: Float32Array;
  haze: Float32Array;
}

export function createSkyTable(): SkyTable {
  return { air: new Float32Array(SKY_WIDTH * SKY_HEIGHT * 4).fill(1), haze: new Float32Array(SKY_WIDTH * SKY_HEIGHT * 4).fill(1) };
}

/** Fills a table for a sun height in radians. Columns run from the sun's bearing (0) to the opposite one (pi). Give rows to fill only part of it. */
export function fillSkyTable(table: SkyTable, sunElevation: number, from = 0, to = SKY_HEIGHT): void {
  const sunMu = Math.sin(sunElevation), sunFlat = Math.cos(sunElevation);
  const s: Rgb = [0, 0, 0], m: Rgb = [0, 0, 0];
  const r = GROUND + 0.05, steps = 26;
  for (let row = from; row < to; row++) {
    const mu = Math.sin(rowElevation(row)), flat = Math.sqrt(1 - mu * mu), length = toTop(0.05, mu);
    for (let column = 0; column < SKY_WIDTH; column++) {
      const toward = flat * Math.cos(column / (SKY_WIDTH - 1) * Math.PI), cos = mu * sunMu + toward * sunFlat;
      const phase = 3 / (16 * Math.PI) * (1 + cos * cos);
      const t: Rgb = [1, 1, 1], a: Rgb = [0, 0, 0], z: Rgb = [0, 0, 0];
      let last = 0;
      for (let k = 1; k <= steps; k++) {
        const d = length * (k / steps) ** 2, mid = (d + last) / 2, step = d - last;
        last = d;
        const at = Math.sqrt(r * r + mid * mid + 2 * r * mid * mu), h = Math.max(0, at - GROUND);
        const mus = (r * sunMu + mid * cos) / at;
        sunlight(h, mus, s);
        softLight(h, mus, m);
        const da = air(h), dm = haze(h), dz = ozone(h);
        for (let c = 0; c < 3; c++) {
          const ray = RAYLEIGH[c] * da, mie = MIE[c] * dm, lost = ray + MIE_EXTINCTION[c] * dm + OZONE[c] * dz;
          const kept = Math.exp(-lost * step), share = t[c] * (lost > 0 ? (1 - kept) / lost : step);
          a[c] += (ray * phase * s[c] + (ray + mie) * m[c]) * share;
          z[c] += mie * s[c] * share;
          t[c] *= kept;
        }
      }
      const i = (row * SKY_WIDTH + column) * 4;
      for (let c = 0; c < 3; c++) { table.air[i + c] = a[c]; table.haze[i + c] = z[c]; }
    }
  }
}
