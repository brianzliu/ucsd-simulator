/** What can go wrong while the campus loads, in words a player can use, and how the page starts again. */

export type Trouble = { kind: 'webgl' } | { kind: 'graphics' } | { kind: 'error'; error: unknown };

const MEMORY = /memory|allocation|array buffer|invalid (typed )?array length/i;
const NETWORK = /fetch|network|load failed|importing a module|dynamically imported|went quiet|: [45]\d\d$|connection/i;

export function explain(trouble: Trouble): { title: string; text: string; detail?: string } {
  if (trouble.kind === 'webgl') {
    return { title: 'This browser can’t draw the campus', text: 'WebGL 2 is missing or turned off. Update the browser, turn on hardware acceleration, or try another device.' };
  }
  if (trouble.kind === 'graphics') {
    return { title: 'The graphics stopped', text: 'The browser took the graphics away, usually because the device ran out of memory. Close other tabs and apps, then reload.' };
  }
  const { error } = trouble, detail = (error instanceof Error ? error.message || error.name : String(error)).slice(0, 160);
  if (!navigator.onLine) return { title: 'You’re offline', text: 'The campus reloads by itself when you’re connected again.' };
  if (MEMORY.test(detail)) return { title: 'Not enough memory', text: 'This device ran out of memory while building the campus. Close other tabs and apps, then reload.', detail };
  if (NETWORK.test(detail)) return { title: 'The campus couldn’t download', text: 'Part of the map didn’t arrive. Check your connection, then reload.', detail };
  return { title: 'The campus couldn’t load', text: 'Something broke while it was being built. Reload to try again.', detail };
}

const AGAIN = 'again';

/**
 * Opens the page afresh. A plain reload can bring back the same stale files, and Safari may ignore one after its graphics
 * have stopped, so this goes to a new address, which `arrive` tidies up. `stuck` runs if the page is still here afterwards.
 */
export function leave(stuck: () => void): void {
  const url = new URL(window.location.href);
  url.searchParams.set(AGAIN, Date.now().toString(36));
  // Lets the button show that it was pressed.
  window.setTimeout(() => window.location.replace(url), 50);
  window.setTimeout(() => window.location.reload(), 5000);
  window.setTimeout(stuck, 9000);
}

const OPEN = 'ucsd-open';

/**
 * Notes that the campus is open, and says whether the browser closed it last time without a goodbye. Phones do that when a
 * page uses too much memory, then load it again at once, which would go on for ever.
 */
export function arrive(): { closed: boolean } {
  const url = new URL(window.location.href);
  if (url.searchParams.has(AGAIN)) {
    url.searchParams.delete(AGAIN);
    window.history.replaceState(null, '', url);
  }
  try {
    const closed = sessionStorage.getItem(OPEN) !== null;
    // A page in the background may be closed at any time, and that is no trouble.
    const note = () => { if (document.hidden) sessionStorage.removeItem(OPEN); else sessionStorage.setItem(OPEN, '1'); };
    note();
    document.addEventListener('visibilitychange', note);
    window.addEventListener('pagehide', () => sessionStorage.removeItem(OPEN));
    return { closed };
  } catch {
    // Private windows may refuse storage.
    return { closed: false };
  }
}
