#!/usr/bin/env node
/**
 * Measures the footwork without a browser, on flat ground, stairs, kerbs and slopes.
 *
 *   node scripts/gait_bench.mjs measure [scene ...]            one line per scene
 *   node scripts/gait_bench.mjs cycle <scene>                  joint angles over the step cycle beside published norms
 *   node scripts/gait_bench.mjs trace <scene> --end 3 --seconds 0.5   every frame, left then right
 *   node scripts/gait_bench.mjs time [scene ...]               cost of one person
 *   node scripts/gait_bench.mjs film <out-dir> [scene ...]     contact sheets from the side and the front
 *
 * Add --id <person> to use another body, --body walker for the crowd's height easing, --fps 20 for slow frames.
 * Scenes are listed in src/dev/gaitScenes.ts.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));

/** The people files, read from disk. Pictures are left blank because only shapes matter here. */
async function loadBench() {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'gait-bench-'));
  const outfile = path.join(work, 'bench.mjs');
  await build({ stdin: { contents: `export * from './src/dev/gaitBench.ts'; export { SCENES } from './src/dev/gaitScenes.ts';`, resolveDir: root, loader: 'ts' },
    outfile, bundle: true, format: 'esm', platform: 'node', logLevel: 'error' });
  const fetchFile = globalThis.fetch;
  globalThis.fetch = async (url) => (String(url).startsWith('/') ? new Response(fs.readFileSync(path.join(root, 'public', String(url)))) : fetchFile(url));
  globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
  globalThis.OffscreenCanvas = class { getContext() { return { drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(4) }) }; } };
  const bench = await import(pathToFileURL(outfile).href);
  fs.rmSync(work, { recursive: true });
  await bench.preloadPeople();
  return bench;
}

/**
 * Level walking after Winter (1991) and Perry (1992); running after Novacheck (1998); stairs after Riener et al. (2002)
 * and Protopapadaki et al. (2007). Twenty bins from heel strike, degrees, rounded.
 */
const NORMS = {
  walk: { knee: [5, 11, 17, 19, 17, 13, 9, 6, 5, 6, 10, 18, 31, 47, 58, 60, 53, 38, 18, 5], hip: [26, 25, 23, 18, 12, 7, 2, -3, -7, -10, -11, -9, -3, 6, 15, 22, 26, 28, 28, 27], ankle: [-1, -5, -4, 0, 3, 5, 7, 8, 10, 10, 6, -4, -16, -17, -10, -3, 0, 1, 1, 0] },
  jog: { knee: [15, 25, 36, 42, 41, 34, 25, 18, 18, 28, 43, 60, 76, 87, 90, 85, 71, 50, 28, 15] },
  up: { knee: [62, 60, 53, 43, 33, 24, 17, 12, 10, 10, 12, 19, 35, 56, 77, 90, 94, 89, 77, 67], ankle: [12, 14, 14, 13, 11, 9, 8, 7, 5, 0, -8, -16, -14, -4, 5, 10, 13, 14, 13, 12] },
  down: { knee: [12, 19, 25, 27, 27, 28, 31, 36, 43, 52, 63, 75, 85, 91, 88, 74, 53, 31, 15, 11], ankle: [-22, -5, 8, 14, 17, 19, 21, 24, 28, 31, 32, 28, 18, 5, -6, -14, -19, -22, -24, -23] },
};

/** Draws triangles, given in centimetres on the page and lit by their slope, into a small picture. */
class Picture {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.rgb = Buffer.alloc(w * h * 3, 236);
    this.depth = new Float32Array(w * h).fill(-Infinity);
  }
  triangle(a, b, c, colour) {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(area) < 1e-6) return;
    const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]))), x1 = Math.min(this.w - 1, Math.floor(Math.max(a[0], b[0], c[0])));
    const y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]))), y1 = Math.min(this.h - 1, Math.floor(Math.max(a[1], b[1], c[1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const u = ((b[0] - x) * (c[1] - y) - (c[0] - x) * (b[1] - y)) / area, v = ((c[0] - x) * (a[1] - y) - (a[0] - x) * (c[1] - y)) / area;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const d = u * a[2] + v * b[2] + (1 - u - v) * c[2], i = y * this.w + x;
      if (d <= this.depth[i]) continue;
      this.depth[i] = d;
      this.rgb[i * 3] = colour[0]; this.rgb[i * 3 + 1] = colour[1]; this.rgb[i * 3 + 2] = colour[2];
    }
  }
  png() {
    const chunk = (type, data) => {
      const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
      out.writeUInt32BE(data.length, 0);
      body.copy(out, 4);
      out.writeUInt32BE(zlib.crc32(body) >>> 0, body.length + 4);
      return out;
    };
    const head = Buffer.alloc(13);
    head.writeUInt32BE(this.w, 0); head.writeUInt32BE(this.h, 4);
    head[8] = 8; head[9] = 2;
    const rows = Buffer.alloc((this.w * 3 + 1) * this.h);
    for (let y = 0; y < this.h; y++) this.rgb.copy(rows, y * (this.w * 3 + 1) + 1, y * this.w * 3, (y + 1) * this.w * 3);
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
  }
}

const COLOURS = { 0: [214, 168, 140], 4: [60, 44, 36], 5: [72, 112, 170], 6: [230, 230, 230], 7: [70, 78, 100], 8: [240, 240, 240], 9: [96, 104, 116], 10: [96, 104, 116] };

/** Frames across, views down. The right leg is drawn darker so the legs can be told apart. */
function film(bench, scene, { frames = 12, seconds, end }) {
  const W = 190, H = 330, scale = 150, views = ['side', 'front'];
  const picture = new Picture(W * frames, H * views.length);
  const total = scene.path.reduce((n, leg) => n + leg[0], 0), stop = end ?? total;
  let shot = 0;
  bench.simulate(scene, (person, pose) => {
    if (shot >= frames || pose.t < stop - seconds + (seconds * shot) / frames) return;
    const { position, index, part } = bench.skin(person, 1), feet = pose.hips.y - 0.93;
    views.forEach((view, row) => {
      const cx = W * (shot + 0.5), cy = H * row + H - 24;
      const cos = Math.cos(pose.yaw), sin = Math.sin(pose.yaw);
      const at = (x, y, z) => {
        const dx = x - pose.x, dz = z - pose.z, across = dx * cos - dz * sin, ahead = dx * sin + dz * cos;
        return view === 'side' ? [cx + ahead * scale, cy - (y - feet) * scale, across] : [cx + across * scale, cy - (y - feet) * scale, ahead];
      };
      const inside = (p) => p[0] >= W * shot + 1 && p[0] < W * (shot + 1) - 1 && p[1] >= H * row && p[1] < H * (row + 1);
      for (let i = 0; i < index.length; i += 3) {
        const p = part[index[i]], colour = COLOURS[p];
        if (!colour) continue;
        const [a, b, c] = [0, 1, 2].map((k) => { const v = index[i + k] * 3; return at(position[v], position[v + 1], position[v + 2]); });
        if (!inside(a) || !inside(b) || !inside(c)) continue;
        const nx = (b[1] - a[1]) * (c[2] - a[2]) * scale - (b[2] - a[2]) * (c[1] - a[1]) * scale, ny = (b[2] - a[2]) * (c[0] - a[0]) * scale - (b[0] - a[0]) * (c[2] - a[2]) * scale;
        const nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), n = Math.hypot(nx, ny, nz) || 1;
        const middle = position[index[i] * 3] * cos - position[index[i] * 3 + 2] * sin - pose.x * cos + pose.z * sin;
        const light = (0.62 + 0.38 * Math.abs(nz / n)) * ((p === 7 || p === 8) && middle < 0 ? 0.62 : 1);
        picture.triangle(a, b, c, colour.map((v) => v * light));
      }
      // The ground along the line of travel. From the front, the tread under the body.
      for (let px = 0; px < W; px++) {
        const u = (px - W / 2) / scale;
        const x = view === 'side' ? pose.x + sin * u : pose.x + cos * u, z = view === 'side' ? pose.z + cos * u : pose.z - sin * u;
        const y = Math.round(cy - (bench.groundOf(scene)(x, z) - feet) * scale);
        for (let py = Math.max(H * row, y); py < H * (row + 1); py++) {
          const i = (py * picture.w + W * shot + px) * 3, d = picture.depth[py * picture.w + W * shot + px];
          if (view === 'front' && d > 0) continue;
          const shade = py === y ? 90 : 176;
          // Whatever shows below the ground line is a foot sunk into it.
          if (d > -Infinity && view === 'side' && py > y + 1) { picture.rgb[i] = 220; picture.rgb[i + 1] = 40; picture.rgb[i + 2] = 40; } else picture.rgb.fill(shade, i, i + 3);
        }
      }
    });
    shot++;
  });
  return picture.png();
}

const args = process.argv.slice(2);
const number = (name) => { const v = option(name); return v === undefined ? undefined : Number(v); };
const option = (name) => { const i = args.indexOf(`--${name}`); return i < 0 ? undefined : args.splice(i, 2)[1]; };
const extra = { id: option('id'), body: option('body'), fps: number('fps') };
const seconds = number('seconds') ?? 0, end = number('end');
const mode = args.shift() ?? 'measure';
const out = mode === 'film' ? args.shift() : null;
const bench = await loadBench();
const scenes = bench.SCENES.filter((s) => !args.length || args.includes(s.name)).map((s) => ({ ...s, ...Object.fromEntries(Object.entries(extra).filter(([, v]) => v !== undefined)) }));
if (!scenes.length) throw new Error(`No such scene. Choose from: ${bench.SCENES.map((s) => s.name).join(', ')}`);

if (mode === 'measure') {
  const rows = {};
  for (const scene of scenes) {
    const { hipsRise, ...report } = bench.measure(bench.simulate(scene), scene.settle, scene.fps);
    rows[scene.name] = { ...report, hipsRise: hipsRise.join(' to ') };
  }
  console.table(rows);
} else if (mode === 'time') {
  for (const scene of scenes) {
    bench.simulate(scene);
    const start = performance.now();
    let frames = 0;
    for (let i = 0; i < 12; i++) frames += bench.simulate(scene).frames.length;
    console.log(scene.name.padEnd(12), ((performance.now() - start) / frames * 1000).toFixed(1), 'microseconds a frame');
  }
} else if (mode === 'trace') {
  console.log('time   phase  down  knees        ankles       feet         heel ball toe left, right     hips    body  balls at z,y');
  for (const scene of scenes) console.log(bench.trace(bench.simulate(scene), end - (seconds || 1), end));
} else if (mode === 'cycle') {
  for (const scene of scenes) {
    const angles = bench.cycle(bench.simulate(scene), scene.settle), norm = NORMS[scene.name.split(' ')[0]] ?? {};
    console.log(scene.name);
    const line = (name, list) => console.log(name.padEnd(12), list.map((v) => String(Math.round(v)).padStart(4)).join(''));
    for (const [name, list] of Object.entries(angles)) {
      line(name, list);
      if (norm[name]) line('  norm', norm[name]);
    }
  }
} else {
  fs.mkdirSync(out, { recursive: true });
  for (const scene of scenes) {
    const report = bench.measure(bench.simulate(scene), scene.settle, scene.fps);
    const file = path.join(out, `${scene.name.replaceAll(' ', '_')}.png`);
    fs.writeFileSync(file, film(bench, scene, { seconds: seconds || (120 / Math.max(60, report.stepsPerMinute)) * 0.92, end }));
    console.log(file);
  }
}
