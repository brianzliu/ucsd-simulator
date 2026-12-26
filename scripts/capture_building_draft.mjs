import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { createServer } from 'vite';

const exec = promisify(execFile);

export async function createDraftCapture(root, browserPath, stagedMeshes = new Map()) {
  const candidates = browserPath ? [browserPath] : [
    process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome',
  ];
  const browser = candidates.find((candidate) => candidate && fs.existsSync(candidate));
  if (!browser) throw new Error('Chromium not found. Set CHROME_PATH or pass --browser /path/to/chromium.');

  const token = randomUUID();
  let draft;
  let draftMesh;
  const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ucsd-building-vite-'));
  const server = await createServer({
    root, cacheDir, configFile: false, logLevel: 'silent',
    server: { host: '127.0.0.1', port: 0, cors: false, hmr: false, watch: null },
    plugins: [{
      name: 'building-draft-review',
      configureServer(vite) {
        vite.middlewares.use((request, response, next) => {
          const url = new URL(request.url, 'http://localhost');
          // Allow district reviews to stage several draft GLBs together
          // without replacing the published asset index on disk.
          if (stagedMeshes.size && url.pathname.startsWith('/building-meshes/')) {
            const file = url.pathname.slice('/building-meshes/'.length);
            if (file === 'index.json') {
              const published = JSON.parse(fs.readFileSync(path.join(root, 'public/building-meshes/index.json'), 'utf8'));
              const buildings = published.buildings.filter(({ id }) => !stagedMeshes.has(id));
              buildings.push(...Array.from(stagedMeshes.values(), ({ asset }) => asset));
              response.setHeader('Content-Type', 'application/json');
              response.setHeader('Cache-Control', 'no-store');
              return response.end(JSON.stringify({ ...published, buildings }));
            }
            const staged = Array.from(stagedMeshes.values()).find(({ asset }) => asset.file === file);
            if (staged) {
              response.setHeader('Content-Type', 'model/gltf-binary');
              response.setHeader('Cache-Control', 'no-store');
              return response.end(staged.bytes);
            }
          }
          const isMesh = url.pathname === '/__building-draft.glb';
          if (!isMesh && url.pathname !== '/__building-draft') return next();
          if (url.searchParams.get('token') !== token || !draft) {
            response.statusCode = 404;
            return response.end();
          }
          if (isMesh) {
            if (!draftMesh) {
              response.statusCode = 404;
              return response.end();
            }
            response.setHeader('Content-Type', 'model/gltf-binary');
            response.setHeader('Cache-Control', 'no-store');
            return response.end(draftMesh);
          }
          response.setHeader('Content-Type', 'application/json');
          response.setHeader('Cache-Control', 'no-store');
          response.end(JSON.stringify(draft));
        });
      },
    }],
  });
  try {
    await server.listen();
  } catch (error) {
    await server.close();
    fs.rmSync(cacheDir, { recursive: true, force: true });
    throw error;
  }
  const port = server.httpServer.address().port;

  return {
    refresh() { server.moduleGraph.invalidateAll(); },
    async capture(candidate, filename, meshBytes) {
      draft = candidate;
      draftMesh = meshBytes;
      const runProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'ucsd-building-chrome-'));
      try {
        const glFlags = process.platform === 'darwin'
          ? ['--use-gl=angle', '--use-angle=metal']
          : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
        const { stdout } = await exec(browser, [
          '--headless=new', '--mute-audio', '--disable-background-networking', '--no-first-run', '--no-default-browser-check',
          '--enable-webgl', '--ignore-gpu-blocklist', ...glFlags,
          `--user-data-dir=${runProfile}`, '--window-size=1024,768', '--virtual-time-budget=25000',
          '--dump-dom', `--screenshot=${filename}`, `http://127.0.0.1:${port}/?buildingDraft=${token}`,
        ], { timeout: 150_000, maxBuffer: 2 * 1024 * 1024 });
        if (!stdout.includes(`data-building-review="${candidate.view.id}"`) ||
            !fs.existsSync(filename) || fs.statSync(filename).size < 4096) {
          throw new Error(`The simulator did not finish rendering view "${candidate.view.id}".`);
        }
      } catch (error) {
        const hasPng = fs.existsSync(filename) && fs.statSync(filename).size >= 4096;
        const hasMarker = error.stdout && String(error.stdout).includes(`data-building-review="${candidate.view.id}"`);
        const isWatchdog = error.stderr && String(error.stderr).includes('Teardown watchdog');
        if (hasPng && (hasMarker || isWatchdog)) {
          return;
        }
        if (error.stderr) {
          throw new Error(`Chromium could not capture "${candidate.view.id}": ${error.stderr.trim().split('\n').at(-1)}`);
        }
        throw error;
      } finally {
        draft = undefined;
        draftMesh = undefined;
        fs.rmSync(runProfile, { recursive: true, force: true });
      }
    },
    async close() {
      await server.close();
      fs.rmSync(cacheDir, { recursive: true, force: true });
    },
  };
}
