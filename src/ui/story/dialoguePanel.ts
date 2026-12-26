import type { DialogueView } from '../../game/story/dialogue';

const LETTERS_PER_SECOND = 62;
/** Ignores a key held or mashed through the last line when choices appear. */
const CHOICE_DELAY = 0.28;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The conversation box: who is speaking, their line typed out, and numbered replies. */
export class DialoguePanel {
  readonly element = document.createElement('section');
  private readonly nameEl: HTMLElement;
  private readonly roleEl: HTMLElement;
  private readonly textEl: HTMLElement;
  private readonly choicesEl: HTMLElement;
  private readonly nextEl: HTMLElement;
  private shown = '';
  private text = '';
  private letters = 0;
  private choices: DialogueView['choices'] = null;
  private choiceAge = 0;

  constructor(private readonly onAdvance: () => void, private readonly onChoose: (index: number) => void) {
    this.element.className = 'story-dialogue talk';
    this.element.hidden = true;
    this.element.setAttribute('aria-label', 'Conversation');
    this.element.innerHTML = `
      <header><strong></strong><span class="talk-role"></span></header>
      <p class="talk-line" aria-live="polite"></p>
      <div class="story-choices talk-replies" role="group" aria-label="Your reply"></div>
      <button type="button" class="story-next" tabindex="-1">Next <kbd>Enter</kbd></button>`;
    this.nameEl = this.element.querySelector('strong')!;
    this.roleEl = this.element.querySelector('header span')!;
    this.textEl = this.element.querySelector('p')!;
    this.choicesEl = this.element.querySelector('.story-choices')!;
    this.nextEl = this.element.querySelector('.story-next')!;
    this.element.addEventListener('click', (event) => {
      if (!(event.target as Element).closest('.story-choices')) this.next();
    });
  }

  show(view: DialogueView, name: string, role: string): void {
    const key = JSON.stringify([view.who, view.text, view.choices]);
    if (key === this.shown) return;
    this.shown = key;
    this.element.hidden = false;
    this.element.classList.toggle('narration', !name);
    this.nameEl.textContent = name;
    this.roleEl.textContent = role;
    this.text = view.text;
    this.choices = view.choices;
    this.choicesEl.replaceChildren();
    this.letters = reducedMotion() ? this.text.length : 0;
    // The whole line sits in the box from the start, so its height does not jump as it types.
    this.textEl.innerHTML = '<span></span><span class="story-untyped" aria-hidden="true"></span>';
    this.draw();
  }

  hide(): void {
    if (this.element.hidden) return;
    this.element.hidden = true;
    this.shown = '';
    this.choicesEl.replaceChildren();
  }

  /** Types on, and returns how open the speaker's mouth is. */
  update(dt: number): number {
    this.choiceAge += dt;
    if (this.element.hidden || this.letters >= this.text.length) return 0;
    this.letters = Math.min(this.text.length, this.letters + dt * LETTERS_PER_SECOND);
    this.draw();
    const letter = this.text[Math.floor(this.letters) - 1]?.toLowerCase() ?? '';
    return 'aeiouy'.includes(letter) ? 0.85 : /[a-z]/.test(letter) ? 0.35 : 0;
  }

  private draw(): void {
    const count = Math.floor(this.letters);
    const [typed, rest] = this.textEl.children;
    typed.textContent = this.text.slice(0, count);
    rest.textContent = this.text.slice(count);
    const finished = count >= this.text.length;
    this.nextEl.hidden = Boolean(this.choices);
    if (finished && this.choices && this.choicesEl.childElementCount === 0) this.showChoices(this.choices);
  }

  private showChoices(choices: NonNullable<DialogueView['choices']>): void {
    this.choiceAge = 0;
    this.choicesEl.append(...choices.map(({ text }, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      const key = document.createElement('kbd');
      key.textContent = String(index + 1);
      const words = document.createElement('span');
      words.textContent = text;
      button.append(key, words);
      button.addEventListener('click', () => this.pick(index));
      return button;
    }));
    (this.choicesEl.firstElementChild as HTMLElement).focus({ preventScroll: true });
  }

  private pick(index: number): void {
    if (index < this.choicesEl.childElementCount && this.choiceAge > CHOICE_DELAY) this.onChoose(index);
  }

  private next(): void {
    if (this.letters < this.text.length) {
      this.letters = this.text.length;
      this.draw();
    } else if (!this.choices) {
      this.onAdvance();
    }
  }

  handleKey(event: KeyboardEvent): void {
    const buttons = [...this.choicesEl.children] as HTMLElement[];
    const focused = buttons.indexOf(document.activeElement as HTMLElement);
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code);
    // Leave Tab alone, and let Enter and Space press the focused reply by themselves.
    if (event.code === 'Tab' || (focused >= 0 && !event.repeat && ['Enter', 'NumpadEnter', 'Space'].includes(event.code))) return;
    event.preventDefault();
    if (buttons.length > 0) {
      const move = { ArrowDown: 1, KeyS: 1, ArrowUp: -1, KeyW: -1 }[event.code];
      if (move) buttons[(focused + move + buttons.length) % buttons.length].focus();
      else if (digit && !event.repeat) this.pick(Number(digit[1]) - 1);
      else if (focused < 0) buttons[0].focus();
    } else if (!event.repeat && ['Enter', 'NumpadEnter', 'Space', 'KeyE'].includes(event.code)) {
      this.next();
    }
  }
}
