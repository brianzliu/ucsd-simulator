/**
 * Packs the campus data of the finished site: reorders it without loss (see src/engine/packFormat.ts) and compresses it with
 * Brotli. The host must send .br files with `Content-Encoding: br`, which vercel.json does.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, brotliDecompressSync, constants, gunzipSync, gzipSync } from 'node:zlib';
import { PACK_HEAD, PACK_SEGMENT, unpack } from '../src/engine/packFormat';

const brotli = promisify(brotliCompress);
/** Raise this when the packing below changes, so old results in the cache are not used. */
const VERSION = 1;

interface Range { start: number; size: number; width: number; lags: number[] }

function reorder(data: Buffer, width: number, lag: number): Buffer {
  const n = data.length / width, out = Buffer.alloc(data.length);
  const read = (i: number) => (width === 1 ? data[i] : width === 2 ? data.readUInt16LE(i * 2) : data.readUInt32LE(i * 4));
  for (let i = 0; i < n; i++) {
    const value = (lag > 0 && i >= lag ? read(i) - read(i - lag) : read(i)) >>> 0;
    for (let k = 0; k < width; k++) out[k * n + i] = (value >>> (8 * k)) & 255;
  }
  return out;
}

/** Where the numbers of a file are and which earlier number each one resembles. Everything else is stored as it is. */
function ranges(url: string, raw: Buffer, folder: string): Range[] {
  if (/ucsd_dem_/.test(url)) return [{ start: 32, size: raw.length - 32, width: 2, lags: [raw.readUInt32LE(20)] }];
  if (url === '/people/people.bin.gz') {
    const { people } = JSON.parse(fs.readFileSync(path.join(folder, 'people/people.json'), 'utf8')) as { people: Record<string, number>[] };
    return people.flatMap((p) => {
      const n = p.vertices, corners = (p.levels as unknown as number[]).reduce((a, b) => a + b, 0);
      return [
        { start: p.position, size: n * 6, width: 2, lags: [3] }, { start: p.normal, size: n * 3, width: 1, lags: [3] },
        { start: p.uv, size: n * 4, width: 2, lags: [2] }, { start: p.index, size: corners * 2, width: 2, lags: [3, 1] },
      ];
    });
  }
  if (url.endsWith('.glb')) {
    const json = raw.readUInt32LE(12), gltf = JSON.parse(raw.toString('utf8', 20, 20 + json)), bin = 28 + json;
    const seen = new Set<number>();
    return gltf.accessors.flatMap((a: { bufferView?: number; componentType: number; type: string }) => {
      if (a.bufferView === undefined || seen.has(a.bufferView)) return [];
      seen.add(a.bufferView);
      const view = gltf.bufferViews[a.bufferView], width = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[a.componentType];
      const parts = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
      if (!width || !parts || view.byteStride) return [];
      return [{ start: bin + (view.byteOffset ?? 0), size: view.byteLength - (view.byteLength % width), width, lags: parts === 1 ? [0, 1, 3] : [0, parts] }];
    });
  }
  return [];
}

function pack(raw: Buffer, spans: Range[]): Buffer {
  const parts: { data: Buffer; width: number; lag: number }[] = [];
  let at = 0;
  const plain = (end: number) => { if (end > at) parts.push({ data: raw.subarray(at, end), width: 0, lag: 0 }); };
  for (const { start, size, width, lags } of spans.filter((s) => s.size > 0).sort((a, b) => a.start - b.start)) {
    if (start < at) throw new Error('Packed ranges overlap.');
    plain(start);
    const source = raw.subarray(start, start + size);
    let best = { data: source, width: 0, lag: 0 }, least = gzipSync(source).length;
    for (const lag of lags) {
      const data = reorder(source, width, lag), length = gzipSync(data).length;
      if (length < least) { best = { data, width, lag }; least = length; }
    }
    parts.push(best);
    at = start + size;
  }
  plain(raw.length);
  const head = Buffer.alloc(PACK_HEAD + parts.length * PACK_SEGMENT);
  head.write('UCPK', 0, 'latin1');
  head.writeUInt32LE(parts.length, 4);
  parts.forEach(({ data, width, lag }, i) => {
    head.writeUInt32LE(data.length, PACK_HEAD + i * PACK_SEGMENT);
    head.writeUInt32LE(width, PACK_HEAD + i * PACK_SEGMENT + 4);
    head.writeUInt32LE(lag, PACK_HEAD + i * PACK_SEGMENT + 8);
  });
  return Buffer.concat([head, ...parts.map(({ data }) => data)]);
}

export interface PackedAsset { url: string; file: string; bytes: Buffer; size: number }

/** Pictures the campus waits for. They are compressed already. */
export const PICTURES = [
  ...[0, 1, 2, 3, 4].flatMap((k) => [`/people/layers-${k}.webp`, `/people/layers-${k}-alpha.webp`]),
  ...['leaves', 'leaves_surface', 'bark', 'bark_surface'].map((name) => `/textures/plants/${name}.webp`),
];

/** What phones fetch in place of the pictures. Written by scripts/build_phone_textures.py. */
export const PHONE_TEXTURES = ['ground', 'bark', 'leaves', 'leaves_surface', 'people', 'splatmap', 'coast_cover', 'coast_relief'].map((name) => `/textures/phone/${name}.bin.gz`);

/** Every file the campus needs before it can be built, as URLs below `folder`. */
export function campusAssets(folder: string): string[] {
  const { buildings } = JSON.parse(fs.readFileSync(path.join(folder, 'building-meshes/index.json'), 'utf8')) as { buildings: { file: string }[] };
  return [
    '/data/ucsd_dem_1m.bin.gz', '/data/ucsd_dem_coast_north.bin.gz', '/data/ucsd_land_cover.bin.gz', '/data/ucsd_asphalt.bin.gz', '/data/ucsd_plants.bin.gz', '/data/ucsd_trees.json',
    '/people/people.json', '/people/people.bin.gz', '/people/beachwear.bin.gz', '/building-meshes/index.json',
    ...buildings.map(({ file }) => `/building-meshes/${file}`), ...PHONE_TEXTURES,
  ];
}

export async function packAssets(folder: string, cache: string): Promise<PackedAsset[]> {
  fs.mkdirSync(cache, { recursive: true });
  const packed = await Promise.all(campusAssets(folder).map(async (url) => {
    const source = fs.readFileSync(path.join(folder, url));
    const key = createHash('sha256').update(`${VERSION}${url}`).update(source);
    if (url === '/people/people.bin.gz') key.update(fs.readFileSync(path.join(folder, 'people/people.json')));
    const kept = path.join(cache, key.digest('hex'));
    const file = `${url.replace(/\.gz$/, '')}.br`;
    if (fs.existsSync(kept)) {
      const bytes = fs.readFileSync(kept);
      return { url, file, bytes, size: brotliDecompressSync(bytes).length };
    }
    const raw = url.endsWith('.gz') ? gunzipSync(source) : source;
    const data = pack(raw, ranges(url, raw, folder));
    const bytes = await brotli(data, { params: { [constants.BROTLI_PARAM_LGWIN]: 24, [constants.BROTLI_PARAM_SIZE_HINT]: data.length } });
    const back = brotliDecompressSync(bytes);
    if (!raw.equals(Buffer.from(unpack(back.buffer.slice(back.byteOffset, back.byteOffset + back.length) as ArrayBuffer)))) throw new Error(`${url} did not survive packing.`);
    fs.writeFileSync(`${kept}.tmp`, bytes);
    fs.renameSync(`${kept}.tmp`, kept);
    return { url, file, bytes, size: data.length };
  }));
  return packed;
}
