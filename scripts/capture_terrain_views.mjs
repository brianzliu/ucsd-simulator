// Capture headless-Chrome screenshots of the live simulator from explicit cameras.
//
//   node scripts/capture_terrain_views.mjs <out-dir> <id>=<x,y,z,tx,ty,tz>[@fov] ...
//
// Camera numbers are world metres (see AGENTS.md). Use `scripts/terrain_sculpt.mjs probe x z` to
// get the ground height first. Example, eye-height view over Library Walk:
//   node scripts/capture_terrain_views.mjs /tmp/ground walk=0,3.6,100,0,2,30@60
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { createServer } from 'vite';

const exec = promisify(execFile);
const [outDir, ...views] = process.argv.slice(2);
if (!outDir || !views.length) {
  console.error('usage: capture_terrain_views.mjs <out-dir> <id>=<x,y,z,tx,ty,tz>[@fov] ...');
  process.exit(2);
}
fs.mkdirSync(outDir, { recursive: true });

const browser = [
  process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome',
].find((candidate) => candidate && fs.existsSync(candidate));
if (!browser) throw new Error('Chromium not found. Set CHROME_PATH.');

const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ucsd-terrain-vite-'));
const server = await createServer({
  root: process.cwd(), cacheDir, configFile: false, logLevel: 'silent',
  server: { host: '127.0.0.1', port: 0, cors: false, hmr: false, watch: null },
});
await server.listen();
const port = server.httpServer.address().port;
const glFlags = process.platform === 'darwin'
  ? ['--use-gl=angle', '--use-angle=metal']
  : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

let failed = 0;
for (const spec of views) {
  const [id, rest] = spec.split('=');
  const [camera, fov = '55'] = rest.split('@');
  const file = path.join(outDir, `${id}.png`);
  let captured = false;
  // The page occasionally finishes without rendering under CPU load; retry until it reports a frame.
  for (let attempt = 1; attempt <= 3 && !captured; attempt++) {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ucsd-terrain-chrome-'));
    try {
      const { stdout, stderr } = await exec(browser, [
        '--headless=new', '--mute-audio', '--disable-background-networking', '--no-first-run', '--no-default-browser-check',
        '--enable-webgl', '--ignore-gpu-blocklist', ...glFlags, `--user-data-dir=${profile}`,
        '--window-size=1280,800', `--virtual-time-budget=${process.env.CAPTURE_BUDGET ?? 90000}`, '--dump-dom', `--screenshot=${file}`,
        ...(process.env.CAPTURE_LOG ? ['--enable-logging=stderr', '--v=0'] : []),
        `http://127.0.0.1:${port}/?reviewCamera=${camera}&fov=${fov}`,
      ], { timeout: 240_000, maxBuffer: 8 * 1024 * 1024 });
      if (process.env.CAPTURE_LOG) {
        const lines = String(stderr).split('\n').filter((line) => /THREE|ERROR|Uncaught/.test(line));
        if (lines.length) console.log(lines.slice(0, 20).join('\n'));
      }
      captured = fs.existsSync(file) && fs.statSync(file).size >= 4096 && stdout.includes('data-building-review');
      if (captured) console.log(`${id}: ${file}`);
      else if (attempt === 3) console.log(`${id}: ${file} (no frame marker after 3 attempts; treat as unreliable)`);
    } catch (error) {
      if (attempt === 3) { failed++; console.error(`${id}: FAILED ${String(error.message).split('\n')[0]}`); }
    } finally {
      fs.rmSync(profile, { recursive: true, force: true });
    }
  }
}
await server.close();
fs.rmSync(cacheDir, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
