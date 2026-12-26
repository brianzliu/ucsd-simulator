/**
 * Fetches the files the campus is built from. A slow connection is given all the time it needs, but one that has gone quiet
 * is dropped and tried again, and the loading screen hears of every part that arrives.
 */
import { graphics } from './device';
import { inflate } from './packed';
import { letGo } from './letGo';
import { unpack } from './packFormat';

/** Set by vite.config.ts. Scripts that bundle parts of the game leave it out, and then files come as they are in `public`. */
const assets: typeof __CAMPUS_ASSETS__ = typeof __CAMPUS_ASSETS__ === 'undefined' ? {} : __CAMPUS_ASSETS__;
const total = () => Object.values(assets).reduce((sum, { bytes, only }) => sum + (only && (only === 'phone') !== graphics.packed ? 0 : bytes), 0);

/** Fewer at a time means that a dropped connection costs less finished work. */
const AT_ONCE = 8;
const ATTEMPTS = 5;
/** Seconds without a single byte for any file. */
const QUIET = 30;

const shares = new Map<string, number>();
let listener: (done: number, total: number) => void = () => {};

/** Hears how many bytes of the campus data have arrived. */
export function onDownload(hear: typeof listener): void { listener = hear; }

function arrived(url: string, share: number): void {
  if (!assets[url]) return;
  shares.set(url, Math.min(1, share));
  let done = 0;
  for (const [name, part] of shares) done += part * assets[name].bytes;
  listener(done, total());
}

const running = new Set<AbortController>();
const waiting: (() => void)[] = [];
let free = AT_ONCE;
let quiet = 0;
let watch = 0;

/** Counts ticks rather than reading the clock: building the campus blocks the page, and that is not the network's fault. */
function tick(): void {
  if (++quiet < QUIET) return;
  quiet = 0;
  for (const request of running) request.abort(new Error('The connection went quiet.'));
}

class Refused extends Error {}

async function attempt(url: string): Promise<Uint8Array<ArrayBuffer>> {
  const request = new AbortController();
  if (running.size === 0) { quiet = 0; watch = window.setInterval(tick, 1000); }
  running.add(request);
  try {
    const response = await fetch(assets[url]?.packed ?? url, { signal: request.signal });
    if (!response.ok) {
      const message = `${url}: ${response.status}`;
      throw response.status >= 400 && response.status < 500 && response.status !== 408 && response.status !== 429 ? new Refused(message) : new Error(message);
    }
    quiet = 0;
    // The size is known beforehand, so the parts go where they belong instead of being held twice.
    let whole = new Uint8Array(assets[url]?.size ?? 1 << 16), size = 0;
    for (const reader = response.body!.getReader(); ;) {
      const { done, value } = await reader.read();
      if (done) break;
      quiet = 0;
      if (size + value.length > whole.length) {
        const wider = new Uint8Array(Math.max(whole.length * 2, size + value.length));
        wider.set(whole);
        letGo(whole);
        whole = wider;
      }
      whole.set(value, size);
      size += value.length;
      if (assets[url]) arrived(url, size / assets[url].size);
    }
    if (size === whole.length) return whole;
    const exact = whole.slice(0, size);
    letGo(whole);
    return exact;
  } finally {
    running.delete(request);
    if (running.size === 0) window.clearInterval(watch);
  }
}

async function download(url: string): Promise<ArrayBuffer> {
  if (free > 0) free--;
  else await new Promise<void>((resolve) => waiting.push(resolve));
  try {
    for (let tries = 1; ; tries++) {
      try {
        const { buffer } = await attempt(url);
        arrived(url, 1);
        return buffer;
      } catch (error) {
        if (error instanceof Refused || tries === ATTEMPTS) throw error;
        console.warn(`Trying ${url} again.`, error);
        arrived(url, 0);
        await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** tries));
      }
    }
  } finally {
    const next = waiting.shift();
    if (next) next(); else free++;
  }
}

/** The contents of a campus file, unpacked. Give the name it has in `public`. */
export async function fetchCampus(url: string): Promise<ArrayBuffer> {
  const data = await download(url);
  if (!assets[url]?.packed) return inflate(data);
  const plain = unpack(data);
  letGo(new Uint8Array(data));
  return plain;
}

export async function fetchCampusJson<T>(url: string): Promise<T> {
  return JSON.parse(new TextDecoder().decode(await fetchCampus(url))) as T;
}

/** A picture, with the same patience. */
export async function fetchImage(url: string): Promise<HTMLImageElement> {
  const address = URL.createObjectURL(new Blob([await download(url)]));
  try {
    const image = new Image();
    image.src = address;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(address);
  }
}

export const fetchBlob = async (url: string): Promise<Blob> => new Blob([await download(url)]);
