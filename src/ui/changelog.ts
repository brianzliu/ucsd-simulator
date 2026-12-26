import releases from './changelog.json';
import { link, plain } from './credits';

/** One entry of changelog.json, newest first. Pull requests add a line for anything a player would notice. */
interface Release {
  /** Year, month and day. */
  date: string;
  title: string;
  /** `by` holds GitHub user names. */
  changes: { text: string; by: string[] }[];
}

// Noon keeps the day the same in every time zone.
const day = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

/** What changed and who did it, shown from the start screen and below the controls in the game. */
export function buildChangelogMarkup(): string {
  const parts = (releases as Release[]).map(({ date, title, changes }) => `
    <section><h3>${plain(title)}</h3><p><time datetime="${plain(date)}">${day(date)}</time></p>
      <ul>${changes.map(({ text, by }) => `<li>${plain(text)} <span class="by">${by.map((name) => link(`https://github.com/${encodeURIComponent(name)}`, `@${name}`)).join(', ')}</span></li>`).join('')}</ul>
    </section>`);
  return `<div class="game-credits game-changelog">${parts.join('')}</div>`;
}
