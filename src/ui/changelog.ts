import releases from './changelog.json';
import { link, plain } from './credits';

/** One entry of changelog.json, newest first. Pull requests add a line for anything a player would notice. */
interface Release {
  /** Year, month and day. */
  date: string;
  title: string;
  /** A few words on each of the main changes, for the start screen. */
  highlights?: string[];
  /** `by` holds GitHub user names. */
  changes: { text: string; by: string[] }[];
}

// Noon keeps the day the same in every time zone.
const day = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

/** The latest releases in short, for the start screen. */
export function buildRecentUpdatesMarkup(): string {
  return (releases as Release[]).slice(0, 3).map(({ date, title, highlights, changes }) => `
    <section><h3>${plain(title)}</h3> <time datetime="${plain(date)}">${day(date)}</time>
      <ul>${(highlights ?? changes.slice(0, 4).map(({ text }) => text)).map((text) => `<li>${plain(text)}</li>`).join('')}</ul>
    </section>`).join('');
}

/** What changed and who did it, shown by "All updates" on the start screen and below the controls in the game. */
export function buildChangelogMarkup(): string {
  const parts = (releases as Release[]).map(({ date, title, changes }) => `
    <section><h3>${plain(title)}</h3><p><time datetime="${plain(date)}">${day(date)}</time></p>
      <ul>${changes.map(({ text, by }) => `<li>${plain(text)} <span class="by">${by.map((name) => link(`https://github.com/${encodeURIComponent(name)}`, `@${name}`)).join(', ')}</span></li>`).join('')}</ul>
    </section>`);
  return `<div class="game-credits game-changelog">${parts.join('')}</div>`;
}
