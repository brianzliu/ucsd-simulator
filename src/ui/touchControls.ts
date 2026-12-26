/**
 * Playing by touch, laid out like the phone games most students know: a stick that appears under the left thumb, looking
 * with the rest of the screen, a large round jump button under the right thumb and the ways of moving along the bottom.
 */
import type { FollowCameraController } from '../game/camera';
import type { StudentController } from '../game/player';
import type { LocomotionMode } from '../types/game';
import { sendKey } from './touch';
import './touch.css';

/** How far the stick travels from its middle, in page pixels. */
const REACH = 52;
/** Smallest push that counts, as a share of the reach. */
const DEAD = 0.16;
/** Share of the screen's width where a thumb takes the stick, and how far down that starts. */
const STICK_SIDE = 0.45;
const STICK_TOP = 0.35;

const FAST: Record<LocomotionMode, string> = { foot: 'Sprint', skateboard: 'Push', scooter: 'Boost', jetpack: 'Boost' };
const UP: Record<LocomotionMode, string> = { foot: 'Jump', skateboard: 'Ollie', scooter: 'Hop', jetpack: 'Up' };

const icon = (path: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const UP_ICON = icon('M5 14.5 12 7.5l7 7');
const DOWN_ICON = icon('M5 9.5l7 7 7-7');
const FAST_ICON = icon('M5 6l6 6-6 6M12.5 6l6 6-6 6');

/** The picture is what players see. The word is read out and names the button in checks. */
function face(button: HTMLButtonElement, word: string, picture: string): void {
  button.innerHTML = `${picture}<span>${word}</span>`;
}

export interface TouchGame {
  canvas: HTMLCanvasElement;
  /** Interface shown while playing. The controls hide together with it. */
  hud: HTMLElement;
  player: StudentController;
  camera: FollowCameraController;
}

export class TouchControls {
  private readonly stick = document.createElement('div');
  private readonly knob = document.createElement('i');
  private readonly actions = document.createElement('div');
  private readonly fast = document.createElement('button');
  private readonly up = document.createElement('button');
  private readonly down = document.createElement('button');
  private thumb: { id: number; x: number; y: number } | null = null;
  private readonly looking = new Map<number, { x: number; y: number }>();
  /** Keys held by a finger on a button or a prompt. */
  private readonly holding = new Map<number, string>();
  private sprint = false;
  private held = true;
  private riding = false;
  private mode: LocomotionMode | null = null;

  constructor(private readonly game: TouchGame) {
    this.stick.className = 'touch-stick';
    this.stick.setAttribute('aria-hidden', 'true');
    this.stick.append(this.knob);
    this.actions.className = 'touch-actions';
    for (const button of [this.fast, this.down, this.up]) button.type = 'button';
    face(this.down, 'Down', DOWN_ICON);
    this.down.className = 'sink';
    this.fast.className = 'fast';
    this.up.dataset.key = 'Space';
    this.down.dataset.key = 'KeyQ';
    this.up.className = 'main';
    this.actions.append(this.fast, this.up, this.down);
    game.hud.append(this.stick, this.actions);
    // A click comes only from the first finger down, and that one usually holds the stick.
    this.fast.addEventListener('pointerdown', () => this.setSprint(!this.sprint));

    const { canvas } = game;
    canvas.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointermove', this.onMove);
    for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, this.onUp);
    document.addEventListener('pointerdown', this.onPress);
    // Without this a finger also sends mouse events, selects text and opens the menu of a long press.
    canvas.addEventListener('touchstart', this.quiet, { passive: false });
    document.addEventListener('touchstart', this.quietKeys, { passive: false });
    document.addEventListener('contextmenu', this.quietKeys);
  }

  /**
   * Call every frame. `held` is true while a menu, conversation or card stops the game, and `riding` while the player
   * sits or looks through the phone, when the whole screen is for looking around.
   */
  update(held: boolean, riding: boolean): void {
    if (held !== this.held || riding !== this.riding) {
      this.held = held;
      this.riding = riding;
      this.game.hud.classList.toggle('riding', riding);
      this.letGo();
    }
    const { mode } = this.game.player.getState();
    if (mode === this.mode) return;
    this.mode = mode;
    face(this.fast, FAST[mode], FAST_ICON);
    face(this.up, UP[mode], UP_ICON);
    this.down.hidden = mode !== 'jetpack';
    this.setSprint(false);
  }

  private setSprint(on: boolean): void {
    this.sprint = on;
    this.fast.setAttribute('aria-pressed', String(on));
    this.game.player.setTouchSprint(on);
  }

  private letGo(): void {
    this.thumb = null;
    this.looking.clear();
    for (const code of this.holding.values()) sendKey(code, false);
    this.holding.clear();
    this.setSprint(false);
    this.drawStick(0, 0);
    this.game.player.steer(0, 0);
  }

  private readonly onDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' || this.held) return;
    const { clientX: x, clientY: y, pointerId: id } = event;
    if (!this.thumb && !this.riding && x < window.innerWidth * STICK_SIDE && y > window.innerHeight * STICK_TOP) {
      this.thumb = { id, x, y };
      this.drawStick(0, 0);
    } else if (this.looking.size < 2) this.looking.set(id, { x, y });
  };

  private readonly onMove = (event: PointerEvent): void => {
    const { clientX: x, clientY: y, pointerId: id } = event, { thumb } = this;
    if (thumb?.id === id) {
      const dx = x - thumb.x, dy = y - thumb.y, far = Math.hypot(dx, dy);
      // The stick comes along with a thumb that slides away, so turning back answers at once.
      const spare = Math.max(0, far - REACH) / (far || 1);
      thumb.x += dx * spare;
      thumb.y += dy * spare;
      const right = (x - thumb.x) / REACH, ahead = (thumb.y - y) / REACH;
      this.drawStick(right, ahead);
      const push = Math.hypot(right, ahead);
      this.game.player.steer(push < DEAD ? 0 : right, push < DEAD ? 0 : ahead);
      return;
    }
    const finger = this.looking.get(id);
    if (!finger) return;
    const other = [...this.looking].find(([key]) => key !== id)?.[1];
    if (other) {
      const before = Math.hypot(finger.x - other.x, finger.y - other.y), now = Math.hypot(x - other.x, y - other.y);
      if (before > 20 && now > 20) this.game.camera.zoom(before / now);
    } else this.game.camera.look(x - finger.x, y - finger.y);
    finger.x = x;
    finger.y = y;
  };

  private readonly onUp = (event: PointerEvent): void => {
    const { pointerId: id } = event, code = this.holding.get(id);
    // The same goes for the other buttons of the HUD, such as the ways of moving.
    if (this.thumb && this.thumb.id !== id && !event.isPrimary && event.type === 'pointerup') {
      (event.target as Element).closest<HTMLButtonElement>('.hud-root button:not(.touch-actions button)')?.click();
    }
    this.looking.delete(id);
    if (code) {
      this.holding.delete(id);
      sendKey(code, false);
    }
    if (this.thumb?.id !== id) return;
    this.thumb = null;
    this.drawStick(0, 0);
    this.game.player.steer(0, 0);
  };

  /** The key behind a touch button, or behind a prompt such as "[E] Talk to Maya". */
  private static keyOf(target: EventTarget | null): string | null {
    const button = (target as Element | null)?.closest?.<HTMLElement>('.touch-actions [data-key], .touch .key-prompt > span:has(kbd)');
    if (!button) return null;
    return button.dataset.key ?? `Key${button.querySelector('kbd')!.textContent}`;
  }

  private readonly onPress = (event: PointerEvent): void => {
    const code = TouchControls.keyOf(event.target);
    if (!code || event.pointerType === 'mouse') return;
    this.holding.set(event.pointerId, code);
    sendKey(code, true);
  };

  private readonly quiet = (event: Event): void => event.preventDefault();
  /** A prompt acts on touch. The click that would follow could land on whatever the prompt opened. */
  private readonly quietKeys = (event: Event): void => {
    if (TouchControls.keyOf(event.target)) event.preventDefault();
  };

  private drawStick(right: number, ahead: number): void {
    const { stick, knob, thumb } = this;
    stick.classList.toggle('held', thumb !== null);
    stick.style.translate = '';
    if (thumb) {
      const { offsetLeft, offsetTop, offsetWidth } = stick;
      stick.style.translate = `${thumb.x - offsetLeft - offsetWidth / 2}px ${thumb.y - offsetTop - offsetWidth / 2}px`;
    }
    knob.style.translate = `${right * REACH}px ${-ahead * REACH}px`;
  }

  dispose(): void {
    const { canvas } = this.game;
    this.letGo();
    canvas.removeEventListener('pointerdown', this.onDown);
    window.removeEventListener('pointermove', this.onMove);
    for (const type of ['pointerup', 'pointercancel'] as const) window.removeEventListener(type, this.onUp);
    document.removeEventListener('pointerdown', this.onPress);
    canvas.removeEventListener('touchstart', this.quiet);
    document.removeEventListener('touchstart', this.quietKeys);
    document.removeEventListener('contextmenu', this.quietKeys);
    this.stick.remove();
    this.actions.remove();
  }
}
