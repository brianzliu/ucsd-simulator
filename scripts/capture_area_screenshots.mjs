#!/usr/bin/env node
/**
 * Captures deterministic 12:30 sunlight screenshots (`render_aerial.png` & `render_oblique.png`)
 * for one or all 12 UCSD districts using local headless Chrome/Chromium against `vite preview`,
 * then runs `scripts/aerial_compare.py` to compare renders against NAIP aerial imagery.
 *
 * Usage:
 *   node scripts/capture_area_screenshots.mjs --area revelle
 *   node scripts/capture_area_screenshots.mjs --all
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { parseArgs } from 'node:util';
import { randomUUID } from 'node:crypto';

const { values: args } = parseArgs({
  options: {
    area: { type: 'string' },
    all: { type: 'boolean' },
    port: { type: 'string', default: '4179' },
  },
});

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
];

function findBrowser() {
  for (const p of CHROME_CANDIDATES) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Wait
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Preview server did not start on ${url}`);
}

function captureUrl(browserPath, url, outPng, viewId) {
  const pending = outPng + `.${randomUUID()}.png`;
  const tmpDir = fs.mkdtempSync('/tmp/ucsd-chrome-');
  try {
    const dom = execFileSync(
      browserPath,
      [
        '--headless=new', '--mute-audio',
        `--user-data-dir=${tmpDir}`,
        '--no-first-run',
        '--no-default-browser-check',
        '--enable-webgl',
        '--ignore-gpu-blocklist',
        '--use-gl=angle',
        ...(process.platform === 'darwin' ? ['--use-angle=metal'] :
          ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']),
        '--window-size=768,768',
        '--virtual-time-budget=25000',
        '--dump-dom',
        `--screenshot=${pending}`,
        url,
      ],
      { encoding: 'utf8', timeout: 150000, maxBuffer: 2 * 1024 * 1024 }
    );
    if (!dom.includes(`data-building-review="${viewId}"`) || !fs.existsSync(pending) ||
        fs.statSync(pending).size < 4096) {
      throw new Error(`The simulator did not finish rendering ${viewId}.`);
    }
    fs.renameSync(pending, outPng);
  } finally {
    fs.rmSync(pending, { force: true });
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function main() {
  const index = JSON.parse(fs.readFileSync('map-agents/areas/index.json', 'utf8'));
  const targetIds = args.all
    ? index.areas.map((a) => a.id)
    : args.area
      ? [args.area]
      : null;
  if (!targetIds) {
    console.error('Usage: node scripts/capture_area_screenshots.mjs --area <id> | --all');
    process.exit(1);
  }

  const browser = findBrowser();
  if (!browser) {
    console.warn('No headless Chrome/Chromium binary found; running offline aerial comparison.');
    for (const id of targetIds) {
      execFileSync('python3', ['scripts/aerial_compare.py', '--area', id], { stdio: 'inherit' });
    }
    return;
  }

  if (targetIds.some((id) => !index.areas.some((area) => area.id === id))) {
    throw new Error('Unknown area. See map-agents/areas/index.json for valid IDs.');
  }
  execFileSync('npm', ['run', 'build'], { stdio: 'inherit' });

  const port = Number(args.port);
  const server = spawn('npx', ['vite', 'preview', '--port', String(port), '--strictPort'], {
    stdio: 'inherit',
  });

  try {
    await waitForServer(`http://localhost:${port}/`);
    for (const id of targetIds) {
      const areaDir = path.resolve('map-agents/areas', id);
      const aerialPng = path.join(areaDir, 'render_aerial.png');
      const obliquePng = path.join(areaDir, 'render_oblique.png');
      captureUrl(browser, `http://localhost:${port}/?areaReview=${id}&view=aerial`, aerialPng, `area_${id}_aerial`);
      captureUrl(browser, `http://localhost:${port}/?areaReview=${id}&view=oblique`, obliquePng, `area_${id}_oblique`);
      console.log(`Captured ${id} aerial & oblique screenshots.`);
      execFileSync('python3', ['scripts/aerial_compare.py', '--area', id], { stdio: 'inherit' });
    }
  } finally {
    server.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
