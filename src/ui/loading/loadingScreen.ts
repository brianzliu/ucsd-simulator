import type { BuildStage } from '../../world/worldBuilder';
import { letGo } from '../../engine/letGo';
import { explain, leave, type Trouble } from './trouble';
import type { Layer, ViewMessage } from './view.worker';

export type LoadingStage = 'download' | BuildStage | 'view';

/** `seconds` is how long the stage takes on a 2021 laptop; `until` is where it leaves the bar. */
const STAGES: Record<LoadingStage, { label: string; until: number; seconds: number; layers: Partial<Record<Layer, number>> }> = {
  download: { label: 'Fetching the campus map…', until: 0.3, seconds: 3, layers: { survey: 0.3 } },
  ground: { label: 'Shaping the ground…', until: 0.5, seconds: 5, layers: { survey: 1, ground: 1 } },
  paths: { label: 'Laying roads and paths…', until: 0.57, seconds: 1.4, layers: { paths: 1 } },
  buildings: { label: 'Putting up the buildings…', until: 0.64, seconds: 1.8, layers: { buildings: 1 } },
  landscape: { label: 'Setting out the courtyards…', until: 0.76, seconds: 3, layers: { trees: 0.4 } },
  plants: { label: 'Planting the trees…', until: 0.79, seconds: 0.6, layers: { trees: 0.5 } },
  details: { label: 'Placing lamps, benches and grass…', until: 0.94, seconds: 4.4, layers: { trees: 1 } },
  view: { label: 'Walking over to Geisel…', until: 1, seconds: 1.8, layers: { survey: 1, ground: 1, paths: 1, buildings: 1, trees: 1 } },
};

const element = document.getElementById('ucsd-loading');
const status = document.getElementById('ucsd-loading-status');
const amount = document.getElementById('ucsd-loading-amount');
const help = document.getElementById('ucsd-loading-help');
const retry = document.querySelector<HTMLButtonElement>('#ucsd-loading-retry');
const bar = document.getElementById('ucsd-loading-progress');
const fill = bar?.firstElementChild as HTMLElement | null | undefined;

let worker: Worker | null = null;
let stage: LoadingStage | null = null;
let began = 0;
let moved = 0;
let failed = false;
/** Timer that tells the player when nothing has arrived for a while. */
let stuck = 0;
/** How much slower than the laptop above this computer is, learnt from the ground stage. */
let pace = 1;

/** The transition runs outside the page's own thread, so the bar keeps moving while the world is built. */
function moveBar(to: number, seconds: number): void {
  if (!bar || !fill) return;
  fill.style.transitionDuration = `${seconds}s`;
  fill.style.transform = `scaleX(${to})`;
  bar.setAttribute('aria-valuenow', String(Math.round(to * 100)));
}
const post = (message: ViewMessage, transfer: Transferable[] = []) => worker?.postMessage(message, transfer);

/** After a failure the build stops at its next pause. Otherwise it would keep the page too busy to answer the button. */
const halt = (): Promise<never> => new Promise(() => {});

/** Gives the browser time to paint before the page is busy again. */
async function painted(): Promise<void> {
  if (failed) return halt();
  if (document.hidden) return;
  await new Promise<void>((resolve) => {
    const fallback = window.setTimeout(resolve, 100);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      window.clearTimeout(fallback);
      resolve();
    }));
  });
}

/**
 * Safari collects garbage once enough has been allocated since the last time, and by a computer's measure a phone has a lot
 * of room. Building the campus used to leave a gigabyte lying about. A large array that is given back at once, and whose
 * memory is never touched, counts as allocated and brings the collection forward.
 */
const SWEEP_BYTES = 256 * 2 ** 20;
function sweep(): void {
  if (!navigator.vendor.startsWith('Apple')) return;
  try { letGo(new Uint8Array(SWEEP_BYTES)); } catch { /* No room to pretend, so the browser is collecting anyway. */ }
}

/** Hands the thread back for a moment. Timers of a hidden tab are held to one a second, so there a message does it. */
export function rest(): Promise<void> {
  if (failed) return halt();
  sweep();
  return new Promise((resolve) => {
    if (!document.hidden) { window.setTimeout(resolve, 0); return; }
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => { port1.close(); resolve(); };
    port2.postMessage(null);
  });
}

function pixels() {
  const scale = Math.min(window.devicePixelRatio || 1, 1.5);
  return { width: Math.max(1, Math.round(window.innerWidth * scale)), height: Math.max(1, Math.round(window.innerHeight * scale)) };
}
const onResize = () => post(pixels());

/** Shows or takes away a line under the bar. */
function tell({ text, detail }: { text: string; detail?: string }): void {
  if (!help) return;
  help.textContent = text;
  help.hidden = !text;
  if (!detail) return;
  const small = document.createElement('small');
  small.textContent = detail;
  help.append(small);
}

/** Says so when the campus stops arriving. The download itself keeps trying. */
function watchDownload(): void {
  window.clearTimeout(stuck);
  if (failed || stage !== 'download') return;
  stuck = window.setTimeout(() => {
    if (failed || stage !== 'download') return;
    tell({ text: navigator.onLine ? 'Your connection is slow or has dropped. Still trying…' : 'You’re offline. The campus carries on loading when you’re connected again.' });
  }, navigator.onLine ? 8000 : 0);
}
for (const type of ['online', 'offline'] as const) window.addEventListener(type, watchDownload);

function showButton(label: string, press: () => void): void {
  if (!retry) return;
  retry.textContent = label;
  retry.hidden = false;
  retry.disabled = false;
  retry.onclick = press;
  retry.focus({ preventScroll: true });
}

function closeView(): void {
  window.removeEventListener('resize', onResize);
  worker?.terminate();
  worker = null;
}
/** Fetches the picture behind messages while there is a connection, since the message may be that there is none. */
export async function keepStill(): Promise<void> {
  try {
    const tall = matchMedia('(max-aspect-ratio: 1)').matches;
    const response = await fetch(`/images/geisel-${tall ? 'tall' : 'wide'}.webp`);
    if (response.ok) element?.style.setProperty('--still', `url(${URL.createObjectURL(await response.blob())})`);
  } catch { /* The plain colour does as well. */ }
}

/** Without the moving model, a still of Geisel stands behind the title. */
function showStill(): void {
  closeView();
  element?.querySelector('canvas')?.remove();
  element?.classList.add('still');
}

export const loading = {
  /** Clock time at which the camera set off for Geisel. The start screen carries this move on. */
  arrivedAt: 0,

  /** Starts the campus model on its own thread. */
  open(): void {
    if (!element) return;
    try {
      const canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      const surface = canvas.transferControlToOffscreen();
      worker = new Worker(new URL('./view.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => {
        if (data === 'frame') post({ seen: true });
        else if (data === 'drawn') canvas.classList.add('drawn');
        else showStill();
      };
      worker.onerror = (event) => { console.warn('Loading view stopped.', event.message); showStill(); };
      element.prepend(canvas);
      post({
        canvas: surface, ...pixels(), still: matchMedia('(prefers-reduced-motion: reduce)').matches,
        model: new URL('/data/loading_model.json.gz', location.href).href,
        // Every browser on an iPhone is Safari inside.
        paced: navigator.vendor.startsWith('Apple'),
      }, [surface]);
      window.addEventListener('resize', onResize);
    } catch {
      showStill();
    }
  },

  /** Names what comes next and shows it being built. Resolves once the browser has painted it. */
  async stage(next: LoadingStage): Promise<void> {
    if (failed) return halt();
    const now = performance.now();
    if (stage === 'ground') pace = Math.min(6, Math.max(0.4, (now - began) / 1000 / STAGES.ground.seconds));
    stage = next;
    began = now;
    const { label, until, seconds, layers } = STAGES[next];
    if (status) status.textContent = label;
    if (amount) amount.textContent = '';
    tell({ text: '' });
    watchDownload();
    const expected = seconds * pace;
    if (next === 'view') loading.arrivedAt = Date.now();
    post({ layers, seconds: expected, arrivedAt: loading.arrivedAt || undefined });
    if (next === 'download') moveBar(0.04, 1);
    else moveBar(until, expected);
    await painted();
  },

  /** Bytes of the campus data that have arrived. */
  downloaded(bytes: number, total: number): void {
    if (stage !== 'download' || failed) return;
    if (help && !help.hidden) tell({ text: '' });
    watchDownload();
    const done = bytes / total;
    if (amount) amount.textContent = `${Math.floor(bytes / 1e6)} of ${Math.ceil(total / 1e6)} MB`;
    // Parts arrive many times a second.
    const now = performance.now();
    if (done < 1 && now - moved < 200) return;
    moved = now;
    moveBar(0.04 + (STAGES.download.until - 0.04) * done, 0.4);
    post({ layers: { survey: 0.3 + 0.7 * done }, seconds: 1.2 });
  },

  /** Fades out over the finished game. */
  close(): void {
    if (failed || !element?.isConnected || element.classList.contains('done')) return;
    element.classList.add('done');
    window.setTimeout(() => { if (failed) return; closeView(); element.remove(); }, 1250);
  },

  /** Takes the screen away at once, for review pages. */
  remove(): void { closeView(); element?.remove(); },

  /** Asks before loading, for example after the browser closed the page. Resolves when the player agrees. */
  ask(title: string, text: string, label: string): Promise<void> {
    if (!element || !retry) return Promise.resolve();
    showStill();
    if (status) status.textContent = title;
    if (bar) bar.hidden = true;
    tell({ text });
    return new Promise((resolve) => showButton(label, () => {
      retry.hidden = true;
      if (bar) bar.hidden = false;
      tell({ text: '' });
      element.classList.remove('still');
      resolve();
    }));
  },

  /** Stops loading, says what went wrong and offers to start again. The first trouble is the one worth reading. */
  fail(trouble: Trouble): void {
    if (failed) return;
    failed = true;
    window.clearTimeout(stuck);
    if (element) {
      element.classList.remove('done');
      document.body.appendChild(element);
    }
    showStill();
    const { title, text, detail } = explain(trouble);
    if (status) status.textContent = title;
    if (amount) amount.textContent = '';
    if (bar) bar.hidden = true;
    tell({ text, detail });
    const again = () => {
      if (retry) { retry.disabled = true; retry.textContent = 'Reloading…'; }
      leave(() => {
        tell({ text: 'The browser isn’t answering. Close this tab and open the campus in a new one.' });
        showButton('Try again', again);
      });
    };
    showButton('Reload', again);
    if (!navigator.onLine) window.addEventListener('online', again, { once: true });
  },
};
