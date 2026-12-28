import { drawn, QUALITY, QUALITY_LEVELS, type QualityLevel } from '../engine/quality';
import { buildChangelogMarkup, buildRecentUpdatesMarkup } from './changelog';
import { buildControlsMarkup } from './controls';
import { buildCreditsMarkup } from './credits';
import './gameUi.css';

export type StartMode = 'continue' | 'new' | 'roam';

/** `saved` names the quest a save would pick up, or is null when there is no save. */
export function createStartScreen(saved: string | null, onQuality: (level: QualityLevel) => void, onPlay: (mode: StartMode) => void) {
  const element = document.createElement('section');
  element.className = 'ucsd-start ucsd-front';
  element.setAttribute('aria-labelledby', 'ucsd-start-title');
  element.innerHTML = `
    <h1 id="ucsd-start-title"><span class="tape blue">Campus<br />Simulator</span></h1>

    <div class="ucsd-start-actions">
      <button type="button" class="ucsd-start-play" data-start="roam" aria-keyshortcuts="Enter Space">
        <span>Free roam</span> <kbd aria-hidden="true">Enter</kbd>
      </button>
      <button type="button" data-start="story">
        <span>${saved === null ? 'Story' : 'Continue story<small></small>'}</span> <span class="ucsd-start-stage">Alpha</span>
      </button>
      ${saved === null ? '' : '<button type="button" data-start="new">New story</button>'}
      <div class="ucsd-start-pair"><button type="button" class="ucsd-start-controls" aria-haspopup="dialog">Controls</button><button type="button" class="ucsd-start-credits" aria-haspopup="dialog">Credits</button></div>
    </div>
    <div class="ucsd-start-quality" role="radiogroup" aria-labelledby="ucsd-quality-title">
      <p id="ucsd-quality-title">Graphics</p>
      ${QUALITY_LEVELS.map((level) => `<label><input type="radio" name="quality" value="${level}"${level === drawn.level ? ' checked' : ''} /><span>${QUALITY[level].label}</span></label>`).join('')}
    </div>
    <section class="ucsd-start-updates" aria-labelledby="ucsd-updates-title">
      <header><h2 id="ucsd-updates-title">Updates</h2><button type="button" class="ucsd-start-news" aria-haspopup="dialog">All updates</button></header>
      <div class="ucsd-start-updates-list" tabindex="0" role="group" aria-labelledby="ucsd-updates-title">${buildRecentUpdatesMarkup()}</div>
    </section>
    <footer class="ucsd-front-foot"><p>Unofficial project. Not affiliated with or endorsed by UC San Diego.</p><p>Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a></p></footer>

    <dialog class="sheet ucsd-start-help" aria-labelledby="ucsd-controls-title">
      <header class="sheet-head">
        <h2 id="ucsd-controls-title">Controls</h2>
        <form method="dialog"><button type="submit" class="button" autofocus>Close</button></form>
      </header>
      ${buildControlsMarkup()}
    </dialog>

    <dialog class="sheet ucsd-start-changes" aria-labelledby="ucsd-news-title">
      <header class="sheet-head">
        <h2 id="ucsd-news-title">All updates</h2>
        <form method="dialog"><button type="submit" class="button" autofocus>Close</button></form>
      </header>
      <div class="sheet-body">${buildChangelogMarkup()}</div>
    </dialog>

    <dialog class="sheet ucsd-start-people" aria-labelledby="ucsd-credits-title">
      <header class="sheet-head">
        <h2 id="ucsd-credits-title">Credits</h2>
        <form method="dialog"><button type="submit" class="button" autofocus>Close</button></form>
      </header>
      <div class="sheet-body">${buildCreditsMarkup()}</div>
    </dialog>

    <dialog class="strait ucsd-start-confirm" aria-labelledby="ucsd-confirm-title">
      <form method="dialog">
        <h2 id="ucsd-confirm-title">Start over?</h2>
        <p>Your current story will be replaced.</p>
        <div class="button-row">
          <button type="submit" class="button primary" autofocus>Keep my story</button>
          <button type="submit" class="button" value="new">Start over</button>
        </div>
      </form>
    </dialog>
  `;
  const small = element.querySelector('[data-start="story"] small');
  if (small) small.textContent = saved;

  const controls = element.querySelector<HTMLDialogElement>('.ucsd-start-help')!;
  const credits = element.querySelector<HTMLDialogElement>('.ucsd-start-people')!;
  const news = element.querySelector<HTMLDialogElement>('.ucsd-start-changes')!;
  const confirm = element.querySelector<HTMLDialogElement>('.ucsd-start-confirm')!;
  element.querySelector('.ucsd-start-controls')!.addEventListener('click', () => controls.showModal());
  element.querySelector('.ucsd-start-credits')!.addEventListener('click', () => credits.showModal());
  element.querySelector('.ucsd-start-news')!.addEventListener('click', () => news.showModal());
  confirm.addEventListener('close', () => {
    if (confirm.returnValue === 'new') launch('new');
  });

  element.querySelector('.ucsd-start-quality')!.addEventListener('change', (event) => {
    onQuality((event.target as HTMLInputElement).value as QualityLevel);
  });

  const launch = (mode: StartMode) => {
    if (element.inert || controls.open || news.open || credits.open || confirm.open) return;
    element.inert = true;
    element.classList.add('dismissed');
    window.removeEventListener('keydown', onKeyDown, true);
    onPlay(mode);
    window.setTimeout(() => element.remove(), 280);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target instanceof Node && element.contains(event.target)) return;
    event.stopPropagation();
    if (event.repeat || (event.code !== 'Enter' && event.code !== 'Space')) return;
    event.preventDefault();
    launch('roam');
  };

  element.addEventListener('keydown', (event) => event.stopPropagation());
  element.querySelector('[data-start="roam"]')!.addEventListener('click', () => launch('roam'));
  element.querySelector('[data-start="story"]')!.addEventListener('click', () => launch(saved === null ? 'new' : 'continue'));
  element.querySelector('[data-start="new"]')?.addEventListener('click', () => {
    confirm.returnValue = '';
    confirm.showModal();
  });
  window.addEventListener('keydown', onKeyDown, true);

  return {
    element,
    dispose: () => {
      window.removeEventListener('keydown', onKeyDown, true);
      controls.close();
      news.close();
      credits.close();
      element.remove();
    },
  };
}
