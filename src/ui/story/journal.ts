import type { StoryDirector } from '../../game/story/director';
import type { QuestStatus } from '../../game/story/engine';
import { createStoryDialog, escapeHtml } from './storyDialog';

/** Quests under way, people who need something, what is finished, and the tapes found so far. */
export class Journal {
  readonly element = createStoryDialog('sheet story-journal', 'story-journal-title', () => this.close());

  constructor(private readonly director: StoryDirector, private readonly near: (id: string) => string, private readonly gpa: () => number, private readonly onToggle: () => void) {
    this.element.addEventListener('keydown', (event) => {
      if (event.code === 'KeyJ' && !event.repeat) this.close();
    });
    this.element.addEventListener('click', (event) => {
      if (event.target === this.element) this.close();
      const button = (event.target as Element).closest<HTMLElement>('[data-track]');
      if (button && this.director.engine.track(button.dataset.track!)) this.close();
      if ((event.target as Element).closest('[data-replay]')) {
        this.close();
        this.director.replayChoice();
      }
      if ((event.target as Element).closest('.story-close')) this.close();
    });
  }

  toggle(): void {
    if (this.element.open) return this.close();
    this.render();
    this.element.showModal();
    this.onToggle();
  }

  close(): void {
    if (!this.element.open) return;
    this.element.close();
    this.onToggle();
  }

  private render(): void {
    const { engine } = this.director;
    const { quests, tapes } = engine.journal();
    const active = quests.filter(({ status }) => status === 'active').sort((a, b) => Number(b.tracked) - Number(a.tracked));
    const open = quests.filter(({ status }) => status === 'open');
    const done = quests.filter(({ status }) => status === 'done').reverse();
    const section = (title: string, items: string[], list = '') =>
      items.length ? `<section><h3>${title}</h3><ul class="${list}">${items.join('')}</ul></section>` : '';
    const current = ({ quest, objective, tracked }: QuestStatus) => `
      <li class="${tracked ? 'tracked' : ''}">
        <h4>${escapeHtml(quest.title)}${quest.kind === 'side' ? ' <small>Side quest</small>' : ''}</h4>
        ${objective ? `<p class="story-now"><span class="tape ${quest.kind === 'side' ? 'orange' : 'pink'}">${escapeHtml(objective)}</span></p>` : ''}
        <p>${escapeHtml(quest.summary)}</p>
        ${tracked ? '' : `<button type="button" class="button" data-track="${quest.id}">Switch to this</button>`}
      </li>`;
    const finished = `<section><h3>Now</h3><p>The story is finished. Campus is still here.</p>
      ${this.director.canReplayChoice() ? '<button type="button" class="button" data-replay>Go back to the choice</button>' : ''}</section>`;
    this.element.innerHTML = `
      <header class="sheet-head">
        <h2 id="story-journal-title">Journal</h2>
        <button type="button" class="button story-close">Close <kbd>J</kbd></button>
      </header>
      <div class="sheet-body">
        ${section('Now', active.map(current)) || finished}
        ${section('Someone needs a hand (orange on your map)', open.map(({ quest }) => `<li><h4>${escapeHtml(engine.person(quest.giver!.who).name)}</h4>
          <p>Near ${escapeHtml(this.near(quest.id))}.</p></li>`))}
        ${section('Tapes you’ve heard', tapes.map(({ title, transcript }) =>
          `<li><details><summary>${escapeHtml(title)}</summary><p>${escapeHtml(transcript)}</p></details></li>`), 'story-tapes')}
        ${section('Finished', done.map(({ quest }) =>
          `<li><details><summary>${escapeHtml(quest.title)}</summary><p>${escapeHtml(quest.summary)}</p></details></li>`), 'story-done')}
      </div>
      <footer>Your GPA is ${this.gpa().toFixed(2)}.</footer>`;
  }
}
