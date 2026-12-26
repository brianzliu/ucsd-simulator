/** Whether the player is using their fingers right now, and key presses made by touching the screen. */
import { handheld } from '../engine/device';

const PLAY_KEYS = /^(Key|Digit|Arrow|Space|Enter|Tab|Shift|Escape)/;
let touching = false;

export const isTouch = (): boolean => touching;

/** Styles follow the `touch` class of the page. */
function use(touch: boolean): void {
  touching = touch;
  document.documentElement.classList.toggle('touch', touch);
}

/** Starts from the kind of device, then follows whatever the player last used. Call once. */
export function watchInput(): void {
  use(handheld);
  window.addEventListener('pointerdown', (event) => use(event.pointerType !== 'mouse'), true);
  window.addEventListener('keydown', (event) => {
    // Touch buttons send keys too, and a phone's own keyboard is no reason to hide them.
    if (event.isTrusted && PLAY_KEYS.test(event.code) && !/^(INPUT|TEXTAREA|SELECT)$/.test((event.target as HTMLElement).tagName ?? '')) use(false);
  }, true);
  // Safari zooms the page on a pinch whatever the viewport says.
  document.addEventListener('gesturestart', (event) => event.preventDefault());
}

/**
 * Presses or lets go of a key for a touch button. The same handlers then answer in the same order as for a keyboard,
 * so a story step that claims [E] or rules out a door does so here as well.
 */
export function sendKey(code: string, down: boolean): void {
  document.body.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }));
}

export function tapKey(code: string): void {
  sendKey(code, true);
  sendKey(code, false);
}
