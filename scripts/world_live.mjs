#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const startupTimeout = 120_000;

async function waitForTurn() {
  const lock = path.join(tmpdir(), 'ucsd-campus-page.lock');
  const unlock = () => { try { if (readFileSync(lock, 'utf8') === String(process.pid)) unlinkSync(lock); } catch { /* Already gone. */ } };
  for (;;) {
    try { writeFileSync(lock, String(process.pid), { flag: 'wx' }); process.once('exit', unlock); return unlock; } catch {
      let holder = 0;
      try { holder = Number(readFileSync(lock, 'utf8')); process.kill(holder, 0); } catch { if (holder) try { unlinkSync(lock); } catch { /* Somebody else was quicker. */ } }
      await delay(1500);
    }
  }
}

function chromeExecutable(explicit) {
  const candidates = explicit ? [explicit] : [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome',
  ];
  const executable = candidates.find((candidate) => candidate && existsSync(candidate));
  if (!executable) throw new Error('Chrome or Chromium not found. Set CHROME_PATH.');
  return executable;
}

function debugPort(process) {
  return new Promise((resolve, reject) => {
    let log = '';
    const timeout = setTimeout(() => finish(new Error('Chrome DevTools did not start.')), 30_000);
    const finish = (error, port) => {
      clearTimeout(timeout);
      process.off('error', finish);
      process.off('exit', exited);
      process.stderr.off('data', read);
      if (error) reject(error);
      else resolve(port);
    };
    const exited = (code, signal) => finish(new Error(`Chrome exited before DevTools started (${signal ?? code}).`));
    const read = (chunk) => {
      log = (log + chunk).slice(-8192);
      const address = log.match(/DevTools listening on (ws:\/\/[^\s]+)/)?.[1];
      if (address) finish(null, new URL(address).port);
    };
    process.on('error', finish);
    process.on('exit', exited);
    process.stderr.on('data', read);
  });
}

async function connectDevTools(url) {
  const socket = new WebSocket(url);
  const pending = new Map();
  let id = 0;
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    const command = pending.get(message.id);
    if (!command) return;
    command.finish(message.error ? new Error(message.error.message) : undefined, message.result);
  });
  socket.addEventListener('close', () => {
    for (const command of pending.values()) command.finish(new Error('Chrome DevTools disconnected.'));
  });
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.close();
      reject(new Error('Chrome DevTools connection timed out.'));
    }, 15_000);
    socket.addEventListener('open', () => {
      clearTimeout(timeout);
      resolve();
    }, { once: true });
    socket.addEventListener('error', () => {
      clearTimeout(timeout);
      reject(new Error('Could not connect to Chrome DevTools.'));
    }, { once: true });
  });
  return {
    send(method, params = {}, timeoutMs = Number(process.env.WORLD_LIVE_TIMEOUT_MS) || 40_000) {
      if (socket.readyState !== WebSocket.OPEN) throw new Error('Chrome DevTools disconnected.');
      return new Promise((resolve, reject) => {
        const key = ++id;
        const timer = setTimeout(() => finish(new Error(`${method} timed out.`)), timeoutMs);
        const finish = (error, result) => {
          clearTimeout(timer);
          pending.delete(key);
          if (error) reject(error);
          else resolve(result);
        };
        pending.set(key, { finish });
        socket.send(JSON.stringify({ id: key, method, params }));
      });
    },
    close: () => socket.close(),
  };
}

function validateClip(clip, width, height) {
  const { x, y, width: w, height: h } = clip;
  if (![x, y, w, h].every(Number.isFinite) || x < 0 || y < 0 || w <= 0 || h <= 0 ||
      x + w > width || y + h > height) {
    throw new Error('Screenshot clip must be inside the viewport.');
  }
  return { x, y, width: w, height: h, scale: 1 };
}

/**
 * Open one localhost Vite server and one Chrome tab for repeated inspection commands.
 * `page` can name another dev page, and `ready` the global that shows it has loaded.
 */
export async function openWorldSession({
  width = 1280, height = 800, browserPath, page: pagePath = '/?worldInspect=1', ready = 'ucsdWorld',
} = {}) {
  if (![width, height].every((n) => Number.isInteger(n) && n >= 320 && n <= 3840)) {
    throw new Error('The viewport width and height must be integers between 320 and 3840.');
  }
  // The campus takes some gigabytes, so scripts that load it wait for one another. The interior lab is small.
  const unlock = pagePath.includes('interior-lab') || process.env.CAMPUS_LOCK === '0' ? () => {} : await waitForTurn();
  const executable = chromeExecutable(browserPath);
  const workspace = await mkdtemp(path.join(tmpdir(), 'ucsd-world-live-'));
  let server, chrome, cdp;
  let preparedView;
  let closePromise;
  function close() {
    return closePromise ??= (async () => {
      cdp?.close();
      if (chrome?.pid && chrome.exitCode === null && chrome.signalCode === null) {
        let timer;
        try {
          await new Promise((resolve) => {
            chrome.once('exit', resolve);
            chrome.kill();
            timer = setTimeout(() => {
              chrome.kill('SIGKILL');
              resolve();
            }, 3000);
          });
        } finally {
          clearTimeout(timer);
        }
      }
      try {
        await server?.close();
      } finally {
        await rm(workspace, { recursive: true, force: true });
        unlock();
      }
    })();
  }

  try {
    server = await createServer({
      root, configFile: false, logLevel: 'error', cacheDir: path.join(workspace, 'vite'),
      server: { host: '127.0.0.1', port: 0, cors: false, hmr: false, watch: { ignored: ['**/map-agents/**', '**/data/raw/**', '**/dist/**'] } },
    });
    await server.listen();
    const { port } = server.httpServer.address();
    const url = `http://127.0.0.1:${port}${pagePath}`;
    const gl = process.platform === 'darwin'
      ? ['--use-gl=angle', '--use-angle=metal']
      : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
    chrome = spawn(executable, [
      '--headless=new', '--mute-audio', '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0',
      `--user-data-dir=${path.join(workspace, 'chrome')}`, '--disable-background-networking',
      '--no-first-run', '--no-default-browser-check', '--enable-webgl', '--ignore-gpu-blocklist',
      ...gl, 'about:blank',
    ], { stdio: ['ignore', 'ignore', 'pipe'] });
    const portCDP = await debugPort(chrome);
    chrome.stderr.resume();
    const res = await fetch(`http://127.0.0.1:${portCDP}/json/list`, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error('Could not list Chrome DevTools targets.');
    const page = (await res.json()).find((target) => target.type === 'page');
    if (!page) throw new Error('Chrome did not open an inspection tab.');
    cdp = await connectDevTools(page.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor: 1, mobile: false, screenWidth: width, screenHeight: height,
    });

    async function evaluate(expression, timeoutMs) {
      const result = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, timeoutMs);
      if (result.exceptionDetails) {
        throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
      }
      return result.result.value;
    }

    async function waitUntilReady() {
      const deadline = Date.now() + startupTimeout;
      while (Date.now() < deadline) {
        let status;
        try {
          status = await evaluate(`document.getElementById('app')?.dataset.worldInspectError ||
            (window.${ready} ? 'ready' : '')`, Math.max(1, deadline - Date.now()));
        } catch (error) {
          // Runtime.evaluate may race the destruction of the previous execution context on reload.
          if (!/execution context|navigation|inspected target/iu.test(error.message)) throw error;
        }
        if (status === 'ready') return;
        if (status) throw new Error(status);
        await delay(250);
      }
      throw new Error(`The inspection scene did not initialize in ${startupTimeout / 1000} seconds.`);
    }

    const invoke = (command) => evaluate(`window.ucsdWorld(${JSON.stringify(command)})`,
      command.op === 'lint' ? Number(process.env.WORLD_LIVE_TIMEOUT_MS) || 180_000 : undefined);
    await cdp.send('Page.navigate', { url });
    await waitUntilReady();

    async function run(command) {
      if (!command || typeof command.op !== 'string') throw new Error('A command needs an op string.');
      if (command.op === 'reload') {
        // Destroy the previous bridge before waiting so a stale scene never appears ready.
        await evaluate(`delete window.${ready}`);
        server.moduleGraph.invalidateAll();
        await cdp.send('Page.reload', { ignoreCache: true });
        await waitUntilReady();
        if (preparedView) await invoke({ op: 'cam', ...preparedView });
        return { ready: true };
      }
      if (command.op === 'shot') {
        const { out, clip, ...camera } = command;
        if (typeof out !== 'string' || !out.trim()) throw new Error('Screenshot requires an output file.');
        const crop = clip === undefined ? undefined : validateClip(clip, width, height);
        preparedView = await invoke(camera);
        await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))');
        const shot = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true, clip: crop });
        const filename = path.resolve(out);
        await writeFile(filename, Buffer.from(shot.data, 'base64'));
        return { file: filename, width: crop?.width ?? width, height: crop?.height ?? height, ...preparedView };
      }
      const result = await invoke(command);
      if (command.op === 'cam') preparedView = result;
      return result;
    }

    let queued = Promise.resolve();
    return {
      viewport: { width, height },
      request(command) {
        const execution = queued.then(() => run(command));
        queued = execution.catch(() => {});
        return execution;
      },
      evaluate,
      send: cdp.send,
      close,
    };
  } catch (error) {
    await close();
    throw error;
  }
}

async function runCli() {
  const [width, height] = process.argv.slice(2);
  if (width === '--help') {
    process.stdout.write('Usage: node scripts/world_live.mjs [width height]\nReads one JSON command per line on stdin. See docs/world-inspection.md.\n');
    return;
  }
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
  // Buffer non-interactive input while the campus is loading.
  const commands = input[Symbol.asyncIterator]();
  const shutdown = () => input.close();
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
  let session;
  try {
    session = await openWorldSession({
      width: width === undefined ? undefined : Number(width),
      height: height === undefined ? undefined : Number(height),
    });
    process.stdout.write(JSON.stringify({ ready: true, ...session.viewport }) + '\n');
    for await (const line of commands) {
      if (!line.trim()) continue;
      let command;
      try {
        command = JSON.parse(line);
        if (command?.op === 'quit') break;
        const result = await session.request(command);
        process.stdout.write(JSON.stringify({ id: command.id, ok: true, result }) + '\n');
      } catch (error) {
        process.stdout.write(JSON.stringify({ id: command?.id, ok: false, error: error.message }) + '\n');
      }
    }
  } finally {
    process.off('SIGINT', shutdown);
    process.off('SIGTERM', shutdown);
    input.close();
    await session?.close();
  }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  runCli().catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  });
}
