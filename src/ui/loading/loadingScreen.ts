import type { BuildStage } from '../../world/worldBuilder';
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
const bar = document.getElementById('ucsd-loading-progress');
const fill = bar?.firstElementChild as HTMLElement | null | undefined;

let worker: Worker | null = null;
let stage: LoadingStage | null = null;
let began = 0;
let moved = 0;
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

/** Gives the browser time to paint before the page is busy again. */
async function painted(): Promise<void> {
  if (document.hidden) return;
  await new Promise<void>((resolve) => {
    const fallback = window.setTimeout(resolve, 100);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      window.clearTimeout(fallback);
      resolve();
    }));
  });
}

/** Hands the thread back for a moment. Timers of a hidden tab are held to one a second, so there a message does it. */
export function rest(): Promise<void> {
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

function closeView(): void {
  window.removeEventListener('resize', onResize);
  worker?.terminate();
  worker = null;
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
    const now = performance.now();
    if (stage === 'ground') pace = Math.min(6, Math.max(0.4, (now - began) / 1000 / STAGES.ground.seconds));
    stage = next;
    began = now;
    const { label, until, seconds, layers } = STAGES[next];
    if (status) status.textContent = label;
    if (amount) amount.textContent = '';
    const expected = seconds * pace;
    if (next === 'view') loading.arrivedAt = Date.now();
    post({ layers, seconds: expected, arrivedAt: loading.arrivedAt || undefined });
    if (next === 'download') moveBar(0.04, 1);
    else moveBar(until, expected);
    await painted();
  },

  /** Bytes of the campus data that have arrived. */
  downloaded(bytes: number, total: number): void {
    if (stage !== 'download') return;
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
    if (!element?.isConnected || element.classList.contains('done')) return;
    element.classList.add('done');
    window.setTimeout(() => { closeView(); element.remove(); }, 1250);
  },

  /** Takes the screen away at once, for review pages. */
  remove(): void { closeView(); element?.remove(); },

  fail(message = 'The campus couldn’t load. Check your connection, then reload.'): void {
    if (element) {
      element.classList.remove('done');
      document.body.appendChild(element);
    }
    showStill();
    if (status) status.textContent = message;
    if (amount) amount.textContent = '';
    if (bar) bar.hidden = true;
    const retry = document.querySelector<HTMLButtonElement>('#ucsd-loading-retry');
    if (retry) {
      retry.hidden = false;
      retry.onclick = () => window.location.reload();
      retry.focus();
    }
  },
};
