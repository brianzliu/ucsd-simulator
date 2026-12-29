/*
 * Builds the campus in Node, without a browser or a graphics card, for checks that need the solids and not the picture.
 * Canvases and pictures are blank stand-ins, so nothing here says how the campus looks.
 */
import { readFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));

/** Takes any call or property and answers with itself, or with what `known` holds. */
function blank(known = {}) {
  const self = new Proxy(function () {}, {
    get: (_, key) => key in known ? known[key] : key === Symbol.toPrimitive ? () => 0 : key === 'then' || typeof key === 'symbol' ? undefined : self,
    set: (_, key, value) => { known[key] = value; return true; },
    apply: () => self, construct: () => self,
  });
  return self;
}
function canvas(width = 300, height = 150) {
  const pixels = (_x, _y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
  const context = blank({ getImageData: pixels, createImageData: (w, h) => pixels(0, 0, w, h), measureText: (text) => ({ width: String(text).length * 10, actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 3 }) });
  const it = { width, height, style: {}, nodeName: 'CANVAS', addEventListener() {}, removeEventListener() {}, getContext: () => context, toDataURL: () => '' };
  context.canvas = it;
  return it;
}
class Picture {
  width = 4; height = 4; naturalWidth = 4; naturalHeight = 4; complete = true; heard = {};
  addEventListener(name, hear) { this.heard[name] = hear; }
  removeEventListener() {}
  set src(_) { queueMicrotask(() => { this.heard.load?.call(this); this.onload?.(); }); }
  decode() { return Promise.resolve(); }
}

function pretendBrowser() {
  const element = (name) => name === 'canvas' ? canvas() : name === 'img' ? new Picture() : blank({ style: {} });
  const online = globalThis.fetch;
  const stand = {
    window: globalThis, self: globalThis, Image: Picture, HTMLImageElement: Picture, HTMLCanvasElement: class {}, OffscreenCanvas: class { constructor(w, h) { return canvas(w, h); } },
    document: { createElement: element, createElementNS: (_, name) => element(name), fonts: { load: async () => [], ready: Promise.resolve() }, addEventListener() {}, documentElement: blank(), body: blank(), querySelector: () => null, getElementById: () => null },
    location: new URL('http://localhost/'), matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {}, removeEventListener() {},
    createImageBitmap: async () => ({ width: 4, height: 4, close() {} }), requestAnimationFrame: (next) => setTimeout(next, 0), devicePixelRatio: 1, innerWidth: 1280, innerHeight: 800,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    fetch: async (url, options) => {
      const name = typeof url === 'string' ? url : url.url ?? String(url);
      if (!name.startsWith('/') && !name.startsWith('http://localhost/')) return online(url, options);
      const file = decodeURIComponent(new URL(name, 'http://localhost/').pathname);
      return readFile(path.join(root, 'public', file)).then((data) => new Response(data), () => new Response('', { status: 404 }));
    },
    ProgressEvent: class {},
  };
  for (const [name, value] of Object.entries(stand)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
}

/** The finished world, with everything that `contents` exports from the same bundle. Paths there start at the root of the repository. */
export async function buildSolidWorld(contents = '') {
  pretendBrowser();
  const outfile = path.join(root, `.tmp_solids_${process.pid}.mjs`);
  await esbuild.build({
    stdin: {
      contents: `${contents}
        import { buildUcsdWorld } from './src/world/worldBuilder';
        import { createTextureSet } from './src/engine/textures';
        import { preloadCampusSurveyData } from './src/world/surveyDataLoader';
        import { loadSurveyMeshes } from './src/world/buildingMeshes/runtime';
        import { BUILDINGS as sites } from './src/world/campusData';
        import { preloadPeople } from './src/game/people/assets';
        export async function __build() {
          const [textures, , meshes] = await Promise.all([createTextureSet(), preloadCampusSurveyData(), loadSurveyMeshes(sites), preloadPeople()]);
          return buildUcsdWorld(textures, undefined, meshes);
        }`,
      resolveDir: root, loader: 'ts',
    },
    bundle: true, format: 'esm', platform: 'node', external: ['three'], outfile, logLevel: 'error',
    define: { 'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true', 'import.meta.env.BASE_URL': '"/"', 'import.meta.env.MODE': '"test"' },
  });
  try {
    const game = await import(pathToFileURL(outfile).href);
    return { game, world: await game.__build() };
  } finally { await unlink(outfile); }
}
