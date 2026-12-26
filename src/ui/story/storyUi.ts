import { CAST, TAPE_VOICES, type CastId } from '../../game/story/cast';
import type { StoryDirector } from '../../game/story/director';
import { clockText, type StoryEngine, type StoryEvent, type TrackerView } from '../../game/story/engine';
import { ACTS, STORY_TITLE } from '../../game/story/quests';
import type { ActId, Speaker } from '../../game/story/types';
import type { StudentState } from '../../types/game';
import type { ToastTone } from '../hud';
import { isTouch } from '../touch';
import { DialoguePanel } from './dialoguePanel';
import { Journal } from './journal';
import { reelsMarkup } from './reels';
import { createStoryDialog, escapeHtml } from './storyDialog';
import './story.css';

const ACT_CARD_SECONDS = 4.6;
const TIME_CARD_SECONDS = 1.9;
const CONFIRM = ['Enter', 'NumpadEnter', 'Space', 'KeyE'];

export interface StoryUiHooks {
  /** Called whenever the story starts or stops holding the game still. */
  onPauseChange(paused: boolean): void;
  /** The view through the phone camera is shown without the usual interface. */
  onCamera(up: boolean): void;
  isHudBusy(): boolean;
  toast(title: string, text: string, tone?: ToastTone): void;
  /** A picture of the current view, without the interface. */
  capture(): string | undefined;
  playerState(): StudentState;
  /** Turns the phone camera by keyboard. */
  turnCamera(yaw: number, pitch: number): void;
  sound(cue: 'act' | 'checkpoint' | 'failure' | 'shutter' | 'complete'): void;
  /** The nearest named building to where a side quest's giver stands. */
  near(questId: string): string;
}

function describe(engine: StoryEngine, who: Speaker): { name: string; role: string } {
  if (who === 'narrator') return { name: '', role: '' };
  if (who === 'you') return { name: 'You', role: '' };
  if (who === 'skip' || who === 'marina') return { name: TAPE_VOICES[who], role: '' };
  return engine.person(who);
}

const isCast = (who: Speaker): who is CastId => who in CAST;

/** Lines that name keys, for players without any. */
const TOUCH_LINES: Record<string, string> = {
  'Okay. Press 2, that’s the board. Hold Shift if you want to push.': 'Okay. Tap the board, down at the bottom. Then tap the two arrows if you want to go faster.',
};

/** Everything the story draws on screen, and the keys that drive it. */
export class StoryUi {
  readonly tracker = document.createElement('div');
  readonly journalButton = document.createElement('button');
  private readonly root = document.createElement('div');
  private readonly promptEl = document.createElement('div');
  private readonly barkEl = document.createElement('p');
  private readonly finderEl = document.createElement('div');
  private readonly photoEl = document.createElement('figure');
  private readonly cardEl = document.createElement('div');
  private readonly panel: DialoguePanel;
  private readonly journal: Journal;
  private readonly code: HTMLDialogElement;
  private readonly failed: HTMLDialogElement;
  private readonly ending: HTMLDialogElement;
  private card: { act?: ActId; title: string; note: string; when: string; seconds: number } | null = null;
  private barkSeconds = 0;
  private photoSeconds = 0;
  private lastTracker = '';
  private lastPrompt = '';
  private paused = false;
  private speaker: CastId | null = null;
  private readonly aiming = new Set<string>();

  constructor(parent: HTMLElement, private readonly director: StoryDirector, private readonly hooks: StoryUiHooks) {
    const { engine } = director;
    this.panel = new DialoguePanel(() => engine.advance(), (index) => engine.choose(index));
    this.journal = new Journal(director, hooks.near, () => hooks.playerState().gpa, () => this.syncPause());
    this.code = createStoryDialog('strait story-code', 'story-code-title', () => engine.cancelCode());
    this.failed = createStoryDialog('strait story-failed', 'story-failed-title', () => engine.retry());
    this.ending = createStoryDialog('story-ending', 'story-ending-title', () => engine.closeEnding());

    this.tracker.className = 'story-tracker';
    this.tracker.hidden = true;
    this.journalButton.type = 'button';
    this.journalButton.hidden = true;
    this.journalButton.innerHTML = 'Journal <kbd aria-hidden="true">J</kbd>';
    this.journalButton.setAttribute('aria-keyshortcuts', 'J');
    this.journalButton.addEventListener('click', () => {
      if (!this.isPaused()) this.journal.toggle();
    });

    this.root.className = 'story-root';
    this.root.hidden = true;
    this.promptEl.className = 'story-prompt key-prompt';
    this.barkEl.className = 'story-bark';
    this.barkEl.setAttribute('aria-live', 'polite');
    this.finderEl.className = 'story-finder';
    this.finderEl.innerHTML = '<i></i><p><span class="tape"></span></p>';
    this.photoEl.className = 'story-photo';
    this.photoEl.innerHTML = '<img alt="" /><figcaption></figcaption>';
    this.cardEl.className = 'story-card';
    this.cardEl.setAttribute('role', 'status');
    for (const element of [this.promptEl, this.barkEl, this.finderEl, this.photoEl, this.cardEl]) element.hidden = true;
    this.cardEl.addEventListener('click', () => this.dismissCard());
    this.root.append(this.finderEl, this.photoEl, this.barkEl, this.promptEl, this.panel.element, this.cardEl,
      this.journal.element, this.code, this.failed, this.ending);
    parent.append(this.root);
    this.wireDialogs();

    engine.onEvent((event) => this.react(event));
    window.addEventListener('keydown', this.onKeyDown, true);
    window.addEventListener('keyup', this.onKeyUp, true);
  }

  private wireDialogs(): void {
    const { engine } = this.director;
    this.code.addEventListener('submit', (event) => {
      event.preventDefault();
      const input = this.code.querySelector('input')!;
      if (!engine.submitCode(input.value)) input.select();
    });
    this.failed.addEventListener('click', (event) => {
      if ((event.target as Element).closest('button')) engine.retry();
    });
    this.ending.addEventListener('click', (event) => {
      const action = (event.target as Element).closest<HTMLElement>('button')?.dataset.do;
      if (action === 'close') engine.closeEnding();
      if (action === 'replay') this.director.replayChoice();
    });
  }

  /** Shows the story's interface once the player has left the start screen. */
  begin(): void {
    this.root.hidden = false;
    this.journalButton.hidden = false;
  }

  // ---- Events ----

  private react(event: StoryEvent): void {
    switch (event.type) {
      case 'act': {
        const { title, subtitle } = ACTS[event.act];
        this.card = { act: event.act, title, note: subtitle, when: '', seconds: ACT_CARD_SECONDS };
        this.hooks.sound('act');
        break;
      }
      case 'clock': {
        const when = [event.label, clockText(event.hour)].filter(Boolean).join(', ');
        if (this.card) this.card.when = when;
        else this.card = { title: event.label || 'Later', note: clockText(event.hour), when: '', seconds: TIME_CARD_SECONDS };
        break;
      }
      case 'await_trolley':
        this.card = { title: 'A few minutes later', note: 'The Blue Line is pulling in.', when: '', seconds: TIME_CARD_SECONDS };
        break;
      case 'quest_started':
        this.hooks.toast(event.quest.kind === 'side' ? 'Side quest' : 'New quest', event.quest.title);
        break;
      case 'quest_completed': {
        const { gpa = 0 } = event.quest.reward;
        this.hooks.toast('Quest finished', `${event.quest.title}${gpa ? `, and your GPA went up ${gpa.toFixed(2)}` : ''}`, 'good');
        this.hooks.sound('complete');
        break;
      }
      case 'bark': {
        const { name } = describe(this.director.engine, event.who);
        this.barkEl.innerHTML = `<span class="tape">${name ? `<strong>${escapeHtml(name)}</strong> ` : ''}${escapeHtml(event.text)}</span>`;
        this.barkSeconds = 2.4 + event.text.length * 0.055;
        break;
      }
      case 'photo':
        this.hooks.sound('shutter');
        this.showPhoto(event.good, event.text);
        break;
      case 'found':
      case 'gate':
        this.hooks.sound('checkpoint');
        break;
      case 'wrong_code':
      case 'failed':
        this.hooks.sound('failure');
        break;
      case 'ending':
        this.hooks.sound('act');
        break;
    }
  }

  private showPhoto(good: boolean, text: string): void {
    const image = this.photoEl.querySelector('img')!;
    const picture = this.hooks.capture();
    image.hidden = !picture;
    if (picture) image.src = picture;
    this.photoEl.querySelector('figcaption')!.textContent = good ? 'Got it.' : text;
    this.photoEl.classList.toggle('missed', !good);
    this.photoSeconds = good ? 3.2 : 4.2;
  }

  // ---- Keys ----

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (this.root.hidden || this.hooks.isHudBusy()) return;
    const { engine } = this.director;
    const open = this.dialogs().find((dialog) => dialog.open);
    if (open) {
      // A key pressed with nothing focused still belongs to the open panel.
      if (event.target instanceof Node && open.contains(event.target)) return;
      event.stopImmediatePropagation();
      open.querySelector<HTMLElement>('input, button')?.focus();
      return;
    }
    if (this.card) {
      event.stopImmediatePropagation();
      if (event.code !== 'Tab') event.preventDefault();
      if (!event.repeat && CONFIRM.includes(event.code)) this.dismissCard();
      return;
    }
    if (engine.phaseKind() === 'talk') {
      if (event.code === 'KeyM') return;
      event.stopImmediatePropagation();
      this.panel.handleKey(event);
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (engine.isCameraUp() && event.code.startsWith('Arrow')) {
      event.stopImmediatePropagation();
      event.preventDefault();
      this.aiming.add(event.code);
      return;
    }
    if (event.repeat) return;
    if (this.press(event.code)) event.stopImmediatePropagation();
  };

  private press(code: string): boolean {
    const { engine } = this.director;
    switch (code) {
      case 'KeyE': return engine.interact();
      case 'KeyV': return engine.toggleCamera();
      case 'KeyN': return engine.skipWait();
      case 'KeyJ':
        this.journal.toggle();
        return true;
      default: return false;
    }
  }

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.aiming.delete(event.code);
  };

  private dialogs(): HTMLDialogElement[] {
    return [this.journal.element, this.code, this.failed, this.ending];
  }

  private dismissCard(): void {
    // A moment's grace, so a key meant for the last conversation does not skip an act title.
    if (this.card && !this.cardEl.hidden && this.card.seconds < (this.card.act ? ACT_CARD_SECONDS : TIME_CARD_SECONDS) - 0.4) this.card = null;
  }

  // ---- Frame ----

  /** Whether the story is holding the game still: a card, a conversation or a panel. */
  isPaused(): boolean {
    return this.card !== null || this.director.engine.phaseKind() !== 'play' || this.journal.element.open;
  }

  /** The [E] prompt belongs to the story, so nearby passers-by should not also claim it. */
  ownsInteract(): boolean {
    return this.isPaused() || this.director.engine.isCameraUp() || this.director.engine.prompts().some(({ key }) => key === 'E');
  }

  update(dt: number): void {
    if (this.root.hidden) return;
    const { engine } = this.director;
    const busy = this.hooks.isHudBusy();
    if (this.card && !busy) {
      this.card.seconds -= dt;
      if (this.card.seconds <= 0) this.card = null;
    }
    this.drawCard();
    this.drawDialogue(dt);
    this.drawTracker(engine.tracker());
    this.drawPrompt(busy);
    this.syncDialogs();

    const up = engine.isCameraUp();
    if (up === this.finderEl.hidden) this.hooks.onCamera(up);
    this.finderEl.hidden = !up;
    if (up) {
      const step = engine.currentStep();
      this.finderEl.querySelector('span')!.textContent = step?.objective ?? '';
      const held = (a: string, b: string) => Number(this.aiming.has(a)) - Number(this.aiming.has(b));
      this.hooks.turnCamera(held('ArrowLeft', 'ArrowRight') * dt * 0.9, held('ArrowDown', 'ArrowUp') * dt * 0.6);
    } else {
      this.aiming.clear();
    }

    this.barkSeconds -= dt;
    this.barkEl.hidden = this.barkSeconds <= 0 || this.isPaused();
    this.photoSeconds -= dt;
    this.photoEl.hidden = this.photoSeconds <= 0 || this.isPaused();
    this.syncPause();
  }

  private syncPause(): void {
    const paused = this.isPaused();
    if (paused === this.paused) return;
    this.paused = paused;
    this.hooks.onPauseChange(paused);
    // A closed panel would otherwise leave its button holding the keyboard.
    if (!paused && document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }

  private drawCard(): void {
    if (!this.card) {
      this.cardEl.hidden = true;
      return;
    }
    if (!this.cardEl.hidden) return;
    const { act, title, note, when } = this.card;
    this.cardEl.classList.toggle('act', Boolean(act));
    const line = (text: string, colour = '') => `<p><span class="tape${colour}">${escapeHtml(text)}</span></p>`;
    this.cardEl.innerHTML = `${act ? reelsMarkup((act - 0.8) / 4) + line(`${STORY_TITLE}, act ${act}`, ' pink') : ''}
      <h2><span class="tape">${escapeHtml(title)}</span></h2>${line(note, act ? ' ink' : ' blue')}${when ? line(when) : ''}`;
    this.cardEl.hidden = false;
  }

  private drawDialogue(dt: number): void {
    const view = this.card ? null : this.director.engine.dialogue();
    const speaker = view && isCast(view.who) ? view.who : null;
    if (this.speaker && this.speaker !== speaker) this.director.setSpeech(this.speaker, 0);
    this.speaker = speaker;
    if (!view) return this.panel.hide();
    const { name, role } = describe(this.director.engine, view.who);
    this.panel.show({ ...view, text: (isTouch() && TOUCH_LINES[view.text]) || view.text }, name, role);
    const open = this.panel.update(dt);
    if (speaker) this.director.setSpeech(speaker, open);
  }

  /** The person being spoken with, for framing the conversation. */
  partner(): CastId | null {
    const view = this.card ? null : this.director.engine.dialogue();
    if (!view) return null;
    return isCast(view.who) ? view.who : view.with;
  }

  private drawTracker(view: TrackerView | null): void {
    this.tracker.hidden = !view;
    if (!view) return;
    const { quest, objective, detail, progress, secondsLeft, notice, carrying } = view;
    const clock = secondsLeft === undefined ? '' : `${Math.floor(secondsLeft / 60)}:${String(Math.floor(secondsLeft % 60)).padStart(2, '0')}`;
    const facts = [detail, progress, carrying && `carrying ${carrying}`].filter(Boolean).join(', ').replaceAll(' · ', ', ');
    const side = quest.kind === 'side';
    const markup = `
      <h2><span class="tape ${side ? 'orange' : 'pink'}">${side ? '<small>Side quest:</small> ' : ''}${escapeHtml(quest.title)}</span></h2>
      <p class="story-objective"><span class="tape">${escapeHtml(objective)}</span></p>
      ${facts ? `<p class="story-detail"><span class="tape ink">${escapeHtml(facts[0].toUpperCase() + facts.slice(1))}</span></p>` : ''}
      ${clock ? `<p class="story-time"><span class="tape${secondsLeft! < 10 ? ' red' : ' blue'}">${clock}</span></p>` : ''}
      ${notice === undefined ? '' : `<div class="story-notice"><span>Noticed</span><i><b style="width:${Math.round(notice * 100)}%"></b></i></div>`}`;
    if (markup === this.lastTracker) return;
    this.lastTracker = markup;
    this.tracker.innerHTML = markup;
  }

  private drawPrompt(busy: boolean): void {
    const prompts = busy || this.isPaused() ? [] : this.director.engine.prompts();
    this.promptEl.hidden = prompts.length === 0;
    if (prompts.length === 0) return;
    const extra = this.director.engine.isCameraUp() ? `<span><kbd>V</kbd>Put it away</span><span>${isTouch() ? 'Drag to aim' : 'Aim with the mouse or arrow keys'}</span>` : '';
    const markup = prompts.map(({ key, label }) => `<span><kbd>${key}</kbd>${escapeHtml(label)}</span>`).join('') + extra;
    if (markup === this.lastPrompt) return;
    this.lastPrompt = markup;
    this.promptEl.innerHTML = markup;
  }

  private syncDialogs(): void {
    const { engine } = this.director;
    const show = (dialog: HTMLDialogElement, wanted: boolean, render: () => string) => {
      if (wanted && !dialog.open) {
        dialog.innerHTML = render();
        dialog.showModal();
        dialog.scrollTop = 0;
      } else if (!wanted && dialog.open) dialog.close();
    };

    const code = engine.codeView();
    show(this.code, code !== null, () => `<form>
      <h2 id="story-code-title">${escapeHtml(code!.label)}</h2>
      <input inputmode="numeric" autocomplete="off" maxlength="${code!.length}" style="width: calc(${code!.length}em + 0.6em)" aria-labelledby="story-code-title" autofocus />
      <p class="story-hint" aria-live="polite"></p>
      <div class="button-row"><button type="submit" class="button primary">Try it <kbd>Enter</kbd></button>
      <button type="button" class="button story-leave">Leave it <kbd>Esc</kbd></button></div></form>`);
    if (code) {
      const hint = this.code.querySelector('.story-hint')!;
      if (hint.textContent !== code.hint) hint.textContent = code.hint;
      this.code.querySelector<HTMLButtonElement>('.story-leave')!.onclick = () => engine.cancelCode();
    }

    const reason = engine.failure();
    show(this.failed, reason !== null, () => `
      <h2 id="story-failed-title">${escapeHtml(reason!)}</h2>
      <p>You’ll go back to where this part began. It gets a little easier each time.</p>
      <div class="button-row"><button type="button" class="button primary" autofocus>Try again <kbd>Enter</kbd></button></div>`);

    const ending = this.card ? null : engine.endingView();
    show(this.ending, ending !== null, () => {
      const { quests } = engine.journal();
      const state = this.hooks.playerState();
      const sides = quests.filter(({ quest, status }) => quest.kind === 'side' && status === 'done').length;
      const facts = [
        [`${(state.distanceTraveledMeters / 1000).toFixed(1)} km`, 'traveled'],
        [String(state.discoveredLandmarks.length), 'places found'],
        [String(sides), sides === 1 ? 'favor done' : 'favors done'],
        [state.gpa.toFixed(2), 'GPA'],
      ];
      return `
        ${reelsMarkup(1)}
        <p><span class="tape pink">${STORY_TITLE}, the end</span></p>
        <h2 id="story-ending-title"><span class="tape">${escapeHtml(ending!.title)}</span></h2>
        <div class="story-lines">${ending!.lines.map((line) => `<p>${escapeHtml(line)}</p>`).join('')}</div>
        <dl>${facts.map(([value, label]) => `<div><dd>${value}</dd><dt>${label}</dt></div>`).join('')}</dl>
        <div class="button-row"><button type="button" class="button primary" data-do="close" autofocus>Keep exploring</button>
        ${this.director.canReplayChoice() ? '<button type="button" class="button" data-do="replay">Go back to the choice</button>' : ''}</div>`;
    });
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown, true);
    window.removeEventListener('keyup', this.onKeyUp, true);
    this.root.remove();
    this.tracker.remove();
    this.journalButton.remove();
  }
}
