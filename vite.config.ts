import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import { campusAssets, packAssets, PHONE_TEXTURES, PICTURES, type PackedAsset } from './build/packAssets';

const DATA_DIR = path.resolve('data');
const BUGS_FILE = path.join(DATA_DIR, 'bug_reports.json');
const SCREENSHOTS_DIR = path.join(DATA_DIR, 'bug_screenshots');

function readReports(): Array<Record<string, unknown>> {
  try {
    if (!fs.existsSync(BUGS_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(BUGS_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeReports(reports: Array<Record<string, unknown>>): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${BUGS_FILE}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(reports, null, 2) + '\n');
  fs.renameSync(tmp, BUGS_FILE);
}

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > 4 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? (JSON.parse(text) as Record<string, unknown>) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

function ucsdBugReportApiPlugin(): Plugin {
  const attachMiddleware = (middlewares: {
    use: (path: string, handler: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void;
  }) => {
    middlewares.use('/api/bug-reports', async (req, res, next) => {
      const urlPath = (req.url || '/').split('?')[0];
      try {
        if (req.method === 'GET' && (urlPath === '/' || urlPath === '')) {
          sendJson(res, 200, { reports: readReports() });
          return;
        }

        if (req.method === 'POST' && (urlPath === '/' || urlPath === '')) {
          const body = await readJsonBody(req);
          const reports = readReports();
          const nextNum =
            reports.reduce((max, r) => {
              const m = /^BUG-(\d+)$/.exec(String(r.id || ''));
              return m ? Math.max(max, Number(m[1])) : max;
            }, 0) + 1;
          const id = `BUG-${String(nextNum).padStart(4, '0')}`;
          const now = new Date().toISOString();

          let screenshotUrl: string | undefined;
          if (typeof body.screenshotDataUrl === 'string' && body.screenshotDataUrl.startsWith('data:image/')) {
            const match = /^data:image\/(png|jpeg|webp);base64,(.+)$/.exec(body.screenshotDataUrl);
            if (match) {
              fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
              const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
              const fileName = `${id}.${ext}`;
              fs.writeFileSync(path.join(SCREENSHOTS_DIR, fileName), Buffer.from(match[2], 'base64'));
              screenshotUrl = `/data/bug_screenshots/${fileName}`;
            }
          }

          const report = {
            id,
            createdAt: now,
            updatedAt: now,
            status: 'open',
            category: String(body.category || 'other'),
            severity: String(body.severity || 'medium'),
            title: String(body.title || 'Map Bug Report').slice(0, 140),
            description: String(body.description || '').slice(0, 2000),
            worldCoord: body.worldCoord,
            geoCoord: body.geoCoord,
            districtId: body.districtId ?? null,
            nearestBuildingId: body.nearestBuildingId ?? undefined,
            nearestBuildingName: body.nearestBuildingName ?? undefined,
            nearestTreeSpecies: body.nearestTreeSpecies ?? undefined,
            cameraPose: body.cameraPose ?? undefined,
            screenshotUrl,
          };
          reports.unshift(report);
          writeReports(reports);
          sendJson(res, 201, { report });
          return;
        }

        if (req.method === 'PATCH' && urlPath.length > 1) {
          const id = decodeURIComponent(urlPath.slice(1));
          const body = await readJsonBody(req);
          const reports = readReports();
          const idx = reports.findIndex((r) => r.id === id);
          if (idx === -1) {
            sendJson(res, 404, { error: `Bug report ${id} not found` });
            return;
          }
          const updated = {
            ...reports[idx],
            ...(body.status !== undefined ? { status: body.status } : {}),
            ...(body.assignedAgent !== undefined ? { assignedAgent: body.assignedAgent } : {}),
            ...(body.fixNotes !== undefined ? { fixNotes: body.fixNotes } : {}),
            ...(body.shippedCommit !== undefined ? { shippedCommit: body.shippedCommit } : {}),
            updatedAt: new Date().toISOString(),
          };
          reports[idx] = updated;
          writeReports(reports);
          sendJson(res, 200, { report: updated });
          return;
        }

        next();
      } catch (err) {
        sendJson(res, 400, { error: err instanceof Error ? err.message : String(err) });
      }
    });
  };

  return {
    name: 'ucsd-bug-report-api',
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    },
  };
}

/**
 * Tells the loading screen how much there is to download. The finished site gets packed copies of the campus data, less than
 * half the size of the originals, in place of them, and only the building meshes in use.
 */
function campusAssetsPlugin(): Plugin {
  const folder = path.resolve('public');
  let output = '';
  let packed: PackedAsset[] = [];
  return {
    name: 'ucsd-campus-assets',
    async config(_, { command, isPreview }) {
      if (isPreview) return undefined;
      const assets: typeof __CAMPUS_ASSETS__ = {};
      const plain = (url: string) => { const bytes = fs.statSync(path.join(folder, url)).size; assets[url] = { bytes, size: bytes }; };
      PICTURES.forEach((url) => { plain(url); assets[url].only = 'computer'; });
      if (command === 'build') {
        packed = await packAssets(folder, path.resolve('node_modules/.cache/ucsd-campus-assets'));
        for (const { url, file, bytes, size } of packed) assets[url] = { bytes: bytes.length, size, packed: file };
      } else campusAssets(folder).forEach(plain);
      for (const url of PHONE_TEXTURES) assets[url].only = 'phone';
      return { define: { __CAMPUS_ASSETS__: JSON.stringify(assets) } };
    },
    configResolved(config) { output = path.resolve(config.root, config.build.outDir); },
    closeBundle() {
      if (packed.length === 0) return;
      for (const { url, file, bytes } of packed) {
        fs.writeFileSync(path.join(output, file), bytes);
        fs.rmSync(path.join(output, url));
      }
      const meshes = path.join(output, 'building-meshes');
      for (const file of fs.readdirSync(meshes).filter((name) => name.endsWith('.glb'))) fs.rmSync(path.join(meshes, file));
    },
    /** Does what vercel.json does on the live site. */
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        if ((req.url ?? '').split('?')[0].endsWith('.br')) {
          res.setHeader('Content-Encoding', 'br');
          res.setHeader('Content-Type', 'application/octet-stream');
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [ucsdBugReportApiPlugin(), campusAssetsPlugin()],
  server: {
    port: 5173,
    host: true,
    // Research folders hold tens of thousands of files. Watching them kept several cores busy.
    watch: { ignored: ['**/map-agents/**', '**/data/raw/**', '**/dist/**'] },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
